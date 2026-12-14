class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
module.exports = { HttpError, ah };
