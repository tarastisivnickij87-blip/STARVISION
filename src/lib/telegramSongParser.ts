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
  { code: 'VN', uk: "В'єтнам", en: 'Vietnam' },
  { code: 'TH', uk: 'Таїланд', en: 'Thailand' },
  { code: 'ID', uk: 'Індонезія', en: 'Indonesia' },
  { code: 'PH', uk: 'Філіппіни', en: 'Philippines' },
  { code: 'MY', uk: 'Малайзія', en: 'Malaysia' },
  { code: 'SG', uk: 'Сінгапур', en: 'Singapore' },
  { code: 'IN', uk: 'Індія', en: 'India' },
  { code: 'CN', uk: 'Китай', en: 'China' },
  { code: 'TW', uk: 'Тайвань', en: 'Taiwan' },
  { code: 'MN', uk: 'Монголія', en: 'Mongolia' },
  { code: 'EG', uk: 'Єгипет', en: 'Egypt' },
  { code: 'MA', uk: 'Марокко', en: 'Morocco' },
  { code: 'TN', uk: 'Туніс', en: 'Tunisia' },
  { code: 'NG', uk: 'Нігерія', en: 'Nigeria' },
  { code: 'ZA', uk: 'ПАР', en: 'South Africa' },
  { code: 'CO', uk: 'Колумбія', en: 'Colombia' },
  { code: 'CL', uk: 'Чилі', en: 'Chile' },
  { code: 'PE', uk: 'Перу', en: 'Peru' },
  { code: 'CU', uk: 'Куба', en: 'Cuba' },
  { code: 'NZ', uk: 'Нова Зеландія', en: 'New Zealand' },
  { code: 'LB', uk: 'Ліван', en: 'Lebanon' },
  { code: 'AE', uk: 'ОАЕ', en: 'United Arab Emirates' },
  { code: 'BY', uk: 'Білорусь', en: 'Belarus' },
  { code: 'KG', uk: 'Киргизстан', en: 'Kyrgyzstan' },
  { code: 'TJ', uk: 'Таджикистан', en: 'Tajikistan' },
  { code: 'TM', uk: 'Туркменістан', en: 'Turkmenistan' },
  { code: 'XK', uk: 'Косово', en: 'Kosovo' },
];

const ROMAN_SEASON_MAP: Record<string, string> = {
  I: '01',
  II: '02',
  III: '03',
  IV: '04',
  V: '05',
  VI: '06',
  VII: '07',
  VIII: '08',
  IX: '09',
  X: '10',
};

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
  const lower = text.toLowerCase().replace(/’/g, "'");
  for (const c of COUNTRY_LOOKUP) {
    if (
      lower.includes(c.uk.toLowerCase().replace(/’/g, "'")) ||
      lower.includes(c.en.toLowerCase())
    ) {
      return c;
    }
  }
  return null;
}

function safeIsoDate(raw?: string | number): string {
  if (raw !== undefined && raw !== null && raw !== '') {
    const d = new Date(raw);
    if (Number.isFinite(d.getTime())) {
      return d.toISOString();
    }
  }
  return new Date().toISOString();
}

function safeYearFromIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isFinite(d.getTime())) {
    const yr = d.getFullYear();
    if (yr >= 2015 && yr <= 2035) return String(yr);
  }
  return String(new Date().getFullYear());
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

  const svMatch = text.match(/(?:star\s*vision|#?sv)\s*[:#№|/-]?\s*0?(\d{1,2})\b/i);
  if (svMatch) {
    season = `SV${svMatch[1].padStart(2, '0')}`;
  } else {
    const romanMatch = text.match(/(?:star\s*vision|сезон|season)\s*[:#№|/-]?\s*(VIII|VII|III|IV|VI|IX|II|I|V|X)\b/i);
    if (romanMatch) {
      const mapped = ROMAN_SEASON_MAP[romanMatch[1].toUpperCase()];
      if (mapped) season = `SV${mapped}`;
    } else {
      const seasonMatch = text.match(/(?:сезон|season|#сезон|#season)\s*[:#№-]?\s*0?(\d{1,2})\b/i);
      if (seasonMatch) {
        season = `SV${seasonMatch[1].padStart(2, '0')}`;
      } else {
        const ordMatch = text.match(/\b([1-9])\s*(?:-?й|-?го|st|nd|rd|th)?\s*(?:сезон|season|star\s*vision)\b/i);
        if (ordMatch) {
          season = `SV${ordMatch[1].padStart(2, '0')}`;
        } else {
          const editionMatch = text.match(/(?:випуск|edition|едішн)\s*[:#№-]?\s*0?(\d{1,2})\b/i);
          if (editionMatch) {
            season = `SV${editionMatch[1].padStart(2, '0')}`;
          }
        }
      }
    }
  }

  const yearMatch = text.match(/\b(201\d|202\d)\b/);
  if (yearMatch) {
    year = yearMatch[1];
  } else if (publishedAt) {
    const d = new Date(publishedAt);
    const parsedYear = Number.isFinite(d.getTime()) ? d.getFullYear() : NaN;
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

const IGNORED_META_TAGS = new Set([
  'newcountry',
  'new_country',
  'new-country',
  'пісня',
  'song',
  'заявка',
  'entry',
  'учасник',
  'participant',
  'starvision',
  'сезон',
  'season',
]);

export function hasNewCountryTag(text: string): boolean {
  return /#new[_\-]?country\b/i.test(text || '');
}

function normalizeTagToken(raw: string): string {
  return raw.replace(/^#/, '').replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function isMetaTag(rawTag: string): boolean {
  const bare = rawTag.replace(/^#/, '').toLowerCase();
  if (!bare) return true;
  if (IGNORED_META_TAGS.has(bare)) return true;
  if (/^sv\d{1,2}$/i.test(bare)) return true;
  if (/^star\s*vision\d{0,2}$/i.test(bare)) return true;
  if (/^(?:сезон|season)\d{1,2}$/i.test(bare)) return true;
  if (/^20[12]\d$/.test(bare)) return true;
  return false;
}

function findCountryFromTag(tagValue: string): { code: string; uk: string; en: string } | null {
  const cleaned = tagValue.trim();
  if (!cleaned) return null;
  if (/^[A-Za-z]{2}$/.test(cleaned)) {
    const upper = cleaned.toUpperCase();
    const byCode = COUNTRY_LOOKUP.find((c) => c.code === upper);
    if (byCode) return byCode;
  }
  const lower = cleaned.toLowerCase().replace(/’/g, "'");
  const exact = COUNTRY_LOOKUP.find(
    (c) =>
      c.uk.toLowerCase().replace(/’/g, "'") === lower ||
      c.en.toLowerCase() === lower ||
      c.uk.toLowerCase().replace(/['’\s-]+/g, '') === lower.replace(/['’\s-]+/g, '') ||
      c.en.toLowerCase().replace(/[\s-]+/g, '') === lower.replace(/[\s-]+/g, '')
  );
  if (exact) return exact;
  return findCountryMatch(cleaned);
}

function extractHashtagEntry(text: string): {
  country: { code: string; uk: string; en: string } | null;
  details: string[];
} {
  const rawTags = text.match(/#[\p{L}\p{N}_-]+/gu) || [];
  let country: { code: string; uk: string; en: string } | null = null;
  const details: string[] = [];

  for (const tag of rawTags) {
    if (isMetaTag(tag)) continue;
    const value = normalizeTagToken(tag);
    if (!value) continue;
    if (!country) {
      const matched = findCountryFromTag(value);
      if (matched) {
        country = matched;
        continue;
      }
    }
    details.push(value);
  }

  return { country, details };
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
  requireNewCountryTag?: boolean;
}): ParsedTelegramSong | null {
  const text = (input.text || '').trim();
  const audio = input.audio;
  const hasTagGate = hasNewCountryTag(text);

  // Live Telegram channel posts only count as new participants when tagged with #newcountry
  if (input.requireNewCountryTag && !hasTagGate) {
    return null;
  }

  const tagEntry = extractHashtagEntry(text);
  const country = tagEntry.country || findCountryMatch(text);
  const meta = extractSeasonMeta(text, input.publishedAt);
  const season = meta.season || input.fallbackSeason;

  // 1. Labeled fields: Країна / Артист / Пісня
  const countryLabel = text.match(/(?:країна|country)\s*[:—–-]\s*([^\n]+)/i)?.[1]?.trim();
  const artistLabel = text.match(/(?:артист|виконавець|artist|singer)\s*[:—–-]\s*([^\n]+)/i)?.[1]?.trim();
  const songLabel = text.match(/(?:пісня|трек|композиція|song|track|title)\s*[:—–-]\s*([^\n]+)/i)?.[1]?.trim();

  if (artistLabel && songLabel) {
    const resolvedCountry = countryLabel ? findCountryFromTag(countryLabel) : country;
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
        artist: (artist || tagEntry.details[0] || 'Невідомий артист').slice(0, 80),
        songTitle: (songTitle || tagEntry.details.slice(1).join(' ') || 'Пісня').slice(0, 100),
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

  // 3. Hashtag-first format when #newcountry is explicitly present with detail tags:
  // e.g. "#newcountry #Україна #Kalush #Stefania" or "#newcountry #vietnam #Sơn_Tùng #Lạc_Trôi #SV09"
  if (hasTagGate && (country || tagEntry.details.length > 0) && tagEntry.details.length >= 1) {
    const resolvedCountry = country || { code: 'XX', uk: tagEntry.details[0] || 'Учасник', en: tagEntry.details[0] || 'Entry' };
    const remaining = country ? tagEntry.details : tagEntry.details.slice(1);
    const artistFromTags = remaining[0] || artistLabel || resolvedCountry.uk;
    const songFromTags =
      remaining.slice(1).join(' ') || songLabel || 'Нова заявка';
    return {
      id: `song_${input.messageId}`,
      messageId: input.messageId,
      countryCode: resolvedCountry.code,
      countryNameUk: resolvedCountry.uk.slice(0, 60),
      countryNameEn: resolvedCountry.en.slice(0, 60),
      artist: artistFromTags.slice(0, 80),
      songTitle: songFromTags.replace(/^[«"'„]+|[»"'“]+$/g, '').trim().slice(0, 100),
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

  // 4. Single-line pattern with flag emoji or hashtag: "🇺🇦 Україна — Artist - Song"
  const hasSongSignal =
    hasTagGate || Boolean(flagEmojiToCode(text)) || /#(?:пісня|song|заявка|entry)\b/i.test(text);
  if (hasSongSignal && country) {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    for (const line of lines.slice(0, 6)) {
      const cleaned = line
        .replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '')
        .replace(/#[\p{L}\p{N}_-]+/gu, '')
        .replace(/^\d{1,2}[.)]\s*/, '')
        .trim();
      if (!cleaned) continue;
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

  // 5. Minimal #newcountry + country tag fallback (no artist/song tags or dashed line yet)
  if (hasTagGate && country) {
    return {
      id: `song_${input.messageId}`,
      messageId: input.messageId,
      countryCode: country.code,
      countryNameUk: country.uk.slice(0, 60),
      countryNameEn: country.en.slice(0, 60),
      artist: (artistLabel || country.uk).slice(0, 80),
      songTitle: (songLabel || 'Нова заявка').replace(/^[«"'„]+|[»"'“]+$/g, '').trim().slice(0, 100),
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
 * Parses multi-line results posts like:
 * 1. 🇺🇦 Україна — Artist - Song — 245 балів (журі: 120, глядачі: 125)
 * or:
 * 1) 🇻🇳 Vietnam - Artist — Song (198)
 */
function parseResultsTableLines(input: {
  messageId: number;
  text: string;
  publishedAt: string;
  fallbackSeason?: string;
}): ParsedTelegramSong[] {
  const lines = input.text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 3) return [];

  const headerMeta = extractSeasonMeta(input.text, input.publishedAt);
  const season = headerMeta.season || input.fallbackSeason;
  const results: ParsedTelegramSong[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const rankPrefix = rawLine.match(/^(?:🥇|🥈|🥉|🏆|#)?\s*(\d{1,2})\s*[.):\s-]\s*(.+)/u);
    let rank = rankPrefix ? Number(rankPrefix[1]) : undefined;
    if (rank === undefined) {
      if (rawLine.startsWith('🥇')) rank = 1;
      else if (rawLine.startsWith('🥈')) rank = 2;
      else if (rawLine.startsWith('🥉')) rank = 3;
    }
    const body = rankPrefix ? rankPrefix[2].trim() : rawLine.replace(/^[🥇🥈🥉🏆•·\s]+/u, '').trim();
    const country = findCountryMatch(body);
    if (!country) continue;
    if (rank === undefined && !flagEmojiToCode(body)) continue;

    // Extract points (explicit "123 балів" / "123 pts" or trailing number after dash/parens)
    let points: number | undefined;
    let juryPoints: number | undefined;
    let telePoints: number | undefined;

    const juryM = body.match(/(?:журі|jury)\s*[:—–-]?\s*(\d{1,4})/i);
    if (juryM) juryPoints = Number(juryM[1]);
    const teleM = body.match(/(?:глядач(?:і|ів)|теле(?:голос)?|tele(?:vote)?)\s*[:—–-]?\s*(\d{1,4})/i);
    if (teleM) telePoints = Number(teleM[1]);
    const ptsM = body.match(/(\d{1,4})\s*(?:балів|бали|бал|очок|points|pts|p\.)\b/i);
    if (ptsM) {
      points = Number(ptsM[1]);
    } else {
      const trailingNum = body.match(/[—–(\-]\s*(\d{2,4})\s*\)?\s*$/);
      if (trailingNum) points = Number(trailingNum[1]);
    }
    if (points === undefined && (juryPoints !== undefined || telePoints !== undefined)) {
      points = (juryPoints || 0) + (telePoints || 0);
    }

    // Strip flags, trailing stats, country name to isolate Artist & Song
    const cleaned = body
      .replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '')
      .replace(/\((?:[^)]*(?:журі|глядач|tele|jury|\d)[^)]*)\)/gi, '')
      .replace(/(\d{1,4})\s*(?:балів|бали|бал|очок|points|pts|p\.)\b/gi, '')
      .replace(/[—–-]\s*\d{2,4}\s*$/, '')
      .replace(/#\S+/g, '')
      .trim();

    const parts = cleaned
      .split(/\s*[—–]\s*|\s+-\s+/)
      .map((p) => p.trim())
      .filter(Boolean);

    let artist = '';
    let songTitle = '';
    const nonCountryParts = parts.filter((p) => {
      const m = findCountryMatch(p);
      return !(m && m.code === country.code && p.length <= Math.max(m.uk.length, m.en.length) + 4);
    });

    if (nonCountryParts.length >= 2) {
      artist = nonCountryParts[0];
      songTitle = nonCountryParts.slice(1).join(' - ').replace(/^[«"'„]+|[»"'“]+$/g, '').trim();
    } else if (nonCountryParts.length === 1) {
      const splitInner = nonCountryParts[0].split(/\s*-\s*/).map((p) => p.trim()).filter(Boolean);
      if (splitInner.length >= 2) {
        artist = splitInner[0];
        songTitle = splitInner.slice(1).join(' - ').replace(/^[«"'„]+|[»"'“]+$/g, '').trim();
      } else {
        artist = nonCountryParts[0];
        songTitle = 'Заявка сезону';
      }
    } else {
      continue;
    }

    if (!artist && !songTitle) continue;
    results.push({
      id: `song_${input.messageId}_r${i}`,
      messageId: input.messageId,
      countryCode: country.code,
      countryNameUk: country.uk,
      countryNameEn: country.en,
      artist: (artist || 'Артист').slice(0, 80),
      songTitle: (songTitle || 'Пісня').slice(0, 100),
      duration: '03:00',
      season,
      year: headerMeta.year,
      rank: rank && rank >= 1 && rank <= 60 ? rank : undefined,
      points,
      juryPoints,
      telePoints,
      publishedAt: input.publishedAt,
    });
  }

  return results.length >= 3 ? results : [];
}

/**
 * Parses a Telegram Desktop chat export (result.json) completely in-memory.
 * Tracks the latest announced season header as it walks chronologically so
 * posts published inside a season without repeating the season hashtag inherit it.
 * Also supports multi-line results tables and merges rank/points onto matching songs.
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
  const songIndex = new Map<string, number>();
  let rollingSeason: string | undefined;

  const upsertSong = (song: ParsedTelegramSong) => {
    const key = `${song.season || song.year || 'cur'}::${song.countryCode}::${song.artist.toLowerCase()}::${song.songTitle.toLowerCase()}`;
    const existingIdx = songIndex.get(key);
    if (existingIdx !== undefined) {
      const prev = songs[existingIdx];
      songs[existingIdx] = {
        ...prev,
        rank: song.rank ?? prev.rank,
        points: song.points ?? prev.points,
        juryPoints: song.juryPoints ?? prev.juryPoints,
        telePoints: song.telePoints ?? prev.telePoints,
        year: song.year || prev.year,
        duration: prev.duration !== '03:00' ? prev.duration : song.duration,
      };
      return;
    }

    // Also try merging rank/points if same season + country already exists and one side has placeholder songTitle
    if (song.season && song.countryCode !== 'XX') {
      const fallbackIdx = songs.findIndex(
        (prev) =>
          prev.season === song.season &&
          prev.countryCode === song.countryCode &&
          (prev.songTitle === 'Заявка сезону' || song.songTitle === 'Заявка сезону')
      );
      if (fallbackIdx >= 0) {
        const prev = songs[fallbackIdx];
        songs[fallbackIdx] = {
          ...prev,
          artist: prev.songTitle === 'Заявка сезону' ? song.artist : prev.artist,
          songTitle: prev.songTitle === 'Заявка сезону' ? song.songTitle : prev.songTitle,
          rank: song.rank ?? prev.rank,
          points: song.points ?? prev.points,
          juryPoints: song.juryPoints ?? prev.juryPoints,
          telePoints: song.telePoints ?? prev.telePoints,
        };
        return;
      }
    }

    songIndex.set(key, songs.length);
    songs.push(song);
  };

  // Walk chronologically so season announcement posts tag subsequent songs automatically
  const chronological = [...parsed.messages].sort((a, b) => (a.id || 0) - (b.id || 0));

  for (const msg of chronological) {
    if (msg.type && msg.type !== 'message') continue;
    const text = flattenExportText(msg.text).trim();
    const publishedAt = safeIsoDate(msg.date);
    const parsedMsgId = Number(msg.id);
    const messageId = Number.isFinite(parsedMsgId) && parsedMsgId > 0 ? Math.floor(parsedMsgId) : songs.length + 1;

    const meta = extractSeasonMeta(text, publishedAt);
    if (meta.season) {
      rollingSeason = meta.season;
    }

    // 1. Try parsing multi-line results board first
    const tableSongs = parseResultsTableLines({
      messageId,
      text,
      publishedAt,
      fallbackSeason: rollingSeason,
    });
    if (tableSongs.length > 0) {
      for (const s of tableSongs) upsertSong(s);
      continue;
    }

    const isAudio =
      msg.media_type === 'audio_file' ||
      (typeof msg.mime_type === 'string' && msg.mime_type.startsWith('audio/'));

    const song = parseSongRecord({
      messageId,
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
    upsertSong(song);
  }

  const groupMap = new Map<string, { key: string; label: string; year: string; songs: ParsedTelegramSong[] }>();
  for (const s of songs) {
    const key = s.season || (s.year ? `Y${s.year}` : 'UNSORTED');
    const label = s.season ? `STARVISION ${s.season.replace(/^SV/, '')}` : s.year ? `Сезон ${s.year}` : 'Поточний / без сезону';
    const yr = s.year || safeYearFromIso(s.publishedAt);
    let group = groupMap.get(key);
    if (!group) {
      group = { key, label, year: yr, songs: [] };
      groupMap.set(key, group);
    }
    group.songs.push(s);
  }

  const seasonGroups = Array.from(groupMap.values()).sort((a, b) => a.key.localeCompare(b.key));

  return {
    channelName: parsed.name || 'Telegram',
    totalMessages: parsed.messages.length,
    songs,
    seasonGroups,
  };
}
