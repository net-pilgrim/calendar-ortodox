import { promises as fs } from 'node:fs';
import path from 'node:path';
import { CalendarDay, IconCategory, IconManifestEntry } from './types.js';

export async function loadIconManifest(manifestPath: string): Promise<Map<string, IconManifestEntry>> {
  const content = await fs.readFile(manifestPath, 'utf-8');
  const entries: IconManifestEntry[] = JSON.parse(content);
  const map = new Map<string, IconManifestEntry>();
  for (const entry of entries) {
    map.set(entry.slug, entry);
  }
  return map;
}

export function getMimeType(url: string): string {
  const lower = url.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/svg+xml';
}

export function resolveIcon(
  day: CalendarDay,
  baseUrl: string,
  manifest: Map<string, IconManifestEntry>
): { url: string; mimeType: string; slug: string } {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  if (day.imageUrl) {
    return {
      url: day.imageUrl,
      mimeType: getMimeType(day.imageUrl),
      slug: day.iconSlug,
    };
  }

  const entry =
    manifest.get(day.iconSlug) ??
    manifest.get(day.category) ??
    manifest.get('default');

  const slug = entry?.slug ?? day.iconSlug ?? 'default';

  if (entry?.externalUrl) {
    return {
      url: entry.externalUrl,
      mimeType: getMimeType(entry.externalUrl),
      slug,
    };
  }

  return {
    url: `${cleanBase}/icons/${slug}.svg`,
    mimeType: 'image/svg+xml',
    slug,
  };
}

const CATEGORY_COLORS: Record<IconCategory, string> = {
  lord: '#8b1a1a',
  theotokos: '#1b3b6f',
  cross: '#6b1d2a',
  apostle: '#1e4d3b',
  hierarch: '#4a235a',
  martyr: '#922b21',
  venerable: '#5d4037',
  archangel: '#283593',
  prophet: '#004d40',
  default: '#2c3e50',
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function renderSaintSvg(entry: IconManifestEntry): string {
  const color = CATEGORY_COLORS[entry.category] ?? CATEGORY_COLORS.default;
  const label = entry.label.length > 20 ? entry.label.slice(0, 19) + '…' : entry.label;
  const escapedLabel = escapeXml(label);
  const escapedMonogram = escapeXml(entry.monogram);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
  <defs>
    <radialGradient id="bg" cx="50%" cy="50%" r="50%">
      <stop offset="60%" stop-color="${color}"/>
      <stop offset="100%" stop-color="#111111"/>
    </radialGradient>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f3d27a"/>
      <stop offset="50%" stop-color="#d4af37"/>
      <stop offset="100%" stop-color="#aa771c"/>
    </linearGradient>
  </defs>

  <!-- Background / Medallion Body -->
  <circle cx="80" cy="80" r="76" fill="url(#bg)" stroke="url(#gold)" stroke-width="4"/>

  <!-- Halo Rings -->
  <circle cx="80" cy="74" r="42" fill="none" stroke="url(#gold)" stroke-width="2.5" opacity="0.85"/>
  <circle cx="80" cy="74" r="38" fill="none" stroke="url(#gold)" stroke-width="1" opacity="0.5"/>

  <!-- Orthodox Three-Bar Cross Emblem at Top -->
  <g transform="translate(80, 24)" stroke="url(#gold)" stroke-width="1.5" stroke-linecap="round">
    <line x1="0" y1="-8" x2="0" y2="10"/>
    <line x1="-6" y1="-3" x2="6" y2="-3"/>
    <line x1="-10" y1="1" x2="10" y2="1"/>
    <line x1="-5" y1="7" x2="5" y2="9"/>
  </g>

  <!-- Monogram -->
  <text x="80" y="80" font-family="serif" font-weight="bold" font-size="18" fill="#f3d27a" text-anchor="middle" dominant-baseline="central">${escapedMonogram}</text>

  <!-- Bottom Ribbon / Label -->
  <rect x="12" y="126" width="136" height="24" rx="4" fill="#000000" fill-opacity="0.6" stroke="url(#gold)" stroke-width="1"/>
  <text x="80" y="139" font-family="sans-serif" font-size="10" fill="#ffffff" text-anchor="middle" dominant-baseline="central">${escapedLabel}</text>
</svg>`;
}

export async function generateIconFiles(
  manifest: Map<string, IconManifestEntry>,
  outIconsDir: string
): Promise<number> {
  await fs.mkdir(outIconsDir, { recursive: true });
  let count = 0;
  for (const [slug, entry] of manifest) {
    const svg = renderSaintSvg(entry);
    const filePath = path.join(outIconsDir, `${slug}.svg`);
    await fs.writeFile(filePath, svg, 'utf-8');
    count++;
  }
  return count;
}
