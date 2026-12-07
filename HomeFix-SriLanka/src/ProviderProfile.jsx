import { useEffect, useState } from 'react'
import { api, jsonBody } from './api'
import './ProviderProfile.css'

const icon = (name, className = '') => <img className={`profile-icon ${className}`} src={`/figma-${name}.svg`} alt="" aria-hidden="true" />
const minimumQuoteDate = (() => { const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1); return `${tomorrow.getFullYear()}-${String(tomorrow.getMonth()+1).padStart(2,'0')}-${String(tomorrow.getDate()).padStart(2,'0')}` })()

function ProviderProfile({ provider, session, onBack, onLogin, onNavigate }) {
  const [requestOpen, setRequestOpen] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [requestReference, setRequestReference] = useState('')
  const [request, setRequest] = useState({ service: provider.role, area: '', address: '', details: '', date: '' })
  const [reviews, setReviews] = useState([])
  const [reviewError, setReviewError] = useState('')
  const [requestError, setRequestError] = useState('')
  const [requestBusy, setRequestBusy] = useState(false)
  const weeklyAvailability = Array.isArray(provider.weeklyAvailability) ? provider.weeklyAvailability : []

  useEffect(() => {
    let active = true
    api(`/providers/${encodeURIComponent(provider.id)}/reviews`).then((rows) => { if (active) setReviews(Array.isArray(rows) ? rows : []) }).catch((error) => { if (active) setReviewError(error.message) })
    return () => { active = false }
  }, [provider.id])

  async function submitRequest(event) {
    event.preventDefault()
    if (session?.user?.role !== 'CUSTOMER') {
      setRequestError('Sign in with a customer account to send this request.')
      if (!session?.user) onLogin()
      return
    }
    const categoryId = provider.categoryIds?.[0]
    if (!categoryId) { setRequestError('This provider has no available service category. Please use the main request form.'); return }
    setRequestBusy(true); setRequestError('')
    try {
      const preferredDateTime = request.date ? `${request.date}T09:00:00` : ''
      const created = await api('/requests', { method: 'POST', body: jsonBody({ categoryId, description: `${request.service.trim()}\n\n${request.details.trim()}`, area: request.area.trim(), address: request.address.trim(), contactPreference: 'PHONE', preferredDateTime, photoUrls: [] }) })
      const id = created.id || created._id || ''
      setRequestReference(id)
      if (id) localStorage.setItem('homefix.lastRequestId', id)
      setSubmitted(true); setRequestOpen(false)
    } catch (error) { setRequestError(error.message) } finally { setRequestBusy(false) }
  }

  return (
    <div className="public-profile-page">
      <div className="profile-breadcrumb"><button type="button" onClick={onBack}>Search results</button><span>›</span><span>{provider.name}</span></div>
      <div className="profile-shell">
        <main className="profile-main">
          <section className="profile-hero-card">
            <div className={`profile-avatar ${provider.tone}`}>{provider.initials}</div>
            <div className="profile-heading"><span className="profile-verified">{icon('e1dbb')} Admin verified</span><h1>{provider.name}</h1><p>{provider.role}</p><div className="profile-rating">{icon('ea607')} <strong>{Number(provider.rating || 0).toFixed(1)}</strong><span>({provider.reviews || '0 reviews'})</span><i />{icon('ddfe2')}<span>{provider.area || 'Sri Lanka'}</span></div></div>
            <button className="button profile-quote-button" type="button" onClick={() => { setRequestOpen(true); setSubmitted(false) }}>Request a quote</button>
          </section>

          {submitted && <div className="request-confirmation" role="status"><strong>Request sent</strong><span>Your request was sent to nearby professionals. You can track responses from your customer workspace.</span>{requestReference && <span>Reference: {requestReference}</span>}{session?.user?.role === 'CUSTOMER' && <button type="button" onClick={() => onNavigate('/customer/requests')}>Track request</button>}</div>}

          <section className="profile-section-card"><h2>About this professional</h2><p>{provider.description || `${provider.name} provides trusted ${provider.role.toLowerCase()} services. Contact the team to describe your project and receive a quotation tailored to the work.`}</p><div className="profile-facts"><div><span>Experience</span><strong>{provider.yearsExperience ? `${provider.yearsExperience} years` : 'Experienced team'}</strong></div><div><span>Service area</span><strong>{provider.area || 'Sri Lanka'}</strong></div><div><span>Starting price</span><strong>{provider.price || 'Quote on request'}</strong></div></div></section>

          <section className="profile-section-card profile-availability-card"><h2>Weekly availability</h2><p>Local time: Sri Lanka Standard Time (UTC+5:30).</p>{weeklyAvailability.length ? <div className="profile-weekly-hours">{weeklyAvailability.map((item) => <div key={item.day}><span>{item.day}</span><strong>{item.enabled ? `${item.start}–${item.end}` : 'Unavailable'}</strong></div>)}</div> : <p className="profile-availability-empty">This provider has not shared weekly hours yet. Request a quote to confirm a visit time.</p>}</section>

          <section className="profile-section-card"><div className="profile-section-heading"><div><h2>Services offered</h2><p>Tell the provider what you need when you request a quote.</p></div></div><div className="profile-services">{(provider.serviceNames?.length ? provider.serviceNames : [provider.role, 'Home maintenance', 'Inspection & repair']).map((service) => <span key={service}>{service}</span>)}</div></section>

          <section className="profile-section-card"><div className="profile-section-heading"><div><h2>Customer reviews</h2><p>{reviewError || (provider.isDemo ? 'Sample reviews from completed demo bookings.' : 'Ratings from completed jobs on HomeFix.')}</p></div><strong className="profile-review-summary">{icon('ea607')} {Number(provider.rating || 0).toFixed(1)} <small>/ 5</small></strong></div>{reviews.length ? reviews.map((review) => <div className="profile-review" key={review.id}><div className="review-initial">★</div><div><strong>{review.isDemo ? 'Demo customer' : 'HomeFix customer'}</strong><span>{icon('ea607')} <b>{Number(review.rating).toFixed(1)}</b> · {new Date(review.createdAt).toLocaleDateString()}</span><p>{review.comment || 'No written comment.'}</p></div></div>) : <p>No public reviews yet.</p>}</section>
        </main>

        <aside className="profile-sidebar"><section className="profile-section-card profile-contact-card"><h2>Request this provider</h2><p>Share a few details about the work and get a quote.</p><button className="button profile-quote-button" type="button" onClick={() => { setRequestOpen(true); setSubmitted(false) }}>Request a quote</button><div className="profile-side-note">{icon('a2b91')} <span>Verified by the HomeFix team</span></div><div className="profile-side-note">{icon('04631')} <span>Compare prices before you book</span></div></section><section className="profile-section-card"><h2>Service location</h2><div className="profile-location-art"><span>📍</span><strong>{provider.area || 'Sri Lanka'}</strong><small>Service area provided by the professional</small></div></section></aside>
      </div>

      {requestOpen && <div className="profile-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setRequestOpen(false) }}><section className="profile-request-dialog" role="dialog" aria-modal="true" aria-labelledby="request-title"><div className="profile-dialog-heading"><div><span>GET A QUOTE</span><h2 id="request-title">Tell us about your job</h2></div><button type="button" aria-label="Close" onClick={() => setRequestOpen(false)}>×</button></div><form onSubmit={submitRequest} className="profile-request-form"><label>Service<input required maxLength={100} value={request.service} onChange={(e) => setRequest({ ...request, service: e.target.value })} /></label><label>District or city<input required maxLength={100} placeholder="e.g. Colombo 05" value={request.area} onChange={(e) => setRequest({ ...request, area: e.target.value })} /></label><label>Street address<input required maxLength={300} placeholder="House or apartment number and street" value={request.address} onChange={(e) => setRequest({ ...request, address: e.target.value })} /></label><label>Preferred date<input type="date" required min={minimumQuoteDate} value={request.date} onChange={(e) => setRequest({ ...request, date: e.target.value })} /></label><label>What needs to be done?<textarea required maxLength={2900} rows="4" placeholder="Describe the issue, size of the job, or anything the professional should know." value={request.details} onChange={(e) => setRequest({ ...request, details: e.target.value })} /></label><small>Your exact address and contact details stay private until you choose a quotation.</small>{requestError && <p role="alert">{requestError}</p>}<button className="button profile-quote-button" type="submit" disabled={requestBusy}>{requestBusy?'Sending…':'Send service request'}</button></form></section></div>}
    </div>
  )
}

export default ProviderProfile
