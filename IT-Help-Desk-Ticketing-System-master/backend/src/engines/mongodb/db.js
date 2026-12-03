const mongoose = require('mongoose');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/it_helpdesk_db';

// Fail fast with a 503 instead of hanging requests while MongoDB is down.
mongoose.set('bufferCommands', false);
mongoose.set('strictQuery', true);

async function connectDB() {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  return mongoose.connection;
}

function isConnected() {
  return mongoose.connection.readyState === 1;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err.message);
});
mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected');
});

module.exports = { mongoose, connectDB, disconnectDB, isConnected, MONGODB_URI };
