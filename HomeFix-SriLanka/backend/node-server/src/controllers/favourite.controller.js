import { ok } from '../utils/http.js';

export function createFavouriteController({ favouriteService }) {
  return {
    async listMine(req, res) {
      const list = await favouriteService.listMine(req.user._id);
      return ok(res, 'Favourite providers', list);
    },
    async add(req, res) {
      const result = await favouriteService.add(req.user._id, req.params.providerId);
      return ok(res, 'Provider saved to favourites', result, 201);
    },
    async remove(req, res) {
      const result = await favouriteService.remove(req.user._id, req.params.providerId);
      return ok(res, 'Provider removed from favourites', result);
    },
  };
}
