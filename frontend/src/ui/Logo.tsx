import fullLogoUrl from '../assets/summy-full-logo.svg'
import iconUrl from '../assets/summy-icon.svg'

/** viewBox of summy-full-logo.svg: 1010 x 266 */
const FULL_RATIO = 1010 / 266

/** The waveform icon alone (square). Decorative: put the name in the surrounding link's aria-label. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return <img src={iconUrl} width={size} height={size} alt="" aria-hidden="true" style={{ display: 'block' }} />
}

/**
 * Icon + "Summy" wordmark. `size` keeps the old meaning (height of the old icon), so existing call sites
 * keep the same visual weight; the image itself is a bit taller because the wordmark has a descender (y).
 * Width and height are set explicitly so the layout does not jump while the SVG loads.
 */
export function Logo({ size = 28 }: { size?: number }) {
  const height = Math.round(size * 1.15)
  return (
    <img
      src={fullLogoUrl} alt="Summy" height={height} width={Math.round(height * FULL_RATIO)}
      style={{ display: 'block' }}
    />
  )
}
