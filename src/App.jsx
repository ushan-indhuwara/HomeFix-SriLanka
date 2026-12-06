import { useEffect, useState } from 'react'
import './App.css'
import { authApi, clearAuthToken } from './services/api'
import AdminPage from './pages/AdminPage'
import AuthPage from './pages/AuthPage'
import BookingsPage from './pages/BookingsPage'
import FeedbackPage from './pages/FeedbackPage'
import HomePage from './pages/HomePage'
import ProfilePage from './pages/ProfilePage'
import QuotationsPage from './pages/QuotationsPage'
import RequestsPage from './pages/RequestsPage'

const readPage = () => window.location.hash.slice(1) || 'home'

function App() {
  const [page, setPage] = useState(readPage)
  const [user, setUser] = useState(null)
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    const handleHashChange = () => setPage(readPage())
    window.addEventListener('hashchange', handleHashChange)

    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  useEffect(() => {
    let active = true

    const restoreSession = async () => {
      if (!localStorage.getItem('homefix_token')) return

      try {
        const response = await authApi.me()
        if (active) setUser(response.user)
      } catch (error) {
        if (active) setNotice({ type: 'error', text: error.message })
      }
    }

    restoreSession()

    return () => {
      active = false
    }
  }, [])

  const handleLogout = () => {
    clearAuthToken()
    setUser(null)
    window.location.hash = '#home'
    setNotice({ type: 'success', text: 'You have signed out.' })
  }

  const handleAuthenticated = (authenticatedUser) => {
    setUser(authenticatedUser)
    window.location.hash = '#home'
    setNotice({ type: 'success', text: 'Welcome to HomeFix Sri Lanka.' })
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="HomeFix Sri Lanka home">
          <span className="brand-mark">H</span>
          <span>
            <strong>HomeFix</strong>
            <small>Sri Lanka</small>
          </span>
        </a>

        <nav className="main-nav" aria-label="Main navigation">
          <a className={page === 'home' ? 'active' : ''} href="#home">Explore</a>
          {user ? (
            <>
              {user.role === 'administrator' ? (
                <a className={page === 'admin' ? 'active' : ''} href="#admin">Admin</a>
              ) : (
                <>
                  <a className={page === 'requests' ? 'active' : ''} href="#requests">Requests</a>
                  <a className={page === 'quotations' ? 'active' : ''} href="#quotations">Quotations</a>
                  <a className={page === 'bookings' ? 'active' : ''} href="#bookings">Bookings</a>
                  <a className={page === 'feedback' ? 'active' : ''} href="#feedback">Reviews & support</a>
                </>
              )}
              <a className={page === 'profile' ? 'active' : ''} href="#profile">Account</a>
              <span className="user-pill">{user.fullName}</span>
            </>
          ) : (
            <a className={page === 'auth' ? 'active' : ''} href="#auth">Sign in</a>
          )}
          {user && (
            <button type="button" className="button button-quiet" onClick={handleLogout}>
              Sign out
            </button>
          )}
        </nav>
      </header>

      {notice && (
        <div className={`notice notice-${notice.type}`} role="status">
          <span>{notice.text}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => setNotice(null)}>×</button>
        </div>
      )}

      <main>
        {page === 'auth' ? (
          <AuthPage onAuthenticated={handleAuthenticated} />
        ) : page === 'admin' ? (
          user?.role === 'administrator' ? (
            <AdminPage />
          ) : (
            <section className="access-panel panel">
              <h1>Administrator access is required.</h1>
              {!user && <a className="button button-primary" href="#auth">Sign in</a>}
            </section>
          )
        ) : page === 'feedback' ? (
          user ? (
            <FeedbackPage user={user} />
          ) : (
            <section className="access-panel panel">
              <h1>Sign in to share feedback or contact support.</h1>
              <a className="button button-primary" href="#auth">Sign in or create an account</a>
            </section>
          )
        ) : page === 'profile' ? (
          user ? (
            <ProfilePage user={user} />
          ) : (
            <section className="access-panel panel">
              <h1>Sign in to update your profile.</h1>
              <a className="button button-primary" href="#auth">Sign in or create an account</a>
            </section>
          )
        ) : page === 'bookings' ? (
          user ? (
            <BookingsPage
              user={user}
              onNavigate={(target) => { window.location.hash = `#${target}` }}
            />
          ) : (
            <section className="access-panel panel">
              <h1>Sign in to view your bookings.</h1>
              <a className="button button-primary" href="#auth">Sign in or create an account</a>
            </section>
          )
        ) : page === 'quotations' ? (
          user ? (
            <QuotationsPage
              user={user}
              onNavigate={(target) => { window.location.hash = `#${target}` }}
            />
          ) : (
            <section className="access-panel panel">
              <h1>Sign in to review quotations.</h1>
              <a className="button button-primary" href="#auth">Sign in or create an account</a>
            </section>
          )
        ) : page === 'requests' ? (
          user ? (
            <RequestsPage
              user={user}
              onNavigate={(target) => { window.location.hash = `#${target}` }}
            />
          ) : (
            <section className="access-panel panel">
              <h1>Sign in to manage service requests.</h1>
              <a className="button button-primary" href="#auth">Sign in or create an account</a>
            </section>
          )
        ) : (
          <HomePage
            user={user}
            onNavigate={(target) => { window.location.hash = `#${target}` }}
          />
        )}
      </main>

      <footer className="site-footer">
        <span>HomeFix Sri Lanka</span>
        <span>Local expertise for every home.</span>
      </footer>
    </div>
  )
}

export default App
