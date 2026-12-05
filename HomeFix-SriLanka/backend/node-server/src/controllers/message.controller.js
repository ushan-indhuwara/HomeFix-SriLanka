import { ok } from '../utils/http.js';

export function createMessageController({ messageService }) {
  return {
    async list(req, res) {
      const page = await messageService.list(req.user, req.params.id, req.query);
      return ok(res, 'Booking messages', page);
    },
    async send(req, res) {
      const message = await messageService.send(req.user, req.params.id, req.body);
      return ok(res, 'Message sent', message, 201);
    },
  };
}
