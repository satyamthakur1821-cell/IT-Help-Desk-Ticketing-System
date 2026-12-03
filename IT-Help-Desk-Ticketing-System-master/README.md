# IT Help Desk Ticketing System

React (Vite + Tailwind) frontend, Node/Express backend. The backend works with **either MongoDB or MySQL 8**: you pick one with a single line in `backend/.env`.

## What you need
- Node.js 18 or newer
- One of these databases:
  - **MongoDB**: a local install ([MongoDB Community Server](https://www.mongodb.com/try/download/community)) or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster
  - **MySQL 8** with MySQL Workbench

## Setup
1. Copy `backend/.env.example` to `backend/.env`, set `JWT_SECRET` to any long random string, then choose the database:

   **Using MongoDB** (default)
   ```
   DB_ENGINE=mongodb
   MONGODB_URI=mongodb://127.0.0.1:27017/it_helpdesk_db
   ```
   For Atlas, paste your connection string into `MONGODB_URI` instead. Sample data and demo logins load automatically the first time the backend starts with an empty database.

   **Using MySQL**
   ```
   DB_ENGINE=mysql
   DB_USER=root
   DB_PASSWORD=your_password
   ```
   Then run `backend/sql/it_helpdesk_schema_and_seed.sql` once in MySQL Workbench. It creates `it_helpdesk_db` with the sample data and logins.

2. Start the backend: `cd backend && npm install && npm start` (port 5000). The first line it prints tells you which database it's using.
3. Start the frontend: `cd frontend && npm install && npm run dev`, then open http://localhost:5173

The sidebar shows which database is connected. To switch databases, change `DB_ENGINE` and restart the backend; nothing else changes.

### Resetting the sample data
- MongoDB: `cd backend && npm run seed`
- MySQL: run `backend/sql/it_helpdesk_schema_and_seed.sql` again in Workbench

The two databases are separate: a ticket created while using MongoDB is stored only in MongoDB, and the same goes for MySQL.

## Demo logins (same in both databases)
| Role | Email | Password |
|---|---|---|
| IT Admin | admin@helpdesk.com | Admin@123 |
| IT Agent | tanvi.desai@helpdesk.com (any agent) | Agent@123 |
| Employee | aarav.mehta@company.com (any employee) | Employee@123 |

## How the database switch works
```
backend/src/
  server.js              Starts Express and loads the engine named in DB_ENGINE
  engines/index.js       Picks mongodb or mysql
  engines/mysql/         mysql2 pool + SQL queries
  engines/mongodb/       Mongoose models, seed data, queries
  utils/, middleware/    Shared by both (validation, password hashing, errors)
backend/sql/             MySQL schema and sample data
```
Both engines expose exactly the same API, so the frontend doesn't know or care which one is running. Only the chosen database needs to be installed and running.

### MongoDB collections
`departments`, `users`, `agents`, `categories`, `sla_policies`, `assets`, `tickets`, `ticket_comments`, `auth_accounts` mirror the MySQL tables one-to-one. A `counters` collection hands out the numeric ids (`ticket_id`, `user_id`, …) so ticket numbers stay short, like `#21`.

## Troubleshooting
- **"Database is unavailable"**, or the sidebar shows **offline**: the database in `DB_ENGINE` isn't running, or its settings in `.env` are wrong. The backend keeps retrying and connects on its own once the database is up.
- **MySQL "Access denied"**: check `DB_USER` and `DB_PASSWORD` in `.env`.
- **Atlas connection times out**: in Atlas, open Network Access and add your IP address.
