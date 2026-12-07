import { randomUUID } from 'node:crypto';

const SAFE_REQUEST_ID = /^[a-zA-Z0-9._-]{8,64}$/;

export function createRequestLogger(logFn = (entry) => console.log(JSON.stringify(entry))) {
  return function requestLogger(req, res, next) {
    const incoming = req.get('x-request-id');
    const requestId = incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    const startNs = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
      logFn({
        event: 'HTTP_REQUEST_COMPLETED',
        timestamp: new Date().toISOString(),
        requestId,
        method: req.method,
        path: req.originalUrl.split('?')[0],
        status: res.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
        userId: req.user?._id ? String(req.user._id) : null,
      });
    });

    next();
  };
}
