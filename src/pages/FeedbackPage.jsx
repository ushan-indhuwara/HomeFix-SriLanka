import { useEffect, useState } from 'react'
import { bookingApi, complaintApi, reviewApi } from '../services/api'

const emptyComplaint = { reason: '', description: '', evidenceUrls: '', relatedBooking: '' }

function FeedbackPage({ user }) {
  const [bookings, setBookings] = useState([])
  const [reviews, setReviews] = useState([])
  const [complaints, setComplaints] = useState([])
  const [reviewForm, setReviewForm] = useState({ bookingId: '', rating: '5', comment: '' })
  const [complaintForm, setComplaintForm] = useState(emptyComplaint)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState('')
  const isProvider = user.role === 'serviceProvider'

  const loadData = async () => {
    const [bookingResponse, reviewResponse, complaintResponse] = await Promise.all([
      bookingApi.mine(),
      isProvider ? reviewApi.forProvider(user._id) : reviewApi.mine(),
      complaintApi.mine(),
    ])
    setBookings(bookingResponse.bookings || [])
    setReviews(isProvider ? reviewResponse.reviews || [] : reviewResponse.reviews || [])
    setComplaints(complaintResponse.complaints || [])
  }

  useEffect(() => {
    let active = true
    loadData().catch((requestError) => {
      if (active) setError(requestError.message)
    })
    return () => { active = false }
  }, [user._id, isProvider])

  const updateReview = (event) => {
    const { name, value } = event.target
    setReviewForm((current) => ({ ...current, [name]: value }))
  }

  const updateComplaint = (event) => {
    const { name, value } = event.target
    setComplaintForm((current) => ({ ...current, [name]: value }))
  }

  const submitReview = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setPending('review')
    try {
      await reviewApi.create({
        bookingId: reviewForm.bookingId,
        rating: Number(reviewForm.rating),
        comment: reviewForm.comment,
      })
      setReviewForm({ bookingId: '', rating: '5', comment: '' })
      setNotice('Thank you. Your review was submitted.')
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending('')
    }
  }

  const submitComplaint = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setPending('complaint')
    const payload = {
      reason: complaintForm.reason,
      description: complaintForm.description,
      evidenceUrls: complaintForm.evidenceUrls
        .split(/\r?\n|,/)
        .map((url) => url.trim())
        .filter(Boolean),
      ...(complaintForm.relatedBooking ? { relatedBooking: complaintForm.relatedBooking } : {}),
    }

    try {
      await complaintApi.create(payload)
      setComplaintForm(emptyComplaint)
      setNotice('Your report was submitted to the HomeFix team.')
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending('')
    }
  }

  const reviewedBookings = new Set(reviews.map((review) => String(review.booking)))
  const reviewableBookings = bookings.filter((booking) =>
    booking.status === 'completed' && !reviewedBookings.has(String(booking._id)))

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Community trust</p>
          <h1>Reviews and support</h1>
          <p className="muted">Share feedback about completed work or contact the HomeFix support team.</p>
        </div>
      </div>

      {error && <p className="inline-error" role="alert">{error}</p>}
      {notice && <p className="inline-success" role="status">{notice}</p>}

      <div className="feedback-layout">
        {!isProvider && (
          <form className="panel form-panel" onSubmit={submitReview}>
            <div>
              <p className="eyebrow">Share your experience</p>
              <h2>Write a review</h2>
            </div>
            <label className="field">
              Completed booking
              <select name="bookingId" value={reviewForm.bookingId} onChange={updateReview} required>
                <option value="">Choose a booking</option>
                {reviewableBookings.map((booking) => (
                  <option value={booking._id} key={booking._id}>
                    {booking.serviceRequest?.serviceCategory?.name || 'Home service'} · {new Date(booking.createdAt).toLocaleDateString()}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Rating
              <select name="rating" value={reviewForm.rating} onChange={updateReview}>
                {[5, 4, 3, 2, 1].map((rating) => (
                  <option value={rating} key={rating}>{rating} {rating === 1 ? 'star' : 'stars'}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Comment
              <textarea
                name="comment"
                value={reviewForm.comment}
                onChange={updateReview}
                placeholder="What went well? What could be better?"
              />
            </label>
            <button
              className="button button-primary"
              type="submit"
              disabled={pending === 'review' || !reviewableBookings.length}
            >
              {pending === 'review' ? 'Submitting…' : 'Submit review'}
            </button>
            {!reviewableBookings.length && (
              <small className="field-help">Completed, not-yet-reviewed bookings will be available here.</small>
            )}
          </form>
        )}

        <form className="panel form-panel" onSubmit={submitComplaint}>
          <div>
            <p className="eyebrow">We are here to help</p>
            <h2>Contact support</h2>
          </div>
          <label className="field">
            Reason
            <input
              name="reason"
              value={complaintForm.reason}
              onChange={updateComplaint}
              placeholder="Briefly describe the issue"
              required
            />
          </label>
          <label className="field">
            Related booking (optional)
            <select name="relatedBooking" value={complaintForm.relatedBooking} onChange={updateComplaint}>
              <option value="">No specific booking</option>
              {bookings.map((booking) => (
                <option value={booking._id} key={booking._id}>
                  {booking.serviceRequest?.serviceCategory?.name || 'Home service'} · {new Date(booking.createdAt).toLocaleDateString()}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Details
            <textarea
              name="description"
              value={complaintForm.description}
              onChange={updateComplaint}
              placeholder="Tell us what happened and how we can help."
              required
            />
          </label>
          <label className="field">
            Evidence links (one per line)
            <textarea
              name="evidenceUrls"
              value={complaintForm.evidenceUrls}
              onChange={updateComplaint}
              placeholder="https://..."
            />
          </label>
          <button className="button button-primary" type="submit" disabled={pending === 'complaint'}>
            {pending === 'complaint' ? 'Sending…' : 'Send to support'}
          </button>
        </form>
      </div>

      <div className="feedback-lists">
        <section>
          <div className="section-heading">
            <div>
              <p className="eyebrow">{isProvider ? 'Customer feedback' : 'Your feedback'}</p>
              <h2>{isProvider ? 'Provider reviews' : 'Reviews you have written'}</h2>
            </div>
            <span className="count-chip">{reviews.length} reviews</span>
          </div>
          <div className="stacked-cards">
            {reviews.map((review) => (
              <article className="panel feedback-card" key={review._id}>
                <div className="request-card-heading">
                  <strong className="rating">{review.rating} ★</strong>
                  <small className="muted">{new Date(review.createdAt).toLocaleDateString()}</small>
                </div>
                <p>{review.comment || 'No written comment.'}</p>
                <small className="muted">
                  {isProvider
                    ? `From ${review.customer?.fullName || 'a HomeFix customer'}`
                    : `For ${review.provider?.fullName || 'your service provider'}`}
                </small>
                {review.moderationStatus && review.moderationStatus !== 'approved' && (
                  <span className={`status-pill status-${review.moderationStatus}`}>{review.moderationStatus}</span>
                )}
              </article>
            ))}
            {!reviews.length && <p className="empty-state">No reviews to show yet.</p>}
          </div>
        </section>

        <section>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Support requests</p>
              <h2>Your reports</h2>
            </div>
            <span className="count-chip">{complaints.length} reports</span>
          </div>
          <div className="stacked-cards">
            {complaints.map((complaint) => (
              <article className="panel feedback-card" key={complaint._id}>
                <div className="request-card-heading">
                  <div>
                    <span className={`status-pill status-${complaint.status}`}>{complaint.status}</span>
                    <h3>{complaint.reason}</h3>
                  </div>
                  <small className="muted">{new Date(complaint.createdAt).toLocaleDateString()}</small>
                </div>
                <p>{complaint.description}</p>
                {complaint.resolutionOutcome && <p><strong>Resolution:</strong> {complaint.resolutionOutcome}</p>}
              </article>
            ))}
            {!complaints.length && <p className="empty-state">You have not contacted support yet.</p>}
          </div>
        </section>
      </div>
    </section>
  )
}

export default FeedbackPage
