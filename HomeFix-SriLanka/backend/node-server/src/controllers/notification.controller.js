import { ok } from '../utils/http.js';

export function createNotificationController({ notificationService }) {
  return {
    async listMine(req, res) {
      const page = await notificationService.listMine(req.user._id, req.query);
      return ok(res, 'Your notifications', page);
    },
    async markRead(req, res) {
      const notification = await notificationService.markRead(req.user._id, req.params.id);
      return ok(res, 'Notification marked as read', notification);
    },
  };
}
