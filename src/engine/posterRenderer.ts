import { ASPECT_RATIOS } from '../data/presets';
import { isLightHex } from '../services/colorExtract';
import type { ExportFormat, PosterState } from '../types';

const SANS_FONT = '"Inter", "Noto Sans SC", -apple-system, BlinkMacSystemFont, sans-serif';
const SERIF_FONT = '"Instrument Serif", "Noto Serif SC", Georgia, serif';

let cachedGrainCanvas: HTMLCanvasElement | null = null;

function getGrainPatternCanvas(): HTMLCanvasElement {
  if (cachedGrainCanvas) return cachedGrainCanvas;
  const size = 180;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 28;
    }
    ctx.putImageData(imgData, 0, 0);
  }
  cachedGrainCanvas = c;
  return c;
}

export function getCanvasDimensions(aspectRatio: PosterState['style']['aspectRatio']): {
  width: number;
  height: number;
} {
  const found = ASPECT_RATIOS.find((item) => item.id === aspectRatio);
  return found ? { width: found.width, height: found.height } : { width: 1200, height: 1600 };
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  palette: string[],
  withShadow = true
): void {
  ctx.save();
  if (withShadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = Math.max(24, w * 0.08);
    ctx.shadowOffsetY = Math.max(12, h * 0.04);
    drawRoundedRectPath(ctx, x, y, w, h, radius);
    ctx.fillStyle = palette[2] || '#18181B';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }

  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = w / h;
    let drawW = w;
    let drawH = h;
    let drawX = x;
    let drawY = y;
    if (imgRatio > boxRatio) {
      drawW = h * imgRatio;
      drawX = x - (drawW - w) / 2;
    } else {
      drawH = w / imgRatio;
      drawY = y - (drawH - h) / 2;
    }
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, palette[0] || '#FA2D48');
    grad.addColorStop(1, palette[1] || '#1D4ED8');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  }

  // Subtle hairline inner rim light
  drawRoundedRectPath(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, radius);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (ctx.measureText(trimmed).width <= maxWidth) return [trimmed];

  const lines: string[] = [];
  let current = '';

  // Tokenize keeping CJK characters individually and Latin words together
  const tokens = trimmed.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]|[^\s\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]+|\s+/g) ?? [
    trimmed,
  ];

  for (const token of tokens) {
    const candidate = current + token;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current.trim()) {
        lines.push(current.trim());
      }
      // If a single long word still overflows, split by character
      if (ctx.measureText(token.trim()).width > maxWidth) {
        let piece = '';
        for (const ch of token.trim()) {
          if (ctx.measureText(piece + ch).width <= maxWidth) {
            piece += ch;
          } else {
            if (piece) lines.push(piece);
            piece = ch;
          }
        }
        current = piece;
      } else {
        current = token.trimStart();
      }
    }
  }
  if (current.trim()) lines.push(current.trim());
  return lines;
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
): void {
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  ctx.fillText(`${out}…`, x, y);
}

function drawAppleMusicBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  color: string,
  align: 'left' | 'right' | 'center' = 'left'
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `600 ${Math.round(24 * scale)}px ${SANS_FONT}`;
  const label = 'Apple Music';
  const textW = ctx.measureText(label).width;
  const iconSize = 22 * scale;
  const gap = 10 * scale;
  const totalW = iconSize + gap + textW;

  let startX = x;
  if (align === 'right') startX = x - totalW;
  if (align === 'center') startX = x - totalW / 2;

  // Minimalist double-note emblem
  const ix = startX;
  const iy = y - iconSize * 0.78;
  ctx.beginPath();
  ctx.ellipse(ix + iconSize * 0.24, iy + iconSize * 0.84, iconSize * 0.22, iconSize * 0.16, -0.3, 0, Math.PI * 2);
  ctx.ellipse(ix + iconSize * 0.78, iy + iconSize * 0.72, iconSize * 0.22, iconSize * 0.16, -0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = Math.max(2, 2.6 * scale);
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(ix + iconSize * 0.42, iy + iconSize * 0.8);
  ctx.lineTo(ix + iconSize * 0.42, iy + iconSize * 0.18);
  ctx.lineTo(ix + iconSize * 0.96, iy + iconSize * 0.04);
  ctx.lineTo(ix + iconSize * 0.96, iy + iconSize * 0.68);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, startX + iconSize + gap, y);
  ctx.restore();
}

function drawPlayerBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  durationSec: number,
  progressRatio: number,
  primaryColor: string,
  mutedColor: string
): void {
  ctx.save();
  const barH = 7;
  const clamped = Math.max(0.05, Math.min(0.95, progressRatio));

  // Track background
  drawRoundedRectPath(ctx, x, y, w, barH, barH / 2);
  ctx.fillStyle = mutedColor;
  ctx.fill();

  // Active fill
  drawRoundedRectPath(ctx, x, y, w * clamped, barH, barH / 2);
  ctx.fillStyle = primaryColor;
  ctx.fill();

  // Timestamps
  const elapsed = Math.round(durationSec * clamped);
  const remaining = Math.max(0, durationSec - elapsed);
  ctx.font = `600 21px ${SANS_FONT}`;
  ctx.fillStyle = mutedColor;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(formatDuration(elapsed), x, y + 16);
  ctx.textAlign = 'right';
  ctx.fillText(`-${formatDuration(remaining)}`, x + w, y + 16);
  ctx.restore();
}

function drawPaletteStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  palette: string[],
  radius = 4
): void {
  const count = Math.min(5, palette.length);
  if (count === 0) return;
  const gap = 8;
  const cellW = (w - gap * (count - 1)) / count;
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    drawRoundedRectPath(ctx, x + i * (cellW + gap), y, cellW, h, radius);
    ctx.fillStyle = palette[i];
    ctx.fill();
  }
  ctx.restore();
}

function drawStudioBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  state: PosterState,
  forceLightPaper = false
): void {
  const { backgroundMode, palette, blurStrength, surfaceTint, accentColor } = state.style;
  const c0 = palette[0] || accentColor || '#FA2D48';
  const c1 = palette[1] || '#3B5998';
  const c2 = palette[2] || '#12131A';
  const c3 = palette[3] || '#8CA6B8';

  ctx.save();
  if (forceLightPaper || backgroundMode === 'paper') {
    ctx.fillStyle = '#F3F1EC';
    ctx.fillRect(0, 0, w, h);
    // Subtle warm radial paper light
    const paperGlow = ctx.createRadialGradient(w * 0.25, h * 0.15, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
    paperGlow.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    paperGlow.addColorStop(1, 'rgba(214, 210, 200, 0.25)');
    ctx.fillStyle = paperGlow;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    return;
  }

  if (backgroundMode === 'solid') {
    ctx.fillStyle = surfaceTint || c2 || '#111114';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    return;
  }

  if (backgroundMode === 'gradient') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, c1);
    grad.addColorStop(0.5, c2);
    grad.addColorStop(1, '#0B0B0E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const orb = ctx.createRadialGradient(w * 0.8, h * 0.2, 10, w * 0.8, h * 0.2, Math.max(w, h) * 0.65);
    orb.addColorStop(0, `${c0}66`);
    orb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    return;
  }

  // Default: Apple Music fluid mesh blur
  ctx.fillStyle = c2;
  ctx.fillRect(0, 0, w, h);

  if (img && img.naturalWidth > 0) {
    ctx.save();
    const blurPx = Math.round(28 + blurStrength * 0.72);
    ctx.filter = `blur(${blurPx}px) saturate(1.45) brightness(0.72)`;
    const scale = 1.38;
    const drawW = w * scale;
    const drawH = h * scale;
    ctx.drawImage(img, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
    ctx.restore();
  }

  // Layered ambient color blooms
  const bloom1 = ctx.createRadialGradient(w * 0.18, h * 0.16, 20, w * 0.18, h * 0.16, w * 0.82);
  bloom1.addColorStop(0, `${c0}88`);
  bloom1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloom1;
  ctx.fillRect(0, 0, w, h);

  const bloom2 = ctx.createRadialGradient(w * 0.85, h * 0.78, 20, w * 0.85, h * 0.78, w * 0.85);
  bloom2.addColorStop(0, `${c3}66`);
  bloom2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloom2;
  ctx.fillRect(0, 0, w, h);

  // Scrim for crisp white typography readability
  const scrim = ctx.createLinearGradient(0, 0, 0, h);
  scrim.addColorStop(0, 'rgba(8, 8, 12, 0.28)');
  scrim.addColorStop(0.55, 'rgba(8, 8, 12, 0.36)');
  scrim.addColorStop(1, 'rgba(8, 8, 12, 0.68)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawFilmGrain(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number): void {
  if (amount <= 0) return;
  ctx.save();
  const pattern = ctx.createPattern(getGrainPatternCanvas(), 'repeat');
  if (pattern) {
    ctx.globalAlpha = Math.min(0.65, amount / 100);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function selectDisplayLyrics(
  lyrics: string[],
  focusedLines: number[],
  maxLines: number
): { text: string; active: boolean }[] {
  if (lyrics.length === 0) return [];
  const focusSet = new Set(focusedLines);
  const firstFocus = focusedLines.length > 0 ? Math.min(...focusedLines) : 0;
  const start = Math.max(0, Math.min(firstFocus - 1, Math.max(0, lyrics.length - maxLines)));
  const slice = lyrics.slice(start, start + maxLines);
  return slice.map((text, idx) => {
    const origIdx = start + idx;
    const active = focusSet.size === 0 ? idx < 2 : focusSet.has(origIdx);
    return { text, active };
  });
}

function drawLyricBlock(
  ctx: CanvasRenderingContext2D,
  items: { text: string; active: boolean }[],
  x: number,
  y: number,
  maxWidth: number,
  maxHeight: number,
  fontSize: number,
  align: 'left' | 'center',
  activeColor: string,
  inactiveColor: string,
  fontFamily = SANS_FONT,
  glowActive = false
): number {
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  const anchorX = align === 'center' ? x + maxWidth / 2 : x;
  let cursorY = y;
  const lineHeight = fontSize * 1.38;
  const paragraphGap = fontSize * 0.44;

  for (const item of items) {
    ctx.font = `${item.active ? 700 : 500} ${fontSize}px ${fontFamily}`;
    const wrapped = wrapText(ctx, item.text, maxWidth);
    if (cursorY + wrapped.length * lineHeight > y + maxHeight) break;

    if (item.active && glowActive) {
      ctx.shadowColor = 'rgba(255, 255, 255, 0.28)';
      ctx.shadowBlur = 18;
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
    }

    ctx.fillStyle = item.active ? activeColor : inactiveColor;
    for (const line of wrapped) {
      ctx.fillText(line, anchorX, cursorY);
      cursorY += lineHeight;
    }
    cursorY += paragraphGap;
  }

  ctx.restore();
  return cursorY;
}

/* -------------------------------------------------------------------------- */
/*  Template 1: Apple Music Glass                                             */
/* -------------------------------------------------------------------------- */
function renderAppleGlass(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  state: PosterState
): void {
  drawStudioBackground(ctx, w, h, img, state);
  const { song, lyrics, focusedLines, style } = state;
  const isLight = style.backgroundMode === 'paper' || (style.backgroundMode === 'solid' && isLightHex(style.surfaceTint));
  const fg = isLight ? '#141418' : '#FFFFFF';
  const fgMuted = isLight ? 'rgba(20, 20, 24, 0.58)' : 'rgba(255, 255, 255, 0.64)';
  const fgDim = isLight ? 'rgba(20, 20, 24, 0.28)' : 'rgba(255, 255, 255, 0.34)';

  const isLandscape = w > h;
  const pad = Math.round(Math.min(w, h) * 0.085);

  if (isLandscape) {
    // tvOS / iPadOS Apple Music split layout
    const leftW = Math.round((w - pad * 3) * 0.44);
    const coverSize = Math.min(leftW, Math.round(h * 0.56));
    const coverX = pad;
    const coverY = pad + 24;

    drawCoverImage(ctx, img, coverX, coverY, coverSize, coverSize, 26, style.palette, true);

    const metaY = coverY + coverSize + 36;
    ctx.fillStyle = fg;
    ctx.font = `700 44px ${SANS_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawTruncatedText(ctx, song.title, coverX, metaY, coverSize);

    ctx.fillStyle = fgMuted;
    ctx.font = `500 28px ${SANS_FONT}`;
    drawTruncatedText(ctx, `${song.artist} · ${song.album}`, coverX, metaY + 56, coverSize);

    if (style.showPlayerBar) {
      drawPlayerBar(ctx, coverX, metaY + 118, coverSize, song.durationSec, song.progressRatio, fg, fgDim);
    }

    // Right lyrics stage
    const rightX = pad + leftW + pad;
    const rightW = w - rightX - pad;
    if (style.showLyrics && lyrics.length > 0) {
      const items = selectDisplayLyrics(lyrics, focusedLines, 6);
      drawLyricBlock(
        ctx,
        items,
        rightX,
        pad + 34,
        rightW,
        h - pad * 2 - 80,
        Math.round(style.lyricSize * 1.15),
        style.lyricAlign,
        fg,
        fgDim,
        SANS_FONT,
        !isLight
      );
    }

    if (style.showBrandMark) {
      drawAppleMusicBadge(ctx, w - pad, h - pad * 0.58, 1.0, fgMuted, 'right');
    }
    return;
  }

  // Portrait & Square Apple Music Glass layout
  const coverSize = Math.round(
    Math.min(w - pad * 2, style.showLyrics ? h * 0.36 : h * 0.52)
  );
  const coverX = Math.round((w - coverSize) / 2);
  const coverY = Math.round(pad * 1.15);

  drawCoverImage(ctx, img, coverX, coverY, coverSize, coverSize, 28, style.palette, true);

  // Song info header
  const infoY = coverY + coverSize + 44;
  ctx.save();
  ctx.textAlign = style.lyricAlign === 'center' ? 'center' : 'left';
  ctx.textBaseline = 'top';
  const infoX = style.lyricAlign === 'center' ? w / 2 : pad;
  const infoMaxW = w - pad * 2;

  ctx.fillStyle = fg;
  ctx.font = `700 ${Math.round(w * 0.044)}px ${SANS_FONT}`;
  drawTruncatedText(ctx, song.title, infoX, infoY, infoMaxW);

  ctx.fillStyle = fgMuted;
  ctx.font = `500 ${Math.round(w * 0.025)}px ${SANS_FONT}`;
  const subLine = [song.artist, song.album].filter(Boolean).join(' — ');
  drawTruncatedText(ctx, subLine, infoX, infoY + Math.round(w * 0.056), infoMaxW);
  ctx.restore();

  // Lyrics section
  const footerReserve = (style.showPlayerBar ? 110 : 0) + (style.showBrandMark ? 52 : 24) + pad;
  const lyricsTop = infoY + Math.round(w * 0.115);
  const lyricsAvailH = h - footerReserve - lyricsTop;

  if (style.showLyrics && lyrics.length > 0 && lyricsAvailH > 80) {
    const items = selectDisplayLyrics(lyrics, focusedLines, h > 1700 ? 7 : 5);
    drawLyricBlock(
      ctx,
      items,
      pad,
      lyricsTop,
      w - pad * 2,
      lyricsAvailH,
      style.lyricSize,
      style.lyricAlign,
      fg,
      fgDim,
      SANS_FONT,
      !isLight
    );
  }

  // Bottom player bar + brand mark
  let bottomY = h - pad;
  if (style.showBrandMark) {
    drawAppleMusicBadge(ctx, w / 2, bottomY, 0.95, fgMuted, 'center');
    bottomY -= 58;
  }
  if (style.showPlayerBar) {
    drawPlayerBar(ctx, pad, bottomY - 46, w - pad * 2, song.durationSec, song.progressRatio, fg, fgDim);
  }
}

/* -------------------------------------------------------------------------- */
/*  Template 2: Swiss Editorial                                               */
/* -------------------------------------------------------------------------- */
function renderSwissEditorial(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  state: PosterState
): void {
  const useLight = state.style.backgroundMode === 'paper' || state.style.darkTextOnLight;
  drawStudioBackground(ctx, w, h, img, state, useLight);

  const { song, lyrics, focusedLines, style } = state;
  const fg = useLight ? '#141417' : '#F4F4F6';
  const fgMuted = useLight ? 'rgba(20, 20, 23, 0.6)' : 'rgba(244, 244, 246, 0.62)';
  const ruleColor = useLight ? 'rgba(20, 20, 23, 0.16)' : 'rgba(244, 244, 246, 0.18)';

  const pad = Math.round(Math.min(w, h) * 0.068);
  const innerW = w - pad * 2;

  ctx.save();
  // Outer Swiss border hairline
  ctx.strokeStyle = ruleColor;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad, pad, innerW, h - pad * 2);

  // Top metadata strip
  const topBarH = 54;
  ctx.beginPath();
  ctx.moveTo(pad, pad + topBarH);
  ctx.lineTo(w - pad, pad + topBarH);
  ctx.stroke();

  ctx.fillStyle = fgMuted;
  ctx.font = `600 20px ${SANS_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(song.genre || 'MUSIC', pad + 22, pad + topBarH / 2);
  ctx.textAlign = 'center';
  ctx.fillText(song.year || '2026', w / 2, pad + topBarH / 2);
  ctx.textAlign = 'right';
  ctx.fillText(formatDuration(song.durationSec), w - pad - 22, pad + topBarH / 2);

  const contentTop = pad + topBarH + 34;

  if (w > h) {
    // Landscape Swiss Grid
    const coverSize = Math.round(h - pad * 2 - topBarH - 96);
    drawCoverImage(ctx, img, pad + 28, contentTop, coverSize, coverSize, 4, style.palette, false);

    const colX = pad + 28 + coverSize + 44;
    const colW = w - pad - 28 - colX;

    ctx.fillStyle = fg;
    ctx.font = `800 58px ${SANS_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const titleLines = wrapText(ctx, song.title, colW).slice(0, 2);
    let cy = contentTop;
    for (const line of titleLines) {
      ctx.fillText(line, colX, cy);
      cy += 68;
    }

    ctx.fillStyle = style.accentColor;
    ctx.font = `600 28px ${SANS_FONT}`;
    drawTruncatedText(ctx, song.artist, colX, cy + 8, colW);
    cy += 58;

    ctx.strokeStyle = ruleColor;
    ctx.beginPath();
    ctx.moveTo(colX, cy);
    ctx.lineTo(colX + colW, cy);
    ctx.stroke();
    cy += 26;

    if (style.showLyrics && lyrics.length > 0) {
      const items = selectDisplayLyrics(lyrics, focusedLines, 5);
      drawLyricBlock(
        ctx,
        items,
        colX,
        cy,
        colW,
        h - pad - cy - 88,
        Math.max(24, style.lyricSize - 6),
        'left',
        fg,
        fgMuted
      );
    }

    if (style.showPaletteBar) {
      drawPaletteStrip(ctx, colX, h - pad - 44, colW, 16, style.palette, 2);
    }
  } else {
    // Portrait / Square Swiss Grid
    const headerPadX = pad + 28;
    const headerW = innerW - 56;

    ctx.fillStyle = fg;
    ctx.font = `800 ${Math.round(w * 0.068)}px ${SANS_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const titleLines = wrapText(ctx, song.title, headerW).slice(0, 2);
    let cy = contentTop;
    for (const line of titleLines) {
      ctx.fillText(line, headerPadX, cy);
      cy += Math.round(w * 0.076);
    }

    ctx.fillStyle = fgMuted;
    ctx.font = `600 ${Math.round(w * 0.026)}px ${SANS_FONT}`;
    drawTruncatedText(ctx, `${song.artist} / ${song.album}`, headerPadX, cy + 6, headerW);
    cy += Math.round(w * 0.056);

    // Artwork + Palette strip
    const coverSize = Math.round(Math.min(headerW, h * 0.37));
    const coverX = headerPadX;
    drawCoverImage(ctx, img, coverX, cy, coverSize, coverSize, 4, style.palette, false);

    // If square artwork is narrower than container, put vertical metadata on right
    if (headerW - coverSize > 180) {
      const sideX = coverX + coverSize + 28;
      const sideW = headerW - coverSize - 28;
      ctx.fillStyle = fgMuted;
      ctx.font = `600 18px ${SANS_FONT}`;
      ctx.fillText('ALBUM', sideX, cy + 4);
      ctx.fillStyle = fg;
      ctx.font = `600 24px ${SANS_FONT}`;
      const albLines = wrapText(ctx, song.album, sideW).slice(0, 3);
      albLines.forEach((l, i) => ctx.fillText(l, sideX, cy + 32 + i * 32));

      ctx.fillStyle = fgMuted;
      ctx.font = `600 18px ${SANS_FONT}`;
      ctx.fillText('PALETTE', sideX, cy + coverSize - 110);
      style.palette.slice(0, 4).forEach((hex, idx) => {
        ctx.fillStyle = hex;
        ctx.fillRect(sideX, cy + coverSize - 78 + idx * 20, 14, 14);
        ctx.fillStyle = fgMuted;
        ctx.font = `500 16px ${SANS_FONT}`;
        ctx.fillText(hex, sideX + 22, cy + coverSize - 79 + idx * 20);
      });
    }

    cy += coverSize + 24;

    if (style.showPaletteBar) {
      drawPaletteStrip(ctx, headerPadX, cy, headerW, 14, style.palette, 2);
      cy += 36;
    }

    ctx.strokeStyle = ruleColor;
    ctx.beginPath();
    ctx.moveTo(pad, cy);
    ctx.lineTo(w - pad, cy);
    ctx.stroke();
    cy += 30;

    // Lyrics column
    const bottomReserve = style.showBrandMark ? 72 : 34;
    if (style.showLyrics && lyrics.length > 0 && h - pad - bottomReserve - cy > 60) {
      const items = selectDisplayLyrics(lyrics, focusedLines, 5);
      drawLyricBlock(
        ctx,
        items,
        headerPadX,
        cy,
        headerW,
        h - pad - bottomReserve - cy,
        Math.max(24, style.lyricSize - 4),
        style.lyricAlign,
        fg,
        fgMuted
      );
    }

    if (style.showBrandMark) {
      drawAppleMusicBadge(ctx, w - pad - 24, h - pad - 24, 0.85, fgMuted, 'right');
    }
  }
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/*  Template 3: Vinyl Sleeve                                                  */
/* -------------------------------------------------------------------------- */
function renderVinylSleeve(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  state: PosterState
): void {
  drawStudioBackground(ctx, w, h, img, state);
  const { song, lyrics, focusedLines, style } = state;
  const isLight = style.backgroundMode === 'paper';
  const fg = isLight ? '#18181B' : '#F8F8FA';
  const fgMuted = isLight ? 'rgba(24,24,27,0.58)' : 'rgba(248,248,250,0.62)';
  const fgDim = isLight ? 'rgba(24,24,27,0.3)' : 'rgba(248,248,250,0.34)';

  const pad = Math.round(Math.min(w, h) * 0.08);
  const sleeveSize = Math.round(Math.min(w * 0.56, h * 0.42));
  const vinylRadius = Math.round(sleeveSize * 0.47);
  const groupW = sleeveSize + vinylRadius * 0.92;
  const sleeveX = Math.round((w - groupW) / 2);
  const sleeveY = Math.round(h > w ? pad * 1.4 : pad * 1.1);

  // Draw peeking black vinyl disc
  const vinylCx = sleeveX + sleeveSize * 0.96;
  const vinylCy = sleeveY + sleeveSize / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.48)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 16;
  ctx.beginPath();
  ctx.arc(vinylCx, vinylCy, vinylRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#0D0D10';
  ctx.fill();
  ctx.restore();

  // Concentric vinyl grooves
  ctx.save();
  for (let r = vinylRadius * 0.42; r < vinylRadius * 0.96; r += 6) {
    ctx.beginPath();
    ctx.arc(vinylCx, vinylCy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 18 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Vinyl sheen reflection
  const sheen = ctx.createConicGradient(-0.6, vinylCx, vinylCy);
  sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
  sheen.addColorStop(0.14, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.09)');
  sheen.addColorStop(0.65, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.12)');
  ctx.beginPath();
  ctx.arc(vinylCx, vinylCy, vinylRadius, 0, Math.PI * 2);
  ctx.fillStyle = sheen;
  ctx.fill();

  // Center vinyl label
  ctx.beginPath();
  ctx.arc(vinylCx, vinylCy, vinylRadius * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = style.palette[0] || style.accentColor;
  ctx.fill();

  // Spindle hole
  ctx.beginPath();
  ctx.arc(vinylCx, vinylCy, vinylRadius * 0.055, 0, Math.PI * 2);
  ctx.fillStyle = '#0D0D10';
  ctx.fill();
  ctx.restore();

  // Album sleeve on top
  drawCoverImage(ctx, img, sleeveX, sleeveY, sleeveSize, sleeveSize, 10, style.palette, true);

  // Subtle sleeve crease line
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(sleeveX + 18, sleeveY, 2, sleeveSize);
  ctx.restore();

  // Title, artist, catalog line
  const metaY = sleeveY + sleeveSize + 52;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = fg;
  ctx.font = `700 ${Math.round(Math.min(w, h) * 0.044)}px ${SERIF_FONT}`;
  drawTruncatedText(ctx, song.title, w / 2, metaY, w - pad * 2);

  ctx.fillStyle = fgMuted;
  ctx.font = `500 26px ${SANS_FONT}`;
  drawTruncatedText(
    ctx,
    `${song.artist} · ${song.album} (${song.year || 'LP'})`,
    w / 2,
    metaY + 64,
    w - pad * 2
  );
  ctx.restore();

  // Lyrics block
  const lyricY = metaY + 124;
  const bottomSpace = (style.showBrandMark ? 72 : 36) + pad;
  if (style.showLyrics && lyrics.length > 0 && h - bottomSpace - lyricY > 60) {
    const items = selectDisplayLyrics(lyrics, focusedLines, 4);
    drawLyricBlock(
      ctx,
      items,
      pad,
      lyricY,
      w - pad * 2,
      h - bottomSpace - lyricY,
      style.lyricSize,
      'center',
      fg,
      fgDim,
      SANS_FONT,
      !isLight
    );
  }

  if (style.showBrandMark) {
    drawAppleMusicBadge(ctx, w / 2, h - pad * 0.72, 0.9, fgMuted, 'center');
  }
}

/* -------------------------------------------------------------------------- */
/*  Template 4: Lyric Kinetic (Apple Music Share Lyrics Editorial)            */
/* -------------------------------------------------------------------------- */
function renderLyricKinetic(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  state: PosterState
): void {
  drawStudioBackground(ctx, w, h, img, state);
  const { song, lyrics, focusedLines, style } = state;
  const isLight = style.backgroundMode === 'paper';
  const fg = isLight ? '#121215' : '#FFFFFF';
  const fgMuted = isLight ? 'rgba(18,18,21,0.58)' : 'rgba(255,255,255,0.68)';
  const fgDim = isLight ? 'rgba(18,18,21,0.28)' : 'rgba(255,255,255,0.34)';

  const pad = Math.round(Math.min(w, h) * 0.082);
  const pillH = 128;
  const pillY = h - pad - pillH;

  // Oversized quotation mark accent
  ctx.save();
  ctx.fillStyle = isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.12)';
  ctx.font = `700 160px ${SERIF_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('“', pad - 12, pad * 0.72);
  ctx.restore();

  // Giant expressive lyrics
  const displayLyrics =
    lyrics.length > 0
      ? selectDisplayLyrics(lyrics, focusedLines, h > 1600 ? 6 : 5)
      : [{ text: song.title, active: true }];

  const lyricTop = pad + 88;
  const lyricAvailH = pillY - lyricTop - 44;
  const bigSize = Math.round(Math.max(40, style.lyricSize * 1.48));

  drawLyricBlock(
    ctx,
    displayLyrics,
    pad,
    lyricTop,
    w - pad * 2,
    lyricAvailH,
    bigSize,
    style.lyricAlign,
    fg,
    fgDim,
    SANS_FONT,
    !isLight
  );

  // Floating frosted Apple Music song pill at bottom
  ctx.save();
  drawRoundedRectPath(ctx, pad, pillY, w - pad * 2, pillH, 26);
  ctx.fillStyle = isLight ? 'rgba(20, 20, 24, 0.07)' : 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  ctx.strokeStyle = isLight ? 'rgba(20, 20, 24, 0.12)' : 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const thumbSize = 86;
  const thumbX = pad + 21;
  const thumbY = pillY + (pillH - thumbSize) / 2;
  drawCoverImage(ctx, img, thumbX, thumbY, thumbSize, thumbSize, 14, style.palette, false);

  const textX = thumbX + thumbSize + 24;
  const badgeReserve = style.showBrandMark ? 185 : 24;
  const textMaxW = w - pad - badgeReserve - textX;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = fg;
  ctx.font = `700 32px ${SANS_FONT}`;
  drawTruncatedText(ctx, song.title, textX, thumbY + 10, textMaxW);

  ctx.fillStyle = fgMuted;
  ctx.font = `500 23px ${SANS_FONT}`;
  drawTruncatedText(ctx, `${song.artist} · ${song.album}`, textX, thumbY + 52, textMaxW);

  if (style.showBrandMark) {
    drawAppleMusicBadge(ctx, w - pad - 24, pillY + pillH / 2 + 8, 0.85, fgMuted, 'right');
  }
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/*  Template 5: Gallery Print (Museum Frame)                                  */
/* -------------------------------------------------------------------------- */
function renderGalleryPrint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  state: PosterState
): void {
  const useLight = state.style.backgroundMode === 'paper' || state.style.darkTextOnLight;
  drawStudioBackground(ctx, w, h, img, state, useLight);

  const { song, lyrics, focusedLines, style } = state;
  const fg = useLight ? '#18181B' : '#F4F4F5';
  const fgMuted = useLight ? 'rgba(24,24,27,0.56)' : 'rgba(244,244,245,0.6)';

  const pad = Math.round(Math.min(w, h) * 0.11);
  const availW = w - pad * 2;
  const artSize = Math.round(Math.min(availW, h * 0.48));
  const artX = Math.round((w - artSize) / 2);
  const artY = Math.round(pad * 0.95);

  // Gallery mat subtle shadow
  drawCoverImage(ctx, img, artX, artY, artSize, artSize, 4, style.palette, true);

  let cy = artY + artSize + 28;
  if (style.showPaletteBar) {
    drawPaletteStrip(ctx, artX, cy, artSize, 14, style.palette, 2);
    cy += 42;
  } else {
    cy += 16;
  }

  // Exhibition plaque typography
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = fg;
  ctx.font = `600 ${Math.round(Math.min(w, h) * 0.05)}px ${SERIF_FONT}`;
  drawTruncatedText(ctx, song.title, w / 2, cy, availW);
  cy += Math.round(Math.min(w, h) * 0.062);

  ctx.fillStyle = fgMuted;
  ctx.font = `500 24px ${SANS_FONT}`;
  drawTruncatedText(
    ctx,
    [song.artist, song.album, song.year].filter(Boolean).join('  /  '),
    w / 2,
    cy,
    availW
  );
  cy += 54;
  ctx.restore();

  // Thin museum divider
  ctx.save();
  ctx.strokeStyle = useLight ? 'rgba(24,24,27,0.14)' : 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 44, cy);
  ctx.lineTo(w / 2 + 44, cy);
  ctx.stroke();
  ctx.restore();
  cy += 34;

  // Curated lyric stanza
  const bottomReserve = style.showBrandMark ? 70 : 32;
  if (style.showLyrics && lyrics.length > 0 && h - pad * 0.7 - bottomReserve - cy > 50) {
    const items = selectDisplayLyrics(lyrics, focusedLines, 4);
    drawLyricBlock(
      ctx,
      items,
      pad,
      cy,
      availW,
      h - pad * 0.7 - bottomReserve - cy,
      Math.max(24, style.lyricSize - 4),
      'center',
      fg,
      fgMuted,
      SERIF_FONT
    );
  }

  if (style.showBrandMark) {
    drawAppleMusicBadge(ctx, w / 2, h - pad * 0.52, 0.82, fgMuted, 'center');
  }
}

/* -------------------------------------------------------------------------- */
/*  Template 6: Soundwave Ticket                                              */
/* -------------------------------------------------------------------------- */
function renderSoundwaveTicket(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  state: PosterState
): void {
  drawStudioBackground(ctx, w, h, img, state);
  const { song, lyrics, focusedLines, style } = state;

  const pad = Math.round(Math.min(w, h) * 0.08);
  const ticketW = Math.min(w - pad * 2, 940);
  const ticketH = h - pad * 2;
  const tx = Math.round((w - ticketW) / 2);
  const ty = pad;
  const notchY = Math.round(ty + ticketH * 0.68);
  const notchR = 26;

  // Ticket body with semicircular side notches
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 20;

  ctx.beginPath();
  const r = 28;
  ctx.moveTo(tx + r, ty);
  ctx.lineTo(tx + ticketW - r, ty);
  ctx.quadraticCurveTo(tx + ticketW, ty, tx + ticketW, ty + r);
  ctx.lineTo(tx + ticketW, notchY - notchR);
  ctx.arc(tx + ticketW, notchY, notchR, -Math.PI / 2, Math.PI / 2, true);
  ctx.lineTo(tx + ticketW, ty + ticketH - r);
  ctx.quadraticCurveTo(tx + ticketW, ty + ticketH, tx + ticketW - r, ty + ticketH);
  ctx.lineTo(tx + r, ty + ticketH);
  ctx.quadraticCurveTo(tx, ty + ticketH, tx, ty + ticketH - r);
  ctx.lineTo(tx, notchY + notchR);
  ctx.arc(tx, notchY, notchR, Math.PI / 2, -Math.PI / 2, true);
  ctx.lineTo(tx, ty + r);
  ctx.quadraticCurveTo(tx, ty, tx + r, ty);
  ctx.closePath();

  const cardBg = '#F6F4EF';
  const ink = '#141418';
  const inkMuted = 'rgba(20, 20, 24, 0.56)';
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.restore();

  const innerPad = 48;
  const cx = tx + innerPad;
  const cw = ticketW - innerPad * 2;

  // Header cover + track info
  const coverSize = Math.min(Math.round(cw * 0.42), Math.round((notchY - ty) * 0.52));
  drawCoverImage(ctx, img, cx, ty + innerPad, coverSize, coverSize, 16, style.palette, false);

  const metaX = cx + coverSize + 34;
  const metaW = cx + cw - metaX;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  ctx.fillStyle = style.accentColor;
  ctx.font = `700 18px ${SANS_FONT}`;
  ctx.fillText(`SOUND PASS · ${song.year || '2026'}`, metaX, ty + innerPad + 4);

  ctx.fillStyle = ink;
  ctx.font = `800 40px ${SANS_FONT}`;
  const titleLines = wrapText(ctx, song.title, metaW).slice(0, 2);
  let my = ty + innerPad + 38;
  for (const line of titleLines) {
    ctx.fillText(line, metaX, my);
    my += 48;
  }

  ctx.fillStyle = inkMuted;
  ctx.font = `600 24px ${SANS_FONT}`;
  drawTruncatedText(ctx, song.artist, metaX, my + 6, metaW);
  ctx.font = `500 20px ${SANS_FONT}`;
  drawTruncatedText(ctx, song.album, metaX, my + 42, metaW);

  if (style.showPaletteBar) {
    drawPaletteStrip(ctx, metaX, ty + innerPad + coverSize - 16, Math.min(metaW, 220), 12, style.palette, 3);
  }
  ctx.restore();

  // Lyric excerpt inside upper ticket half
  const lyricY = ty + innerPad + coverSize + 36;
  const lyricMaxH = notchY - lyricY - 28;
  if (style.showLyrics && lyrics.length > 0 && lyricMaxH > 54) {
    const items = selectDisplayLyrics(lyrics, focusedLines, 3);
    drawLyricBlock(
      ctx,
      items,
      cx,
      lyricY,
      cw,
      lyricMaxH,
      Math.max(24, style.lyricSize - 6),
      style.lyricAlign,
      ink,
      inkMuted
    );
  }

  // Perforation dashed line
  ctx.save();
  ctx.setLineDash([10, 10]);
  ctx.strokeStyle = 'rgba(20, 20, 24, 0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tx + notchR + 14, notchY);
  ctx.lineTo(tx + ticketW - notchR - 14, notchY);
  ctx.stroke();
  ctx.restore();

  // Lower stub: generative audio waveform seeded by song title
  const waveTop = notchY + 34;
  const waveH = Math.min(92, Math.round((ty + ticketH - notchY) * 0.34));
  const barCount = 54;
  const barGap = 6;
  const barW = (cw - barGap * (barCount - 1)) / barCount;

  let seed = 17;
  for (let i = 0; i < song.title.length; i += 1) {
    seed = (seed * 31 + song.title.charCodeAt(i)) % 9973;
  }

  ctx.save();
  for (let i = 0; i < barCount; i += 1) {
    const t = i / barCount;
    const envelope = Math.sin(t * Math.PI);
    const noise = Math.abs(Math.sin((i + seed) * 1.37) * Math.cos((i * 2.1 + seed) * 0.63));
    const hVal = Math.max(10, Math.round(waveH * (0.22 + 0.78 * envelope * (0.35 + noise * 0.65))));
    const bx = cx + i * (barW + barGap);
    const by = waveTop + (waveH - hVal) / 2;
    drawRoundedRectPath(ctx, bx, by, barW, hVal, barW / 2);
    ctx.fillStyle = t <= song.progressRatio ? style.accentColor : 'rgba(20, 20, 24, 0.22)';
    ctx.fill();
  }
  ctx.restore();

  // Footer stub metadata & decorative barcode
  const footY = ty + ticketH - innerPad - 46;
  ctx.save();
  ctx.fillStyle = inkMuted;
  ctx.font = `600 18px ${SANS_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`DURATION ${formatDuration(song.durationSec)}`, cx, footY);
  ctx.fillStyle = ink;
  ctx.font = `700 22px ${SANS_FONT}`;
  ctx.fillText(song.genre || 'STEREO MASTER', cx, footY + 24);

  // Decorative barcode on right
  const codeW = 190;
  const codeX = cx + cw - codeW;
  let bx = codeX;
  for (let i = 0; i < 34 && bx < codeX + codeW; i += 1) {
    const bw = ((seed + i * 7) % 3) * 2 + 2;
    ctx.fillStyle = ink;
    ctx.fillRect(bx, footY, bw, 46);
    bx += bw + (((seed + i * 5) % 2) + 2);
  }
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/*  Public Render & Export API                                                */
/* -------------------------------------------------------------------------- */
export function renderPosterToCanvas(
  canvas: HTMLCanvasElement,
  state: PosterState,
  coverImg: HTMLImageElement | null,
  pixelScale = 1
): void {
  const { width, height } = getCanvasDimensions(state.style.aspectRatio);
  const targetW = Math.round(width * pixelScale);
  const targetH = Math.round(height * pixelScale);

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(pixelScale, pixelScale);
  ctx.clearRect(0, 0, width, height);

  switch (state.style.template) {
    case 'apple-glass':
      renderAppleGlass(ctx, width, height, coverImg, state);
      break;
    case 'swiss-editorial':
      renderSwissEditorial(ctx, width, height, coverImg, state);
      break;
    case 'vinyl-sleeve':
      renderVinylSleeve(ctx, width, height, coverImg, state);
      break;
    case 'lyric-kinetic':
      renderLyricKinetic(ctx, width, height, coverImg, state);
      break;
    case 'gallery-print':
      renderGalleryPrint(ctx, width, height, coverImg, state);
      break;
    case 'soundwave-ticket':
      renderSoundwaveTicket(ctx, width, height, coverImg, state);
      break;
  }

  drawFilmGrain(ctx, width, height, state.style.grainAmount);
  ctx.restore();
}

export async function exportPosterBlob(
  state: PosterState,
  coverImg: HTMLImageElement | null,
  format: ExportFormat = 'png',
  scale = 1.5
): Promise<Blob> {
  const offscreen = document.createElement('canvas');
  renderPosterToCanvas(offscreen, state, coverImg, scale);

  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const quality = format === 'jpeg' ? 0.94 : 1;

  return new Promise((resolve, reject) => {
    offscreen.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('导出图片失败，请尝试更换封面或使用本地封面图片'));
        }
      },
      mime,
      quality
    );
  });
}
