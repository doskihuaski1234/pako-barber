const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config/env');
module.exports = (req, res, next) => {
  try {
    const p = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), jwtSecret, { algorithms: ['HS256'] });
    req.admin = { id: p.id, username: p.u };
    next();
  } catch { res.status(401).json({ error: 'No autorizado' }); }
};
