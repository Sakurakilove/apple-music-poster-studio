export interface ParsedAudioTags {
  title?: string;
  artist?: string;
  album?: string;
  year?: string;
  genre?: string;
  lyrics?: string[];
  coverUrl?: string;
  durationSec?: number;
}

function readSynchsafe(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function decodeTextFrame(bytes: Uint8Array, encoding: number): string {
  if (bytes.length === 0) return '';
  try {
    if (encoding === 0) {
      return new TextDecoder('iso-8859-1').decode(bytes).replace(/\0/g, '').trim();
    }
    if (encoding === 1) {
      if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        return new TextDecoder('utf-16be').decode(bytes.subarray(2)).replace(/\0/g, '').trim();
      }
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return new TextDecoder('utf-16le').decode(bytes.subarray(2)).replace(/\0/g, '').trim();
      }
      return new TextDecoder('utf-16le').decode(bytes).replace(/\0/g, '').trim();
    }
    if (encoding === 2) {
      return new TextDecoder('utf-16be').decode(bytes).replace(/\0/g, '').trim();
    }
    return new TextDecoder('utf-8').decode(bytes).replace(/\0/g, '').trim();
  } catch {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes).replace(/\0/g, '').trim();
  }
}

function parseId3v2(buffer: ArrayBuffer): ParsedAudioTags {
  const result: ParsedAudioTags = {};
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  if (buffer.byteLength < 10) return result;
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
    return result;
  }

  const majorVersion = bytes[3];
  const tagSize = readSynchsafe(view, 6);
  const end = Math.min(10 + tagSize, buffer.byteLength);
  let offset = 10;

  // Skip extended header if present
  if ((bytes[5] & 0x40) !== 0 && offset + 4 <= end) {
    const extSize =
      majorVersion === 4 ? readSynchsafe(view, offset) : view.getUint32(offset, false);
    offset += extSize;
  }

  while (offset + 10 <= end) {
    const frameId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
    if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

    const frameSize =
      majorVersion === 4 ? readSynchsafe(view, offset + 4) : view.getUint32(offset + 4, false);
    if (frameSize <= 0 || offset + 10 + frameSize > end) break;

    const dataStart = offset + 10;
    const frameData = bytes.subarray(dataStart, dataStart + frameSize);

    if (frameId === 'TIT2') {
      result.title = decodeTextFrame(frameData.subarray(1), frameData[0]);
    } else if (frameId === 'TPE1') {
      result.artist = decodeTextFrame(frameData.subarray(1), frameData[0]);
    } else if (frameId === 'TALB') {
      result.album = decodeTextFrame(frameData.subarray(1), frameData[0]);
    } else if (frameId === 'TYER' || frameId === 'TDRC') {
      const yr = decodeTextFrame(frameData.subarray(1), frameData[0]);
      if (yr) result.year = yr.slice(0, 4);
    } else if (frameId === 'TCON') {
      result.genre = decodeTextFrame(frameData.subarray(1), frameData[0]).replace(/^\(\d+\)/, '');
    } else if (frameId === 'USLT' && frameData.length > 5) {
      const encoding = frameData[0];
      let pos = 4; // skip encoding (1) + language (3)
      if (encoding === 1 || encoding === 2) {
        while (pos + 1 < frameData.length && !(frameData[pos] === 0 && frameData[pos + 1] === 0)) {
          pos += 2;
        }
        pos += 2;
      } else {
        while (pos < frameData.length && frameData[pos] !== 0) pos += 1;
        pos += 1;
      }
      if (pos < frameData.length) {
        const text = decodeTextFrame(frameData.subarray(pos), encoding);
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '').trim())
          .filter(Boolean);
        if (lines.length > 0) result.lyrics = lines;
      }
    } else if (frameId === 'APIC' && !result.coverUrl && frameData.length > 16) {
      const encoding = frameData[0];
      let pos = 1;
      let mime = '';
      while (pos < frameData.length && frameData[pos] !== 0) {
        mime += String.fromCharCode(frameData[pos]);
        pos += 1;
      }
      pos += 2; // null terminator + picture type
      if (encoding === 1 || encoding === 2) {
        while (pos + 1 < frameData.length && !(frameData[pos] === 0 && frameData[pos + 1] === 0)) {
          pos += 2;
        }
        pos += 2;
      } else {
        while (pos < frameData.length && frameData[pos] !== 0) pos += 1;
        pos += 1;
      }
      if (pos < frameData.length) {
        const imgBytes = frameData.slice(pos);
        const blob = new Blob([imgBytes], { type: mime || 'image/jpeg' });
        result.coverUrl = URL.createObjectURL(blob);
      }
    }

    offset += 10 + frameSize;
  }

  return result;
}

function readAtomName(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3]
  );
}

function parseMp4Atoms(
  view: DataView,
  bytes: Uint8Array,
  start: number,
  end: number,
  result: ParsedAudioTags
): void {
  let offset = start;
  while (offset + 8 <= end) {
    const size = view.getUint32(offset, false);
    if (size < 8 || offset + size > end) break;
    const name = readAtomName(bytes, offset + 4);
    const bodyStart = offset + 8;
    const bodyEnd = offset + size;

    if (name === 'moov' || name === 'udta' || name === 'ilst') {
      parseMp4Atoms(view, bytes, bodyStart, bodyEnd, result);
    } else if (name === 'meta') {
      parseMp4Atoms(view, bytes, bodyStart + 4, bodyEnd, result);
    } else if (
      name === '\u00a9nam' ||
      name === '\u00a9ART' ||
      name === '\u00a9alb' ||
      name === '\u00a9day' ||
      name === '\u00a9lyr' ||
      name === 'covr'
    ) {
      // Find nested 'data' atom
      let inner = bodyStart;
      while (inner + 16 <= bodyEnd) {
        const innerSize = view.getUint32(inner, false);
        if (innerSize < 16 || inner + innerSize > bodyEnd) break;
        const innerName = readAtomName(bytes, inner + 4);
        if (innerName === 'data') {
          const payload = bytes.subarray(inner + 16, inner + innerSize);
          if (name === 'covr' && !result.coverUrl) {
            const typeFlag = view.getUint32(inner + 8, false);
            const mime = typeFlag === 14 ? 'image/png' : 'image/jpeg';
            result.coverUrl = URL.createObjectURL(new Blob([payload.slice()], { type: mime }));
          } else {
            const text = new TextDecoder('utf-8').decode(payload).trim();
            if (name === '\u00a9nam') result.title = text;
            if (name === '\u00a9ART') result.artist = text;
            if (name === '\u00a9alb') result.album = text;
            if (name === '\u00a9day') result.year = text.slice(0, 4);
            if (name === '\u00a9lyr') {
              const lines = text
                .split(/\r?\n/)
                .map((l) => l.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '').trim())
                .filter(Boolean);
              if (lines.length > 0) result.lyrics = lines;
            }
          }
          break;
        }
        inner += innerSize;
      }
    }
    offset += size;
  }
}

function readAudioDuration(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    const cleanup = () => {
      URL.revokeObjectURL(url);
      audio.removeAttribute('src');
    };
    audio.onloadedmetadata = () => {
      const sec = Number.isFinite(audio.duration) ? Math.round(audio.duration) : undefined;
      cleanup();
      resolve(sec);
    };
    audio.onerror = () => {
      cleanup();
      resolve(undefined);
    };
    audio.src = url;
  });
}

export async function parseLocalAudioFile(file: File): Promise<ParsedAudioTags> {
  // Read first 4MB for tags & embedded artwork
  const slice = file.slice(0, Math.min(file.size, 4 * 1024 * 1024));
  const [buffer, durationSec] = await Promise.all([
    slice.arrayBuffer(),
    readAudioDuration(file),
  ]);

  let parsed = parseId3v2(buffer);
  if (!parsed.title && !parsed.artist && !parsed.coverUrl) {
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    parsed = {};
    parseMp4Atoms(view, bytes, 0, buffer.byteLength, parsed);
  }

  // Fallback title/artist from filename like "Artist - Song.mp3"
  if (!parsed.title) {
    const baseName = file.name.replace(/\.[^.]+$/, '');
    const parts = baseName.split(/\s*-\s*/);
    if (parts.length >= 2) {
      parsed.artist = parsed.artist || parts[0].trim();
      parsed.title = parts.slice(1).join(' - ').trim();
    } else {
      parsed.title = baseName.trim();
    }
  }

  if (durationSec) {
    parsed.durationSec = durationSec;
  }

  return parsed;
}
