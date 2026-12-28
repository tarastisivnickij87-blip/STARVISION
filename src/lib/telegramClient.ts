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

export interface TelegramDesignHistoryItem {
  version: number;
  caption: string;
  palette: TelegramPalette;
  updatedAt: string;
  updatedByTelegramId: string;
}

export interface TelegramStatus {
  configured: boolean;
  hasAdminTelegramId: boolean;
  hasWebhookSecret: boolean;
  pollingEnabled: boolean;
  syncIntervalSeconds: number;
  lastSyncedAt: string | null;
  lastSyncStatus: 'idle' | 'ok' | 'unconfigured' | 'rate_limited' | 'error' | 'unreachable';
  lastSyncMessage: string;
  channelTitle: string;
  channelUsername: string;
  postCount: number;
  hasCustomDesign: boolean;
}

export interface TelegramFeedPayload {
  status: TelegramStatus;
  posts: TelegramPost[];
  detectedSongs?: TelegramDetectedSong[];
  activeDesign: TelegramDesignState | null;
  designHistory: TelegramDesignHistoryItem[];
}

export const TELEGRAM_SYNC_INTERVAL_MS = 60_000;

export function makeUnreachableStatus(): TelegramStatus {
  return {
    configured: false,
    hasAdminTelegramId: false,
    hasWebhookSecret: false,
    pollingEnabled: false,
    syncIntervalSeconds: 60,
    lastSyncedAt: null,
    lastSyncStatus: 'unreachable',
    lastSyncMessage:
      'Серверний API Telegram ще не відповів. На Vercel перевірте, що додано змінні TELEGRAM_BOT_TOKEN та TELEGRAM_CHANNEL_ID у Settings → Environment Variables.',
    channelTitle: '',
    channelUsername: '',
    postCount: 0,
    hasCustomDesign: false,
  };
}

export async function fetchTelegramFeed(): Promise<TelegramFeedPayload | null> {
  try {
    const res = await fetch('/api/telegram/feed', {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return null;
    }
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    return (await res.json()) as TelegramFeedPayload;
  } catch {
    return null;
  }
}

export async function triggerTelegramSync(): Promise<{
  ok: boolean;
  status: string;
  message: string;
  newPosts: number;
  feed?: TelegramFeedPayload;
}> {
  try {
    const res = await fetch('/api/telegram/sync', {
      method: 'POST',
      headers: { Accept: 'application/json' },
    });
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return {
        ok: false,
        status: 'unreachable',
        message: `Серверний API Telegram повернув помилку (HTTP ${res.status}). Перевірте деплой api/telegram.js і змінні середовища на Vercel.`,
        newPosts: 0,
      };
    }
    return await res.json();
  } catch {
    return {
      ok: false,
      status: 'unreachable',
      message: 'Не вдалося з’єднатися із сервером для синхронізації.',
      newPosts: 0,
    };
  }
}
