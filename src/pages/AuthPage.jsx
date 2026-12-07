import { useState } from 'react'
import { authApi, setAuthToken } from '../services/api'

const emptyForm = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  role: 'customer',
}

function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const updateField = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setPending(true)

    try {
      const response = mode === 'register'
        ? await authApi.register(form)
        : await authApi.login({ email: form.email, password: form.password })

      setAuthToken(response.token)
      onAuthenticated(response.user)
      setForm(emptyForm)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="auth-layout">
      <div className="auth-intro">
        <p className="eyebrow">A better way to care for your home</p>
        <h1>{mode === 'login' ? 'Welcome back.' : 'Join your local home-care community.'}</h1>
        <p>Book trusted professionals, manage service requests, and keep every job organized.</p>
        <div className="auth-points">
          <span>✓ Verified service providers</span>
          <span>✓ Clear quotes and booking history</span>
          <span>✓ Support from your local community</span>
        </div>
      </div>

      <form className="panel auth-card" onSubmit={submit}>
        <div className="segmented-control" role="tablist" aria-label="Account action">
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            aria-selected={mode === 'login'}
            onClick={() => { setMode('login'); setError('') }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            aria-selected={mode === 'register'}
            onClick={() => { setMode('register'); setError('') }}
          >
            Create account
          </button>
        </div>

        {mode === 'register' && (
          <>
            <label className="field">
              Full name
              <input name="fullName" autoComplete="name" value={form.fullName} onChange={updateField} required />
            </label>
            <label className="field">
              Phone number
              <input name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={updateField} required />
            </label>
            <label className="field">
              I am joining as a
              <select name="role" value={form.role} onChange={updateField}>
                <option value="customer">Customer</option>
                <option value="serviceProvider">Service provider</option>
              </select>
            </label>
          </>
        )}

        <label className="field">
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={updateField}
            required
          />
        </label>
        <label className="field">
          Password
          <input
            name="password"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={form.password}
            onChange={updateField}
            required
          />
        </label>

        {error && <p className="inline-error" role="alert">{error}</p>}
        <button className="button button-primary button-wide" type="submit" disabled={pending}>
          {pending ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
        <p className="form-footnote">
          {mode === 'login'
            ? 'New to HomeFix? Create an account to get started.'
            : 'Already registered? Switch to sign in.'}
        </p>
      </form>
    </section>
  )
}

export default AuthPage
