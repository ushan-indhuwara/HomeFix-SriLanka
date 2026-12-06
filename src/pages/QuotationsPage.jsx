import { useEffect, useState } from 'react'
import { bookingApi, quotationApi, requestApi } from '../services/api'

const dateTimeInputValue = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function QuotationsPage({ user, onNavigate }) {
  const isProvider = user.role === 'serviceProvider'
  const [quotations, setQuotations] = useState([])
  const [requests, setRequests] = useState([])
  const [requestQuotes, setRequestQuotes] = useState({})
  const [editingId, setEditingId] = useState('')
  const [form, setForm] = useState({ proposedPrice: '', workScope: '', availableDateTime: '', notes: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadData = async () => {
    if (isProvider) {
      const response = await quotationApi.mine()
      setQuotations(response.quotations || [])
      return
    }

    const response = await requestApi.mine()
    setRequests(response.requests || [])
  }

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        await loadData()
      } catch (requestError) {
        if (active) setError(requestError.message)
      }
    }
    load()
    return () => { active = false }
  }, [isProvider])

  const setField = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  const viewQuotes = async (requestId) => {
    setError('')
    try {
      const response = await quotationApi.forRequest(requestId)
      setRequestQuotes((current) => ({ ...current, [requestId]: response.quotations || [] }))
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const acceptQuotation = async (quotationId) => {
    setError('')
    setNotice('')
    try {
      await bookingApi.acceptQuotation(quotationId)
      setNotice('Quotation accepted. Your booking is confirmed.')
      onNavigate('bookings')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const startEditing = (quotation) => {
    setEditingId(quotation._id)
    setForm({
      proposedPrice: String(quotation.proposedPrice),
      workScope: quotation.workScope || '',
      availableDateTime: dateTimeInputValue(quotation.availableDateTime),
      notes: quotation.notes || '',
    })
  }

  const saveQuotation = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setLoading(true)
    try {
      const payload = {
        proposedPrice: Number(form.proposedPrice),
        workScope: form.workScope,
        notes: form.notes,
      }
      if (form.availableDateTime) {
        payload.availableDateTime = new Date(form.availableDateTime).toISOString()
      }
      await quotationApi.update(editingId, payload)
      setEditingId('')
      setNotice('Quotation updated.')
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const withdrawQuotation = async (quotationId) => {
    setError('')
    setNotice('')
    try {
      await quotationApi.withdraw(quotationId)
      setNotice('Quotation withdrawn.')
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{isProvider ? 'Your proposals' : 'Compare your options'}</p>
          <h1>{isProvider ? 'My quotations' : 'Quotations'}</h1>
          <p className="muted">
            {isProvider
              ? 'Keep track of quotations sent to customers.'
              : 'Review offers for your service requests and choose the right provider.'}
          </p>
        </div>
        {isProvider && (
          <a className="button button-primary" href="#requests">Find open requests</a>
        )}
      </div>

      {error && <p className="inline-error" role="alert">{error}</p>}
      {notice && <p className="inline-success" role="status">{notice}</p>}

      {editingId && (
        <form className="panel form-panel" onSubmit={saveQuotation}>
          <div className="panel-title-row">
            <div>
              <p className="eyebrow">Update your offer</p>
              <h2>Edit quotation</h2>
            </div>
            <button type="button" className="button button-quiet" onClick={() => setEditingId('')}>
              Close
            </button>
          </div>
          <div className="form-grid form-grid-two">
            <label className="field">
              Proposed price (LKR)
              <input
                type="number"
                name="proposedPrice"
                min="0"
                step="0.01"
                value={form.proposedPrice}
                onChange={setField}
                required
              />
            </label>
            <label className="field">
              Available date and time
              <input
                type="datetime-local"
                name="availableDateTime"
                value={form.availableDateTime}
                onChange={setField}
              />
            </label>
          </div>
          <label className="field">
            Work scope
            <textarea name="workScope" value={form.workScope} onChange={setField} required />
          </label>
          <label className="field">
            Notes
            <textarea name="notes" value={form.notes} onChange={setField} />
          </label>
          <button className="button button-primary" type="submit" disabled={loading}>
            {loading ? 'Saving…' : 'Save quotation'}
          </button>
        </form>
      )}

      {isProvider ? (
        <div className="stacked-cards">
          {quotations.map((quotation) => (
            <article className="panel quote-card" key={quotation._id}>
              <div className="request-card-heading">
                <div>
                  <span className={`status-pill status-${quotation.status}`}>{quotation.status}</span>
                  <h2>{quotation.serviceRequest?.serviceCategory?.name || 'Service quotation'}</h2>
                </div>
                <strong className="quote-price">
                  {quotation.currency || 'LKR'} {Number(quotation.proposedPrice).toLocaleString()}
                </strong>
              </div>
              <p>{quotation.serviceRequest?.description || 'The related request is no longer available.'}</p>
              <div className="quote-details">
                <span>{quotation.workScope}</span>
                {quotation.availableDateTime && (
                  <span>Available: {new Date(quotation.availableDateTime).toLocaleString()}</span>
                )}
                {quotation.notes && <span>Notes: {quotation.notes}</span>}
              </div>
              {['submitted', 'revised'].includes(quotation.status) && (
                <div className="inline-actions">
                  <button className="button button-secondary button-small" type="button" onClick={() => startEditing(quotation)}>
                    Revise
                  </button>
                  <button className="button button-danger button-small" type="button" onClick={() => withdrawQuotation(quotation._id)}>
                    Withdraw
                  </button>
                </div>
              )}
            </article>
          ))}
          {!quotations.length && <p className="empty-state">You have not sent any quotations yet.</p>}
        </div>
      ) : (
        <div className="stacked-cards">
          {requests.map((request) => (
            <article className="panel quote-card" key={request._id}>
              <div className="request-card-heading">
                <div>
                  <span className={`status-pill status-${request.status}`}>{request.status}</span>
                  <h2>{request.serviceCategory?.name || 'Service request'}</h2>
                </div>
                <button className="button button-secondary button-small" type="button" onClick={() => viewQuotes(request._id)}>
                  View offers
                </button>
              </div>
              <p>{request.description}</p>
              {requestQuotes[request._id] && (
                <div className="quotation-list">
                  {requestQuotes[request._id].map((quotation) => (
                    <div className="quotation-row" key={quotation._id}>
                      <div>
                        <strong>{quotation.provider?.fullName || 'Service provider'}</strong>
                        <p>{quotation.workScope}</p>
                        <small>
                          {quotation.currency || 'LKR'} {Number(quotation.proposedPrice).toLocaleString()}
                        </small>
                      </div>
                      <div className="quotation-row-actions">
                        <span className={`status-pill status-${quotation.status}`}>{quotation.status}</span>
                        {['submitted', 'revised'].includes(quotation.status) && (
                          <button
                            className="button button-primary button-small"
                            type="button"
                            onClick={() => acceptQuotation(quotation._id)}
                          >
                            Accept offer
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {!requestQuotes[request._id].length && <p className="empty-state">No offers received yet.</p>}
                </div>
              )}
            </article>
          ))}
          {!requests.length && <p className="empty-state">Create a service request to receive quotations.</p>}
        </div>
      )}
    </section>
  )
}

export default QuotationsPage
