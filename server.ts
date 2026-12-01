import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { getOrCreateUser } from './src/db/users.ts';
import {
  getSchoolStateFromSql,
  listSqlBackups,
  saveSchoolStateToSql,
} from './src/db/raporRepository.ts';

const PORT = 3000;
const SCHOOL_KEY = 'sdn_balil_current';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/rapor/state', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || 'operator@rapor.local';
      await getOrCreateUser(uid, email);

      const record = await getSchoolStateFromSql(uid, SCHOOL_KEY);
      if (!record) {
        return res.status(404).json({ error: 'No saved state found.' });
      }
      return res.json(record);
    } catch (error: any) {
      console.error('Failed to fetch rapor state:', error);
      return res.status(500).json({ error: error.message || 'Failed to load rapor data.' });
    }
  });

  app.put('/api/rapor/state', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || 'operator@rapor.local';
      const userRecord = await getOrCreateUser(uid, email);

      const { npsn, namaSekolah, tahunPelajaran, payloadJson } = req.body || {};
      if (!payloadJson || typeof payloadJson !== 'string') {
        return res.status(400).json({ error: 'Invalid payloadJson.' });
      }

      const saved = await saveSchoolStateToSql({
        userId: userRecord.id,
        schoolKey: SCHOOL_KEY,
        npsn: String(npsn || '69970290'),
        namaSekolah: String(namaSekolah || 'SD NEGERI BALIL'),
        tahunPelajaran: String(tahunPelajaran || '2026/2027'),
        payloadJson,
        updatedBy: email,
      });

      return res.json({
        success: true,
        updatedAt: saved.updatedAt,
      });
    } catch (error: any) {
      console.error('Failed to save rapor state:', error);
      return res.status(500).json({ error: error.message || 'Failed to save rapor data.' });
    }
  });

  app.get('/api/rapor/backups', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || 'operator@rapor.local';
      await getOrCreateUser(uid, email);

      const backups = await listSqlBackups(uid);
      return res.json(backups);
    } catch (error: any) {
      console.error('Failed to list backups:', error);
      return res.status(500).json({ error: error.message || 'Failed to list backups.' });
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        const code = result.code
          .replace('console.debug("[vite] connecting...");', '/* HMR disabled */')
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* WebSocket HMR disabled */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;'
          )
          .replace('wsTransport.send(data);', '/* HMR send disabled */')
          .replace('await wsTransport.disconnect();', '/* HMR disconnect disabled */');
        res.setHeader('Content-Type', 'application/javascript');
        return res.send(code);
      } catch {
        return next();
      }
    });
    app.use(vite.middlewares);

    // Warm the client entry transform before listening so cold optimizeDeps finishes cleanly
    await vite.transformRequest('/src/main.tsx').catch((err) => {
      console.warn('Initial Vite warmup warning:', err);
    });
  } else {
    const distDir = path.resolve('dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error('Unhandled request error:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  );

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use.`);
      process.exit(1);
    }
    throw err;
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection in server:', reason);
});

process.on('uncaughtException', (err: NodeJS.ErrnoException) => {
  if (err?.code === 'EPIPE' || err?.code === 'ECONNRESET' || err?.code === 'ERR_STREAM_PREMATURE_CLOSE') {
    return;
  }
  console.error('Uncaught exception in server:', err);
  if (err?.code === 'EADDRINUSE') {
    process.exit(1);
  }
});

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
