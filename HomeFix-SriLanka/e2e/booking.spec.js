import { expect, test } from '@playwright/test'

test('customer books a service from a provider quotation', async ({ browser, baseURL }) => {
  const title = 'Repair a leaking tap'
  const scope = 'Replace the kitchen tap washer'
  const futureDate = (days) => new Date(Date.now() + days * 86_400_000).toISOString()
  let serviceRequest
  let quotation
  let booking

  async function openWorkspace(role) {
    const context = await browser.newContext({ baseURL })
    await context.addInitScript((userRole) => {
      localStorage.setItem('homefix.session', JSON.stringify({
        accessToken: userRole,
        user: { id: userRole.toLowerCase(), displayName: userRole, role: userRole },
      }))
    }, role)
    await context.route('**/api/**', async (route) => {
      const request = route.request()
      const path = new URL(request.url()).pathname
      const action = `${request.method()} ${path}`
      const token = request.headers().authorization
      let data
      switch (action) {
        case 'GET /api/health': data = { database: 'UP' }; break
        case 'GET /api/notifications': data = { notifications: [] }; break
        case 'GET /api/services': data = [{ id: 'plumbing', name: 'Plumbing' }]; break
        case 'GET /api/locations/districts': data = { districts: [{ name: 'Colombo', cities: ['Colombo'] }] }; break
        case 'POST /api/requests': {
          expect(token).toBe('Bearer CUSTOMER')
          expect(request.postDataJSON()).toMatchObject({
            categoryId: 'plumbing',
            description: `${title}\n\nKitchen tap is dripping.`,
            address: '10 Test Lane',
            area: 'Colombo',
          })
          serviceRequest = { ...request.postDataJSON(), id: 'request-1', status: 'OPEN' }
          data = serviceRequest
          break
        }
        case 'GET /api/provider/requests':
        case 'GET /api/requests/mine': data = serviceRequest ? [serviceRequest] : []; break
        case 'GET /api/requests/request-1': data = serviceRequest; break
        case 'POST /api/requests/request-1/quotations':
          expect(token).toBe('Bearer PROVIDER')
          expect(request.postDataJSON()).toMatchObject({ priceLkr: 2500, workScope: scope })
          quotation = { ...request.postDataJSON(), id: 'quote-1', providerId: 'provider-1', status: 'ACTIVE' }
          serviceRequest.status = 'QUOTED'
          data = quotation
          break
        case 'GET /api/provider/quotations':
        case 'GET /api/requests/request-1/quotations': data = quotation ? [quotation] : []; break
        case 'GET /api/providers/provider-1': data = { businessName: 'Colombo Plumbing' }; break
        case 'POST /api/quotations/quote-1/accept':
          expect(token).toBe('Bearer CUSTOMER')
          expect(quotation.status).toBe('ACTIVE')
          quotation.status = 'ACCEPTED'
          booking = { ...serviceRequest, id: 'booking-1', status: 'CONFIRMED', quotation }
          data = booking
          break
        case 'GET /api/bookings/mine': data = booking ? [booking] : []; break
        default: return route.fulfill({ status: 404, json: { success: false, message: `Unexpected API call: ${action}` } })
      }
      return route.fulfill({ json: { success: true, data } })
    })
    return context.newPage()
  }

  const customer = await openWorkspace('CUSTOMER')
  const provider = await openWorkspace('PROVIDER')

  await customer.goto('/customer/request/details')
  await customer.getByLabel('Service category').selectOption('plumbing')
  await customer.getByLabel('Request title').fill(title)
  await customer.getByLabel('Describe the work').fill('Kitchen tap is dripping.')
  await customer.getByRole('button', { name: 'Continue to schedule' }).click()
  await customer.getByLabel('Street address').fill('10 Test Lane')
  await customer.getByRole('combobox', { name: /^District/ }).selectOption('Colombo')
  await customer.getByLabel('Preferred date', { exact: true }).fill(futureDate(7).slice(0, 10))
  await customer.getByRole('button', { name: 'Review & continue' }).click()
  await customer.getByRole('button', { name: 'Continue to submit' }).click()
  await customer.getByRole('button', { name: 'Submit request' }).click()
  await expect(customer.getByRole('heading', { name: 'Your request is with nearby providers' })).toBeVisible()

  await provider.goto('/provider/jobs')
  await expect(provider.getByRole('heading', { name: title })).toBeVisible()
  await provider.getByRole('button', { name: 'Review request and quote' }).click()
  await provider.getByLabel(/price/i).fill('2500')
  await provider.getByLabel('Work scope').fill(scope)
  await provider.getByLabel('Proposed visit').fill(futureDate(7).slice(0, 16))
  await provider.getByLabel('Quotation valid until').fill(futureDate(2).slice(0, 16))
  await provider.getByRole('button', { name: 'Send quotation' }).click()
  await expect(provider).toHaveURL(/\/provider\/quotations$/)

  await customer.getByRole('link', { name: /Quotations$/ }).click()
  await expect(customer.getByText(scope)).toBeVisible()
  await customer.getByRole('button', { name: 'Choose this quotation' }).click()
  await customer.getByRole('button', { name: 'Confirm booking' }).click()
  await expect(customer).toHaveURL(/\/customer\/bookings\?bookingId=booking-1$/)
  const bookingRow = customer.getByRole('row').filter({ hasText: 'booking-1' })
  await expect(bookingRow).toContainText(title)
  await expect(bookingRow).toContainText('Confirmed')
})
