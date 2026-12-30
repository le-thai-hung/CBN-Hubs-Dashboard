import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { EXCEL_POLL_INTERVAL_MS } from './src/config/excelSource.ts';
import { fetchRemoteDashboardData } from './server/excelStore.ts';
import type { DashboardPayload } from './src/shared/hubTypes.ts';

async function startServer() {
  const app = express();
  const PORT = 3000;

  let cachedDataHash = '';

  const sseClients = new Set<express.Response>();
  const broadcastUpdate = (reason: string) => {
    const eventData = JSON.stringify({ reason, timestamp: new Date().toISOString() });
    for (const res of sseClients) {
      res.write(`event: data-updated\ndata: ${eventData}\n\n`);
    }
  };

  const syncFromAppsScript = async (
    requestedMonth?: string,
    broadcastIfChanged = true,
  ): Promise<DashboardPayload> => {
    const { payload, hash } = await fetchRemoteDashboardData(requestedMonth);

    // Only emit an update event when the actual Sheet data changes (not on initial load)
    if (cachedDataHash !== '' && hash !== cachedDataHash && broadcastIfChanged) {
      broadcastUpdate('sheet-data-changed');
    }
    cachedDataHash = hash;
    return { ...payload, dataHash: hash };
  };

  // API: Get parsed dashboard data from configured Google Apps Script API URL (supports ?month=YYYY-MM)
  app.get('/api/hubs', async (req, res) => {
    try {
      const rawMonth = typeof req.query.month === 'string' ? req.query.month.trim() : '';
      const requestedMonth = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : undefined;
      const payload = await syncFromAppsScript(requestedMonth, false);
      res.setHeader('Cache-Control', 'no-store');
      res.json(payload);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Không thể tải dữ liệu từ API Google Apps Script.';
      res.status(500).json({ error: msg });
    }
  });

  // API: SSE stream notifying connected dashboards only when Google Sheet data actually changes
  app.get('/api/hubs/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // Periodically poll the configured Google Apps Script API URL for actual data changes
  setInterval(() => {
    syncFromAppsScript(undefined, true).catch(() => {
      // ignore transient network errors during background poll
    });
  }, EXCEL_POLL_INTERVAL_MS);

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vietnam Hubs Dashboard running on http://localhost:${PORT}`);
  });
}

startServer();
