export function createMarketplaceExpiryService({ requestRepository, quotationRepository }) {
  async function expireStale(now = new Date()) {
    const expiredRequests = await requestRepository.expireDue(now);
    const expiredQuotations = await quotationRepository.expireDue(now);
    const quotationsForExpiredRequests = await quotationRepository.expireActiveForRequests(
      expiredRequests.requestIds,
      now,
    );
    return {
      requests: expiredRequests.modifiedCount,
      quotations: expiredQuotations.modifiedCount + quotationsForExpiredRequests.modifiedCount,
    };
  }

  return { expireStale };
}
