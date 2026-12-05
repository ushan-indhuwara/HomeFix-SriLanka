export function notFoundHandler(_req, res) {
  return res.status(404).json({
    success: false,
    message: 'API route not found',
    data: null,
  });
}

export function createErrorHandler(logError = (entry) => console.error(JSON.stringify(entry))) {
  return function errorHandler(err, req, res, _next) {
    const status = Number(err.status) || 500;
    if (status >= 500) {
      logError({
        event: 'HTTP_REQUEST_FAILED',
        timestamp: new Date().toISOString(),
        requestId: req.requestId || null,
        method: req.method,
        path: req.originalUrl.split('?')[0],
        status,
        error: /^[A-Za-z][A-Za-z0-9_]{0,40}$/.test(err.name) ? err.name : 'Error',
      });
    }
    return res.status(status).json({
      success: false,
      message: status >= 500 ? 'An unexpected server error occurred' : err.message,
      data: err.data ?? null,
    });
  };
}
