function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function colorDistance(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function saturationScore(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === 0) return 0;
  return (max - min) / max;
}

export function loadCoverImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      // Retry without crossOrigin only as last resort for preview
      const fallback = new Image();
      fallback.onload = () => resolve(fallback);
      fallback.onerror = () => reject(new Error('封面加载失败'));
      fallback.src = url;
    };
    img.src = url;
  });
}

export function extractPaletteFromImage(img: HTMLImageElement): string[] {
  const fallback = ['#FA2D48', '#4F46E5', '#1E1B4B', '#F472B6', '#0F172A'];
  try {
    const size = 48;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return fallback;

    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    // Quantize pixels into 24-step color buckets
    const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const key = `${Math.floor(r / 28)},${Math.floor(g / 28)},${Math.floor(b / 28)}`;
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

    const candidates = Array.from(buckets.values())
      .map((entry) => {
        const r = entry.r / entry.count;
        const g = entry.g / entry.count;
        const b = entry.b / entry.count;
        const sat = saturationScore(r, g, b);
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        // Prefer rich mid-tone colors first
        const weight = entry.count * (0.65 + sat * 1.4) * (1 - Math.abs(lum - 0.52) * 0.45);
        return { rgb: [r, g, b] as [number, number, number], weight };
      })
      .sort((a, b) => b.weight - a.weight);

    const chosen: [number, number, number][] = [];
    for (const c of candidates) {
      if (chosen.every((existing) => colorDistance(existing, c.rgb) > 48)) {
        chosen.push(c.rgb);
      }
      if (chosen.length >= 5) break;
    }

    if (chosen.length === 0) return fallback;
    while (chosen.length < 5) {
      const base = chosen[chosen.length % chosen.length];
      const factor = chosen.length % 2 === 0 ? 0.55 : 1.25;
      chosen.push([base[0] * factor, base[1] * factor, base[2] * factor]);
    }

    return chosen.map(([r, g, b]) => rgbToHex(r, g, b));
  } catch {
    return fallback;
  }
}

export function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62;
}
