import fs from 'fs';
import path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';
import { telegramService } from '../server/telegram';

const TELEGRAM_FILE_ID_RE = /^[A-Za-z0-9_-]{8,256}$/;

function sendJson(res: ServerResponse, statusCode: number, body: unknown, cache = 'no-store') {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cache);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const existing = (req as IncomingMessage & { body?: unknown }).body;
  if (existing !== undefined) {
    if (typeof existing === 'string') {
      return existing.trim() ? JSON.parse(existing) : {};
    }
    return existing;
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > 1_048_576) {
      throw new Error('Request payload too large');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

function getHeader(req: IncomingMessage, name: string): string | undefined {
  const val = req.headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0];
  return val;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const method = (req.method || 'GET').toUpperCase();
  const parsedUrl = new URL(req.url || '/api/telegram/feed', 'http://localhost');
  const routeParam = parsedUrl.searchParams.get('route') || '';
  const fileIdParam = parsedUrl.searchParams.get('fileId') || '';

  // Also support direct pathname fallback if rewritten without query params
  const pathParts = parsedUrl.pathname.replace(/^\/api\/telegram\/?/, '').split('/').filter(Boolean);
  const route = routeParam || pathParts.join('-') || 'feed';

  try {
    if (method === 'GET' && route === 'status') {
      await telegramService.ensureFreshForServerless();
      sendJson(res, 200, telegramService.getPublicStatus());
      return;
    }

    if (method === 'GET' && route === 'feed') {
      await telegramService.ensureFreshForServerless();
      sendJson(res, 200, telegramService.getPublicFeed());
      return;
    }

    if (method === 'GET' && route === 'songs') {
      await telegramService.ensureFreshForServerless();
      sendJson(res, 200, { songs: telegramService.getDetectedSongs() });
      return;
    }

    if (method === 'GET' && route === 'design') {
      sendJson(res, 200, telegramService.getActiveDesign());
      return;
    }

    if (method === 'GET' && route === 'design-image') {
      const img = telegramService.getActiveDesignImagePath();
      if (!img) {
        sendJson(res, 404, { error: 'No active Telegram design image.', code: 'NOT_FOUND' });
        return;
      }
      const buffer = await fs.promises.readFile(img.filePath);
      res.statusCode = 200;
      res.setHeader('Content-Type', img.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.end(buffer);
      return;
    }

    if (method === 'GET' && (route === 'media' || pathParts[0] === 'media')) {
      const fileId = (fileIdParam || pathParts[1] || '').trim();
      if (!TELEGRAM_FILE_ID_RE.test(fileId)) {
        sendJson(res, 400, { error: 'Invalid Telegram media identifier.', code: 'INVALID_FILE_ID' });
        return;
      }
      try {
        const { buffer, mimeType, filePath } = await telegramService.downloadTelegramFileBuffer(fileId);
        const isSafeInline =
          (mimeType.startsWith('image/') && !mimeType.includes('svg')) ||
          mimeType.startsWith('video/') ||
          mimeType.startsWith('audio/');
        res.statusCode = 200;
        res.setHeader('Content-Type', isSafeInline ? mimeType : 'application/octet-stream');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=1800');
        if (!isSafeInline) {
          const safeName = path.basename(filePath).replace(/[^a-zA-Z0-9._-]/g, '_') || 'attachment';
          res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
        }
        res.end(buffer);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to fetch Telegram media.';
        const safeMsg = msg.replace(/bot[0-9]+:[A-Za-z0-9_-]+/g, 'bot[REDACTED]');
        sendJson(res, 502, { error: safeMsg, code: 'TELEGRAM_MEDIA_ERROR' });
      }
      return;
    }

    if (method === 'POST' && route === 'sync') {
      const result = await telegramService.syncNow(true);
      sendJson(res, 200, {
        ...result,
        feed: telegramService.getPublicFeed(),
      });
      return;
    }

    if (method === 'POST' && route === 'webhook') {
      const secretHeader = getHeader(req, 'x-telegram-bot-api-secret-token');
      if (!telegramService.verifyWebhookSecret(secretHeader)) {
        sendJson(res, 401, { error: 'Invalid webhook secret token.', code: 'UNAUTHORIZED' });
        return;
      }
      const body = await readJsonBody(req);
      if (!body || typeof body !== 'object' || typeof (body as { update_id?: unknown }).update_id !== 'number') {
        sendJson(res, 400, { error: 'Invalid update payload.', code: 'VALIDATION_ERROR' });
        return;
      }
      await telegramService.processUpdate(body as Parameters<typeof telegramService.processUpdate>[0]);
      sendJson(res, 200, { ok: true });
      return;
    }

    sendJson(res, 404, { error: 'Telegram API route not found.', code: 'NOT_FOUND' });
  } catch (err) {
    console.error('Vercel Telegram API error:', err instanceof Error ? err.message : 'unknown');
    sendJson(res, 500, {
      ok: false,
      error: 'Telegram API request failed.',
      code: 'SERVER_ERROR',
    });
  }
}
