import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RevokePlanModal } from '../components/RevokePlanModal'
import { mockFetch, renderAdmin } from './helpers'

const USER = { id: 'u1', name: 'Aruzhan Sapar', email: 'aruzhan.sapar@kbtu.kz' }
const URL = '/api/admin/users/u1/subscription/revoke'

afterEach(() => vi.unstubAllGlobals())

function setup(reply: { status?: number; body?: unknown } = { body: { id: 5, status: 'cancelled' } }) {
  const fetchMock = mockFetch((url, init) => (url === URL && init.method === 'POST' ? reply : undefined))
  const onClose = vi.fn()
  renderAdmin(<RevokePlanModal user={USER} planName="Pro" expiresAt="2099-06-15T12:00:00Z" onClose={onClose} />)
  return { fetchMock, onClose }
}

describe('RevokePlanModal', () => {
  it('explains what happens and is an accessible dialog', () => {
    setup()
    expect(screen.getByRole('dialog', { name: 'Revoke Pro?' })).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByText(/Aruzhan Sapar loses Pro immediately \(it was valid until Jun 15, 2099\) and moves to the Free plan/)).toBeInTheDocument()
  })

  it('posts the reason, then closes', async () => {
    const user = userEvent.setup()
    const { fetchMock, onClose } = setup()
    await user.type(screen.getByLabelText(/Reason/), '  trial ended ')
    await user.click(screen.getByRole('button', { name: 'Revoke Pro' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    const call = fetchMock.mock.calls.find((c) => String(c[0]) === URL)!
    expect(JSON.parse(String((call[1] as RequestInit).body))).toEqual({ note: 'trial ended' })
  })

  it('sends no reason when the field is empty', async () => {
    const user = userEvent.setup()
    const { fetchMock } = setup()
    await user.click(screen.getByRole('button', { name: 'Revoke Pro' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body))).toEqual({ note: null })
  })

  it('shows the server error and stays open', async () => {
    const user = userEvent.setup()
    const { onClose } = setup({ status: 409, body: { code: 'no_paid_subscription', message: 'This user has no active paid subscription to revoke.' } })
    await user.click(screen.getByRole('button', { name: 'Revoke Pro' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('no active paid subscription')
    expect(onClose).not.toHaveBeenCalled()
  })
})
