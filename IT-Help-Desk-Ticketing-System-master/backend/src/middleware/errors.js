function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

const MYSQL_DOWN = new Set([
  'ECONNREFUSED',
  'PROTOCOL_CONNECTION_LOST',
  'ENOTFOUND',
  'ETIMEDOUT',
  'ER_ACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
  'ER_DBACCESS_DENIED_ERROR',
  'POOL_CLOSED',
  'POOL_ENQUEUELIMIT',
]);

const DB_DOWN = new Set([
  'MongooseServerSelectionError',
  'MongoServerSelectionError',
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoNotConnectedError',
  'MongoTopologyClosedError',
]);

function errorHandler(err, req, res, next) {
  console.error(err);
  if (res.headersSent) {
    return next(err);
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  // MySQL errors
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'A record with this value already exists' });
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_NO_REFERENCED_ROW') {
    return res.status(400).json({ error: 'Related record was not found' });
  }
  if (err.code === 'ER_DATA_TOO_LONG') {
    return res.status(400).json({ error: 'One of the fields is too long' });
  }
  if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED' || err.code === 'ER_CONSTRAINT_FAILED' || err.errno === 3819) {
    return res.status(400).json({ error: 'Value violates a database constraint' });
  }
  if (MYSQL_DOWN.has(err.code)) {
    return res.status(503).json({ error: 'Database is unavailable. Check that MySQL is running.' });
  }

  // MongoDB errors
  if (err.code === 11000) {
    return res.status(409).json({ error: 'A record with this value already exists' });
  }
  if (err.name === 'ValidationError') {
    const first = Object.values(err.errors || {})[0];
    return res.status(400).json({ error: first?.message || 'Invalid value' });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ error: `Invalid value for ${err.path}` });
  }
  if (DB_DOWN.has(err.name) || /buffering timed out|before initial connection|Client must be connected/i.test(err.message || '')) {
    return res.status(503).json({ error: 'Database is unavailable. Check that MongoDB is running.' });
  }

  const status = Number.isInteger(err.status) ? err.status : 500;
  const message = status >= 500 ? 'Internal server error' : err.message || 'Request failed';
  return res.status(status).json({ error: message });
}

module.exports = { notFound, errorHandler };
