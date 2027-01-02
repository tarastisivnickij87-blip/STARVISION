import { ThemeSettings } from './themes';

export type PassportTemplate = 'voted' | 'passport';

export interface PassportCardOptions {
  template: PassportTemplate;
  contestName: string;
  contestYear: string;
  hostCity: string;
  displayName: string;
  roleLabel: string;
  countryCode: string;
  countryName: string;
  artist: string;
  songTitle: string;
  ballotSubmitted: boolean;
  tagline: string;
  dateLabel: string;
  theme: ThemeSettings;
}

const FLAG_STRIPES: Record<string, string[]> = {
  UA: ['#0057B7', '#FFD700'],
  PL: ['#FFFFFF', '#DC143C'],
  FR: ['#002395', '#FFFFFF', '#ED2939'],
  DE: ['#111111', '#DD0000', '#FFCE00'],
  IT: ['#009246', '#FFFFFF', '#CE2B37'],
  ES: ['#AA151B', '#F1BF00', '#AA151B'],
  GB: ['#012169', '#FFFFFF', '#C8102E'],
  SE: ['#006AA7', '#FECC00'],
  NO: ['#BA0C2F', '#FFFFFF', '#00205B'],
  FI: ['#FFFFFF', '#003580'],
  NL: ['#AE1C28', '#FFFFFF', '#21468B'],
  BE: ['#111111', '#FDDA24', '#EF3340'],
  PT: ['#006600', '#FF0000'],
  CH: ['#FF0000', '#FFFFFF'],
  AT: ['#ED2939', '#FFFFFF', '#ED2939'],
  TR: ['#E30A17', '#FFFFFF'],
  GR: ['#0D5EAF', '#FFFFFF'],
  CZ: ['#11457E', '#FFFFFF', '#D7141A'],
  RO: ['#002B7F', '#FCD116', '#CE1126'],
  HU: ['#CD2A3E', '#FFFFFF', '#436F4D'],
  HR: ['#FF0000', '#FFFFFF', '#171796'],
  RS: ['#C6363C', '#0C4076', '#FFFFFF'],
  LT: ['#FDB913', '#006A44', '#C1272D'],
  LV: ['#9E3039', '#FFFFFF', '#9E3039'],
  EE: ['#0072CE', '#111111', '#FFFFFF'],
  MD: ['#0046AE', '#FFD200', '#CC092F'],
  GE: ['#FFFFFF', '#FF0000'],
  AM: ['#D90012', '#0033A0', '#F2A800'],
  AZ: ['#00B5E2', '#EF3340', '#509E2F'],
  IL: ['#0038B8', '#FFFFFF'],
  AU: ['#00008B', '#FFFFFF', '#FF0000'],
  US: ['#3C3B6E', '#FFFFFF', '#B22234'],
  CA: ['#FF0000', '#FFFFFF', '#FF0000'],
  JP: ['#FFFFFF', '#BC002D'],
  KR: ['#FFFFFF', '#CD2E3A', '#0047A0'],
  BR: ['#009B3A', '#FEDF00', '#002776'],
  IS: ['#02529C', '#FFFFFF', '#DC1E35'],
  DK: ['#C8102E', '#FFFFFF'],
  IE: ['#169B62', '#FFFFFF', '#FF883E'],
  CY: ['#FFFFFF', '#D57800', '#4E5B31'],
  AL: ['#E41E20', '#111111'],
  MT: ['#FFFFFF', '#CF142B'],
  SI: ['#FFFFFF', '#005CE6', '#ED1C24'],
  SK: ['#FFFFFF', '#0B4EA2', '#EE1C25'],
  LU: ['#EA141D', '#FFFFFF', '#51ADDA'],
  SM: ['#FFFFFF', '#5EB6E4'],
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) break;
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

export function renderPassportToCanvas(
  canvas: HTMLCanvasElement,
  opts: PassportCardOptions
): void {
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isDark = opts.theme.themeSurfaceMode === 'dark';
  const accent = opts.theme.themeAccent || '#B91C1C';
  const code = (opts.countryCode || '').toUpperCase().slice(0, 4);
  const stripes = FLAG_STRIPES[code] || [accent, isDark ? '#38BDF8' : '#1E3A8A'];
  const glowA = stripes[0] === '#FFFFFF' ? accent : stripes[0];
  const glowB = stripes[1] && stripes[1] !== '#FFFFFF' ? stripes[1] : accent;

  // Deep matte canvas background
  const baseGrad = ctx.createLinearGradient(0, 0, W, H);
  if (isDark) {
    baseGrad.addColorStop(0, '#090D18');
    baseGrad.addColorStop(0.55, '#11182C');
    baseGrad.addColorStop(1, '#080B14');
  } else {
    baseGrad.addColorStop(0, '#EEF2F8');
    baseGrad.addColorStop(0.55, '#F8FAFD');
    baseGrad.addColorStop(1, '#E6ECF5');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  // Soft ambient flag/theme radial glows
  const rad1 = ctx.createRadialGradient(W * 0.16, H * 0.18, 20, W * 0.16, H * 0.18, 560);
  rad1.addColorStop(0, `${glowA}42`);
  rad1.addColorStop(1, 'transparent');
  ctx.fillStyle = rad1;
  ctx.fillRect(0, 0, W, H);

  const rad2 = ctx.createRadialGradient(W * 0.85, H * 0.82, 20, W * 0.85, H * 0.82, 540);
  rad2.addColorStop(0, `${glowB}3A`);
  rad2.addColorStop(1, 'transparent');
  ctx.fillStyle = rad2;
  ctx.fillRect(0, 0, W, H);

  const ink = isDark ? '#F8FAFC' : '#0F172A';
  const muted = isDark ? 'rgba(203, 213, 225, 0.72)' : 'rgba(51, 65, 85, 0.72)';
  const cardBg = isDark ? 'rgba(15, 23, 42, 0.86)' : 'rgba(255, 255, 255, 0.90)';
  const cardBorder = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(15, 23, 42, 0.14)';

  // Main passport/badge card
  const cx = 64;
  const cy = 68;
  const cw = W - 128;
  const ch = H - 136;

  ctx.save();
  drawRoundedRect(ctx, cx, cy, cw, ch, 44);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = cardBorder;
  ctx.stroke();
  ctx.clip();

  // Top tricolor / flag accent stripe
  const stripeW = cw / stripes.length;
  stripes.forEach((color, idx) => {
    ctx.fillStyle = color;
    ctx.fillRect(cx + idx * stripeW, cy, stripeW + 1, 18);
  });
  ctx.restore();

  // Header brand line
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = '800 30px Montserrat, Inter, system-ui, sans-serif';
  ctx.fillStyle = ink;
  ctx.fillText(opts.contestName.toUpperCase().slice(0, 26), 116, 134);

  ctx.textAlign = 'right';
  ctx.font = '700 28px JetBrains Mono, monospace';
  ctx.fillStyle = accent;
  ctx.fillText(opts.contestYear || '2026', W - 116, 136);

  // Subtle divider
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.1)';
  ctx.fillRect(116, 192, W - 232, 2);

  // Badge label
  ctx.textAlign = 'left';
  ctx.font = '700 24px Montserrat, Inter, system-ui, sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(
    opts.template === 'voted' ? 'ОФІЦІЙНЕ ПІДТВЕРДЖЕННЯ' : 'ОФІЦІЙНИЙ ПАСПОРТ ДЕЛЕГАЦІЇ',
    116,
    236
  );

  // Main headline
  ctx.font = '900 68px Unbounded, Montserrat, Inter, system-ui, sans-serif';
  ctx.fillStyle = ink;
  const headingText =
    opts.template === 'voted'
      ? 'Мій голос зараховано!'
      : opts.countryName || code || 'Делегація';
  const headingLines = wrapText(ctx, headingText, W - 232, 2);
  let cursorY = 286;
  for (const line of headingLines) {
    ctx.fillText(line, 116, cursorY);
    cursorY += 80;
  }

  // Country code monogram / stamp circle on the right if passport or voted
  if (opts.template === 'voted') {
    // Verified circular seal
    const sx = W / 2;
    const sy = Math.max(605, cursorY + 150);
    const sr = 128;

    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, sr + 16, 0, Math.PI * 2);
    ctx.strokeStyle = `${accent}44`;
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fillStyle = `${accent}18`;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Crisp checkmark icon
    ctx.beginPath();
    ctx.moveTo(sx - 50, sy + 2);
    ctx.lineTo(sx - 12, sy + 40);
    ctx.lineTo(sx + 54, sy - 38);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // Voter name + role
    ctx.textAlign = 'center';
    ctx.font = '800 44px Montserrat, Inter, system-ui, sans-serif';
    ctx.fillStyle = ink;
    ctx.fillText((opts.displayName || 'Глядач').slice(0, 28), W / 2, sy + 178);

    ctx.font = '700 24px Montserrat, Inter, system-ui, sans-serif';
    ctx.fillStyle = muted;
    ctx.fillText(opts.roleLabel.toUpperCase(), W / 2, sy + 236);

    if (opts.countryName || code) {
      drawRoundedRect(ctx, W / 2 - 210, sy + 288, 420, 62, 18);
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = cardBorder;
      ctx.stroke();
      ctx.font = '700 26px Montserrat, Inter, system-ui, sans-serif';
      ctx.fillStyle = ink;
      ctx.fillText(
        `${code ? `${code} · ` : ''}${opts.countryName || 'Делегація'}`.slice(0, 26),
        W / 2,
        sy + 305
      );
    }
  } else {
    // Delegation Passport layout
    const panelY = Math.max(496, cursorY + 36);
    const panelH = 420;
    drawRoundedRect(ctx, 116, panelY, W - 232, panelH, 32);
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.04)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = cardBorder;
    ctx.stroke();

    // Flag color chip & ISO code
    drawRoundedRect(ctx, 160, panelY + 46, 176, 108, 22);
    const fg = ctx.createLinearGradient(160, panelY + 46, 336, panelY + 154);
    fg.addColorStop(0, stripes[0]);
    fg.addColorStop(1, stripes[stripes.length - 1]);
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.2)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 44px JetBrains Mono, monospace';
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 10;
    ctx.fillText(code || 'SV', 248, panelY + 78);
    ctx.shadowBlur = 0;

    // Status stamp pill (sharp rectangular badge)
    const statusText = opts.ballotSubmitted ? 'ГОЛОС ОТРИМАНО' : 'У ПРОЦЕСІ';
    const statusColor = opts.ballotSubmitted ? '#0F766E' : '#B45309';
    drawRoundedRect(ctx, W - 460, panelY + 68, 300, 58, 14);
    ctx.fillStyle = `${statusColor}22`;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = statusColor;
    ctx.stroke();
    ctx.font = '800 22px Montserrat, Inter, system-ui, sans-serif';
    ctx.fillStyle = statusColor;
    ctx.fillText(statusText, W - 310, panelY + 86);

    // Delegate & entry details
    ctx.textAlign = 'left';
    ctx.font = '600 22px Montserrat, Inter, system-ui, sans-serif';
    ctx.fillStyle = muted;
    ctx.fillText('ПРЕДСТАВНИК / КУРАТОР', 160, panelY + 196);
    ctx.font = '800 36px Montserrat, Inter, system-ui, sans-serif';
    ctx.fillStyle = ink;
    ctx.fillText((opts.displayName || 'Учасник делегації').slice(0, 30), 160, panelY + 230);

    ctx.font = '600 22px Montserrat, Inter, system-ui, sans-serif';
    ctx.fillStyle = muted;
    ctx.fillText('ЗАЯВКА СЕЗОНУ', 160, panelY + 296);
    ctx.font = '700 30px Montserrat, Inter, system-ui, sans-serif';
    ctx.fillStyle = ink;
    const entryLine =
      opts.artist || opts.songTitle
        ? `${opts.artist || '—'} — «${opts.songTitle || '—'}»`
        : 'Офіційний учасник фіналу';
    ctx.fillText(entryLine.slice(0, 38), 160, panelY + 332);

    ctx.textAlign = 'left';
    ctx.font = '700 24px Montserrat, Inter, system-ui, sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(opts.roleLabel.toUpperCase(), 116, panelY + panelH + 46);
  }

  // Optional tagline
  if (opts.tagline.trim()) {
    ctx.textAlign = 'center';
    ctx.font = '600 28px Montserrat, Inter, system-ui, sans-serif';
    ctx.fillStyle = ink;
    const tagLines = wrapText(ctx, `«${opts.tagline.trim()}»`, W - 260, 2);
    let ty = H - 306;
    for (const tl of tagLines) {
      ctx.fillText(tl, W / 2, ty);
      ty += 38;
    }
  }

  // Bottom passport footer metadata
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.1)';
  ctx.fillRect(116, H - 196, W - 232, 2);

  ctx.textAlign = 'left';
  ctx.font = '600 24px Montserrat, Inter, system-ui, sans-serif';
  ctx.fillStyle = muted;
  ctx.fillText(opts.hostCity || 'Прямий ефір', 116, H - 166);

  ctx.textAlign = 'right';
  ctx.font = '700 24px JetBrains Mono, monospace';
  ctx.fillStyle = muted;
  ctx.fillText(opts.dateLabel, W - 116, H - 166);

  ctx.textAlign = 'left';
  ctx.font = '700 20px JetBrains Mono, monospace';
  ctx.fillStyle = `${accent}CC`;
  ctx.fillText(
    `PASS-${(code || 'SV').padEnd(2, 'X')}-${opts.contestYear || '2026'}-${opts.template === 'voted' ? 'VOTE' : 'DEL'}`,
    116,
    H - 124
  );

  ctx.textAlign = 'right';
  ctx.font = '700 20px JetBrains Mono, monospace';
  ctx.fillStyle = muted;
  ctx.fillText('4:5 · PNG', W - 116, H - 124);
}

export function downloadPassportPng(opts: PassportCardOptions, filename?: string): void {
  const canvas = document.createElement('canvas');
  renderPassportToCanvas(canvas, opts);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download =
    filename ||
    `starvision-${opts.template}-${(opts.countryCode || 'pass').toLowerCase()}-${Date.now().toString(36)}.png`;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
  }, 150);
}
