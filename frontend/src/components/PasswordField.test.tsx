import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PasswordField } from './PasswordField'

function setup() {
  render(<PasswordField label="Password" value="secret-123" onChange={() => undefined} />)
  return userEvent.setup()
}

describe('PasswordField', () => {
  it('hides the password by default', () => {
    setup()

    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password')
  })

  it('shows the password when asked, and hides it again', async () => {
    const user = setup()

    await user.click(screen.getByRole('button', { name: 'Show password' }))
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text')

    await user.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password')
  })

  it('tells assistive technology whether the password is currently visible', async () => {
    const user = setup()
    const toggle = screen.getByRole('button', { name: 'Show password' })

    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await user.click(toggle)

    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('does not submit the surrounding form when toggled', async () => {
    let submitted = false
    render(
      <form onSubmit={(event) => { event.preventDefault(); submitted = true }}>
        <PasswordField label="Password" value="x" onChange={() => undefined} />
      </form>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Show password' }))

    expect(submitted).toBe(false)
  })

  it('shows its error message', () => {
    render(<PasswordField label="Password" value="" onChange={() => undefined} error="Enter a password" />)

    expect(screen.getByText('Enter a password')).toBeInTheDocument()
  })
})
