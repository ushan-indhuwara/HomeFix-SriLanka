import { useState } from 'react'
import './ProviderProfile.css'

const icon = (name, className = '') => <img className={`profile-icon ${className}`} src={`/figma-${name}.svg`} alt="" aria-hidden="true" />

function ProviderProfile({ provider, onBack, onLogin }) {
  const [requestOpen, setRequestOpen] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [request, setRequest] = useState({ service: provider.role, area: '', details: '', date: '' })

  function submitRequest(event) {
    event.preventDefault()
    setSubmitted(true)
    setRequestOpen(false)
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

          {submitted && <div className="request-confirmation" role="status"><strong>Request saved</strong><span>Your request is ready. Sign in to send it to {provider.name}.</span><button type="button" onClick={onLogin}>Log in to continue</button></div>}

          <section className="profile-section-card"><h2>About this professional</h2><p>{provider.description || `${provider.name} provides trusted ${provider.role.toLowerCase()} services. Contact the team to describe your project and receive a quotation tailored to the work.`}</p><div className="profile-facts"><div><span>Experience</span><strong>{provider.yearsExperience ? `${provider.yearsExperience} years` : 'Experienced team'}</strong></div><div><span>Service area</span><strong>{provider.area || 'Sri Lanka'}</strong></div><div><span>Starting price</span><strong>{provider.price || 'Quote on request'}</strong></div></div></section>

          <section className="profile-section-card"><div className="profile-section-heading"><div><h2>Services offered</h2><p>Tell the provider what you need when you request a quote.</p></div></div><div className="profile-services"><span>{provider.role}</span><span>Home maintenance</span><span>Inspection &amp; repair</span></div></section>

          <section className="profile-section-card"><div className="profile-section-heading"><div><h2>Customer reviews</h2><p>Ratings from completed jobs on HomeFix.</p></div><strong className="profile-review-summary">{icon('ea607')} {Number(provider.rating || 0).toFixed(1)} <small>/ 5</small></strong></div><div className="profile-review"><div className="review-initial">S</div><div><strong>HomeFix customer</strong><span>{icon('ea607')} <b>5.0</b> · Recent job</span><p>Professional, punctual and easy to communicate with. The work was completed as agreed.</p></div></div><div className="profile-review"><div className="review-initial alt">M</div><div><strong>HomeFix customer</strong><span>{icon('ea607')} <b>4.8</b> · Recent job</span><p>Good service and a clear quotation. Would recommend for home repairs.</p></div></div></section>
        </main>

        <aside className="profile-sidebar"><section className="profile-section-card profile-contact-card"><h2>Request this provider</h2><p>Share a few details about the work and get a quote.</p><button className="button profile-quote-button" type="button" onClick={() => { setRequestOpen(true); setSubmitted(false) }}>Request a quote</button><div className="profile-side-note">{icon('a2b91')} <span>Verified by the HomeFix team</span></div><div className="profile-side-note">{icon('04631')} <span>Compare prices before you book</span></div></section><section className="profile-section-card"><h2>Service location</h2><div className="profile-location-art"><span>📍</span><strong>{provider.area || 'Sri Lanka'}</strong><small>Service area provided by the professional</small></div></section></aside>
      </div>

      {requestOpen && <div className="profile-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setRequestOpen(false) }}><section className="profile-request-dialog" role="dialog" aria-modal="true" aria-labelledby="request-title"><div className="profile-dialog-heading"><div><span>GET A QUOTE</span><h2 id="request-title">Tell us about your job</h2></div><button type="button" aria-label="Close" onClick={() => setRequestOpen(false)}>×</button></div><form onSubmit={submitRequest} className="profile-request-form"><label>Service<input required value={request.service} onChange={(e) => setRequest({ ...request, service: e.target.value })} /></label><label>Area<input required placeholder="e.g. Colombo 05" value={request.area} onChange={(e) => setRequest({ ...request, area: e.target.value })} /></label><label>Preferred date<input type="date" value={request.date} onChange={(e) => setRequest({ ...request, date: e.target.value })} /></label><label>What needs to be done?<textarea required rows="4" placeholder="Describe the issue, size of the job, or anything the professional should know." value={request.details} onChange={(e) => setRequest({ ...request, details: e.target.value })} /></label><p>This request is saved in this demo. Sign in is needed before sending it.</p><button className="button profile-quote-button" type="submit">Continue</button></form></section></div>}
    </div>
  )
}

export default ProviderProfile
