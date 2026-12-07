import { useEffect, useRef, useState } from 'react'
import './App.css'
import { api, jsonBody, readSession, saveSession } from './api'
import RequestPhoto from './RequestPhoto'
import PublicAuthPage from './PublicAuthPage'
import SearchResults from './SearchResults'
import ProviderProfile from './ProviderProfile'
import WorkspaceScreens from './WorkspaceScreens'
import PublicSiteFrame from './PublicSiteFrame'

const sriLankanDistricts = ['Ampara', 'Anuradhapura', 'Badulla', 'Batticaloa', 'Colombo', 'Galle', 'Gampaha', 'Hambantota', 'Jaffna', 'Kalutara', 'Kandy', 'Kegalle', 'Kilinochchi', 'Kurunegala', 'Mannar', 'Matale', 'Matara', 'Monaragala', 'Mullaitivu', 'Nuwara Eliya', 'Polonnaruwa', 'Puttalam', 'Ratnapura', 'Trincomalee', 'Vavuniya']
const publicAuthRoutes = ['/login', '/register', '/register/provider', '/forgot-password', '/reset-password']

function dashboardPathForRole(role) {
  if (role === 'PROVIDER') return '/provider/dashboard'
  if (role === 'ADMIN') return '/admin/dashboard'
  return '/customer/dashboard'
}

function statusClass(status = '') {
  return status.toLowerCase().replaceAll('_', '-')
}

function formatDate(value) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? '-' : date.toLocaleString()
}

function formatMoney(value) {
  return `LKR ${Number(value || 0).toLocaleString()}`
}

function areaMatchesDistrict(area, district) {
  const normalizedArea = String(area).trim().toLowerCase()
  return normalizedArea === district.name.toLowerCase() || district.cities.some((city) => {
    const normalizedCity = city.toLowerCase()
    return normalizedArea === normalizedCity || normalizedArea.startsWith(`${normalizedCity} `)
  })
}

function toPublicProvider(provider, index = 0) {
  const tones = ['blue', 'purple', 'teal', 'pink']
  const name = provider.businessName || provider.name || 'Home service professional'
  return {
    ...provider,
    id: String(provider.id),
    name,
    role: provider.category?.name || provider.categoryName || provider.serviceName || 'Verified home service professional',
    price: provider.indicativePriceFromLkr != null
      ? `Rs. ${Number(provider.indicativePriceFromLkr).toLocaleString()}${provider.indicativePriceToLkr != null ? ` – ${Number(provider.indicativePriceToLkr).toLocaleString()}` : '+'}`
      : 'Quote on request',
    priceValue: provider.indicativePriceFromLkr == null ? null : Number(provider.indicativePriceFromLkr),
    rating: Number(provider.ratingAverage || 0),
    reviews: Number(provider.reviewCount || 0),
    serviceNames: Array.isArray(provider.serviceNames) ? provider.serviceNames : [],
    area: Array.isArray(provider.serviceAreas) && provider.serviceAreas.length ? provider.serviceAreas.join(', ') : 'Sri Lanka',
    description: provider.description || '',
    yearsExperience: provider.yearsExperience,
    categoryIds: provider.categoryIds || (provider.categoryId ? [provider.categoryId] : []),
    initials: name.slice(0, 2).toUpperCase(),
    tone: tones[index % tones.length],
  }
}

function App() {
  const [session, setSession] = useState(() => readSession())
  const [publicPath, setPublicPath] = useState(() => window.location.pathname || '/')
  const [publicSearch, setPublicSearch] = useState(() => window.location.search)
  const [selectedPublicProvider, setSelectedPublicProvider] = useState(null)
  const [dbStatus, setDbStatus] = useState('checking')
  const [services, setServices] = useState([])
  const [districts, setDistricts] = useState([])
  const [locationOptionsError, setLocationOptionsError] = useState('')
  const [activeView, setActiveView] = useState('overview')
  const [authMode, setAuthMode] = useState(null)
  const [authForm, setAuthForm] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    displayName: '',
    phoneNumber: '',
    role: 'CUSTOMER',
    termsAccepted: false,
    rememberMe: true,
  })
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [resetToken, setResetToken] = useState('')
  const [message, setMessage] = useState('')
  const homepageFrameRef = useRef(null)
  const [homepageFrameHeight, setHomepageFrameHeight] = useState(1200)

  function navigatePublic(path) {
    const next = new URL(path, window.location.origin)
    window.history.pushState({}, '', `${next.pathname}${next.search}${next.hash}`)
    setPublicPath(next.pathname)
    setPublicSearch(next.search)
    setAuthMode(null)
    window.scrollTo(0, 0)
  }

  useEffect(() => {
    const syncRoute = () => {
      setPublicPath(window.location.pathname || '/')
      setPublicSearch(window.location.search)
    }
    window.addEventListener('popstate', syncRoute)
    return () => window.removeEventListener('popstate', syncRoute)
  }, [])

  useEffect(() => {
    const role = session?.user?.role
    const routeRole = publicPath.startsWith('/customer/') ? 'CUSTOMER'
      : publicPath.startsWith('/provider/') ? 'PROVIDER'
        : publicPath.startsWith('/admin/') ? 'ADMIN' : null
    if (!role) {
      if (routeRole) {
        window.history.replaceState({}, '', '/login')
        setPublicPath('/login')
        setPublicSearch('')
      }
      return
    }
    const needsDashboard = publicAuthRoutes.includes(publicPath) || (routeRole && routeRole !== role)
    if (!needsDashboard) return
    const destination = dashboardPathForRole(role)
    window.history.replaceState({}, '', destination)
    setPublicPath(destination)
    setPublicSearch('')
  }, [session?.user?.role, publicPath])

  useEffect(() => {
    if (!publicPath.startsWith('/providers/')) return
    const providerId = decodeURIComponent(publicPath.slice('/providers/'.length))
    if (!providerId || selectedPublicProvider?.id === providerId) return
    let active = true
    api(`/providers/${encodeURIComponent(providerId)}`).then((provider) => {
      if (active && provider) setSelectedPublicProvider(toPublicProvider(provider))
    }).catch(() => {
      if (active) navigatePublic('/search')
    })
    return () => { active = false }
  }, [publicPath])

  const [requests, setRequests] = useState([])
  const [quotations, setQuotations] = useState([])
  const [providerRequests, setProviderRequests] = useState([])
  const [providerQuotations, setProviderQuotations] = useState([])
  const [bookings, setBookings] = useState([])
  const [payments, setPayments] = useState([])
  const [favourites, setFavourites] = useState([])
  const [userComplaints, setUserComplaints] = useState([])
  const [notifications, setNotifications] = useState([])
  const [providerReviews, setProviderReviews] = useState([])
  const [bookingMessages, setBookingMessages] = useState([])
  const [activeBookingId, setActiveBookingId] = useState('')
  const [bookingFilter, setBookingFilter] = useState('ALL')
  const [messageDraft, setMessageDraft] = useState('')
  const [requestFilter, setRequestFilter] = useState('ALL')
  const [requestPhotoUrls, setRequestPhotoUrls] = useState([])
  const [uploadingPhotos, setUploadingPhotos] = useState(false)
  const [uploadingProviderFiles, setUploadingProviderFiles] = useState(false)
  const [complaintForm, setComplaintForm] = useState({ targetType: 'BOOKING', targetId: '', reason: '' })
  const [profileForm, setProfileForm] = useState({
    displayName: session?.user?.displayName || '',
    phoneNumber: session?.user?.phoneNumber || '',
  })
  const [savedLocationDraft, setSavedLocationDraft] = useState({ label: '', area: '', address: '' })
  const [adminActionReasons, setAdminActionReasons] = useState({})
  const [adminSearch, setAdminSearch] = useState('')
  const [adminStatusFilter, setAdminStatusFilter] = useState('ALL')
  const [adminCategoryForm, setAdminCategoryForm] = useState({ slug: '', name: '', description: '' })
  const [adminComplaintNotes, setAdminComplaintNotes] = useState({})
  const [adminComplaintOutcomes, setAdminComplaintOutcomes] = useState({})
  const [reviewModerationReasons, setReviewModerationReasons] = useState({})
  const [receipt, setReceipt] = useState(null)
  const [receiptError, setReceiptError] = useState('')
  const [publicView, setPublicView] = useState('home')
  const [publicQuery, setPublicQuery] = useState({ categoryId: '', area: '', sort: 'rating' })
  const [publicResults, setPublicResults] = useState([])
  const [selectedProvider, setSelectedProvider] = useState(null)
  const [publicError, setPublicError] = useState('')
  const [publicLoading, setPublicLoading] = useState(false)
  const [adminData, setAdminData] = useState({
    dashboard: null,
    users: [],
    providers: [],
    requests: [],
    bookings: [],
    complaints: [],
    reviews: [],
    audit: [],
  })
  const [providerProfile, setProviderProfile] = useState(null)
  const [providerProfileForm, setProviderProfileForm] = useState({
    businessName: '',
    description: '',
    categoryIds: [],
    serviceAreas: [],
    location: { district: '', city: '' },
    yearsExperience: '0',
    indicativePriceFromLkr: '',
    indicativePriceToLkr: '',
    portfolioUrls: [],
    verificationEvidenceUrls: [],
  })
  const [requestForm, setRequestForm] = useState({
    categoryId: '',
    description: '',
    area: '',
    address: '',
    contactPreference: 'PHONE',
    preferredDateTime: '',
  })
  const [quoteModal, setQuoteModal] = useState(null)
  const [quoteForm, setQuoteForm] = useState({
    priceLkr: '',
    workScope: '',
    proposedDateTime: '',
    expiresAt: '',
    notes: '',
  })
  const [reviewForm, setReviewForm] = useState({})

  async function refreshAccountData(user = session?.user) {
    if (!user) return
    const next = {
      requests: [],
      quotations: [],
      providerRequests: [],
      providerQuotations: [],
      bookings: [],
      payments: [],
      favourites: [],
      complaints: [],
      notifications: [],
      providerReviews: [],
    }

    if (['CUSTOMER', 'PROVIDER'].includes(user.role)) {
      const [paymentList, bookingList, notificationList, complaintList] = await Promise.all([
        api('/payments/mine').catch(() => []),
        api('/bookings/mine').catch(() => []),
        api('/notifications').catch(() => []),
        api('/complaints/mine').catch(() => []),
      ])
      next.payments = Array.isArray(paymentList) ? paymentList : []
      next.bookings = Array.isArray(bookingList) ? bookingList : []
      next.notifications = Array.isArray(notificationList) ? notificationList : notificationList?.notifications || []
      next.complaints = Array.isArray(complaintList) ? complaintList : []
    }

    if (user.role === 'CUSTOMER') {
      const [customerRequests, favouriteList] = await Promise.all([
        api('/requests/mine').catch(() => []),
        api('/favourites').catch(() => []),
      ])
      next.requests = Array.isArray(customerRequests) ? customerRequests : []
      next.favourites = Array.isArray(favouriteList) ? favouriteList : []
      const eligible = next.requests.filter((item) => ['OPEN', 'QUOTED'].includes(item.status))
      const quoteGroups = await Promise.all(
        eligible.map((item) => api(`/requests/${item.id}/quotations`).catch(() => [])),
      )
      next.quotations = eligible.flatMap((item, index) =>
        (Array.isArray(quoteGroups[index]) ? quoteGroups[index] : []).map((quote) => ({
          ...quote,
          requestId: item.id,
        })),
      )
    }

    if (user.role === 'PROVIDER') {
      const [available, submitted, profile] = await Promise.all([
        api('/provider/requests').catch(() => []),
        api('/provider/quotations').catch(() => []),
        api('/providers/profile/me').catch(() => null),
      ])
      next.providerRequests = Array.isArray(available) ? available : []
      next.providerQuotations = Array.isArray(submitted) ? submitted : []
      setProviderProfile(profile)
      if (profile) {
        const reviews = await api(`/providers/${profile.id}/reviews`).catch(() => [])
        next.providerReviews = Array.isArray(reviews) ? reviews : []
        setProviderProfileForm({
          businessName: profile.businessName || '',
          description: profile.description || '',
          categoryIds: Array.isArray(profile.categoryIds) ? profile.categoryIds : [],
          serviceAreas: Array.isArray(profile.serviceAreas) ? profile.serviceAreas : [],
          location: { district: profile.location?.district || '', city: profile.location?.city || '' },
          yearsExperience: String(profile.yearsExperience || 0),
          indicativePriceFromLkr: profile.indicativePriceFromLkr ?? '',
          indicativePriceToLkr: profile.indicativePriceToLkr ?? '',
          portfolioUrls: Array.isArray(profile.portfolioUrls) ? profile.portfolioUrls : [],
          verificationEvidenceUrls: Array.isArray(profile.verificationEvidenceUrls) ? profile.verificationEvidenceUrls : [],
        })
      }
    }

    if (user.role === 'ADMIN') {
      const [dashboard, users, providerList, requestList, bookingList, complaintList, reviewList, auditList] = await Promise.all([
        api('/admin/dashboard').catch(() => null),
        api('/admin/users').catch(() => []),
        api('/admin/providers?status=PENDING').catch(() => []),
        api('/admin/requests').catch(() => []),
        api('/admin/bookings').catch(() => []),
        api('/admin/complaints').catch(() => []),
        api('/admin/reviews').catch(() => []),
        api('/admin/audit').catch(() => []),
      ])
      setAdminData({
        dashboard,
        users: Array.isArray(users) ? users : [],
        providers: Array.isArray(providerList) ? providerList : [],
        requests: Array.isArray(requestList) ? requestList : [],
        bookings: Array.isArray(bookingList) ? bookingList : [],
        complaints: Array.isArray(complaintList) ? complaintList : [],
        reviews: Array.isArray(reviewList) ? reviewList : [],
        audit: Array.isArray(auditList) ? auditList : [],
      })
    }

    setRequests(next.requests)
    setQuotations(next.quotations)
    setProviderRequests(next.providerRequests)
    setProviderQuotations(next.providerQuotations)
    setBookings(next.bookings)
    setPayments(next.payments)
    setFavourites(next.favourites)
    setUserComplaints(next.complaints)
    setNotifications(next.notifications)
    setProviderReviews(next.providerReviews)
  }

  useEffect(() => {
    let active = true
    async function loadPublicData() {
      try {
        const [health, serviceList, locationOptions] = await Promise.all([
          api('/health').catch(() => null),
          api('/services').catch(() => []),
          api('/locations/districts')
            .then((data) => ({ data }))
            .catch((error) => ({ error })),
        ])
        if (!active) return
        setDbStatus(health?.database === 'UP' ? 'connected' : 'offline')
        setServices(Array.isArray(serviceList) ? serviceList : [])
        if (Array.isArray(locationOptions.data?.districts)) {
          setDistricts(locationOptions.data.districts)
          setLocationOptionsError('')
        } else {
          setLocationOptionsError(locationOptions.error?.message || 'District options are unavailable. Please try again later.')
        }
      } catch {
        if (active) setDbStatus('offline')
      }
    }
    loadPublicData()
    return () => { active = false }
  }, [])

  async function handleAuth(event) {
    event.preventDefault()
    setAuthError('')
    setAuthLoading(true)
    try {
      if (authMode === 'register' && authForm.password !== authForm.confirmPassword) {
        throw new Error('The passwords do not match.')
      }
      const payload = authMode === 'register'
        ? {
            email: authForm.email,
            password: authForm.password,
            role: authForm.role,
            displayName: authForm.displayName,
            phoneNumber: authForm.phoneNumber,
            termsAccepted: authForm.termsAccepted,
            termsVersion: 'v1.0',
          }
        : { email: authForm.email, password: authForm.password }
      const next = await api(authMode === 'register' ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: jsonBody(payload),
      })
      completeAuthentication(next, authForm.rememberMe)
    } catch (error) {
      setAuthError(error.message)
    } finally {
      setAuthLoading(false)
    }
  }

  async function completeAuthentication(next, remember = true, providerProfile = null) {
    saveSession(next, remember)
    setSession(next)
    setActiveView('overview')
    setAuthMode(null)
    if (next?.user?.role === 'PROVIDER' && providerProfile) {
      try {
        await api('/providers/profile', { method: 'POST', body: jsonBody(providerProfile) })
      } catch (error) {
        setMessage(`Your account was created. Finish setting up your provider profile: ${error.message}`)
        navigatePublic('/provider/profile')
        return
      }
    }
    navigatePublic(dashboardPathForRole(next?.user?.role))
  }

  function logout() {
    saveSession(null)
    setSession(null)
    setActiveView('overview')
    navigatePublic('/')
  }

  async function uploadRequestPhotos(event) {
    const input = event.currentTarget
    const files = Array.from(input.files || [])
    input.value = ''
    if (!files.length) return

    if (requestPhotoUrls.length + files.length > 5) {
      setMessage('You can attach up to five photos to a request.')
      return
    }

    const invalidFile = files.find((file) => (
      !['image/jpeg', 'image/png'].includes(file.type) ||
      file.size < 1 ||
      file.size > 5 * 1024 * 1024
    ))
    if (invalidFile) {
      setMessage('Choose a JPG or PNG image under 5 MB.')
      return
    }

    setUploadingPhotos(true)
    setMessage('')
    try {
      for (const file of files) {
        const body = new FormData()
        body.append('file', file)
        const uploaded = await api('/uploads/request-photos', { method: 'POST', body })
        setRequestPhotoUrls((current) => [...current, uploaded.url])
      }
    } catch (error) {
      setMessage(error.message)
    } finally {
      setUploadingPhotos(false)
    }
  }

  async function uploadRequestPhotos(event) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    setUploadingPhotos(true)
    setMessage('')
    const uploaded = [...requestPhotoUrls]
    try {
      for (const file of files) {
        const body = new FormData()
        body.append('file', file)
        const result = await api('/uploads/request-photos', { method: 'POST', body })
        uploaded.push(result.url)
        setRequestPhotoUrls([...uploaded])
      }
    } catch (error) {
      setMessage(error.message)
    } finally {
      setUploadingPhotos(false)
    }
  }

  async function uploadProviderFiles(event, purpose) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    const endpoint = purpose === 'portfolio' ? '/uploads/portfolio' : '/uploads/verification-evidence'
    const field = purpose === 'portfolio' ? 'portfolioUrls' : 'verificationEvidenceUrls'
    setUploadingProviderFiles(true)
    setMessage('')
    const uploaded = [...providerProfileForm[field]]
    try {
      for (const file of files) {
        const body = new FormData()
        body.append('file', file)
        const result = await api(endpoint, { method: 'POST', body })
        uploaded.push(result.url)
        setProviderProfileForm((current) => ({ ...current, [field]: [...uploaded] }))
      }
    } catch (error) {
      setMessage(error.message)
    } finally {
      setUploadingProviderFiles(false)
    }
  }

  async function handleCreateRequest(event) {
    event.preventDefault()
    if (requestStep < 3) {
      setRequestStep(requestStep + 1)
      return
    }
    setMessage('')
    if (!requestForm.area) {
      setMessage('Choose the service district before submitting.')
      return
    }
    if (uploadingPhotos) {
      setMessage('Wait for your photos to finish uploading.')
      return
    }
    try {
      await api('/requests', {
        method: 'POST',
        body: jsonBody({
          categoryId: requestForm.categoryId,
          description: requestForm.description,
          area: requestForm.area,
          address: requestForm.address,
          contactPreference: requestForm.contactPreference,
          preferredDateTime: requestForm.preferredDateTime,
          photoUrls: requestPhotoUrls,
        }),
      })
      setRequestForm({
        categoryId: '',
        description: '',
        area: '',
        city: '',
        address: '',
        contactPreference: 'PHONE',
        preferredDateTime: '',
      })
      setRequestPhotoUrls([])
      setMessage('Your service request is live.')
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  function renderRequestPhotoGallery(photoUrls, label) {
    if (!Array.isArray(photoUrls) || !photoUrls.length) return null
    return (
      <div className="request-photo-gallery" aria-label={`${label} photos`}>
        {photoUrls.map((url, index) => (
          <figure className="request-photo-card" key={`${url}-${index}`}>
            <RequestPhoto url={url} alt={`${label} photo ${index + 1}`} />
          </figure>
        ))}
      </div>
    )
  }

  async function acceptQuotation(quotationId) {
    setMessage('')
    try {
      const booking = await api(`/quotations/${quotationId}/accept`, { method: 'POST' })
      setMessage(`Booking confirmed: ${booking.id.slice(0, 8).toUpperCase()}`)
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function submitQuotation(event) {
    event.preventDefault()
    setMessage('')
    try {
      await api(`/requests/${quoteModal.id}/quotations`, {
        method: 'POST',
        body: jsonBody({ ...quoteForm, priceLkr: Number(quoteForm.priceLkr) }),
      })
      setQuoteModal(null)
      setMessage('Quotation sent to the customer.')
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function updateBooking(bookingId, status) {
    setMessage('')
    try {
      const updatedBooking = await api(`/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: jsonBody({ status, reason: `Updated to ${status}` }),
      })
      setMessage(`Booking updated to ${status.replaceAll('_', ' ').toLowerCase()}.`)
      await refreshAccountData()
      setBookings((current) => current.map((booking) =>
        booking.id === updatedBooking.id ? updatedBooking : booking,
      ))
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function submitReview(event, bookingId) {
    event.preventDefault()
    setMessage('')
    const review = reviewForm[bookingId] || {}
    try {
      await api('/reviews', {
        method: 'POST',
        body: jsonBody({
          bookingId,
          rating: Number(review.rating),
          comment: review.comment || '',
        }),
      })
      setMessage('Your review was submitted.')
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function payBooking(bookingId) {
    setMessage('')
    try {
      const checkout = await api(`/payments/bookings/${bookingId}/checkout`, {
        method: 'POST',
        body: jsonBody({ method: 'MOBILE_WALLET' }),
      })
      await api(`/payments/bookings/${bookingId}/confirm`, {
        method: 'POST',
        body: jsonBody({ providerPaymentId: checkout.providerPaymentId, outcome: 'PAID' }),
      })
      setMessage('Payment completed successfully.')
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function refundBooking(bookingId) {
    if (!window.confirm('Request a refund for this booking?')) return
    setMessage('')
    try {
      await api(`/payments/bookings/${bookingId}/refund`, {
        method: 'POST',
        body: jsonBody({ reason: 'Customer requested refund' }),
      })
      setMessage('Refund processed.')
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

    async function cancelRequest(requestId) {
      if (!window.confirm('Cancel this service request?')) return
      setMessage('')
      try {
        await api(`/requests/${requestId}/cancel`, {
          method: 'POST',
          body: jsonBody({ reason: 'Customer cancelled the request' }),
        })
        setMessage('Service request cancelled.')
        await refreshAccountData()
      } catch (error) {
        setMessage(error.message)
      }
    }

    async function toggleFavourite(providerId, isFavourite) {
      setMessage('')
      try {
        await api(`/favourites/${providerId}`, { method: isFavourite ? 'DELETE' : 'POST' })
        const list = await api('/favourites')
        setFavourites(Array.isArray(list) ? list : [])
      } catch (error) {
        setMessage(error.message)
      }
    }

    async function saveAccountProfile(event) {
      event.preventDefault()
      setMessage('')
      try {
        const savedLocations = session?.user?.savedLocations || []
        const locationReady = savedLocationDraft.label.trim() && savedLocationDraft.area.trim() && savedLocationDraft.address.trim()
        const updatedUser = await api('/auth/me', {
          method: 'PUT',
          body: jsonBody({
            ...profileForm,
            ...(locationReady ? { savedLocations: [...savedLocations, savedLocationDraft] } : {}),
          }),
        })
        const nextSession = { ...session, user: { ...session.user, ...updatedUser } }
        saveSession(nextSession)
        setSession(nextSession)
        if (locationReady) setSavedLocationDraft({ label: '', area: '', address: '' })
        setMessage('Your profile was updated.')
      } catch (error) {
        setMessage(error.message)
      }
    }

    async function submitComplaint(event) {
      event.preventDefault()
      setMessage('')
      try {
        await api('/complaints', {
          method: 'POST',
          body: jsonBody({ ...complaintForm, evidenceUrls: [] }),
        })
        setComplaintForm({ targetType: 'BOOKING', targetId: '', reason: '' })
        setMessage('Your report has been sent to the HomeFix support team.')
        await refreshAccountData()
      } catch (error) {
        setMessage(error.message)
      }
    }

    async function moderateComplaint(complaintId, status) {
      const notes = adminComplaintNotes[complaintId]?.trim()
      if (!notes) {
        setMessage('Add a decision note before updating this complaint.')
        return
      }
      setMessage('')
      try {
        await api(`/admin/complaints/${complaintId}`, {
          method: 'PUT',
          body: jsonBody({ status, notes, outcome: adminComplaintOutcomes[complaintId] || '' }),
        })
        setMessage(`Complaint marked ${status.toLowerCase()}.`)
        await refreshAccountData()
      } catch (error) {
        setMessage(error.message)
      }
    }

    async function setReviewVisibility(reviewId, visible) {
      const reason = reviewModerationReasons[reviewId]?.trim()
      if (!reason) {
        setMessage('Add a moderation reason before changing review visibility.')
        return
      }
      setMessage('')
      try {
        await api(`/admin/reviews/${reviewId}/visibility`, {
          method: 'PATCH',
          body: jsonBody({ visible, reason }),
        })
        setMessage(`Review ${visible ? 'published' : 'hidden'}.`)
        await refreshAccountData()
      } catch (error) {
        setMessage(error.message)
      }
    }

    async function moderateUser(userId, accountStatus) {
      const reason = adminActionReasons[userId]?.trim()
      if (!reason) {
        setMessage('Add a reason before changing an account status.')
        return
      }
      setMessage('')
      try {
        await api(`/admin/users/${userId}`, {
          method: 'PATCH',
          body: jsonBody({ accountStatus, reason }),
        })
        setMessage(`Account status changed to ${accountStatus.toLowerCase()}.`)
        await refreshAccountData()
      } catch (error) {
        setMessage(error.message)
      }
    }

    async function createServiceCategory(event) {
      event.preventDefault()
      setMessage('')
      try {
        const created = await api('/admin/services', {
          method: 'POST',
          body: jsonBody(adminCategoryForm),
        })
        setServices([...services, created])
        setAdminCategoryForm({ slug: '', name: '', description: '' })
        setMessage('Service category created.')
      } catch (error) {
        setMessage(error.message)
      }
    }

    async function setServiceCategoryActive(service, active) {
      setMessage('')
      try {
        await api(`/admin/services/${service.id}/active`, {
          method: 'PATCH',
          body: jsonBody({ active }),
        })
        setServices(services.map((item) => item.id === service.id ? { ...item, active } : item))
        setMessage(`Service category ${active ? 'enabled' : 'disabled'}.`)
      } catch (error) {
        setMessage(error.message)
      }
    }

    async function loadBookingMessages(bookingId) {
      if (!bookingId) return
      setActiveBookingId(bookingId)
      setMessage('')
      try {
        const result = await api(`/bookings/${bookingId}/messages`)
        setBookingMessages(Array.isArray(result?.messages) ? result.messages : [])
      } catch (error) {
        setMessage(error.message)
      }
    }

    async function sendBookingMessage(event) {
      event.preventDefault()
      if (!activeBookingId || !messageDraft.trim()) return
      setMessage('')
      try {
        const created = await api(`/bookings/${activeBookingId}/messages`, {
          method: 'POST',
          body: jsonBody({ content: messageDraft }),
        })
        setBookingMessages([...bookingMessages, created])
        setMessageDraft('')
      } catch (error) {
        setMessage(error.message)
      }
    }

    async function markNotificationRead(notificationId) {
      try {
        const updated = await api(`/notifications/${notificationId}/read`, { method: 'PATCH' })
        setNotifications(notifications.map((item) => item.id === notificationId ? updated : item))
      } catch (error) {
        setMessage(error.message)
      }
    }

    async function openReceipt(paymentId) {
      setReceiptError('')
      setReceipt(null)
      try {
        const result = await api(`/payments/${paymentId}/receipt`)
        setReceipt({ ...result, paymentId })
      } catch (error) {
        setReceiptError(error.message)
      }
    }

  async function saveProviderProfile(event) {
    event.preventDefault()
    setMessage('')
    if (!providerProfileForm.categoryIds.length) {
      setMessage('Select at least one service category.')
      return
    }
    if (!providerProfileForm.location?.district || !providerProfileForm.location?.city) {
      setMessage('Choose your business district and city to receive matching requests.')
      return
    }
    const body = {
      ...providerProfileForm,
      categoryIds: providerProfileForm.categoryIds,
      serviceAreas: providerProfileForm.serviceAreas,
      yearsExperience: Number(providerProfileForm.yearsExperience),
      indicativePriceFromLkr: providerProfileForm.indicativePriceFromLkr === '' ? null : Number(providerProfileForm.indicativePriceFromLkr),
      indicativePriceToLkr: providerProfileForm.indicativePriceToLkr === '' ? null : Number(providerProfileForm.indicativePriceToLkr),
    }
    try {
      const saved = await api('/providers/profile', {
        method: providerProfile ? 'PUT' : 'POST',
        body: jsonBody(body),
      })
      setProviderProfile(saved)
      setMessage('Provider profile saved and submitted for admin review.')
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function decideProvider(providerId, status) {
    setMessage('')
    try {
      await api(`/admin/providers/${providerId}/verification`, {
        method: 'PUT',
        body: jsonBody({ status }),
      })
      setMessage(`Provider ${status.toLowerCase()}.`)
      await refreshAccountData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  const role = session?.user?.role

  function openAuth(mode) {
    setAuthError('')
    setAuthNotice('')
    setAuthMode(mode)
  }

  useEffect(() => {
    const frame = homepageFrameRef.current
    if (!frame) return undefined

    let observer
    let resizeFrame = 0
    let frameDocument
    let syncHeight
    let handleFrameAction
    let handleFrameSearch
    const connectFrame = () => {
      frameDocument = frame.contentDocument
      if (!frameDocument) return
      const requestedSection = window.location.pathname === '/' ? decodeURIComponent(window.location.hash.slice(1)) : ''
      if (requestedSection) frameDocument.getElementById(requestedSection)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

      syncHeight = () => {
        if (resizeFrame) cancelAnimationFrame(resizeFrame)
        resizeFrame = requestAnimationFrame(() => {
          resizeFrame = 0
          const documentHeight = Math.max(
            frameDocument.documentElement?.scrollHeight || 0,
            frameDocument.body?.scrollHeight || 0,
          )
          if (documentHeight) {
            setHomepageFrameHeight((current) => (
              Math.abs(current - documentHeight) > 2 ? documentHeight : current
            ))
          }
        })
      }
      syncHeight()
      if (window.MutationObserver) {
        observer = new MutationObserver(syncHeight)
        observer.observe(frameDocument.documentElement, {
          attributes: true,
          attributeFilter: ['class', 'style'],
          childList: true,
          subtree: true,
        })
      }
      frameDocument.addEventListener('load', syncHeight, true)

      handleFrameAction = (event) => {
        const routeLink = event.target.closest?.('a[data-route]')
        if (routeLink) {
          event.preventDefault()
          event.stopPropagation()
          navigatePublic(routeLink.dataset.route)
          return
        }
        const button = event.target.closest?.('button')
        if (!button) return
        const label = button.textContent.trim().toLowerCase()
        if (/\b(log in|sign in)\b/.test(label)) {
          event.preventDefault()
          event.stopPropagation()
          navigatePublic('/login')
        } else if (/\b(view profile|professional profile)\b/.test(label)) {
          event.preventDefault()
          event.stopPropagation()
          const name = button.closest('article')?.querySelector('h3')?.textContent?.trim()
          api('/providers').then((rows) => {
            const provider = (Array.isArray(rows) ? rows : []).find((item) =>
              (item.businessName || item.name || '').toLowerCase() === name?.toLowerCase(),
            )
            if (provider) {
              setSelectedPublicProvider(toPublicProvider(provider))
              navigatePublic(`/providers/${encodeURIComponent(provider.id)}`)
            } else navigatePublic('/search')
          }).catch(() => navigatePublic('/search'))
        } else if (/\b(apply as a provider|join as a provider)\b/.test(label)) {
          event.preventDefault()
          event.stopPropagation()
          navigatePublic('/register/provider')
        } else if (/\b(sign up|get started|create account|join homefix)\b/.test(label)) {
          event.preventDefault()
          event.stopPropagation()
          navigatePublic('/register')
        } else if (/\bbrowse all providers\b/.test(label)) {
          event.preventDefault()
          event.stopPropagation()
          navigatePublic('/search')
        }
      }
      handleFrameSearch = (event) => {
        if (event.target?.id !== 'searchForm') return
        event.preventDefault()
        const form = event.target
        const params = new URLSearchParams()
        const selectedServiceName = form.querySelector('#svc')?.value
        const categoryId = services.find((service) => service.name === selectedServiceName)?.id || ''
        const area = form.querySelector('#area')?.value?.trim()
        if (categoryId) params.set('categoryId', categoryId)
        if (area) params.set('area', area)
        navigatePublic(`/search${params.size ? `?${params}` : ''}`)
      }
      frameDocument.addEventListener('click', handleFrameAction, true)
      frameDocument.addEventListener('submit', handleFrameSearch, true)
    }

    frame.addEventListener('load', connectFrame)
    const handleWindowResize = () => syncHeight?.()
    window.addEventListener('resize', handleWindowResize)
    if (frame.contentDocument?.readyState === 'complete') connectFrame()
    return () => {
      frame.removeEventListener('load', connectFrame)
      window.removeEventListener('resize', handleWindowResize)
      observer?.disconnect()
      cancelAnimationFrame(resizeFrame)
      if (frameDocument) frameDocument.removeEventListener('load', syncHeight, true)
      if (frameDocument && handleFrameAction) frameDocument.removeEventListener('click', handleFrameAction, true)
      if (frameDocument && handleFrameSearch) frameDocument.removeEventListener('submit', handleFrameSearch, true)
    }
  }, [session?.user, publicPath, services])

  function renderOverview() {
    const customerRequests = requests.filter((item) => ['OPEN', 'QUOTED'].includes(item.status)).length
    const activeBookings = bookings.filter((item) => !['COMPLETED', 'CANCELLED', 'DISPUTED'].includes(item.status)).length
    const cards = role === 'CUSTOMER'
      ? [
          ['Open requests', customerRequests, 'Requests in progress', '▤'],
          ['Quotations to review', quotations.filter((item) => item.status === 'ACTIVE').length, 'Waiting for your decision', '◫'],
          ['Active bookings', activeBookings, 'Work in progress', '▦'],
        ]
      : role === 'PROVIDER'
        ? [
            ['New job requests', providerRequests.length, 'Matching your profile', '▤'],
            ['Quotations sent', providerQuotations.length, 'Submitted to customers', '◫'],
            ['Active bookings', activeBookings, 'Assigned work', '▦'],
          ]
        : []
    const displayName = session?.user?.displayName || session?.user?.email || 'there'
    const firstName = displayName.split(/[ .@]/)[0]
    const visibleQuotes = quotations.filter((item) => item.status === 'ACTIVE').slice(0, 4)
    const visibleRequests = providerRequests.slice(0, 4)
    const visibleBookings = bookings.filter((item) => !['COMPLETED', 'CANCELLED', 'DISPUTED'].includes(item.status)).slice(0, 4)

    return (
      <>
        <div className="dashboard-heading">
          <div><span className="section-kicker">{role === 'CUSTOMER' ? 'Customer dashboard' : 'Provider dashboard'}</span><h1>Good morning, {firstName}</h1><p>Here is what is happening with your services today.</p></div>
          {role === 'CUSTOMER' ? <button type="button" className="primary-button accent-button" onClick={() => { setRequestStep(1); setActiveView('new-request') }}>+ New service request</button> : null}
        </div>
        {message ? <p className="app-message">{message}</p> : null}
        <div className="metric-grid overview-metrics">
          {cards.map(([title, value, caption, icon]) => (
            <article className="metric-card" key={title}>
              <span className="metric-label"><span className="metric-icon" aria-hidden="true">{icon}</span>{title}</span><strong>{value}</strong><p>{caption}</p>
            </article>
          ))}
        </div>
        {role === 'CUSTOMER' ? renderCustomerDashboard() : null}
      </>
    )
  }

  function renderCustomerDashboard() {
    const openRequests = requests.filter((item) => ['OPEN', 'QUOTED'].includes(item.status))
    const activeBookings = bookings.filter((item) => !['COMPLETED', 'CANCELLED', 'DISPUTED'].includes(item.status))
    const completedBookings = bookings.filter((item) => item.status === 'COMPLETED')
    const latestQuotes = [...quotations].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).slice(0, 4)
    const latestBookings = [...activeBookings].sort((a, b) => new Date(a.preferredDateTime || a.createdAt || 0) - new Date(b.preferredDateTime || b.createdAt || 0)).slice(0, 3)
    const latestRequests = [...requests].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).slice(0, 4)
    const displayName = session?.user?.displayName?.split(' ')[0] || 'there'

    return (
      <section className="customer-dashboard" aria-label="Customer dashboard">
        <div className="customer-welcome-card">
          <div>
            <span className="section-kicker">Your HomeFix</span>
            <h2>Good to see you, {displayName}</h2>
            <p>Keep your requests, quotations and home service bookings moving.</p>
          </div>
          <button type="button" className="primary-button" onClick={() => setActiveView('requests')}>＋ New service request</button>
        </div>

        <div className="customer-summary-grid">
          <button type="button" className="customer-summary-card" onClick={() => setActiveView('requests')}>
            <span className="customer-summary-icon">⌂</span><span>Open requests</span><strong>{openRequests.length}</strong><small>View your service requests →</small>
          </button>
          <button type="button" className="customer-summary-card" onClick={() => setActiveView('requests')}>
            <span className="customer-summary-icon coral">▤</span><span>Quotes to review</span><strong>{quotations.length}</strong><small>Compare provider offers →</small>
          </button>
          <button type="button" className="customer-summary-card" onClick={() => setActiveView('bookings')}>
            <span className="customer-summary-icon green">▣</span><span>Active bookings</span><strong>{activeBookings.length}</strong><small>Track your appointments →</small>
          </button>
          <button type="button" className="customer-summary-card" onClick={() => setActiveView('bookings')}>
            <span className="customer-summary-icon violet">✓</span><span>Completed jobs</span><strong>{completedBookings.length}</strong><small>See your finished work →</small>
          </button>
        </div>

        <div className="customer-dashboard-columns">
          <section className="customer-dashboard-panel customer-quotes-panel">
            <div className="customer-panel-heading"><div><span className="section-kicker">Next step</span><h2>Quotations to review</h2><p>Choose an offer to confirm your next home service.</p></div><button type="button" className="link-button" onClick={() => setActiveView('requests')}>All requests →</button></div>
            {latestQuotes.length ? <div className="customer-quote-list">{latestQuotes.map((quote) => {
              const request = requests.find((item) => item.id === quote.requestId)
              return <article className="customer-quote-row" key={quote.id}>
                <span className="customer-row-icon">▤</span>
                <div className="customer-row-copy"><strong>{request?.description || 'Service quotation'}</strong><span>{quote.providerName || quote.provider?.businessName || 'HomeFix provider'} · {quote.workScope || 'Quotation received'}</span></div>
                <strong className="customer-quote-price">{formatMoney(quote.priceLkr)}</strong>
                {quote.status === 'ACTIVE' ? <button type="button" className="small-button" onClick={() => acceptQuotation(quote.id)}>Accept</button> : <span className={`status-badge ${statusClass(quote.status)}`}>{quote.status.replaceAll('_', ' ')}</span>}
              </article>
            })}</div> : <div className="customer-dashboard-empty"><span>▤</span><strong>No quotations yet</strong><p>Quotes from providers will appear here when they respond to your requests.</p><button type="button" className="secondary-button" onClick={() => setActiveView('requests')}>View my requests</button></div>}
          </section>

          <section className="customer-dashboard-panel">
            <div className="customer-panel-heading"><div><span className="section-kicker">Coming up</span><h2>Active bookings</h2><p>Your next scheduled home services.</p></div><button type="button" className="link-button" onClick={() => setActiveView('bookings')}>View all →</button></div>
            {latestBookings.length ? <div className="customer-booking-list">{latestBookings.map((booking) => <article className="customer-booking-row" key={booking.id}><span className="customer-row-icon green">⌂</span><div className="customer-row-copy"><strong>{booking.description || 'Home service booking'}</strong><span>{booking.area || 'Location not set'} · {formatDate(booking.preferredDateTime || booking.createdAt)}</span></div><span className={`status-badge ${statusClass(booking.status)}`}>{booking.status.replaceAll('_', ' ')}</span></article>)}</div> : <div className="customer-dashboard-empty compact"><strong>No active bookings</strong><p>Once you accept a quotation, your appointment will show up here.</p></div>}
          </section>

          <section className="customer-dashboard-panel">
            <div className="customer-panel-heading"><div><span className="section-kicker">Recent</span><h2>Your service requests</h2></div><button type="button" className="link-button" onClick={() => setActiveView('requests')}>View all →</button></div>
            {latestRequests.length ? <div className="customer-request-list">{latestRequests.map((request) => <article className="customer-request-row" key={request.id}><div className="customer-row-copy"><strong>{request.description || 'Service request'}</strong><span>{request.area || 'Location not set'} · {formatDate(request.createdAt || request.preferredDateTime)}</span></div><span className={`status-badge ${statusClass(request.status)}`}>{request.status.replaceAll('_', ' ')}</span></article>)}</div> : <div className="customer-dashboard-empty compact"><strong>Start with your first request</strong><p>Tell us what needs fixing and providers can send you quotations.</p><button type="button" className="primary-button" onClick={() => setActiveView('requests')}>Create a request</button></div>}
          </section>

          <aside className="customer-dashboard-tip"><span>✦</span><div><strong>Need a hand around the house?</strong><p>Describe the job once, then compare quotations from local providers.</p><button type="button" className="link-button" onClick={() => setActiveView('requests')}>Request a service →</button></div></aside>
        </div>
      </section>
    )
  }

  function renderCustomerRequests() {
    return (
      <div className="workspace-grid">
        <section className="panel">
          <div className="panel-heading"><div><span className="section-kicker">New request</span><h2>Create a service request</h2></div></div>
          {message ? <p className="app-message">{message}</p> : null}
          {locationOptionsError ? <p className="app-message">{locationOptionsError}</p> : null}
          <form className="request-form" onSubmit={handleCreateRequest}>
            <label><span>Service category</span><select required value={requestForm.categoryId} onChange={(e) => setRequestForm({ ...requestForm, categoryId: e.target.value })}><option value="">Choose a service</option>{services.map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label>
            <label><span>District</span><select required value={requestForm.area} onChange={(e) => setRequestForm({ ...requestForm, area: e.target.value })}><option value="">Choose a district</option>{districts.map((district) => <option value={district.name} key={district.name}>{district.name}</option>)}</select></label>
            <label className="full-field"><span>Street or landmark details (optional)</span><input maxLength={300} value={requestForm.address} onChange={(e) => setRequestForm({ ...requestForm, address: e.target.value })} placeholder="House number, street, or a nearby landmark" /></label>
            <p className="full-field location-picker-status">Your request will be visible to approved providers in the selected district.</p>
            <label><span>Preferred date</span><input required type="datetime-local" value={requestForm.preferredDateTime} onChange={(e) => setRequestForm({ ...requestForm, preferredDateTime: e.target.value })} /></label>
            <label><span>Contact preference</span><select value={requestForm.contactPreference} onChange={(e) => setRequestForm({ ...requestForm, contactPreference: e.target.value })}><option value="PHONE">Phone</option><option value="EMAIL">Email</option></select></label>
            <label className="full-field"><span>Job description</span><textarea required maxLength={3000} value={requestForm.description} onChange={(e) => setRequestForm({ ...requestForm, description: e.target.value })} placeholder="Explain the problem and any details the provider should know" /></label>
            <label className="full-field"><span>Problem photos (optional, up to 5 JPG or PNG files; 5 MB each)</span><input type="file" accept="image/jpeg,image/png" multiple disabled={uploadingPhotos || requestPhotoUrls.length >= 5} onChange={uploadRequestPhotos} /></label>
            {uploadingPhotos ? <p className="full-field location-picker-status" role="status">Uploading photos…</p> : null}
            {requestPhotoUrls.length ? <p className="full-field location-picker-status">{requestPhotoUrls.length} of 5 photos attached. Matching providers can view them.</p> : null}
            {renderRequestPhotoGallery(requestPhotoUrls, 'Uploaded problem')}
            <button className="primary-button" type="submit" disabled={uploadingPhotos}>Submit request</button>
          </form>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><span className="section-kicker">Your requests</span><h2>Active jobs</h2></div></div>
          <div className="list-stack">
            {requests.map((request) => (
              <article className="list-card" key={request.id}>
                <div className="list-card-main">
                  <span className={`status-badge ${statusClass(request.status)}`}>{request.status}</span>
                  <h3>{request.description}</h3>
                  <p>{request.location ? `${request.location.city}, ${request.location.district}` : request.area} · {formatDate(request.preferredDateTime)}</p>
                  {renderRequestPhotoGallery(request.photoUrls, 'Request')}
                </div>
                {quotations.filter((quote) => quote.requestId === request.id).map((quote) => (
                  <div className="inline-action" key={quote.id}><div><strong>{formatMoney(quote.priceLkr)}</strong><span>{quote.workScope}</span></div>{quote.status === 'ACTIVE' ? <button type="button" className="small-button" onClick={() => acceptQuotation(quote.id)}>Accept quote</button> : <span className={`status-badge ${statusClass(quote.status)}`}>{quote.status}</span>}</div>
                ))}
              </article>
            ))}
            {!requests.length ? <div className="empty-state"><strong>No service requests yet</strong><p>Submit your first request using the form.</p></div> : null}
          </div>
        </section>
      </div>
    )
  }

  function renderCustomerRequests() {
    const filteredRequests = requests.filter((request) => requestFilter === 'ALL' || request.status === requestFilter)
    const requestCounts = ['OPEN', 'QUOTED', 'BOOKED', 'CANCELLED', 'EXPIRED'].map((status) => [status, requests.filter((item) => item.status === status).length])
    return (
      <div className="panel">
        <div className="panel-heading"><div><span className="section-kicker">Booking management</span><h2>{role === 'CUSTOMER' ? 'My bookings' : 'Assigned bookings'}</h2></div></div>
        {message ? <p className="app-message">{message}</p> : null}
        <div className="list-stack">
          {bookings.map((booking) => {
            const payment = payments.find((item) => item.bookingId === booking.id)
            const review = reviewForm[booking.id] || {}
            return (
              <article className="booking-card" key={booking.id}>
                <div className="booking-main"><span className={`status-badge ${statusClass(booking.status)}`}>{booking.status.replaceAll('_', ' ')}</span><h3>{booking.description}</h3><p>{booking.location ? `${booking.location.city}, ${booking.location.district}` : booking.area} · Booking #{booking.id.slice(0, 8)}</p></div>
                <div className="booking-actions">
                  {role === 'PROVIDER' && booking.status === 'CONFIRMED' ? <button type="button" className="small-button" onClick={() => updateBooking(booking.id, 'SCHEDULED')}>Mark scheduled</button> : null}
                  {role === 'PROVIDER' && booking.status === 'SCHEDULED' ? <button type="button" className="small-button" onClick={() => updateBooking(booking.id, 'IN_PROGRESS')}>Start work</button> : null}
                  {role === 'PROVIDER' && booking.status === 'IN_PROGRESS' ? <button type="button" className="small-button" onClick={() => updateBooking(booking.id, 'AWAITING_CUSTOMER_CONFIRMATION')}>Work completed</button> : null}
                  {role === 'CUSTOMER' && booking.status === 'AWAITING_CUSTOMER_CONFIRMATION' ? <><button type="button" className="small-button" onClick={() => updateBooking(booking.id, 'COMPLETED')}>Confirm completion</button><button type="button" className="ghost-button" onClick={() => updateBooking(booking.id, 'DISPUTED')}>Report dispute</button></> : null}
                  {role === 'CUSTOMER' && payment?.status !== 'PAID' && payment?.status !== 'REFUNDED' ? <button type="button" className="small-button" onClick={() => payBooking(booking.id)}>Pay booking</button> : null}
                  {role === 'CUSTOMER' && payment?.status === 'PAID' ? <button type="button" className="ghost-button" onClick={() => refundBooking(booking.id)}>Request refund</button> : null}
                </div>
                {role === 'CUSTOMER' && booking.status === 'COMPLETED' ? (
                  <form className="review-form" onSubmit={(event) => submitReview(event, booking.id)}>
                    <select required value={review.rating || ''} onChange={(e) => setReviewForm({ ...reviewForm, [booking.id]: { ...review, rating: e.target.value } })}><option value="">Rating</option>{[1,2,3,4,5].map((rating) => <option value={rating} key={rating}>{rating} stars</option>)}</select>
                    <input maxLength={2000} value={review.comment || ''} onChange={(e) => setReviewForm({ ...reviewForm, [booking.id]: { ...review, comment: e.target.value } })} placeholder="Write a review" />
                    <button type="submit" className="small-button">Submit review</button>
                  </form>
                ) : null}
              </article>
            )
          })}
          {!bookings.length ? <div className="empty-state"><strong>No bookings found</strong><p>Bookings appear after a quotation is accepted.</p></div> : null}
        </div>
        {message ? <p className="app-message">{message}</p> : null}
        <div className="metric-grid request-counts">{requestCounts.map(([status, count]) => <article className="metric-card" key={status}><span>{status.replaceAll('_', ' ')}</span><strong>{count}</strong></article>)}</div>
        <div className="filter-row">{[['ALL', 'All requests'], ['OPEN', 'Open'], ['QUOTED', 'Quoted'], ['BOOKED', 'Booked'], ['CANCELLED', 'Cancelled']].map(([status, label]) => <button type="button" key={status} className={requestFilter === status ? 'active' : ''} onClick={() => setRequestFilter(status)}>{label}</button>)}</div>
        <section className="panel table-panel">
          <div className="panel-heading"><div><span className="section-kicker">Request history</span><h2>All requests</h2></div></div>
          <div className="table-wrap"><table><thead><tr><th>Request</th><th>Service area</th><th>Preferred date</th><th>Quotes</th><th>Status</th><th>Action</th></tr></thead><tbody>
            {filteredRequests.map((request) => {
              const quoteCount = quotations.filter((quote) => quote.requestId === request.id && quote.status === 'ACTIVE').length
              return <tr key={request.id}><td><strong>{request.description}</strong><small>#{request.id.slice(0, 8)}</small></td><td>{request.area}</td><td>{formatDate(request.preferredDateTime)}</td><td>{quoteCount}</td><td><span className={`status-badge ${statusClass(request.status)}`}>{request.status}</span></td><td className="table-actions">{request.status === 'QUOTED' ? <button type="button" className="link-button" onClick={() => setActiveView('quotes')}>Compare</button> : null}{request.status === 'BOOKED' ? <button type="button" className="link-button" onClick={() => { const bookingId = request.booking?.id || ''; setActiveBookingId(bookingId); setActiveView(bookingId ? 'booking-detail' : 'bookings') }}>Track</button> : null}{['OPEN', 'QUOTED'].includes(request.status) ? <button type="button" className="ghost-button" onClick={() => cancelRequest(request.id)}>Cancel</button> : null}</td></tr>
            })}
          </tbody></table>
          {!filteredRequests.length ? <div className="empty-state"><strong>No requests in this category</strong><p>Create a request to find a trusted professional.</p></div> : null}
          </div>
        </section>
      </div>
    )
  }

  function renderQuotes() {
    const quoteGroups = requests
      .map((request) => ({
        request,
        quotes: quotations.filter((quote) => quote.requestId === request.id),
      }))
      .filter((group) => group.quotes.length)

    return (
      <>
        <div className="dashboard-heading">
          <div><span className="section-kicker">Your requests</span><h1>Compare quotations</h1><p>Review each provider's price, work scope, and availability before choosing.</p></div>
        </div>
        {message ? <p className="app-message">{message}</p> : null}
        <div className="quote-groups">
          {quoteGroups.map(({ request, quotes }) => (
            <section className="panel" key={request.id}>
              <div className="panel-heading"><div><span className="section-kicker">{request.area} · {formatDate(request.preferredDateTime)}</span><h2>{request.description}</h2></div><span className={`status-badge ${statusClass(request.status)}`}>{request.status}</span></div>
              <div className="quote-grid">
                {quotes.map((quote) => {
                  const provider = providers.find((item) => item.id === quote.providerId)
                  return (
                    <article className="quote-card" key={quote.id}>
                      <div className="quote-provider"><span className="provider-avatar">{(provider?.businessName || 'HF').slice(0, 2).toUpperCase()}</span><div><strong>{provider?.businessName || 'Verified provider'}</strong><span>{provider?.description || 'Home service professional'}</span></div></div>
                      <span className={`status-badge ${statusClass(quote.status)}`}>{quote.status}</span>
                      <strong className="quote-price">{formatMoney(quote.priceLkr)}</strong>
                      <p className="quote-scope">{quote.workScope}</p>
                      <div className="quote-meta"><span>Available</span><strong>{formatDate(quote.proposedDateTime)}</strong></div>
                      <div className="quote-meta"><span>Expires</span><strong>{formatDate(quote.expiresAt)}</strong></div>
                      {quote.status === 'ACTIVE' ? <button type="button" className="primary-button" onClick={() => acceptQuotation(quote.id)}>Select this quote</button> : null}
                    </article>
                  )
                })}
              </div>
            </section>
          ))}
          {!quoteGroups.length ? <div className="empty-state"><strong>No quotations to compare</strong><p>Once providers respond to your requests, their quotations will appear here.</p><button type="button" className="small-button" onClick={() => setActiveView('requests')}>View my requests</button></div> : null}
        </div>
      </>
    )
  }

  function renderBookings() {
    const activeCount = bookings.filter((item) => !['COMPLETED', 'CANCELLED', 'DISPUTED'].includes(item.status)).length
    const completedCount = bookings.filter((item) => item.status === 'COMPLETED').length
    const filteredBookings = bookings.filter((item) => bookingFilter === 'ALL' || item.status === bookingFilter)
    return (
      <>
        <div className="dashboard-heading"><div><span className="section-kicker">{role === 'CUSTOMER' ? 'Customer workspace' : 'Provider workspace'}</span><h1>{role === 'CUSTOMER' ? 'Bookings' : 'My bookings'}</h1><p>Manage confirmed services and keep each other updated.</p></div></div>
        {message ? <p className="app-message">{message}</p> : null}
        <div className="metric-grid request-counts"><article className="metric-card"><span>Active bookings</span><strong>{activeCount}</strong></article><article className="metric-card"><span>Completed</span><strong>{completedCount}</strong></article><article className="metric-card"><span>Total bookings</span><strong>{bookings.length}</strong></article></div>
        <div className="filter-row">{[['ALL', 'All'], ['CONFIRMED', 'Confirmed'], ['SCHEDULED', 'Scheduled'], ['IN_PROGRESS', 'In progress'], ['COMPLETED', 'Completed']].map(([status, label]) => <button type="button" key={status} className={bookingFilter === status ? 'active' : ''} onClick={() => setBookingFilter(status)}>{label}</button>)}</div>
        <section className="panel table-panel">
          <div className="panel-heading"><div><span className="section-kicker">Service schedule</span><h2>{role === 'CUSTOMER' ? 'Your bookings' : 'Assigned jobs'}</h2></div></div>
          <div className="table-wrap"><table><thead><tr><th>Service</th><th>Location</th><th>Booking</th><th>Status</th><th>Actions</th></tr></thead><tbody>
            {filteredBookings.map((booking) => <tr key={booking.id}><td><strong>{booking.description}</strong><small>#{booking.id.slice(0, 8)}</small></td><td>{booking.area}</td><td>{formatDate(booking.preferredDateTime)}</td><td><span className={`status-badge ${statusClass(booking.status)}`}>{booking.status.replaceAll('_', ' ')}</span></td><td className="table-actions"><button type="button" className="link-button" onClick={() => { setActiveBookingId(booking.id); setActiveView('booking-detail') }}>View details</button><button type="button" className="link-button" onClick={() => { loadBookingMessages(booking.id); setActiveView('messages') }}>Message</button></td></tr>)}
          </tbody></table>
          {!filteredBookings.length ? <div className="empty-state"><strong>No bookings found</strong><p>Bookings appear after a quotation is accepted.</p></div> : null}
          </div>
        </section>
      </>
    )
  }

  function renderBookingDetail() {
    const booking = bookings.find((item) => item.id === activeBookingId) || bookings[0]
    if (!booking) return <div className="empty-state"><strong>Booking not found</strong><p>Choose a booking from your booking list.</p><button type="button" className="small-button" onClick={() => setActiveView('bookings')}>Back to bookings</button></div>
    const payment = payments.find((item) => item.bookingId === booking.id)
    const provider = providers.find((item) => item.id === booking.providerId)
    const steps = ['CONFIRMED', 'SCHEDULED', 'IN_PROGRESS', 'AWAITING_CUSTOMER_CONFIRMATION', 'COMPLETED']
    const currentStep = steps.indexOf(booking.status)
    return (
      <div className="booking-detail-layout">
        <section className="panel">
          <button type="button" className="back-link" onClick={() => setActiveView('bookings')}>← Back to bookings</button>
          <div className="dashboard-heading"><div><span className="section-kicker">Booking #{booking.id.slice(0, 8)}</span><h1>{booking.description}</h1><p>{booking.area} · {formatDate(booking.preferredDateTime)}</p></div><span className={`status-badge ${statusClass(booking.status)}`}>{booking.status.replaceAll('_', ' ')}</span></div>
          <div className="booking-timeline">{steps.map((step, index) => <div className={currentStep >= index ? 'complete' : ''} key={step}><span>{index + 1}</span><strong>{step.replaceAll('_', ' ').toLowerCase()}</strong></div>)}</div>
          <div className="booking-detail-actions">
            <button type="button" className="secondary-button" onClick={() => { loadBookingMessages(booking.id); setActiveView('messages') }}>Message provider</button>
            {role === 'PROVIDER' && booking.status === 'CONFIRMED' ? <button type="button" className="primary-button" onClick={() => updateBooking(booking.id, 'SCHEDULED')}>Mark scheduled</button> : null}
            {role === 'PROVIDER' && booking.status === 'SCHEDULED' ? <button type="button" className="primary-button" onClick={() => updateBooking(booking.id, 'IN_PROGRESS')}>Start work</button> : null}
            {role === 'PROVIDER' && booking.status === 'IN_PROGRESS' ? <button type="button" className="primary-button" onClick={() => updateBooking(booking.id, 'AWAITING_CUSTOMER_CONFIRMATION')}>Mark work complete</button> : null}
            {role === 'CUSTOMER' && booking.status === 'AWAITING_CUSTOMER_CONFIRMATION' ? <button type="button" className="primary-button" onClick={() => updateBooking(booking.id, 'COMPLETED')}>Confirm completion</button> : null}
            {role === 'CUSTOMER' && !['COMPLETED', 'CANCELLED', 'DISPUTED'].includes(booking.status) ? <button type="button" className="ghost-button" onClick={() => { setComplaintForm({ targetType: 'BOOKING', targetId: booking.id, reason: '' }); setActiveView('report') }}>Report an issue</button> : null}
            {role === 'CUSTOMER' && payment?.status !== 'PAID' && payment?.status !== 'REFUNDED' ? <button type="button" className="accent-button primary-button" onClick={() => payBooking(booking.id)}>Pay booking</button> : null}
            {role === 'CUSTOMER' && payment?.status === 'PAID' ? <button type="button" className="ghost-button" onClick={() => refundBooking(booking.id)}>Request refund</button> : null}
            {role === 'CUSTOMER' && booking.status === 'COMPLETED' ? <button type="button" className="secondary-button" onClick={() => setActiveView('reviews')}>Leave a review</button> : null}
          </div>
        </section>
        <aside className="panel booking-provider-panel"><div className="panel-heading"><div><span className="section-kicker">Service professional</span><h2>{provider?.businessName || 'Your provider'}</h2></div></div><p>{provider?.description || 'Your confirmed service provider'}</p><p>{provider?.serviceAreas?.join(', ') || booking.area}</p><button type="button" className="primary-button" onClick={() => { loadBookingMessages(booking.id); setActiveView('messages') }}>Open messages</button>{payment ? <div className="payment-summary"><span>Payment status</span><strong className={`status-badge ${statusClass(payment.status)}`}>{payment.status}</strong><span>{formatMoney(payment.amountLkr)}</span></div> : null}</aside>
      </div>
    )
  }

  function renderReviews() {
    if (role === 'PROVIDER') {
      return <section className="panel"><div className="panel-heading"><div><span className="section-kicker">Customer feedback</span><h2>Reviews</h2></div></div>{providerReviews.length ? providerReviews.map((review) => <article className="review-item" key={review.id}><strong className="review-stars">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</strong><p>{review.comment || 'Customer left a rating.'}</p><span>{formatDate(review.createdAt)}</span></article>) : <div className="empty-state"><strong>No reviews yet</strong><p>Customer reviews will appear here after completed bookings.</p></div>}</section>
    }
    const completedBookings = bookings.filter((booking) => booking.status === 'COMPLETED')
    return <><div className="dashboard-heading"><div><span className="section-kicker">Your feedback</span><h1>Leave a review</h1><p>Help other customers choose a trusted professional.</p></div></div>{message ? <p className="app-message">{message}</p> : null}<div className="list-stack">{completedBookings.map((booking) => {
      const review = reviewForm[booking.id] || {}
      return <section className="panel" key={booking.id}><div className="panel-heading"><div><span className="section-kicker">{booking.area}</span><h2>{booking.description}</h2></div></div><form className="review-form" onSubmit={(event) => submitReview(event, booking.id)}><label><span>Rating</span><select required value={review.rating || ''} onChange={(event) => setReviewForm({ ...reviewForm, [booking.id]: { ...review, rating: event.target.value } })}><option value="">Select stars</option>{[5, 4, 3, 2, 1].map((rating) => <option value={rating} key={rating}>{rating} stars</option>)}</select></label><label><span>Your review</span><input maxLength={2000} value={review.comment || ''} onChange={(event) => setReviewForm({ ...reviewForm, [booking.id]: { ...review, comment: event.target.value } })} placeholder="Share your experience" /></label><button type="submit" className="primary-button">Submit review</button></form></section>
    })}{!completedBookings.length ? <div className="empty-state"><strong>No completed bookings to review</strong><p>You can leave a review after a service is complete.</p></div> : null}</div></>
  }

  function renderProviderProfile() {
    const status = providerProfile?.verificationStatus
    const selectedProviderDistrict = districts.find((district) => district.name === providerProfileForm.location?.district)
    return (
      <div className="panel">
        <div className="panel-heading">
          <div><span className="section-kicker">Provider onboarding</span><h2>{providerProfile ? 'Your professional profile' : 'Set up your provider profile'}</h2></div>
          {status ? <span className={`status-badge ${statusClass(status)}`}>{status.replaceAll('_', ' ')}</span> : null}
        </div>
        {message ? <p className="app-message">{message}</p> : null}
        {status === 'PENDING' ? <p className="app-message">Your profile is awaiting admin verification. Matching customer requests become available after approval.</p> : null}
        {status === 'REJECTED' || status === 'CHANGES_REQUESTED' ? <p className="app-message">Please update your profile and save it again to resubmit for review.</p> : null}
        <form className="request-form provider-profile-form" onSubmit={saveProviderProfile}>
          <label><span>Business name</span><input required maxLength={160} value={providerProfileForm.businessName} onChange={(e) => setProviderProfileForm({ ...providerProfileForm, businessName: e.target.value })} /></label>
          <label><span>Years of experience</span><input type="number" min="0" max="100" value={providerProfileForm.yearsExperience} onChange={(e) => setProviderProfileForm({ ...providerProfileForm, yearsExperience: e.target.value })} /></label>
          <label className="full-field"><span>Professional description</span><textarea required maxLength={3000} value={providerProfileForm.description} onChange={(e) => setProviderProfileForm({ ...providerProfileForm, description: e.target.value })} /></label>
          <fieldset className="category-options full-field">
            <legend>Services you provide</legend>
            <div>{services.map((service) => (
              <label key={service.id}><input type="checkbox" checked={providerProfileForm.categoryIds.includes(service.id)} onChange={(event) => setProviderProfileForm({
                ...providerProfileForm,
                categoryIds: event.target.checked
                  ? [...providerProfileForm.categoryIds, service.id]
                  : providerProfileForm.categoryIds.filter((id) => id !== service.id),
              })} /><span>{service.name}</span></label>
            ))}</div>
          </fieldset>
          <fieldset className="category-options full-field">
            <legend>Districts you serve</legend>
            <p className="location-picker-status">Requests are matched when the customer selects the same district as your profile and requests a service you offer.</p>
            {locationOptionsError ? <p className="app-message">{locationOptionsError}</p> : null}
            <div>{districts.map((district) => (
              <label key={district.name}>
                <input
                  type="checkbox"
                  checked={providerProfileForm.serviceAreas.some((area) => areaMatchesDistrict(area, district))}
                  onChange={(event) => setProviderProfileForm((current) => {
                    const remaining = current.serviceAreas.filter((area) => !areaMatchesDistrict(area, district))
                    return {
                      ...current,
                      serviceAreas: event.target.checked ? [...remaining, district.name] : remaining,
                    }
                  })}
                />
                <span>{district.name}</span>
              </label>
            ))}</div>
          </fieldset>
          <div className="full-field location-picker-field">
            <div><strong>Your service district</strong><p>Customers’ requests in the same district and your selected service categories are shown to you.</p></div>
            <label><span>District</span><select required value={providerProfileForm.location?.district || ''} onChange={(event) => setProviderProfileForm((current) => ({ ...current, location: { district: event.target.value, city: '' } }))}><option value="">Choose a district</option>{districts.map((district) => <option value={district.name} key={district.name}>{district.name}</option>)}</select></label>
            <label><span>City or town</span><select required disabled={!selectedProviderDistrict} value={providerProfileForm.location?.city || ''} onChange={(event) => setProviderProfileForm((current) => ({ ...current, location: { ...current.location, city: event.target.value } }))}><option value="">Choose a city or town</option>{(selectedProviderDistrict?.cities || []).map((city) => <option value={city} key={city}>{city}</option>)}{selectedProviderDistrict ? <option value="Other">Other / not listed</option> : null}</select></label>
          </div>
          <label><span>Indicative minimum price (LKR)</span><input type="number" min="0" value={providerProfileForm.indicativePriceFromLkr} onChange={(e) => setProviderProfileForm({ ...providerProfileForm, indicativePriceFromLkr: e.target.value })} /></label>
          <label><span>Indicative maximum price (LKR)</span><input type="number" min="0" value={providerProfileForm.indicativePriceToLkr} onChange={(e) => setProviderProfileForm({ ...providerProfileForm, indicativePriceToLkr: e.target.value })} /></label>
          <label className="upload-field"><span>Portfolio photos (JPG/PNG, up to 5 MB)</span><input type="file" accept="image/jpeg,image/png" multiple disabled={uploadingProviderFiles} onChange={(event) => uploadProviderFiles(event, 'portfolio')} /><small>{providerProfileForm.portfolioUrls.length} portfolio item(s)</small></label>
          <label className="upload-field"><span>Verification evidence (JPG, PNG, or PDF)</span><input type="file" accept="image/jpeg,image/png,application/pdf" multiple disabled={uploadingProviderFiles} onChange={(event) => uploadProviderFiles(event, 'verification')} /><small>{uploadingProviderFiles ? 'Uploading...' : `${providerProfileForm.verificationEvidenceUrls.length} document(s) attached`}</small></label>
          <button type="submit" className="primary-button">{providerProfile ? 'Save profile' : 'Submit for verification'}</button>
        </form>
      </div>
    )
  }

  function renderProvider() {
    return (
      <div className="workspace-grid">
        <section className="panel">
          <div className="panel-heading"><div><span className="section-kicker">Marketplace</span><h2>Available service requests</h2></div></div>
          {message ? <p className="app-message">{message}</p> : null}
          {!providerProfile ? <div className="empty-state"><strong>Finish your provider profile first</strong><p>Complete your profile and wait for admin approval to access matching requests.</p><button type="button" className="small-button" onClick={() => setActiveView('profile')}>Set up profile</button></div> : null}
          {providerProfile && providerProfile.verificationStatus !== 'APPROVED' ? <div className="empty-state"><strong>Profile {providerProfile.verificationStatus.toLowerCase().replaceAll('_', ' ')}</strong><p>Job requests are available after an administrator approves your provider profile.</p></div> : null}
          <div className="list-stack">
            {providerRequests.map((request) => (
              <article className="list-card" key={request.id}><div className="list-card-main"><span className={`status-badge ${statusClass(request.status)}`}>{request.status}</span><h3>{request.description}</h3><p>{request.location ? `${request.location.city}, ${request.location.district}` : request.area} · {formatDate(request.preferredDateTime)}</p>{renderRequestPhotoGallery(request.photoUrls, 'Customer problem')}</div><button type="button" className="small-button" onClick={() => { setQuoteModal(request); setQuoteForm({ priceLkr: '', workScope: '', proposedDateTime: '', expiresAt: '', notes: '' }) }}>Submit quotation</button></article>
            ))}
            {!providerRequests.length ? <div className="empty-state"><strong>No matching requests</strong><p>Approved providers only see requests in their category and service areas.</p></div> : null}
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><span className="section-kicker">My activity</span><h2>Submitted quotations</h2></div></div>
          <div className="list-stack">
            {providerQuotations.map((quote) => <article className="list-card" key={quote.id}><div className="list-card-main"><span className={`status-badge ${statusClass(quote.status)}`}>{quote.status}</span><h3>{formatMoney(quote.priceLkr)}</h3><p>{quote.workScope}</p></div></article>)}
            {!providerQuotations.length ? <div className="empty-state"><strong>No quotations submitted</strong><p>Your quotes will appear here.</p></div> : null}
          </div>
        </section>
      </div>
    )
  }

  function renderPayments() {
    return (
      <>
        <div className="dashboard-heading"><div><span className="section-kicker">Transactions</span><h1>Payment history</h1><p>Review payment status and open receipts for completed transactions.</p></div></div>
        {message ? <p className="app-message">{message}</p> : null}
        <section className="panel table-panel"><div className="panel-heading"><div><span className="section-kicker">Transactions</span><h2>All payments</h2></div></div>
          <div className="table-wrap"><table><thead><tr><th>Payment</th><th>Booking</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th><th>Receipt</th></tr></thead><tbody>
            {payments.map((payment) => <tr key={payment.id}><td>#{payment.id.slice(0, 8)}</td><td>#{(payment.bookingId || '').slice(0, 8)}</td><td>{formatMoney(payment.amountLkr)}</td><td>{payment.method || '-'}</td><td><span className={`status-badge ${statusClass(payment.status)}`}>{payment.status}</span></td><td>{formatDate(payment.createdAt)}</td><td>{payment.status === 'PAID' ? <button type="button" className="link-button" onClick={() => openReceipt(payment.id)}>View receipt</button> : payment.status === 'FAILED' && role === 'CUSTOMER' ? <button type="button" className="link-button" onClick={() => payBooking(payment.bookingId)}>Try again</button> : '-'}</td></tr>)}
          </tbody></table>
          {!payments.length ? <div className="empty-state"><strong>No payment history</strong><p>Transactions appear after a booking is paid.</p></div> : null}
          {receiptError ? <p className="auth-error">{receiptError}</p> : null}
        </div></section>
      </>
    )
  }

  function renderFavourites() {
    return (
      <>
        <div className="dashboard-heading"><div><span className="section-kicker">Saved professionals</span><h1>Favourite providers</h1><p>Keep trusted professionals close for your next home project.</p></div></div>
        {message ? <p className="app-message">{message}</p> : null}
        <div className="provider-grid account-provider-grid">{favourites.map((provider, index) => <article className="provider-card" key={provider.id}><div className={`provider-avatar tone-${index % 5}`}>{provider.businessName?.slice(0, 2).toUpperCase() || 'HF'}</div><div className="provider-info"><span className="verified-label">✓ Verified</span><h3>{provider.businessName}</h3><p>{provider.description}</p></div><div className="provider-meta"><strong>{provider.serviceAreas?.join(', ')}</strong><span>{providerRatingLabel(provider)}</span></div><div className="provider-card-actions"><button type="button" className="primary-button" onClick={() => { setRequestForm({ ...requestForm, categoryId: provider.categoryIds?.[0] || '' }); setRequestStep(1); setActiveView('new-request') }}>Request service</button><button type="button" className="ghost-button" onClick={() => toggleFavourite(provider.id, true)}>Remove</button></div></article>)}</div>
        {!favourites.length ? <div className="empty-state"><strong>No favourites saved</strong><p>Browse verified professionals and save the ones you would like to work with again.</p><button type="button" className="small-button" onClick={() => { setPublicResults(providers); setActiveView('discover') }}>Browse professionals</button></div> : null}
      </>
    )
  }

  function renderServiceHistory() {
    const history = bookings.filter((booking) => ['COMPLETED', 'CANCELLED', 'DISPUTED'].includes(booking.status))
    return <><div className="dashboard-heading"><div><span className="section-kicker">Your services</span><h1>Service history</h1><p>Previously completed, cancelled, and disputed work.</p></div></div><section className="panel table-panel"><div className="table-wrap"><table><thead><tr><th>Service</th><th>Area</th><th>Completed</th><th>Provider</th><th>Status</th><th></th></tr></thead><tbody>{history.map((booking) => <tr key={booking.id}><td>{booking.description}</td><td>{booking.area}</td><td>{formatDate(booking.updatedAt || booking.preferredDateTime)}</td><td>{providers.find((item) => item.id === booking.providerId)?.businessName || 'HomeFix provider'}</td><td><span className={`status-badge ${statusClass(booking.status)}`}>{booking.status}</span></td><td><button type="button" className="link-button" onClick={() => { setActiveBookingId(booking.id); setActiveView('booking-detail') }}>View</button></td></tr>)}</tbody></table>{!history.length ? <div className="empty-state"><strong>No service history yet</strong><p>Completed services will appear here.</p></div> : null}</div></section></>
  }

  function renderIssueReport() {
    const targetBookings = bookings
    return <><div className="dashboard-heading"><div><span className="section-kicker">HomeFix support</span><h1>Report an issue</h1><p>Tell us what happened and our support team will review it.</p></div></div>{message ? <p className="app-message">{message}</p> : null}<div className="workspace-grid"><section className="panel"><div className="panel-heading"><div><span className="section-kicker">New report</span><h2>Share the details</h2></div></div><form className="request-form" onSubmit={submitComplaint}><label><span>Issue relates to</span><select value={complaintForm.targetType} onChange={(event) => setComplaintForm({ ...complaintForm, targetType: event.target.value, targetId: event.target.value === 'ACCOUNT' ? session?.user?.id || '' : '' })}><option value="BOOKING">A booking</option><option value="ACCOUNT">My account</option></select></label>{complaintForm.targetType === 'BOOKING' ? <label><span>Booking</span><select required value={complaintForm.targetId} onChange={(event) => setComplaintForm({ ...complaintForm, targetId: event.target.value })}><option value="">Select a booking</option>{targetBookings.map((booking) => <option value={booking.id} key={booking.id}>{booking.description} · {booking.id.slice(0, 8)}</option>)}</select></label> : <label><span>Account reference</span><input required value={complaintForm.targetId} onChange={(event) => setComplaintForm({ ...complaintForm, targetId: event.target.value })} /></label>}<label className="full-field"><span>What happened?</span><textarea required maxLength={2000} value={complaintForm.reason} onChange={(event) => setComplaintForm({ ...complaintForm, reason: event.target.value })} placeholder="Include relevant dates and details." /></label><button className="primary-button" type="submit">Submit report</button></form></section><section className="panel"><div className="panel-heading"><div><span className="section-kicker">Previous reports</span><h2>My reports</h2></div></div><div className="list-stack">{userComplaints.map((complaint) => <article className="list-card" key={complaint.id}><div className="list-card-main"><span className={`status-badge ${statusClass(complaint.status)}`}>{complaint.status}</span><h3>{complaint.reason}</h3><p>{complaint.targetType} · {formatDate(complaint.createdAt)}</p>{complaint.outcome ? <small>{complaint.outcome}</small> : null}</div></article>)}{!userComplaints.length ? <div className="empty-state"><strong>No reports submitted</strong><p>Your support history will appear here.</p></div> : null}</div></section></div></>
  }

  function renderProfileSettings() {
    const savedLocations = session?.user?.savedLocations || []
    return <><div className="dashboard-heading"><div><span className="section-kicker">Account</span><h1>Profile & settings</h1><p>Manage your contact details and saved service locations.</p></div></div>{message ? <p className="app-message">{message}</p> : null}<div className="workspace-grid"><section className="panel"><div className="panel-heading"><div><span className="section-kicker">Personal details</span><h2>Your profile</h2></div></div><form className="request-form" onSubmit={saveAccountProfile}><label><span>Full name</span><input required maxLength={120} value={profileForm.displayName} onChange={(event) => setProfileForm({ ...profileForm, displayName: event.target.value })} /></label><label><span>Phone number</span><input maxLength={40} value={profileForm.phoneNumber} onChange={(event) => setProfileForm({ ...profileForm, phoneNumber: event.target.value })} /></label><label><span>Email address</span><input value={session?.user?.email || ''} disabled /></label><button type="submit" className="primary-button">Save profile</button><div className="saved-locations full-field"><h3>Saved locations</h3>{savedLocations.map((location, index) => <p key={`${location.label}-${index}`}><strong>{location.label}</strong> · {location.address}, {location.area}</p>)}<div className="saved-location-form"><input aria-label="Location label" placeholder="Label (e.g. Home)" value={savedLocationDraft.label} onChange={(event) => setSavedLocationDraft({ ...savedLocationDraft, label: event.target.value })} /><input aria-label="Location area" placeholder="Area" value={savedLocationDraft.area} onChange={(event) => setSavedLocationDraft({ ...savedLocationDraft, area: event.target.value })} /><input aria-label="Location address" placeholder="Street address" value={savedLocationDraft.address} onChange={(event) => setSavedLocationDraft({ ...savedLocationDraft, address: event.target.value })} /><small>Complete all three fields, then save your profile to add this location.</small></div></div></form></section><section className="panel"><div className="panel-heading"><div><span className="section-kicker">Privacy & account</span><h2>Account details</h2></div></div><p>Your email address is used for sign-in and cannot be changed here. Payment card details are handled by the payment provider and are not stored in HomeFix.</p><button type="button" className="ghost-button" onClick={() => openAuth('forgot')}>Reset password</button></section></div></>
  }

  function renderNotifications() {
    return <><div className="dashboard-heading"><div><span className="section-kicker">Updates</span><h1>Notifications</h1><p>Booking, quotation, and account updates.</p></div></div><div className="list-stack">{notifications.map((notification) => <article className={`notification-card ${notification.readAt ? 'read' : ''}`} key={notification.id}><div><strong>{notification.title}</strong><p>{notification.message}</p><small>{formatDate(notification.createdAt)}</small></div>{!notification.readAt ? <button type="button" className="link-button" onClick={() => markNotificationRead(notification.id)}>Mark as read</button> : <span className="status-badge">Read</span>}</article>)}{!notifications.length ? <div className="empty-state"><strong>You are all caught up</strong><p>New updates will appear here.</p></div> : null}</div></>
  }

  function renderMessages() {
    const selectedBooking = bookings.find((booking) => booking.id === activeBookingId)
    return <><div className="dashboard-heading"><div><span className="section-kicker">Booking communication</span><h1>Messages</h1><p>Keep service conversations attached to the relevant booking.</p></div></div>{message ? <p className="app-message">{message}</p> : null}<div className="chat-layout"><aside className="panel chat-bookings"><h2>Your bookings</h2>{bookings.map((booking) => <button type="button" className={booking.id === activeBookingId ? 'active' : ''} key={booking.id} onClick={() => loadBookingMessages(booking.id)}><strong>{booking.description}</strong><span>{booking.area} · {booking.status.replaceAll('_', ' ')}</span></button>)}</aside><section className="panel chat-panel">{selectedBooking ? <><div className="chat-header"><div><strong>{selectedBooking.description}</strong><span>Booking #{selectedBooking.id.slice(0, 8)}</span></div><span className={`status-badge ${statusClass(selectedBooking.status)}`}>{selectedBooking.status}</span></div><div className="chat-messages">{bookingMessages.map((chatMessage) => <article className={chatMessage.senderId === session?.user?.id ? 'chat-message own' : 'chat-message'} key={chatMessage.id}><p>{chatMessage.content}</p><small>{chatMessage.senderRole} · {formatDate(chatMessage.createdAt)}</small></article>)}{!bookingMessages.length ? <div className="empty-state"><strong>No messages yet</strong><p>Start the conversation with your service partner.</p></div> : null}</div><form className="chat-compose" onSubmit={sendBookingMessage}><input required maxLength={2000} value={messageDraft} onChange={(event) => setMessageDraft(event.target.value)} placeholder="Write a message..." /><button className="primary-button" type="submit">Send</button></form></> : <div className="empty-state"><strong>Select a booking</strong><p>Choose a booking to view its conversation.</p></div>}</section></div></>
  }

  function renderAvailability() {
    const activeBookings = bookings.filter((booking) => !['COMPLETED', 'CANCELLED', 'DISPUTED'].includes(booking.status))
    return <><div className="dashboard-heading"><div><span className="section-kicker">Provider workspace</span><h1>Availability & schedule</h1><p>Review upcoming work and update your availability note.</p></div></div>{message ? <p className="app-message">{message}</p> : null}<section className="panel"><div className="panel-heading"><div><span className="section-kicker">Public availability</span><h2>Availability note</h2></div></div><form className="availability-form" onSubmit={saveProviderProfile}><input maxLength={300} value={providerProfileForm.availabilityNote} onChange={(event) => setProviderProfileForm({ ...providerProfileForm, availabilityNote: event.target.value })} placeholder="e.g. Weekdays after 3 PM, weekends available" /><button className="primary-button" type="submit">Save availability</button></form></section><section className="panel schedule-panel"><div className="panel-heading"><div><span className="section-kicker">Upcoming work</span><h2>Booking schedule</h2></div></div>{activeBookings.length ? activeBookings.map((booking) => <article className="schedule-row" key={booking.id}><strong>{formatDate(booking.preferredDateTime)}</strong><div><h3>{booking.description}</h3><span>{booking.area} · {booking.status.replaceAll('_', ' ')}</span></div><button type="button" className="link-button" onClick={() => { setActiveBookingId(booking.id); setActiveView('booking-detail') }}>View job</button></article>) : <div className="empty-state"><strong>No upcoming bookings</strong><p>Confirmed work will appear in your schedule.</p></div>}</section></>
  }

  function renderVerification() {
    return <><div className="dashboard-heading"><div><span className="section-kicker">Provider onboarding</span><h1>Verification</h1><p>Submit your profile and supporting documents for review.</p></div><span className={`status-badge ${statusClass(providerProfile?.verificationStatus || 'PENDING')}`}>{(providerProfile?.verificationStatus || 'PROFILE REQUIRED').replaceAll('_', ' ')}</span></div>{message ? <p className="app-message">{message}</p> : null}<section className="panel"><div className="panel-heading"><div><span className="section-kicker">Application status</span><h2>{providerProfile?.businessName || 'Provider profile not submitted'}</h2></div></div><p>{providerProfile?.verificationDecisionReason || 'Complete your professional profile and attach verification evidence to apply.'}</p><div className="verification-documents"><h3>Submitted evidence</h3>{providerProfile?.verificationEvidenceUrls?.length ? providerProfile.verificationEvidenceUrls.map((url) => <p key={url}>Document uploaded · {url.slice(-8)}</p>) : <p>No evidence documents attached yet.</p>}</div><button type="button" className="primary-button" onClick={() => setActiveView('profile')}>{providerProfile ? 'Update profile and evidence' : 'Create provider profile'}</button></section></>
  }

  function renderDiscover() {
    return (
      <>
        <div className="dashboard-heading"><div><span className="section-kicker">HomeFix marketplace</span><h1>Find a professional</h1><p>Search verified home service providers by service and area.</p></div></div>
        <section className="panel">
          <form className="provider-search-form" onSubmit={(event) => runProviderSearch(event, publicQuery, 'account')}>
            <label><span>Service</span><select value={publicQuery.categoryId} onChange={(event) => setPublicQuery({ ...publicQuery, categoryId: event.target.value })}><option value="">All services</option>{services.map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label>
            <label><span>Area</span><input value={publicQuery.area} onChange={(event) => setPublicQuery({ ...publicQuery, area: event.target.value })} placeholder="e.g. Colombo 05" /></label>
            <label><span>Sort by</span><select value={publicQuery.sort} onChange={(event) => setPublicQuery({ ...publicQuery, sort: event.target.value })}><option value="rating">Top rated</option><option value="price">Price</option></select></label>
            <button type="submit" className="primary-button" disabled={publicLoading}>{publicLoading ? 'Searching...' : 'Search professionals'}</button>
          </form>
          {publicError ? <p className="auth-error">{publicError}</p> : null}
        </section>
        <div className="provider-grid account-provider-grid">
          {publicResults.map((provider, index) => <article className="provider-card" key={provider.id}>
            <div className={`provider-avatar tone-${index % 5}`}>{provider.businessName?.slice(0, 2).toUpperCase() || 'HF'}</div>
            <div className="provider-info"><span className="verified-label">✓ Verified</span><h3>{provider.businessName}</h3><p>{provider.description}</p></div>
            <div className="provider-meta"><strong>{provider.serviceAreas?.join(', ') || 'Service areas available'}</strong><span>{providerRatingLabel(provider)}</span></div>
            <div className="provider-card-actions"><button type="button" className="primary-button" onClick={() => { setRequestForm({ ...requestForm, categoryId: publicQuery.categoryId || provider.categoryIds?.[0] || '' }); setRequestStep(1); setActiveView('new-request') }}>Request service</button><button type="button" className="ghost-button" onClick={() => toggleFavourite(provider.id, favourites.some((item) => item.id === provider.id))}>{favourites.some((item) => item.id === provider.id) ? 'Remove favourite' : 'Save favourite'}</button></div>
          </article>)}
        </div>
        {!publicResults.length && !publicLoading ? <div className="empty-state"><strong>Search for a professional</strong><p>Choose a service or enter your area to see approved providers.</p></div> : null}
      </>
    )
  }

  function renderAdmin() {
    const dashboard = adminData.dashboard || {}
    const filteredRequests = adminData.requests.filter((item) =>
      (adminStatusFilter === 'ALL' || item.status === adminStatusFilter) &&
      `${item.description} ${item.area} ${item.id}`.toLowerCase().includes(adminSearch.toLowerCase()),
    )
    const filteredUsers = adminData.users.filter((item) =>
      `${item.email} ${item.displayName} ${item.role} ${item.accountStatus}`.toLowerCase().includes(adminSearch.toLowerCase()),
    )
    const filteredBookings = adminData.bookings.filter((item) =>
      (adminStatusFilter === 'ALL' || (item.booking?.status || item.status) === adminStatusFilter) &&
      `${item.description} ${item.area} ${item.id}`.toLowerCase().includes(adminSearch.toLowerCase()),
    )
    const filteredComplaints = adminData.complaints.filter((item) =>
      (adminStatusFilter === 'ALL' || item.status === adminStatusFilter) &&
      `${item.reason} ${item.targetType} ${item.id}`.toLowerCase().includes(adminSearch.toLowerCase()),
    )

    return (
      <div className="panel">
        <div className="panel-heading"><div><span className="section-kicker">Administration</span><h2>{({
          overview: 'Admin dashboard',
          providers: 'Provider verification queue',
          requests: 'Requests & bookings',
          bookings: 'Requests & bookings',
          complaints: 'Complaints',
          categories: 'Service categories',
          users: 'Users & account actions',
          reviews: 'Review moderation',
          audit: 'Audit log',
        })[activeView] || 'Admin dashboard'}</h2></div></div>
        {message ? <p className="app-message">{message}</p> : null}
        {activeView === 'overview' ? <div className="metric-grid">
          {[['Total users', dashboard.userCount], ['Pending verification', dashboard.pendingVerifications], ['Open complaints', dashboard.complaintCount], ['Completed jobs', dashboard.completedJobs]].map(([label, value]) => <article className="metric-card" key={label}><span>{label}</span><strong>{value || 0}</strong></article>)}
        </div> : null}
        {activeView === 'overview' ? <div className="admin-columns">
          <section className="admin-subpanel"><div className="panel-heading"><div><span className="section-kicker">Platform activity</span><h3>Recent requests</h3></div><button type="button" className="link-button" onClick={() => setActiveView('requests')}>View all</button></div><div className="table-wrap"><table><thead><tr><th>Request</th><th>Area</th><th>Status</th></tr></thead><tbody>{adminData.requests.slice(0, 6).map((item) => <tr key={item.id}><td>{item.description}</td><td>{item.area}</td><td><span className={`status-badge ${statusClass(item.status)}`}>{item.status}</span></td></tr>)}</tbody></table></div></section>
          <section className="admin-subpanel"><div className="panel-heading"><div><span className="section-kicker">Needs attention</span><h3>Provider applications</h3></div><button type="button" className="link-button" onClick={() => setActiveView('providers')}>Review</button></div><div className="list-stack">{adminData.providers.slice(0, 5).map((provider) => <article className="overview-row" key={provider.id}><div><strong>{provider.businessName}</strong><span>Application pending review</span></div><span className="status-badge pending">Pending</span></article>)}{!adminData.providers.length ? <p>No pending provider applications.</p> : null}{adminData.complaints.filter((item) => item.status === 'OPEN').slice(0, 3).map((item) => <article className="overview-row" key={item.id}><div><strong>{item.targetType} complaint</strong><span>{item.reason}</span></div><button type="button" className="link-button" onClick={() => setActiveView('complaints')}>Open</button></article>)}</div></section>
        </div> : null}
        {activeView === 'providers' ? <div className="list-stack">
          {adminData.providers.map((provider) => (
            <article className="verification-card" key={provider.id}>
              <div><span className={`status-badge ${statusClass(provider.verificationStatus)}`}>{provider.verificationStatus}</span><h3>{provider.businessName}</h3><p>{provider.description}</p><small>{provider.categoryIds?.join(', ')} · {provider.serviceAreas?.join(', ')}</small></div>
              <div className="booking-actions"><button type="button" className="small-button" onClick={() => decideProvider(provider.id, 'APPROVED')}>Approve</button><button type="button" className="ghost-button" onClick={() => decideProvider(provider.id, 'CHANGES_REQUESTED')}>Request changes</button><button type="button" className="ghost-button" onClick={() => decideProvider(provider.id, 'REJECTED')}>Reject</button></div>
            </article>
          ))}
          {!adminData.providers.length ? <div className="empty-state"><strong>No pending provider profiles</strong><p>New provider applications will appear here.</p></div> : null}
        </div> : null}
        {['requests', 'bookings', 'users', 'complaints'].includes(activeView) ? <div className="admin-filters"><input aria-label="Search records" value={adminSearch} onChange={(event) => setAdminSearch(event.target.value)} placeholder="Search records..." />{['requests', 'bookings', 'complaints'].includes(activeView) ? <select aria-label="Filter by status" value={adminStatusFilter} onChange={(event) => setAdminStatusFilter(event.target.value)}><option value="ALL">All statuses</option>{(activeView === 'requests' ? ['OPEN', 'QUOTED', 'BOOKED', 'CANCELLED', 'EXPIRED'] : activeView === 'complaints' ? ['OPEN', 'INVESTIGATING', 'RESOLVED', 'DISMISSED'] : ['CONFIRMED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'DISPUTED']).map((status) => <option value={status} key={status}>{status.replaceAll('_', ' ')}</option>)}</select> : null}</div> : null}
        {activeView === 'requests' ? <div className="table-wrap admin-table"><table><thead><tr><th>Request</th><th>Area</th><th>Preferred date</th><th>Customer</th><th>Status</th></tr></thead><tbody>{filteredRequests.map((item) => <tr key={item.id}><td>{item.description}</td><td>{item.area}</td><td>{formatDate(item.preferredDateTime)}</td><td>{item.customerId}</td><td><span className={`status-badge ${statusClass(item.status)}`}>{item.status}</span></td></tr>)}</tbody></table>{!filteredRequests.length ? <div className="empty-state">No matching requests.</div> : null}</div> : null}
        {activeView === 'bookings' ? <div className="table-wrap admin-table"><table><thead><tr><th>Service</th><th>Area</th><th>Customer</th><th>Provider</th><th>Status</th></tr></thead><tbody>{filteredBookings.map((item) => <tr key={item.id}><td>{item.description}</td><td>{item.area}</td><td>{item.booking?.customerId || item.customerId}</td><td>{item.booking?.providerId || item.providerId}</td><td><span className={`status-badge ${statusClass(item.booking?.status || item.status)}`}>{item.booking?.status || item.status}</span></td></tr>)}</tbody></table>{!filteredBookings.length ? <div className="empty-state">No matching bookings.</div> : null}</div> : null}
        {activeView === 'users' ? <div className="list-stack admin-user-list">{filteredUsers.map((user) => <article className="admin-user-row" key={user.id}><div><strong>{user.displayName || user.email}</strong><span>{user.email} · {user.role}</span><span className={`status-badge ${statusClass(user.accountStatus)}`}>{user.accountStatus}</span></div><label><span>Moderation reason</span><input value={adminActionReasons[user.id] || ''} onChange={(event) => setAdminActionReasons({ ...adminActionReasons, [user.id]: event.target.value })} placeholder="Required for account action" /></label><div className="booking-actions"><button type="button" className="small-button" onClick={() => moderateUser(user.id, 'ACTIVE')}>Activate</button><button type="button" className="ghost-button" onClick={() => moderateUser(user.id, 'WARNED')}>Warn</button><button type="button" className="ghost-button" onClick={() => moderateUser(user.id, 'SUSPENDED')}>Suspend</button></div></article>)}{!filteredUsers.length ? <div className="empty-state">No matching users.</div> : null}</div> : null}
        {activeView === 'complaints' ? <div className="list-stack">{filteredComplaints.map((item) => <article className="complaint-admin-card" key={item.id}><div className="complaint-summary"><span className={`status-badge ${statusClass(item.status)}`}>{item.status}</span><h3>{item.targetType} · #{item.targetId.slice(0, 8)}</h3><p>{item.reason}</p><small>Reported {formatDate(item.createdAt)} · User {item.reporterId}</small></div><label><span>Case notes</span><textarea value={adminComplaintNotes[item.id] || ''} onChange={(event) => setAdminComplaintNotes({ ...adminComplaintNotes, [item.id]: event.target.value })} placeholder="Investigation notes are required" /></label><label><span>Outcome</span><input value={adminComplaintOutcomes[item.id] || item.outcome || ''} onChange={(event) => setAdminComplaintOutcomes({ ...adminComplaintOutcomes, [item.id]: event.target.value })} placeholder="Decision summary" /></label><div className="booking-actions"><button type="button" className="small-button" onClick={() => moderateComplaint(item.id, 'INVESTIGATING')}>Investigate</button><button type="button" className="small-button" onClick={() => moderateComplaint(item.id, 'RESOLVED')}>Resolve</button><button type="button" className="ghost-button" onClick={() => moderateComplaint(item.id, 'DISMISSED')}>Dismiss</button></div></article>)}{!filteredComplaints.length ? <div className="empty-state">No complaints match this filter.</div> : null}</div> : null}
        {activeView === 'categories' ? <><form className="category-create-form" onSubmit={createServiceCategory}><input required value={adminCategoryForm.name} onChange={(event) => setAdminCategoryForm({ ...adminCategoryForm, name: event.target.value, slug: event.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-') })} placeholder="Category name" /><input required value={adminCategoryForm.slug} onChange={(event) => setAdminCategoryForm({ ...adminCategoryForm, slug: event.target.value })} placeholder="URL slug" /><input value={adminCategoryForm.description} onChange={(event) => setAdminCategoryForm({ ...adminCategoryForm, description: event.target.value })} placeholder="Description" /><button className="primary-button" type="submit">Add category</button></form><div className="table-wrap"><table><thead><tr><th>Service</th><th>Slug</th><th>Description</th><th>Status</th><th></th></tr></thead><tbody>{services.map((service) => <tr key={service.id}><td>{service.name}</td><td>{service.slug}</td><td>{service.description}</td><td>{service.active ? 'Active' : 'Inactive'}</td><td><button type="button" className="link-button" onClick={() => setServiceCategoryActive(service, !service.active)}>{service.active ? 'Disable' : 'Enable'}</button></td></tr>)}</tbody></table></div></> : null}
        {activeView === 'reviews' ? <div className="list-stack">{adminData.reviews.map((review) => <article className="review-moderation-card" key={review.id}><div><strong>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</strong><p>{review.comment || 'Rating only'}</p><small>Booking {review.bookingId} · Provider {review.providerId} · {formatDate(review.createdAt)}</small></div><label><span>Moderation reason</span><input value={reviewModerationReasons[review.id] || ''} onChange={(event) => setReviewModerationReasons({ ...reviewModerationReasons, [review.id]: event.target.value })} placeholder="Required" /></label><button type="button" className={review.visible === false ? 'small-button' : 'ghost-button'} onClick={() => setReviewVisibility(review.id, review.visible === false)}>{review.visible === false ? 'Publish' : 'Hide'}</button></article>)}{!adminData.reviews.length ? <div className="empty-state">No reviews to moderate.</div> : null}</div> : null}
        {activeView === 'audit' ? <div className="table-wrap"><table><thead><tr><th>Time</th><th>Action</th><th>Actor</th><th>Target</th><th>Reason</th></tr></thead><tbody>{adminData.audit.map((entry) => <tr key={entry.id}><td>{formatDate(entry.occurredAt)}</td><td>{entry.action}</td><td>{entry.actorId}</td><td>{entry.targetType} · {entry.targetId}</td><td>{entry.reason || '-'}</td></tr>)}</tbody></table>{!adminData.audit.length ? <div className="empty-state">No audit entries.</div> : null}</div> : null}
      </div>
    )
  }

  function renderApp() {
    const navItems = role === 'CUSTOMER'
      ? [['overview', 'Dashboard', '⌂'], ['new-request', 'Request a service', '+'], ['discover', 'Find professionals', '⌕'], ['requests', 'My requests', '▤'], ['quotes', 'Quotations', '◫'], ['bookings', 'Bookings', '▦'], ['messages', 'Messages', '✉'], ['favourites', 'Favourites', '♡'], ['history', 'Service history', '◷'], ['payments', 'Payments', '¤'], ['report', 'Report an issue', '!'], ['notifications', 'Notifications', '●'], ['profile-settings', 'Profile & settings', '⚙']]
      : role === 'PROVIDER'
        ? [['overview', 'Dashboard', '⌂'], ['jobs', 'Job requests', '▤'], ['bookings', 'Bookings', '▦'], ['messages', 'Messages', '✉'], ['availability', 'Availability & schedule', '◷'], ['reviews', 'Customer reviews', '★'], ['profile', 'Profile & portfolio', '◉'], ['verification', 'Verification', '✓'], ['payments', 'Payments', '¤'], ['notifications', 'Notifications', '●']]
        : [['overview', 'Dashboard', '⌂'], ['providers', 'Verify providers', '✓'], ['requests', 'Requests', '▤'], ['bookings', 'Bookings', '▦'], ['complaints', 'Complaints', '!'], ['categories', 'Service categories', '◈'], ['users', 'Users', '♙'], ['reviews', 'Reviews', '★'], ['audit', 'Audit log', '◷']]
    return (
      <div className="app-shell">
        <aside className="sidebar">
          <button type="button" className="brand-button" onClick={() => setActiveView('overview')}><span className="brand-mark">H</span><span>HomeFix</span></button>
          <nav className="sidebar-nav" aria-label="Account navigation">
            <span className="sidebar-section-label">WORKSPACE</span>
            {navItems.map(([view, label, icon]) => <button type="button" key={view} className={activeView === view ? 'active' : ''} onClick={() => setActiveView(view)}><span className="nav-icon" aria-hidden="true">{icon}</span><span>{label}</span></button>)}
          </nav>
          <div className="sidebar-account"><span className="account-avatar">{(session?.user?.displayName || session?.user?.email || 'U').slice(0, 2).toUpperCase()}</span><div><span>{session?.user?.displayName || session?.user?.email}</span><small>{role}</small></div><button type="button" onClick={logout}>Log out</button></div>
        </aside>
        <main className="dashboard-main">
          <header className="dashboard-topbar"><div className="workspace-title"><strong>{role === 'CUSTOMER' ? 'Customer account' : role === 'PROVIDER' ? 'Provider workspace' : 'Administrator'}</strong><span className={dbStatus === 'connected' ? 'online' : 'offline'}>{dbStatus === 'connected' ? 'Online' : 'Offline'}</span></div><button type="button" className="avatar-button" aria-label="Account">{(session?.user?.displayName || session?.user?.email || 'U').slice(0, 2).toUpperCase()}</button></header>
          <div className="dashboard-content">
            {role === 'ADMIN' ? renderAdmin() : null}
            {role !== 'ADMIN' && activeView === 'overview' ? renderOverview() : null}
            {role === 'CUSTOMER' && activeView === 'new-request' ? renderRequestWizard() : null}
            {role === 'CUSTOMER' && activeView === 'discover' ? renderDiscover() : null}
            {role === 'CUSTOMER' && activeView === 'requests' ? renderCustomerRequests() : null}
            {role === 'CUSTOMER' && activeView === 'quotes' ? renderQuotes() : null}
            {role === 'PROVIDER' && activeView === 'profile' ? renderProviderProfile() : null}
            {role === 'PROVIDER' && activeView === 'jobs' ? renderProvider() : null}
            {role !== 'ADMIN' && activeView === 'bookings' ? renderBookings() : null}
            {role !== 'ADMIN' && activeView === 'booking-detail' ? renderBookingDetail() : null}
            {role !== 'ADMIN' && activeView === 'payments' ? renderPayments() : null}
            {role === 'CUSTOMER' && activeView === 'favourites' ? renderFavourites() : null}
            {role === 'CUSTOMER' && activeView === 'history' ? renderServiceHistory() : null}
            {role !== 'ADMIN' && activeView === 'report' ? renderIssueReport() : null}
            {role !== 'ADMIN' && activeView === 'profile-settings' ? renderProfileSettings() : null}
            {role !== 'ADMIN' && activeView === 'notifications' ? renderNotifications() : null}
            {role !== 'ADMIN' && activeView === 'messages' ? renderMessages() : null}
            {role === 'PROVIDER' && activeView === 'availability' ? renderAvailability() : null}
            {role === 'PROVIDER' && activeView === 'verification' ? renderVerification() : null}
            {role !== 'ADMIN' && activeView === 'reviews' ? renderReviews() : null}
          </div>
        </main>
      </div>
    )
  }

  const publicHomeAnchor = publicPath === '/' && Boolean(window.location.hash)
  const publicMarketplaceRoute = publicPath === '/search' || publicPath.startsWith('/providers/') || publicHomeAnchor
  const publicPage = publicAuthRoutes.includes(publicPath)
    ? <PublicAuthPage
        route={publicPath}
        search={publicSearch}
        services={services}
        onNavigate={navigatePublic}
        onAuthenticated={completeAuthentication}
      />
    : publicPath === '/search'
      ? <PublicSiteFrame onNavigate={navigatePublic} session={session} active="Services"><SearchResults
          services={services}
          initialProfessionals={[]}
          searchParams={new URLSearchParams(publicSearch)}
          onSearch={(query) => navigatePublic(`/search${query ? `?${query}` : ''}`)}
          onViewProfile={(provider) => {
            setSelectedPublicProvider(provider)
            navigatePublic(`/providers/${encodeURIComponent(provider.id)}`)
          }}
        /></PublicSiteFrame>
      : publicPath.startsWith('/providers/')
        ? selectedPublicProvider
          ? <PublicSiteFrame onNavigate={navigatePublic} session={session} active="Providers"><ProviderProfile
              provider={selectedPublicProvider}
              session={session}
              onBack={() => navigatePublic('/search')}
              onLogin={() => navigatePublic('/login')}
              onNavigate={navigatePublic}
            /></PublicSiteFrame>
          : <div className="public-route-loading" role="status">Loading provider profile…</div>
        : null

  return (
    <div className={session?.user && !publicMarketplaceRoute ? 'site-root signed-in' : 'site-root'}>
      {session?.user && !publicMarketplaceRoute
        ? <WorkspaceScreens route={publicPath === '/' ? dashboardPathForRole(session.user.role) : publicPath} search={publicSearch} user={session.user} onNavigate={navigatePublic} onLogout={logout} />
        : publicPage ?? (
        <iframe
          ref={homepageFrameRef}
          title="HomeFix homepage"
          src="/HomeFix%20Homepage.html"
          style={{ display: 'block', width: '100%', height: `${homepageFrameHeight}px`, border: 0 }}
        />
      )}

      {quoteModal ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-heading"><div><span className="section-kicker">New quotation</span><h2>Submit your quote</h2></div><button type="button" className="close-button" onClick={() => setQuoteModal(null)}>×</button></div>
            <p className="modal-context">{quoteModal.description}</p>
            <form className="request-form" onSubmit={submitQuotation}>
              <label><span>Price (LKR)</span><input required type="number" min="1" value={quoteForm.priceLkr} onChange={(e) => setQuoteForm({ ...quoteForm, priceLkr: e.target.value })} /></label>
              <label><span>Proposed date</span><input required type="datetime-local" value={quoteForm.proposedDateTime} onChange={(e) => setQuoteForm({ ...quoteForm, proposedDateTime: e.target.value })} /></label>
              <label><span>Quote expiry</span><input required type="datetime-local" value={quoteForm.expiresAt} onChange={(e) => setQuoteForm({ ...quoteForm, expiresAt: e.target.value })} /></label>
              <label className="full-field"><span>Work scope</span><textarea required maxLength={3000} value={quoteForm.workScope} onChange={(e) => setQuoteForm({ ...quoteForm, workScope: e.target.value })} /></label>
              <label className="full-field"><span>Notes</span><textarea maxLength={1000} value={quoteForm.notes} onChange={(e) => setQuoteForm({ ...quoteForm, notes: e.target.value })} /></label>
              <button type="submit" className="primary-button">Send quotation</button>
            </form>
          </div>
        </div>
      ) : null}

      {receipt ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="receipt-heading">
          <section className="modal-card receipt-card">
            <div className="modal-heading"><div><span className="section-kicker">HomeFix payment</span><h2 id="receipt-heading">Payment receipt</h2></div><button type="button" className="close-button" onClick={() => setReceipt(null)} aria-label="Close receipt">×</button></div>
            <div className="receipt-details">
              <p><span>Receipt number</span><strong>{receipt.receiptNumber}</strong></p>
              <p><span>Issued</span><strong>{formatDate(receipt.issuedAt)}</strong></p>
              <p><span>Booking</span><strong>#{(payments.find((payment) => payment.id === receipt.paymentId)?.bookingId || '').slice(0, 8)}</strong></p>
              <p><span>Amount paid</span><strong>{formatMoney(payments.find((payment) => payment.id === receipt.paymentId)?.amountLkr)}</strong></p>
            </div>
            <p className="receipt-note">Card and payment credentials are managed by the payment provider and are not stored by HomeFix.</p>
            <button type="button" className="primary-button" onClick={() => window.print()}>Print receipt</button>
          </section>
        </div>
      ) : null}
      {receiptError ? <div className="toast-error" role="alert">{receiptError}<button type="button" onClick={() => setReceiptError('')} aria-label="Dismiss error">×</button></div> : null}

      {authMode ? (
        <div className={`auth-screen auth-screen-${authMode}`} role="dialog" aria-modal="true" aria-labelledby="auth-title">
          <aside className="auth-story">
            <button type="button" className="auth-brand" onClick={() => setAuthMode(null)}><span className="auth-brand-icon">H</span>HomeFix</button>
            <div className="auth-story-copy">
              <span className="auth-overline">HOMEFIX SRI LANKA</span>
              <h1>{authMode === 'login' ? 'Welcome back to a home that works.' : 'Find trusted help for every home job.'}</h1>
              <p>Connect with reliable, verified professionals and keep every home service in one simple place.</p>
              <ul><li><span>✓</span>Admin-verified professionals</li><li><span>✓</span>Clear, itemised quotations</li><li><span>✓</span>Track jobs from request to completion</li></ul>
            </div>
            <small className="auth-copyright">© 2026 HomeFix Sri Lanka</small>
          </aside>
          <section className="auth-form-side">
            <button type="button" className="auth-close" aria-label="Close" onClick={() => setAuthMode(null)}>×</button>
            <div className="auth-form-content">
              <span className="auth-overline auth-mobile-overline">JOIN HOMEFIX</span>
              <h2 id="auth-title">{authMode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
              <p className="auth-intro">{authMode === 'login' ? 'Sign in to manage your home services.' : 'Choose how you will use HomeFix.'}</p>
              <form className="auth-form" onSubmit={handleAuth}>
                {authMode === 'register' ? <>
                  <fieldset className="auth-account-types auth-field-full"><legend>Account type</legend>
                    {[['CUSTOMER', 'Customer', 'Find & book services'], ['PROVIDER', 'Service provider', 'Offer services & get jobs']].map(([role, title, subtitle]) => <button type="button" key={role} className={`auth-role-card ${authForm.role === role ? 'selected' : ''}`} onClick={() => setAuthForm({ ...authForm, role })} aria-pressed={authForm.role === role}><span className="auth-role-radio"/><strong>{title}</strong><small>{subtitle}</small></button>)}
                  </fieldset>
                  <label className="auth-field-full"><span>Full name *</span><input required autoComplete="name" value={authForm.displayName} onChange={(e) => setAuthForm({ ...authForm, displayName: e.target.value })} placeholder="e.g. Kavindu Silva" /></label>
                  <label><span>Email address *</span><input required type="email" autoComplete="email" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} placeholder="name@example.com" /></label>
                  <label><span>Phone number *</span><input required type="tel" autoComplete="tel" value={authForm.phoneNumber} onChange={(e) => setAuthForm({ ...authForm, phoneNumber: e.target.value })} placeholder="077 XXX XXXX" /></label>
                  <label className="auth-field-full"><span>District *</span><select required defaultValue=""><option value="" disabled>Select your district</option>{sriLankanDistricts.map((district) => <option key={district}>{district}</option>)}</select></label>
                </> : <label><span>Email address</span><input required type="email" autoComplete="username" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} placeholder="name@example.com" /></label>}
                <label className={authMode === 'register' ? '' : 'auth-field-full'}><span>Password{authMode === 'register' ? ' *' : ''}</span><input required type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} minLength={authMode === 'register' ? 12 : 1} maxLength={72} value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} placeholder={authMode === 'register' ? 'At least 12 characters' : 'Enter your password'} /></label>
                {authMode === 'register' ? <label><span>Confirm password *</span><input required type="password" autoComplete="new-password" minLength={12} maxLength={72} value={authForm.confirmPassword} onChange={(e) => setAuthForm({ ...authForm, confirmPassword: e.target.value })} placeholder="Repeat password" /></label> : <label className="auth-remember"><input type="checkbox" checked={authForm.rememberMe} onChange={(e) => setAuthForm({ ...authForm, rememberMe: e.target.checked })} /><span>Remember me</span></label>}
                {authMode === 'register' ? <label className="checkbox-row auth-field-full"><input type="checkbox" required checked={authForm.termsAccepted} onChange={(e) => setAuthForm({ ...authForm, termsAccepted: e.target.checked })} /><span>I accept the Terms of Service and Privacy Notice.</span></label> : null}
                {authError ? <p className="auth-error auth-field-full" role="alert">{authError}</p> : null}
                <button type="submit" className="auth-submit" disabled={authLoading}>{authLoading ? 'Please wait...' : authMode === 'login' ? 'Sign in' : 'Create account'}</button>
              </form>
              <p className="auth-switch">{authMode === 'login' ? 'New to HomeFix?' : 'Already have an account?' } <button type="button" onClick={() => { setAuthError(''); setAuthMode(authMode === 'login' ? 'register' : 'login') }}>{authMode === 'login' ? 'Create an account' : 'Sign in'}</button></p>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  )
}

export default App
