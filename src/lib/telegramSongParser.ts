// Pure shared parser for Telegram channel posts & Telegram Desktop JSON exports
// Used on the client to import full past-season history securely via Firestore rules (isAdmin)

export interface ParsedTelegramSong {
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

export const COUNTRY_LOOKUP: Array<{ code: string; uk: string; en: string }> = [
  { code: 'UA', uk: 'Україна', en: 'Ukraine' },
  { code: 'TR', uk: 'Туреччина', en: 'Turkey' },
  { code: 'PL', uk: 'Польща', en: 'Poland' },
  { code: 'IT', uk: 'Італія', en: 'Italy' },
  { code: 'ES', uk: 'Іспанія', en: 'Spain' },
  { code: 'FR', uk: 'Франція', en: 'France' },
  { code: 'DE', uk: 'Німеччина', en: 'Germany' },
  { code: 'GB', uk: 'Велика Британія', en: 'United Kingdom' },
  { code: 'SE', uk: 'Швеція', en: 'Sweden' },
  { code: 'NO', uk: 'Норвегія', en: 'Norway' },
  { code: 'FI', uk: 'Фінляндія', en: 'Finland' },
  { code: 'NL', uk: 'Нідерланди', en: 'Netherlands' },
  { code: 'GR', uk: 'Греція', en: 'Greece' },
  { code: 'PT', uk: 'Португалія', en: 'Portugal' },
  { code: 'AT', uk: 'Австрія', en: 'Austria' },
  { code: 'CH', uk: 'Швейцарія', en: 'Switzerland' },
  { code: 'CZ', uk: 'Чехія', en: 'Czechia' },
  { code: 'IE', uk: 'Ірландія', en: 'Ireland' },
  { code: 'GE', uk: 'Грузія', en: 'Georgia' },
  { code: 'AM', uk: 'Вірменія', en: 'Armenia' },
  { code: 'AZ', uk: 'Азербайджан', en: 'Azerbaijan' },
  { code: 'IL', uk: 'Ізраїль', en: 'Israel' },
  { code: 'HR', uk: 'Хорватія', en: 'Croatia' },
  { code: 'RS', uk: 'Сербія', en: 'Serbia' },
  { code: 'RO', uk: 'Румунія', en: 'Romania' },
  { code: 'BG', uk: 'Болгарія', en: 'Bulgaria' },
  { code: 'LT', uk: 'Литва', en: 'Lithuania' },
  { code: 'LV', uk: 'Латвія', en: 'Latvia' },
  { code: 'EE', uk: 'Естонія', en: 'Estonia' },
  { code: 'MD', uk: 'Молдова', en: 'Moldova' },
  { code: 'BE', uk: 'Бельгія', en: 'Belgium' },
  { code: 'DK', uk: 'Данія', en: 'Denmark' },
  { code: 'IS', uk: 'Ісландія', en: 'Iceland' },
  { code: 'CY', uk: 'Кіпр', en: 'Cyprus' },
  { code: 'MT', uk: 'Мальта', en: 'Malta' },
  { code: 'SI', uk: 'Словенія', en: 'Slovenia' },
  { code: 'SK', uk: 'Словаччина', en: 'Slovakia' },
  { code: 'HU', uk: 'Угорщина', en: 'Hungary' },
  { code: 'AL', uk: 'Албанія', en: 'Albania' },
  { code: 'ME', uk: 'Чорногорія', en: 'Montenegro' },
  { code: 'LU', uk: 'Люксембург', en: 'Luxembourg' },
  { code: 'AU', uk: 'Австралія', en: 'Australia' },
  { code: 'CA', uk: 'Канада', en: 'Canada' },
  { code: 'US', uk: 'США', en: 'United States' },
  { code: 'JP', uk: 'Японія', en: 'Japan' },
  { code: 'KR', uk: 'Південна Корея', en: 'South Korea' },
  { code: 'SM', uk: 'Сан-Марино', en: 'San Marino' },
  { code: 'MK', uk: 'Північна Македонія', en: 'North Macedonia' },
  { code: 'BA', uk: 'Боснія і Герцеговина', en: 'Bosnia and Herzegovina' },
  { code: 'MC', uk: 'Монако', en: 'Monaco' },
  { code: 'AD', uk: 'Андорра', en: 'Andorra' },
  { code: 'KZ', uk: 'Казахстан', en: 'Kazakhstan' },
  { code: 'UZ', uk: 'Узбекистан', en: 'Uzbekistan' },
  { code: 'BR', uk: 'Бразилія', en: 'Brazil' },
  { code: 'MX', uk: 'Мексика', en: 'Mexico' },
  { code: 'AR', uk: 'Аргентина', en: 'Argentina' },
];

export function flagEmojiToCode(text: string): string | null {
  const match = text.match(/[\u{1F1E6}-\u{1F1FF}]{2}/u);
  if (!match) return null;
  const chars = Array.from(match[0]);
  if (chars.length !== 2) return null;
  const a = chars[0].codePointAt(0)! - 0x1f1e6 + 65;
  const b = chars[1].codePointAt(0)! - 0x1f1e6 + 65;
  const code = String.fromCharCode(a, b);
  return /^[A-Z]{2}$/.test(code) ? code : null;
}

export function findCountryMatch(text: string): { code: string; uk: string; en: string } | null {
  const flagCode = flagEmojiToCode(text);
  if (flagCode) {
    const byFlag = COUNTRY_LOOKUP.find((c) => c.code === flagCode);
    if (byFlag) return byFlag;
    return { code: flagCode, uk: flagCode, en: flagCode };
  }
  const lower = text.toLowerCase();
  for (const c of COUNTRY_LOOKUP) {
    if (lower.includes(c.uk.toLowerCase()) || lower.includes(c.en.toLowerCase())) {
      return c;
    }
  }
  return null;
}

export function formatDurationSec(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '03:00';
  const s = Math.floor(seconds);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function extractSeasonMeta(
  text: string,
  publishedAt?: string
): { season?: string; year?: string; rank?: number; points?: number; juryPoints?: number; telePoints?: number } {
  let season: string | undefined;
  let year: string | undefined;

  const svMatch = text.match(/(?:star\s*vision|#?sv)\s*0?(\d{1,2})\b/i);
  if (svMatch) {
    season = `SV${svMatch[1].padStart(2, '0')}`;
  } else {
    const seasonMatch = text.match(/(?:сезон|season|#сезон|#season)\s*[:#№-]?\s*0?(\d{1,2})\b/i);
    if (seasonMatch) {
      season = `SV${seasonMatch[1].padStart(2, '0')}`;
    } else {
      const editionMatch = text.match(/(?:випуск|edition|едішн)\s*[:#№-]?\s*0?(\d{1,2})\b/i);
      if (editionMatch) {
        season = `SV${editionMatch[1].padStart(2, '0')}`;
      }
    }
  }

  const yearMatch = text.match(/\b(201\d|202\d)\b/);
  if (yearMatch) {
    year = yearMatch[1];
  } else if (publishedAt) {
    const parsedYear = new Date(publishedAt).getFullYear();
    if (Number.isFinite(parsedYear) && parsedYear >= 2015 && parsedYear <= 2030) {
      year = String(parsedYear);
    }
  }

  const rankMatch = text.match(/(?:місце|place|rank)\s*[:#№-]?\s*(\d{1,2})\b/i) || text.match(/^#?(\d{1,2})\s*місце\b/im);
  const rank = rankMatch ? Math.max(1, Math.min(60, Number(rankMatch[1]))) : undefined;

  const pointsMatch = text.match(/(\d{1,4})\s*(?:балів|бали|бал|очок|points|pts)\b/i);
  const points = pointsMatch ? Math.max(0, Number(pointsMatch[1])) : undefined;

  const juryMatch = text.match(/(?:журі|jury)\s*[:—–-]?\s*(\d{1,4})\b/i);
  const juryPoints = juryMatch ? Math.max(0, Number(juryMatch[1])) : undefined;

  const teleMatch = text.match(/(?:глядач(?:і|ів)|телеголос(?:ування)?|televote|tele)\s*[:—–-]?\s*(\d{1,4})\b/i);
  const telePoints = teleMatch ? Math.max(0, Number(teleMatch[1])) : undefined;

  return { season, year, rank, points, juryPoints, telePoints };
}

export function isPastSeasonSong(
  song: Pick<ParsedTelegramSong, 'season' | 'year'>,
  currentContestName: string,
  currentYear: string
): boolean {
  const curSvMatch = currentContestName.match(/(\d{1,2})/);
  const curSvNum = curSvMatch ? Number(curSvMatch[1]) : null;
  const curYr = Number(currentYear) || new Date().getFullYear();

  if (song.season) {
    const m = song.season.match(/(\d{1,2})/);
    if (m && curSvNum !== null) {
      return Number(m[1]) < curSvNum;
    }
  }
  if (song.year) {
    const y = Number(song.year);
    if (Number.isFinite(y) && y > 0 && y < curYr) {
      return true;
    }
  }
  return false;
}

export function parseSongRecord(input: {
  messageId: number;
  text: string;
  publishedAt: string;
  postUrl?: string;
  audio?: {
    performer?: string;
    title?: string;
    fileName?: string;
    duration?: number;
    proxyUrl?: string;
  };
  fallbackSeason?: string;
}): ParsedTelegramSong | null {
  const text = (input.text || '').trim();
  const audio = input.audio;
  const country = findCountryMatch(text);
  const meta = extractSeasonMeta(text, input.publishedAt);
  const season = meta.season || input.fallbackSeason;

  // 1. Labeled fields: Країна / Артист / Пісня
  const countryLabel = text.match(/(?:країна|country)\s*[:—–-]\s*([^\n]+)/i)?.[1]?.trim();
  const artistLabel = text.match(/(?:артист|виконавець|artist|singer)\s*[:—–-]\s*([^\n]+)/i)?.[1]?.trim();
  const songLabel = text.match(/(?:пісня|трек|композиція|song|track|title)\s*[:—–-]\s*([^\n]+)/i)?.[1]?.trim();

  if (artistLabel && songLabel) {
    const resolvedCountry = countryLabel ? findCountryMatch(countryLabel) : country;
    const code = resolvedCountry?.code || (countryLabel?.match(/^[A-Za-z]{2,4}$/)?.[0].toUpperCase() || 'XX');
    return {
      id: `song_${input.messageId}`,
      messageId: input.messageId,
      countryCode: code,
      countryNameUk: (resolvedCountry?.uk || countryLabel || code).slice(0, 60),
      countryNameEn: (resolvedCountry?.en || countryLabel || code).slice(0, 60),
      artist: artistLabel.slice(0, 80),
      songTitle: songLabel.replace(/^[«"'„]+|[»"'“]+$/g, '').trim().slice(0, 100),
      duration: formatDurationSec(audio?.duration),
      season,
      year: meta.year,
      rank: meta.rank,
      points: meta.points,
      juryPoints: meta.juryPoints,
      telePoints: meta.telePoints,
      audioProxyUrl: audio?.proxyUrl,
      postUrl: input.postUrl,
      publishedAt: input.publishedAt,
    };
  }

  // 2. Native Telegram audio file with performer + title
  if (audio && (audio.title || audio.performer || audio.fileName)) {
    let artist = (audio.performer || '').trim();
    let songTitle = (audio.title || '').trim();
    if ((!artist || !songTitle) && audio.fileName) {
      const base = audio.fileName.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
      const parts = base.split(/\s*[—–-]\s*/);
      if (parts.length >= 2) {
        artist = artist || parts[0].trim();
        songTitle = songTitle || parts.slice(1).join(' - ').trim();
      } else if (!songTitle) {
        songTitle = base;
      }
    }
    if (artist || songTitle) {
      return {
        id: `song_${input.messageId}`,
        messageId: input.messageId,
        countryCode: country?.code || 'XX',
        countryNameUk: country?.uk || 'Учасник',
        countryNameEn: country?.en || 'Entry',
        artist: (artist || 'Невідомий артист').slice(0, 80),
        songTitle: (songTitle || 'Пісня').slice(0, 100),
        duration: formatDurationSec(audio.duration),
        season,
        year: meta.year,
        rank: meta.rank,
        points: meta.points,
        juryPoints: meta.juryPoints,
        telePoints: meta.telePoints,
        audioProxyUrl: audio.proxyUrl,
        postUrl: input.postUrl,
        publishedAt: input.publishedAt,
      };
    }
  }

  // 3. Single-line pattern with flag emoji or hashtag: "🇺🇦 Україна — Artist - Song"
  const hasSongSignal = Boolean(flagEmojiToCode(text)) || /#(?:пісня|song|заявка|entry)\b/i.test(text);
  if (hasSongSignal && country) {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    for (const line of lines.slice(0, 4)) {
      const cleaned = line
        .replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '')
        .replace(/#\S+/g, '')
        .replace(/^\d{1,2}[.)]\s*/, '')
        .trim();
      const parts = cleaned.split(/\s*[—–-]\s*/).map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 3) {
        return {
          id: `song_${input.messageId}`,
          messageId: input.messageId,
          countryCode: country.code,
          countryNameUk: country.uk,
          countryNameEn: country.en,
          artist: parts[1].slice(0, 80),
          songTitle: parts.slice(2).join(' - ').replace(/^[«"'„]+|[»"'“]+$/g, '').trim().slice(0, 100),
          duration: formatDurationSec(audio?.duration),
          season,
          year: meta.year,
          rank: meta.rank,
          points: meta.points,
          juryPoints: meta.juryPoints,
          telePoints: meta.telePoints,
          audioProxyUrl: audio?.proxyUrl,
          postUrl: input.postUrl,
          publishedAt: input.publishedAt,
        };
      }
      if (parts.length === 2 && !findCountryMatch(parts[0])) {
        return {
          id: `song_${input.messageId}`,
          messageId: input.messageId,
          countryCode: country.code,
          countryNameUk: country.uk,
          countryNameEn: country.en,
          artist: parts[0].slice(0, 80),
          songTitle: parts[1].replace(/^[«"'„]+|[»"'“]+$/g, '').trim().slice(0, 100),
          duration: formatDurationSec(audio?.duration),
          season,
          year: meta.year,
          rank: meta.rank,
          points: meta.points,
          juryPoints: meta.juryPoints,
          telePoints: meta.telePoints,
          audioProxyUrl: audio?.proxyUrl,
          postUrl: input.postUrl,
          publishedAt: input.publishedAt,
        };
      }
    }
  }

  return null;
}

interface TelegramExportTextPiece {
  type?: string;
  text?: string;
}

interface TelegramExportMessage {
  id?: number;
  type?: string;
  date?: string;
  text?: string | Array<string | TelegramExportTextPiece>;
  media_type?: string;
  mime_type?: string;
  file?: string;
  file_name?: string;
  title?: string;
  performer?: string;
  duration_seconds?: number;
}

function flattenExportText(raw: TelegramExportMessage['text']): string {
  if (!raw) return '';
  if (typeof raw === 'string') return raw;
  if (!Array.isArray(raw)) return '';
  return raw
    .map((part) => (typeof part === 'string' ? part : part?.text || ''))
    .join('');
}

export interface TelegramExportParseResult {
  channelName: string;
  totalMessages: number;
  songs: ParsedTelegramSong[];
  seasonGroups: Array<{
    key: string;
    label: string;
    year: string;
    songs: ParsedTelegramSong[];
  }>;
}

/**
 * Parses a Telegram Desktop chat export (result.json) completely in-memory.
 * Tracks the latest announced season header as it walks chronologically so
 * posts published inside a season without repeating the season hashtag inherit it.
 */
export function parseTelegramDesktopExport(jsonText: string): TelegramExportParseResult {
  const parsed = JSON.parse(jsonText) as {
    name?: string;
    messages?: TelegramExportMessage[];
  };
  if (!parsed || !Array.isArray(parsed.messages)) {
    throw new Error('Файл не схожий на експорт Telegram Desktop (відсутній масив messages).');
  }

  const songs: ParsedTelegramSong[] = [];
  const seenKey = new Set<string>();
  let rollingSeason: string | undefined;

  // Walk chronologically so season announcement posts tag subsequent songs automatically
  const chronological = [...parsed.messages].sort((a, b) => (a.id || 0) - (b.id || 0));

  for (const msg of chronological) {
    if (msg.type && msg.type !== 'message') continue;
    const text = flattenExportText(msg.text).trim();
    const publishedAt = msg.date ? new Date(msg.date).toISOString() : new Date().toISOString();

    const meta = extractSeasonMeta(text, publishedAt);
    if (meta.season) {
      rollingSeason = meta.season;
    }

    const isAudio =
      msg.media_type === 'audio_file' ||
      (typeof msg.mime_type === 'string' && msg.mime_type.startsWith('audio/'));

    const song = parseSongRecord({
      messageId: Number(msg.id) || songs.length + 1,
      text,
      publishedAt,
      fallbackSeason: rollingSeason,
      audio: isAudio
        ? {
            performer: msg.performer,
            title: msg.title,
            fileName: msg.file_name || (msg.file ? msg.file.split('/').pop() : undefined),
            duration: msg.duration_seconds,
          }
        : undefined,
    });

    if (!song) continue;
    const dedupeKey = `${song.season || song.year || 'cur'}::${song.countryCode}::${song.artist.toLowerCase()}::${song.songTitle.toLowerCase()}`;
    if (seenKey.has(dedupeKey)) continue;
    seenKey.add(dedupeKey);
    songs.push(song);
  }

  const groupMap = new Map<string, { key: string; label: string; year: string; songs: ParsedTelegramSong[] }>();
  for (const s of songs) {
    const key = s.season || (s.year ? `Y${s.year}` : 'UNSORTED');
    const label = s.season ? `STAR VISION ${s.season.replace(/^SV/, '')}` : s.year ? `Сезон ${s.year}` : 'Поточний / без сезону';
    const yr = s.year || String(new Date(s.publishedAt).getFullYear());
    let group = groupMap.get(key);
    if (!group) {
      group = { key, label, year: yr, songs: [] };
      groupMap.set(key, group);
    }
    group.songs.push(s);
  }

  const seasonGroups = Array.from(groupMap.values()).sort((a, b) => b.key.localeCompare(a.key));

  return {
    channelName: parsed.name || 'Telegram',
    totalMessages: parsed.messages.length,
    songs,
    seasonGroups,
  };
}
