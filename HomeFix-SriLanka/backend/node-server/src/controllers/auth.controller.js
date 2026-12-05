import { ok } from '../utils/http.js';

export function createAuthController({ authService }) {
  return {
    async register(req, res) {
      const result = await authService.register(req.body);
      return ok(res, 'Account registered', result, 201);
    },
    async login(req, res) {
      const result = await authService.login(req.body);
      return ok(res, 'Signed in', result);
    },
    getMe(req, res) {
      return ok(res, 'Your account', authService.getMe(req.user));
    },
    async updateMe(req, res) {
      const updated = await authService.updateMe(req.user, req.body);
      return ok(res, 'Profile updated', updated);
    },
    async forgotPassword(req, res) {
      const result = await authService.forgotPassword(req.body);
      return ok(
        res,
        'If an active account exists for that email, password reset instructions have been prepared.',
        result.resetToken ? result : null,
      );
    },
    async resetPassword(req, res) {
      const result = await authService.resetPassword(req.body);
      return ok(res, 'Password has been reset successfully', result);
    },
    async deleteMe(req, res) {
      const result = await authService.deleteAccount(req.user, req.body);
      return ok(res, 'Account deleted and personal data anonymized', result);
    },
  };
}
