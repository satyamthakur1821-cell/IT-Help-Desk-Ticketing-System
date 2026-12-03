// Picks the database from DB_ENGINE in .env: "mongodb" (default) or "mysql".
// Only the chosen engine is loaded, so the other database doesn't need to be running.
const ENGINES = {
  mongodb: () => require('./mongodb'),
  mongo: () => require('./mongodb'),
  mysql: () => require('./mysql'),
};

function loadEngine() {
  const choice = String(process.env.DB_ENGINE || 'mongodb').trim().toLowerCase();
  if (!ENGINES[choice]) {
    console.error(`Unknown DB_ENGINE "${choice}". Use "mongodb" or "mysql" in backend/.env.`);
    process.exit(1);
  }
  return ENGINES[choice]();
}

module.exports = { loadEngine };
