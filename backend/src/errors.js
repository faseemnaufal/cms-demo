export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.statusCode = status;
    this.details = details;
  }
}
