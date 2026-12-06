import { useEffect, useState } from 'react'
import './App.css'
import { api, jsonBody, readSession, saveSession } from './api'
import SearchResults from './SearchResults.jsx'
import ProviderProfile from './ProviderProfile.jsx'
import PublicAuthPage from './PublicAuthPage.jsx'
import WorkspaceScreens from './WorkspaceScreens.jsx'

const serviceCatalog = [
  { id: 'electrical', name: 'Electrical', icon: 'b7e00', count: 'Find a provider' },
  { id: 'plumbing', name: 'Plumbing', icon: 'd76e2', count: 'Find a provider' },
  { id: 'ac-repair', name: 'AC install & repair', icon: '83f54', count: 'Find a provider' },
  { id: 'cleaning', name: 'Cleaning', icon: 'ddb28', count: 'Find a provider' },
  { id: 'carpentry', name: 'Carpentry', icon: 'c15c2', count: 'Find a provider' },
  { id: 'painting', name: 'Painting', icon: 'b8149', count: 'Find a provider' },
]

const serviceIcons = ['b7e00', 'd76e2', '83f54', 'ddb28', 'c15c2', 'b8149']
const steps = [
  { title: 'Request service', description: 'Describe the job, add photos, pick a time and location.', icon: '7fd6f' },
  { title: 'Compare quotes', description: 'Receive itemised quotes with price, scope and availability.', icon: '7a607' },
  { title: 'Book & track', description: 'Select one quote, then follow status from Scheduled to Completed.', icon: '26b21' },
  { title: 'Review', description: 'After completion, rate the provider to help others decide.', icon: 'd7fbf' },
]
const verificationPoints = [
  'Identity and experience evidence reviewed by an administrator',
  'Decision, reason, reviewer and time are kept in an audit log',
  'The badge appears only after approval — never before',
  'Reviews can only be written after a completed booking',
]
const avatarTones = ['blue', 'purple', 'teal', 'pink']
const workspaceHome = (role) => ({ ADMIN: '/admin/dashboard', PROVIDER: '/provider/dashboard', CUSTOMER: '/customer/dashboard' })[role] || '/'
const icon = (name, className = '') => (
  <img className={`icon ${className}`} src={`/figma-${name}.svg`} alt="" aria-hidden="true" />
)

function formatProvider(provider, index) {
  const areas = Array.isArray(provider.serviceAreas) ? provider.serviceAreas.join(', ') : ''
  const trade = provider.category?.name || provider.categoryName || provider.serviceName || provider.description || 'Verified home service professional'
  const price = provider.indicativePriceFromLkr != null
    ? `Rs. ${Number(provider.indicativePriceFromLkr).toLocaleString()}`
    : 'Quote on request'
  return {
    id: provider.id,
    name: provider.businessName || provider.name || 'Home service professional',
    role: trade,
    price,
    rating: Number(provider.ratingAverage || 0).toFixed(1),
    reviews: `${provider.reviewCount || 0} reviews`,
    area: areas || 'Sri Lanka',
    yearsExperience: provider.yearsExperience,
    description: provider.description || '',
    categoryIds: provider.categoryIds || [],
    serviceAreas: provider.serviceAreas || [],
    priceFrom: provider.indicativePriceFromLkr,
    priceTo: provider.indicativePriceToLkr,
    verificationStatus: provider.verificationStatus,
    initials: (provider.businessName || provider.name || 'HF').slice(0, 2).toUpperCase(),
    tone: avatarTones[index % avatarTones.length],
  }
}

function App() {
  const [services, setServices] = useState(serviceCatalog)
  const [professionals, setProfessionals] = useState([])
  const [selectedService, setSelectedService] = useState('')
  const [selectedLocation, setSelectedLocation] = useState('')
  const [session, setSession] = useState(() => readSession())
  const [authMode, setAuthMode] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [authForm, setAuthForm] = useState({
    email: '', password: '', displayName: '', phoneNumber: '', role: 'CUSTOMER', termsAccepted: false,
  })
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [currentLocation, setCurrentLocation] = useState(() => `${window.location.pathname}${window.location.search}`)
  const providerId = decodeURIComponent(currentLocation.split('?')[0].split('/')[2] || '')
  const selectedProviderProfile = professionals.find((person) => String(person.id) === providerId) || null

  useEffect(() => {
    const syncLocation = () => setCurrentLocation(`${window.location.pathname}${window.location.search}`)
    window.addEventListener('popstate', syncLocation)
    return () => window.removeEventListener('popstate', syncLocation)
  }, [])

  function navigate(path) {
    window.history.pushState({}, '', path)
    setCurrentLocation(`${window.location.pathname}${window.location.search}`)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  useEffect(() => {
    let active = true
    async function loadInitialData() {
      try {
        const [serviceList, providerList] = await Promise.all([
          api('/services'), api('/providers'),
        ])
        if (!active) return
        if (Array.isArray(serviceList) && serviceList.length) {
          setServices(serviceList.map((item, index) => ({
            ...item,
            icon: serviceIcons[index % serviceIcons.length],
            count: 'Verified providers',
          })))
        }
        if (Array.isArray(providerList) && providerList.length) {
          setProfessionals(providerList.map(formatProvider))
        }
      } catch {}
    }
    loadInitialData()
    return () => { active = false }
  }, [])

  function handleSearch(event) {
    event.preventDefault()
    const params = new URLSearchParams()
    if (selectedService) params.set('categoryId', selectedService)
    if (selectedLocation.trim()) params.set('area', selectedLocation.trim())
    navigate(`/search${params.size ? `?${params}` : ''}`)
  }

  async function handleAuthSubmit(event) {
    event.preventDefault()
    setAuthError('')
    setAuthLoading(true)
    try {
      const path = authMode === 'register' ? '/auth/register' : '/auth/login'
      const payload = authMode === 'register'
        ? {
            email: authForm.email, password: authForm.password, role: authForm.role,
            displayName: authForm.displayName || undefined,
            phoneNumber: authForm.phoneNumber || undefined,
            termsAccepted: authForm.termsAccepted, termsVersion: 'v1.0',
          }
        : { email: authForm.email, password: authForm.password }
      const nextSession = await api(path, { method: 'POST', body: jsonBody(payload) })
      saveSession(nextSession)
      setSession(nextSession)
      setAuthMode(null)
      setAuthForm({ email: '', password: '', displayName: '', phoneNumber: '', role: 'CUSTOMER', termsAccepted: false })
    } catch (error) {
      setAuthError(error.message)
    } finally {
      setAuthLoading(false)
    }
  }

  function openAuth(mode, role = 'CUSTOMER') {
    setAuthError('')
    setAuthForm((current) => ({ ...current, role }))
    setMenuOpen(false)
    navigate(mode === 'register' ? (role === 'PROVIDER' ? '/register/provider' : '/register') : '/login')
  }

  function handleLogout() {
    saveSession(null)
    setSession(null)
    navigate('/')
  }

  function choosePopular(label) {
    const target = label === 'Electrician' ? 'Electrical' : label === 'Plumber' ? 'Plumbing' : label
    const match = services.find((item) => item.name.toLowerCase().includes(target.toLowerCase()))
    if (match) setSelectedService(match.id)
  }

  const routePath = currentLocation.split('?')[0].replace(/\/$/, '') || '/'
  const isAuthRoute = ['/login', '/register', '/register/provider', '/forgot-password', '/reset-password'].includes(routePath)
  const isWorkspaceRoute = /^\/(customer|admin)\//.test(routePath) || /^\/provider\/(dashboard|jobs|quotations|bookings|messages|verification|profile|request-details|reviews|availability|job-status)$/.test(routePath)
  const requiredRole = routePath.startsWith('/admin/') ? 'ADMIN' : routePath.startsWith('/provider/') ? 'PROVIDER' : 'CUSTOMER'
  const sessionRole = session?.user?.role
  const roleHome = workspaceHome(sessionRole)

  if (isAuthRoute) {
    return <PublicAuthPage
      route={routePath}
      search={currentLocation.includes('?') ? `?${currentLocation.split('?')[1]}` : ''}
      onNavigate={navigate}
      onAuthenticated={(nextSession, remember = true) => {
        saveSession(nextSession, remember)
        setSession(nextSession)
        navigate(workspaceHome(nextSession?.user?.role))
      }}
    />
  }

  if (isWorkspaceRoute) {
    if (!session?.accessToken || !sessionRole) {
      return <PublicAuthPage
        route="/login"
        search=""
        onNavigate={navigate}
        onAuthenticated={(nextSession, remember = true) => {
          saveSession(nextSession, remember)
          setSession(nextSession)
          navigate(nextSession?.user?.role === requiredRole ? routePath : nextSession?.user?.role ? roleHome : '/')
        }}
      />
    }

    if (sessionRole !== requiredRole) return <main className="ws-access-denied"><section className="ws-card"><span className="ws-eyebrow">ACCOUNT ACCESS</span><h1>This page belongs to another account type.</h1><p>Open the workspace for your signed-in account, or sign out to use a different account.</p><div className="ws-form-actions"><button className="ws-button secondary" type="button" onClick={handleLogout}>Log out</button><button className="ws-button" type="button" onClick={() => navigate(roleHome)}>Open my workspace</button></div></section></main>

    return <WorkspaceScreens route={routePath} search={currentLocation.includes('?') ? `?${currentLocation.split('?')[1]}` : ''} user={session.user} onNavigate={navigate} onLogout={handleLogout} />
  }

  return (
    <div className="site-shell" id="home">
      <header className="header">
        <a className="brand" href="#home" aria-label="HomeFix home">
          <span className="brand-mark">{icon('fda1e')}</span><span>HomeFix</span>
        </a>
        <button className="menu-toggle" type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>☰</button>
        <nav className={menuOpen ? 'nav nav-open' : 'nav'} aria-label="Main navigation">
          <a className={currentLocation === '/' ? 'nav-active' : ''} href="/" onClick={() => { setMenuOpen(false); if (currentLocation !== '/') navigate('/') }}>Home</a>
          <a href="/#services" onClick={() => setMenuOpen(false)}>Services</a>
          <a href="/#how" onClick={() => setMenuOpen(false)}>How it works</a>
          <a href="/#providers" onClick={() => setMenuOpen(false)}>Providers</a>
          <a href="/#contact" onClick={() => setMenuOpen(false)}>Contact</a>
        </nav>
        <div className="header-actions">
          <div className="language-toggle" aria-label="Language"><button className="selected" type="button">EN</button><button type="button">SI</button></div>
          {session?.user ? (
            <><span className="session-user">{session.user.displayName || session.user.email}</span><button className="button button-outline" type="button" onClick={handleLogout}>Log out</button></>
          ) : (
            <><button className="button button-outline" type="button" onClick={() => openAuth('login')}>Log in</button><button className="button button-primary" type="button" onClick={() => openAuth('register')}>Sign up</button></>
          )}
        </div>
      </header>

      <main>
        {routePath.startsWith('/provider/') && selectedProviderProfile ? (
          <ProviderProfile provider={selectedProviderProfile} session={session} onBack={() => navigate('/search')} onLogin={() => openAuth('login')} />
        ) : currentLocation.startsWith('/search') ? (
          <SearchResults
            services={services}
            initialProfessionals={professionals}
            searchParams={new URLSearchParams(currentLocation.split('?')[1] || '')}
            onSearch={(query) => navigate(`/search${query ? `?${query}` : ''}`)}
            onLogin={() => openAuth('login')}
            session={session}
            onViewProfile={(provider) => {
              const profile = professionals.find((person) => String(person.id) === String(provider.id)) || provider
              setProfessionals((current) => current.some((person) => String(person.id) === String(profile.id)) ? current : [...current, profile])
              navigate(`/provider/${encodeURIComponent(provider.id)}`)
            }}
          />
        ) : <>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-content">
            <div className="trust-badge">{icon('a2b91')} Admin-verified providers <span>·</span> Itemised quotations <span>·</span> Tracked jobs</div>
            <h1 id="hero-title">Find trusted home service professionals</h1>
            <p className="hero-lede">Describe your problem, compare itemised quotations from verified electricians, plumbers, AC technicians and more — then book with confidence.</p>
            <form className="search-card" onSubmit={handleSearch}>
              <label className="search-field">{icon('8a1ed')}<select aria-label="Select a service" value={selectedService} onChange={(event) => setSelectedService(event.target.value)}><option value="">Select a service</option>{services.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>{icon('4fbca', 'chevron')}</label>
              <label className="search-field location-field">{icon('9a2f3')}<input aria-label="Your location" value={selectedLocation} onChange={(event) => setSelectedLocation(event.target.value)} placeholder="Your location (e.g. Colombo 05)" /></label>
              <button className="button search-button" type="submit">Search</button>
            </form>
            <div className="popular"><span>Popular:</span>{['Electrician', 'Plumber', 'AC repair', 'Cleaning'].map((label) => <button type="button" key={label} onClick={() => choosePopular(label)}>{label}</button>)}</div>
            <div className="hero-assurances">
              <span>{icon('4dd3d')} Admin-verified</span>
              <span>{icon('929f7')} Compare quotes</span>
              <span>{icon('04631')} Prices in LKR</span>
            </div>
          </div>
          <div className="worker-placeholder" aria-label="Worker photo placeholder">{icon('09119')}<span>Worker photo</span></div>
        </section>

        <section className="stats" aria-label="HomeFix statistics">
          {[
            ['500+', 'Providers'], ['10K+', 'Jobs done'], ['15 min', 'Avg response'], ['4.8 ★', 'Average rating'],
          ].map(([value, label]) => <div className="stat" key={label}><strong>{value}</strong><span>{label}</span></div>)}
        </section>

        <section className="section how-section" id="how">
          <div className="section-heading"><h2>Request, compare, book</h2><p>A simple four-step process, controlled end-to-end by the platform.</p></div>
          <div className="steps-grid">{steps.map((step, index) => <article className="step-card" key={step.title}><div className="step-top"><span className="step-icon">{icon(step.icon)}</span><span className="step-number">{index + 1}</span></div><h3>{step.title}</h3><p>{step.description}</p></article>)}</div>
        </section>

        <section className="section services-section" id="services">
          <div className="section-heading heading-row"><div><h2>Explore our services</h2><p>Verified professionals across the most common home-maintenance needs.</p></div><a className="button button-outline section-action" href="#providers">View all {icon('c4b94')}</a></div>
          <div className="services-grid">{services.map((item, index) => <a className="service-card" href="#providers" key={item.id}><span className="service-icon">{icon(item.icon || serviceIcons[index % serviceIcons.length])}</span><strong>{item.name}</strong><span className="service-count">{item.count || 'Verified providers'}</span></a>)}</div>
        </section>

        <section className="section providers-section" id="providers">
          <div className="section-heading heading-row"><h2>Top-rated professionals near you</h2><button className="button button-outline section-action" type="button" onClick={() => { setSelectedService(''); setSelectedLocation(''); }}>Browse all providers</button></div>
          {professionals.length ? (
            <div className="provider-grid" id="providers-list">{professionals.map((person) => <article className="provider-card" key={person.id}>
              <div className="provider-top"><span className={`avatar ${person.tone}`}>{person.initials}</span><div className="provider-name"><h3>{person.name}</h3><p>{person.role}</p></div></div>
            <div className="provider-rating"><strong>{icon('ea607')} {person.rating}</strong><span>({person.reviews})</span></div>
              <div className="provider-details"><span>{icon('ddfe2')} {person.area}</span><strong>{person.price}</strong></div>
              <span className="verified-label">{icon('e1dbb')} Verified</span><button className="profile-link" type="button" onClick={() => navigate(`/provider/${encodeURIComponent(person.id)}`)}>View profile</button>
            </article>)}</div>
          ) : <p className="provider-notice">No providers found for the selected filters.</p>}
        </section>

        <section className="trust-section" id="verified">
          <div className="trust-copy"><span className="trust-label">{icon('a9905')} Trust &amp; safety</span><h2>What does “Verified” mean on HomeFix?</h2><p>A provider is shown as Verified only after an administrator reviews their submitted evidence and records a decision. Private documents are never displayed publicly.</p></div>
          <div className="trust-points">{verificationPoints.map((point) => <div key={point}>{icon('e1dbb')}<span>{point}</span></div>)}</div>
        </section>

        <section className="provider-cta" id="signup"><div className="cta-panel"><div><h2>Are you a skilled worker?</h2><p>Create a professional profile, receive nearby job requests and build a trusted reputation.</p></div><button className="button search-button" type="button" onClick={() => openAuth('register', 'PROVIDER')}>Apply as a provider</button></div></section>
        </>}
      </main>

      <footer className="footer" id="contact">
        <div className="footer-main">
          <div className="footer-about"><a className="brand footer-brand" href="#home"><span className="brand-mark">{icon('77e75')}</span><span>HomeFix</span></a><p>Trusted home service professionals across Sri Lanka — verified providers, transparent quotations, tracked jobs.</p></div>
          <div className="footer-col"><h3>Services</h3><a href="#services">Electrical</a><a href="#services">Plumbing</a><a href="#services">AC repair</a><a href="#services">Cleaning</a><a href="#services">Carpentry</a><a href="#services">Painting</a></div>
          <div className="footer-col"><h3>Company</h3><a href="#how">How it works</a><a href="#verified">Verification policy</a><a href="#contact">Contact</a><a href="#privacy">Privacy notice</a></div>
          <div className="footer-col"><h3>For providers</h3><a href="#signup">Join HomeFix</a><a href="#guide">Provider guide</a><a href="#terms">Terms of service</a></div>
        </div>
        <div className="footer-bottom"><span>© 2026 HomeFix Sri Lanka · GEP4100 Software Design in Group · Academic prototype</span><div><a href="#privacy">Privacy</a><a href="#terms">Terms</a><a href="#contact">Support</a></div></div>
      </footer>

      {authMode ? (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAuthMode(null) }}>
          <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <div className="auth-modal-header"><h2 id="auth-title">{authMode === 'login' ? 'Log in to HomeFix' : 'Create a HomeFix account'}</h2><button type="button" className="close-btn" aria-label="Close" onClick={() => setAuthMode(null)}>×</button></div>
            <form onSubmit={handleAuthSubmit} className="auth-form">
              {authMode === 'register' ? <><label className="auth-field"><span>Account type</span><select value={authForm.role} onChange={(event) => setAuthForm({ ...authForm, role: event.target.value })}><option value="CUSTOMER">Customer</option><option value="PROVIDER">Service Provider</option></select></label><label className="auth-field"><span>Full name</span><input value={authForm.displayName} onChange={(event) => setAuthForm({ ...authForm, displayName: event.target.value })} placeholder="Nimal Perera" /></label><label className="auth-field"><span>Phone number</span><input value={authForm.phoneNumber} onChange={(event) => setAuthForm({ ...authForm, phoneNumber: event.target.value })} placeholder="0771234567" /></label></> : null}
              <label className="auth-field"><span>Email</span><input type="email" required value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} placeholder="you@example.com" /></label>
              <label className="auth-field"><span>Password {authMode === 'register' ? '(min 12 chars)' : ''}</span><input type="password" required minLength={authMode === 'register' ? 12 : 1} value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} placeholder="••••••••••••" /></label>
              {authMode === 'register' ? <label className="auth-checkbox"><input type="checkbox" checked={authForm.termsAccepted} onChange={(event) => setAuthForm({ ...authForm, termsAccepted: event.target.checked })} /><span>I accept the HomeFix Terms of Service &amp; Privacy Notice.</span></label> : null}
              {authError ? <p className="auth-error" role="alert">{authError}</p> : null}
              <button type="submit" className="button button-primary" disabled={authLoading}>{authLoading ? 'Please wait…' : authMode === 'login' ? 'Log in' : 'Sign up'}</button>
            </form>
          </section>
        </div>
      ) : null}
    </div>
  )
}

export default App
