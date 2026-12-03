"""Stage 1: WhisperX transcription -> word alignment (when a model exists for the language) -> pyannote diarization.

Models are loaded lazily on the first job and cached for the life of the worker process.
Heavy imports (torch, whisperx) happen inside functions, so importing this module is cheap and safe
in Celery's parent process before it forks.
"""
from __future__ import annotations

import logging
import os
from collections.abc import Callable
from dataclasses import dataclass

from .config import RealPipelineConfig

log = logging.getLogger(__name__)

SAMPLE_RATE = 16000
Progress = Callable[[float], None]  # fraction 0-1 of the transcribing stage


@dataclass
class RawSegment:
    start: float
    end: float
    text: str
    speaker: str


_cache: dict[str, object] = {}


def _whisper(cfg: RealPipelineConfig):
    if "whisper" not in _cache:
        import whisperx

        log.info("loading whisper model", extra={"model": cfg.whisper_model})
        _cache["whisper"] = whisperx.load_model(
            cfg.whisper_model, cfg.device, compute_type=cfg.whisper_compute_type,
            download_root=os.path.join(cfg.model_dir, "whisper"),
        )
    return _cache["whisper"]


def _aligner(cfg: RealPipelineConfig, lang: str):
    """(model, metadata) or None when there is no alignment model for this language (e.g. Kazakh by default)."""
    key = f"align:{lang}"
    if key not in _cache:
        import whisperx

        try:
            _cache[key] = whisperx.load_align_model(
                language_code=lang, device=cfg.device, model_name=cfg.align_models.get(lang),
                model_dir=os.path.join(cfg.model_dir, "align"),
            )
        except ValueError:
            log.warning("no alignment model, keeping Whisper segment timestamps", extra={"lang": lang})
            _cache[key] = None
    return _cache[key]


def _diarizer(cfg: RealPipelineConfig):
    if "diarize" not in _cache:
        from whisperx.diarize import DiarizationPipeline

        log.info("loading diarization model", extra={"model": cfg.diarize_model})
        _cache["diarize"] = DiarizationPipeline(
            model_name=cfg.diarize_model, token=cfg.hf_token or None, device=cfg.device,
            cache_dir=os.path.join(cfg.model_dir, "diarize"),
        )
    return _cache["diarize"]


def ensure_loaded(cfg: RealPipelineConfig, lang: str) -> None:
    """Load (or download) everything transcribe() needs for this language. Cached: instant after the first call."""
    _whisper(cfg)
    _aligner(cfg, lang)
    if cfg.diarize:
        _diarizer(cfg)


def preload(cfg: RealPipelineConfig, langs: tuple[str, ...] = ("en", "ru", "kk")) -> None:
    for lang in langs:
        ensure_loaded(cfg, lang)


def _sub(progress: Progress | None, lo: float, hi: float) -> Callable[[float], None]:
    """Map a WhisperX 0-100 callback into [lo, hi] of the stage."""
    def cb(pct: float) -> None:
        if progress:
            progress(lo + (hi - lo) * min(max(pct, 0.0), 100.0) / 100.0)
    return cb


def load_whisper(cfg: RealPipelineConfig) -> None:
    """Load only the Whisper model: enough for detect_language(), before the language-specific models are known."""
    _whisper(cfg)


def load_audio(audio_path: str):
    """16 kHz mono float32 numpy array (ffmpeg decode). Pass it on to transcribe() to avoid decoding twice."""
    import whisperx

    return whisperx.load_audio(audio_path)


SUPPORTED_LANGS = ("en", "ru", "kk")
_MAX_DETECT_WINDOWS = 5
_SILENCE_RMS = 0.003  # a 30 s window this quiet is silence / room noise, it says nothing about the language


def detect_language(audio, cfg: RealPipelineConfig) -> tuple[str, float]:
    """Pick the spoken language among en / ru / kk. Returns (lang, confidence 0-1).

    Whisper's own detection looks at the first 30 s only and chooses among ~100 languages. Here a few 30 s windows
    spread over the recording each vote, and only our three languages compete: per window Whisper's probabilities
    for en / ru / kk are renormalised to sum to 1, then averaged. Confidence is the winner's averaged share.
    Mirrors FasterWhisperPipeline.detect_language in WhisperX (same encoder call), so no extra model is loaded.
    """
    import numpy as np
    from whisperx.audio import N_SAMPLES, log_mel_spectrogram

    model = _whisper(cfg).model  # faster-whisper WhisperModel inside the WhisperX pipeline
    n_mels = model.feat_kwargs.get("feature_size") or 80

    n_windows = min(_MAX_DETECT_WINDOWS, max(1, round(len(audio) / N_SAMPLES)))
    starts = sorted({int(s) for s in np.linspace(0, max(len(audio) - N_SAMPLES, 0), n_windows)})
    windows = [audio[s:s + N_SAMPLES] for s in starts]
    voiced = [w for w in windows if w.size and float(np.sqrt(np.mean(np.square(w)))) >= _SILENCE_RMS]

    totals = dict.fromkeys(SUPPORTED_LANGS, 0.0)
    votes = 0
    for chunk in voiced or windows:  # all windows quiet: still better than refusing to guess
        mel = log_mel_spectrogram(chunk, n_mels=n_mels, padding=N_SAMPLES - len(chunk))
        probs = dict(model.model.detect_language(model.encode(mel))[0])  # {"<|ru|>": 0.83, ...}
        ours = {lg: float(probs.get(f"<|{lg}|>", 0.0)) for lg in SUPPORTED_LANGS}
        mass = sum(ours.values())
        if mass <= 0:
            continue
        for lg in SUPPORTED_LANGS:
            totals[lg] += ours[lg] / mass
        votes += 1

    if not votes:
        log.warning("language detection got no signal, falling back to English")
        return "en", 0.0
    best = max(totals, key=lambda lg: totals[lg])
    confidence = totals[best] / votes
    log.info("language detected", extra={
        "lang": best, "confidence": round(confidence, 3), "windows": votes,
        "shares": {lg: round(v / votes, 3) for lg, v in totals.items()},
    })
    return best, confidence


def transcribe(audio_path: str, lang: str, cfg: RealPipelineConfig,
               progress: Progress | None = None, audio=None) -> tuple[list[RawSegment], float]:
    """Returns (segments, duration_sec). `audio`: the already decoded file (from load_audio), if the caller has it."""
    import whisperx

    if progress:
        progress(0.0)
    if audio is None:
        audio = whisperx.load_audio(audio_path)
    duration = len(audio) / SAMPLE_RATE
    model = _whisper(cfg)
    result = model.transcribe(
        audio, batch_size=cfg.whisper_batch_size, language=lang, progress_callback=_sub(progress, 0.02, 0.55),
    )

    aligner = _aligner(cfg, lang)
    if aligner is not None and result["segments"]:
        align_model, meta = aligner
        result = whisperx.align(
            result["segments"], align_model, meta, audio, cfg.device,
            return_char_alignments=False, progress_callback=_sub(progress, 0.55, 0.75),
        )
    if progress:
        progress(0.75)

    if cfg.diarize and result["segments"]:
        diarize_df = _diarizer(cfg)(audio, progress_callback=_sub(progress, 0.75, 0.98))
        result = whisperx.assign_word_speakers(diarize_df, result)

    segments = [
        RawSegment(
            start=round(float(s["start"]), 2), end=round(float(s["end"]), 2),
            text=s["text"].strip(), speaker=s.get("speaker") or "SPEAKER_00",
        )
        for s in result["segments"]
        if s.get("text", "").strip()
    ]
    if progress:
        progress(1.0)
    return segments, duration
