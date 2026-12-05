import { ok } from '../utils/http.js';

export function createUploadController({ uploadService }) {
  return {
    async requestPhoto(req, res) {
      const upload = await uploadService.store(req.user, 'REQUEST_PHOTO', req.file);
      return ok(res, 'Request photo uploaded', upload, 201);
    },
    async portfolio(req, res) {
      const upload = await uploadService.store(req.user, 'PORTFOLIO', req.file);
      return ok(res, 'Portfolio image uploaded', upload, 201);
    },
    async verificationEvidence(req, res) {
      const upload = await uploadService.store(req.user, 'VERIFICATION_EVIDENCE', req.file);
      return ok(res, 'Verification evidence uploaded', upload, 201);
    },
    async getFile(req, res, next) {
      const file = await uploadService.getFile(req.user, req.params.id);
      res.set('Cache-Control', file.isPrivate ? 'private, no-store' : 'public, max-age=3600');
      res.set('X-Content-Type-Options', 'nosniff');
      if (file.download) res.set('Content-Disposition', 'attachment');
      res.type(file.contentType);
      return res.sendFile(file.path, (error) => {
        if (error) next(error);
      });
    },
  };
}
