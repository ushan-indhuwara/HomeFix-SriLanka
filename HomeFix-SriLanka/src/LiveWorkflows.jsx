import { useEffect, useState } from 'react'
import { api, jsonBody } from './api'

const lastRequestKey = 'homefix.lastRequestId'
const minimumRequestDate = (() => {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
})()

function PageTitle({ eyebrow, title, text, action }) {
  return <div className="ws-page-title"><div><span className="ws-eyebrow">{eyebrow}</span><h1>{title}</h1>{text && <p>{text}</p>}</div>{action}</div>
}

function Button({ children, onClick, secondary = false, type = 'button', disabled = false }) {
  return <button className={`ws-button ${secondary ? 'secondary' : ''}`} type={type} onClick={onClick} disabled={disabled}>{children}</button>
}

function ErrorNotice({ children }) {
  return children ? <p className="ws-live-error" role="alert">{children}</p> : null
}

function LoadingNotice({ children = 'Loading from HomeFix…' }) {
  return <p className="ws-live-loading" role="status">{children}</p>
}

function dateLabel(value) {
  if (!value) return 'Not scheduled'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('en-LK', { dateStyle: 'medium', timeStyle: 'short' })
}

function statusLabel(value) {
  return String(value || 'UNKNOWN').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function requestTitle(request) {
  return String(request.description || 'Service request').split(/\r?\n/, 1)[0].slice(0, 100)
}

export function LiveRequestWizard({ route, onNavigate, user }) {
  const [services, setServices] = useState([])
  const [draft, setDraft] = useState({ categoryId: '', title: '', description: '', preferredDate: '', preferredTime: '09:00', address: '', area: '' })
  const [photoUrls, setPhotoUrls] = useState([])
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const step = route.includes('/schedule') ? 1 : route.includes('/review') ? 2 : 0

  useEffect(() => {
    let active = true
    api('/services').then((items) => {
      if (active && Array.isArray(items)) setServices(items)
    }).catch((requestError) => {
      if (active) setError(requestError.message)
    })
    return () => { active = false }
  }, [])

  const update = (field, value) => setDraft((current) => ({ ...current, [field]: value }))
  const goStep = (index) => onNavigate(`/customer/request/${['details', 'schedule', 'review'][index]}`)
  const next = async (event) => {
    event.preventDefault()
    setError('')
    if (step === 0) {
      if (!draft.categoryId || !draft.title.trim() || !draft.description.trim()) {
        setError('Choose a service and enter a title and description before continuing.')
        return
      }
      goStep(1)
      return
    }
    if (step === 1) {
      const preferredDateTime = `${draft.preferredDate}T${draft.preferredTime}:00`
      if (!draft.preferredDate || new Date(preferredDateTime) <= new Date() || !draft.address.trim() || !draft.area.trim()) {
        setError('Choose a future date and enter the service address and area.')
        return
      }
      goStep(2)
      return
    }

    const selectedService = services.find((service) => String(service.id) === String(draft.categoryId))
    const description = `${draft.title.trim()}\n\n${draft.description.trim()}`
    if (!selectedService || description.length > 3000) {
      setError(!selectedService ? 'Choose an available service category.' : 'Keep the title and description under 3,000 characters combined.')
      return
    }
    setBusy(true)
    try {
      const request = await api('/requests', {
        method: 'POST',
        body: jsonBody({
          categoryId: draft.categoryId,
          description,
          area: draft.area.trim(),
          address: draft.address.trim(),
          contactPreference: 'PHONE',
          preferredDateTime: `${draft.preferredDate}T${draft.preferredTime}:00`,
          photoUrls,
        }),
      })
      const requestId = request.id || request._id
      if (!requestId) throw new Error('The request was saved but the server did not return its reference.')
      localStorage.setItem(lastRequestKey, requestId)
      onNavigate(`/customer/request-submitted?requestId=${encodeURIComponent(requestId)}`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const steps = ['Details', 'Schedule', 'Review']
  const selectedService = services.find((service) => String(service.id) === String(draft.categoryId))
  return <>
    <PageTitle eyebrow="NEW SERVICE REQUEST" title={steps[step]} text={['Tell us what needs fixing so suitable professionals can prepare a quote.', 'Choose a future visit time and enter the service location.', 'Review the request before it is sent to providers.'][step]} />
    <section className="ws-card ws-live-card">
      <div className="ws-stepper">{steps.map((label, index) => <button key={label} className={index === step ? 'current' : index < step ? 'done' : ''} onClick={() => index < step && goStep(index)} disabled={index > step}><span>{index < step ? '✓' : `0${index + 1}`}</span><b>{label}</b></button>)}</div>
      <form className="ws-form ws-live-form" onSubmit={next}>
        {step === 0 && <>
          <label>Service category<select required value={draft.categoryId} onChange={(event) => update('categoryId', event.target.value)}><option value="">Select a service</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
          <label>Request title<input required maxLength={100} value={draft.title} onChange={(event) => update('title', event.target.value)} placeholder="e.g. Repair a leaking kitchen tap" /></label>
          <label>Describe the work<textarea required maxLength={2900} rows="5" value={draft.description} onChange={(event) => update('description', event.target.value)} placeholder="Describe the issue and anything the professional should know." /></label>
          <label>Photos (optional, up to 5 MB each)<input type="file" accept="image/jpeg,image/png" multiple disabled={uploading} onChange={async (event) => { const files = [...(event.target.files || [])]; if (!files.length) return; setUploading(true); setError(''); try { const uploaded = await Promise.all(files.map((file) => { const body = new FormData(); body.append('file', file); return api('/uploads/request-photos', { method: 'POST', body }) })); setPhotoUrls((current) => [...current, ...uploaded.map((item) => item.url)]); event.target.value = '' } catch (uploadError) { setError(uploadError.message) } finally { setUploading(false) } }} /></label>
          {photoUrls.length > 0 && <p className="ws-live-hint">{photoUrls.length} photo{photoUrls.length === 1 ? '' : 's'} uploaded. They will be attached to your request.</p>}
        </>}
        {step === 1 && <>
          <div className="ws-form-two"><label>Preferred date<input required type="date" min={minimumRequestDate} value={draft.preferredDate} onChange={(event) => update('preferredDate', event.target.value)} /></label><label>Preferred time<select value={draft.preferredTime} onChange={(event) => update('preferredTime', event.target.value)}><option value="09:00">Morning · 9:00 AM</option><option value="13:00">Afternoon · 1:00 PM</option><option value="17:00">Evening · 5:00 PM</option></select></label></div>
          <label>Service address<input required maxLength={300} value={draft.address} onChange={(event) => update('address', event.target.value)} placeholder="House or apartment number and street" /></label>
          <label>City or area<input required maxLength={100} value={draft.area} onChange={(event) => update('area', event.target.value)} placeholder="e.g. Colombo 05" /></label>
          <p className="ws-live-hint">HomeFix will use the phone number on your account: {user?.phoneNumber || 'add a phone number in Profile & Settings'}.</p>
        </>}
        {step === 2 && <div className="ws-review-box">
          <h2>{draft.title}</h2><span className="ws-pill blue">{selectedService?.name || 'Service'}</span><p>{draft.description}</p>
          <div><span>Visit</span><b>{dateLabel(`${draft.preferredDate}T${draft.preferredTime}:00`)}</b></div>
          <div><span>Address</span><b>{draft.address}, {draft.area}</b></div>
          <div><span>Contact</span><b>{user?.phoneNumber || user?.email || 'Account contact'}</b></div>
          <button className="ws-link" type="button" onClick={() => goStep(0)}>Edit request details</button>
        </div>}
        <ErrorNotice>{error}</ErrorNotice>
        <div className="ws-form-actions">{step > 0 && <Button secondary onClick={() => goStep(step - 1)}>Back</Button>}<Button type="submit" disabled={busy || uploading || (step === 0 && services.length === 0)}>{uploading ? 'Uploading photos…' : busy ? 'Sending request…' : step === 2 ? 'Send service request' : 'Continue'}</Button></div>
      </form>
    </section>
  </>
}

export function LiveRequestSubmitted({ search, onNavigate }) {
  const requestId = new URLSearchParams(search).get('requestId') || localStorage.getItem(lastRequestKey)
  return <section className="ws-card ws-live-success"><span className="ws-submitted-check">✓</span><span className="ws-eyebrow">REQUEST SENT</span><h1>Your request is with nearby providers</h1><p>HomeFix will show you quotations as professionals respond.</p><div className="ws-live-reference"><span>REQUEST REFERENCE</span><b>{requestId || 'Reference unavailable'}</b></div><div className="ws-form-actions"><Button secondary onClick={() => onNavigate('/customer/requests')}>Track request</Button><Button onClick={() => onNavigate('/customer/dashboard')}>Go to dashboard</Button></div></section>
}

export function LiveRequestsPage({ onNavigate }) {
  const [requests, setRequests] = useState([])
  const [services, setServices] = useState([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const load = () => {
    Promise.all([api('/requests/mine'), api('/services')]).then(([items, categories]) => {
      setRequests(Array.isArray(items) ? items : [])
      setServices(Array.isArray(categories) ? categories : [])
    }).catch((requestError) => setError(requestError.message)).finally(() => setBusy(false))
  }
  useEffect(load, [])
  const categoryName = (id) => services.find((service) => String(service.id) === String(id))?.name || 'Home service'
  return <>
    <PageTitle eyebrow="CUSTOMER PORTAL" title="My requests" text="Track requests and compare quotations from service providers." action={<Button onClick={() => onNavigate('/customer/request/details')}>＋ New request</Button>} />
    <ErrorNotice>{error}</ErrorNotice>
    {busy ? <LoadingNotice /> : requests.length === 0 ? <section className="ws-card ws-live-empty"><h2>No requests yet</h2><p>Your service requests will appear here.</p><Button onClick={() => onNavigate('/customer/request/details')}>Create a request</Button></section> : <section className="ws-card"><div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>SERVICE REQUEST</th><th>LOCATION</th><th>DATE</th><th>STATUS</th><th></th></tr></thead><tbody>{requests.map((request) => <tr key={request.id}><td><b>{requestTitle(request)}</b><small className="ws-cell-date">{categoryName(request.categoryId)}</small></td><td>{request.area}</td><td>{dateLabel(request.preferredDateTime)}</td><td><span className={`ws-pill ${request.status === 'OPEN' ? 'blue' : request.status === 'COMPLETED' ? 'green' : 'gold'}`}>{statusLabel(request.status)}</span></td><td>{request.status === 'OPEN' ? <button className="ws-link" onClick={() => onNavigate(`/customer/quotes?requestId=${encodeURIComponent(request.id)}`)}>Compare quotes</button> : request.status === 'BOOKED' ? <button className="ws-link" onClick={() => onNavigate('/customer/bookings')}>View booking</button> : <span>—</span>}</td></tr>)}</tbody></table></div></section>}
  </>
}

export function LiveQuotesPage({ search, onNavigate }) {
  const requestId = new URLSearchParams(search).get('requestId') || ''
  const [request, setRequest] = useState(null)
  const [quotes, setQuotes] = useState([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!requestId) return
    let active = true
    const load = async () => {
      try {
        const [requestData, quotationList] = await Promise.all([api(`/requests/${encodeURIComponent(requestId)}`), api(`/requests/${encodeURIComponent(requestId)}/quotations`)])
        if (active) {
          setRequest(requestData)
          setQuotes(Array.isArray(quotationList) ? quotationList : [])
        }
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setBusy(false)
      }
    }
    load()
    return () => { active = false }
  }, [requestId])

  return <>
    <PageTitle eyebrow="CUSTOMER PORTAL" title="Compare quotations" text={request ? `${requestTitle(request)} · ${request.area}` : 'Review provider prices, scope and availability.'} />
    <ErrorNotice>{error || (!requestId ? 'Choose a request from My Requests to compare its quotations.' : '')}</ErrorNotice>
    {requestId && busy ? <LoadingNotice /> : quotes.length === 0 ? <section className="ws-card ws-live-empty"><h2>{requestId ? 'No quotations yet' : 'Choose a request first'}</h2><p>{requestId ? 'Providers can respond while your request is open.' : 'Open quotations from one of your requests to compare provider offers.'}</p><Button secondary onClick={() => onNavigate('/customer/requests')}>Back to requests</Button></section> : <div className="ws-live-list">{quotes.map((quote) => <article className="ws-card ws-live-quote" key={quote.id}><div className="ws-live-quote-head"><div><span className="ws-eyebrow">PROVIDER QUOTATION</span><h2>Rs. {Number(quote.priceLkr).toLocaleString('en-LK')}</h2></div><span className={`ws-pill ${quote.status === 'ACTIVE' ? 'blue' : 'gold'}`}>{statusLabel(quote.status)}</span></div><p>{quote.workScope}</p><div className="ws-live-meta"><span>Proposed visit <b>{dateLabel(quote.proposedDateTime)}</b></span><span>Valid until <b>{dateLabel(quote.expiresAt)}</b></span></div>{quote.notes && <p className="ws-live-hint">{quote.notes}</p>}{quote.status === 'ACTIVE' && <Button onClick={() => onNavigate(`/customer/confirm?requestId=${encodeURIComponent(requestId)}&quotationId=${encodeURIComponent(quote.id)}`)}>Choose this quotation</Button>}</article>)}</div>}
  </>
}

export function LiveConfirmSelection({ search, onNavigate }) {
  const params = new URLSearchParams(search)
  const requestId = params.get('requestId') || ''
  const quotationId = params.get('quotationId') || ''
  const [request, setRequest] = useState(null)
  const [quote, setQuote] = useState(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!requestId || !quotationId) return
    let active = true
    Promise.all([api(`/requests/${encodeURIComponent(requestId)}`), api(`/requests/${encodeURIComponent(requestId)}/quotations`)]).then(([requestData, quotations]) => {
      if (!active) return
      setRequest(requestData)
      setQuote(quotations.find((item) => String(item.id) === quotationId) || null)
    }).catch((requestError) => { if (active) setError(requestError.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestId, quotationId])

  const accept = async () => {
    setBusy(true)
    setError('')
    try {
      const booking = await api(`/quotations/${encodeURIComponent(quotationId)}/accept`, { method: 'POST' })
      onNavigate(`/customer/bookings?bookingId=${encodeURIComponent(booking.id || '')}`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return <>
    <PageTitle eyebrow="CONFIRM YOUR BOOKING" title="Review the quotation" text="Accepting creates a booking with this provider." />
    <ErrorNotice>{error || (!requestId || !quotationId ? 'Choose an active quotation first.' : '')}</ErrorNotice>
    {loading && requestId && quotationId ? <LoadingNotice /> : !request || !quote ? <section className="ws-card ws-live-empty"><h2>Quotation unavailable</h2><p>Return to your requests and choose an active quotation.</p><Button secondary onClick={() => onNavigate('/customer/requests')}>Back to requests</Button></section> : <section className="ws-card ws-live-card"><div className="ws-live-quote-head"><div><span className="ws-eyebrow">QUOTATION TOTAL</span><h2>Rs. {Number(quote.priceLkr).toLocaleString('en-LK')}</h2></div><span className="ws-pill blue">{statusLabel(quote.status)}</span></div><div className="ws-summary-line"><span>Request</span><b>{requestTitle(request)}</b></div><div className="ws-summary-line"><span>Visit</span><b>{dateLabel(quote.proposedDateTime)}</b></div><div className="ws-summary-line"><span>Service area</span><b>{request.area}</b></div><div className="ws-summary-line"><span>Work included</span><b>{quote.workScope}</b></div><p className="ws-live-hint">The backend does not process payments. Payment arrangements are made directly with the service provider.</p><div className="ws-form-actions"><Button secondary onClick={() => onNavigate(`/customer/quotes?requestId=${encodeURIComponent(requestId)}`)}>Change quotation</Button><Button onClick={accept} disabled={busy}>{busy ? 'Confirming…' : 'Confirm booking'}</Button></div></section>}
  </>
}

export function LiveBookingsPage({ role, onNavigate }) {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    api('/bookings/mine').then((items) => { if (active) setBookings(Array.isArray(items) ? items : []) }).catch((requestError) => { if (active) setError(requestError.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  return <>
    <PageTitle eyebrow={role === 'provider' ? 'PROVIDER WORKSPACE' : 'CUSTOMER PORTAL'} title={role === 'provider' ? 'Bookings' : 'Bookings & tracking'} text="View confirmed appointments and current job progress." />
    <ErrorNotice>{error}</ErrorNotice>
    {loading ? <LoadingNotice /> : bookings.length === 0 ? <section className="ws-card ws-live-empty"><h2>No bookings yet</h2><p>Confirmed provider quotations will appear here.</p>{role === 'customer' && <Button secondary onClick={() => onNavigate('/customer/requests')}>View requests</Button>}</section> : <section className="ws-card"><div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>REQUEST</th><th>SERVICE AREA</th><th>VISIT</th><th>QUOTED PRICE</th><th>STATUS</th><th></th></tr></thead><tbody>{bookings.map((booking) => <tr key={booking.id}><td><b>{requestTitle(booking)}</b><small className="ws-cell-date">{booking.id}</small></td><td>{booking.area}</td><td>{dateLabel(booking.quotation?.proposedDateTime || booking.preferredDateTime)}</td><td><b>{booking.quotation?.priceLkr != null ? `Rs. ${Number(booking.quotation.priceLkr).toLocaleString('en-LK')}` : 'See details'}</b></td><td><span className={`ws-pill ${booking.status === 'COMPLETED' ? 'green' : 'blue'}`}>{statusLabel(booking.status)}</span></td><td>{role === 'provider' && booking.status === 'CONFIRMED' ? <Button onClick={() => onNavigate(`/provider/job-status?bookingId=${encodeURIComponent(booking.id)}`)}>Update job</Button> : <span>—</span>}</td></tr>)}</tbody></table></div></section>}
  </>
}

export function LiveProviderJobsPage({ onNavigate }) {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    api('/provider/requests').then((items) => { if (active) setRequests(Array.isArray(items) ? items : []) }).catch((requestError) => { if (active) setError(requestError.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  return <>
    <PageTitle eyebrow="PROVIDER WORKSPACE" title="Nearby job requests" text="Open requests that match your verified services and service areas." />
    <ErrorNotice>{error}</ErrorNotice>
    {loading ? <LoadingNotice /> : requests.length === 0 ? <section className="ws-card ws-live-empty"><h2>No matching requests</h2><p>New customer requests will appear here when they match your profile.</p></section> : <div className="ws-live-list">{requests.map((request) => <article className="ws-card ws-live-quote" key={request.id}><div className="ws-live-quote-head"><div><span className="ws-eyebrow">{request.area}</span><h2>{requestTitle(request)}</h2></div><span className="ws-pill blue">{statusLabel(request.status)}</span></div><p>{request.description}</p><div className="ws-live-meta"><span>Requested visit <b>{dateLabel(request.preferredDateTime)}</b></span><span>Area <b>{request.area}</b></span></div><Button onClick={() => onNavigate(`/provider/request-details?requestId=${encodeURIComponent(request.id)}`)}>Review request and quote</Button></article>)}</div>}
  </>
}

export function LiveProviderRequestDetail({ search, onNavigate }) {
  const requestId = new URLSearchParams(search).get('requestId') || ''
  const [request, setRequest] = useState(null)
  const [form, setForm] = useState({ priceLkr: '', workScope: '', proposedDateTime: '', notes: '', expiresAt: '' })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!requestId) return
    let active = true
    api(`/requests/${encodeURIComponent(requestId)}`).then((item) => { if (active) setRequest(item) }).catch((requestError) => { if (active) setError(requestError.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestId])
  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }))
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api(`/requests/${encodeURIComponent(requestId)}/quotations`, { method: 'POST', body: jsonBody({ ...form, priceLkr: Number(form.priceLkr), proposedDateTime: `${form.proposedDateTime}:00`, expiresAt: new Date(form.expiresAt).toISOString() }) })
      onNavigate('/provider/quotations')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }
  return <>
    <PageTitle eyebrow="PROVIDER WORKSPACE" title="Review request & send a quotation" text="Include a clear price, scope of work and proposed visit time." />
    <ErrorNotice>{error}</ErrorNotice>
    {loading && requestId ? <LoadingNotice /> : !requestId || !request ? <section className="ws-card ws-live-empty"><p>{requestId ? 'This request is unavailable.' : 'Choose a request from Nearby job requests first.'}</p><Button secondary onClick={() => onNavigate('/provider/jobs')}>Back to job requests</Button></section> : <div className="ws-live-detail-grid"><section className="ws-card ws-live-request"><span className="ws-pill blue">{request.area}</span><h2>{requestTitle(request)}</h2><p>{request.description}</p><div className="ws-summary-line"><span>Requested visit</span><b>{dateLabel(request.preferredDateTime)}</b></div><div className="ws-summary-line"><span>Service area</span><b>{request.area}</b></div><p className="ws-live-hint">The customer’s full address and contact details remain private until a booking is confirmed.</p></section><form className="ws-card ws-form ws-live-form" onSubmit={submit}><h2>Your quotation</h2><label>Total price (LKR)<input required type="number" min="1" step="0.01" value={form.priceLkr} onChange={(event) => update('priceLkr', event.target.value)} /></label><label>Work scope<textarea required maxLength="3000" rows="4" value={form.workScope} onChange={(event) => update('workScope', event.target.value)} placeholder="List the work included in this price." /></label><label>Proposed visit<input required type="datetime-local" value={form.proposedDateTime} onChange={(event) => update('proposedDateTime', event.target.value)} /></label><label>Quotation valid until<input required type="datetime-local" value={form.expiresAt} onChange={(event) => update('expiresAt', event.target.value)} /></label><label>Notes (optional)<textarea maxLength="1000" rows="3" value={form.notes} onChange={(event) => update('notes', event.target.value)} /></label><Button type="submit" disabled={busy}>{busy ? 'Sending quotation…' : 'Send quotation'}</Button></form></div>}
  </>
}

export function LiveProviderQuotationsPage() {
  const [quotes, setQuotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    api('/provider/quotations').then((items) => { if (active) setQuotes(Array.isArray(items) ? items : []) }).catch((requestError) => { if (active) setError(requestError.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  return <>
    <PageTitle eyebrow="PROVIDER WORKSPACE" title="My quotations" text="Track quotes you sent and see which ones customers accepted." />
    <ErrorNotice>{error}</ErrorNotice>
    {loading ? <LoadingNotice /> : quotes.length === 0 ? <section className="ws-card ws-live-empty"><h2>No quotations sent</h2><p>Review a matching job request to send your first quotation.</p></section> : <section className="ws-card"><div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>REQUEST</th><th>PRICE</th><th>PROPOSED VISIT</th><th>VALID UNTIL</th><th>STATUS</th></tr></thead><tbody>{quotes.map((quote) => <tr key={quote.id}><td><b>{requestTitle(quote)}</b><small className="ws-cell-date">{quote.id}</small></td><td><b>Rs. {Number(quote.priceLkr).toLocaleString('en-LK')}</b></td><td>{dateLabel(quote.proposedDateTime)}</td><td>{dateLabel(quote.expiresAt)}</td><td><span className={`ws-pill ${quote.status === 'ACCEPTED' ? 'green' : 'blue'}`}>{statusLabel(quote.status)}</span></td></tr>)}</tbody></table></div></section>}
  </>
}
