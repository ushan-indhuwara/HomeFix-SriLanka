import { useState } from 'react'
import { api, jsonBody } from './api'
import './PublicAuthPage.css'

const roles = { '/register': 'CUSTOMER', '/register/provider': 'PROVIDER' }

function PublicAuthPage({ route, search, onNavigate, onAuthenticated }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '', confirmPassword: '', termsAccepted: false })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [resetLink, setResetLink] = useState('')
  const [resetComplete, setResetComplete] = useState(false)

  const registration = route === '/register' || route === '/register/provider'
  const providerRegistration = route === '/register/provider'
  const login = route === '/login'
  const forgot = route === '/forgot-password'
  const reset = route === '/reset-password'
  const resetToken = new URLSearchParams(search).get('token') || ''
  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      if (login) {
        const session = await api('/auth/login', { method: 'POST', body: jsonBody({ email: form.email, password: form.password }) })
        onAuthenticated(session)
      } else if (registration) {
        const session = await api('/auth/register', {
          method: 'POST',
          body: jsonBody({
            email: form.email,
            password: form.password,
            role: roles[route],
            displayName: form.name,
            phoneNumber: form.phone,
            termsAccepted: form.termsAccepted,
            termsVersion: 'v1.0',
          }),
        })
        onAuthenticated(session)
      } else if (forgot) {
        const result = await api('/auth/forgot-password', { method: 'POST', body: jsonBody({ email: form.email }) })
        setNotice('If an active account uses this email, password reset instructions have been prepared.')
        if (result?.resetToken) setResetLink(`/reset-password?token=${encodeURIComponent(result.resetToken)}`)
      } else if (reset) {
        if (form.password !== form.confirmPassword) throw new Error('The passwords do not match.')
        await api('/auth/reset-password', { method: 'POST', body: jsonBody({ token: resetToken || form.email, newPassword: form.password }) })
        setResetComplete(true)
        setNotice('Your password has been updated. You can now sign in.')
      }
    } catch (requestError) {
      setError(requestError.message || 'The request could not be completed.')
    } finally {
      setBusy(false)
    }
  }

  const go = (path) => (event) => {
    event.preventDefault()
    onNavigate(path)
  }

  const loginPanel = (
    <>
      <p className="auth-panel-kicker">HOMEFIX SRI LANKA</p>
      <h1>{login ? 'Everything your home needs, in one trusted place.' : providerRegistration ? 'Grow your business with trusted local leads.' : 'Find trusted help for every home job.'}</h1>
      <ul>{(providerRegistration
        ? ['Reach customers in your service area', 'Build a verified business profile', 'Manage new job requests in one place']
        : ['Admin-verified professionals', 'Clear, itemised quotations', 'Track jobs from request to completion']).map((item) => <li key={item}><span aria-hidden="true">✓</span>{item}</li>)}</ul>
      <a className="auth-panel-home" href="/" onClick={go('/')}>HomeFix · Sri Lanka</a>
    </>
  )

  return (
    <main className="public-auth-page">
      <section className="auth-story-panel">{loginPanel}</section>
      <section className="auth-content-panel">
        <a className="auth-mobile-brand" href="/" onClick={go('/')}>HomeFix</a>
        <div className="auth-content-inner">
          <a className="auth-back-link" href="/" onClick={go('/')}>← Back to HomeFix</a>
          {resetComplete ? (
            <div className="auth-success-panel"><span className="auth-success-check">✓</span><p className="auth-kicker">PASSWORD UPDATED</p><h2>You're all set</h2><p>{notice}</p><button className="auth-submit" type="button" onClick={() => onNavigate('/login')}>Go to login</button></div>
          ) : (
            <>
              <p className="auth-kicker">{login ? 'SIGN IN' : registration ? (providerRegistration ? 'PROVIDER ACCOUNT' : 'CUSTOMER ACCOUNT') : forgot ? 'ACCOUNT RECOVERY' : 'SECURE YOUR ACCOUNT'}</p>
              <h2 className="auth-page-title">{login ? 'Welcome back' : registration ? 'Create your account' : forgot ? 'Forgot your password?' : 'Set a new password'}</h2>
              <p className="auth-page-subtitle">{login ? 'Sign in to manage your home service requests.' : registration ? (providerRegistration ? 'Create a provider account to start building your service profile.' : 'Book trusted local professionals with confidence.') : forgot ? 'Enter your account email and we’ll prepare password reset instructions.' : 'Choose a new password for your HomeFix account.'}</p>

              {registration && <div className="auth-role-switch" aria-label="Account type"><a className={!providerRegistration ? 'selected' : ''} href="/register" onClick={go('/register')}><strong>Customer</strong><span>Book home services</span></a><a className={providerRegistration ? 'selected' : ''} href="/register/provider" onClick={go('/register/provider')}><strong>Service provider</strong><span>Offer your services</span></a></div>}

              <form className="auth-page-form" onSubmit={submit}>
                {registration && <label>Full name<input autoComplete="name" required maxLength="120" value={form.name} onChange={(event) => update('name', event.target.value)} placeholder={providerRegistration ? 'Business owner or contact name' : 'Your full name'} /></label>}
                {registration && <label>Phone number<input autoComplete="tel" type="tel" required value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="077 123 4567" /></label>}
                {!reset && <label>Email address<input autoComplete="email" type="email" required value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="you@example.com" /></label>}
                {reset && !resetToken && <label>Reset token<input required value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="Paste the reset token from your email" /></label>}
                {(login || registration) && <label>Password<input autoComplete={login ? 'current-password' : 'new-password'} type="password" required minLength={registration || reset ? 12 : 1} maxLength="72" value={form.password} onChange={(event) => update('password', event.target.value)} placeholder={registration ? 'At least 12 characters' : 'Enter your password'} /></label>}
                {reset && <><label>New password<input autoComplete="new-password" type="password" required minLength="12" maxLength="72" value={form.password} onChange={(event) => update('password', event.target.value)} placeholder="At least 12 characters" /></label><label>Confirm new password<input autoComplete="new-password" type="password" required minLength="12" maxLength="72" value={form.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} placeholder="Enter the new password again" /></label></>}
                {registration && <label className="auth-terms"><input type="checkbox" required checked={form.termsAccepted} onChange={(event) => update('termsAccepted', event.target.checked)} /><span>I agree to the HomeFix Terms of Service and Privacy Notice.</span></label>}
                {error && <p className="auth-error-message" role="alert">{error}</p>}
                {notice && <p className="auth-notice-message" role="status">{notice}{resetLink && <> <a href={resetLink} onClick={go(resetLink)}>Continue to reset password</a></>}</p>}
                <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : login ? 'Log in' : registration ? 'Create account' : forgot ? 'Send reset instructions' : 'Update password'}</button>
              </form>

              {login && <a className="auth-forgot-link" href="/forgot-password" onClick={go('/forgot-password')}>Forgot password?</a>}
              <div className="auth-alternate">{login ? <>New to HomeFix? <a href="/register" onClick={go('/register')}>Create account</a></> : registration ? <>Already have an account? <a href="/login" onClick={go('/login')}>Log in</a></> : forgot ? <>Remembered your password? <a href="/login" onClick={go('/login')}>Back to login</a></> : <>Have your reset token? <a href="/forgot-password" onClick={go('/forgot-password')}>Request another</a></>}</div>
            </>
          )}
        </div>
      </section>
    </main>
  )
}

export default PublicAuthPage
