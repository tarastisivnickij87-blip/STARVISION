import { Timestamp } from 'firebase/firestore';

const ROMAN_MAP: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
  IX: 9,
  X: 10,
  XI: 11,
  XII: 12,
  XIII: 13,
  XIV: 14,
  XV: 15,
  XVI: 16,
  XVII: 17,
  XVIII: 18,
  XIX: 19,
  XX: 20,
};

/**
 * Extracts a season number (1..999) from strings like:
 * "STARVISION 01", "1 сезон", "Сезон 5", "#3", "SV-9", "IX", etc.
 * Ignores 4-digit years (e.g. 2024, 2025, 2026).
 */
export function extractSeasonNumber(...parts: Array<string | undefined>): number | null {
  for (const raw of parts) {
    const text = String(raw || '').trim();
    if (!text) continue;

    // 1. Prefer explicit season number patterns (e.g. "Сезон 3", "Season 3", "#3", "№3")
    const explicit = text.match(/(?:сезон|season|выпуск|випуск|edition|ep\.?|№|#)\s*(\d{1,3})\b/i);
    if (explicit) {
      const n = Number(explicit[1]);
      if (Number.isFinite(n) && n > 0) return n;
    }

    // 2. Leading or trailing number not looking like a 4-digit year (e.g. "1 сезон", "STARVISION 04", "09")
    const nonYearNums = Array.from(text.matchAll(/\b(\d{1,3})\b/g))
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n) && n > 0 && n < 1000);
    if (nonYearNums.length > 0) {
      return nonYearNums[0];
    }

    // 2b. Attached season numbers like "STARVISION01", "SV09", "S03"
    const attached = text.match(/(?:starvision|sv|s)[-_]?0*(\d{1,3})\b/i);
    if (attached) {
      const n = Number(attached[1]);
      if (Number.isFinite(n) && n > 0 && n < 1000) return n;
    }

    // 3. Standalone Roman numeral token (I..XX)
    const tokens = text.toUpperCase().split(/[\s\-–—_.,:/()]+/).filter(Boolean);
    for (const tok of tokens) {
      if (ROMAN_MAP[tok] !== undefined) {
        return ROMAN_MAP[tok];
      }
    }
  }
  return null;
}

export interface SeasonOrderable {
  sortOrder?: number;
  edition?: string;
  title: string;
  year?: string;
  archivedAt?: Timestamp;
}

/**
 * Sorts seasons from 1st to 9th (ascending) everywhere:
 * 1) Explicit manual `sortOrder` (> 0) saved by admin in Firestore
 * 2) Extracted season number (Arabic or Roman) from `edition` or `title`
 * 3) Oldest `archivedAt` first (so chronological 1 -> N)
 * 4) Natural Ukrainian title comparison
 */
export function compareSeasons(a: SeasonOrderable, b: SeasonOrderable): number {
  const aOrd = typeof a.sortOrder === 'number' && a.sortOrder > 0 ? a.sortOrder : 0;
  const bOrd = typeof b.sortOrder === 'number' && b.sortOrder > 0 ? b.sortOrder : 0;

  if (aOrd > 0 && bOrd > 0 && aOrd !== bOrd) {
    return aOrd - bOrd;
  }

  const aNum = extractSeasonNumber(a.edition, a.title);
  const bNum = extractSeasonNumber(b.edition, b.title);

  const aEffective = aOrd > 0 ? aOrd : aNum;
  const bEffective = bOrd > 0 ? bOrd : bNum;

  if (aEffective !== null && bEffective !== null && aEffective !== bEffective) {
    return aEffective - bEffective;
  }
  if (aEffective !== null && bEffective === null) return -1;
  if (bEffective !== null && aEffective === null) return 1;

  const aTime = a.archivedAt?.toMillis?.() ?? 0;
  const bTime = b.archivedAt?.toMillis?.() ?? 0;
  if (aTime > 0 && bTime > 0 && aTime !== bTime) {
    return aTime - bTime;
  }

  return a.title.localeCompare(b.title, 'uk', { numeric: true });
}
