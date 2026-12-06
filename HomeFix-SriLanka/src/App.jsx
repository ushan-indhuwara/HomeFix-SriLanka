import { useEffect, useState } from 'react'
import './App.css'
import { api, jsonBody, readSession, saveSession } from './api'

const stats = [
  { value: '500+', label: 'Members' },
  { value: '10K+', label: 'Jobs done' },
  { value: '15 min', label: 'Avg response' },
  { value: '4.8 ★', label: 'Rating' },
]

const steps = [
  {
    number: '1',
    title: 'Request service',
    text: 'Tell us the job, your location, and your ideal timeline.',
  },
  {
    number: '2',
    title: 'Compare quotes',
    text: 'Review verified professionals and transparent estimates.',
  },
  {
    number: '3',
    title: 'Book & track',
    text: 'Choose the right fit and follow your project in real time.',
  },
  {
    number: '4',
    title: 'Review & pay',
    text: 'Leave feedback and complete payment once the work is done.',
  },
]

const fallbackServices = [
  { id: 'electrical', name: 'Electrical', icon: '⚡', tint: 'blue' },
  { id: 'plumbing', name: 'Plumbing', icon: '🔧', tint: 'cyan' },
  { id: 'ac-repair', name: 'AC Repair', icon: '❄️', tint: 'sky' },
  { id: 'cleaning', name: 'Cleaning', icon: '🧼', tint: 'green' },
  { id: 'painting', name: 'Painting', icon: '🎨', tint: 'purple' },
]

const fallbackProfessionals = [
  {
    id: 'sample-1',
    name: 'Nimal Perera',
    role: 'Plumbing specialist',
    price: 'LKR 1,500',
    rating: '4.9',
    badge: 'Top rated',
    tone: 'rose',
  },
  {
    id: 'sample-2',
    name: 'Sajith Fernando',
    role: 'Electrical technician',
    price: 'LKR 2,200',
    rating: '4.8',
    badge: 'Verified',
    tone: 'gold',
  },
  {
    id: 'sample-3',
    name: 'Pradeep Silva',
    role: 'AC installation',
    price: 'LKR 3,100',
    rating: '4.7',
    badge: 'Fast response',
    tone: 'cyan',
  },
  {
    id: 'sample-4',
    name: 'Lahiru Wimal',
    role: 'Painting contractor',
    price: 'LKR 1,900',
    rating: '4.9',
    badge: 'Popular',
    tone: 'violet',
  },
]

const checklist = [
  'A verified badge is only given after identity and trade checks.',
  'Each professional has customer reviews and recent service history.',
  'We confirm licensing, experience, and pricing transparency before listing.',
]

const footerGroups = [
  {
    title: 'HomeFix',
    links: ['About us', 'How it works', 'Careers', 'Press'],
  },
  {
    title: 'Services',
    links: ['Plumbing', 'Electrical', 'Cleaning', 'Painting'],
  },
  {
    title: 'Company',
    links: ['FAQs', 'Privacy', 'Terms', 'Contact'],
  },
  {
    title: 'Support',
    links: ['Help center', 'Trust & safety', 'Partnerships', 'Insurance'],
  },
]

const serviceVisuals = [
  { icon: '⚡', tint: 'blue' },
  { icon: '🔧', tint: 'cyan' },
  { icon: '❄️', tint: 'sky' },
  { icon: '🧼', tint: 'green' },
  { icon: '🎨', tint: 'purple' },
]

const avatarTones = ['rose', 'gold', 'cyan', 'violet']

function formatProviderCard(provider, index) {
  const priceText =
    provider.indicativePriceFromLkr != null
      ? `LKR ${Number(provider.indicativePriceFromLkr).toLocaleString()}`
      : 'Quote on request'
  const areas = Array.isArray(provider.serviceAreas) ? provider.serviceAreas.join(', ') : ''
  return {
    id: provider.id,
    name: provider.businessName,
    role: areas ? `${areas}${provider.yearsExperience ? ` • ${provider.yearsExperience} yrs` : ''}` : provider.description,
    price: priceText,
    rating: Number(provider.ratingAverage || 0).toFixed(1),
    badge: 'Verified',
    tone: avatarTones[index % avatarTones.length],
  }
}

function App() {
  const [dbStatus, setDbStatus] = useState('checking')
  const [services, setServices] = useState(fallbackServices)
  const [professionals, setProfessionals] = useState(fallbackProfessionals)
  const [usingLiveData, setUsingLiveData] = useState(false)
  const [selectedService, setSelectedService] = useState('')
  const [selectedLocation, setSelectedLocation] = useState('')
  const [selectedAvailability, setSelectedAvailability] = useState('')
  const [searchMessage, setSearchMessage] = useState('')
  const [session, setSession] = useState(() => readSession())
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
  const [bookings, setBookings] = useState([])
  const [payments, setPayments] = useState([])
  const [paymentMessage, setPaymentMessage] = useState('')
  const [requests, setRequests] = useState([])
  const [quotations, setQuotations] = useState([])
  const [providerRequests, setProviderRequests] = useState([])
  const [providerQuotations, setProviderQuotations] = useState([])
  const [accountMessage, setAccountMessage] = useState('')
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
  })
  const [reviewForm, setReviewForm] = useState({})

  useEffect(() => {
    if (!session?.accessToken) {
      setBookings([])
      setPayments([])
      return
    }
    let active = true
    async function loadAccountActivity() {
      try {
        const requests = [api('/payments/mine')]
        if (session.user?.role === 'CUSTOMER' || session.user?.role === 'PROVIDER') {
          requests.push(api('/bookings/mine'))
        }
        const [paymentList, bookingList = []] = await Promise.all(requests)
        if (!active) return
        setPayments(Array.isArray(paymentList) ? paymentList : [])
        setBookings(Array.isArray(bookingList) ? bookingList : [])

        if (session.user.role === 'CUSTOMER') {
          const customerRequests = await api('/requests/mine')
          if (active) setRequests(Array.isArray(customerRequests) ? customerRequests : [])
          const eligibleRequests = (customerRequests || []).filter((item) =>
            ['OPEN', 'QUOTED'].includes(item.status),
          )
          const quoteLists = await Promise.all(
            eligibleRequests.map((item) =>
              api(`/requests/${item.id}/quotations`).catch(() => []),
            ),
          )
          if (active) {
            setQuotations(
              eligibleRequests.flatMap((item, index) =>
                quoteLists[index].map((quote) => ({ ...quote, requestId: item.id })),
              ),
            )
          }
        } else if (session.user.role === 'PROVIDER') {
          const [availableRequests, submittedQuotes] = await Promise.all([
            api('/provider/requests'),
            api('/provider/quotations'),
          ])
          if (active) {
            setProviderRequests(Array.isArray(availableRequests) ? availableRequests : [])
            setProviderQuotations(Array.isArray(submittedQuotes) ? submittedQuotes : [])
          }
        }
      } catch (error) {
        if (active) setPaymentMessage(error.message)
      }
    }
    loadAccountActivity()
    return () => {
      active = false
    }
  }, [session?.accessToken, session?.user?.role])

  useEffect(() => {
    let active = true

    async function loadInitialData() {
      try {
        const [health, serviceList, providerList] = await Promise.all([
          api('/health'),
          api('/services'),
          api('/providers'),
        ])
        if (!active) return

        const isUp = health?.database === 'UP'
        setDbStatus(isUp ? 'connected' : 'offline')

        if (Array.isArray(serviceList) && serviceList.length > 0) {
          setServices(
            serviceList.map((item, idx) => ({
              id: item.id,
              name: item.name,
              ...serviceVisuals[idx % serviceVisuals.length],
            })),
          )
        }

        if (Array.isArray(providerList) && providerList.length > 0) {
          setProfessionals(providerList.map(formatProviderCard))
          setUsingLiveData(true)
        } else if (isUp) {
          setUsingLiveData(true)
          setSearchMessage('Database connected. No approved providers in the database yet (showing sample cards).')
        }
      } catch {
        if (!active) return
        setDbStatus('offline')
      }
    }

    loadInitialData()
    return () => {
      active = false
    }
  }, [])

  async function handleSearch(event) {
    event.preventDefault()
    if (dbStatus !== 'connected') {
      setSearchMessage('Start the backend server on port 8080 to search live MongoDB records.')
      return
    }

    const params = new URLSearchParams()
    if (selectedService) params.set('categoryId', selectedService)
    if (selectedLocation) params.set('area', selectedLocation)
    if (selectedAvailability) params.set('availability', selectedAvailability)

    try {
      const query = params.toString()
      const results = await api(`/providers${query ? `?${query}` : ''}`)
      if (Array.isArray(results) && results.length > 0) {
        setProfessionals(results.map(formatProviderCard))
        setSearchMessage(`Found ${results.length} verified provider(s) from MongoDB.`)
      } else {
        setProfessionals([])
        setSearchMessage('No approved providers matched that filter in MongoDB.')
      }
    } catch (error) {
      setSearchMessage(error.message)
    }
  }

  async function handleAuthSubmit(event) {
    event.preventDefault()
    setAuthError('')
    setAuthLoading(true)
    try {
      const path = authMode === 'register' ? '/auth/register' : '/auth/login'
      const payload =
        authMode === 'register'
          ? {
              email: authForm.email,
              password: authForm.password,
              role: authForm.role,
              displayName: authForm.displayName || undefined,
              phoneNumber: authForm.phoneNumber || undefined,
              termsAccepted: authForm.termsAccepted,
              termsVersion: 'v1.0',
            }
          : {
              email: authForm.email,
              password: authForm.password,
            }
      const nextSession = await api(path, {
        method: 'POST',
        body: jsonBody(payload),
      })
      saveSession(nextSession)
      setSession(nextSession)
      setAuthMode(null)
      setAuthForm({
        email: '',
        password: '',
        displayName: '',
        phoneNumber: '',
        role: 'CUSTOMER',
        termsAccepted: false,
      })
    } catch (error) {
      setAuthError(error.message)
    } finally {
      setAuthLoading(false)
    }
  }

  function handleLogout() {
    saveSession(null)
    setSession(null)
  }

  async function handlePay(bookingId) {
    setPaymentMessage('')
    try {
      const checkout = await api(`/payments/bookings/${bookingId}/checkout`, {
        method: 'POST',
        body: jsonBody({ method: 'MOBILE_WALLET' }),
      })
      const payment = await api(`/payments/bookings/${bookingId}/confirm`, {
        method: 'POST',
        body: jsonBody({
          providerPaymentId: checkout.providerPaymentId,
          outcome: 'PAID',
        }),
      })
      setPayments((current) => [
        payment,
        ...current.filter((item) => item.bookingId !== payment.bookingId),
      ])
      setPaymentMessage(`Payment received. Receipt ${payment.receipt.receiptNumber}`)
    } catch (error) {
      setPaymentMessage(error.message)
    }
  }

  async function handleRefund(bookingId) {
    setPaymentMessage('')
    try {
      const payment = await api(`/payments/bookings/${bookingId}/refund`, {
        method: 'POST',
        body: jsonBody({ reason: 'Customer requested refund' }),
      })
      setPayments((current) => [
        payment,
        ...current.filter((item) => item.bookingId !== payment.bookingId),
      ])
      setPaymentMessage(`Refund processed: ${payment.refund.refundReference}`)
    } catch (error) {
      setPaymentMessage(error.message)
    }
  }

  async function refreshMarketplace() {
    if (!session?.user) return
    setAccountMessage('')
    try {
      if (session.user.role === 'CUSTOMER') {
        const customerRequests = await api('/requests/mine')
        setRequests(Array.isArray(customerRequests) ? customerRequests : [])
        const eligibleRequests = (customerRequests || []).filter((item) =>
          ['OPEN', 'QUOTED'].includes(item.status),
        )
        const quoteLists = await Promise.all(
          eligibleRequests.map((item) =>
            api(`/requests/${item.id}/quotations`).catch(() => []),
          ),
        )
        setQuotations(
          eligibleRequests.flatMap((item, index) =>
            quoteLists[index].map((quote) => ({ ...quote, requestId: item.id })),
          ),
        )
        setBookings(await api('/bookings/mine'))
      } else if (session.user.role === 'PROVIDER') {
        setProviderRequests(await api('/provider/requests'))
        setProviderQuotations(await api('/provider/quotations'))
        setBookings(await api('/bookings/mine'))
      }
    } catch (error) {
      setAccountMessage(error.message)
    }
  }

  async function handleCreateRequest(event) {
    event.preventDefault()
    setAccountMessage('')
    try {
      const created = await api('/requests', {
        method: 'POST',
        body: jsonBody({
          ...requestForm,
          photoUrls: [],
        }),
      })
      setRequests((current) => [created, ...current])
      setRequestForm({
        categoryId: '',
        description: '',
        area: '',
        address: '',
        contactPreference: 'PHONE',
        preferredDateTime: '',
      })
      setAccountMessage('Service request submitted. Providers can now submit quotations.')
      await refreshMarketplace()
    } catch (error) {
      setAccountMessage(error.message)
    }
  }

  async function handleAcceptQuotation(quotationId) {
    setAccountMessage('')
    try {
      const booking = await api(`/quotations/${quotationId}/accept`, {
        method: 'POST',
      })
      setAccountMessage(`Booking confirmed: ${booking.id}`)
      await refreshMarketplace()
    } catch (error) {
      setAccountMessage(error.message)
    }
  }

  function openQuoteModal(request) {
    setQuoteModal(request)
    setQuoteForm({
      priceLkr: '',
      workScope: '',
      proposedDateTime: '',
      expiresAt: '',
      notes: '',
    })
  }

  async function handleSubmitQuotation(event) {
    event.preventDefault()
    setAccountMessage('')
    try {
      await api(`/requests/${quoteModal.id}/quotations`, {
        method: 'POST',
        body: jsonBody({
          ...quoteForm,
          priceLkr: Number(quoteForm.priceLkr),
        }),
      })
      setQuoteModal(null)
      setAccountMessage('Quotation submitted to the customer.')
      await refreshMarketplace()
    } catch (error) {
      setAccountMessage(error.message)
    }
  }

  async function handleBookingStatus(bookingId, status) {
    setAccountMessage('')
    try {
      await api(`/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: jsonBody({ status, reason: `Updated to ${status}` }),
      })
      setAccountMessage(`Booking updated to ${status}.`)
      await refreshMarketplace()
    } catch (error) {
      setAccountMessage(error.message)
    }
  }

  async function handleReview(bookingId, event) {
    event.preventDefault()
    setAccountMessage('')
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
      setAccountMessage('Review submitted successfully.')
      await refreshMarketplace()
    } catch (error) {
      setAccountMessage(error.message)
    }
  }

  return (
    <div className="page-shell">
      <header className="site-header">
        <div className="brand-wrap">
          <div className="brand-mark">H</div>
          <span className="brand-name">HomeFix</span>
          <span className={`db-pill ${dbStatus}`}>
            {dbStatus === 'connected'
              ? 'DB Connected'
              : dbStatus === 'checking'
                ? 'Connecting DB...'
                : 'Backend Offline'}
          </span>
        </div>

        <nav className="main-nav" aria-label="Main navigation">
          <a href="#top">Home</a>
          <a href="#services">Services</a>
          <a href="#how-it-works">How it works</a>
          <a href="#professionals">Providers</a>
          {session?.user ? (
            <>
              <a href="#marketplace">Jobs</a>
              <a href="#payments">Payments</a>
            </>
          ) : null}
          <a href="#verify">Trust & safety</a>
        </nav>

        <div className="header-actions">
          {session?.user ? (
            <>
              <span className="session-user">
                {session.user.displayName || session.user.email} ({session.user.role})
              </span>
              <button type="button" className="button ghost" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="button ghost"
                onClick={() => {
                  setAuthError('')
                  setAuthMode('login')
                }}
              >
                Log in
              </button>
              <button
                type="button"
                className="button solid"
                onClick={() => {
                  setAuthError('')
                  setAuthMode('register')
                }}
              >
                Get started
              </button>
            </>
          )}
        </div>
      </header>

      <main className="content-panel" id="top">
        <section className="hero-panel">
          <p className="eyebrow">A trusted platform for confident home care</p>
          <h1>Find trusted home service professionals</h1>
          <p className="lead">
            Describe your project, compare quotes from vetted experts, and book
            the right help for repairs, upgrades, and home improvements.
          </p>

          <form className="search-form" onSubmit={handleSearch}>
            <label className="field">
              <span>Service</span>
              <select
                value={selectedService}
                onChange={(e) => setSelectedService(e.target.value)}
              >
                <option value="">All services</option>
                {services.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Location</span>
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
              >
                <option value="">All areas</option>
                <option value="Colombo">Colombo</option>
                <option value="Kandy">Kandy</option>
                <option value="Galle">Galle</option>
                <option value="Negombo">Negombo</option>
              </select>
            </label>

            <label className="field">
              <span>Availability</span>
              <select
                value={selectedAvailability}
                onChange={(e) => setSelectedAvailability(e.target.value)}
              >
                <option value="">Anytime</option>
                <option value="Today">Today</option>
                <option value="This week">This week</option>
                <option value="Next week">Next week</option>
              </select>
            </label>

            <button type="submit" className="search-button">
              Search
            </button>
          </form>

          {searchMessage ? <p className="status-note">{searchMessage}</p> : null}
        </section>

        <section className="stats-bar" aria-label="Platform stats">
          {stats.map((stat) => (
            <div key={stat.label} className="stat-item">
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          ))}
        </section>

        <section className="section-block" id="how-it-works">
          <div className="section-heading">
            <h2>Request, compare, book</h2>
            <a href="#professionals">See all</a>
          </div>

          <div className="steps-grid">
            {steps.map((step) => (
              <article key={step.number} className="step-card">
                <div className="step-number">{step.number}</div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section-block services-section" id="services">
          <div className="section-heading compact">
            <h2>Explore our services</h2>
            <a href="#professionals">View all</a>
          </div>

          <div className="services-grid">
            {services.map((service) => (
              <article key={service.id} className={`service-card ${service.tint}`}>
                <div className="icon-badge">{service.icon}</div>
                <span>{service.name}</span>
              </article>
            ))}
          </div>
        </section>

        <section className="section-block pros-section" id="professionals">
          <div className="section-heading compact">
            <h2>
              Top-rated professionals near you
              {usingLiveData ? ' (Live DB)' : ''}
            </h2>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setSelectedService('')
                setSelectedLocation('')
                setSelectedAvailability('')
              }}
            >
              Reset filters
            </button>
          </div>

          {professionals.length === 0 ? (
            <p className="status-note">No providers found for the selected filter.</p>
          ) : (
            <div className="pros-grid">
              {professionals.map((person) => (
                <article key={person.id} className="pro-card">
                  <div className={`avatar ${person.tone}`}>
                    {person.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="pro-topline">
                    <span className="badge">{person.badge}</span>
                    <div className="rating">★ {person.rating}</div>
                  </div>
                  <h3>{person.name}</h3>
                  <p>{person.role}</p>
                  <div className="pro-footer">
                    <span className="price">{person.price}</span>
                    <button type="button">Profile</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {session?.user ? (
          <section className="section-block marketplace-section" id="marketplace">
            <div className="section-heading compact">
              <h2>{session.user.role === 'CUSTOMER' ? 'My service requests' : 'Provider jobs'}</h2>
            </div>
            {accountMessage ? <p className="status-note">{accountMessage}</p> : null}

            {session.user.role === 'CUSTOMER' ? (
              <>
                <form className="request-form" onSubmit={handleCreateRequest}>
                  <label className="auth-field">
                    <span>Service</span>
                    <select
                      required
                      value={requestForm.categoryId}
                      onChange={(e) => setRequestForm({ ...requestForm, categoryId: e.target.value })}
                    >
                      <option value="">Choose a service</option>
                      {services.map((service) => (
                        <option key={service.id} value={service.id}>{service.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="auth-field">
                    <span>Area</span>
                    <input
                      required
                      value={requestForm.area}
                      onChange={(e) => setRequestForm({ ...requestForm, area: e.target.value })}
                      placeholder="Colombo 05"
                    />
                  </label>
                  <label className="auth-field">
                    <span>Address</span>
                    <input
                      required
                      value={requestForm.address}
                      onChange={(e) => setRequestForm({ ...requestForm, address: e.target.value })}
                      placeholder="Street address"
                    />
                  </label>
                  <label className="auth-field">
                    <span>Preferred date and time</span>
                    <input
                      required
                      type="datetime-local"
                      value={requestForm.preferredDateTime}
                      onChange={(e) => setRequestForm({ ...requestForm, preferredDateTime: e.target.value })}
                    />
                  </label>
                  <label className="auth-field">
                    <span>Contact preference</span>
                    <select
                      value={requestForm.contactPreference}
                      onChange={(e) => setRequestForm({ ...requestForm, contactPreference: e.target.value })}
                    >
                      <option value="PHONE">Phone</option>
                      <option value="EMAIL">Email</option>
                    </select>
                  </label>
                  <label className="auth-field request-description">
                    <span>Job description</span>
                    <textarea
                      required
                      maxLength={3000}
                      value={requestForm.description}
                      onChange={(e) => setRequestForm({ ...requestForm, description: e.target.value })}
                      placeholder="Describe the work you need"
                    />
                  </label>
                  <button type="submit" className="search-button">Submit service request</button>
                </form>

                <div className="marketplace-list">
                  {requests.map((request) => (
                    <article className="marketplace-card" key={request.id}>
                      <div>
                        <strong>{request.description}</strong>
                        <p>{request.area} · {request.status}</p>
                      </div>
                      {quotations.filter((quote) => quote.requestId === request.id).map((quote) => (
                        <div className="quotation-row" key={quote.id}>
                          <span>LKR {Number(quote.priceLkr).toLocaleString()}</span>
                          <span>{quote.workScope}</span>
                          {quote.status === 'ACTIVE' ? (
                            <button type="button" className="text-button" onClick={() => handleAcceptQuotation(quote.id)}>
                              Accept
                            </button>
                          ) : (
                            <span>{quote.status}</span>
                          )}
                        </div>
                      ))}
                    </article>
                  ))}
                  {requests.length === 0 ? <p className="status-note">Submit a request to begin.</p> : null}
                </div>

                <h3 className="subsection-title">My bookings</h3>
                <div className="marketplace-list">
                  {bookings.map((booking) => {
                    const review = reviewForm[booking.id] || {}
                    return (
                      <article className="marketplace-card" key={booking.id}>
                        <div>
                          <strong>{booking.description}</strong>
                          <p>{booking.area} · {booking.status}</p>
                        </div>
                        {booking.status === 'AWAITING_CUSTOMER_CONFIRMATION' ? (
                          <div className="booking-actions">
                            <button type="button" className="text-button" onClick={() => handleBookingStatus(booking.id, 'COMPLETED')}>
                              Confirm completion
                            </button>
                            <button type="button" className="text-button" onClick={() => handleBookingStatus(booking.id, 'DISPUTED')}>
                              Report dispute
                            </button>
                          </div>
                        ) : null}
                        {booking.status === 'COMPLETED' ? (
                          <form className="review-form" onSubmit={(event) => handleReview(booking.id, event)}>
                            <select
                              required
                              value={review.rating || ''}
                              onChange={(e) => setReviewForm({
                                ...reviewForm,
                                [booking.id]: { ...review, rating: e.target.value },
                              })}
                            >
                              <option value="">Rating</option>
                              {[1, 2, 3, 4, 5].map((rating) => (
                                <option key={rating} value={rating}>{rating} star</option>
                              ))}
                            </select>
                            <input
                              maxLength={2000}
                              value={review.comment || ''}
                              onChange={(e) => setReviewForm({
                                ...reviewForm,
                                [booking.id]: { ...review, comment: e.target.value },
                              })}
                              placeholder="Review comment"
                            />
                            <button type="submit" className="text-button">Submit review</button>
                          </form>
                        ) : null}
                      </article>
                    )
                  })}
                  {bookings.length === 0 ? <p className="status-note">No bookings yet.</p> : null}
                </div>
              </>
            ) : (
              <>
                <div className="marketplace-list">
                  {providerRequests.map((request) => (
                    <article className="marketplace-card" key={request.id}>
                      <div>
                        <strong>{request.description}</strong>
                        <p>{request.area} · {request.status}</p>
                      </div>
                      <button type="button" className="text-button" onClick={() => openQuoteModal(request)}>
                        Submit quotation
                      </button>
                    </article>
                  ))}
                  {providerRequests.length === 0 ? <p className="status-note">No matching open requests.</p> : null}
                </div>

                <h3 className="subsection-title">My quotations</h3>
                <div className="marketplace-list">
                  {providerQuotations.map((quote) => (
                    <article className="marketplace-card" key={quote.id}>
                      <div>
                        <strong>LKR {Number(quote.priceLkr).toLocaleString()}</strong>
                        <p>{quote.status} · {quote.workScope}</p>
                      </div>
                    </article>
                  ))}
                  {providerQuotations.length === 0 ? <p className="status-note">No quotations submitted.</p> : null}
                </div>

                <h3 className="subsection-title">My bookings</h3>
                <div className="marketplace-list">
                  {bookings.map((booking) => (
                    <article className="marketplace-card" key={booking.id}>
                      <div>
                        <strong>{booking.description}</strong>
                        <p>{booking.area} · {booking.status}</p>
                      </div>
                      {booking.status === 'CONFIRMED' ? (
                        <button type="button" className="text-button" onClick={() => handleBookingStatus(booking.id, 'SCHEDULED')}>
                          Mark scheduled
                        </button>
                      ) : null}
                      {booking.status === 'SCHEDULED' ? (
                        <button type="button" className="text-button" onClick={() => handleBookingStatus(booking.id, 'IN_PROGRESS')}>
                          Start work
                        </button>
                      ) : null}
                      {booking.status === 'IN_PROGRESS' ? (
                        <button type="button" className="text-button" onClick={() => handleBookingStatus(booking.id, 'AWAITING_CUSTOMER_CONFIRMATION')}>
                          Work completed
                        </button>
                      ) : null}
                    </article>
                  ))}
                  {bookings.length === 0 ? <p className="status-note">No assigned bookings.</p> : null}
                </div>
              </>
            )}
          </section>
        ) : null}

        {session?.user ? (
          <section className="section-block payments-section" id="payments">
            <div className="section-heading compact">
              <h2>Payments</h2>
            </div>
            {paymentMessage ? <p className="status-note">{paymentMessage}</p> : null}
            {session.user.role === 'CUSTOMER' ? (
              <div className="payments-list">
                {bookings.map((booking) => {
                  const payment = payments.find((item) => item.bookingId === booking.id)
                  return (
                    <article className="payment-card" key={booking.id}>
                      <div>
                        <strong>Booking {booking.id.slice(0, 8)}</strong>
                        <p>Status: {payment?.status || 'NOT_STARTED'}</p>
                        {payment?.receipt ? <p>Receipt: {payment.receipt.receiptNumber}</p> : null}
                      </div>
                      {payment?.status === 'PAID' ? (
                        <button type="button" className="text-button" onClick={() => handleRefund(booking.id)}>
                          Request refund
                        </button>
                      ) : payment?.status !== 'REFUNDED' ? (
                        <button type="button" className="text-button" onClick={() => handlePay(booking.id)}>
                          {payment?.status === 'FAILED' ? 'Retry payment' : 'Pay now'}
                        </button>
                      ) : null}
                    </article>
                  )
                })}
                {bookings.length === 0 ? <p className="status-note">No bookings to pay yet.</p> : null}
              </div>
            ) : (
              <div className="payments-list">
                {payments.map((payment) => (
                  <article className="payment-card" key={payment.id}>
                    <div>
                      <strong>{payment.currency} {Number(payment.amountLkr).toLocaleString()}</strong>
                      <p>Status: {payment.status}</p>
                    </div>
                  </article>
                ))}
                {payments.length === 0 ? <p className="status-note">No payment history yet.</p> : null}
              </div>
            )}
          </section>
        ) : null}

        <section className="section-block verify-section" id="verify">
          <div className="verify-copy">
            <h2>What does “Verified” mean on HomeFix?</h2>
            <p>
              A verified professional is someone who has met our screening
              standards for experience, trustworthiness, and communication.
            </p>
          </div>

          <ul className="verify-list">
            {checklist.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="cta-banner">
          <div>
            <h3>Are you a skilled worker?</h3>
            <p>Create a profile, get matched with real projects, and grow your business.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setAuthError('')
              setAuthForm((prev) => ({ ...prev, role: 'PROVIDER' }))
              setAuthMode('register')
            }}
          >
            Apply to provide
          </button>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-brand">
          <div className="brand-wrap light">
            <div className="brand-mark">H</div>
            <span className="brand-name">HomeFix</span>
          </div>
          <p>
            Trusted home repair and service professionals for everyday jobs and
            bigger projects.
          </p>
        </div>

        <div className="footer-links">
          {footerGroups.map((group) => (
            <div key={group.title} className="footer-column">
              <h4>{group.title}</h4>
              <ul>
                {group.links.map((link) => (
                  <li key={link}>
                    <a href="#top">{link}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </footer>

      {quoteModal ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="auth-modal">
            <div className="auth-modal-header">
              <h3>Submit quotation</h3>
              <button type="button" className="close-btn" onClick={() => setQuoteModal(null)}>✕</button>
            </div>
            <p className="status-note">{quoteModal.description}</p>
            <form className="auth-form" onSubmit={handleSubmitQuotation}>
              <label className="auth-field">
                <span>Price (LKR)</span>
                <input
                  required
                  type="number"
                  min="1"
                  value={quoteForm.priceLkr}
                  onChange={(e) => setQuoteForm({ ...quoteForm, priceLkr: e.target.value })}
                />
              </label>
              <label className="auth-field">
                <span>Work scope</span>
                <textarea
                  required
                  maxLength={3000}
                  value={quoteForm.workScope}
                  onChange={(e) => setQuoteForm({ ...quoteForm, workScope: e.target.value })}
                />
              </label>
              <label className="auth-field">
                <span>Proposed date and time</span>
                <input
                  required
                  type="datetime-local"
                  value={quoteForm.proposedDateTime}
                  onChange={(e) => setQuoteForm({ ...quoteForm, proposedDateTime: e.target.value })}
                />
              </label>
              <label className="auth-field">
                <span>Quotation expiry</span>
                <input
                  required
                  type="datetime-local"
                  value={quoteForm.expiresAt}
                  onChange={(e) => setQuoteForm({ ...quoteForm, expiresAt: e.target.value })}
                />
              </label>
              <label className="auth-field">
                <span>Notes</span>
                <input
                  maxLength={1000}
                  value={quoteForm.notes || ''}
                  onChange={(e) => setQuoteForm({ ...quoteForm, notes: e.target.value })}
                />
              </label>
              <button type="submit" className="search-button">Send quotation</button>
            </form>
          </div>
        </div>
      ) : null}

      {authMode ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="auth-modal">
            <div className="auth-modal-header">
              <h3>{authMode === 'login' ? 'Log in to HomeFix' : 'Create a HomeFix account'}</h3>
              <button type="button" className="close-btn" onClick={() => setAuthMode(null)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleAuthSubmit} className="auth-form">
              {authMode === 'register' ? (
                <>
                  <label className="auth-field">
                    <span>Account type</span>
                    <select
                      value={authForm.role}
                      onChange={(e) => setAuthForm({ ...authForm, role: e.target.value })}
                    >
                      <option value="CUSTOMER">Customer</option>
                      <option value="PROVIDER">Service Provider</option>
                    </select>
                  </label>
                  <label className="auth-field">
                    <span>Full name</span>
                    <input
                      type="text"
                      value={authForm.displayName}
                      onChange={(e) => setAuthForm({ ...authForm, displayName: e.target.value })}
                      placeholder="Nimal Perera"
                    />
                  </label>
                  <label className="auth-field">
                    <span>Phone number</span>
                    <input
                      type="text"
                      value={authForm.phoneNumber}
                      onChange={(e) => setAuthForm({ ...authForm, phoneNumber: e.target.value })}
                      placeholder="0771234567"
                    />
                  </label>
                </>
              ) : null}
              <label className="auth-field">
                <span>Email</span>
                <input
                  type="email"
                  required
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  placeholder="you@example.com"
                />
              </label>
              <label className="auth-field">
                <span>Password {authMode === 'register' ? '(min 12 chars)' : ''}</span>
                <input
                  type="password"
                  required
                  minLength={authMode === 'register' ? 12 : 1}
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  placeholder="••••••••••••"
                />
              </label>
              {authMode === 'register' ? (
                <label className="auth-checkbox">
                  <input
                    type="checkbox"
                    checked={authForm.termsAccepted}
                    onChange={(e) => setAuthForm({ ...authForm, termsAccepted: e.target.checked })}
                  />
                  <span>I accept the HomeFix Terms of Service & Privacy Notice.</span>
                </label>
              ) : null}
              {authError ? <p className="auth-error">{authError}</p> : null}
              <button type="submit" className="search-button" disabled={authLoading}>
                {authLoading ? 'Please wait...' : authMode === 'login' ? 'Log in' : 'Sign up'}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default App
