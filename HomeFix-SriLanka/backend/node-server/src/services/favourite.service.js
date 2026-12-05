import { fail } from '../utils/errors.js';
import { publicProvider } from './provider.service.js';

export function createFavouriteService({ favouriteRepository, providerRepository }) {
  async function listMine(customerId) {
    const entries = await favouriteRepository.listByCustomer(customerId);
    if (entries.length === 0) return [];
    const providerIds = entries.map((entry) => entry.providerId);
    const providers = await providerRepository.findApprovedByIds(providerIds);
    const byId = new Map(providers.map((p) => [String(p._id), publicProvider(p)]));
    return providerIds.map((id) => byId.get(id)).filter(Boolean);
  }

  async function add(customerId, providerId) {
    const provider = await providerRepository.findApprovedById(providerId);
    if (!provider) throw fail(404, 'Approved provider not found');

    const pid = String(provider._id);
    await favouriteRepository.add(customerId, pid);
    return { providerId: pid, favourited: true };
  }

  async function remove(customerId, providerId) {
    await favouriteRepository.remove(customerId, String(providerId));
    return { providerId: String(providerId), favourited: false };
  }

  return { listMine, add, remove };
}
