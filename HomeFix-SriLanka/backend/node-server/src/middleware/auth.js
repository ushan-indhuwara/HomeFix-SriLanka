import jwt from 'jsonwebtoken';
import { fail } from '../utils/errors.js';

export function createAuthMiddleware({ jwtKey, userRepository }) {
  async function authenticate(req, _res, next) {
    try {
      const header = req.get('authorization') || '';
      if (!header.startsWith('Bearer ')) {
        throw fail(401, 'Authentication is required');
      }
      const claims = jwt.verify(header.slice(7), jwtKey, {
        algorithms: ['HS256'],
        issuer: 'homefix-api',
      });
      const user = await userRepository.findActiveById(claims.sub);
      if (!user) {
        throw fail(401, 'Account is unavailable');
      }
      req.user = user;
      next();
    } catch (error) {
      next(error.status ? error : fail(401, 'Authentication is required'));
    }
  }

  async function maybeAuth(req, _res, next) {
    const header = req.get('authorization') || '';
    if (!header.startsWith('Bearer ')) return next();
    try {
      const claims = jwt.verify(header.slice(7), jwtKey, {
        algorithms: ['HS256'],
        issuer: 'homefix-api',
      });
      req.user = await userRepository.findActiveById(claims.sub);
    } catch {
      // Optional auth ignores invalid tokens on public routes
    }
    return next();
  }

  function requireRoles(...allowed) {
    return (req, _res, next) => {
      if (allowed.includes(req.user?.role)) {
        return next();
      }
      return next(fail(403, 'You do not have permission to perform this action'));
    };
  }

  return { authenticate, maybeAuth, requireRoles };
}
