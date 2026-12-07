export function createAuthRateLimit({ maxAttempts = 10, windowMs = 60_000 } = {}) {
  const buckets = new Map();

  return function authRateLimit(req, res, next) {
    const now = Date.now();
    const key = req.ip || 'unknown';
    let bucket = buckets.get(key);

    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    if (bucket.count >= maxAttempts) {
      return res.status(429).json({
        success: false,
        message: 'Too many authentication attempts. Try again in a minute.',
        data: null,
      });
    }

    bucket.count += 1;
    return next();
  };
}
