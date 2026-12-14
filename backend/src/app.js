const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const auth = require('./middleware/auth');
const { notFound, handler } = require('./middleware/errors');

const app = express();
app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: (o, cb) => cb(null, !o || env.corsOrigins.includes(o)) }));
app.use(express.json({ limit: '20kb' }));

app.use('/api', require('./routes/public'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin', auth, require('./routes/adminAppointments'), require('./routes/adminCatalog'), require('./routes/adminReports'));
app.use(notFound);
app.use(handler);
module.exports = app;
