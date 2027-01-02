import { ThemeSettings } from './themes';

export type PosterTemplate = 'final' | 'winner' | 'max-points' | 'deadline';

export interface PosterOptions {
  template: PosterTemplate;
  contestName: string;
  contestYear: string;
  headline: string;
  subtitle: string;
  highlightValue: string;
  highlightLabel: string;
  countryCode?: string;
  countryName?: string;
  artistSong?: string;
  footer: string;
  theme: ThemeSettings;
}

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
  maxLines = 4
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

export function renderPosterToCanvas(
  canvas: HTMLCanvasElement,
  opts: PosterOptions
): void {
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isDark = opts.theme.themeSurfaceMode === 'dark';
  const bg = opts.theme.themeBg || (isDark ? '#070B14' : '#F4F5F7');
  const accent = opts.theme.themeAccent || '#38BDF8';
  const ink = opts.theme.themeInk || (isDark ? '#F1F5F9' : '#0F172A');
  const surface = opts.theme.themeSurface || (isDark ? '#0F172A' : '#FFFFFF');

  // Base background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Ambient radial glows
  const g1 = ctx.createRadialGradient(W * 0.2, H * 0.16, 40, W * 0.2, H * 0.16, 680);
  g1.addColorStop(0, `${accent}55`);
  g1.addColorStop(1, 'transparent');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(W * 0.84, H * 0.78, 40, W * 0.84, H * 0.78, 720);
  g2.addColorStop(0, isDark ? '#818CF840' : '#06B6D433');
  g2.addColorStop(1, 'transparent');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural grid lines
  ctx.save();
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
  ctx.lineWidth = 2;
  for (let y = 160; y < H - 120; y += 160) {
    ctx.beginPath();
    ctx.moveTo(84, y);
    ctx.lineTo(W - 84, y);
    ctx.stroke();
  }
  ctx.restore();

  // Outer card frame
  drawRoundedRect(ctx, 64, 72, W - 128, H - 144, 48);
  ctx.fillStyle = isDark ? 'rgba(15,23,42,0.48)' : 'rgba(255,255,255,0.68)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)';
  ctx.stroke();

  // Top brand header
  ctx.fillStyle = accent;
  ctx.fillRect(116, 152, 92, 8);

  ctx.font = '700 32px Inter, system-ui, sans-serif';
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.85)' : 'rgba(15,23,42,0.78)';
  ctx.textBaseline = 'top';
  ctx.fillText(opts.contestName.toUpperCase(), 116, 184);

  ctx.textAlign = 'right';
  ctx.font = '600 30px Inter, system-ui, sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(opts.contestYear || '2026', W - 116, 184);
  ctx.textAlign = 'left';

  // Template tag label
  const tagMap: Record<PosterTemplate, string> = {
    final: 'ФІНАЛЬНА АФІША',
    winner: 'ПЕРЕМОЖЕЦЬ СЕЗОНУ',
    'max-points': 'МАКС. БАЛІВ ВІД КРАЇНИ',
    deadline: 'ГОЛОСУВАННЯ Й ДЕДЛАЙН',
  };
  ctx.font = '700 26px Inter, system-ui, sans-serif';
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.62)' : 'rgba(15,23,42,0.58)';
  ctx.fillText(tagMap[opts.template], 116, 290);

  // Main headline
  ctx.font = '800 84px Inter, system-ui, sans-serif';
  ctx.fillStyle = ink;
  const headlineLines = wrapText(ctx, opts.headline || opts.contestName, W - 232, 3);
  let cursorY = 356;
  for (const line of headlineLines) {
    ctx.fillText(line, 116, cursorY);
    cursorY += 98;
  }

  // Subtitle
  if (opts.subtitle.trim()) {
    cursorY += 20;
    ctx.font = '500 38px Inter, system-ui, sans-serif';
    ctx.fillStyle = isDark ? 'rgba(226,232,240,0.82)' : 'rgba(51,65,85,0.82)';
    const subLines = wrapText(ctx, opts.subtitle, W - 232, 3);
    for (const line of subLines) {
      ctx.fillText(line, 116, cursorY);
      cursorY += 52;
    }
  }

  // Central focal glass block
  const blockY = Math.max(820, cursorY + 72);
  const blockH = 620;
  drawRoundedRect(ctx, 116, blockY, W - 232, blockH, 38);
  ctx.fillStyle = surface;
  ctx.globalAlpha = isDark ? 0.72 : 0.88;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 3;
  ctx.strokeStyle = `${accent}88`;
  ctx.stroke();

  // Accent bar inside focal block
  drawRoundedRect(ctx, 168, blockY + 56, W - 336, 10, 5);
  ctx.fillStyle = accent;
  ctx.fill();

  if (opts.countryCode) {
    ctx.font = '800 44px Inter, system-ui, sans-serif';
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.fillText(
      `${opts.countryCode.toUpperCase()}${opts.countryName ? ` · ${opts.countryName.toUpperCase()}` : ''}`,
      W / 2,
      blockY + 112
    );
  }

  // Hero stat value
  ctx.textAlign = 'center';
  ctx.font = '900 168px Inter, system-ui, sans-serif';
  ctx.fillStyle = ink;
  const valStr = (opts.highlightValue || 'LIVE').slice(0, 12);
  ctx.fillText(valStr, W / 2, blockY + 210);

  // Label under hero value
  ctx.font = '700 32px Inter, system-ui, sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText((opts.highlightLabel || 'ОФІЦІЙНІ БАЛИ').toUpperCase(), W / 2, blockY + 412);

  if (opts.artistSong && opts.artistSong.trim()) {
    ctx.font = '600 34px Inter, system-ui, sans-serif';
    ctx.fillStyle = isDark ? 'rgba(241,245,249,0.88)' : 'rgba(15,23,42,0.82)';
    const songLines = wrapText(ctx, opts.artistSong, W - 340, 2);
    let sy = blockY + 482;
    for (const sl of songLines) {
      ctx.fillText(sl, W / 2, sy);
      sy += 44;
    }
  }

  // Footer strip
  ctx.textAlign = 'left';
  ctx.font = '600 30px Inter, system-ui, sans-serif';
  ctx.fillStyle = isDark ? 'rgba(226,232,240,0.72)' : 'rgba(51,65,85,0.72)';
  const footerLines = wrapText(ctx, opts.footer || opts.contestName, W - 232, 2);
  let fy = H - 230;
  for (const fl of footerLines) {
    ctx.fillText(fl, 116, fy);
    fy += 42;
  }

  // Accent corner marker
  ctx.textAlign = 'right';
  ctx.font = '700 28px Inter, system-ui, sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText('9:16', W - 116, H - 178);
}

export function downloadPosterPng(opts: PosterOptions, filename?: string): void {
  const canvas = document.createElement('canvas');
  renderPosterToCanvas(canvas, opts);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download =
    filename ||
    `starvision-poster-${opts.template}-${Date.now().toString(36)}.png`;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
  }, 150);
}
