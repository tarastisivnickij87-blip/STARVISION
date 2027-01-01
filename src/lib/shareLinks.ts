import type { NotificationKind } from '../shared/types';

export function buildShareUrl(params: Record<string, string>): string {
  const base =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    const clean = String(v || '').trim();
    if (clean) search.set(k, clean);
  });
  const qs = search.toString();
  return qs ? `${base}/?${qs}` : `${base}/`;
}

export async function copyShareLink(
  params: Record<string, string>,
  label: string,
  notify: (kind: NotificationKind, title: string, message: string) => void
): Promise<boolean> {
  const url = buildShareUrl(params);
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(url);
      notify('success', 'Посилання скопійовано', `Пряме посилання на «${label}» готове для відправки.`);
      return true;
    }
  } catch {
    // fallback below
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    if (ok) {
      notify('success', 'Посилання скопійовано', `Пряме посилання на «${label}» готове для відправки.`);
      return true;
    }
  } catch {
    // ignore fallback error
  }

  notify('info', 'Скопіюйте вручну', url);
  return false;
}
