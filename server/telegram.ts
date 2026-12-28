import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import { sanitizeSafeUrl } from '../src/shared/scoring';
import { parseSongRecord } from '../src/lib/telegramSongParser';

export interface TelegramMediaItem {
  type: 'photo' | 'video' | 'animation' | 'audio' | 'document';
  fileId: string;
  fileUniqueId?: string;
  mimeType?: string;
  fileName?: string;
  title?: string;
  performer?: string;
  width?: number;
  height?: number;
  duration?: number;
  thumbFileId?: string;
  proxyUrl: string;
  thumbProxyUrl?: string;
}

export interface TelegramDetectedSong {
  id: string;
  messageId: number;
  countryCode: string;
  countryNameUk: string;
  countryNameEn: string;
  artist: string;
  songTitle: string;
  duration: string;
  season?: string;
  year?: string;
  rank?: number;
  points?: number;
  juryPoints?: number;
  telePoints?: number;
  audioProxyUrl?: string;
  postUrl?: string;
  publishedAt: string;
}

export interface TelegramEntityLink {
  label: string;
  url: string;
}

export interface TelegramPost {
  id: string;
  messageId: number;
  mediaGroupId?: string;
  channelUsername?: string;
  postUrl?: string;
  text: string;
  links: TelegramEntityLink[];
  media: TelegramMediaItem[];
  publishedAt: string;
  editedAt?: string;
  updatedAt: string;
}

export interface TelegramPalette {
  themeSurfaceMode: 'light' | 'dark';
  themeBg: string;
  themeSurface: string;
  themeInk: string;
  themeAccent: string;
  highlightA: string;
  highlightB: string;
  swatches: string[];
}

export interface TelegramDesignState {
  active: boolean;
  version: number;
  imageFileName: string;
  mimeType: string;
  imageUrl: string;
  palette: TelegramPalette;
  caption: string;
  updatedAt: string;
  updatedByTelegramId: string;
}

interface TelegramPersistedState {
  version: number;
  lastUpdateId: number;
  lastSyncedAt: string | null;
  lastSyncStatus: 'idle' | 'ok' | 'unconfigured' | 'rate_limited' | 'error';
  lastSyncMessage: string;
  channelTitle: string;
  channelUsername: string;
  posts: TelegramPost[];
  detectedSongs: TelegramDetectedSong[];
  activeDesign: TelegramDesignState | null;
  designHistory: Array<{
    version: number;
    caption: string;
    palette: TelegramPalette;
    updatedAt: string;
    updatedByTelegramId: string;
  }>;
}

interface TgPhotoSize {
  file_id: string;
  file_unique_id?: string;
  width?: number;
  height?: number;
  file_size?: number;
}

interface TgMessageEntity {
  type: string;
  offset: number;
  length: number;
  url?: string;
}

interface TgMessage {
  message_id: number;
  date: number;
  edit_date?: number;
  from?: { id: number; is_bot?: boolean; username?: string; first_name?: string };
  chat: { id: number; type: string; title?: string; username?: string };
  forward_date?: number;
  forward_from_message_id?: number;
  forward_from_chat?: { id: number; type: string; title?: string; username?: string };
  forward_origin?: {
    type?: string;
    date?: number;
    message_id?: number;
    chat?: { id: number; type: string; title?: string; username?: string };
  };
  text?: string;
  caption?: string;
  entities?: TgMessageEntity[];
  caption_entities?: TgMessageEntity[];
  media_group_id?: string;
  photo?: TgPhotoSize[];
  video?: {
    file_id: string;
    file_unique_id?: string;
    mime_type?: string;
    file_name?: string;
    width?: number;
    height?: number;
    duration?: number;
    thumbnail?: TgPhotoSize;
    thumb?: TgPhotoSize;
  };
  animation?: {
    file_id: string;
    file_unique_id?: string;
    mime_type?: string;
    file_name?: string;
    width?: number;
    height?: number;
    duration?: number;
    thumbnail?: TgPhotoSize;
    thumb?: TgPhotoSize;
  };
  audio?: {
    file_id: string;
    file_unique_id?: string;
    duration?: number;
    performer?: string;
    title?: string;
    file_name?: string;
    mime_type?: string;
    thumbnail?: TgPhotoSize;
    thumb?: TgPhotoSize;
  };
  document?: {
    file_id: string;
    file_unique_id?: string;
    mime_type?: string;
    file_name?: string;
    thumbnail?: TgPhotoSize;
    thumb?: TgPhotoSize;
  };
}

interface TgUpdate {
  update_id: number;
  message?: TgMessage;
  edited_message?: TgMessage;
  channel_post?: TgMessage;
  edited_channel_post?: TgMessage;
}

const IS_SERVERLESS = process.env.VERCEL === '1' || Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
const BUNDLED_DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_DIR = IS_SERVERLESS ? path.resolve('/tmp', 'starvision-data') : BUNDLED_DATA_DIR;
const TG_STATE_FILE = path.join(DATA_DIR, 'telegram-state.json');
const BUNDLED_TG_STATE_FILE = path.join(BUNDLED_DATA_DIR, 'telegram-state.json');
const DESIGN_DIR = path.join(DATA_DIR, 'telegram-design');
const FILE_ID_RE = /^[A-Za-z0-9_-]{8,256}$/;
const MAX_POSTS = 500;
const MAX_DETECTED_SONGS = 400;
const SYNC_INTERVAL_MS = 60_000;
const MANUAL_SYNC_COOLDOWN_MS = 12_000;
const MAX_DESIGN_BYTES = 10 * 1024 * 1024; // 10 MB

function createEmptyState(): TelegramPersistedState {
  return {
    version: 1,
    lastUpdateId: 0,
    lastSyncedAt: null,
    lastSyncStatus: 'idle',
    lastSyncMessage: '',
    channelTitle: '',
    channelUsername: '',
    posts: [],
    detectedSongs: [],
    activeDesign: null,
    designHistory: [],
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

function luminance(r: number, g: number, b: number): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function saturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === 0) return 0;
  return (max - min) / max;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  weightB: number
): string {
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(
    a[0] + (b[0] - a[0]) * w,
    a[1] + (b[1] - a[1]) * w,
    a[2] + (b[2] - a[2]) * w
  );
}

function colorDistance(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function fallbackPalette(): TelegramPalette {
  return {
    themeSurfaceMode: 'dark',
    themeBg: '#0B1220',
    themeSurface: '#132038',
    themeInk: '#F4F7FB',
    themeAccent: '#38BDF8',
    highlightA: '#38BDF8',
    highlightB: '#818CF8',
    swatches: ['#0B1220', '#132038', '#38BDF8', '#818CF8'],
  };
}

function extractPaletteFromBuffer(buffer: Buffer, mimeType: string): TelegramPalette {
  let pixels: Uint8Array | Buffer | null = null;
  let width = 0;
  let height = 0;

  try {
    if (mimeType.includes('png')) {
      const png = PNG.sync.read(buffer);
      pixels = png.data;
      width = png.width;
      height = png.height;
    } else if (mimeType.includes('jpeg') || mimeType.includes('jpg')) {
      const decoded = jpeg.decode(buffer, { useTArray: true, formatAsRGBA: true });
      pixels = decoded.data;
      width = decoded.width;
      height = decoded.height;
    }
  } catch (err) {
    console.warn('Palette decode fallback:', err instanceof Error ? err.message : 'unknown');
    return fallbackPalette();
  }

  if (!pixels || width === 0 || height === 0) {
    return fallbackPalette();
  }

  const totalPixels = width * height;
  const step = Math.max(1, Math.floor(totalPixels / 2500));
  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();

  let avgR = 0;
  let avgG = 0;
  let avgB = 0;
  let sampleCount = 0;

  for (let i = 0; i < totalPixels; i += step) {
    const idx = i * 4;
    const r = pixels[idx];
    const g = pixels[idx + 1];
    const b = pixels[idx + 2];
    const a = pixels[idx + 3];
    if (a < 180) continue;

    avgR += r;
    avgG += g;
    avgB += b;
    sampleCount += 1;

    // Quantize into 24-step buckets for clean dominant clustering
    const br = Math.round(r / 24) * 24;
    const bg = Math.round(g / 24) * 24;
    const bb = Math.round(b / 24) * 24;
    const key = `${br},${bg},${bb}`;
    const entry = buckets.get(key);
    if (entry) {
      entry.r += r;
      entry.g += g;
      entry.b += b;
      entry.count += 1;
    } else {
      buckets.set(key, { r, g, b, count: 1 });
    }
  }

  if (sampleCount === 0 || buckets.size === 0) {
    return fallbackPalette();
  }

  avgR /= sampleCount;
  avgG /= sampleCount;
  avgB /= sampleCount;

  const sorted = Array.from(buckets.values())
    .map((entry) => {
      const r = entry.r / entry.count;
      const g = entry.g / entry.count;
      const b = entry.b / entry.count;
      const sat = saturation(r, g, b);
      const lum = luminance(r, g, b);
      return {
        rgb: [r, g, b] as [number, number, number],
        hex: rgbToHex(r, g, b),
        count: entry.count,
        sat,
        lum,
        // Favor saturated, mid-luminance hues for accent selection
        accentScore: entry.count * (0.25 + sat * 2.4) * (lum > 0.16 && lum < 0.85 ? 1 : 0.35),
      };
    })
    .sort((a, b) => b.count - a.count);

  const primaryDominant = sorted[0]?.rgb || [avgR, avgG, avgB];
  const avgLum = luminance(avgR, avgG, avgB);
  const isDark = avgLum < 0.56;

  // Pick a vivid accent with clear distance from background
  const byAccent = [...sorted].sort((a, b) => b.accentScore - a.accentScore);
  const accentEntry = byAccent.find((c) => colorDistance(c.rgb, primaryDominant) > 40) || byAccent[0];
  let accentRgb = accentEntry ? accentEntry.rgb : ([56, 189, 248] as [number, number, number]);

  // Ensure accessible accent contrast relative to mode
  if (isDark && luminance(accentRgb[0], accentRgb[1], accentRgb[2]) < 0.38) {
    const lifted = mixRgb(accentRgb, [255, 255, 255], 0.35);
    accentRgb = hexToRgb(lifted);
  } else if (!isDark && luminance(accentRgb[0], accentRgb[1], accentRgb[2]) > 0.65) {
    const deepened = mixRgb(accentRgb, [15, 23, 42], 0.35);
    accentRgb = hexToRgb(deepened);
  }

  const secondaryEntry =
    byAccent.find((c) => colorDistance(c.rgb, accentRgb) > 55) || sorted[1] || accentEntry;
  const highlightARgb = accentRgb;
  const highlightBRgb = secondaryEntry ? secondaryEntry.rgb : accentRgb;

  const themeBg = isDark
    ? mixRgb(primaryDominant, [8, 12, 22], 0.72)
    : mixRgb(primaryDominant, [246, 248, 252], 0.84);
  const themeSurface = isDark
    ? mixRgb(primaryDominant, [16, 24, 38], 0.58)
    : mixRgb(primaryDominant, [255, 255, 255], 0.9);
  const themeInk = isDark ? '#F5F7FB' : '#0F172A';
  const themeAccent = rgbToHex(accentRgb[0], accentRgb[1], accentRgb[2]);
  const highlightA = rgbToHex(highlightARgb[0], highlightARgb[1], highlightARgb[2]);
  const highlightB = rgbToHex(highlightBRgb[0], highlightBRgb[1], highlightBRgb[2]);

  const swatches = Array.from(
    new Set([themeBg, themeSurface, themeAccent, highlightB, ...sorted.slice(0, 4).map((s) => s.hex)])
  ).slice(0, 5);

  return {
    themeSurfaceMode: isDark ? 'dark' : 'light',
    themeBg,
    themeSurface,
    themeInk,
    themeAccent,
    highlightA,
    highlightB,
    swatches,
  };
}

function safeCompareSecret(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function normalizeChannelTarget(raw: string): string {
  const s = String(raw || '').trim();
  // Accept https://t.me/username or t.me/username or @username or -100...
  const urlMatch = s.match(/^(?:https?:\/\/)?(?:www\.)?t\.me\/(?:s\/)?([A-Za-z0-9_]+)\/?$/i);
  if (urlMatch) return `@${urlMatch[1]}`;
  if (/^-?\d+$/.test(s)) return s;
  if (s.startsWith('@')) return s;
  if (/^[A-Za-z0-9_]{4,}$/.test(s)) return `@${s}`;
  return s;
}

function decodeHtmlEntities(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, dec) => {
      const cp = Number(dec);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractTagInnerBalanced(block: string, classPrefix: string): string {
  const openRe = new RegExp(`<div[^>]+class="[^"]*${classPrefix}[^"]*"[^>]*>`, 'i');
  const m = openRe.exec(block);
  if (!m || m.index === undefined) return '';
  let i = m.index + m[0].length;
  let depth = 1;
  while (i < block.length && depth > 0) {
    const nextOpen = block.indexOf('<div', i);
    const nextClose = block.indexOf('</div>', i);
    if (nextClose === -1) break;
    if (nextOpen !== -1 && nextOpen < nextClose) {
      depth += 1;
      i = nextOpen + 4;
    } else {
      depth -= 1;
      if (depth === 0) {
        return block.slice(m.index + m[0].length, nextClose);
      }
      i = nextClose + 6;
    }
  }
  return '';
}

async function fetchPublicChannelWebPosts(username: string): Promise<{
  channelTitle: string;
  channelUsername: string;
  posts: TelegramPost[];
}> {
  const cleanUser = username.replace(/^@/, '').trim();
  if (!cleanUser || !/^[A-Za-z0-9_]{3,64}$/.test(cleanUser)) {
    return { channelTitle: '', channelUsername: '', posts: [] };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(`https://t.me/s/${encodeURIComponent(cleanUser)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; StarVisionSync/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      return { channelTitle: '', channelUsername: cleanUser, posts: [] };
    }
    const html = await res.text();
    const titleHtml = extractTagInnerBalanced(html, 'tgme_channel_info_header_title');
    const channelTitle = titleHtml ? decodeHtmlEntities(titleHtml).slice(0, 120) : '';

    const blocks = html.split(/<div[^>]+class="[^"]*tgme_widget_message_wrap[^"]*"/i).slice(1);
    const posts: TelegramPost[] = [];

    for (const block of blocks) {
      if (/tgme_widget_message_service/i.test(block)) continue;
      const postAttr = block.match(/data-post="([^"/]+)\/(\d+)"/i);
      if (!postAttr) continue;
      const postUser = postAttr[1];
      const messageId = Number(postAttr[2]);
      if (!Number.isFinite(messageId) || messageId <= 0) continue;

      const rawTextHtml = extractTagInnerBalanced(block, 'tgme_widget_message_text');
      const text = rawTextHtml ? decodeHtmlEntities(rawTextHtml).slice(0, 4000) : '';

      const links: TelegramEntityLink[] = [];
      const seenLinks = new Set<string>();
      const pushWebLink = (label: string, rawUrl: string) => {
        const safe = sanitizeSafeUrl(rawUrl);
        if (!safe || seenLinks.has(safe)) return;
        if (safe.toLowerCase().includes(`t.me/${postUser.toLowerCase()}/${messageId}`)) return;
        seenLinks.add(safe);
        links.push({ label: (label || safe).trim().slice(0, 120), url: safe });
      };
      if (rawTextHtml) {
        const linkRe = /<a[^>]+href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
        let lm: RegExpExecArray | null;
        while ((lm = linkRe.exec(rawTextHtml)) !== null) {
          pushWebLink(decodeHtmlEntities(lm[2]), lm[1]);
        }
      }
      if (text) {
        const plainUrls = text.match(/https?:\/\/[^\s<>"')]+/gi) || [];
        for (const u of plainUrls.slice(0, 6)) {
          pushWebLink(u, u);
        }
      }

      const media: TelegramMediaItem[] = [];
      const seenMediaUrls = new Set<string>();
      const photoRe = /tgme_widget_message_photo_wrap[^>]*style="[^"]*background-image:url\(['"]?([^'")]+)['"]?\)/gi;
      let pm: RegExpExecArray | null;
      let pIdx = 0;
      while ((pm = photoRe.exec(block)) !== null) {
        const safePhoto = sanitizeSafeUrl(pm[1]);
        if (!safePhoto || seenMediaUrls.has(safePhoto)) continue;
        seenMediaUrls.add(safePhoto);
        media.push({
          type: 'photo',
          fileId: `web_photo_${messageId}_${pIdx++}`,
          proxyUrl: safePhoto,
        });
      }

      const videoRe = /<video[^>]+src="([^"]+)"/gi;
      let vm: RegExpExecArray | null;
      let vIdx = 0;
      while ((vm = videoRe.exec(block)) !== null) {
        const safeVideo = sanitizeSafeUrl(vm[1]);
        if (!safeVideo || seenMediaUrls.has(safeVideo)) continue;
        seenMediaUrls.add(safeVideo);
        media.push({
          type: 'video',
          fileId: `web_video_${messageId}_${vIdx++}`,
          mimeType: 'video/mp4',
          proxyUrl: safeVideo,
        });
      }

      if (!text && media.length === 0) continue;

      const timeMatch = block.match(/<time[^>]+datetime="([^"]+)"/i);
      const parsedTime = timeMatch ? Date.parse(timeMatch[1]) : NaN;
      const publishedAt = Number.isFinite(parsedTime)
        ? new Date(parsedTime).toISOString()
        : new Date().toISOString();
      const editedAt = /tgme_widget_message_edited/i.test(block)
        ? new Date().toISOString()
        : undefined;

      posts.push({
        id: `tg_web_${postUser}_${messageId}`,
        messageId,
        channelUsername: postUser,
        postUrl: `https://t.me/${postUser}/${messageId}`,
        text,
        links: links.slice(0, 10),
        media: media.slice(0, 12),
        publishedAt,
        editedAt,
        updatedAt: new Date().toISOString(),
      });
    }

    return { channelTitle, channelUsername: cleanUser, posts };
  } catch {
    return { channelTitle: '', channelUsername: cleanUser, posts: [] };
  } finally {
    clearTimeout(timer);
  }
}

function matchesConfiguredChannel(
  chat: TgMessage['chat'],
  configured: string,
  resolvedNumericId?: string
): boolean {
  if (!configured && !resolvedNumericId) return false;
  if (resolvedNumericId && String(chat.id) === resolvedNumericId) return true;
  const target = normalizeChannelTarget(configured);
  if (/^-?\d+$/.test(target)) {
    return String(chat.id) === target;
  }
  const cleanUser = target.replace(/^@/, '').toLowerCase();
  return Boolean(chat.username && chat.username.toLowerCase() === cleanUser);
}

function extractEntityLinks(text: string, entities?: TgMessageEntity[]): TelegramEntityLink[] {
  const found: TelegramEntityLink[] = [];
  const seen = new Set<string>();

  const pushLink = (label: string, rawUrl: string) => {
    const safeUrl = sanitizeSafeUrl(rawUrl.startsWith('www.') ? `https://${rawUrl}` : rawUrl);
    if (!safeUrl || seen.has(safeUrl)) return;
    seen.add(safeUrl);
    found.push({ label: (label || safeUrl).trim().slice(0, 120), url: safeUrl });
  };

  if (Array.isArray(entities) && text) {
    for (const ent of entities) {
      if (ent.type === 'text_link' && ent.url) {
        const snippet = text.slice(ent.offset, ent.offset + ent.length) || ent.url;
        pushLink(snippet, ent.url);
      } else if (ent.type === 'url') {
        const rawUrl = text.slice(ent.offset, ent.offset + ent.length);
        pushLink(rawUrl, rawUrl);
      }
    }
  }

  // Fallback regex scan for plain https links inside text
  if (text) {
    const matches = text.match(/https?:\/\/[^\s<>"')]+/gi) || [];
    for (const m of matches.slice(0, 8)) {
      pushLink(m, m);
    }
  }

  return found.slice(0, 10);
}

function extractMediaFromMessage(msg: TgMessage): TelegramMediaItem[] {
  const items: TelegramMediaItem[] = [];
  if (Array.isArray(msg.photo) && msg.photo.length > 0) {
    // Pick highest resolution photo
    const sorted = [...msg.photo].sort(
      (a, b) => (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0)
    );
    const largest = sorted[0];
    if (largest?.file_id && FILE_ID_RE.test(largest.file_id)) {
      items.push({
        type: 'photo',
        fileId: largest.file_id,
        fileUniqueId: largest.file_unique_id,
        width: largest.width,
        height: largest.height,
        proxyUrl: `/api/telegram/media/${encodeURIComponent(largest.file_id)}`,
      });
    }
  }

  if (msg.video?.file_id && FILE_ID_RE.test(msg.video.file_id)) {
    const thumbId = msg.video.thumbnail?.file_id || msg.video.thumb?.file_id;
    items.push({
      type: 'video',
      fileId: msg.video.file_id,
      fileUniqueId: msg.video.file_unique_id,
      mimeType: msg.video.mime_type || 'video/mp4',
      fileName: msg.video.file_name,
      width: msg.video.width,
      height: msg.video.height,
      duration: msg.video.duration,
      thumbFileId: thumbId && FILE_ID_RE.test(thumbId) ? thumbId : undefined,
      proxyUrl: `/api/telegram/media/${encodeURIComponent(msg.video.file_id)}`,
      thumbProxyUrl:
        thumbId && FILE_ID_RE.test(thumbId)
          ? `/api/telegram/media/${encodeURIComponent(thumbId)}`
          : undefined,
    });
  }

  if (msg.animation?.file_id && FILE_ID_RE.test(msg.animation.file_id)) {
    const thumbId = msg.animation.thumbnail?.file_id || msg.animation.thumb?.file_id;
    items.push({
      type: 'animation',
      fileId: msg.animation.file_id,
      fileUniqueId: msg.animation.file_unique_id,
      mimeType: msg.animation.mime_type || 'video/mp4',
      fileName: msg.animation.file_name,
      width: msg.animation.width,
      height: msg.animation.height,
      duration: msg.animation.duration,
      thumbFileId: thumbId && FILE_ID_RE.test(thumbId) ? thumbId : undefined,
      proxyUrl: `/api/telegram/media/${encodeURIComponent(msg.animation.file_id)}`,
      thumbProxyUrl:
        thumbId && FILE_ID_RE.test(thumbId)
          ? `/api/telegram/media/${encodeURIComponent(thumbId)}`
          : undefined,
    });
  }

  if (msg.audio?.file_id && FILE_ID_RE.test(msg.audio.file_id)) {
    const thumbId = msg.audio.thumbnail?.file_id || msg.audio.thumb?.file_id;
    items.push({
      type: 'audio',
      fileId: msg.audio.file_id,
      fileUniqueId: msg.audio.file_unique_id,
      mimeType: msg.audio.mime_type || 'audio/mpeg',
      fileName: msg.audio.file_name,
      title: msg.audio.title,
      performer: msg.audio.performer,
      duration: msg.audio.duration,
      thumbFileId: thumbId && FILE_ID_RE.test(thumbId) ? thumbId : undefined,
      proxyUrl: `/api/telegram/media/${encodeURIComponent(msg.audio.file_id)}`,
      thumbProxyUrl:
        thumbId && FILE_ID_RE.test(thumbId)
          ? `/api/telegram/media/${encodeURIComponent(thumbId)}`
          : undefined,
    });
  }

  if (msg.document?.file_id && FILE_ID_RE.test(msg.document.file_id)) {
    const mime = msg.document.mime_type || '';
    const isImage = mime.startsWith('image/');
    const isVideo = mime.startsWith('video/');
    const isAudio = mime.startsWith('audio/');
    const thumbId = msg.document.thumbnail?.file_id || msg.document.thumb?.file_id;
    items.push({
      type: isImage ? 'photo' : isVideo ? 'video' : isAudio ? 'audio' : 'document',
      fileId: msg.document.file_id,
      fileUniqueId: msg.document.file_unique_id,
      mimeType: mime,
      fileName: msg.document.file_name,
      thumbFileId: thumbId && FILE_ID_RE.test(thumbId) ? thumbId : undefined,
      proxyUrl: `/api/telegram/media/${encodeURIComponent(msg.document.file_id)}`,
      thumbProxyUrl:
        thumbId && FILE_ID_RE.test(thumbId)
          ? `/api/telegram/media/${encodeURIComponent(thumbId)}`
          : undefined,
    });
  }

  return items;
}

function parseSongFromPost(post: TelegramPost): TelegramDetectedSong | null {
  const audio = post.media.find((m) => m.type === 'audio');
  return parseSongRecord({
    messageId: post.messageId,
    text: post.text || '',
    publishedAt: post.publishedAt,
    postUrl: post.postUrl,
    requireNewCountryTag: true,
    audio: audio
      ? {
          performer: audio.performer,
          title: audio.title,
          fileName: audio.fileName,
          duration: audio.duration,
          proxyUrl: audio.proxyUrl,
        }
      : undefined,
  });
}

class TelegramService {
  private state: TelegramPersistedState;
  private writeChain: Promise<void> = Promise.resolve();
  private pollTimer: NodeJS.Timeout | null = null;
  private isSyncing = false;
  private lastManualSyncAt = 0;
  private retryAfterUntil = 0;
  private filePathCache = new Map<string, { filePath: string; expiresAt: number }>();
  private resolvedChannelId = '';
  private lastChatLookupAt = 0;
  private onChangeCallback: ((reason: string) => void) | null = null;

  constructor() {
    this.state = this.loadState();
  }

  setChangeCallback(cb: (reason: string) => void) {
    this.onChangeCallback = cb;
  }

  private getBotToken(): string {
    return (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  }

  private getChannelId(): string {
    return (process.env.TELEGRAM_CHANNEL_ID || '').trim();
  }

  private getAdminTelegramId(): string {
    return (process.env.TELEGRAM_ADMIN_USER_ID || '').trim();
  }

  private getWebhookSecret(): string {
    return (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
  }

  private isPollingEnabled(): boolean {
    const raw = (process.env.TELEGRAM_POLLING_ENABLED || 'true').trim().toLowerCase();
    return raw !== 'false' && raw !== '0';
  }

  isConfigured(): boolean {
    return Boolean(this.getBotToken() && this.getChannelId());
  }

  verifyWebhookSecret(headerValue: string | undefined): boolean {
    const configured = this.getWebhookSecret();
    if (!configured) return true;
    if (!headerValue) return false;
    return safeCompareSecret(headerValue.trim(), configured);
  }

  private loadState(): TelegramPersistedState {
    try {
      fs.mkdirSync(DESIGN_DIR, { recursive: true });
      const readPath = fs.existsSync(TG_STATE_FILE)
        ? TG_STATE_FILE
        : IS_SERVERLESS && fs.existsSync(BUNDLED_TG_STATE_FILE)
          ? BUNDLED_TG_STATE_FILE
          : '';
      if (!readPath) {
        const empty = createEmptyState();
        this.writeAtomicSync(empty);
        return empty;
      }
      const raw = fs.readFileSync(readPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<TelegramPersistedState>;
      const loadedPosts = Array.isArray(parsed.posts) ? parsed.posts.slice(0, MAX_POSTS) : [];
      const detectedSongs: TelegramDetectedSong[] = [];
      for (const post of loadedPosts) {
        const song = parseSongFromPost(post);
        if (song) {
          detectedSongs.push(song);
          if (detectedSongs.length >= MAX_DETECTED_SONGS) break;
        }
      }
      return {
        version: 1,
        lastUpdateId: typeof parsed.lastUpdateId === 'number' ? parsed.lastUpdateId : 0,
        lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
        lastSyncStatus: parsed.lastSyncStatus || 'idle',
        lastSyncMessage: typeof parsed.lastSyncMessage === 'string' ? parsed.lastSyncMessage : '',
        channelTitle: typeof parsed.channelTitle === 'string' ? parsed.channelTitle : '',
        channelUsername: typeof parsed.channelUsername === 'string' ? parsed.channelUsername : '',
        posts: loadedPosts,
        detectedSongs,
        activeDesign: parsed.activeDesign || null,
        designHistory: Array.isArray(parsed.designHistory) ? parsed.designHistory.slice(0, 20) : [],
      };
    } catch (err) {
      console.error('Failed to load telegram state, starting fresh:', err);
      const empty = createEmptyState();
      this.writeAtomicSync(empty);
      return empty;
    }
  }

  private writeAtomicSync(data: TelegramPersistedState) {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${TG_STATE_FILE}.tmp.${process.pid}.${Date.now()}`;
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
      fs.renameSync(tmp, TG_STATE_FILE);
    } catch {
      // Ignore write failures on read-only serverless filesystems
    }
  }

  private async saveState(): Promise<void> {
    const snapshot = JSON.stringify(this.state, null, 2);
    this.writeChain = this.writeChain
      .then(async () => {
        await fs.promises.mkdir(DATA_DIR, { recursive: true });
        const tmp = `${TG_STATE_FILE}.tmp.${process.pid}.${Date.now()}`;
        await fs.promises.writeFile(tmp, snapshot, 'utf8');
        await fs.promises.rename(tmp, TG_STATE_FILE);
      })
      .catch(() => {
        // Keep in-memory state if filesystem is read-only
      });
    return this.writeChain;
  }

  async ensureFreshForServerless(): Promise<void> {
    if (this.isSyncing) return;
    if (this.isConfigured() && !this.isPollingEnabled() && this.state.posts.length > 2) return;
    const lastMs = this.state.lastSyncedAt ? Date.parse(this.state.lastSyncedAt) : 0;
    const isStale = !Number.isFinite(lastMs) || Date.now() - lastMs >= SYNC_INTERVAL_MS;
    const needsBackfill = this.state.posts.length <= 2;
    if (isStale || needsBackfill) {
      try {
        await this.syncNow(false);
      } catch {
        // Keep serving last known state
      }
    }
  }

  private resolvePublicChannelUsername(): string {
    if (this.state.channelUsername && /^[A-Za-z0-9_]{3,64}$/.test(this.state.channelUsername)) {
      return this.state.channelUsername;
    }
    const target = normalizeChannelTarget(this.getChannelId());
    if (target.startsWith('@')) {
      const clean = target.slice(1).trim();
      if (/^[A-Za-z0-9_]{3,64}$/.test(clean)) return clean;
    }
    return 'star_visionsc';
  }

  private recomputeDetectedSongs(): void {
    const songs: TelegramDetectedSong[] = [];
    for (const post of this.state.posts) {
      const song = parseSongFromPost(post);
      if (song) {
        songs.push(song);
        if (songs.length >= MAX_DETECTED_SONGS) break;
      }
    }
    this.state.detectedSongs = songs;
  }

  private mergePublicChannelPosts(scraped: TelegramPost[]): number {
    if (scraped.length === 0) return 0;
    let changedCount = 0;
    const byMsgId = new Map<number, TelegramPost>();
    for (const p of this.state.posts) {
      byMsgId.set(p.messageId, p);
    }

    for (const sp of scraped) {
      const existing = byMsgId.get(sp.messageId);
      if (!existing) {
        this.state.posts.push(sp);
        byMsgId.set(sp.messageId, sp);
        changedCount += 1;
      } else {
        let updated = false;
        if (sp.text && (!existing.text || (existing.id.startsWith('tg_web_') && sp.text !== existing.text))) {
          existing.text = sp.text;
          existing.links = sp.links.length > 0 ? sp.links : existing.links;
          updated = true;
        }
        if (sp.links.length > existing.links.length) {
          existing.links = sp.links;
          updated = true;
        }
        const existingHasBotMedia = existing.media.some((m) => m.fileId && !m.fileId.startsWith('web_'));
        if (!existingHasBotMedia && sp.media.length > 0 && existing.media.length === 0) {
          existing.media = sp.media;
          updated = true;
        }
        if (!existing.postUrl && sp.postUrl) {
          existing.postUrl = sp.postUrl;
          updated = true;
        }
        if (!existing.channelUsername && sp.channelUsername) {
          existing.channelUsername = sp.channelUsername;
          updated = true;
        }
        if (updated) {
          existing.updatedAt = new Date().toISOString();
          changedCount += 1;
        }
      }
    }

    if (changedCount > 0) {
      this.state.posts.sort((a, b) => {
        const tb = Date.parse(b.publishedAt) || 0;
        const ta = Date.parse(a.publishedAt) || 0;
        if (tb !== ta) return tb - ta;
        return b.messageId - a.messageId;
      });
      if (this.state.posts.length > MAX_POSTS) {
        this.state.posts = this.state.posts.slice(0, MAX_POSTS);
      }
      this.recomputeDetectedSongs();
    }
    return changedCount;
  }

  private async callTelegramApi<T>(method: string, body?: Record<string, unknown>): Promise<T> {
    const token = this.getBotToken();
    if (!token) {
      throw new Error('TELEGRAM_BOT_TOKEN is not configured.');
    }
    const url = `https://api.telegram.org/bot${token}/${method}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
        signal: controller.signal,
      });
      const json = (await res.json()) as {
        ok: boolean;
        result?: T;
        error_code?: number;
        description?: string;
        parameters?: { retry_after?: number };
      };
      if (!res.ok || !json.ok) {
        if (res.status === 429 || json.error_code === 429) {
          const retrySec = Math.max(5, Math.min(300, Number(json.parameters?.retry_after) || 60));
          this.retryAfterUntil = Date.now() + retrySec * 1000;
          const err = new Error(`Telegram rate limit reached. Retrying after ${retrySec}s.`);
          (err as Error & { code?: string }).code = 'RATE_LIMITED';
          throw err;
        }
        // Sanitize message so bot token is never leaked
        const safeDesc = String(json.description || `HTTP ${res.status}`).replaceAll(token, '[REDACTED]');
        throw new Error(safeDesc);
      }
      return json.result as T;
    } finally {
      clearTimeout(timer);
    }
  }

  private async sendReply(chatId: number, text: string, replyToId?: number) {
    try {
      await this.callTelegramApi('sendMessage', {
        chat_id: chatId,
        text: text.slice(0, 1000),
        reply_to_message_id: replyToId,
      });
    } catch {
      // Never break update processing if reply cannot be sent
    }
  }

  async resolveTelegramFilePath(fileId: string): Promise<string> {
    if (!FILE_ID_RE.test(fileId)) {
      throw new Error('Invalid Telegram file ID.');
    }
    const cached = this.filePathCache.get(fileId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.filePath;
    }
    const fileInfo = await this.callTelegramApi<{ file_path?: string }>('getFile', {
      file_id: fileId,
    });
    const fp = String(fileInfo?.file_path || '');
    if (!fp || fp.includes('..') || !/^[a-zA-Z0-9_./-]+$/.test(fp)) {
      throw new Error('Invalid file path returned from Telegram.');
    }
    this.filePathCache.set(fileId, {
      filePath: fp,
      expiresAt: Date.now() + 45 * 60 * 1000, // Telegram file URLs stay valid ~1 hour
    });
    return fp;
  }

  async downloadTelegramFileBuffer(fileId: string): Promise<{ buffer: Buffer; mimeType: string; filePath: string }> {
    const token = this.getBotToken();
    const fp = await this.resolveTelegramFilePath(fileId);
    const url = new URL(`https://api.telegram.org/file/bot${token}/${fp}`);
    if (url.hostname !== 'api.telegram.org' || url.protocol !== 'https:') {
      throw new Error('Blocked unexpected media host.');
    }

    const res = await fetch(url.toString());
    if (!res.ok) {
      throw new Error(`Failed to fetch Telegram media (${res.status}).`);
    }
    const contentLength = Number(res.headers.get('content-length') || '0');
    if (contentLength > MAX_DESIGN_BYTES * 3) {
      throw new Error('Telegram file exceeds allowed size limit.');
    }
    const arrayBuf = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const ext = path.extname(fp).toLowerCase();
    const headerMime = (res.headers.get('content-type') || '').split(';')[0].trim();
    const mimeType =
      headerMime && headerMime !== 'application/octet-stream'
        ? headerMime
        : ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.gif'
              ? 'image/gif'
              : ext === '.mp4'
                ? 'video/mp4'
                : ext === '.mp3'
                  ? 'audio/mpeg'
                  : ext === '.ogg' || ext === '.oga'
                    ? 'audio/ogg'
                    : ext === '.m4a'
                      ? 'audio/mp4'
                      : ext === '.wav'
                        ? 'audio/wav'
                        : ext === '.flac'
                          ? 'audio/flac'
                          : 'image/jpeg';
    return { buffer, mimeType, filePath: fp };
  }

  private upsertChannelPost(msg: TgMessage, isEdit: boolean, options?: { allowAdminDirect?: boolean }) {
    const configured = this.getChannelId();
    const isDirectAdminImport = Boolean(options?.allowAdminDirect);
    if (!isDirectAdminImport && !matchesConfiguredChannel(msg.chat, configured, this.resolvedChannelId)) {
      return false;
    }

    if (!isDirectAdminImport) {
      if (msg.chat.title) this.state.channelTitle = msg.chat.title;
      if (msg.chat.username) this.state.channelUsername = msg.chat.username;
    }

    const text = String(msg.text || msg.caption || '').trim().slice(0, 4000);
    const entities = msg.entities || msg.caption_entities;
    const links = extractEntityLinks(text, entities);
    const media = extractMediaFromMessage(msg);

    // Skip empty service updates with neither text nor media
    if (!text && media.length === 0) return false;

    const rawDateSec = Number(msg.date);
    const safePublishedMs =
      Number.isFinite(rawDateSec) && rawDateSec > 0 ? rawDateSec * 1000 : Date.now();
    const publishedAt = new Date(safePublishedMs).toISOString();
    const rawEditSec = Number(msg.edit_date);
    const editedAt =
      Number.isFinite(rawEditSec) && rawEditSec > 0
        ? new Date(rawEditSec * 1000).toISOString()
        : isEdit
          ? new Date().toISOString()
          : undefined;
    const username = isDirectAdminImport
      ? this.state.channelUsername
      : msg.chat.username || this.state.channelUsername;
    const postUrl =
      !isDirectAdminImport && username ? `https://t.me/${username}/${msg.message_id}` : undefined;

    // Group Telegram albums (media_group_id) into a single clean feed card
    if (msg.media_group_id) {
      const existingGroup = this.state.posts.find((p) => p.mediaGroupId === msg.media_group_id);
      if (existingGroup) {
        for (const m of media) {
          if (!existingGroup.media.some((em) => em.fileId === m.fileId)) {
            existingGroup.media.push(m);
          }
        }
        if (text && (!existingGroup.text || isEdit)) {
          existingGroup.text = text;
          existingGroup.links = links;
        }
        if (editedAt) existingGroup.editedAt = editedAt;
        existingGroup.updatedAt = new Date().toISOString();
        return true;
      }
    }

    const postId = isDirectAdminImport
      ? `tg_admin_${msg.message_id}`
      : `tg_${msg.chat.id}_${msg.message_id}`;
    const existingIdx = this.state.posts.findIndex((p) => p.id === postId);

    const record: TelegramPost = {
      id: postId,
      messageId: msg.message_id,
      mediaGroupId: msg.media_group_id,
      channelUsername: username || undefined,
      postUrl,
      text,
      links,
      media,
      publishedAt,
      editedAt,
      updatedAt: new Date().toISOString(),
    };

    if (existingIdx !== -1) {
      this.state.posts[existingIdx] = record;
    } else {
      this.state.posts.unshift(record);
    }

    this.state.posts.sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
    if (this.state.posts.length > MAX_POSTS) {
      this.state.posts = this.state.posts.slice(0, MAX_POSTS);
    }

    // Automatically parse song/audio entry ONLY when tagged with #newcountry
    const parsedSong = parseSongFromPost(record);
    const targetSongId = `song_${record.messageId}`;
    if (parsedSong) {
      const sIdx = this.state.detectedSongs.findIndex((s) => s.id === parsedSong.id);
      if (sIdx !== -1) {
        this.state.detectedSongs[sIdx] = parsedSong;
      } else {
        this.state.detectedSongs.unshift(parsedSong);
      }
      this.state.detectedSongs = this.state.detectedSongs.slice(0, MAX_DETECTED_SONGS);
    } else {
      // Remove stale detected song if post was edited to remove #newcountry
      this.state.detectedSongs = this.state.detectedSongs.filter((s) => s.id !== targetSongId);
    }
    return true;
  }

  private isDesignCommand(text: string, hasImage = false): boolean {
    const trimmed = text.trim();
    if (/^[\/#]new[\s_-]*design(?:@\w+)?\b/i.test(trimmed)) return true;
    if (hasImage && /^\/new(?:@\w+)?(?:\s|$)/i.test(trimmed)) return true;
    return false;
  }

  private async handleAdminDesignCommand(msg: TgMessage): Promise<boolean> {
    const rawText = String(msg.caption || msg.text || '').trim();
    const hasImage = Boolean(
      (Array.isArray(msg.photo) && msg.photo.length > 0) ||
        (msg.document?.file_id && (msg.document.mime_type || '').startsWith('image/'))
    );
    if (!this.isDesignCommand(rawText, hasImage)) return false;

    const adminId = this.getAdminTelegramId();
    const senderId = msg.from?.id !== undefined ? String(msg.from.id) : '';

    // Strict admin-only verification using Telegram from.id
    if (!adminId || !senderId || senderId !== adminId) {
      console.warn(
        `Rejected unauthorized /new Design command from Telegram user ID: ${senderId || 'unknown'}`
      );
      if (msg.chat?.id && msg.chat.type === 'private') {
        await this.sendReply(
          msg.chat.id,
          `⛔ У вас немає прав на зміну дизайну сайту. Ця команда доступна лише адміністратору.\n\nВаш Telegram ID: ${senderId || 'невідомо'}\n(Якщо це ваш акаунт — вкажіть це число у змінній TELEGRAM_ADMIN_USER_ID на сервері.)`,
          msg.message_id
        );
      }
      return false;
    }

    // Extract image attachment (photo or image document)
    let fileId = '';
    if (Array.isArray(msg.photo) && msg.photo.length > 0) {
      const sorted = [...msg.photo].sort(
        (a, b) => (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0)
      );
      fileId = sorted[0]?.file_id || '';
    } else if (msg.document?.file_id && (msg.document.mime_type || '').startsWith('image/')) {
      fileId = msg.document.file_id;
    }

    if (!fileId || !FILE_ID_RE.test(fileId)) {
      await this.sendReply(
        msg.chat.id,
        'Прикріпіть фото (PNG або JPG) разом із командою /new Design у підписі.',
        msg.message_id
      );
      return false;
    }

    try {
      const { buffer, mimeType } = await this.downloadTelegramFileBuffer(fileId);
      if (buffer.length === 0 || buffer.length > MAX_DESIGN_BYTES) {
        await this.sendReply(
          msg.chat.id,
          'Зображення занадто велике (максимум 10 МБ).',
          msg.message_id
        );
        return false;
      }

      const ext = mimeType.includes('png')
        ? '.png'
        : mimeType.includes('webp')
          ? '.webp'
          : '.jpg';
      const version = (this.state.activeDesign?.version || 0) + 1;
      const safeFileName = `design-v${version}${ext}`;

      await fs.promises.mkdir(DESIGN_DIR, { recursive: true });
      const targetPath = path.resolve(DESIGN_DIR, safeFileName);
      if (!targetPath.startsWith(DESIGN_DIR + path.sep)) {
        throw new Error('Invalid target design path.');
      }
      await fs.promises.writeFile(targetPath, buffer);

      const palette = extractPaletteFromBuffer(buffer, mimeType);
      const caption = rawText
        .replace(/^[\/#]new(?:[\s_-]*design)?(?:@\w+)?\s*/i, '')
        .trim()
        .slice(0, 200);
      const updatedAt = new Date().toISOString();

      this.state.activeDesign = {
        active: true,
        version,
        imageFileName: safeFileName,
        mimeType,
        imageUrl: `/api/telegram/design/image?v=${version}`,
        palette,
        caption,
        updatedAt,
        updatedByTelegramId: senderId,
      };
      this.state.designHistory.unshift({
        version,
        caption,
        palette,
        updatedAt,
        updatedByTelegramId: senderId,
      });
      this.state.designHistory = this.state.designHistory.slice(0, 15);

      await this.saveState();
      this.onChangeCallback?.('telegram:design');

      await this.sendReply(
        msg.chat.id,
        `✅ Новий дизайн v${version} збережено й застосовано на сайті!\nПалітра: фон ${palette.themeBg}, акцент ${palette.themeAccent}.`,
        msg.message_id
      );
      return true;
    } catch (err) {
      console.error('Failed to process /new Design:', err instanceof Error ? err.message : err);
      await this.sendReply(
        msg.chat.id,
        'Не вдалося обробити зображення. Спробуйте надіслати JPG або PNG ще раз.',
        msg.message_id
      );
      return false;
    }
  }

  async processUpdate(update: TgUpdate): Promise<{
    changed: boolean;
    designChanged: boolean;
    rejectedReason?: 'not_admin' | 'no_origin' | 'wrong_channel';
    replyChatId?: number;
  }> {
    let changed = false;
    let designChanged = false;
    let rejectedReason: 'not_admin' | 'no_origin' | 'wrong_channel' | undefined;
    let replyChatId: number | undefined;

    if (typeof update.update_id === 'number' && update.update_id >= this.state.lastUpdateId) {
      this.state.lastUpdateId = update.update_id + 1;
    }

    if (update.channel_post) {
      const ok = this.upsertChannelPost(update.channel_post, false);
      if (ok) changed = true;
    }
    if (update.edited_channel_post) {
      const ok = this.upsertChannelPost(update.edited_channel_post, true);
      if (ok) changed = true;
    }
    if (update.message) {
      const handled = await this.handleAdminDesignCommand(update.message);
      if (handled) {
        designChanged = true;
      } else {
        // Also accept past-season channel posts forwarded to the bot strictly by the admin
        const adminId = this.getAdminTelegramId();
        const senderId = update.message.from?.id !== undefined ? String(update.message.from.id) : '';
        const originChat = update.message.forward_origin?.chat || update.message.forward_from_chat;
        const isPrivate = update.message.chat?.type === 'private';
        const trimmedText = typeof update.message.text === 'string' ? update.message.text.trim() : '';
        const isStartCmd = /^\/(start|myid|id)\b/i.test(trimmedText);

        if (isPrivate) {
          replyChatId = update.message.chat.id;
          if (isStartCmd) {
            await this.sendReply(
              update.message.chat.id,
              `Ваш Telegram ID: ${senderId || 'невідомо'}\n\n• Перешліть або надішліть сюди пости з каналу — вони автоматично перенесуться на сайт.\n• Надішліть фото (PNG/JPG) із підписом /new або /new Design, щоб змінити дизайн сайту.`,
              update.message.message_id
            );
          }
        }

        const msgHasImage = Boolean(
          (Array.isArray(update.message.photo) && update.message.photo.length > 0) ||
            (update.message.document?.file_id && (update.message.document.mime_type || '').startsWith('image/'))
        );

        if (
          !isStartCmd &&
          !this.isDesignCommand(String(update.message.caption || update.message.text || ''), msgHasImage)
        ) {
          if (!adminId || senderId !== adminId) {
            rejectedReason = 'not_admin';
          } else if (originChat) {
            if (!matchesConfiguredChannel(originChat, this.getChannelId(), this.resolvedChannelId)) {
              rejectedReason = 'wrong_channel';
            } else {
              const origMsgId =
                update.message.forward_origin?.message_id ||
                update.message.forward_from_message_id ||
                update.message.message_id;
              const origDate =
                update.message.forward_origin?.date ||
                update.message.forward_date ||
                update.message.date;
              const synthetic: TgMessage = {
                ...update.message,
                message_id: origMsgId,
                date: origDate,
                chat: originChat,
              };
              if (this.upsertChannelPost(synthetic, false)) {
                changed = true;
              }
            }
          } else if (isPrivate) {
            // Verified admin forwarded with hidden origin / privacy restriction or sent a post directly
            const rawText = String(update.message.text || update.message.caption || '').trim();
            const hasMedia = Boolean(
              (Array.isArray(update.message.photo) && update.message.photo.length > 0) ||
                update.message.video ||
                update.message.animation ||
                update.message.audio ||
                update.message.document
            );
            const looksLikeSlashCmd = rawText.startsWith('/');
            const rawFwdSec = Number(
              update.message.forward_origin?.date ||
                update.message.forward_date ||
                update.message.date
            );
            const safeFwdMs =
              Number.isFinite(rawFwdSec) && rawFwdSec > 0 ? rawFwdSec * 1000 : Date.now();
            const hasSong = !looksLikeSlashCmd && Boolean(
              parseSongRecord({
                messageId: update.message.message_id,
                text: rawText,
                publishedAt: new Date(safeFwdMs).toISOString(),
                requireNewCountryTag: true,
              })
            );
            if (!looksLikeSlashCmd && (hasMedia || rawText.length >= 15 || hasSong)) {
              const origDate =
                update.message.forward_origin?.date ||
                update.message.forward_date ||
                update.message.date;
              const synthetic: TgMessage = {
                ...update.message,
                date: origDate,
              };
              if (this.upsertChannelPost(synthetic, false, { allowAdminDirect: true })) {
                changed = true;
              }
            } else if (!looksLikeSlashCmd && rawText.length > 0) {
              rejectedReason = 'no_origin';
            }
          }
        }
      }
    }
    if (update.edited_message) {
      const handled = await this.handleAdminDesignCommand(update.edited_message);
      if (handled) designChanged = true;
    }

    if (changed || designChanged) {
      await this.saveState();
    }
    return { changed, designChanged, rejectedReason, replyChatId };
  }

  async syncNow(manual = false): Promise<{ ok: boolean; status: string; message: string; newPosts: number }> {
    if (manual && Date.now() - this.lastManualSyncAt < MANUAL_SYNC_COOLDOWN_MS) {
      return {
        ok: true,
        status: this.state.lastSyncStatus === 'idle' ? 'ok' : this.state.lastSyncStatus,
        message: 'Sync ran moments ago — showing latest cached channel posts.',
        newPosts: 0,
      };
    }

    if (this.isSyncing) {
      return { ok: true, status: 'syncing', message: 'Sync already in progress.', newPosts: 0 };
    }

    this.isSyncing = true;
    if (manual) this.lastManualSyncAt = Date.now();
    let newChanges = 0;

    // 1. Always scrape latest public channel web preview so cold starts & historical posts never disappear
    try {
      const publicUser = this.resolvePublicChannelUsername();
      const webFeed = await fetchPublicChannelWebPosts(publicUser);
      if (webFeed.channelTitle && !this.state.channelTitle) {
        this.state.channelTitle = webFeed.channelTitle;
      }
      if (webFeed.channelUsername && !this.state.channelUsername) {
        this.state.channelUsername = webFeed.channelUsername;
      }
      const mergedWebCount = this.mergePublicChannelPosts(webFeed.posts);
      newChanges += mergedWebCount;
    } catch {
      // Ignore transient public scrape errors
    }

    if (!this.isConfigured()) {
      try {
        this.state.lastSyncedAt = new Date().toISOString();
        if (this.state.posts.length > 0) {
          this.state.lastSyncStatus = 'ok';
          this.state.lastSyncMessage = `Синхронізовано публічний канал @${this.resolvePublicChannelUsername()} (постів: ${this.state.posts.length}). Для миттєвого webhook і /new Design додайте TELEGRAM_BOT_TOKEN та TELEGRAM_CHANNEL_ID.`;
          await this.saveState();
          if (newChanges > 0) this.onChangeCallback?.('telegram:feed');
          return { ok: true, status: 'ok', message: this.state.lastSyncMessage, newPosts: newChanges };
        }
        this.state.lastSyncStatus = 'unconfigured';
        this.state.lastSyncMessage =
          'Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHANNEL_ID on the server to enable live channel sync.';
        return { ok: false, status: 'unconfigured', message: this.state.lastSyncMessage, newPosts: 0 };
      } finally {
        this.isSyncing = false;
      }
    }

    if (Date.now() < this.retryAfterUntil) {
      const waitSec = Math.ceil((this.retryAfterUntil - Date.now()) / 1000);
      this.state.lastSyncStatus = 'rate_limited';
      this.state.lastSyncMessage = `Telegram rate limit active. Next retry in ${waitSec}s.`;
      this.isSyncing = false;
      return { ok: false, status: 'rate_limited', message: this.state.lastSyncMessage, newPosts: newChanges };
    }

    try {
      // Refresh channel metadata & verify bot admin rights every 5 min
      const targetChannel = normalizeChannelTarget(this.getChannelId());
      if (targetChannel && Date.now() - this.lastChatLookupAt > 5 * 60_000) {
        try {
          const [me, chatInfo] = await Promise.all([
            this.callTelegramApi<{ id: number; username?: string }>('getMe'),
            this.callTelegramApi<{
              id: number;
              type: string;
              title?: string;
              username?: string;
            }>('getChat', { chat_id: targetChannel }),
          ]);
          if (chatInfo?.id) {
            this.resolvedChannelId = String(chatInfo.id);
            if (chatInfo.title) this.state.channelTitle = chatInfo.title;
            if (chatInfo.username) this.state.channelUsername = chatInfo.username;
          }
          if (chatInfo?.type === 'channel' && me?.id) {
            try {
              const member = await this.callTelegramApi<{ status: string }>('getChatMember', {
                chat_id: chatInfo.id,
                user_id: me.id,
              });
              if (member.status !== 'administrator' && member.status !== 'creator') {
                this.state.lastSyncedAt = new Date().toISOString();
                this.state.lastSyncStatus = 'error';
                this.state.lastSyncMessage = `Бот @${me.username || 'bot'} не є адміністратором каналу «${chatInfo.title || targetChannel}». Додайте його в адміністратори каналу в Telegram.`;
                await this.saveState();
                return { ok: false, status: 'error', message: this.state.lastSyncMessage, newPosts: 0 };
              }
            } catch (memErr) {
              const desc = memErr instanceof Error ? memErr.message : '';
              if (desc.toLowerCase().includes('member list is inaccessible') || desc.toLowerCase().includes('forbidden')) {
                this.state.lastSyncedAt = new Date().toISOString();
                this.state.lastSyncStatus = 'error';
                this.state.lastSyncMessage = `Бот @${me.username || 'bot'} ще не доданий адміністратором у канал «${chatInfo.title || targetChannel}». Відкрийте канал → Налаштування → Адміністратори → Додати @${me.username || 'бота'}.`;
                await this.saveState();
                return { ok: false, status: 'error', message: this.state.lastSyncMessage, newPosts: 0 };
              }
            }
          }
          this.lastChatLookupAt = Date.now();
        } catch (chatErr) {
          const desc = chatErr instanceof Error ? chatErr.message : 'Unable to reach channel.';
          this.state.lastSyncedAt = new Date().toISOString();
          this.state.lastSyncStatus = 'error';
          this.state.lastSyncMessage = `Бот не бачить канал (${desc}). Перевірте TELEGRAM_CHANNEL_ID і чи додано бота адміністратором каналу.`;
          await this.saveState();
          return { ok: false, status: 'error', message: this.state.lastSyncMessage, newPosts: 0 };
        }
      }

      let anyDesign = false;
      let totalUpdatesSeen = 0;
      let rejectedNotAdmin = 0;
      let rejectedNoOrigin = 0;
      let rejectedWrongChannel = 0;
      let lastPrivateChatId: number | undefined;

      for (let page = 0; page < 5; page += 1) {
        const updates = await this.callTelegramApi<TgUpdate[]>('getUpdates', {
          offset: this.state.lastUpdateId || undefined,
          limit: 100,
          timeout: 0,
          allowed_updates: ['channel_post', 'edited_channel_post', 'message', 'edited_message'],
        });
        if (!Array.isArray(updates) || updates.length === 0) break;
        totalUpdatesSeen += updates.length;
        for (const u of updates) {
          const { changed, designChanged, rejectedReason, replyChatId } = await this.processUpdate(u);
          if (changed) newChanges += 1;
          if (designChanged) anyDesign = true;
          if (replyChatId) lastPrivateChatId = replyChatId;
          if (rejectedReason === 'not_admin') rejectedNotAdmin += 1;
          else if (rejectedReason === 'no_origin') rejectedNoOrigin += 1;
          else if (rejectedReason === 'wrong_channel') rejectedWrongChannel += 1;
        }
        if (updates.length < 100) break;
      }

      if (lastPrivateChatId) {
        if (newChanges > 0) {
          await this.sendReply(
            lastPrivateChatId,
            `✅ Перенесено постів із каналу на сайт: ${newChanges}. Усього в базі: ${this.state.posts.length}.`
          );
        } else if (rejectedNotAdmin > 0) {
          await this.sendReply(
            lastPrivateChatId,
            `⛔ Не вдалося прийняти переслані пости: цей Telegram-акаунт не збігається з TELEGRAM_ADMIN_USER_ID.\n\nВаш Telegram ID: ${lastPrivateChatId}\n(Вкажіть це число у змінній TELEGRAM_ADMIN_USER_ID на сервері.)`
          );
        } else if (rejectedNoOrigin > 0 || rejectedWrongChannel > 0) {
          await this.sendReply(
            lastPrivateChatId,
            `ℹ️ Пости не додано (${rejectedNoOrigin ? 'без посилання на канал — пересилайте без приховування автора' : `не з каналу @${this.state.channelUsername || targetChannel.replace(/^@/, '')}`}).`
          );
        }
      }

      this.state.lastSyncedAt = new Date().toISOString();
      this.state.lastSyncStatus = 'ok';
      if (newChanges > 0) {
        this.state.lastSyncMessage = `Синхронізовано нових/оновлених постів: ${newChanges}.`;
      } else if (rejectedNotAdmin > 0) {
        this.state.lastSyncMessage =
          `Отримано повідомлень у бот (${rejectedNotAdmin}), але їх надіслано не з акаунта TELEGRAM_ADMIN_USER_ID. Пересилайте пости зі свого адмін-акаунта Telegram або оновіть TELEGRAM_ADMIN_USER_ID.`;
      } else if (rejectedNoOrigin > 0) {
        this.state.lastSyncMessage =
          `Отримано повідомлень у бот (${rejectedNoOrigin}), але без джерела каналу. Пересилайте пости з @${this.state.channelUsername || targetChannel.replace(/^@/, '')} без приховування автора.`;
      } else if (rejectedWrongChannel > 0) {
        this.state.lastSyncMessage =
          `Отримано повідомлень у бот (${rejectedWrongChannel}), але вони переслані не з каналу @${this.state.channelUsername || targetChannel.replace(/^@/, '')}.`;
      } else if (this.state.posts.length === 0) {
        let extra = '';
        try {
          const wh = await this.callTelegramApi<{ url?: string; pending_update_count?: number }>('getWebhookInfo');
          if (wh?.url) {
            extra = ` (Увага: для бота активний webhook, тому polling не бачить нові повідомлення. Вимкніть webhook або надсилайте оновлення на /api/telegram/webhook.)`;
          } else if (totalUpdatesSeen === 0) {
            extra = ` (Останній update_id: ${this.state.lastUpdateId}. У черзі Telegram зараз 0 непрочитаних повідомлень.)`;
          }
        } catch {
          // ignore
        }
        this.state.lastSyncMessage =
          `Бот підключено, але нових постів або пересланих повідомлень не знайдено${extra}`;
      } else {
        this.state.lastSyncMessage = 'Стрічка каналу актуальна.';
      }
      await this.saveState();

      if (newChanges > 0) this.onChangeCallback?.('telegram:feed');
      if (anyDesign) this.onChangeCallback?.('telegram:design');

      return { ok: true, status: 'ok', message: this.state.lastSyncMessage, newPosts: newChanges };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Telegram sync failed.';
      const isRateLimited = (err as Error & { code?: string })?.code === 'RATE_LIMITED';
      this.state.lastSyncStatus = isRateLimited ? 'rate_limited' : 'error';
      this.state.lastSyncMessage = message.slice(0, 240);
      await this.saveState();
      return { ok: false, status: this.state.lastSyncStatus, message: this.state.lastSyncMessage, newPosts: 0 };
    } finally {
      this.isSyncing = false;
    }
  }

  startPolling() {
    if (this.pollTimer) return;
    if (!this.isConfigured() || !this.isPollingEnabled()) {
      return;
    }
    // Kick off initial sync shortly after server boot, then every 60 seconds
    setTimeout(() => {
      this.syncNow(false).catch(() => undefined);
    }, 3_000);
    this.pollTimer = setInterval(() => {
      this.syncNow(false).catch(() => undefined);
    }, SYNC_INTERVAL_MS);
  }

  getActiveDesignImagePath(): { filePath: string; mimeType: string } | null {
    const design = this.state.activeDesign;
    if (!design || !design.active || !design.imageFileName) return null;
    const base = path.basename(design.imageFileName);
    const resolved = path.resolve(DESIGN_DIR, base);
    if (!resolved.startsWith(DESIGN_DIR + path.sep)) return null;
    if (!fs.existsSync(resolved)) return null;
    return { filePath: resolved, mimeType: design.mimeType || 'image/jpeg' };
  }

  async clearActiveDesign(): Promise<void> {
    this.state.activeDesign = null;
    await this.saveState();
    this.onChangeCallback?.('telegram:design');
  }

  getPublicStatus() {
    const configured = this.isConfigured();
    const hasPosts = this.state.posts.length > 0;
    return {
      configured,
      hasAdminTelegramId: Boolean(this.getAdminTelegramId()),
      hasWebhookSecret: Boolean(this.getWebhookSecret()),
      pollingEnabled: this.isPollingEnabled(),
      syncIntervalSeconds: SYNC_INTERVAL_MS / 1000,
      lastSyncedAt: this.state.lastSyncedAt,
      lastSyncStatus: configured || hasPosts ? this.state.lastSyncStatus : 'unconfigured',
      lastSyncMessage:
        configured || hasPosts
          ? this.state.lastSyncMessage
          : 'Telegram Bot API is not configured yet.',
      channelTitle: this.state.channelTitle,
      channelUsername: this.state.channelUsername || this.resolvePublicChannelUsername(),
      postCount: this.state.posts.length,
      hasCustomDesign: Boolean(this.state.activeDesign?.active),
    };
  }

  getDetectedSongs(): TelegramDetectedSong[] {
    return this.state.detectedSongs;
  }

  getPublicFeed() {
    return {
      status: this.getPublicStatus(),
      posts: this.state.posts,
      detectedSongs: this.state.detectedSongs,
      activeDesign: this.state.activeDesign,
      designHistory: this.state.designHistory,
    };
  }

  getActiveDesign() {
    return {
      activeDesign: this.state.activeDesign,
      lastSyncedAt: this.state.lastSyncedAt,
    };
  }
}

export const telegramService = new TelegramService();
