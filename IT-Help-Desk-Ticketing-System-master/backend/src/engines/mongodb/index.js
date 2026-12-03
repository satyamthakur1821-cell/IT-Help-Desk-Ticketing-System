// MongoDB engine: Mongoose models with the same API as the MySQL engine.
const {
  mongoose, connectDB, disconnectDB, isConnected, MONGODB_URI,
} = require('./db');
const { seedIfEmpty } = require('./seed');

module.exports = {
  name: 'mongodb',
  label: 'MongoDB',
  where: MONGODB_URI.replace(/\/\/[^@]*@/, '//***@'),
  async connect() {
    await connectDB();
    await seedIfEmpty();
  },
  async ping() {
    if (!isConnected()) throw new Error('not connected');
    await mongoose.connection.db.admin().ping();
  },
  async close() {
    await disconnectDB();
  },
  routes: {
    auth: require('./routes/auth'),
    catalog: require('./routes/catalog'),
    dashboard: require('./routes/dashboard'),
    tickets: require('./routes/tickets'),
  },
};
