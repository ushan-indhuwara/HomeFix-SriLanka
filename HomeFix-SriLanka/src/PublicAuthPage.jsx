import { useState } from 'react'
import { api, jsonBody } from './api'
import './PublicAuthPage.css'

const roles = { '/register': 'CUSTOMER', '/register/provider': 'PROVIDER' }
const districts = ['Ampara', 'Anuradhapura', 'Badulla', 'Batticaloa', 'Colombo', 'Galle', 'Gampaha', 'Hambantota', 'Jaffna', 'Kalutara', 'Kandy', 'Kegalle', 'Kilinochchi', 'Kurunegala', 'Mannar', 'Matale', 'Matara', 'Monaragala', 'Mullaitivu', 'Nuwara Eliya', 'Polonnaruwa', 'Puttalam', 'Ratnapura', 'Trincomalee', 'Vavuniya']

function PublicAuthPage({ route, search, services = [], onNavigate, onAuthenticated }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', businessName: '', categoryId: '', district: '', password: '', confirmPassword: '', termsAccepted: false, rememberMe: true })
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
        if (form.password.length === 0) throw new Error('Enter your password to continue.')
        const session = await api('/auth/login', { method: 'POST', body: jsonBody({ email: form.email, password: form.password }) })
        onAuthenticated(session, form.rememberMe)
      } else if (registration) {
        if (form.password !== form.confirmPassword) throw new Error('The passwords do not match.')
        if (providerRegistration && (!form.businessName.trim() || !form.categoryId || !form.district)) throw new Error('Add your business name, main service and service district to continue.')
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
        const selectedService = services.find((service) => String(service.id) === String(form.categoryId))
        const providerProfile = providerRegistration ? {
          businessName: form.businessName.trim(),
          description: `${form.businessName.trim()} provides ${selectedService?.name || 'home services'} in ${form.district}. Complete your profile after signing up.`,
          categoryIds: [form.categoryId],
          serviceAreas: [form.district],
          yearsExperience: 0,
          portfolioUrls: [],
          verificationEvidenceUrls: [],
        } : null
        await onAuthenticated(session, form.rememberMe, providerProfile)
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
      <a className="auth-panel-brand" href="/" onClick={go('/')}><span className="auth-brand-mark"><img src="/figma-77e75.svg" alt="" /></span><strong>HomeFix</strong></a>
      <h1>{login ? 'Everything your home needs, in one trusted place.' : providerRegistration ? 'Grow your business with trusted local leads.' : forgot ? 'A secure way back into your HomeFix account.' : reset ? 'Choose a new password and get back to your home projects.' : 'Find trusted help for every home job.'}</h1>
      <ul>{(providerRegistration
        ? ['Reach customers in your service area', 'Build a verified business profile', 'Manage new job requests in one place']
        : forgot
          ? ['We’ll send instructions to your account email', 'Your account stays protected', 'Reset links are private and time limited']
          : reset
            ? ['Use at least 12 characters', 'Choose a password you do not use elsewhere', 'Your new password takes effect right away']
            : ['Admin-verified professionals', 'Clear, itemised quotations', 'Track jobs from request to completion']).map((item) => <li key={item}><span aria-hidden="true" />{item}</li>)}</ul>
      <small className="auth-panel-copyright">(c) 2026 HomeFix Sri Lanka</small>
    </>
  )

  return (
    <main className="public-auth-page">
      <section className="auth-story-panel">{loginPanel}</section>
      <section className="auth-content-panel">
        <div className="auth-content-inner">
          <a className="auth-mobile-brand" href="/" onClick={go('/')}>HomeFix</a>
          {resetComplete ? (
            <div className="auth-success-panel"><span className="auth-success-check">✓</span><p className="auth-kicker">PASSWORD UPDATED</p><h2>You're all set</h2><p>{notice}</p><button className="auth-submit" type="button" onClick={() => onNavigate('/login')}>Go to login</button></div>
          ) : (
            <>
              {!login && !registration && <p className="auth-kicker">{forgot ? 'ACCOUNT RECOVERY' : 'SECURE YOUR ACCOUNT'}</p>}
              <h2 className="auth-page-title">{login ? 'Welcome back' : registration ? 'Create your account' : forgot ? 'Forgot your password?' : 'Set a new password'}</h2>
              <p className="auth-page-subtitle">{login ? 'Log in to request, track and manage your home services.' : registration ? 'Choose how you will use HomeFix.' : forgot ? 'Enter your account email and we’ll prepare password reset instructions.' : 'Choose a new password for your HomeFix account.'}</p>

              {registration && <div className="auth-role-switch" aria-label="Account type"><a className={!providerRegistration ? 'selected' : ''} href="/register" onClick={go('/register')}><strong>Customer</strong><span>Find &amp; book services</span></a><a className={providerRegistration ? 'selected' : ''} href="/register/provider" onClick={go('/register/provider')}><strong>Service provider</strong><span>Offer services &amp; get jobs</span></a></div>}

              <form className={`auth-page-form ${registration ? 'auth-registration-form' : ''}`} onSubmit={submit}>
                {registration && <label className="auth-field-full">Full name *<input autoComplete="name" required maxLength="120" value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. Kavindu Silva" /></label>}
                {registration && <label>Email *<input autoComplete="email" type="email" required value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="name@example.com" /></label>}
                {registration && <label>Mobile *<input autoComplete="tel" type="tel" required value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="+94 77 XXX XXXX" /></label>}
                {providerRegistration && <label className="auth-field-full">Business / display name *<input required maxLength="160" value={form.businessName} onChange={(event) => update('businessName', event.target.value)} placeholder="e.g. Nimal Perera Electricals" /></label>}
                {providerRegistration && <label>Main category *<select required value={form.categoryId} onChange={(event) => update('categoryId', event.target.value)}><option value="">Select category</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>}
                {providerRegistration && <label>Service district *<select required value={form.district} onChange={(event) => update('district', event.target.value)}><option value="">Select district</option>{districts.map((district) => <option key={district} value={district}>{district}</option>)}</select></label>}
                {!reset && !registration && <label>Email address<input autoComplete="username" type="email" required value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="name@example.com" /></label>}
                {reset && !resetToken && <label>Reset token<input required value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="Paste the reset token from your email" /></label>}
                {(login || registration) && <label>Password *<input autoComplete={login ? 'current-password' : 'new-password'} type="password" required minLength={registration || reset ? 12 : 1} maxLength="72" value={form.password} onChange={(event) => update('password', event.target.value)} placeholder={registration ? 'Min. 12 characters' : 'Enter your password'} /></label>}
                {login && <div className="auth-login-options"><label className="auth-remember"><input type="checkbox" checked={form.rememberMe} onChange={(event) => update('rememberMe', event.target.checked)} />Remember me</label><a href="/forgot-password" onClick={go('/forgot-password')}>Forgot password?</a></div>}
                {reset && <><label>New password<input autoComplete="new-password" type="password" required minLength="12" maxLength="72" value={form.password} onChange={(event) => update('password', event.target.value)} placeholder="At least 12 characters" /></label><label>Confirm new password<input autoComplete="new-password" type="password" required minLength="12" maxLength="72" value={form.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} placeholder="Enter the new password again" /></label></>}
                {registration && <label>Password confirmation *<input autoComplete="new-password" type="password" required minLength="12" maxLength="72" value={form.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} placeholder="Repeat password" /></label>}
                {registration && <label className="auth-terms auth-field-full"><input type="checkbox" required checked={form.termsAccepted} onChange={(event) => update('termsAccepted', event.target.checked)} /><span>I accept the Terms of Service &amp; Privacy Notice.</span></label>}
                {providerRegistration && <p className="auth-notice-message auth-field-full">After registering, add verification evidence. Your profile appears as verified only after admin approval.</p>}
                {error && <p className="auth-error-message" role="alert">{error}</p>}
                {notice && <p className="auth-notice-message" role="status">{notice}{resetLink && <> <a href={resetLink} onClick={go(resetLink)}>Continue to reset password</a></>}</p>}
                <button className="auth-submit auth-field-full" type="submit" disabled={busy}>{busy ? 'Please wait…' : login ? 'Log in' : registration ? 'Create account' : forgot ? 'Send reset instructions' : 'Update password'}</button>
              </form>

              <div className="auth-alternate">{login ? <>New to HomeFix? <a href="/register" onClick={go('/register')}>Create an account</a></> : registration ? <>Already have an account? <a href="/login" onClick={go('/login')}>Log in</a></> : forgot ? <>Remembered your password? <a href="/login" onClick={go('/login')}>Back to login</a></> : <>Have your reset token? <a href="/forgot-password" onClick={go('/forgot-password')}>Request another</a></>}</div>
              {login && <p className="auth-security-note">Sessions expire automatically and failed logins are rate-limited<br />for your security.</p>}
            </>
          )}
        </div>
      </section>
    </main>
  )
}

export default PublicAuthPage
