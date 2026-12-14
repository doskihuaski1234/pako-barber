const { HttpError } = require('../utils/errors');
exports.notFound = (req, res) => res.status(404).json({ error: 'Ruta no encontrada' });
exports.handler = (err, req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Solicitud demasiado grande' });
  console.error(err);
  res.status(500).json({ error: 'Error del servidor' });
};
