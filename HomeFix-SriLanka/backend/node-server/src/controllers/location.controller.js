import { ok } from '../utils/http.js';

export function createLocationController({ locationService }) {
  return {
    listDistricts(_req, res) {
      return ok(res, 'Manual Sri Lanka location options', {
        source: 'MANUAL',
        districts: locationService.listDistricts(),
      });
    },
    validate(req, res) {
      return ok(res, 'Location validated', locationService.validateLocation(req.body));
    },
  };
}
