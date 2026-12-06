import { useEffect, useRef, useState } from 'react'
import './App.css'
import { api, jsonBody, readSession, saveSession } from './api'
import LocationPicker from './LocationPicker'
import RequestPhoto from './RequestPhoto'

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

function areaMatchesDistrict(area, district) {
  const normalizedArea = String(area).trim().toLowerCase()
  return normalizedArea === district.name.toLowerCase() || district.cities.some((city) => {
    const normalizedCity = city.toLowerCase()
    return normalizedArea === normalizedCity || normalizedArea.startsWith(`${normalizedCity} `)
  })
}

function openStreetMapUrl(coordinates) {
  const { latitude, longitude } = coordinates
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`
}

function App() {
  const [session, setSession] = useState(() => readSession())
  const [dbStatus, setDbStatus] = useState('checking')
  const [services, setServices] = useState([])
  const [districts, setDistricts] = useState([])
  const [locationOptionsError, setLocationOptionsError] = useState('')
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
  const homepageFrameRef = useRef(null)
  const [homepageFrameHeight, setHomepageFrameHeight] = useState(1200)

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
    serviceAreas: [],
    location: { district: '', city: '', coordinates: null },
    yearsExperience: '0',
    indicativePriceFromLkr: '',
    indicativePriceToLkr: '',
  })
  const [verificationReasons, setVerificationReasons] = useState({})
  const [requestForm, setRequestForm] = useState({
    categoryId: '',
    description: '',
    area: '',
    city: '',
    coordinates: null,
    address: '',
    contactPreference: 'PHONE',
    preferredDateTime: '',
  })
  const [requestPhotoUrls, setRequestPhotoUrls] = useState([])
  const [uploadingPhotos, setUploadingPhotos] = useState(false)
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
          serviceAreas: Array.isArray(profile.serviceAreas) ? profile.serviceAreas : [],
          location: profile.location || { district: '', city: '', coordinates: null },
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
        const [health, serviceList, locationOptions] = await Promise.all([
          api('/health').catch(() => null),
          api('/services').catch(() => []),
          api('/locations/districts')
            .then((data) => ({ data }))
            .catch((error) => ({ error })),
        ])
        if (!active) return
        setDbStatus(health?.database === 'UP' ? 'connected' : 'offline')
        setServices(Array.isArray(serviceList) ? serviceList : [])
        if (Array.isArray(locationOptions.data?.districts)) {
          setDistricts(locationOptions.data.districts)
          setLocationOptionsError('')
        } else {
          setLocationOptionsError(locationOptions.error?.message || 'District options are unavailable. Please try again later.')
        }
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

  async function uploadRequestPhotos(event) {
    const input = event.currentTarget
    const files = Array.from(input.files || [])
    input.value = ''
    if (!files.length) return

    if (requestPhotoUrls.length + files.length > 5) {
      setMessage('You can attach up to five photos to a request.')
      return
    }

    const invalidFile = files.find((file) => (
      !['image/jpeg', 'image/png'].includes(file.type) ||
      file.size < 1 ||
      file.size > 5 * 1024 * 1024
    ))
    if (invalidFile) {
      setMessage('Choose a JPG or PNG image under 5 MB.')
      return
    }

    setUploadingPhotos(true)
    setMessage('')
    try {
      for (const file of files) {
        const body = new FormData()
        body.append('file', file)
        const uploaded = await api('/uploads/request-photos', { method: 'POST', body })
        setRequestPhotoUrls((current) => [...current, uploaded.url])
      }
    } catch (error) {
      setMessage(error.message)
    } finally {
      setUploadingPhotos(false)
    }
  }

  async function handleCreateRequest(event) {
    event.preventDefault()
    setMessage('')
    if (!requestForm.area || !requestForm.city || !requestForm.coordinates) {
      setMessage('Choose a district, city, and point on the map before submitting.')
      return
    }
    if (uploadingPhotos) {
      setMessage('Wait for your photos to finish uploading.')
      return
    }
    try {
      await api('/requests', {
        method: 'POST',
        body: jsonBody({
          categoryId: requestForm.categoryId,
          description: requestForm.description,
          area: requestForm.area,
          address: requestForm.address,
          contactPreference: requestForm.contactPreference,
          preferredDateTime: requestForm.preferredDateTime,
          location: {
            district: requestForm.area,
            city: requestForm.city,
            coordinates: requestForm.coordinates,
          },
          photoUrls: requestPhotoUrls,
        }),
      })
      setRequestForm({
        categoryId: '',
        description: '',
        area: '',
        city: '',
        coordinates: null,
        address: '',
        contactPreference: 'PHONE',
        preferredDateTime: '',
      })
      setRequestPhotoUrls([])
      setMessage('Your service request is live.')
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  function renderRequestPhotoGallery(photoUrls, label) {
    if (!Array.isArray(photoUrls) || !photoUrls.length) return null
    return (
      <div className="request-photo-gallery" aria-label={`${label} photos`}>
        {photoUrls.map((url, index) => (
          <figure className="request-photo-card" key={`${url}-${index}`}>
            <RequestPhoto url={url} alt={`${label} photo ${index + 1}`} />
          </figure>
        ))}
      </div>
    )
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
      const updatedBooking = await api(`/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: jsonBody({ status, reason: `Updated to ${status}` }),
      })
      setMessage(`Booking updated to ${status.replaceAll('_', ' ').toLowerCase()}.`)
      await refreshAccountData()
      setBookings((current) => current.map((booking) =>
        booking.id === updatedBooking.id ? updatedBooking : booking,
      ))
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
    if (!providerProfileForm.categoryIds.length) {
      setMessage('Select at least one service category.')
      return
    }
    if (!providerProfileForm.location?.district || !providerProfileForm.location?.city || !providerProfileForm.location?.coordinates) {
      setMessage('Choose your business district, city, and map pin to receive requests within 50 km.')
      return
    }
    const body = {
      ...providerProfileForm,
      categoryIds: providerProfileForm.categoryIds,
      serviceAreas: providerProfileForm.serviceAreas,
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

  useEffect(() => {
    const frame = homepageFrameRef.current
    if (session?.user || !frame) return undefined

    let observer
    let frameDocument
    let handleFrameAction
    const connectFrame = () => {
      frameDocument = frame.contentDocument
      if (!frameDocument) return

      const syncHeight = () => {
        const documentHeight = Math.max(
          frameDocument.documentElement?.scrollHeight || 0,
          frameDocument.body?.scrollHeight || 0,
        )
        if (documentHeight) setHomepageFrameHeight(documentHeight)
      }
      syncHeight()
      if (window.ResizeObserver) {
        observer = new ResizeObserver(syncHeight)
        observer.observe(frameDocument.documentElement)
      }

      handleFrameAction = (event) => {
        const button = event.target.closest?.('button')
        if (!button) return
        const label = button.textContent.trim().toLowerCase()
        if (/\b(log in|sign in)\b/.test(label)) {
          event.preventDefault()
          event.stopPropagation()
          openAuth('login')
        } else if (/\b(sign up|get started|create account|join homefix|join as a provider|view profile|professional profile)\b/.test(label)) {
          event.preventDefault()
          event.stopPropagation()
          openAuth('register')
        }
      }
      frameDocument.addEventListener('click', handleFrameAction, true)
    }

    frame.addEventListener('load', connectFrame)
    if (frame.contentDocument?.readyState === 'complete') connectFrame()
    return () => {
      frame.removeEventListener('load', connectFrame)
      observer?.disconnect()
      if (frameDocument && handleFrameAction) frameDocument.removeEventListener('click', handleFrameAction, true)
    }
  }, [session?.user])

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
    const selectedDistrict = districts.find((district) => district.name === requestForm.area)
    return (
      <div className="workspace-grid">
        <section className="panel">
          <div className="panel-heading"><div><span className="section-kicker">New request</span><h2>Describe your service need</h2></div></div>
          {message ? <p className="app-message">{message}</p> : null}
          {locationOptionsError ? <p className="app-message">{locationOptionsError}</p> : null}
          <form className="request-form" onSubmit={handleCreateRequest}>
            <label><span>Service category</span><select required value={requestForm.categoryId} onChange={(e) => setRequestForm({ ...requestForm, categoryId: e.target.value })}><option value="">Choose a service</option>{services.map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label>
            <label><span>District</span><select required value={requestForm.area} onChange={(e) => setRequestForm({ ...requestForm, area: e.target.value, city: '', coordinates: null })}><option value="">Choose a district</option>{districts.map((district) => <option value={district.name} key={district.name}>{district.name}</option>)}</select></label>
            <label><span>City or town</span><select required disabled={!selectedDistrict} value={requestForm.city} onChange={(e) => setRequestForm({ ...requestForm, city: e.target.value, coordinates: null })}><option value="">Choose a city or town</option>{(selectedDistrict?.cities || []).map((city) => <option value={city} key={city}>{city}</option>)}{selectedDistrict ? <option value="Other">Other / not listed</option> : null}</select></label>
            <label className="full-field"><span>Street or landmark details (optional)</span><input maxLength={300} value={requestForm.address} onChange={(e) => setRequestForm({ ...requestForm, address: e.target.value })} placeholder="House number, street, or a nearby landmark" /></label>
            <div className="full-field location-picker-field">
              <div><strong>Pin the service location</strong><p>The map centers on your selected district. Click the correct spot and zoom in to refine it. Providers see the district before booking; the exact pin is shared with the selected provider after booking.</p></div>
              <LocationPicker
                value={requestForm.coordinates}
                district={requestForm.area}
                city={requestForm.city}
                onChange={(coordinates) => setRequestForm((current) => ({ ...current, coordinates }))}
                onInvalid={setMessage}
              />
              <span className="location-picker-status" role="status">
                {requestForm.coordinates
                  ? `Pin selected: ${requestForm.coordinates.latitude.toFixed(5)}, ${requestForm.coordinates.longitude.toFixed(5)}`
                  : 'No map pin selected yet.'}
              </span>
            </div>
            <label><span>Preferred date</span><input required type="datetime-local" value={requestForm.preferredDateTime} onChange={(e) => setRequestForm({ ...requestForm, preferredDateTime: e.target.value })} /></label>
            <label><span>Contact preference</span><select value={requestForm.contactPreference} onChange={(e) => setRequestForm({ ...requestForm, contactPreference: e.target.value })}><option value="PHONE">Phone</option><option value="EMAIL">Email</option></select></label>
            <label className="full-field"><span>Job description</span><textarea required maxLength={3000} value={requestForm.description} onChange={(e) => setRequestForm({ ...requestForm, description: e.target.value })} placeholder="Explain the problem and any details the provider should know" /></label>
            <label className="full-field"><span>Problem photos (optional, up to 5 JPG or PNG files; 5 MB each)</span><input type="file" accept="image/jpeg,image/png" multiple disabled={uploadingPhotos || requestPhotoUrls.length >= 5} onChange={uploadRequestPhotos} /></label>
            {uploadingPhotos ? <p className="full-field location-picker-status" role="status">Uploading photos…</p> : null}
            {requestPhotoUrls.length ? <p className="full-field location-picker-status">{requestPhotoUrls.length} of 5 photos attached. Matching providers can view them.</p> : null}
            {renderRequestPhotoGallery(requestPhotoUrls, 'Uploaded problem')}
            <button className="primary-button" type="submit" disabled={uploadingPhotos}>Submit request</button>
          </form>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><span className="section-kicker">Your requests</span><h2>Active jobs</h2></div></div>
          <div className="list-stack">
            {requests.map((request) => (
              <article className="list-card" key={request.id}>
                <div className="list-card-main">
                  <span className={`status-badge ${statusClass(request.status)}`}>{request.status}</span>
                  <h3>{request.description}</h3>
                  <p>{request.location ? `${request.location.city}, ${request.location.district}` : request.area} · {formatDate(request.preferredDateTime)}</p>
                  {request.location?.coordinates ? <a className="location-link" href={openStreetMapUrl(request.location.coordinates)} target="_blank" rel="noreferrer">View map pin</a> : null}
                  {renderRequestPhotoGallery(request.photoUrls, 'Request')}
                </div>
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
                <div className="booking-main"><span className={`status-badge ${statusClass(booking.status)}`}>{booking.status.replaceAll('_', ' ')}</span><h3>{booking.description}</h3><p>{booking.location ? `${booking.location.city}, ${booking.location.district}` : booking.area} · Booking #{booking.id.slice(0, 8)}</p>{booking.location?.coordinates ? <a className="location-link" href={openStreetMapUrl(booking.location.coordinates)} target="_blank" rel="noreferrer">Open service location map</a> : null}</div>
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
    const selectedProviderDistrict = districts.find((district) => district.name === providerProfileForm.location?.district)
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
          <fieldset className="category-options full-field">
            <legend>Districts you serve</legend>
            <p className="location-picker-status">These areas appear on your public profile. Request visibility is based on your map pin and a 50 km radius.</p>
            {locationOptionsError ? <p className="app-message">{locationOptionsError}</p> : null}
            <div>{districts.map((district) => (
              <label key={district.name}>
                <input
                  type="checkbox"
                  checked={providerProfileForm.serviceAreas.some((area) => areaMatchesDistrict(area, district))}
                  onChange={(event) => setProviderProfileForm((current) => {
                    const remaining = current.serviceAreas.filter((area) => !areaMatchesDistrict(area, district))
                    return {
                      ...current,
                      serviceAreas: event.target.checked ? [...remaining, district.name] : remaining,
                    }
                  })}
                />
                <span>{district.name}</span>
              </label>
            ))}</div>
          </fieldset>
          <div className="full-field location-picker-field">
            <div><strong>Your business location</strong><p>Providers with a matching service category and a business pin within 50 km of the customer’s request can view it. Your exact pin is used only for matching.</p></div>
            <label><span>District</span><select required value={providerProfileForm.location?.district || ''} onChange={(event) => setProviderProfileForm((current) => ({ ...current, location: { district: event.target.value, city: '', coordinates: null } }))}><option value="">Choose a district</option>{districts.map((district) => <option value={district.name} key={district.name}>{district.name}</option>)}</select></label>
            <label><span>City or town</span><select required disabled={!selectedProviderDistrict} value={providerProfileForm.location?.city || ''} onChange={(event) => setProviderProfileForm((current) => ({ ...current, location: { ...current.location, city: event.target.value, coordinates: null } }))}><option value="">Choose a city or town</option>{(selectedProviderDistrict?.cities || []).map((city) => <option value={city} key={city}>{city}</option>)}{selectedProviderDistrict ? <option value="Other">Other / not listed</option> : null}</select></label>
            <LocationPicker
              value={providerProfileForm.location?.coordinates || null}
              district={providerProfileForm.location?.district || ''}
              city={providerProfileForm.location?.city || ''}
              onChange={(coordinates) => setProviderProfileForm((current) => ({ ...current, location: { ...current.location, coordinates } }))}
              onInvalid={setMessage}
            />
            <span className="location-picker-status" role="status">{providerProfileForm.location?.coordinates ? `Business pin selected: ${providerProfileForm.location.coordinates.latitude.toFixed(5)}, ${providerProfileForm.location.coordinates.longitude.toFixed(5)}` : 'Choose your business pin on the map.'}</span>
          </div>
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
          {providerProfile?.verificationStatus === 'APPROVED' && !providerProfile.location?.coordinates ? <div className="empty-state"><strong>Add your business map pin</strong><p>Open your profile and set your district, city, and map location to receive matching requests within 50 km.</p><button type="button" className="small-button" onClick={() => setActiveView('profile')}>Update profile location</button></div> : null}
          <div className="list-stack">
            {providerRequests.map((request) => (
              <article className="list-card" key={request.id}><div className="list-card-main"><span className={`status-badge ${statusClass(request.status)}`}>{request.status}</span><h3>{request.description}</h3><p>{request.location ? `${request.location.city}, ${request.location.district}` : request.area} · {formatDate(request.preferredDateTime)}</p>{renderRequestPhotoGallery(request.photoUrls, 'Customer problem')}</div><button type="button" className="small-button" onClick={() => { setQuoteModal(request); setQuoteForm({ priceLkr: '', workScope: '', proposedDateTime: '', expiresAt: '', notes: '' }) }}>Submit quotation</button></article>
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
        <iframe
          ref={homepageFrameRef}
          title="HomeFix homepage"
          src="/HomeFix%20Homepage.html"
          style={{ display: 'block', width: '100%', height: `${homepageFrameHeight}px`, border: 0 }}
        />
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
        <div className="modal-backdrop auth-backdrop" role="dialog" aria-modal="true" aria-labelledby="auth-title">
          <div className={`modal-card auth-card auth-card-${authMode}`}>
            <div className="modal-heading"><div><span className="section-kicker">{authMode === 'login' ? 'Welcome back' : 'Join HomeFix'}</span><h2 id="auth-title">{authMode === 'login' ? 'Sign in to your account' : 'Create your account'}</h2></div><button type="button" className="close-button" aria-label="Close" onClick={() => setAuthMode(null)}>×</button></div>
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
