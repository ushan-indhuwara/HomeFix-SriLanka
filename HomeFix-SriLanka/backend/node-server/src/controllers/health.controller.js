import { ok } from '../utils/http.js';

export function createHealthController({ ping }) {
  return {
    async check(_req, res) {
      await ping();
      return ok(res, 'HomeFix API and database are healthy', {
        status: 'UP',
        database: 'UP',
      });
    },
  };
}
