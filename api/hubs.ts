import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchRemoteDashboardData } from '../server/excelStore.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    return;
  }

  try {
    const parsedUrl = new URL(req.url || '/api/hubs', 'http://localhost');
    const rawMonth = (parsedUrl.searchParams.get('month') || '').trim();
    const requestedMonth = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : undefined;

    const { payload, hash } = await fetchRemoteDashboardData(requestedMonth);

    res.statusCode = 200;
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(JSON.stringify({ ...payload, dataHash: hash }));
  } catch (error) {
    const msg =
      error instanceof Error
        ? error.message
        : 'Không thể tải dữ liệu từ API Google Apps Script.';
    res.statusCode = 500;
    res.end(JSON.stringify({ error: msg }));
  }
}
