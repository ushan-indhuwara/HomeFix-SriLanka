import './App.css'
import React from 'react';
import Home from './pages/Home';

export default function App() {
  return (
    <div>
      <Home />
    </div>
  );
}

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

const services = [
  { name: 'Electrical', icon: '⚡', tint: 'blue' },
  { name: 'Plumbing', icon: '🔧', tint: 'cyan' },
  { name: 'AC Repair', icon: '❄️', tint: 'sky' },
  { name: 'Cleaning', icon: '🧼', tint: 'green' },
  { name: 'Painting', icon: '🎨', tint: 'purple' },
]

const professionals = [
  {
    name: 'Nimal Perera',
    role: 'Plumbing specialist',
    price: 'LKR 1,500',
    rating: '4.9',
    badge: 'Top rated',
    tone: 'rose',
  },
  {
    name: 'Sajith Fernando',
    role: 'Electrical technician',
    price: 'LKR 2,200',
    rating: '4.8',
    badge: 'Verified',
    tone: 'gold',
  },
  {
    name: 'Pradeep Silva',
    role: 'AC installation',
    price: 'LKR 3,100',
    rating: '4.7',
    badge: 'Fast response',
    tone: 'cyan',
  },
  {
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

function App() {
  return (
    <div className="page-shell">
      <header className="site-header">
        <div className="brand-wrap">
          <div className="brand-mark">H</div>
          <span className="brand-name">HomeFix</span>
        </div>

        <nav className="main-nav" aria-label="Main navigation">
          <a href="#">Home</a>
          <a href="#">Services</a>
          <a href="#">How it works</a>
          <a href="#">Pricing</a>
          <a href="#">Contact</a>
        </nav>

        <div className="header-actions">
          <button type="button" className="button ghost">
            Log in
          </button>
          <button type="button" className="button solid">
            Get started
          </button>
        </div>
      </header>

      <main className="content-panel">
        <section className="hero-panel">
          <p className="eyebrow">A trusted platform for confident home care</p>
          <h1>Find trusted home service professionals</h1>
          <p className="lead">
            Describe your project, compare quotes from vetted experts, and book
            the right help for repairs, upgrades, and home improvements.
          </p>

          <form className="search-form">
            <label className="field">
              <span>Service</span>
              <select defaultValue="Plumbing">
                <option>Plumbing</option>
                <option>Electrical</option>
                <option>Cleaning</option>
                <option>Painting</option>
              </select>
            </label>

            <label className="field">
              <span>Location</span>
              <select defaultValue="Colombo">
                <option>Colombo</option>
                <option>Kandy</option>
                <option>Galle</option>
                <option>Negombo</option>
              </select>
            </label>

            <label className="field">
              <span>Availability</span>
              <select defaultValue="Today">
                <option>Today</option>
                <option>This week</option>
                <option>Next week</option>
              </select>
            </label>

            <button type="submit" className="search-button">
              Search
            </button>
          </form>
        </section>

        <section className="stats-bar" aria-label="Platform stats">
          {stats.map((stat) => (
            <div key={stat.label} className="stat-item">
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          ))}
        </section>

        <section className="section-block">
          <div className="section-heading">
            <h2>Request, compare, book</h2>
            <a href="#">See all</a>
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

        <section className="section-block services-section">
          <div className="section-heading compact">
            <h2>Explore our services</h2>
            <a href="#">View all</a>
          </div>

          <div className="services-grid">
            {services.map((service) => (
              <article key={service.name} className={`service-card ${service.tint}`}>
                <div className="icon-badge">{service.icon}</div>
                <span>{service.name}</span>
              </article>
            ))}
          </div>
        </section>

        <section className="section-block pros-section">
          <div className="section-heading compact">
            <h2>Top-rated professionals near you</h2>
            <button type="button" className="text-button">
              See all professionals
            </button>
          </div>

          <div className="pros-grid">
            {professionals.map((person) => (
              <article key={person.name} className="pro-card">
                <div className={`avatar ${person.tone}`}>{person.name.slice(0, 2).toUpperCase()}</div>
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
        </section>

        <section className="section-block verify-section">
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
          <button type="button">Apply to provide</button>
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
                    <a href="#">{link}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </footer>
    </div>
  )
}

export default App
