export interface ThemePalette {
  primary: string;
  secondary: string;
  tertiary: string;
  accent: string;
}

const DEFAULT_PALETTE: ThemePalette = {
  primary: 'rgb(250, 36, 60)',
  secondary: 'rgb(118, 52, 235)',
  tertiary: 'rgb(24, 96, 198)',
  accent: '#fa243c',
};

function boostSaturation(r: number, g: number, b: number, factor = 1.35): [number, number, number] {
  const avg = (r + g + b) / 3;
  const nr = Math.min(255, Math.max(20, Math.round(avg + (r - avg) * factor)));
  const ng = Math.min(255, Math.max(20, Math.round(avg + (g - avg) * factor)));
  const nb = Math.min(255, Math.max(20, Math.round(avg + (b - avg) * factor)));
  return [nr, ng, nb];
}

export function extractPaletteFromImage(dataUrl?: string): Promise<ThemePalette> {
  if (!dataUrl) return Promise.resolve(DEFAULT_PALETTE);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 24;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(DEFAULT_PALETTE);

        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        const buckets: Array<{ r: number; g: number; b: number; score: number }> = [];
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const lum = (r + g + b) / 3;
          // Prefer vivid, mid-luminance colors
          if (lum < 25 || lum > 235) continue;
          const sat = max - min;
          buckets.push({ r, g, b, score: sat * 1.6 + (128 - Math.abs(128 - lum)) * 0.4 });
        }

        if (buckets.length < 3) return resolve(DEFAULT_PALETTE);
        buckets.sort((a, b) => b.score - a.score);

        const c1 = boostSaturation(buckets[0].r, buckets[0].g, buckets[0].b);
        const midIdx = Math.floor(buckets.length * 0.25);
        const c2 = boostSaturation(buckets[midIdx].r, buckets[midIdx].g, buckets[midIdx].b);
        const lowIdx = Math.floor(buckets.length * 0.55);
        const c3 = boostSaturation(buckets[lowIdx].r, buckets[lowIdx].g, buckets[lowIdx].b);

        resolve({
          primary: `rgb(${c1[0]}, ${c1[1]}, ${c1[2]})`,
          secondary: `rgb(${c2[0]}, ${c2[1]}, ${c2[2]})`,
          tertiary: `rgb(${c3[0]}, ${c3[1]}, ${c3[2]})`,
          accent: `rgb(${c1[0]}, ${c1[1]}, ${c1[2]})`,
        });
      } catch {
        resolve(DEFAULT_PALETTE);
      }
    };
    img.onerror = () => resolve(DEFAULT_PALETTE);
    img.src = dataUrl;
  });
}
