import { useState } from 'react'
import './App.css'

const categories = [
  ['🔧', 'Plumbing', '120+ professionals', 'mint'],
  ['⚡', 'Electrical', '95+ professionals', 'peach'],
  ['❄️', 'AC repair', '80+ professionals', 'blue'],
  ['🧹', 'Cleaning', '65+ professionals', 'lilac'],
  ['🎨', 'Painting', '48+ professionals', 'yellow'],
  ['🪚', 'Carpentry', '52+ professionals', 'pink'],
]
const pros = [
  ['SK', 'Saman Kumara', 'Expert plumber', 'Colombo 05', '4.9', '230 jobs', 'blue'],
  ['NP', 'Nimal Perera', 'Electrician', 'Nugegoda', '4.8', '184 jobs', 'peach'],
  ['RF', 'Rizwan Farook', 'AC specialist', 'Dehiwala', '5.0', '156 jobs', 'green'],
]

function Arrow() { return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h13m-5-5 5 5-5 5" /></svg> }
function App() {
  const [service, setService] = useState('')
  const [location, setLocation] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const go = (e) => { e.preventDefault(); setNotice('Browse services below to find a trusted pro for your job.'); document.querySelector('#services')?.scrollIntoView({ behavior: 'smooth' }) }
  return <div className="site-shell">
    <div className="announcement"><span className="announce-dot" /> Your home, in good hands. <a href="#how">See how it works <Arrow /></a></div>
    <header className="header">
      <a className="brand" href="#home"><span className="brand-mark">⌂</span><span>home<span>fix</span><small>.lk</small></span></a>
      <button className="menu-toggle" aria-label="Toggle navigation" onClick={() => setMenuOpen(!menuOpen)}>☰</button>
      <nav className={menuOpen ? 'nav nav-open' : 'nav'}><a className="nav-active" href="#home" onClick={() => setMenuOpen(false)}>Home</a><a href="#services" onClick={() => setMenuOpen(false)}>Services</a><a href="#how" onClick={() => setMenuOpen(false)}>How it works</a><a href="#pros" onClick={() => setMenuOpen(false)}>For professionals</a></nav>
      <div className="header-actions"><a className="login" href="#login">Log in</a><a className="button small-button" href="#services">Get started <Arrow /></a></div>
    </header>
    <main>
      <section className="hero wrap" id="home">
        <div className="hero-copy"><div className="eyebrow"><span>✳</span> THE BETTER WAY TO FIX IT</div><h1>Good help.<br /><em>Right at home.</em></h1><p className="hero-lede">Find trusted home service professionals in your neighbourhood. Great work, fair prices, no fuss.</p>
          <form className="search-card" onSubmit={go}><label className="search-field"><span className="field-icon">⌕</span><span><small>What do you need?</small><input value={service} onChange={e => setService(e.target.value)} placeholder="e.g. Fix a leaking tap" /></span></label><span className="search-divider"/><label className="search-field"><span className="field-icon pin">⌖</span><span><small>Where?</small><input value={location} onChange={e => setLocation(e.target.value)} placeholder="Your area" /></span></label><button className="button search-button">Find a pro <Arrow /></button>{notice && <div className="search-notice">{notice}</div>}</form>
          <div className="hero-proof"><div className="proof-avatars"><i>SK</i><i>NP</i><i>RF</i><i>+</i></div><p><b>2,500+</b> happy homes<br/><span>across Sri Lanka</span></p><span className="proof-rule"/><p className="rating-proof"><b>★★★★★ <strong>4.9/5</strong></b><span>from real customers</span></p></div>
        </div>
        <div className="hero-art"><div className="art-shape"/><div className="hero-image"><img src="https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=1100&q=85" alt="Home service professional repairing electrical wiring"/></div><span className="sun-shape"/><div className="float-card verified"><span className="check-mark">✓</span><span><b>Verified professionals</b><small>Background checked</small></span></div><div className="float-card happy"><span className="smile">☺</span><span><b>Job well done!</b><small>Just around the corner</small></span><strong>★★★★★</strong></div><span className="art-star">✳</span><span className="art-spark">✦</span></div>
      </section>
      <section className="trust-strip"><div><i>✓</i> Every pro is verified</div><span/><div><i>♡</i> Work you can count on</div><span/><div><i>රු</i> Fair, upfront prices</div><span/><div><i>⌂</i> Proudly Sri Lankan</div></section>
      <section className="section wrap" id="services"><div className="section-heading"><div><div className="eyebrow">A LITTLE HELP GOES A LONG WAY</div><h2>What can we help with?</h2><p>From leaky taps to fresh new walls, find the right person for the job.</p></div><a className="text-link" href="#all-services">All services <Arrow /></a></div><div className="category-grid">{categories.map(([icon, title, count, tone])=><a className="category-card" href="#pros" key={title}><span className={`category-icon ${tone}`}>{icon}</span><b>{title}</b><small>{count}</small><span className="card-arrow"><Arrow/></span></a>)}</div><div className="more-services">Need something else? <a href="#all-services">Explore all 18 services <Arrow /></a></div></section>
      <section className="how-section" id="how"><div className="wrap how-inner"><div className="how-intro"><div className="eyebrow">EASY AS 1, 2, DONE</div><h2>Home help,<br/>made simple.</h2><p>Getting things fixed should feel easy. We make sure it does.</p><a className="text-link" href="#services">How HomeFix works <Arrow /></a></div><div className="steps"><article><span className="step-number">01</span><span className="step-icon">⌕</span><h3>Tell us what you need</h3><p>Choose a service and tell us a little about the job.</p></article><article><span className="step-number">02</span><span className="step-icon">♡</span><h3>Choose your pro</h3><p>Compare trusted local pros, reviews and upfront prices.</p></article><article><span className="step-number">03</span><span className="step-icon">⌂</span><h3>Enjoy your home</h3><p>Your pro gets it done. You get your time back.</p></article></div></div></section>
      <section className="section wrap pros-section" id="pros"><div className="section-heading"><div><div className="eyebrow">GOOD PEOPLE. GREAT WORK.</div><h2>Meet your neighbourhood pros</h2><p>Skilled, friendly and ready to help make your house a home.</p></div><a className="text-link" href="#all-pros">Meet all our pros <Arrow /></a></div><div className="pro-grid">{pros.map(([initials,name,trade,place,rating,jobs,color])=><article className="pro-card" key={name}><div className="pro-top"><span className={`pro-avatar ${color}`}>{initials}</span><span className="verified-tag">✓ Verified</span><button aria-label={`Save ${name}`} className="heart">♡</button></div><h3>{name}</h3><p className="pro-trade">{trade} <span>·</span> {place}</p><div className="pro-meta"><span><b>★ {rating}</b> &nbsp;(48 reviews)</span><span>{jobs}</span></div><a className="pro-link" href="#book">View profile <Arrow /></a></article>)}</div></section>
      <section className="cta-wrap wrap" id="book"><div className="cta"><span className="cta-flower">✳</span><div><div className="eyebrow">YOUR HOME DESERVES THE GOOD STUFF</div><h2>Let's make home<br/>feel like home.</h2><p>Find a trusted pro and get that little thing off your to-do list.</p></div><a className="button cta-button" href="#services">Find your pro <Arrow /></a><span className="cta-house">⌂</span></div></section>
    </main>
    <footer className="footer"><div className="footer-main wrap"><div className="footer-brand-col"><a className="brand footer-brand" href="#home"><span className="brand-mark">⌂</span><span>home<span>fix</span><small>.lk</small></span></a><p>Good help for a happier home.<br/>Made with care, in Sri Lanka.</p><div className="social"><a href="#facebook">f</a><a href="#instagram">◎</a><a href="#linkedin">in</a></div></div><div className="footer-col"><b>Explore</b><a href="#services">All services</a><a href="#pros">Find a professional</a><a href="#how">How it works</a></div><div className="footer-col"><b>For pros</b><a href="#join">Join HomeFix</a><a href="#guide">Pro guide</a><a href="#support">Support</a></div><div className="footer-col"><b>Say hello</b><a href="mailto:hello@homefix.lk">hello@homefix.lk</a><a href="tel:+94112345678">+94 11 234 5678</a><span>Colombo, Sri Lanka</span></div></div><div className="footer-bottom wrap"><span>© 2025 HomeFix Sri Lanka</span><div><a href="#privacy">Privacy</a><a href="#terms">Terms</a><span>Made for home, made in Sri Lanka <b>♥</b></span></div></div></footer>
  </div>
}
export default App
