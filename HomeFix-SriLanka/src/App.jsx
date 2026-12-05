import { useState } from 'react'
import './App.css'

const services = [
  { name: 'Electrical', count: '120 providers', icon: 'b7e00.svg' },
  { name: 'Plumbing', count: '96 providers', icon: 'd76e2.svg' },
  { name: 'AC install & repair', count: '74 providers', icon: '83f54.svg' },
  { name: 'Cleaning', count: '88 providers', icon: 'ddb28.svg' },
  { name: 'Carpentry', count: '61 providers', icon: 'c15c2.svg' },
  { name: 'Painting', count: '57 providers', icon: 'b8149.svg' },
]

const steps = [
  { title: 'Request service', description: 'Describe the job, add photos, pick a time and location.', icon: '7a607.svg' },
  { title: 'Compare quotes', description: 'Receive itemised quotes with price, scope and availability.', icon: '929f7.svg' },
  { title: 'Book & track', description: 'Select one quote, then follow status from Scheduled to Completed.', icon: '26b21.svg' },
  { title: 'Review', description: 'After completion, rate the provider to help others decide.', icon: 'd7fbf.svg' },
]

const providers = [
  { initials: 'NP', name: 'Nimal Perera Electricals', trade: 'Electrical · Wiring · Repairs', rating: '4.8', reviews: '120 reviews', area: 'Colombo, Kandy', price: 'Rs. 2,500', color: 'blue' },
  { initials: 'KP', name: 'Kasun Plumbing Services', trade: 'Plumbing · Leak repair', rating: '4.7', reviews: '94 reviews', area: 'Nugegoda, Maharagama', price: 'Rs. 2,000', color: 'purple' },
  { initials: 'CA', name: 'CoolAir Technicians', trade: 'AC install & service', rating: '4.6', reviews: '88 reviews', area: 'Colombo 05', price: 'Rs. 3,500', color: 'teal' },
  { initials: 'LC', name: 'Lanka Clean Pro', trade: 'Home & office cleaning', rating: '4.5', reviews: '152 reviews', area: 'Galle, Matara', price: 'Rs. 4,000', color: 'pink' },
]

const icon = (name, className = '') => <img className={`icon ${className}`} src={`/figma-${name}`} alt="" aria-hidden="true" />

function App() {
  const [service, setService] = useState('')
  const [location, setLocation] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [notice, setNotice] = useState('')

  const search = (event) => {
    event.preventDefault()
    const query = [service, location].filter(Boolean).join(' near ')
    setNotice(query ? `Showing trusted professionals for ${query}.` : 'Choose a service or enter your location to get started.')
    if (service || location) document.querySelector('#providers')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="site-shell" id="home">
      <header className="header">
        <a className="brand" href="#home" aria-label="HomeFix home">
          <span className="brand-mark">{icon('fda1e.svg')}</span><span>HomeFix</span>
        </a>
        <button className="menu-toggle" type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>☰</button>
        <nav className={menuOpen ? 'nav nav-open' : 'nav'} aria-label="Main navigation">
          <a className="nav-active" href="#home" onClick={() => setMenuOpen(false)}>Home</a>
          <a href="#services" onClick={() => setMenuOpen(false)}>Services</a>
          <a href="#how" onClick={() => setMenuOpen(false)}>How it works</a>
          <a href="#providers" onClick={() => setMenuOpen(false)}>Providers</a>
          <a href="#contact" onClick={() => setMenuOpen(false)}>Contact</a>
        </nav>
        <div className="header-actions">
          <div className="language-toggle" aria-label="Language"><button className="selected" type="button">EN</button><button type="button">SI</button></div>
          <a className="button button-outline" href="#login">Log in</a>
          <a className="button button-primary" href="#signup">Sign up</a>
        </div>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-content">
            <div className="trust-badge">{icon('a2b91.svg')} Admin-verified providers <span>·</span> Itemised quotations <span>·</span> Tracked jobs</div>
            <h1 id="hero-title">Find trusted home service professionals</h1>
            <p className="hero-lede">Describe your problem, compare itemised quotations from verified electricians, plumbers, AC technicians and more — then book with confidence.</p>
            <form className="search-card" onSubmit={search}>
              <label className="search-field">{icon('8a1ed.svg')}<select aria-label="Select a service" value={service} onChange={event => setService(event.target.value)}><option value="">Select a service</option>{services.map(item => <option key={item.name}>{item.name}</option>)}</select>{icon('4fbca.svg', 'chevron')}</label>
              <label className="search-field location-field">{icon('9a2f3.svg')}<input aria-label="Your location" value={location} onChange={event => setLocation(event.target.value)} placeholder="Your location (e.g. Colombo 05)" /></label>
              <button className="button search-button" type="submit">Search</button>
              {notice && <p className="search-notice" role="status">{notice}</p>}
            </form>
            <div className="popular"><span>Popular:</span>{['Electrician', 'Plumber', 'AC repair', 'Cleaning'].map(item => <button type="button" key={item} onClick={() => setService(item)}>{item}</button>)}</div>
            <div className="hero-assurances">
              <span>{icon('4dd3d.svg')} Admin-verified</span>
              <span>{icon('929f7.svg')} Compare quotes</span>
              <span>{icon('04631.svg')} Prices in LKR</span>
            </div>
          </div>
          <div className="worker-placeholder" aria-label="Worker photo placeholder">{icon('09119.svg')}<span>Worker photo</span></div>
        </section>

        <section className="stats" aria-label="HomeFix statistics">
          {[['500+', 'Providers'], ['10K+', 'Jobs done'], ['15 min', 'Avg response'], ['4.8 ★', 'Average rating']].map(([value, label]) => <div className="stat" key={label}><strong>{value}</strong><span>{label}</span></div>)}
        </section>

        <section className="section how-section" id="how">
          <div className="section-heading"><h2>Request, compare, book</h2><p>A simple four-step process, controlled end-to-end by the platform.</p></div>
          <div className="steps-grid">{steps.map((step, index) => <article className="step-card" key={step.title}><div className="step-top"><span className="step-icon">{icon(step.icon)}</span><span className="step-number">{index + 1}</span></div><h3>{step.title}</h3><p>{step.description}</p></article>)}</div>
        </section>

        <section className="section services-section" id="services">
          <div className="section-heading heading-row"><div><h2>Explore our services</h2><p>Verified professionals across the most common home-maintenance needs.</p></div><a className="button button-outline section-action" href="#providers">View all {icon('c4b94.svg')}</a></div>
          <div className="services-grid">{services.map(item => <a className="service-card" href="#providers" key={item.name}><span className="service-icon">{icon(item.icon)}</span><strong>{item.name}</strong><span className="service-count">{item.count}</span></a>)}</div>
        </section>

        <section className="section providers-section" id="providers">
          <div className="section-heading heading-row"><h2>Top-rated professionals near you</h2><a className="button button-outline section-action" href="#providers-list">Browse all providers</a></div>
          <div className="provider-grid" id="providers-list">{providers.map(pro => <article className="provider-card" key={pro.name}><div className="provider-top"><span className={`avatar ${pro.color}`}>{pro.initials}</span><div className="provider-name"><h3>{pro.name}</h3><p>{pro.trade}</p></div></div><div className="provider-rating"><strong>★ {pro.rating}</strong><span>({pro.reviews})</span></div><div className="provider-details"><span>{icon('ddfe2.svg')} {pro.area}</span><strong>{pro.price}</strong></div><span className="verified-label">{icon('e1dbb.svg')} Verified</span><a className="profile-link" href="#login">View profile</a></article>)}</div>
            {notice && <p className="provider-notice" role="status">{notice}</p>}
        </section>

        <section className="trust-section" id="verified">
          <div className="trust-copy"><span className="trust-label">Trust &amp; safety</span><h2>What does “Verified” mean on HomeFix?</h2><p>A provider is shown as Verified only after an administrator reviews their submitted evidence and records a decision. Private documents are never displayed publicly.</p></div>
          <div className="trust-points">{['Identity and experience evidence reviewed by an administrator', 'Decision, reason, reviewer and time are kept in an audit log', 'The badge appears only after approval — never before', 'Reviews can only be written after a completed booking'].map(point => <div key={point}>{icon('e1dbb.svg')}<span>{point}</span></div>)}</div>
        </section>

        <section className="provider-cta" id="signup"><div><h2>Are you a skilled worker?</h2><p>Create a professional profile, receive nearby job requests and build a trusted reputation.</p></div><a className="button search-button" href="#contact">Apply as a provider</a></section>
      </main>

      <footer className="footer" id="contact">
        <div className="footer-main"><div className="footer-about"><a className="brand footer-brand" href="#home"><span className="brand-mark">{icon('fda1e.svg')}</span><span>HomeFix</span></a><p>Trusted home service professionals across Sri Lanka — verified providers, transparent quotations, tracked jobs.</p></div>
          <div className="footer-col"><h3>Services</h3><a href="#services">Electrical</a><a href="#services">Plumbing</a><a href="#services">AC repair</a><a href="#services">Cleaning</a><a href="#services">Carpentry</a><a href="#services">Painting</a></div>
          <div className="footer-col"><h3>Company</h3><a href="#how">How it works</a><a href="#verified">Verification policy</a><a href="#contact">Contact</a><a href="#privacy">Privacy notice</a></div>
          <div className="footer-col"><h3>For providers</h3><a href="#signup">Join HomeFix</a><a href="#guide">Provider guide</a><a href="#terms">Terms of service</a></div>
        </div>
        <div className="footer-bottom"><span>© 2026 HomeFix Sri Lanka · GEP4100 Software Design in Group · Academic prototype</span><div><a href="#privacy">Privacy</a><a href="#terms">Terms</a><a href="#contact">Support</a></div></div>
      </footer>
    </div>
  )
}

export default App
