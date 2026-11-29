import type { SearchTrackResult } from '../types';

interface ItunesTrack {
  trackId?: number;
  collectionId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  releaseDate?: string;
  primaryGenreName?: string;
  trackTimeMillis?: number;
  artworkUrl100?: string;
  artworkUrl60?: string;
  trackViewUrl?: string;
  wrapperType?: string;
  kind?: string;
}

interface ItunesResponse {
  resultCount: number;
  results: ItunesTrack[];
}

interface LrcLibItem {
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
  trackName?: string;
  artistName?: string;
}

function upgradeArtworkUrl(url: string | undefined, size = 1000): string {
  if (!url) return '';
  return url.replace(/\d+x\d+bb\.(jpg|png|webp)$/i, `${size}x${size}bb.jpg`);
}

function mapItunesTrack(item: ItunesTrack): SearchTrackResult | null {
  if (!item.trackName || !item.artistName) return null;
  const year = item.releaseDate ? item.releaseDate.slice(0, 4) : '';
  const durationSec = item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : 210;
  return {
    id: String(item.trackId ?? `${item.artistName}-${item.trackName}`),
    title: item.trackName,
    artist: item.artistName,
    album: item.collectionName ?? item.trackName,
    year,
    genre: item.primaryGenreName ?? 'Music',
    durationSec,
    coverUrl: upgradeArtworkUrl(item.artworkUrl100, 1000),
    previewCoverUrl: upgradeArtworkUrl(item.artworkUrl100, 200),
    appleMusicUrl: item.trackViewUrl,
  };
}

export function extractAppleMusicId(input: string): { id: string; country: string } | null {
  const trimmed = input.trim();
  if (!trimmed.includes('music.apple.com')) return null;

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const segments = url.pathname.split('/').filter(Boolean);
    const country = segments[0] && segments[0].length === 2 ? segments[0].toUpperCase() : 'CN';
    const trackParam = url.searchParams.get('i');
    if (trackParam && /^\d+$/.test(trackParam)) {
      return { id: trackParam, country };
    }
    const lastNumeric = [...segments].reverse().find((seg) => /^\d+$/.test(seg));
    if (lastNumeric) {
      return { id: lastNumeric, country };
    }
  } catch {
    return null;
  }
  return null;
}

export async function lookupAppleMusicByUrl(input: string): Promise<SearchTrackResult[]> {
  const parsed = extractAppleMusicId(input);
  if (!parsed) return [];

  const endpoint = `https://itunes.apple.com/lookup?id=${encodeURIComponent(
    parsed.id
  )}&entity=song&country=${encodeURIComponent(parsed.country)}`;
  const res = await fetch(endpoint);
  if (!res.ok) {
    throw new Error('Apple Music 链接查询失败');
  }
  const data = (await res.json()) as ItunesResponse;
  return data.results
    .filter((item) => item.wrapperType === 'track' || item.kind === 'song')
    .map(mapItunesTrack)
    .filter((item): item is SearchTrackResult => item !== null);
}

export async function searchAppleMusic(query: string): Promise<SearchTrackResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  if (trimmed.includes('music.apple.com')) {
    return lookupAppleMusicByUrl(trimmed);
  }

  const hasCjk = /[\u4e00-\u9fff\u3040-\u30ff]/.test(trimmed);
  const country = hasCjk ? 'CN' : 'US';
  const endpoint = `https://itunes.apple.com/search?term=${encodeURIComponent(
    trimmed
  )}&entity=song&limit=10&country=${country}`;

  const res = await fetch(endpoint);
  if (!res.ok) {
    throw new Error('歌曲搜索请求失败，请检查网络连接');
  }
  const data = (await res.json()) as ItunesResponse;
  const mapped = data.results
    .map(mapItunesTrack)
    .filter((item): item is SearchTrackResult => item !== null);

  if (mapped.length > 0 || country === 'US') {
    return mapped;
  }

  // Fallback to US storefront when CN storefront has no matches
  const fallbackRes = await fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(trimmed)}&entity=song&limit=10&country=US`
  );
  if (!fallbackRes.ok) return [];
  const fallbackData = (await fallbackRes.json()) as ItunesResponse;
  return fallbackData.results
    .map(mapItunesTrack)
    .filter((item): item is SearchTrackResult => item !== null);
}

function parseLyricText(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '').trim())
    .filter((line) => line.length > 0);
}

export async function fetchLyrics(
  title: string,
  artist: string,
  album?: string
): Promise<string[]> {
  const cleanTitle = title.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  const cleanArtist = artist.trim();
  if (!cleanTitle) return [];

  // 1. Exact lookup via LRCLIB
  try {
    const params = new URLSearchParams({
      track_name: cleanTitle,
      artist_name: cleanArtist,
    });
    if (album) params.set('album_name', album);
    const exactRes = await fetch(`https://lrclib.net/api/get?${params.toString()}`);
    if (exactRes.ok) {
      const item = (await exactRes.json()) as LrcLibItem;
      const text = item.plainLyrics || item.syncedLyrics;
      if (text) {
        const lines = parseLyricText(text);
        if (lines.length > 0) return lines;
      }
    }
  } catch {
    // Continue to search fallback
  }

  // 2. Fuzzy search via LRCLIB
  try {
    const q = `${cleanTitle} ${cleanArtist}`.trim();
    const searchRes = await fetch(
      `https://lrclib.net/api/search?q=${encodeURIComponent(q)}`
    );
    if (searchRes.ok) {
      const list = (await searchRes.json()) as LrcLibItem[];
      const match = list.find((entry) => entry.plainLyrics || entry.syncedLyrics);
      if (match) {
        const text = match.plainLyrics || match.syncedLyrics || '';
        const lines = parseLyricText(text);
        if (lines.length > 0) return lines;
      }
    }
  } catch {
    // Graceful empty return
  }

  return [];
}
