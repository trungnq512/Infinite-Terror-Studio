import { app, startServer } from './src/server/app-logic.js';

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  startServer();
}

export { app };
