require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { loadEngine } = require('./engines');
const { notFound, errorHandler } = require('./middleware/errors');

const engine = loadEngine();
const app = express();

app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (req, res) => {
  let database = 'down';
  try {
    await engine.ping();
    database = 'up';
  } catch (err) {
    console.error('Health check database ping failed:', err.message);
  }
  res.json({ status: 'ok', database, engine: engine.name, time: new Date().toISOString() });
});
app.use('/api/auth', engine.routes.auth);
app.use('/api', engine.routes.catalog);
app.use('/api/dashboard', engine.routes.dashboard);
app.use('/api/tickets', engine.routes.tickets);

app.use(notFound);
app.use(errorHandler);

const port = Number(process.env.PORT) || 5000;
const server = app.listen(port, () => {
  console.log(`IT Help Desk API listening on port ${port} (database: ${engine.label})`);
  connectWithRetry();
});

// Keeps the API up while the database starts; requests get a 503 until it connects.
async function connectWithRetry(attempt = 1) {
  try {
    await engine.connect();
    console.log(`${engine.label} connected (${engine.where})`);
  } catch (err) {
    const wait = Math.min(30, attempt * 3);
    console.error(`${engine.label} not reachable (${err.message}). Retrying in ${wait}s…`);
    setTimeout(() => connectWithRetry(attempt + 1), wait * 1000);
  }
}

server.on('error', (err) => {
  console.error('HTTP server error:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

function shutdown(signal) {
  console.log(`Received ${signal}. Closing HTTP server and ${engine.label} connection.`);
  server.close(() => {
    engine.close()
      .catch((err) => console.error(`Error while closing ${engine.label}:`, err))
      .finally(() => {
        console.log('Shutdown complete');
        process.exit(0);
      });
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

module.exports = { app, server };
