import { useEffect, useState } from 'react'
import { api, jsonBody } from './api'

const lastRequestKey = 'homefix.lastRequestId'
const requestDraftKey = 'homefix.customerRequestDraft'
const requestSteps = ['details', 'schedule', 'review', 'submit']
const timeWindows = [
  ['08:00', 'Morning · 8:00 – 12:00'],
  ['12:00', 'Afternoon · 12:00 – 16:00'],
  ['16:00', 'Evening · 16:00 – 20:00'],
]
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
  const [requestState, setRequestState] = useState(() => {
    const savedLocation = user?.savedLocations?.[0]
    const fallback = { categoryId: '', title: '', description: '', preferredDate: '', preferredTime: '08:00', address: savedLocation?.address || '', area: savedLocation?.area || '', flexibleDate: false, contactPreference: 'PHONE' }
    try {
      const saved = JSON.parse(sessionStorage.getItem(requestDraftKey) || 'null')
      return { draft: { ...fallback, ...(saved?.draft || {}) }, photoUrls: Array.isArray(saved?.photoUrls) ? saved.photoUrls : [] }
    } catch {
      return { draft: fallback, photoUrls: [] }
    }
  })
  const { draft, photoUrls } = requestState
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [locationNotice, setLocationNotice] = useState('')
  const step = route.includes('/schedule') ? 1 : route.includes('/review') ? 2 : route.includes('/submit') ? 3 : 0

  useEffect(() => {
    let active = true
    api('/services').then((items) => {
      if (active && Array.isArray(items)) setServices(items)
    }).catch((requestError) => {
      if (active) setError(requestError.message)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    sessionStorage.setItem(requestDraftKey, JSON.stringify(requestState))
  }, [requestState])

  const update = (field, value) => setRequestState((current) => ({ ...current, draft: { ...current.draft, [field]: value } }))
  const goStep = (index) => onNavigate(`/customer/request/${requestSteps[index]}`)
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
    if (step === 2) {
      goStep(3)
      return
    }

    const selectedService = services.find((service) => String(service.id) === String(draft.categoryId))
    const flexibilityNote = draft.flexibleDate ? '\n\nSchedule flexibility: the preferred date can shift by one day.' : ''
    const description = `${draft.title.trim()}\n\n${draft.description.trim()}${flexibilityNote}`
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
          contactPreference: draft.contactPreference,
          preferredDateTime: `${draft.preferredDate}T${draft.preferredTime}:00`,
          photoUrls,
        }),
      })
      const requestId = request.id || request._id
      if (!requestId) throw new Error('The request was saved but the server did not return its reference.')
      localStorage.setItem(lastRequestKey, requestId)
      sessionStorage.removeItem(requestDraftKey)
      onNavigate(`/customer/request-submitted?requestId=${encodeURIComponent(requestId)}`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const steps = ['Details', 'Schedule', 'Review', 'Submit']
  const selectedService = services.find((service) => String(service.id) === String(draft.categoryId))
  const savedLocations = Array.isArray(user?.savedLocations) ? user.savedLocations : []
  const useCurrentLocation = () => {
    setLocationNotice('')
    if (!navigator.geolocation) { setLocationNotice('Location is unavailable in this browser. Enter your district or city instead.'); return }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setLocationNotice(`Current location detected (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}). Add your street address and area below.`),
      () => setLocationNotice('Location permission was not granted. Enter your district or city instead.'),
      { timeout: 8000 },
    )
  }
  const uploadPhotos = async (event) => {
    const files = [...(event.target.files || [])]
    if (!files.length) return
    if (files.length + photoUrls.length > 5) { setError('Attach up to five photos to one request.'); event.target.value = ''; return }
    const oversized = files.find((file) => file.size > 5 * 1024 * 1024)
    if (oversized) { setError(`${oversized.name} is larger than 5 MB.`); event.target.value = ''; return }
    setUploading(true); setError('')
    try {
      const uploaded = await Promise.all(files.map((file) => { const body = new FormData(); body.append('file', file); return api('/uploads/request-photos', { method: 'POST', body }) }))
      setRequestState((current) => ({ ...current, photoUrls: [...current.photoUrls, ...uploaded.map((item) => item.url)] }))
      event.target.value = ''
    } catch (uploadError) { setError(uploadError.message) } finally { setUploading(false) }
  }
  return <div className="ws-request-page">
    <PageTitle eyebrow="NEW SERVICE REQUEST" title="New service request" text={`Step ${Math.min(step + 1, 4)} of 4 — you can save a draft and return later.`} />
    <div className="ws-request-stepper" aria-label="Request steps">{steps.map((label, index) => <button type="button" key={label} className={index === step ? 'current' : index < step ? 'done' : ''} onClick={() => index < step && goStep(index)} disabled={index > step}><span>{index < step ? '✓' : `0${index + 1}`}</span><b>{label}</b></button>)}</div>
    <form className="ws-request-layout" onSubmit={next}>
      <div className="ws-request-main">
        {step === 0 && <section className="ws-card ws-request-card"><span className="ws-request-kicker">STEP 1 · DETAILS</span><h2>Tell us about the job</h2><p className="ws-request-subtitle">Share a few details so the right professionals can prepare an accurate quote.</p>
          <div className="ws-form ws-request-fields">
            <label>Service category<select required value={draft.categoryId} onChange={(event) => update('categoryId', event.target.value)}><option value="">Select a service</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
            <label>Request title<input required maxLength={100} value={draft.title} onChange={(event) => update('title', event.target.value)} placeholder="e.g. Repair a leaking kitchen tap" /></label>
            <label>Describe the work<textarea required maxLength={2900} rows="5" value={draft.description} onChange={(event) => update('description', event.target.value)} placeholder="Describe the issue and anything the professional should know." /></label>
            <label>Photos <span className="ws-request-muted">(optional, up to 5 MB each)</span><input type="file" accept="image/jpeg,image/png" multiple disabled={uploading || photoUrls.length >= 5} onChange={uploadPhotos} /></label>
            {photoUrls.length > 0 && <p className="ws-live-hint">{photoUrls.length} photo{photoUrls.length === 1 ? '' : 's'} uploaded and ready to attach.</p>}
          </div>
        </section>}
        {step === 1 && <>
          <section className="ws-card ws-request-card"><span className="ws-request-kicker">STEP 2 · SCHEDULE</span><h2>Where is the work?</h2><p className="ws-request-subtitle">Add the service address so nearby professionals can respond.</p>
            <div className="ws-form ws-request-fields"><label>Street address<input required maxLength={300} value={draft.address} onChange={(event) => update('address', event.target.value)} placeholder="House or apartment number and street" /></label><label>District or city<input required maxLength={100} value={draft.area} onChange={(event) => update('area', event.target.value)} placeholder="e.g. Colombo 05" /></label>
              {savedLocations.length > 0 && <div className="ws-request-saved"><span>Saved addresses</span><div>{savedLocations.map((location, index) => <button type="button" key={`${location.label}-${index}`} className={draft.address === location.address ? 'selected' : ''} onClick={() => { update('address', location.address || ''); update('area', location.area || '') }}><b>{location.label || 'Saved address'}</b><small>{location.area || location.address}</small></button>)}</div></div>}
              <div className="ws-request-map" role="img" aria-label="Map preview for the service location"><span className="ws-map-road road-one"/><span className="ws-map-road road-two"/><span className="ws-map-road road-three"/><span className="ws-map-park park-one"/><span className="ws-map-water"/><span className="ws-map-label map-label-one">Colombo</span><span className="ws-map-label map-label-two">Main Street</span><img src="/figma-58851.svg" alt="" /></div>
              <button className="ws-request-location" type="button" onClick={useCurrentLocation}><img src="/figma-9a2f3.svg" alt=""/> Use my current location</button><p className="ws-request-hint">{locationNotice || 'Location permission refused? Type your district or city instead.'}</p>
            </div>
          </section>
          <section className="ws-card ws-request-card"><span className="ws-request-kicker">VISIT PREFERENCE</span><h2>When should we come?</h2><p className="ws-request-subtitle">Choose a preferred day and time window. Providers can suggest alternatives.</p>
            <div className="ws-form ws-request-fields"><div className="ws-form-two"><label>Preferred date<input required type="date" min={minimumRequestDate} value={draft.preferredDate} onChange={(event) => update('preferredDate', event.target.value)} /></label><label>Time window<select value={draft.preferredTime} onChange={(event) => update('preferredTime', event.target.value)}>{timeWindows.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
              <label className="ws-request-toggle"><input type="checkbox" checked={draft.flexibleDate} onChange={(event) => update('flexibleDate', event.target.checked)} /><span><b>My schedule is flexible</b><small>Providers may suggest a visit within one day of your preferred date.</small></span></label>
              <fieldset className="ws-request-contact"><legend>How should providers contact you?</legend><label><input type="radio" name="contactPreference" value="PHONE" checked={draft.contactPreference === 'PHONE'} onChange={(event) => update('contactPreference', event.target.value)} /><span><b>Phone call</b><small>{user?.phoneNumber || 'Use the number on your account'}</small></span></label><label><input type="radio" name="contactPreference" value="EMAIL" checked={draft.contactPreference === 'EMAIL'} onChange={(event) => update('contactPreference', event.target.value)} /><span><b>Email</b><small>{user?.email || 'Use the email on your account'}</small></span></label></fieldset>
            </div>
          </section>
        </>}
        {step >= 2 && <section className="ws-card ws-request-card"><span className="ws-request-kicker">{step === 2 ? 'STEP 3 · REVIEW' : 'STEP 4 · SUBMIT'}</span><h2>{step === 2 ? 'Review your request' : 'Send your request'}</h2><p className="ws-request-subtitle">Check your details before sending them to nearby professionals.</p>
          <div className="ws-request-review"><div><span>Service</span><b>{selectedService?.name || 'Select a service'}</b></div><div><span>Request</span><b>{draft.title || 'Add a request title'}</b></div><div><span>Work details</span><p>{draft.description || 'Add a description of the work.'}</p></div><div><span>Service address</span><b>{[draft.address, draft.area].filter(Boolean).join(', ') || 'Add your service address'}</b></div><div><span>Preferred visit</span><b>{draft.preferredDate ? dateLabel(`${draft.preferredDate}T${draft.preferredTime}:00`) : 'Choose a preferred date'}{draft.flexibleDate ? ' · Flexible by one day' : ''}</b></div><div><span>Contact preference</span><b>{draft.contactPreference === 'EMAIL' ? user?.email || 'Email' : user?.phoneNumber || 'Phone call'}</b></div></div>
          <div className="ws-request-edit"><button type="button" className="ws-link" onClick={() => goStep(0)}>Edit request details</button><button type="button" className="ws-link" onClick={() => goStep(1)}>Edit schedule</button></div>
        </section>}
        <ErrorNotice>{error}</ErrorNotice>
        <div className="ws-request-actions">{step > 0 && <Button secondary onClick={() => goStep(step === 3 ? 2 : step - 1)}>Back</Button>}<Button type="submit" disabled={busy || uploading || (step === 0 && services.length === 0)}>{uploading ? 'Uploading photos…' : busy ? 'Sending request…' : step >= 3 ? 'Submit request' : step === 2 ? 'Continue to submit' : step === 1 ? 'Review & continue' : 'Continue to schedule'}</Button></div>
      </div>
      <aside className="ws-request-privacy"><span className="ws-request-privacy-icon">⌑</span><h3>Your information stays private</h3><p>We only share the details providers need to prepare a quote.</p><ul><li><span>✓</span><div><b>Address privacy</b><small>Your exact address is shared only after you select a quote.</small></div></li><li><span>✓</span><div><b>Contact protection</b><small>Your contact details stay hidden until you book.</small></div></li><li><span>✓</span><div><b>You stay in control</b><small>You can review and edit before sending.</small></div></li></ul></aside>
    </form>
  </div>
}

export function LiveRequestSubmitted({ search, onNavigate }) {
  const requestId = new URLSearchParams(search).get('requestId') || localStorage.getItem(lastRequestKey)
  return <section className="ws-card ws-live-success"><span className="ws-submitted-check">✓</span><span className="ws-eyebrow">REQUEST SENT</span><h1>Your request is with nearby providers</h1><p>HomeFix will show you quotations as professionals respond.</p><div className="ws-live-reference"><span>REQUEST REFERENCE</span><b>{requestId || 'Reference unavailable'}</b></div><div className="ws-form-actions"><Button secondary onClick={() => onNavigate('/customer/requests')}>Track request</Button><Button onClick={() => onNavigate('/customer/dashboard')}>Go to dashboard</Button></div></section>
}

export function LiveRequestsPage({ onNavigate }) {
  const [requests, setRequests] = useState([])
  const [services, setServices] = useState([])
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('newest')
  const [busy, setBusy] = useState(true)
  const [cancelling, setCancelling] = useState('')
  const [error, setError] = useState('')

  const load = async () => {
    setBusy(true)
    setError('')
    try {
      const [items, categories] = await Promise.all([api('/requests/mine'), api('/services')])
      setRequests(Array.isArray(items) ? items : [])
      setServices(Array.isArray(categories) ? categories : [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => { load() }, [])

  const categoryName = (id) => services.find((service) => String(service.id) === String(id))?.name || 'Home service'
  const counts = {
    All: requests.length,
    Active: requests.filter((item) => ['OPEN', 'QUOTED'].includes(item.status)).length,
    Booked: requests.filter((item) => item.status === 'BOOKED').length,
    Completed: requests.filter((item) => item.status === 'COMPLETED').length,
  }
  const visible = requests.filter((item) => {
    const matchesFilter = filter === 'All' || (filter === 'Active' ? ['OPEN', 'QUOTED'].includes(item.status) : item.status === filter.toUpperCase())
    const needle = query.trim().toLowerCase()
    const matchesQuery = !needle || `${requestTitle(item)} ${item.area} ${categoryName(item.categoryId)}`.toLowerCase().includes(needle)
    return matchesFilter && matchesQuery
  }).sort((a, b) => {
    const aDate = new Date(a.createdAt || 0).getTime()
    const bDate = new Date(b.createdAt || 0).getTime()
    return sort === 'oldest' ? aDate - bDate : bDate - aDate
  })

  const cancel = async (request) => {
    if (!window.confirm(`Cancel “${requestTitle(request)}”?`)) return
    setCancelling(request.id)
    setError('')
    try {
      await api(`/requests/${encodeURIComponent(request.id)}/cancel`, { method: 'POST', body: JSON.stringify({ reason: 'Cancelled by customer' }) })
      await load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setCancelling('')
    }
  }

  return <>
    <PageTitle eyebrow="CUSTOMER PORTAL" title="My requests" text="Track each home service request, review provider offers and manage upcoming work." action={<Button onClick={() => onNavigate('/customer/request/details')}>＋ New request</Button>} />
    <ErrorNotice>{error}</ErrorNotice>
    <section className="ws-card">
      <div className="ws-filterbar">
        <div className="ws-tabs">{['All', 'Active', 'Booked', 'Completed'].map((name) => <button key={name} type="button" className={filter === name ? 'selected' : ''} onClick={() => setFilter(name)}>{name} <b>{counts[name]}</b></button>)}</div>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search requests or areas" aria-label="Search requests" />
        <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort requests"><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select>
      </div>
      {busy ? <LoadingNotice /> : visible.length === 0 ? <div className="ws-live-empty"><h2>{requests.length ? 'No matching requests' : 'No requests yet'}</h2><p>{requests.length ? 'Try another status or search term.' : 'Your service requests will appear here after you create one.'}</p>{requests.length === 0 && <Button onClick={() => onNavigate('/customer/request/details')}>Create a request</Button>}</div> : <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>SERVICE REQUEST</th><th>LOCATION</th><th>REQUESTED VISIT</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{visible.map((item) => {
        const canCancel = ['OPEN', 'QUOTED'].includes(item.status)
        const statusTone = item.status === 'COMPLETED' ? 'green' : item.status === 'CANCELLED' ? 'red' : item.status === 'QUOTED' ? 'gold' : 'blue'
        return <tr key={item.id}><td><b>{requestTitle(item)}</b><small className="ws-cell-date">{categoryName(item.categoryId)} · {dateLabel(item.createdAt)}</small></td><td>{item.area}</td><td>{dateLabel(item.preferredDateTime)}</td><td><span className={`ws-pill ${statusTone}`}>{statusLabel(item.status)}</span></td><td><div className="ws-form-actions">{['OPEN', 'QUOTED'].includes(item.status) && <button className="ws-link" onClick={() => onNavigate(`/customer/quotes?requestId=${encodeURIComponent(item.id)}`)}>Compare quotes</button>}{item.status === 'BOOKED' && <button className="ws-link" onClick={() => onNavigate('/customer/bookings')}>Track booking</button>}{canCancel && <button className="ws-link" disabled={cancelling === item.id} onClick={() => cancel(item)}>{cancelling === item.id ? 'Cancelling…' : 'Cancel'}</button>}</div></td></tr>
      })}</tbody></table></div>}
    </section>
  </>
}
export function LiveQuotesPage({ search, onNavigate }) {
  const requestId = new URLSearchParams(search).get('requestId') || ''
  const [request, setRequest] = useState(null)
  const [quotes, setQuotes] = useState([])
  const [providers, setProviders] = useState({})
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setBusy(true)
    setError('')
    const load = async () => {
      try {
        if (requestId) {
          const [requestData, quotationList] = await Promise.all([
            api(`/requests/${encodeURIComponent(requestId)}`),
            api(`/requests/${encodeURIComponent(requestId)}/quotations`),
          ])
          if (active) {
            setRequest(requestData)
            setQuotes((Array.isArray(quotationList) ? quotationList : []).map((quote) => ({ ...quote, requestId })))
          }
        } else {
          setRequest(null)
          const requestList = await api('/requests/mine')
          const eligible = (Array.isArray(requestList) ? requestList : []).filter((item) => ['OPEN', 'QUOTED', 'BOOKED'].includes(item.status))
          const groups = await Promise.all(eligible.map(async (item) => {
            try {
              const rows = await api(`/requests/${encodeURIComponent(item.id)}/quotations`)
              return (Array.isArray(rows) ? rows : []).map((quote) => ({ ...quote, requestId: item.id, request: item }))
            } catch {
              return []
            }
          }))
          if (active) setQuotes(groups.flat())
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

  useEffect(() => {
    let active = true
    const ids = [...new Set(quotes.map((quote) => quote.providerId).filter(Boolean).map(String))]
    Promise.all(ids.map(async (id) => {
      try { return [id, await api(`/providers/${encodeURIComponent(id)}`)] } catch { return [id, null] }
    })).then((entries) => {
      if (active) setProviders(Object.fromEntries(entries.filter(([, provider]) => provider)))
    })
    return () => { active = false }
  }, [quotes])

  const title = request ? `${requestTitle(request)} · ${request.area}` : 'Review provider prices, work scope and availability across your requests.'
  return <>
    <PageTitle eyebrow="CUSTOMER PORTAL" title={requestId ? 'Compare quotations' : 'My quotations'} text={title} action={!requestId ? <Button secondary onClick={() => onNavigate('/customer/requests')}>View requests</Button> : null} />
    <ErrorNotice>{error}</ErrorNotice>
    {busy ? <LoadingNotice /> : quotes.length === 0 ? <section className="ws-card ws-live-empty"><h2>{requestId ? 'No quotations yet' : 'No quotations to review'}</h2><p>{requestId ? 'Providers can respond while your request is open.' : 'New quotations from providers will appear here.'}</p><Button secondary onClick={() => onNavigate('/customer/requests')}>View my requests</Button></section> : <div className="ws-live-list">{quotes.map((quote) => {
      const provider = providers[String(quote.providerId)]
      const serviceRequest = quote.request || request
      const quoteStatus = quote.status === 'ACCEPTED' ? 'green' : quote.status === 'ACTIVE' ? 'blue' : 'gold'
      return <article className="ws-card ws-live-quote" key={quote.id}>
        <div className="ws-live-quote-head"><div><span className="ws-eyebrow">{serviceRequest ? requestTitle(serviceRequest) : 'PROVIDER QUOTATION'}</span><h2>{provider?.businessName || provider?.name || 'Verified service provider'}</h2><p>{provider?.category?.name || 'Home service professional'}{provider?.ratingAverage ? ` · ★ ${Number(provider.ratingAverage).toFixed(1)}` : ''}</p></div><span className={`ws-pill ${quoteStatus}`}>{statusLabel(quote.status)}</span></div>
        <p>{quote.workScope}</p>
        <div className="ws-live-meta"><span>QUOTE TOTAL <b>Rs. {Number(quote.priceLkr).toLocaleString('en-LK')}</b></span><span>Proposed visit <b>{dateLabel(quote.proposedDateTime)}</b></span><span>Valid until <b>{dateLabel(quote.expiresAt)}</b></span>{serviceRequest?.area && <span>Service area <b>{serviceRequest.area}</b></span>}</div>
        {quote.notes && <p className="ws-live-hint">{quote.notes}</p>}
        <div className="ws-form-actions">{quote.status === 'ACTIVE' && <Button onClick={() => onNavigate(`/customer/confirm?requestId=${encodeURIComponent(quote.requestId || requestId)}&quotationId=${encodeURIComponent(quote.id)}`)}>Choose this quotation</Button>}{quote.status === 'ACCEPTED' && <Button secondary onClick={() => onNavigate('/customer/bookings')}>View booking</Button>}{serviceRequest && <Button secondary onClick={() => onNavigate(`/customer/quotes?requestId=${encodeURIComponent(serviceRequest.id)}`)}>Compare for this request</Button>}</div>
      </article>
    })}</div>}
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

export function LiveBookingsPage({ role, onNavigate, search = '' }) {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updating, setUpdating] = useState('')
  const bookingId = new URLSearchParams(search).get('bookingId') || ''

  const reload = async () => {
    setLoading(true)
    setError('')
    try {
      const items = await api('/bookings/mine')
      setBookings(Array.isArray(items) ? items : [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { reload() }, [])

  const selected = bookings.find((booking) => String(booking.id) === String(bookingId))
  const updateStatus = async (booking, status) => {
    const prompt = status === 'CANCELLED' ? 'Cancel this booking?' : status === 'DISPUTED' ? 'Report that this job is not complete?' : status === 'COMPLETED' ? 'Confirm that the service is complete?' : ''
    if (prompt && !window.confirm(prompt)) return
    setUpdating(booking.id)
    setError('')
    try {
      await api(`/bookings/${encodeURIComponent(booking.id)}/status`, { method: 'PATCH', body: JSON.stringify({ status, reason: `Customer updated booking to ${status.toLowerCase().replaceAll('_', ' ')}` }) })
      await reload()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setUpdating('')
    }
  }
  const tone = (status) => status === 'COMPLETED' ? 'green' : status === 'CANCELLED' || status === 'DISPUTED' ? 'red' : status === 'IN_PROGRESS' || status === 'AWAITING_CUSTOMER_CONFIRMATION' ? 'gold' : 'blue'

  if (role === 'provider') {
    const nextStatus = (status) => ({ CONFIRMED: 'SCHEDULED', SCHEDULED: 'IN_PROGRESS', IN_PROGRESS: 'AWAITING_CUSTOMER_CONFIRMATION' })[status]
    return <>
      <PageTitle eyebrow="PROVIDER WORKSPACE" title="Bookings" text="Update customers as their service moves through each stage." />
      <ErrorNotice>{error}</ErrorNotice>
      {loading ? <LoadingNotice /> : bookings.length === 0 ? <section className="ws-card ws-live-empty">You do not have any bookings yet.</section> : <section className="ws-card"><div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>BOOKING</th><th>SERVICE AREA</th><th>VISIT</th><th>STATUS</th><th></th></tr></thead><tbody>{bookings.map((booking) => <tr key={booking.id}><td><b>{requestTitle(booking)}</b><small className="ws-cell-date">{booking.id}</small></td><td>{booking.area}</td><td>{dateLabel(booking.quotation?.proposedDateTime || booking.preferredDateTime)}</td><td><span className={`ws-pill ${tone(booking.status)}`}>{statusLabel(booking.status)}</span></td><td>{nextStatus(booking.status) && <Button disabled={updating === booking.id} onClick={() => updateStatus(booking, nextStatus(booking.status))}>{statusLabel(nextStatus(booking.status))}</Button>}</td></tr>)}</tbody></table></div></section>}
    </>
  }

  return <>
    <PageTitle eyebrow="CUSTOMER PORTAL" title="Bookings & tracking" text="Follow your confirmed home services from booking through completion." action={<Button secondary onClick={() => onNavigate('/customer/requests')}>View requests</Button>} />
    <ErrorNotice>{error}</ErrorNotice>
    {loading ? <LoadingNotice /> : bookings.length === 0 ? <section className="ws-card ws-live-empty"><h2>No bookings yet</h2><p>Bookings appear here after you accept a provider quotation.</p><Button onClick={() => onNavigate('/customer/requests')}>View my requests</Button></section> : <>
      {selected && <section className="ws-card ws-live-card"><div className="ws-live-quote-head"><div><span className="ws-eyebrow">BOOKING DETAILS</span><h2>{requestTitle(selected)}</h2><p>{selected.area} · {selected.address}</p></div><span className={`ws-pill ${tone(selected.status)}`}>{statusLabel(selected.status)}</span></div><div className="ws-summary-line"><span>Visit</span><b>{dateLabel(selected.quotation?.proposedDateTime || selected.preferredDateTime)}</b></div><div className="ws-summary-line"><span>Quoted price</span><b>{selected.quotation?.priceLkr != null ? `Rs. ${Number(selected.quotation.priceLkr).toLocaleString('en-LK')}` : 'See quotation'}</b></div><div className="ws-summary-line"><span>Reference</span><b>{selected.id}</b></div><div className="ws-form-actions"><Button onClick={() => onNavigate(`/customer/messages?bookingId=${encodeURIComponent(selected.id)}`)}>Message provider</Button>{['CONFIRMED','SCHEDULED'].includes(selected.status) && <Button secondary disabled={updating === selected.id} onClick={() => updateStatus(selected, 'CANCELLED')}>Cancel booking</Button>}{selected.status === 'AWAITING_CUSTOMER_CONFIRMATION' && <><Button onClick={() => updateStatus(selected, 'COMPLETED')}>Confirm completion</Button><Button secondary disabled={updating === selected.id} onClick={() => updateStatus(selected, 'DISPUTED')}>Report a problem</Button></>}{selected.status === 'COMPLETED' && <Button onClick={() => onNavigate(`/customer/review?bookingId=${encodeURIComponent(selected.id)}`)}>Leave a review</Button>}</div>{Array.isArray(selected.history)&&selected.history.length>0&&<div className="ws-live-list"><h3>Booking progress</h3>{[...selected.history].reverse().map((entry,index)=><div className="ws-doc-row" key={`${entry.changedAt}-${index}`}><span>✓</span><div><b>{statusLabel(entry.status)}</b><small>{dateLabel(entry.changedAt)} · {entry.reason}</small></div></div>)}</div>}</section>}
      <section className="ws-card"><div className="ws-card-head"><div><h2>All bookings</h2><p>Select a booking to view progress and contact your provider.</p></div></div><div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>BOOKING</th><th>SERVICE AREA</th><th>VISIT</th><th>QUOTED PRICE</th><th>STATUS</th><th></th></tr></thead><tbody>{bookings.map((booking) => <tr key={booking.id}><td><b>{requestTitle(booking)}</b><small className="ws-cell-date">{booking.id}</small></td><td>{booking.area}</td><td>{dateLabel(booking.quotation?.proposedDateTime || booking.preferredDateTime)}</td><td><b>{booking.quotation?.priceLkr != null ? `Rs. ${Number(booking.quotation.priceLkr).toLocaleString('en-LK')}` : 'See quotation'}</b></td><td><span className={`ws-pill ${tone(booking.status)}`}>{statusLabel(booking.status)}</span></td><td><button className="ws-link" onClick={() => onNavigate(`/customer/bookings?bookingId=${encodeURIComponent(booking.id)}`)}>{String(booking.id) === bookingId ? 'Selected' : 'Track'}</button></td></tr>)}</tbody></table></div></section>
    </>}
  </>
}
export function LiveProviderJobsPage({ onNavigate, search = '' }) {
  const [requests, setRequests] = useState([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => { setQuery(new URLSearchParams(search).get('q') || '') }, [search])
  useEffect(() => {
    let active = true
    api('/provider/requests').then((items) => { if (active) setRequests(Array.isArray(items) ? items : []) }).catch((requestError) => { if (active) setError(requestError.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const visibleRequests = requests.filter((request) => !query.trim() || `${requestTitle(request)} ${request.description || ''} ${request.area || ''}`.toLowerCase().includes(query.trim().toLowerCase()))
  return <>
    <PageTitle eyebrow="PROVIDER WORKSPACE" title="Nearby job requests" text="Open requests that match your verified services and service areas." />
    <ErrorNotice>{error}</ErrorNotice>
    {!loading&&requests.length>0&&<div className="ws-filterbar"><span className="ws-pill blue">{visibleRequests.length} matching {visibleRequests.length===1?'request':'requests'}</span><input value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="Search service or area" aria-label="Search job requests by service or area"/></div>}
    {loading ? <LoadingNotice /> : requests.length === 0 ? <section className="ws-card ws-live-empty"><h2>No matching requests</h2><p>New customer requests will appear here when they match your profile.</p></section> : visibleRequests.length===0 ? <section className="ws-card ws-live-empty"><h2>No requests match “{query}”</h2><p>Try another service name or area.</p><Button secondary onClick={()=>setQuery('')}>Clear search</Button></section> : <div className="ws-live-list">{visibleRequests.map((request) => <article className="ws-card ws-live-quote" key={request.id}><div className="ws-live-quote-head"><div><span className="ws-eyebrow">{request.area}</span><h2>{requestTitle(request)}</h2></div><span className="ws-pill blue">{statusLabel(request.status)}</span></div><p>{request.description}</p><div className="ws-live-meta"><span>Requested visit <b>{dateLabel(request.preferredDateTime)}</b></span><span>Area <b>{request.area}</b></span></div><Button onClick={() => onNavigate(`/provider/request-details?requestId=${encodeURIComponent(request.id)}`)}>Review request and quote</Button></article>)}</div>}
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
