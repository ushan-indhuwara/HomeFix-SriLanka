import { useEffect, useState } from 'react'
import { bookingApi } from '../services/api'

const bookingStatuses = ['confirmed', 'scheduled', 'inProgress', 'completed', 'issueRaised', 'cancelled']

function BookingsPage({ user, onNavigate }) {
  const [bookings, setBookings] = useState([])
  const [statusDrafts, setStatusDrafts] = useState({})
  const [cancelReasons, setCancelReasons] = useState({})
  const [pendingId, setPendingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadBookings = async () => {
    const response = await bookingApi.mine()
    setBookings(response.bookings || [])
  }

  useEffect(() => {
    let active = true
    bookingApi.mine()
      .then((response) => {
        if (active) setBookings(response.bookings || [])
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
    return () => { active = false }
  }, [])

  const updateStatus = async (bookingId) => {
    setError('')
    setNotice('')
    setPendingId(bookingId)
    try {
      await bookingApi.updateStatus(bookingId, {
        status: statusDrafts[bookingId],
        reason: 'Updated from the booking dashboard',
      })
      setNotice('Booking status updated.')
      await loadBookings()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPendingId('')
    }
  }

  const cancelBooking = async (bookingId) => {
    setError('')
    setNotice('')
    setPendingId(bookingId)
    try {
      await bookingApi.cancel(bookingId, cancelReasons[bookingId] || '')
      setNotice('Booking cancelled.')
      await loadBookings()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPendingId('')
    }
  }

  const confirmCompletion = async (bookingId) => {
    setError('')
    setNotice('')
    setPendingId(bookingId)
    try {
      await bookingApi.confirmCompletion(bookingId)
      setNotice('Service marked as completed.')
      await loadBookings()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPendingId('')
    }
  }

  const isProvider = user.role === 'serviceProvider'

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{isProvider ? 'Your work schedule' : 'Your confirmed services'}</p>
          <h1>Bookings</h1>
          <p className="muted">Track service progress, update booking status, and confirm completed work.</p>
        </div>
        <span className="count-chip">{bookings.length} bookings</span>
      </div>

      {error && <p className="inline-error" role="alert">{error}</p>}
      {notice && <p className="inline-success" role="status">{notice}</p>}

      <div className="stacked-cards">
        {bookings.map((booking) => {
          const currentStatus = statusDrafts[booking._id] || booking.status
          const otherParty = isProvider ? booking.customer : booking.provider
          const serviceRequest = booking.serviceRequest
          const quotation = booking.acceptedQuotation

          return (
            <article className="panel booking-card" key={booking._id}>
              <div className="request-card-heading">
                <div>
                  <span className={`status-pill status-${booking.status}`}>{booking.status}</span>
                  <h2>{serviceRequest?.serviceCategory?.name || 'Home service booking'}</h2>
                </div>
                <strong className="quote-price">
                  {booking.currency || 'LKR'} {Number(booking.agreedPrice).toLocaleString()}
                </strong>
              </div>
              <p>{serviceRequest?.description || 'Service request details unavailable.'}</p>
              <div className="booking-meta">
                <span><strong>{isProvider ? 'Customer' : 'Provider'}:</strong> {otherParty?.fullName || 'HomeFix member'}</span>
                {serviceRequest?.city && <span><strong>Location:</strong> {serviceRequest.city}</span>}
                {quotation?.workScope && <span><strong>Agreed work:</strong> {quotation.workScope}</span>}
                <span><strong>Created:</strong> {new Date(booking.createdAt).toLocaleDateString()}</span>
              </div>

              {booking.statusHistory?.length > 0 && (
                <details className="history-details">
                  <summary>Status history</summary>
                  <ol className="history-list">
                    {booking.statusHistory.map((entry, index) => (
                      <li key={`${entry.status}-${entry.timestamp}-${index}`}>
                        <strong>{entry.status}</strong>
                        <span>{entry.reason || 'Status updated'}</span>
                        <small>{new Date(entry.timestamp).toLocaleString()}</small>
                      </li>
                    ))}
                  </ol>
                </details>
              )}

              {!['completed', 'cancelled'].includes(booking.status) && (
                <div className="booking-actions">
                  <label className="field">
                    Update status
                    <select
                      value={currentStatus}
                      onChange={(event) => setStatusDrafts((current) => ({
                        ...current,
                        [booking._id]: event.target.value,
                      }))}
                    >
                      {bookingStatuses.map((status) => (
                        <option value={status} key={status}>{status}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="button button-secondary"
                    type="button"
                    disabled={pendingId === booking._id || currentStatus === booking.status}
                    onClick={() => updateStatus(booking._id)}
                  >
                    Save status
                  </button>
                  <label className="field cancel-reason">
                    Cancellation reason
                    <input
                      value={cancelReasons[booking._id] || ''}
                      onChange={(event) => setCancelReasons((current) => ({
                        ...current,
                        [booking._id]: event.target.value,
                      }))}
                      placeholder="Optional"
                    />
                  </label>
                  <button
                    className="button button-danger"
                    type="button"
                    disabled={pendingId === booking._id}
                    onClick={() => cancelBooking(booking._id)}
                  >
                    Cancel booking
                  </button>
                  <button
                    className="button button-primary"
                    type="button"
                    disabled={pendingId === booking._id}
                    onClick={() => confirmCompletion(booking._id)}
                  >
                    Confirm complete
                  </button>
                </div>
              )}

              {booking.status === 'completed' && !isProvider && (
                <button className="text-button" type="button" onClick={() => onNavigate('reviews')}>
                  Leave a review →
                </button>
              )}
            </article>
          )
        })}
        {!bookings.length && <p className="empty-state">Your bookings will appear here after you accept a quotation.</p>}
      </div>
    </section>
  )
}

export default BookingsPage
