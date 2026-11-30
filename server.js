const app = require('./src/app');
const connectDB = require('./src/config/db');
const env = require('./src/config/env');

async function start() {
  await connectDB();

  app.listen(env.port, () => {
    console.log(`CookieYes Auth Service running on http://localhost:${env.port}`);
  });
}

start();
