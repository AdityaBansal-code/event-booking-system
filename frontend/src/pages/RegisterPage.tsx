import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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
import { MIN_PASSWORD_LENGTH, isValidEmail } from '../lib/validation'

interface FieldErrors {
  name?: string
  email?: string
  password?: string
}

function validate(name: string, email: string, password: string): FieldErrors {
  const errors: FieldErrors = {}
  if (!name.trim()) errors.name = 'Enter your name'
  if (!email.trim()) errors.email = 'Enter your email'
  else if (!isValidEmail(email)) errors.email = 'Enter a valid email address'
  if (!password) errors.password = 'Enter a password'
  else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
  }
  return errors
}

export function RegisterPage() {
  const { register } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const takingLong = useTakingLong(submitting, WAKING_UP_AFTER_MS)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return

    const errors = validate(name, email, password)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitError(null)
    setSubmitting(true)
    try {
      await register(name.trim(), email.trim(), password)
      showToast('Your account is ready')
      navigate('/', { replace: true })
    } catch (error) {
      setSubmitError(error instanceof ApiError ? error.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout title="Create account">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormError message={submitError} />
        <TextField
          label="Name"
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={fieldErrors.name}
        />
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
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
        />
        <Button type="submit" size="lg" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>
        <WakingUpNotice show={takingLong} />
      </form>
      <Link to="/login" className="mt-6 inline-block text-sm font-medium text-accent hover:underline">
        Log in
      </Link>
    </AuthLayout>
  )
}
