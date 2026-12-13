import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { AuthLayout } from '../components/AuthLayout'
import { Button } from '../components/Button'
import { FormError } from '../components/FormError'
import { PasswordField } from '../components/PasswordField'
import { TextField } from '../components/TextField'
import { WAKING_UP_AFTER_MS, WakingUpNotice } from '../components/WakingUpNotice'
import { useTakingLong } from '../hooks/useTakingLong'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { destinationAfterLogin } from '../lib/navigation'
import { isValidEmail } from '../lib/validation'

interface FieldErrors {
  email?: string
  password?: string
}

function validate(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {}
  if (!email.trim()) errors.email = 'Enter your email'
  else if (!isValidEmail(email)) errors.email = 'Enter a valid email address'
  if (!password) errors.password = 'Enter your password'
  return errors
}

export function LoginPage() {
  const { login } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const takingLong = useTakingLong(submitting, WAKING_UP_AFTER_MS)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return

    const errors = validate(email, password)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitError(null)
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      showToast('You are logged in')
      navigate(destinationAfterLogin(location.state), { replace: true })
    } catch (error) {
      setSubmitError(error instanceof ApiError ? error.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout title="Log in">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormError message={submitError} />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
        />
        <Button type="submit" size="lg" disabled={submitting}>
          {submitting ? 'Logging in…' : 'Log in'}
        </Button>
        <WakingUpNotice show={takingLong} />
      </form>
      <Link to="/register" className="mt-6 inline-block text-sm font-medium text-accent hover:underline">
        Create an account
      </Link>
    </AuthLayout>
  )
}
