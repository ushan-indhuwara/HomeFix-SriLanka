import { useState } from 'react'
import './PublicSiteFrame.css'

const destinations = [
  ['Home', '/'],
  ['Services', '/search'],
  ['How it works', '/#how'],
  ['Providers', '/search'],
  ['Contact', '/#contact'],
]

function LocalLink({ href, onNavigate, children, className = '' }) {
  return <a className={className} href={href} onClick={event => { event.preventDefault(); onNavigate(href) }}>{children}</a>
}

export default function PublicSiteFrame({ children, onNavigate, session, active = '' }) {
  const [open, setOpen] = useState(false)
  const role = session?.user?.role
  const dashboard = role === 'PROVIDER' ? '/provider/dashboard' : role === 'ADMIN' ? '/admin/dashboard' : '/customer/dashboard'
  return <div className="hf-public-site">
    <a href="#main" className="hf-skip-link">Skip to content</a>
    <header className="hf-public-header">
      <div className="hf-public-header-inner">
        <LocalLink href="/" onNavigate={onNavigate} className="hf-public-brand"><span><img src="/figma-77e75.svg" alt="" /></span><b>HomeFix</b></LocalLink>
        <nav className="hf-public-nav" aria-label="Main navigation">{destinations.map(([label,path])=><LocalLink key={label} href={path} onNavigate={onNavigate} className={active===label?'active':''}>{label}</LocalLink>)}</nav>
        <div className="hf-public-actions"><div className="hf-public-language" aria-label="Language"><button className="selected" type="button">EN</button><button type="button" disabled title="Sinhala is coming soon">SI</button></div>{role?<LocalLink href={dashboard} onNavigate={onNavigate} className="hf-public-account">My workspace</LocalLink>:<><LocalLink href="/login" onNavigate={onNavigate} className="hf-public-login">Log in</LocalLink><LocalLink href="/register" onNavigate={onNavigate} className="hf-public-signup">Sign up</LocalLink></>}</div>
        <button className="hf-public-menu" type="button" aria-label="Toggle navigation" aria-expanded={open} onClick={()=>setOpen(value=>!value)}>{open?'×':'☰'}</button>
      </div>
      {open&&<nav className="hf-public-mobile-nav" aria-label="Mobile navigation">{destinations.map(([label,path])=><LocalLink key={label} href={path} onNavigate={path2=>{setOpen(false);onNavigate(path2)}}>{label}</LocalLink>)}{role?<LocalLink href={dashboard} onNavigate={onNavigate}>My workspace</LocalLink>:<><LocalLink href="/login" onNavigate={onNavigate}>Log in</LocalLink><LocalLink href="/register" onNavigate={onNavigate}>Sign up</LocalLink></>}</nav>}
    </header>
    <main id="main">{children}</main>
    <footer className="hf-public-footer" id="contact"><div className="hf-public-footer-inner"><div><LocalLink href="/" onNavigate={onNavigate} className="hf-public-brand"><span><img src="/figma-77e75.svg" alt="" /></span><b>HomeFix</b></LocalLink><p>Trusted home service professionals across Sri Lanka — verified providers, transparent quotations, tracked jobs.</p></div><nav aria-label="Services"><b>Services</b><LocalLink href="/search" onNavigate={onNavigate}>Electrical</LocalLink><LocalLink href="/search" onNavigate={onNavigate}>Plumbing</LocalLink><LocalLink href="/search" onNavigate={onNavigate}>AC repair</LocalLink><LocalLink href="/search" onNavigate={onNavigate}>Cleaning</LocalLink></nav><nav aria-label="Company"><b>Company</b><LocalLink href="/#how" onNavigate={onNavigate}>How it works</LocalLink><LocalLink href="/login" onNavigate={onNavigate}>Verification policy</LocalLink><LocalLink href="/#contact" onNavigate={onNavigate}>Contact</LocalLink><LocalLink href="/login" onNavigate={onNavigate}>Privacy notice</LocalLink></nav><nav aria-label="For providers"><b>For providers</b><LocalLink href="/register/provider" onNavigate={onNavigate}>Join HomeFix</LocalLink><LocalLink href="/register/provider" onNavigate={onNavigate}>Provider guide</LocalLink><LocalLink href="/register/provider" onNavigate={onNavigate}>Terms of service</LocalLink></nav></div><div className="hf-public-copyright">© {new Date().getFullYear()} HomeFix Sri Lanka · Academic prototype</div></footer>
  </div>
}
