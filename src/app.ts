import cors from 'cors';
import express, { Express } from 'express';
import path from 'node:path';
import { StoreService } from './domain/storeService.js';
import { createApiRouter } from './routes/api.js';

export interface AppOptions {
  service: StoreService;
  checkDb: () => Promise<boolean>;
  publicDir?: string;
}

export function createApp(options: AppOptions): Express {
  const app = express();
  const publicDir = options.publicDir ?? path.resolve(process.cwd(), 'public');

  app.use(cors());
  app.use(express.json({ limit: '4mb' }));

  app.use('/api', createApiRouter(options.service, options.checkDb));

  app.get('/admin', (_req, res) => {
    res.sendFile(path.join(publicDir, 'admin.html'));
  });

  app.get('/admin/', (_req, res) => {
    res.sendFile(path.join(publicDir, 'admin.html'));
  });

  app.use(express.static(publicDir));

  app.get('/', (_req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  return app;
}
