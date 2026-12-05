export class AppError extends Error {
  constructor(status, message, data = null) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.data = data;
  }
}

export function fail(status, message, data = null) {
  return new AppError(status, message, data);
}
