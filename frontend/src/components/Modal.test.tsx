import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Modal } from './Modal'

function renderModal(props: Partial<Parameters<typeof Modal>[0]> = {}) {
  const onClose = vi.fn()
  render(
    <Modal title="Edit thing" onClose={onClose} {...props}>
      <button>First</button>
      <input aria-label="Name" data-autofocus />
      <button>Last</button>
    </Modal>,
  )
  return { onClose, user: userEvent.setup() }
}

describe('Modal', () => {
  it('is a modal dialog named by its title', () => {
    renderModal()

    const dialog = screen.getByRole('dialog', { name: 'Edit thing' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
  })

  it('moves focus to the field marked for it, else to the first control', () => {
    renderModal()

    expect(screen.getByLabelText('Name')).toHaveFocus()
  })

  it('focuses the first control when nothing is marked', () => {
    render(
      <Modal title="Plain" onClose={() => undefined}>
        <button>Alpha</button>
        <button>Beta</button>
      </Modal>,
    )

    expect(screen.getByRole('button', { name: 'Alpha' })).toHaveFocus()
  })

  it('closes on Escape', async () => {
    const { onClose, user } = renderModal()

    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes when the dark area around it is clicked, but not when the dialog itself is', async () => {
    const { onClose, user } = renderModal()

    await user.click(screen.getByRole('dialog'))
    expect(onClose).not.toHaveBeenCalled()

    await user.click(screen.getByRole('dialog').parentElement!)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('ignores Escape and outside clicks while it is not dismissable, such as during a save', async () => {
    const { onClose, user } = renderModal({ dismissable: false })

    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('dialog').parentElement!)

    expect(onClose).not.toHaveBeenCalled()
  })

  it('keeps Tab inside the dialog, wrapping from the last control to the first and back', async () => {
    const { user } = renderModal()
    screen.getByRole('button', { name: 'Last' }).focus()

    await user.tab()
    expect(screen.getByRole('button', { name: 'First' })).toHaveFocus()

    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus()
  })

  it('stops the page behind from scrolling while open and restores it afterwards', () => {
    const { unmount } = render(
      <Modal title="Scroll lock" onClose={() => undefined}>
        <button>Ok</button>
      </Modal>,
    )
    expect(document.body.style.overflow).toBe('hidden')

    unmount()

    expect(document.body.style.overflow).toBe('')
  })

  it('gives focus back to the control that opened it', async () => {
    function Harness() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)}>Open it</button>
          {open && (
            <Modal title="Opened" onClose={() => setOpen(false)}>
              <button onClick={() => setOpen(false)}>Close it</button>
            </Modal>
          )}
        </>
      )
    }
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('button', { name: 'Open it' }))
    expect(screen.getByRole('button', { name: 'Close it' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Close it' }))

    expect(screen.getByRole('button', { name: 'Open it' })).toHaveFocus()
  })
})
