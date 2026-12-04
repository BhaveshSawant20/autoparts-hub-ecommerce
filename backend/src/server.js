require('dotenv').config();
const app = require('./app');
const { initializeDatabase } = require('./db/initDb');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await initializeDatabase({ skipIfTablesExist: true });
    app.listen(PORT, () => {
      console.log(`[AutoParts Hub] API server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[AutoParts Hub] Startup failed:', err.message);
    process.exit(1);
  }
}

startServer();
