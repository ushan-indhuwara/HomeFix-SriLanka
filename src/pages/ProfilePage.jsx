import { useEffect, useState } from 'react'
import { categoryApi, userApi } from '../services/api'

const listToText = (values = []) => values.join('\n')
const textToList = (value) => value.split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean)

const providerFormFrom = (profile = {}) => ({
  description: profile.description || '',
  serviceAreas: listToText(profile.serviceAreas),
  availability: profile.availability || 'Flexible',
  experience: profile.experience ?? 0,
  minPrice: profile.indicativePrices?.min ?? 0,
  maxPrice: profile.indicativePrices?.max ?? 0,
  currency: profile.indicativePrices?.currency || 'LKR',
  portfolioImageUrls: listToText(profile.portfolioImageUrls),
  serviceCategories: (profile.serviceCategories || []).map((category) =>
    typeof category === 'object' ? category._id : category),
})

function ProfilePage({ user }) {
  const [personal, setPersonal] = useState({
    fullName: user.fullName || '',
    phone: user.phone || '',
    savedLocations: '',
  })
  const [provider, setProvider] = useState(providerFormFrom(user.providerProfile))
  const [categories, setCategories] = useState([])
  const [verificationStatus, setVerificationStatus] = useState(user.providerProfile?.verificationStatus || '')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState('')
  const isProvider = user.role === 'serviceProvider'

  useEffect(() => {
    let active = true
    Promise.all([userApi.me(), categoryApi.list()])
      .then(([userResponse, categoryResponse]) => {
        if (!active) return
        const currentUser = userResponse.user
        setPersonal({
          fullName: currentUser.fullName || '',
          phone: currentUser.phone || '',
          savedLocations: listToText(currentUser.savedLocations || []),
        })
        setProvider(providerFormFrom(currentUser.providerProfile))
        setVerificationStatus(currentUser.providerProfile?.verificationStatus || '')
        setCategories(categoryResponse.categories || [])
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
    return () => { active = false }
  }, [user._id])

  const updatePersonal = (event) => {
    const { name, value } = event.target
    setPersonal((current) => ({ ...current, [name]: value }))
  }

  const updateProvider = (event) => {
    const { name, value } = event.target
    setProvider((current) => ({ ...current, [name]: value }))
  }

  const updateCategories = (event) => {
    const selected = Array.from(event.target.selectedOptions, (option) => option.value)
    setProvider((current) => ({ ...current, serviceCategories: selected }))
  }

  const savePersonal = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setPending('personal')
    try {
      await userApi.updateMe({
        fullName: personal.fullName,
        phone: personal.phone,
        savedLocations: textToList(personal.savedLocations),
      })
      setNotice('Your account details were saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending('')
    }
  }

  const providerPayload = () => ({
    description: provider.description,
    serviceAreas: textToList(provider.serviceAreas),
    availability: provider.availability,
    experience: Number(provider.experience),
    indicativePrices: {
      min: Number(provider.minPrice),
      max: Number(provider.maxPrice),
      currency: provider.currency,
    },
    portfolioImageUrls: textToList(provider.portfolioImageUrls),
    serviceCategories: provider.serviceCategories,
  })

  const saveProviderProfile = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setPending('provider')
    try {
      const response = await userApi.updateProviderProfile(providerPayload())
      setVerificationStatus(response.user.providerProfile?.verificationStatus || 'pending')
      setNotice('Your provider profile was saved. Profile changes require review.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending('')
    }
  }

  const submitVerification = async () => {
    setError('')
    setNotice('')
    setPending('verification')
    try {
      const response = await userApi.submitProviderVerification(providerPayload())
      setVerificationStatus(response.user.providerProfile?.verificationStatus || 'pending')
      setNotice(response.message || 'Your verification application was submitted.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending('')
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Your HomeFix account</p>
          <h1>Profile and preferences</h1>
          <p className="muted">Keep your contact details and service information up to date.</p>
        </div>
        <span className="status-pill">{user.role}</span>
      </div>

      {error && <p className="inline-error" role="alert">{error}</p>}
      {notice && <p className="inline-success" role="status">{notice}</p>}

      <div className="profile-layout">
        <form className="panel form-panel" onSubmit={savePersonal}>
          <div>
            <p className="eyebrow">Account details</p>
            <h2>Personal information</h2>
          </div>
          <label className="field">
            Full name
            <input name="fullName" value={personal.fullName} onChange={updatePersonal} required />
          </label>
          <label className="field">
            Phone number
            <input name="phone" type="tel" value={personal.phone} onChange={updatePersonal} required />
          </label>
          <label className="field">
            Saved locations
            <textarea
              name="savedLocations"
              value={personal.savedLocations}
              onChange={updatePersonal}
              placeholder="Add one address per line"
            />
          </label>
          <label className="field">
            Email address
            <input value={user.email} disabled />
          </label>
          <button className="button button-primary" type="submit" disabled={pending === 'personal'}>
            {pending === 'personal' ? 'Saving…' : 'Save account details'}
          </button>
        </form>

        {isProvider && (
          <form className="panel form-panel" onSubmit={saveProviderProfile}>
            <div className="panel-title-row">
              <div>
                <p className="eyebrow">Provider information</p>
                <h2>Professional profile</h2>
              </div>
              {verificationStatus && <span className={`status-pill status-${verificationStatus}`}>{verificationStatus.replace('_', ' ')}</span>}
            </div>
            <label className="field">
              About your work
              <textarea name="description" value={provider.description} onChange={updateProvider} />
            </label>
            <label className="field">
              Service categories
              <select multiple value={provider.serviceCategories} onChange={updateCategories} size="5">
                {categories.map((category) => (
                  <option value={category._id} key={category._id}>{category.name}</option>
                ))}
              </select>
              <small className="field-help">Hold Ctrl (Windows) or Command (Mac) to choose more than one.</small>
            </label>
            <label className="field">
              Service areas (one per line)
              <textarea name="serviceAreas" value={provider.serviceAreas} onChange={updateProvider} />
            </label>
            <div className="form-grid form-grid-two">
              <label className="field">
                Availability
                <input name="availability" value={provider.availability} onChange={updateProvider} />
              </label>
              <label className="field">
                Years of experience
                <input
                  type="number"
                  name="experience"
                  min="0"
                  value={provider.experience}
                  onChange={updateProvider}
                />
              </label>
              <label className="field">
                Minimum price
                <input type="number" name="minPrice" min="0" value={provider.minPrice} onChange={updateProvider} />
              </label>
              <label className="field">
                Maximum price
                <input type="number" name="maxPrice" min="0" value={provider.maxPrice} onChange={updateProvider} />
              </label>
              <label className="field">
                Currency
                <input name="currency" value={provider.currency} onChange={updateProvider} />
              </label>
            </div>
            <label className="field">
              Portfolio image URLs (one per line)
              <textarea
                name="portfolioImageUrls"
                value={provider.portfolioImageUrls}
                onChange={updateProvider}
                placeholder="https://example.com/your-work.jpg"
              />
            </label>
            <div className="inline-actions">
              <button className="button button-primary" type="submit" disabled={pending === 'provider'}>
                {pending === 'provider' ? 'Saving…' : 'Save provider profile'}
              </button>
              <button
                className="button button-secondary"
                type="button"
                onClick={submitVerification}
                disabled={pending === 'verification'}
              >
                {pending === 'verification' ? 'Submitting…' : 'Submit for verification'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}

export default ProfilePage
