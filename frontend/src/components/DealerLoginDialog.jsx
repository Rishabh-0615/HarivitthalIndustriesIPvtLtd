import { useState } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import { useUser } from '../hooks/useUser'

const EMPTY_FIELDS = {
  fullName: '',
  businessName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  otp: '',
  newPassword: '',
}

function DealerLoginDialog({ onClose }) {
  const {
    forgotPassword,
    login,
    registerDealer,
    resetPassword,
  } = useUser()
  const [mode, setMode] = useState('login')
  const [fields, setFields] = useState(EMPTY_FIELDS)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const updateField = (event) => {
    setFields((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }))
  }

  const submitRequest = async (request, onSuccess) => {
    setIsSubmitting(true)
    try {
      await request()
      onSuccess()
    } catch {
      // The request helper displays API errors.
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleLogin = (event) => {
    event.preventDefault()
    void submitRequest(
      () => login({ email: fields.email, password: fields.password }),
      onClose,
    )
  }

  const handleRegister = (event) => {
    event.preventDefault()
    if (fields.password !== fields.confirmPassword) return

    void submitRequest(
      () =>
        registerDealer({
          fullName: fields.fullName.trim(),
          businessName: fields.businessName.trim(),
          email: fields.email.trim(),
          phone: fields.phone.trim(),
          password: fields.password,
        }),
      () => {
        setFields(EMPTY_FIELDS)
        setMode('login')
      },
    )
  }

  const handleForgotPassword = (event) => {
    event.preventDefault()
    void submitRequest(
      () => forgotPassword(fields.email.trim()),
      () => setMode('reset'),
    )
  }

  const handleResetPassword = (event) => {
    event.preventDefault()
    if (fields.newPassword !== fields.confirmPassword) return

    void submitRequest(
      () =>
        resetPassword({
          email: fields.email.trim(),
          otp: fields.otp.trim(),
          newPassword: fields.newPassword,
        }),
      () => {
        setFields(EMPTY_FIELDS)
        setMode('login')
      },
    )
  }

  const changeMode = (nextMode) => {
    setFields((current) => ({ ...EMPTY_FIELDS, email: current.email }))
    setMode(nextMode)
  }

  const passwordToConfirm = mode === 'signup' ? fields.password : fields.newPassword
  const passwordMismatch =
    (mode === 'signup' || mode === 'reset') &&
    fields.confirmPassword.length > 0 &&
    passwordToConfirm !== fields.confirmPassword
      ? 'Passwords do not match.'
      : ''

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-labelledby="dealer-auth-title"
        aria-modal="true"
        className="inquiry-dialog"
        role="dialog"
      >
        <button
          aria-label="Close dealer account dialog"
          className="icon-button dialog-close"
          onClick={onClose}
          type="button"
        >
          <X size={19} strokeWidth={1.7} />
        </button>

        {mode === 'reset' && (
          <button
            className="auth-back-link"
            onClick={() => changeMode('forgot')}
            type="button"
          >
            <ArrowLeft size={15} /> Back
          </button>
        )}
        <p className="eyebrow">Dealer account</p>
        <h2 id="dealer-auth-title">
          {mode === 'login' && 'Sign in'}
          {mode === 'signup' && 'Create account'}
          {mode === 'forgot' && 'Reset password'}
          {mode === 'reset' && 'Enter your code'}
        </h2>

        {(mode === 'login' || mode === 'signup') && (
          <div aria-label="Dealer account options" className="auth-tabs" role="group">
            <button
              aria-pressed={mode === 'login'}
              className={mode === 'login' ? 'auth-tab-active' : ''}
              onClick={() => changeMode('login')}
              type="button"
            >
              Sign in
            </button>
            <button
              aria-pressed={mode === 'signup'}
              className={mode === 'signup' ? 'auth-tab-active' : ''}
              onClick={() => changeMode('signup')}
              type="button"
            >
              Sign up
            </button>
          </div>
        )}

        {mode === 'login' && (
          <form className="inquiry-form" onSubmit={handleLogin}>
            <label>
              Email address
              <input
                autoComplete="email"
                maxLength={254}
                name="email"
                onChange={updateField}
                required
                type="email"
                value={fields.email}
              />
            </label>
            <label>
              Password
              <input
                autoComplete="current-password"
                maxLength={72}
                name="password"
                onChange={updateField}
                required
                type="password"
                value={fields.password}
              />
            </label>
            <button
              className="auth-text-button"
              onClick={() => changeMode('forgot')}
              type="button"
            >
              Forgot password?
            </button>
            <button
              className="button button-dark inquiry-submit"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}

        {mode === 'signup' && (
          <form className="inquiry-form" onSubmit={handleRegister}>
            <label>
              Full name
              <input
                autoComplete="name"
                maxLength={120}
                name="fullName"
                onChange={updateField}
                required
                value={fields.fullName}
              />
            </label>
            <label>
              Business name
              <input
                autoComplete="organization"
                maxLength={160}
                name="businessName"
                onChange={updateField}
                required
                value={fields.businessName}
              />
            </label>
            <label>
              Email address
              <input
                autoComplete="email"
                maxLength={254}
                name="email"
                onChange={updateField}
                required
                type="email"
                value={fields.email}
              />
            </label>
            <label>
              Phone <span>(optional)</span>
              <input
                autoComplete="tel"
                maxLength={32}
                name="phone"
                onChange={updateField}
                type="tel"
                value={fields.phone}
              />
            </label>
            <div className="form-row">
              <label>
                Password
                <input
                  autoComplete="new-password"
                  maxLength={72}
                  minLength={8}
                  name="password"
                  onChange={updateField}
                  required
                  type="password"
                  value={fields.password}
                />
              </label>
              <label>
                Confirm password
                <input
                  autoComplete="new-password"
                  maxLength={72}
                  minLength={8}
                  name="confirmPassword"
                  onChange={updateField}
                  required
                  type="password"
                  value={fields.confirmPassword}
                />
              </label>
            </div>
            {passwordMismatch && (
              <p className="auth-form-error" role="alert">{passwordMismatch}</p>
            )}
            <p className="auth-note">
              Dealer access is available after admin approval.
            </p>
            <button
              className="button button-dark inquiry-submit"
              disabled={isSubmitting || Boolean(passwordMismatch)}
              type="submit"
            >
              {isSubmitting ? 'Submitting…' : 'Submit application'}
            </button>
          </form>
        )}

        {mode === 'forgot' && (
          <form className="inquiry-form" onSubmit={handleForgotPassword}>
            <p className="auth-note">
              Enter your account email. If it exists, a 6-digit reset code will be sent.
            </p>
            <label>
              Email address
              <input
                autoComplete="email"
                maxLength={254}
                name="email"
                onChange={updateField}
                required
                type="email"
                value={fields.email}
              />
            </label>
            <button
              className="button button-dark inquiry-submit"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? 'Sending code…' : 'Send reset code'}
            </button>
          </form>
        )}

        {mode === 'reset' && (
          <form className="inquiry-form" onSubmit={handleResetPassword}>
            <p className="auth-note">
              Enter the code sent to {fields.email}.
            </p>
            <label>
              6-digit code
              <input
                autoComplete="one-time-code"
                inputMode="numeric"
                maxLength={6}
                minLength={6}
                name="otp"
                onChange={updateField}
                pattern="[0-9]{6}"
                required
                value={fields.otp}
              />
            </label>
            <div className="form-row">
              <label>
                New password
                <input
                  autoComplete="new-password"
                  maxLength={72}
                  minLength={8}
                  name="newPassword"
                  onChange={updateField}
                  required
                  type="password"
                  value={fields.newPassword}
                />
              </label>
              <label>
                Confirm password
                <input
                  autoComplete="new-password"
                  maxLength={72}
                  minLength={8}
                  name="confirmPassword"
                  onChange={updateField}
                  required
                  type="password"
                  value={fields.confirmPassword}
                />
              </label>
            </div>
            {passwordMismatch && (
              <p className="auth-form-error" role="alert">{passwordMismatch}</p>
            )}
            <button
              className="button button-dark inquiry-submit"
              disabled={isSubmitting || Boolean(passwordMismatch)}
              type="submit"
            >
              {isSubmitting ? 'Updating password…' : 'Reset password'}
            </button>
          </form>
        )}
      </section>
    </div>
  )
}

export default DealerLoginDialog
