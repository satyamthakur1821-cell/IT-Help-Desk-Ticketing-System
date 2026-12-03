// MySQL engine: the original Help Desk backend (mysql2 + raw SQL).
const { pool } = require('./db');

module.exports = {
  name: 'mysql',
  label: 'MySQL',
  where: `${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 3306}/${process.env.DB_NAME || 'it_helpdesk_db'}`,
  async connect() {
    await pool.query('SELECT 1');
  },
  async ping() {
    await pool.query('SELECT 1 AS ok');
  },
  async close() {
    await pool.end();
  },
  routes: {
    auth: require('./routes/auth'),
    catalog: require('./routes/catalog'),
    dashboard: require('./routes/dashboard'),
    tickets: require('./routes/tickets'),
  },
};
