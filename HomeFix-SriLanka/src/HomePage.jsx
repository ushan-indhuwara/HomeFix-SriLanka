import React, { useState } from 'react';
import {
  Search, ShieldCheck, FileText, Star, MapPin, CheckCircle2, ChevronRight,
  Menu, X, Wrench, Zap, Droplet, Snowflake, Sparkles, Hammer, Paintbrush,
  ArrowRight, BadgeCheck, Clock, Banknote, Heart, Quote,
} from 'lucide-react';

/* =========================================================
   HomeFix — Home page
   Design references:
   • Google Material Design 3: colour roles, type scale,
     shape scale (xs→full), tonal surfaces, pill buttons
   • Thumbtack / TaskRabbit / Urban Company patterns:
     search + location in first fold, category grid,
     top-rated providers, testimonials, closing CTA,
     visible trust & screening
   ========================================================= */

/* ---------- Material 3 style tokens (colour roles) ---------- */
const TOKENS = `
:root{
  --md-primary:#b4182d;            --md-on-primary:#ffffff;
  --md-primary-container:#fde4e6;  --md-on-primary-container:#410008;
  --md-secondary:#242b49;          --md-on-secondary:#ffffff;
  --md-secondary-container:#e4e6f4;--md-on-secondary-container:#0d1330;
  --md-tertiary:#541628;           --md-on-tertiary:#ffffff;
  --md-accent:#fdaa81;
  --md-surface:#fbf8f9;
  --md-surface-low:#f6f2f4;
  --md-surface-container:#f0ebee;
  --md-surface-lowest:#ffffff;
  --md-on-surface:#181a2f;
  --md-on-surface-variant:#4a5470;
  --md-outline:#c9c3cb;
  --md-outline-variant:#e6e0e5;
  --md-inverse-surface:#141629;
  --md-inverse-on-surface:#eef0f8;
}
.hf-root{font-family:'Inter','Roboto',system-ui,-apple-system,'Segoe UI',sans-serif}
.hf-root *:focus-visible{outline:3px solid rgba(180,24,45,.45);outline-offset:2px}
@media (prefers-reduced-motion:reduce){.hf-root *{transition:none!important;animation:none!important}}
`;

/* ---------- Layout ---------- */
const WRAP = 'mx-auto w-full max-w-[1360px] px-5 sm:px-8 2xl:max-w-[1480px]';

/* ---------- Components: buttons (M3 = full-radius) ---------- */
const BTN = 'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition duration-200';
const BTN_FILLED = `${BTN} bg-[var(--md-primary)] text-[var(--md-on-primary)] hover:shadow-lg hover:brightness-95`;
const BTN_TONAL = `${BTN} bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] hover:shadow-md hover:brightness-95`;
const BTN_OUTLINED = `${BTN} border border-[var(--md-outline)] text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]`;
const BTN_TEXT = `${BTN} text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]`;

/* ---------- Data ---------- */
const NAV = ['Home', 'Services', 'How it works', 'Providers', 'Contact'];

const SERVICES = [
  { name: 'Electrical', icon: Zap, count: 120 },
  { name: 'Plumbing', icon: Droplet, count: 98 },
  { name: 'AC install & repair', icon: Snowflake, count: 74 },
  { name: 'Cleaning', icon: Sparkles, count: 188 },
  { name: 'Carpentry', icon: Hammer, count: 61 },
  { name: 'Painting', icon: Paintbrush, count: 57 },
];

const STATS = [
  { value: '500+', label: 'Verified providers' },
  { value: '10K+', label: 'Jobs completed' },
  { value: '15 min', label: 'Average response' },
  { value: '4.8', label: 'Average rating', star: true },
];

const STEPS = [
  { icon: FileText, title: 'Request service', text: 'Describe the job, add photos, pick a time and location.' },
  { icon: ShieldCheck, title: 'Compare quotes', text: 'Receive itemised quotes with price, scope and availability.' },
  { icon: CheckCircle2, title: 'Book & track', text: 'Select one quote, then follow status from Scheduled to Completed.' },
  { icon: Star, title: 'Review', text: 'After completion, rate the provider to help others decide.' },
];

const PROVIDERS = [
  { initials: 'NP', name: 'Nimal Perera Electricals', trade: 'Electrical • Wiring • Repairs', rating: 4.8, reviews: 120, area: 'Colombo, Kandy', price: 2500, tone: '#242b49' },
  { initials: 'KP', name: 'Kesun Plumbing Services', trade: 'Plumbing • Leak repair', rating: 4.7, reviews: 84, area: 'Nugegoda, Maharagama', price: 2000, tone: '#b4182d' },
  { initials: 'CA', name: 'CoolAir Technicians', trade: 'AC install & service', rating: 4.9, reviews: 92, area: 'Colombo 05', price: 3500, tone: '#541628' },
  { initials: 'LC', name: 'Lanka Clean Pro', trade: 'Home & office cleaning', rating: 4.5, reviews: 152, area: 'Galle, Matara', price: 4000, tone: '#37415c' },
];

const TESTIMONIALS = [
  { quote: 'I compared three itemised quotes in one evening and the electrician arrived exactly when promised.', name: 'Ishara W.', place: 'Colombo 05', service: 'Electrical repair' },
  { quote: 'Knowing the plumber was admin-verified made it easy to let him in. Clear price, no surprises.', name: 'Dilshan P.', place: 'Nugegoda', service: 'Leak repair' },
  { quote: 'Tracking the job from scheduled to completed felt professional. I left a review in a minute.', name: 'Anjali F.', place: 'Kandy', service: 'AC servicing' },
];

const VERIFIED_POINTS = [
  'Identity and experience evidence reviewed by an administrator',
  'Decision, reason, reviewer and time are kept in an audit log',
  'The badge appears only after approval — never before',
  'Reviews can only be written after a completed booking',
];

const FOOTER_COLS = [
  { title: 'Services', links: ['Electrical', 'Plumbing', 'AC repair', 'Cleaning', 'Carpentry', 'Painting'] },
  { title: 'Company', links: ['How it works', 'Verification policy', 'Contact', 'Privacy notice'] },
  { title: 'For providers', links: ['Join HomeFix', 'Provider guide', 'Terms of service'] },
];

const QUOTES = [
  { name: 'Nimal Perera', price: 'LKR 2,500', tag: 'Best price', tone: '#242b49', initials: 'NP' },
  { name: 'Kesun Plumbing', price: 'LKR 2,800', tag: 'Available today', tone: '#b4182d', initials: 'KP' },
  { name: 'CoolAir Tech', price: 'LKR 3,100', tag: 'Top rated', tone: '#541628', initials: 'CA' },
];

/* ---------- Small pieces ---------- */
function Logo({ light = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#242b49] to-[#541628] text-white shadow-md">
        <Wrench className="h-5 w-5" />
      </span>
      <span className={`text-2xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-[var(--md-on-surface)]'}`}>
        HomeFix
      </span>
    </div>
  );
}

/* M3 type scale: label-large (kicker) → headline-large/medium (title) → body-large (text) */
function SectionHeading({ kicker, title, text, action }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        {kicker && (
          <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-[var(--md-primary)]">{kicker}</span>
        )}
        <h2 className="mt-2 text-[28px] font-extrabold leading-[1.15] tracking-tight text-[var(--md-on-surface)] sm:text-[36px]">
          {title}
        </h2>
        {text && <p className="mt-2 max-w-2xl text-base leading-relaxed text-[var(--md-on-surface-variant)]">{text}</p>}
      </div>
      {action}
    </div>
  );
}

export default function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [service, setService] = useState('');
  const [area, setArea] = useState('Colombo 05');
  const [lang, setLang] = useState('EN');
  const [saved, setSaved] = useState([]);

  const toggleSave = (name) =>
    setSaved((s) => (s.includes(name) ? s.filter((n) => n !== name) : [...s, name]));

  return (
    <div className="hf-root min-h-screen bg-[var(--md-surface)] text-[var(--md-on-surface)] antialiased">
      <style>{TOKENS}</style>

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-[var(--md-primary)] focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>

      {/* ================= TOP APP BAR ================= */}
      <header className="sticky top-0 z-50 border-b border-[var(--md-outline-variant)] bg-white/85 backdrop-blur-xl">
        <div className={`${WRAP} flex h-20 items-center justify-between`}>
          <a href="#" aria-label="HomeFix home"><Logo /></a>

          <nav className="hidden items-center gap-1 text-sm font-semibold lg:flex" aria-label="Primary">
            {NAV.map((item, i) => (
              <a
                key={item}
                href="#"
                aria-current={i === 0 ? 'page' : undefined}
                className={`rounded-full px-4 py-2 transition ${
                  i === 0
                    ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                    : 'text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                {item}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <div className="flex rounded-full bg-[var(--md-surface-container)] p-1 text-xs font-bold" role="group" aria-label="Language">
              {['EN', 'SI'].map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  aria-pressed={lang === l}
                  className={`rounded-full px-3 py-1 transition ${
                    lang === l ? 'bg-white text-[var(--md-on-surface)] shadow-sm' : 'text-[var(--md-on-surface-variant)]'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
            <button className={`${BTN_TEXT} px-5 py-2.5 text-sm`}>Log in</button>
            <button className={`${BTN_FILLED} px-6 py-2.5 text-sm`}>Sign up</button>
          </div>

          <button
            className="rounded-full p-2.5 text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)] lg:hidden"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {menuOpen && (
          <div className="border-t border-[var(--md-outline-variant)] bg-white lg:hidden">
            <div className={`${WRAP} flex flex-col gap-1 py-4`}>
              {NAV.map((item) => (
                <a key={item} href="#" className="rounded-full px-4 py-3 font-semibold hover:bg-[var(--md-surface-container)]">
                  {item}
                </a>
              ))}
              <div className="mt-2 flex gap-3">
                <button className={`${BTN_OUTLINED} flex-1 py-3`}>Log in</button>
                <button className={`${BTN_FILLED} flex-1 py-3`}>Sign up</button>
              </div>
            </div>
          </div>
        )}
      </header>

      <main id="main">
        {/* ================= HERO ================= */}
        <section className="pt-6 sm:pt-8">
          <div className={WRAP}>
            <div className="relative overflow-hidden rounded-[28px] bg-[var(--md-inverse-surface)] text-white sm:rounded-[40px]">
              <div className="pointer-events-none absolute -right-24 -top-32 h-[460px] w-[460px] rounded-full bg-[#fdaa81]/15" />
              <div className="pointer-events-none absolute -bottom-40 left-1/3 h-[380px] w-[380px] rounded-full bg-white/[0.03]" />

              <div className="relative grid items-center gap-12 px-6 py-12 sm:px-10 lg:grid-cols-12 lg:px-16 lg:py-20">
                <div className="lg:col-span-7">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#fdaa81]/30 bg-[#fdaa81]/10 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--md-accent)]">
                    <BadgeCheck className="h-4 w-4" /> Admin-verified providers
                  </span>

                  {/* display-large style headline */}
                  <h1 className="mt-6 text-[40px] font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl xl:text-[4.25rem]">
                    Find trusted home service <span className="text-[var(--md-accent)]">professionals</span>
                  </h1>
                  <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">
                    Describe your problem, compare itemised quotations from verified electricians, plumbers,
                    AC technicians and more — then book with confidence.
                  </p>

                  {/* Search: service + location + CTA, in the first fold */}
                  <form
                    onSubmit={(e) => e.preventDefault()}
                    role="search"
                    className="mt-9 grid gap-2 rounded-[28px] bg-white p-2 text-[var(--md-on-surface)] shadow-2xl shadow-black/30 md:grid-cols-[1fr_1fr_auto] md:rounded-full"
                  >
                    <label className="flex items-center gap-3 rounded-full px-5 py-3 md:border-r md:border-[var(--md-outline-variant)] md:rounded-r-none">
                      <Search className="h-5 w-5 shrink-0 text-[var(--md-on-surface-variant)]" />
                      <span className="grid w-full">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--md-on-surface-variant)]">What do you need?</span>
                        <select
                          value={service}
                          onChange={(e) => setService(e.target.value)}
                          className="w-full cursor-pointer bg-transparent text-sm font-semibold focus:outline-none"
                        >
                          <option value="">All services</option>
                          {SERVICES.map((s) => <option key={s.name}>{s.name}</option>)}
                        </select>
                      </span>
                    </label>

                    <label className="flex items-center gap-3 rounded-full px-5 py-3">
                      <MapPin className="h-5 w-5 shrink-0 text-[var(--md-on-surface-variant)]" />
                      <span className="grid w-full">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--md-on-surface-variant)]">Service area</span>
                        <input
                          value={area}
                          onChange={(e) => setArea(e.target.value)}
                          placeholder="e.g. Colombo 05"
                          className="w-full bg-transparent text-sm font-semibold placeholder-slate-400 focus:outline-none"
                        />
                      </span>
                    </label>

                    <button type="submit" className={`${BTN_FILLED} px-9 py-4 text-sm`}>
                      <Search className="h-4 w-4" /> Search
                    </button>
                  </form>

                  {/* M3 filter chips */}
                  <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-400">Popular:</span>
                    {SERVICES.slice(0, 4).map(({ name, icon: Icon }) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setService(name)}
                        aria-pressed={service === name}
                        className={`flex items-center gap-1.5 rounded-full border px-3.5 py-2 font-semibold transition ${
                          service === name
                            ? 'border-transparent bg-[var(--md-accent)] text-[var(--md-inverse-surface)]'
                            : 'border-white/20 bg-white/5 text-slate-100 hover:border-[var(--md-accent)] hover:bg-[#fdaa81]/15'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" /> {name}
                      </button>
                    ))}
                  </div>

                  <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm font-medium text-slate-300">
                    {[
                      [ShieldCheck, 'Admin-verified'],
                      [FileText, 'Compare quotes'],
                      [Banknote, 'Prices in LKR'],
                    ].map(([Icon, label]) => (
                      <span key={label} className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-[var(--md-accent)]" /> {label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Product preview */}
                <div className="relative lg:col-span-5">
                  <div className="mx-auto max-w-md rounded-[28px] border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm sm:p-6">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--md-accent)]">Your request</p>
                        <p className="mt-1 font-bold">Fix kitchen wiring · Colombo 05</p>
                      </div>
                      <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-[11px] font-bold text-emerald-300">
                        3 quotes
                      </span>
                    </div>

                    <div className="space-y-3">
                      {QUOTES.map((q) => (
                        <div key={q.name} className="flex items-center gap-3 rounded-2xl bg-white p-3.5 text-[var(--md-on-surface)] shadow-lg">
                          <span className="grid h-11 w-11 place-items-center rounded-xl text-sm font-extrabold text-white" style={{ background: q.tone }}>
                            {q.initials}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold">{q.name}</p>
                            <p className="text-[11px] font-semibold text-[var(--md-primary)]">{q.tag}</p>
                          </div>
                          <p className="text-sm font-extrabold">{q.price}</p>
                        </div>
                      ))}
                    </div>

                    <button className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--md-accent)] py-3.5 text-sm font-extrabold text-[var(--md-inverse-surface)] transition hover:brightness-95">
                      Compare & book <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="absolute -left-2 -top-5 hidden items-center gap-2.5 rounded-2xl bg-white p-3 pr-4 text-[var(--md-on-surface)] shadow-xl sm:flex xl:-left-8">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--md-primary-container)] text-[var(--md-primary)]">
                      <ShieldCheck className="h-5 w-5" />
                    </span>
                    <span>
                      <span className="block text-xs font-extrabold">Verified pros</span>
                      <span className="block text-[11px] text-[var(--md-on-surface-variant)]">Trusted local help</span>
                    </span>
                  </div>

                  <div className="absolute -bottom-5 -right-2 hidden items-center gap-2.5 rounded-2xl bg-white p-3 pr-4 text-[var(--md-on-surface)] shadow-xl sm:flex xl:-right-6">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-500">
                      <Clock className="h-5 w-5" />
                    </span>
                    <span>
                      <span className="block text-xs font-extrabold">15 min</span>
                      <span className="block text-[11px] text-[var(--md-on-surface-variant)]">Average response</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================= STATS ================= */}
        <section className="py-6">
          <div className={WRAP}>
            <div className="grid grid-cols-2 rounded-[28px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-lowest)] py-6 shadow-sm md:grid-cols-4 md:divide-x md:divide-[var(--md-outline-variant)]">
              {STATS.map((s) => (
                <div key={s.label} className="px-6 py-3 text-center md:text-left">
                  <div className="flex items-center justify-center gap-1.5 text-[32px] font-extrabold tracking-tight md:justify-start">
                    {s.value}
                    {s.star && <Star className="h-5 w-5 fill-amber-400 text-amber-400" />}
                  </div>
                  <div className="mt-1 text-sm font-medium text-[var(--md-on-surface-variant)]">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================= CATEGORIES ================= */}
        <section className="py-20" id="services">
          <div className={WRAP}>
            <SectionHeading
              kicker="Browse the marketplace"
              title="Explore our services"
              text="Verified professionals across the most common home-maintenance needs."
              action={
                <a href="#" className={`${BTN_TEXT} px-4 py-2 text-sm`}>
                  View all <ChevronRight className="h-4 w-4" />
                </a>
              }
            />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {SERVICES.map(({ name, icon: Icon, count }) => (
                <button
                  key={name}
                  onClick={() => setService(name)}
                  className="group rounded-[24px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-lowest)] p-6 text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:border-[#eab6a6] hover:shadow-lg"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--md-secondary-container)] text-[var(--md-secondary)] transition group-hover:bg-[var(--md-primary)] group-hover:text-white">
                    <Icon className="h-6 w-6" />
                  </span>
                  <h4 className="mt-5 text-[15px] font-bold tracking-tight">{name}</h4>
                  <p className="mt-1 text-xs font-medium text-[var(--md-on-surface-variant)]">{count} providers</p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ================= HOW IT WORKS ================= */}
        <section className="border-y border-[var(--md-outline-variant)] bg-[var(--md-surface-lowest)] py-20" id="how">
          <div className={WRAP}>
            <SectionHeading
              kicker="How it works"
              title="Request, compare, book"
              text="A simple four-step process, controlled end-to-end by the platform."
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(({ icon: Icon, title, text }, i) => (
                <article
                  key={title}
                  className="relative overflow-hidden rounded-[28px] bg-[var(--md-surface-low)] p-7 transition duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="mb-8 flex items-start justify-between">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--md-inverse-surface)] text-white">
                      <Icon className="h-6 w-6" />
                    </span>
                    <span className="select-none text-5xl font-black text-[var(--md-outline-variant)]">0{i + 1}</span>
                  </div>
                  <h3 className="text-[19px] font-bold tracking-tight">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--md-on-surface-variant)]">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ================= PROVIDERS ================= */}
        <section className="py-20" id="providers">
          <div className={WRAP}>
            <SectionHeading
              kicker="Made for your home"
              title="Top-rated professionals near you"
              action={<button className={`${BTN_OUTLINED} px-5 py-2.5 text-sm`}>Browse all providers</button>}
            />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {PROVIDERS.map((p) => {
                const isSaved = saved.includes(p.name);
                return (
                  <article
                    key={p.name}
                    className="flex flex-col justify-between rounded-[28px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-lowest)] p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-[#eab6a6] hover:shadow-lg"
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <span className="grid h-14 w-14 place-items-center rounded-2xl text-lg font-extrabold text-white" style={{ background: p.tone }}>
                          {p.initials}
                        </span>
                        <button
                          onClick={() => toggleSave(p.name)}
                          aria-pressed={isSaved}
                          aria-label={`Save ${p.name}`}
                          className="rounded-full p-2 text-[var(--md-on-surface-variant)] transition hover:bg-[var(--md-primary-container)] hover:text-[var(--md-primary)]"
                        >
                          <Heart className={`h-5 w-5 ${isSaved ? 'fill-[var(--md-primary)] text-[var(--md-primary)]' : ''}`} />
                        </button>
                      </div>

                      <h3 className="mt-4 font-bold leading-tight tracking-tight">{p.name}</h3>
                      <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">{p.trade}</p>

                      <div className="mt-4 flex items-center gap-1.5 text-sm font-bold">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> {p.rating}
                        <span className="text-xs font-normal text-[var(--md-on-surface-variant)]">({p.reviews} reviews)</span>
                      </div>
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-[var(--md-on-surface-variant)]">
                        <MapPin className="h-3.5 w-3.5 shrink-0" /> {p.area}
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-[var(--md-outline-variant)] pt-4">
                        <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                        </span>
                        <span className="text-right">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--md-on-surface-variant)]">From</span>
                          <span className="text-sm font-extrabold">Rs. {p.price.toLocaleString()}</span>
                        </span>
                      </div>
                    </div>

                    <button className={`${BTN_TONAL} mt-5 w-full justify-between px-5 py-3 text-sm`}>
                      View profile <ArrowRight className="h-4 w-4" />
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================= TESTIMONIALS ================= */}
        <section className="border-y border-[var(--md-outline-variant)] bg-[var(--md-surface-lowest)] py-20">
          <div className={WRAP}>
            <SectionHeading
              kicker="Customer stories"
              title="Homes fixed, people happy"
              text="Real feedback from customers who booked through HomeFix."
            />
            <div className="grid gap-6 md:grid-cols-3">
              {TESTIMONIALS.map((t) => (
                <figure key={t.name} className="flex flex-col justify-between rounded-[28px] bg-[var(--md-surface-low)] p-8">
                  <div>
                    <Quote className="h-8 w-8 text-[var(--md-primary)]/70" aria-hidden="true" />
                    <div className="mt-4 flex gap-0.5" aria-label="5 out of 5 stars">
                      {[0, 1, 2, 3, 4].map((i) => <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />)}
                    </div>
                    <blockquote className="mt-4 text-[17px] leading-relaxed">“{t.quote}”</blockquote>
                  </div>
                  <figcaption className="mt-6 flex items-center gap-3 border-t border-[var(--md-outline-variant)] pt-5">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--md-secondary-container)] text-sm font-bold text-[var(--md-secondary)]">
                      {t.name[0]}
                    </span>
                    <span>
                      <span className="block text-sm font-bold">{t.name}</span>
                      <span className="block text-xs text-[var(--md-on-surface-variant)]">{t.service} · {t.place}</span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* ================= TRUST & SAFETY ================= */}
        <section className="py-20">
          <div className={WRAP}>
            <div className="grid items-center gap-10 rounded-[40px] bg-[var(--md-surface-container)] p-8 sm:p-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" /> Trust & Safety
                </span>
                <h2 className="mt-4 text-[28px] font-extrabold leading-tight tracking-tight sm:text-[36px]">
                  What does “Verified” mean on HomeFix?
                </h2>
                <p className="mt-4 leading-relaxed text-[var(--md-on-surface-variant)]">
                  A provider is shown as Verified only after an administrator reviews their submitted evidence
                  and records a decision. Private documents are never displayed publicly.
                </p>
              </div>

              <ul className="space-y-3 lg:col-span-7">
                {VERIFIED_POINTS.map((point) => (
                  <li key={point} className="flex items-center gap-4 rounded-[20px] bg-[var(--md-surface-lowest)] p-5 shadow-sm">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                      <CheckCircle2 className="h-5 w-5" />
                    </span>
                    <span className="text-sm font-semibold">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ================= PROVIDER CTA ================= */}
        <section className="pb-20">
          <div className={WRAP}>
            <div className="relative overflow-hidden rounded-[40px] bg-[var(--md-inverse-surface)] p-8 sm:p-12 lg:p-16">
              <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#fdaa81]/15" />
              <div className="relative flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
                <div>
                  <h2 className="text-[28px] font-extrabold tracking-tight text-white sm:text-[36px]">
                    Are you a skilled worker?
                  </h2>
                  <p className="mt-3 max-w-xl text-slate-300">
                    Create a professional profile, receive nearby job requests and build a trusted reputation.
                  </p>
                </div>
                <button className={`${BTN} shrink-0 bg-[var(--md-accent)] px-8 py-4 font-extrabold text-[var(--md-inverse-surface)] shadow-lg hover:brightness-95`}>
                  Apply as a provider <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ================= FOOTER ================= */}
      <footer className="bg-[#0e1020] pb-24 pt-16 text-sm text-slate-400 sm:pb-10">
        <div className={WRAP}>
          <div className="mb-12 grid gap-10 md:grid-cols-12">
            <div className="space-y-4 md:col-span-5">
              <Logo light />
              <p className="max-w-sm text-sm leading-relaxed">
                Trusted home service professionals across Sri Lanka — verified providers, transparent
                quotations, tracked jobs.
              </p>
            </div>

            {FOOTER_COLS.map((col) => (
              <nav key={col.title} aria-label={col.title} className="space-y-4 md:col-span-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-white">{col.title}</h4>
                <ul className="space-y-2.5 text-[13px]">
                  {col.links.map((l) => (
                    <li key={l}><a href="#" className="transition hover:text-white">{l}</a></li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>

          <div className="flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-slate-500 sm:flex-row">
            <p>© 2026 HomeFix Sri Lanka • GEP4100 Software Design in Group • Academic prototype</p>
            <div className="flex gap-5">
              {['Privacy', 'Terms', 'Support'].map((l) => (
                <a key={l} href="#" className="transition hover:text-slate-300">{l}</a>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile: persistent primary action (M3 extended FAB pattern) */}
      <a
        href="#main"
        className={`${BTN_FILLED} fixed bottom-5 left-1/2 z-40 -translate-x-1/2 px-7 py-4 text-sm shadow-xl sm:hidden`}
      >
        <Search className="h-4 w-4" /> Find a pro
      </a>
    </div>
  );
}
