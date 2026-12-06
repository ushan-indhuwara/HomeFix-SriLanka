import { useEffect, useState } from 'react'
import './App.css'
import { api, jsonBody, readSession, saveSession } from './api'

const serviceIcons = ['Electrical', 'Plumbing', 'AC Repair', 'Cleaning', 'Painting']
const serviceGlyphs = [
  'M13 2 4 14h7l-1 8 10-13h-7z',
  'M12 3c-2.7 4-6 7.1-6 11a6 6 0 0 0 12 0c0-3.9-3.3-7-6-11z',
  'M12 3v18M5 7l14 10M19 7 5 17M4 12h16',
  'M12 3 14 9l6 3-6 2-2 7-2-7-6-2 6-3 2-6z',
  'm14 4 6 6-9 9-6-6 9-9zM5 13l6 6M4 20l4-1',
]

function statusClass(status = '') {
  return status.toLowerCase().replaceAll('_', '-')
}

function formatDate(value) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? '-' : date.toLocaleString()
}

function formatMoney(value) {
  return `LKR ${Number(value || 0).toLocaleString()}`
}

function App() {
  const [session, setSession] = useState(() => readSession())
  const [dbStatus, setDbStatus] = useState('checking')
  const [services, setServices] = useState([])
  const [providers, setProviders] = useState([])
  const [landingCategory, setLandingCategory] = useState('')
  const [landingArea, setLandingArea] = useState('Colombo 05')
  const [activeView, setActiveView] = useState('overview')
  const [authMode, setAuthMode] = useState(null)
  const [authForm, setAuthForm] = useState({
    email: '',
    password: '',
    displayName: '',
    phoneNumber: '',
    role: 'CUSTOMER',
    termsAccepted: false,
  })
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [message, setMessage] = useState('')

  const [requests, setRequests] = useState([])
  const [quotations, setQuotations] = useState([])
  const [providerRequests, setProviderRequests] = useState([])
  const [providerQuotations, setProviderQuotations] = useState([])
  const [bookings, setBookings] = useState([])
  const [payments, setPayments] = useState([])
  const [adminData, setAdminData] = useState({
    dashboard: null,
    users: [],
    providers: [],
    requests: [],
    bookings: [],
  })
  const [providerProfile, setProviderProfile] = useState(null)
  const [providerProfileForm, setProviderProfileForm] = useState({
    businessName: '',
    description: '',
    categoryIds: [],
    serviceAreas: '',
    yearsExperience: '0',
    indicativePriceFromLkr: '',
    indicativePriceToLkr: '',
  })
  const [verificationReasons, setVerificationReasons] = useState({})
  const [requestForm, setRequestForm] = useState({
    categoryId: '',
    description: '',
    area: '',
    address: '',
    contactPreference: 'PHONE',
    preferredDateTime: '',
  })
  const [quoteModal, setQuoteModal] = useState(null)
  const [quoteForm, setQuoteForm] = useState({
    priceLkr: '',
    workScope: '',
    proposedDateTime: '',
    expiresAt: '',
    notes: '',
  })
  const [reviewForm, setReviewForm] = useState({})

  async function refreshAccountData(user = session?.user) {
    if (!user) return
    const next = { requests: [], quotations: [], providerRequests: [], providerQuotations: [], bookings: [], payments: [] }

    if (['CUSTOMER', 'PROVIDER'].includes(user.role)) {
      const [paymentList, bookingList] = await Promise.all([
        api('/payments/mine').catch(() => []),
        api('/bookings/mine').catch(() => []),
      ])
      next.payments = Array.isArray(paymentList) ? paymentList : []
      next.bookings = Array.isArray(bookingList) ? bookingList : []
    }

    if (user.role === 'CUSTOMER') {
      const customerRequests = await api('/requests/mine').catch(() => [])
      next.requests = Array.isArray(customerRequests) ? customerRequests : []
      const eligible = next.requests.filter((item) => ['OPEN', 'QUOTED'].includes(item.status))
      const quoteGroups = await Promise.all(
        eligible.map((item) => api(`/requests/${item.id}/quotations`).catch(() => [])),
      )
      next.quotations = eligible.flatMap((item, index) =>
        (Array.isArray(quoteGroups[index]) ? quoteGroups[index] : []).map((quote) => ({
          ...quote,
          requestId: item.id,
        })),
      )
    }

    if (user.role === 'PROVIDER') {
      const [available, submitted, profile] = await Promise.all([
        api('/provider/requests').catch(() => []),
        api('/provider/quotations').catch(() => []),
        api('/providers/profile/me').catch(() => null),
      ])
      next.providerRequests = Array.isArray(available) ? available : []
      next.providerQuotations = Array.isArray(submitted) ? submitted : []
      setProviderProfile(profile)
      if (profile) {
        setProviderProfileForm({
          businessName: profile.businessName || '',
          description: profile.description || '',
          categoryIds: Array.isArray(profile.categoryIds) ? profile.categoryIds : [],
          serviceAreas: Array.isArray(profile.serviceAreas) ? profile.serviceAreas.join(', ') : '',
          yearsExperience: String(profile.yearsExperience || 0),
          indicativePriceFromLkr: profile.indicativePriceFromLkr ?? '',
          indicativePriceToLkr: profile.indicativePriceToLkr ?? '',
        })
      }
    }

    if (user.role === 'ADMIN') {
      const [dashboard, users, providerList, requestList, bookingList] = await Promise.all([
        api('/admin/dashboard').catch(() => null),
        api('/admin/users').catch(() => []),
        api('/admin/providers?status=PENDING').catch(() => []),
        api('/admin/requests').catch(() => []),
        api('/admin/bookings').catch(() => []),
      ])
      setAdminData({
        dashboard,
        users: Array.isArray(users) ? users : [],
        providers: Array.isArray(providerList) ? providerList : [],
        requests: Array.isArray(requestList) ? requestList : [],
        bookings: Array.isArray(bookingList) ? bookingList : [],
      })
    }

    setRequests(next.requests)
    setQuotations(next.quotations)
    setProviderRequests(next.providerRequests)
    setProviderQuotations(next.providerQuotations)
    setBookings(next.bookings)
    setPayments(next.payments)
  }

  useEffect(() => {
    let active = true
    async function loadPublicData() {
      try {
        const [health, serviceList, providerList] = await Promise.all([
          api('/health').catch(() => null),
          api('/services').catch(() => []),
          api('/providers').catch(() => []),
        ])
        if (!active) return
        setDbStatus(health?.database === 'UP' ? 'connected' : 'offline')
        setServices(Array.isArray(serviceList) ? serviceList : [])
        setProviders(Array.isArray(providerList) ? providerList : [])
      } catch {
        if (active) setDbStatus('offline')
      }
    }
    loadPublicData()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!session?.user) return undefined
    const loadTimer = window.setTimeout(() => {
      refreshAccountData(session.user)
    }, 0)
    return () => window.clearTimeout(loadTimer)
  }, [session?.accessToken, session?.user])

  async function handleAuth(event) {
    event.preventDefault()
    setAuthError('')
    setAuthLoading(true)
    try {
      const payload = authMode === 'register'
        ? {
            email: authForm.email,
            password: authForm.password,
            role: authForm.role,
            displayName: authForm.displayName,
            phoneNumber: authForm.phoneNumber,
            termsAccepted: authForm.termsAccepted,
            termsVersion: 'v1.0',
          }
        : { email: authForm.email, password: authForm.password }
      const next = await api(authMode === 'register' ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: jsonBody(payload),
      })
      saveSession(next)
      setSession(next)
      setActiveView('overview')
      setAuthMode(null)
    } catch (error) {
      setAuthError(error.message)
    } finally {
      setAuthLoading(false)
    }
  }

  function logout() {
    saveSession(null)
    setSession(null)
    setActiveView('overview')
  }

  async function handleCreateRequest(event) {
    event.preventDefault()
    setMessage('')
    try {
      await api('/requests', {
        method: 'POST',
        body: jsonBody({ ...requestForm, photoUrls: [] }),
      })
      setRequestForm({
        categoryId: '',
        description: '',
        area: '',
        address: '',
        contactPreference: 'PHONE',
        preferredDateTime: '',
      })
      setMessage('Your service request is live.')
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function acceptQuotation(quotationId) {
    setMessage('')
    try {
      const booking = await api(`/quotations/${quotationId}/accept`, { method: 'POST' })
      setMessage(`Booking confirmed: ${booking.id.slice(0, 8).toUpperCase()}`)
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function submitQuotation(event) {
    event.preventDefault()
    setMessage('')
    try {
      await api(`/requests/${quoteModal.id}/quotations`, {
        method: 'POST',
        body: jsonBody({ ...quoteForm, priceLkr: Number(quoteForm.priceLkr) }),
      })
      setQuoteModal(null)
      setMessage('Quotation sent to the customer.')
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function updateBooking(bookingId, status) {
    setMessage('')
    try {
      await api(`/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: jsonBody({ status, reason: `Updated to ${status}` }),
      })
      setMessage(`Booking updated to ${status.replaceAll('_', ' ').toLowerCase()}.`)
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function submitReview(event, bookingId) {
    event.preventDefault()
    setMessage('')
    const review = reviewForm[bookingId] || {}
    try {
      await api('/reviews', {
        method: 'POST',
        body: jsonBody({
          bookingId,
          rating: Number(review.rating),
          comment: review.comment || '',
        }),
      })
      setMessage('Your review was submitted.')
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function payBooking(bookingId) {
    setMessage('')
    try {
      const checkout = await api(`/payments/bookings/${bookingId}/checkout`, {
        method: 'POST',
        body: jsonBody({ method: 'MOBILE_WALLET' }),
      })
      await api(`/payments/bookings/${bookingId}/confirm`, {
        method: 'POST',
        body: jsonBody({ providerPaymentId: checkout.providerPaymentId, outcome: 'PAID' }),
      })
      setMessage('Payment completed successfully.')
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function refundBooking(bookingId) {
    setMessage('')
    try {
      await api(`/payments/bookings/${bookingId}/refund`, {
        method: 'POST',
        body: jsonBody({ reason: 'Customer requested refund' }),
      })
      setMessage('Refund processed.')
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function saveProviderProfile(event) {
    event.preventDefault()
    setMessage('')
    if (!providerProfileForm.categoryIds.length || !providerProfileForm.serviceAreas.trim()) {
      setMessage('Select at least one service and enter at least one service area.')
      return
    }
    const body = {
      ...providerProfileForm,
      categoryIds: providerProfileForm.categoryIds,
      serviceAreas: providerProfileForm.serviceAreas.split(',').map((area) => area.trim()).filter(Boolean),
      yearsExperience: Number(providerProfileForm.yearsExperience),
      indicativePriceFromLkr: providerProfileForm.indicativePriceFromLkr === '' ? null : Number(providerProfileForm.indicativePriceFromLkr),
      indicativePriceToLkr: providerProfileForm.indicativePriceToLkr === '' ? null : Number(providerProfileForm.indicativePriceToLkr),
    }
    try {
      const saved = await api('/providers/profile', {
        method: providerProfile ? 'PUT' : 'POST',
        body: jsonBody(body),
      })
      setProviderProfile(saved)
      setMessage('Provider profile saved and submitted for admin review.')
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function decideProvider(providerId, status) {
    setMessage('')
    const reason = verificationReasons[providerId]?.trim()
    if (!reason) {
      setMessage('Add a decision reason before reviewing this provider.')
      return
    }
    try {
      await api(`/admin/providers/${providerId}/verification`, {
        method: 'PUT',
        body: jsonBody({ status, reason }),
      })
      setMessage(`Provider ${status.toLowerCase()}.`)
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  const role = session?.user?.role

  function openAuth(mode) {
    setAuthError('')
    setAuthMode(mode)
  }

  function renderLanding() {
    const categoryList = services.length
      ? services
      : serviceIcons.map((name, index) => ({ id: `fallback-${index}`, name }))
    const featuredProviders = providers.length ? providers : [
      { id: 'sample-1', businessName: 'Nimal Perera', description: 'Plumbing specialist · Colombo', serviceAreas: ['Colombo'], indicativePriceFromLkr: 1500, ratingAverage: 4.9 },
      { id: 'sample-2', businessName: 'Sajith Fernando', description: 'Electrical technician · Nugegoda', serviceAreas: ['Colombo'], indicativePriceFromLkr: 2200, ratingAverage: 4.8 },
      { id: 'sample-3', businessName: 'Pradeep Silva', description: 'AC installation · Colombo', serviceAreas: ['Colombo'], indicativePriceFromLkr: 3100, ratingAverage: 4.7 },
    ]
    const filteredProviders = featuredProviders.filter((provider) => {
      const searchableText = [provider.businessName, provider.description, provider.category, provider.categoryName, provider.serviceAreas]
        .flat()
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      const selectedService = categoryList.find((service) => service.name === landingCategory)
      const matchesCategory = !landingCategory
        || searchableText.includes(landingCategory.toLowerCase())
        || (selectedService && provider.categoryIds?.some((id) => String(id) === String(selectedService.id)))
      const areaQuery = landingArea.trim().toLowerCase()
      const matchesArea = !areaQuery || provider.serviceAreas?.some((area) => {
        const normalizedArea = String(area).toLowerCase()
        return normalizedArea.includes(areaQuery) || areaQuery.includes(normalizedArea)
      })
      return matchesCategory && matchesArea
    })

    function searchProviders(event) {
      event.preventDefault()
      document.getElementById('providers')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }

    function selectLandingCategory(category) {
      setLandingCategory(category)
      document.getElementById('providers')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }

    return (
      <>
        <section className="landing-hero">
          <div className="hero-copy">
            <div className="eyebrow-pill"><span className="eyebrow-dot"></span> Sri Lanka's trusted home services</div>
            <h1>Home repairs,<br /><span>handled.</span></h1>
            <p>Find dependable local professionals for every fix, refresh and home project. Compare clear quotes and book with confidence.</p>
            <form className="hero-search" onSubmit={searchProviders}>
              <label className="search-field"><span>What do you need?</span><select value={landingCategory} onChange={(event) => setLandingCategory(event.target.value)} aria-label="Choose a home service"><option value="">All services</option>{categoryList.map((service) => <option key={service.id} value={service.name}>{service.name}</option>)}</select></label>
              <label className="search-field location-field"><span>Service area</span><input value={landingArea} onChange={(event) => setLandingArea(event.target.value)} aria-label="Service area" placeholder="e.g. Colombo 05" /></label>
              <button type="submit" className="primary-button search-submit"><svg className="search-glyph" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg> Find a pro</button>
            </form>
            <div className="popular-searches"><span>Popular:</span>{['Electrical', 'Plumbing', 'AC Repair'].map((category) => <button key={category} type="button" onClick={() => selectLandingCategory(category)}>{category}</button>)}</div>
            <div className="trust-row">
              <span><b>✓</b> Verified professionals</span>
              <span><b>✓</b> Clear quotations</span>
              <span><b>✓</b> Prices in LKR</span>
            </div>
          </div>
          <div className="hero-visual" role="img" aria-label="Illustration of a home and a local service professional">
            <div className="scene-sun"></div>
            <div className="scene-house">
              <div className="scene-roof"></div>
              <div className="scene-house-body"><span></span><i></i></div>
            </div>
            <div className="scene-person"><span className="person-head"></span><span className="person-body"></span><span className="person-tool" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M14.5 6.5a5 5 0 0 0 6.3 6.3l-9.4 9.4a2.4 2.4 0 0 1-3.4-3.4l9.4-9.4a5 5 0 0 0-6.3-6.3l3 3-3.2 3.2-3-3a5 5 0 0 0 6.6.2Z" /></svg></span></div>
            <div className="hero-badge badge-top"><span className="badge-check">✓</span><span><strong>Verified pros</strong><small>Trusted local help</small></span></div>
            <div className="hero-badge badge-bottom"><strong>HomeFix</strong><span>Good help, right at home</span></div>
            <div className="scene-caption">LOCAL EXPERTS · REAL PEACE OF MIND</div>
          </div>
        </section>

        <section className="market-benefits" aria-label="HomeFix benefits"><span><b>01</b> Trusted local professionals</span><span><b>02</b> Itemised quotations</span><span><b>03</b> Book and track in one place</span></section>

        <section className="landing-services" id="services">
          <div className="section-heading">
            <div><span className="section-kicker">Browse the marketplace</span><h2>Find help for every corner</h2><p className="section-subtitle">Choose a service to see experienced professionals near you.</p></div>
            <button type="button" className="link-button" onClick={() => openAuth('register')}>All services <span aria-hidden="true">→</span></button>
          </div>
          <div className="service-grid">
            {categoryList.slice(0, 6).map((service, index) => (
              <button type="button" className={`service-card ${landingCategory === service.name ? 'is-selected' : ''}`} key={service.id} onClick={() => selectLandingCategory(service.name)}>
                <span className={`service-icon tone-${index % 5}`} aria-hidden="true"><svg viewBox="0 0 24 24"><path d={serviceGlyphs[index % serviceGlyphs.length]} /></svg></span>
                <span className="service-card-copy"><strong>{service.name}</strong><span>Explore experts <b aria-hidden="true">↗</b></span></span>
              </button>
            ))}
          </div>
        </section>

        <section className="how-section" id="how">
          <div className="section-heading">
            <div><span className="section-kicker">How it works</span><h2>From request to review</h2></div>
          </div>
          <div className="steps-grid">
            {[
              ['01', 'Describe the job', 'Add the service, location, timing, and details.'],
              ['02', 'Compare quotations', 'Review transparent prices and provider scope.'],
              ['03', 'Track the booking', 'Follow progress until the work is complete.'],
              ['04', 'Pay and review', 'Complete payment and share honest feedback.'],
            ].map(([number, title, text]) => (
              <article className="step-card" key={number}>
                <span>{number}</span><h3>{title}</h3><p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="providers-section" id="providers">
          <div className="section-heading">
            <div><span className="section-kicker">Made for your home</span><h2>{landingCategory ? `${landingCategory} professionals` : 'Top professionals near you'}</h2><p className="section-subtitle">Compare experience, ratings and starting prices before you book.</p></div>
            {landingCategory ? <button type="button" className="link-button clear-filter" onClick={() => setLandingCategory('')}>Clear filter <span aria-hidden="true">×</span></button> : null}
          </div>
          <div className="provider-grid">
            {filteredProviders.slice(0, 3).map((provider, index) => (
              <article className="provider-card" key={provider.id}>
                <div className="provider-cover"><span className={`provider-avatar tone-${index % 5}`}>{provider.businessName?.slice(0, 2).toUpperCase() || 'HF'}</span><span className="verified-label"><b>✓</b> Verified</span></div>
                <div className="provider-info">
                  <div className="provider-title"><h3>{provider.businessName}</h3><span className="provider-rating">★ {Number(provider.ratingAverage || 0).toFixed(1)}</span></div>
                  <p>{provider.description || 'Home service professional'}</p>
                </div>
                <div className="provider-meta">
                  <span>Starting from</span><strong>{provider.indicativePriceFromLkr != null ? formatMoney(provider.indicativePriceFromLkr) : 'Quote on request'}</strong>
                </div>
                <button type="button" className="secondary-button" onClick={() => openAuth('register')}>View professional <span aria-hidden="true">→</span></button>
              </article>
            ))}
            {!filteredProviders.length ? <div className="provider-empty"><strong>No professionals match this service yet.</strong><span>Try another category or clear the filter to explore all pros.</span></div> : null}
          </div>
        </section>
      </>
    )
  }

  function renderOverview() {
    const customerRequests = requests.length
    const activeBookings = bookings.filter((item) => !['COMPLETED', 'CANCELLED', 'DISPUTED'].includes(item.status)).length
    const paid = payments.filter((item) => item.status === 'PAID').length
    const cards = role === 'CUSTOMER'
      ? [
          ['Open requests', customerRequests, 'New job requests'],
          ['Active bookings', activeBookings, 'In progress'],
          ['Paid payments', paid, 'Completed payments'],
          ['Received quotes', quotations.length, 'Awaiting your decision'],
        ]
      : role === 'PROVIDER'
        ? [
            ['Available jobs', providerRequests.length, 'Matching your profile'],
            ['My quotations', providerQuotations.length, 'Submitted quotes'],
            ['Active bookings', activeBookings, 'Assigned work'],
            ['Payments', payments.length, 'Payment history'],
          ]
        : [
            ['Users', adminData.dashboard?.userCount || 0, 'Registered accounts'],
            ['Requests', adminData.dashboard?.requestCount || 0, 'Service requests'],
            ['Bookings', adminData.dashboard?.bookingCount || 0, 'All bookings'],
            ['Completed', adminData.dashboard?.completedJobs || 0, 'Finished jobs'],
          ]
    return (
      <>
        <div className="dashboard-heading">
          <div><span className="section-kicker">Dashboard</span><h1>Welcome back, {session?.user?.displayName || session?.user?.email}</h1></div>
        </div>
        {message ? <p className="app-message">{message}</p> : null}
        <div className="metric-grid">
          {cards.map(([title, value, caption]) => (
            <article className="metric-card" key={title}>
              <span>{title}</span><strong>{value}</strong><p>{caption}</p>
            </article>
          ))}
        </div>
      </>
    )
  }

  function renderCustomerRequests() {
    return (
      <div className="workspace-grid">
        <section className="panel">
          <div className="panel-heading"><div><span className="section-kicker">New request</span><h2>Describe your service need</h2></div></div>
          {message ? <p className="app-message">{message}</p> : null}
          <form className="request-form" onSubmit={handleCreateRequest}>
            <label><span>Service category</span><select required value={requestForm.categoryId} onChange={(e) => setRequestForm({ ...requestForm, categoryId: e.target.value })}><option value="">Choose a service</option>{services.map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label>
            <label><span>Area</span><input required value={requestForm.area} onChange={(e) => setRequestForm({ ...requestForm, area: e.target.value })} placeholder="Colombo 05" /></label>
            <label><span>Address</span><input required value={requestForm.address} onChange={(e) => setRequestForm({ ...requestForm, address: e.target.value })} placeholder="Street address" /></label>
            <label><span>Preferred date</span><input required type="datetime-local" value={requestForm.preferredDateTime} onChange={(e) => setRequestForm({ ...requestForm, preferredDateTime: e.target.value })} /></label>
            <label><span>Contact preference</span><select value={requestForm.contactPreference} onChange={(e) => setRequestForm({ ...requestForm, contactPreference: e.target.value })}><option value="PHONE">Phone</option><option value="EMAIL">Email</option></select></label>
            <label className="full-field"><span>Job description</span><textarea required maxLength={3000} value={requestForm.description} onChange={(e) => setRequestForm({ ...requestForm, description: e.target.value })} placeholder="Explain the problem and any details the provider should know" /></label>
            <button className="primary-button" type="submit">Submit request</button>
          </form>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><span className="section-kicker">Your requests</span><h2>Active jobs</h2></div></div>
          <div className="list-stack">
            {requests.map((request) => (
              <article className="list-card" key={request.id}>
                <div className="list-card-main"><span className={`status-badge ${statusClass(request.status)}`}>{request.status}</span><h3>{request.description}</h3><p>{request.area} · {formatDate(request.preferredDateTime)}</p></div>
                {quotations.filter((quote) => quote.requestId === request.id).map((quote) => (
                  <div className="inline-action" key={quote.id}><div><strong>{formatMoney(quote.priceLkr)}</strong><span>{quote.workScope}</span></div>{quote.status === 'ACTIVE' ? <button type="button" className="small-button" onClick={() => acceptQuotation(quote.id)}>Accept quote</button> : <span className={`status-badge ${statusClass(quote.status)}`}>{quote.status}</span>}</div>
                ))}
              </article>
            ))}
            {!requests.length ? <div className="empty-state"><strong>No service requests yet</strong><p>Submit your first request using the form.</p></div> : null}
          </div>
        </section>
      </div>
    )
  }

  function renderBookings() {
    return (
      <div className="panel">
        <div className="panel-heading"><div><span className="section-kicker">Booking management</span><h2>{role === 'CUSTOMER' ? 'My bookings' : 'Assigned bookings'}</h2></div></div>
        {message ? <p className="app-message">{message}</p> : null}
        <div className="list-stack">
          {bookings.map((booking) => {
            const payment = payments.find((item) => item.bookingId === booking.id)
            const review = reviewForm[booking.id] || {}
            return (
              <article className="booking-card" key={booking.id}>
                <div className="booking-main"><span className={`status-badge ${statusClass(booking.status)}`}>{booking.status.replaceAll('_', ' ')}</span><h3>{booking.description}</h3><p>{booking.area} · Booking #{booking.id.slice(0, 8)}</p></div>
                <div className="booking-actions">
                  {role === 'PROVIDER' && booking.status === 'CONFIRMED' ? <button type="button" className="small-button" onClick={() => updateBooking(booking.id, 'SCHEDULED')}>Mark scheduled</button> : null}
                  {role === 'PROVIDER' && booking.status === 'SCHEDULED' ? <button type="button" className="small-button" onClick={() => updateBooking(booking.id, 'IN_PROGRESS')}>Start work</button> : null}
                  {role === 'PROVIDER' && booking.status === 'IN_PROGRESS' ? <button type="button" className="small-button" onClick={() => updateBooking(booking.id, 'AWAITING_CUSTOMER_CONFIRMATION')}>Work completed</button> : null}
                  {role === 'CUSTOMER' && booking.status === 'AWAITING_CUSTOMER_CONFIRMATION' ? <><button type="button" className="small-button" onClick={() => updateBooking(booking.id, 'COMPLETED')}>Confirm completion</button><button type="button" className="ghost-button" onClick={() => updateBooking(booking.id, 'DISPUTED')}>Report dispute</button></> : null}
                  {role === 'CUSTOMER' && payment?.status !== 'PAID' && payment?.status !== 'REFUNDED' ? <button type="button" className="small-button" onClick={() => payBooking(booking.id)}>Pay booking</button> : null}
                  {role === 'CUSTOMER' && payment?.status === 'PAID' ? <button type="button" className="ghost-button" onClick={() => refundBooking(booking.id)}>Request refund</button> : null}
                </div>
                {role === 'CUSTOMER' && booking.status === 'COMPLETED' ? (
                  <form className="review-form" onSubmit={(event) => submitReview(event, booking.id)}>
                    <select required value={review.rating || ''} onChange={(e) => setReviewForm({ ...reviewForm, [booking.id]: { ...review, rating: e.target.value } })}><option value="">Rating</option>{[1,2,3,4,5].map((rating) => <option value={rating} key={rating}>{rating} stars</option>)}</select>
                    <input maxLength={2000} value={review.comment || ''} onChange={(e) => setReviewForm({ ...reviewForm, [booking.id]: { ...review, comment: e.target.value } })} placeholder="Write a review" />
                    <button type="submit" className="small-button">Submit review</button>
                  </form>
                ) : null}
              </article>
            )
          })}
          {!bookings.length ? <div className="empty-state"><strong>No bookings found</strong><p>Bookings appear after a quotation is accepted.</p></div> : null}
        </div>
      </div>
    )
  }

  function renderProviderProfile() {
    const status = providerProfile?.verificationStatus
    return (
      <div className="panel">
        <div className="panel-heading">
          <div><span className="section-kicker">Provider onboarding</span><h2>{providerProfile ? 'Your professional profile' : 'Set up your provider profile'}</h2></div>
          {status ? <span className={`status-badge ${statusClass(status)}`}>{status.replaceAll('_', ' ')}</span> : null}
        </div>
        {message ? <p className="app-message">{message}</p> : null}
        {status === 'PENDING' ? <p className="app-message">Your profile is awaiting admin verification. Matching customer requests become available after approval.</p> : null}
        {status === 'REJECTED' || status === 'CHANGES_REQUESTED' ? <p className="app-message">Please update your profile and save it again to resubmit for review.</p> : null}
        <form className="request-form provider-profile-form" onSubmit={saveProviderProfile}>
          <label><span>Business name</span><input required maxLength={160} value={providerProfileForm.businessName} onChange={(e) => setProviderProfileForm({ ...providerProfileForm, businessName: e.target.value })} /></label>
          <label><span>Years of experience</span><input type="number" min="0" max="100" value={providerProfileForm.yearsExperience} onChange={(e) => setProviderProfileForm({ ...providerProfileForm, yearsExperience: e.target.value })} /></label>
          <label className="full-field"><span>Professional description</span><textarea required maxLength={3000} value={providerProfileForm.description} onChange={(e) => setProviderProfileForm({ ...providerProfileForm, description: e.target.value })} /></label>
          <fieldset className="category-options full-field">
            <legend>Services you provide</legend>
            <div>{services.map((service) => (
              <label key={service.id}><input type="checkbox" checked={providerProfileForm.categoryIds.includes(service.id)} onChange={(event) => setProviderProfileForm({
                ...providerProfileForm,
                categoryIds: event.target.checked
                  ? [...providerProfileForm.categoryIds, service.id]
                  : providerProfileForm.categoryIds.filter((id) => id !== service.id),
              })} /><span>{service.name}</span></label>
            ))}</div>
          </fieldset>
          <label className="full-field"><span>Service areas (comma-separated, e.g. Colombo 05, Nugegoda)</span><input required value={providerProfileForm.serviceAreas} onChange={(e) => setProviderProfileForm({ ...providerProfileForm, serviceAreas: e.target.value })} /></label>
          <label><span>Indicative minimum price (LKR)</span><input type="number" min="0" value={providerProfileForm.indicativePriceFromLkr} onChange={(e) => setProviderProfileForm({ ...providerProfileForm, indicativePriceFromLkr: e.target.value })} /></label>
          <label><span>Indicative maximum price (LKR)</span><input type="number" min="0" value={providerProfileForm.indicativePriceToLkr} onChange={(e) => setProviderProfileForm({ ...providerProfileForm, indicativePriceToLkr: e.target.value })} /></label>
          <button type="submit" className="primary-button">{providerProfile ? 'Save profile' : 'Submit for verification'}</button>
        </form>
      </div>
    )
  }

  function renderProvider() {
    return (
      <div className="workspace-grid">
        <section className="panel">
          <div className="panel-heading"><div><span className="section-kicker">Marketplace</span><h2>Available service requests</h2></div></div>
          {message ? <p className="app-message">{message}</p> : null}
          {!providerProfile ? <div className="empty-state"><strong>Finish your provider profile first</strong><p>Complete your profile and wait for admin approval to access matching requests.</p><button type="button" className="small-button" onClick={() => setActiveView('profile')}>Set up profile</button></div> : null}
          {providerProfile && providerProfile.verificationStatus !== 'APPROVED' ? <div className="empty-state"><strong>Profile {providerProfile.verificationStatus.toLowerCase().replaceAll('_', ' ')}</strong><p>Job requests are available after an administrator approves your provider profile.</p></div> : null}
          <div className="list-stack">
            {providerRequests.map((request) => (
              <article className="list-card" key={request.id}><div className="list-card-main"><span className={`status-badge ${statusClass(request.status)}`}>{request.status}</span><h3>{request.description}</h3><p>{request.area} · {formatDate(request.preferredDateTime)}</p></div><button type="button" className="small-button" onClick={() => { setQuoteModal(request); setQuoteForm({ priceLkr: '', workScope: '', proposedDateTime: '', expiresAt: '', notes: '' }) }}>Submit quotation</button></article>
            ))}
            {!providerRequests.length ? <div className="empty-state"><strong>No matching requests</strong><p>Approved providers only see requests in their category and service areas.</p></div> : null}
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><span className="section-kicker">My activity</span><h2>Submitted quotations</h2></div></div>
          <div className="list-stack">
            {providerQuotations.map((quote) => <article className="list-card" key={quote.id}><div className="list-card-main"><span className={`status-badge ${statusClass(quote.status)}`}>{quote.status}</span><h3>{formatMoney(quote.priceLkr)}</h3><p>{quote.workScope}</p></div></article>)}
            {!providerQuotations.length ? <div className="empty-state"><strong>No quotations submitted</strong><p>Your quotes will appear here.</p></div> : null}
          </div>
        </section>
      </div>
    )
  }

  function renderPayments() {
    return (
      <div className="panel">
        <div className="panel-heading"><div><span className="section-kicker">Transactions</span><h2>Payment history</h2></div></div>
        {message ? <p className="app-message">{message}</p> : null}
        <div className="table-wrap">
          <table><thead><tr><th>Payment</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th><th>Receipt</th></tr></thead><tbody>
            {payments.map((payment) => <tr key={payment.id}><td>#{payment.id.slice(0, 8)}</td><td>{formatMoney(payment.amountLkr)}</td><td>{payment.method}</td><td><span className={`status-badge ${statusClass(payment.status)}`}>{payment.status}</span></td><td>{formatDate(payment.createdAt)}</td><td>{payment.receipt?.receiptNumber || '-'}</td></tr>)}
          </tbody></table>
          {!payments.length ? <div className="empty-state"><strong>No payment history</strong><p>Transactions appear after a booking is paid.</p></div> : null}
        </div>
      </div>
    )
  }

  function renderAdmin() {
    const dashboard = adminData.dashboard || {}
    return (
      <div className="panel">
        <div className="panel-heading"><div><span className="section-kicker">Administration</span><h2>{activeView === 'providers' ? 'Provider verification' : 'Platform overview'}</h2></div></div>
        {message ? <p className="app-message">{message}</p> : null}
        {activeView === 'overview' ? <div className="metric-grid">
          {[['Users', dashboard.userCount], ['Pending providers', dashboard.pendingVerifications], ['Requests', dashboard.requestCount], ['Bookings', dashboard.bookingCount], ['Completed', dashboard.completedJobs], ['Complaints', dashboard.complaintCount]].map(([label, value]) => <article className="metric-card" key={label}><span>{label}</span><strong>{value || 0}</strong></article>)}
        </div> : null}
        {activeView === 'overview' ? <div className="admin-columns">
          <section><h3>Recent users</h3><div className="table-wrap"><table><thead><tr><th>Email</th><th>Role</th><th>Status</th></tr></thead><tbody>{adminData.users.slice(0, 8).map((user) => <tr key={user.id}><td>{user.email}</td><td>{user.role}</td><td>{user.accountStatus}</td></tr>)}</tbody></table></div></section>
          <section><h3>Provider profiles</h3><div className="table-wrap"><table><thead><tr><th>Business</th><th>Status</th></tr></thead><tbody>{adminData.providers.slice(0, 8).map((provider) => <tr key={provider.id}><td>{provider.businessName}</td><td>{provider.verificationStatus}</td></tr>)}</tbody></table></div></section>
        </div> : null}
        {activeView === 'providers' ? <div className="list-stack">
          {adminData.providers.map((provider) => (
            <article className="verification-card" key={provider.id}>
              <div><span className={`status-badge ${statusClass(provider.verificationStatus)}`}>{provider.verificationStatus}</span><h3>{provider.businessName}</h3><p>{provider.description}</p><small>{provider.categoryIds?.join(', ')} · {provider.serviceAreas?.join(', ')}</small></div>
              <label><span>Review reason</span><input value={verificationReasons[provider.id] || ''} onChange={(event) => setVerificationReasons({ ...verificationReasons, [provider.id]: event.target.value })} placeholder="Verification decision reason" /></label>
              <div className="booking-actions"><button type="button" className="small-button" onClick={() => decideProvider(provider.id, 'APPROVED')}>Approve</button><button type="button" className="ghost-button" onClick={() => decideProvider(provider.id, 'CHANGES_REQUESTED')}>Request changes</button><button type="button" className="ghost-button" onClick={() => decideProvider(provider.id, 'REJECTED')}>Reject</button></div>
            </article>
          ))}
          {!adminData.providers.length ? <div className="empty-state"><strong>No pending provider profiles</strong><p>New provider applications will appear here.</p></div> : null}
        </div> : null}
      </div>
    )
  }

  function renderApp() {
    const navItems = role === 'CUSTOMER'
      ? [['overview', 'Overview'], ['requests', 'Requests'], ['bookings', 'Bookings'], ['payments', 'Payments']]
      : role === 'PROVIDER'
        ? [['overview', 'Overview'], ['profile', 'My profile'], ['jobs', 'Jobs'], ['bookings', 'Bookings'], ['payments', 'Payments']]
        : [['overview', 'Overview'], ['providers', 'Verify providers']]
    return (
      <div className="app-shell">
        <aside className="sidebar">
          <button type="button" className="brand-button" onClick={() => setActiveView('overview')}><span className="brand-mark">H</span><span>HomeFix</span></button>
          <nav className="sidebar-nav" aria-label="Account navigation">
            {navItems.map(([view, label]) => <button type="button" key={view} className={activeView === view ? 'active' : ''} onClick={() => setActiveView(view)}>{label}</button>)}
          </nav>
          <div className="sidebar-account"><span>{session?.user?.displayName || session?.user?.email}</span><small>{role}</small><button type="button" onClick={logout}>Log out</button></div>
        </aside>
        <main className="dashboard-main">
          <header className="dashboard-topbar"><div><strong>{role === 'CUSTOMER' ? 'Customer workspace' : role === 'PROVIDER' ? 'Provider workspace' : 'Admin console'}</strong><span className={dbStatus === 'connected' ? 'online' : 'offline'}>{dbStatus === 'connected' ? 'Online' : 'Offline'}</span></div><button type="button" className="avatar-button">{(session?.user?.displayName || session?.user?.email || 'U').slice(0, 2).toUpperCase()}</button></header>
          <div className="dashboard-content">
            {role === 'ADMIN' && activeView === 'overview' ? renderAdmin() : null}
            {role !== 'ADMIN' && activeView === 'overview' ? renderOverview() : null}
            {role === 'CUSTOMER' && activeView === 'requests' ? renderCustomerRequests() : null}
            {role === 'PROVIDER' && activeView === 'profile' ? renderProviderProfile() : null}
            {role === 'PROVIDER' && activeView === 'jobs' ? renderProvider() : null}
            {activeView === 'bookings' ? renderBookings() : null}
            {activeView === 'payments' ? renderPayments() : null}
            {role === 'ADMIN' && activeView === 'providers' ? renderAdmin() : null}
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className={session?.user ? 'site-root signed-in' : 'site-root'}>
      {session?.user ? renderApp() : (
        <>
          <header className="public-header">
            <button type="button" className="brand-button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><span className="brand-mark">H</span><span>HomeFix</span></button>
            <nav className="public-nav" aria-label="Public navigation"><a href="#services">Services</a><a href="#providers">Providers</a><a href="#how">How it works</a></nav>
            <div className="public-actions"><button type="button" className="ghost-button" onClick={() => openAuth('login')}>Log in</button><button type="button" className="primary-button" onClick={() => openAuth('register')}>Get started</button></div>
          </header>
          <main>{renderLanding()}</main>
          <footer className="public-footer"><div className="brand-button"><span className="brand-mark">H</span><span>HomeFix</span></div><p>Trusted home services across Sri Lanka.</p><div><a href="#services">Services</a><a href="#providers">Providers</a><button type="button" onClick={() => openAuth('login')}>Sign in</button></div></footer>
        </>
      )}

      {quoteModal ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-heading"><div><span className="section-kicker">New quotation</span><h2>Submit your quote</h2></div><button type="button" className="close-button" onClick={() => setQuoteModal(null)}>×</button></div>
            <p className="modal-context">{quoteModal.description}</p>
            <form className="request-form" onSubmit={submitQuotation}>
              <label><span>Price (LKR)</span><input required type="number" min="1" value={quoteForm.priceLkr} onChange={(e) => setQuoteForm({ ...quoteForm, priceLkr: e.target.value })} /></label>
              <label><span>Proposed date</span><input required type="datetime-local" value={quoteForm.proposedDateTime} onChange={(e) => setQuoteForm({ ...quoteForm, proposedDateTime: e.target.value })} /></label>
              <label><span>Quote expiry</span><input required type="datetime-local" value={quoteForm.expiresAt} onChange={(e) => setQuoteForm({ ...quoteForm, expiresAt: e.target.value })} /></label>
              <label className="full-field"><span>Work scope</span><textarea required maxLength={3000} value={quoteForm.workScope} onChange={(e) => setQuoteForm({ ...quoteForm, workScope: e.target.value })} /></label>
              <label className="full-field"><span>Notes</span><textarea maxLength={1000} value={quoteForm.notes} onChange={(e) => setQuoteForm({ ...quoteForm, notes: e.target.value })} /></label>
              <button type="submit" className="primary-button">Send quotation</button>
            </form>
          </div>
        </div>
      ) : null}

      {authMode ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card auth-card">
            <div className="modal-heading"><div><span className="section-kicker">{authMode === 'login' ? 'Welcome back' : 'Join HomeFix'}</span><h2>{authMode === 'login' ? 'Sign in to your account' : 'Create your account'}</h2></div><button type="button" className="close-button" onClick={() => setAuthMode(null)}>×</button></div>
            <form className="auth-form" onSubmit={handleAuth}>
              {authMode === 'register' ? <>
                <label><span>Account type</span><select value={authForm.role} onChange={(e) => setAuthForm({ ...authForm, role: e.target.value })}><option value="CUSTOMER">Customer</option><option value="PROVIDER">Service Provider</option></select></label>
                <label><span>Full name</span><input value={authForm.displayName} onChange={(e) => setAuthForm({ ...authForm, displayName: e.target.value })} placeholder="Nimal Perera" /></label>
                <label><span>Phone number</span><input value={authForm.phoneNumber} onChange={(e) => setAuthForm({ ...authForm, phoneNumber: e.target.value })} placeholder="0771234567" /></label>
              </> : null}
              <label><span>Email address</span><input required type="email" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} placeholder="you@example.com" /></label>
              <label><span>Password</span><input required type="password" minLength={authMode === 'register' ? 12 : 1} value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} placeholder="••••••••••••" /></label>
              {authMode === 'register' ? <label className="checkbox-row"><input type="checkbox" required checked={authForm.termsAccepted} onChange={(e) => setAuthForm({ ...authForm, termsAccepted: e.target.checked })} /><span>I accept the Terms of Service and Privacy Notice.</span></label> : null}
              {authError ? <p className="auth-error">{authError}</p> : null}
              <button type="submit" className="primary-button" disabled={authLoading}>{authLoading ? 'Please wait...' : authMode === 'login' ? 'Sign in' : 'Create account'}</button>
            </form>
            <p className="auth-switch">{authMode === 'login' ? 'New to HomeFix?' : 'Already have an account?' } <button type="button" onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}>{authMode === 'login' ? 'Create account' : 'Sign in'}</button></p>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default App
