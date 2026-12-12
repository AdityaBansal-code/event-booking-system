import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from './ToastProvider'
import { useToast } from './useToast'

function Trigger({ message = 'Saved', kind }: { message?: string; kind?: 'success' | 'error' }) {
  const { showToast } = useToast()
  return <button onClick={() => showToast(message, kind)}>notify</button>
}

function setup(trigger = <Trigger />) {
  const user = userEvent.setup()
  render(<ToastProvider>{trigger}</ToastProvider>)
  return user
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('toasts', () => {
  it('shows a message when asked', async () => {
    const user = setup()

    await user.click(screen.getByRole('button', { name: 'notify' }))

    expect(screen.getByRole('status')).toHaveTextContent('Saved')
  })

  it('announces errors as alerts so screen readers interrupt for them', async () => {
    const user = setup(<Trigger message="Could not save" kind="error" />)

    await user.click(screen.getByRole('button', { name: 'notify' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Could not save')
  })

  it('goes away by itself after a few seconds', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'notify' }))

    act(() => {
      vi.advanceTimersByTime(6000)
    })

    expect(screen.queryByText('Saved')).not.toBeInTheDocument()
  })

  it('can be dismissed with its close button', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'notify' }))

    await user.click(screen.getByRole('button', { name: 'Dismiss notification' }))

    expect(screen.queryByText('Saved')).not.toBeInTheDocument()
  })

  it('stacks several messages, each leaving on its own', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'notify' }))
    act(() => {
      vi.advanceTimersByTime(3000)
    })
    await user.click(screen.getByRole('button', { name: 'notify' }))

    expect(screen.getAllByText('Saved')).toHaveLength(2)

    act(() => {
      vi.advanceTimersByTime(3000)
    })

    expect(screen.getAllByText('Saved')).toHaveLength(1)
  })

  it('refuses to be used outside a provider, so a missing provider is noticed at once', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    expect(() => render(<Trigger />)).toThrow('useToast must be used inside a ToastProvider')

    quiet.mockRestore()
  })
})
