import { useCallback, useEffect, useState } from 'react';
import { CanvasStage } from './components/CanvasStage';
import { Inspector } from './components/Inspector';
import { TopBar } from './components/TopBar';
import { SONG_PRESETS } from './data/presets';
import { exportPosterBlob } from './engine/posterRenderer';
import { parseLocalAudioFile } from './services/audioTags';
import { extractPaletteFromImage, loadCoverImage } from './services/colorExtract';
import { fetchLyrics, searchAppleMusic } from './services/musicApi';
import type {
  ExportFormat,
  PosterState,
  PosterStyle,
  SearchTrackResult,
  SongMetadata,
  SongPreset,
} from './types';

const INITIAL_PRESET = SONG_PRESETS[0];

const INITIAL_STATE: PosterState = {
  song: INITIAL_PRESET.song,
  lyrics: INITIAL_PRESET.lyrics,
  focusedLines: INITIAL_PRESET.focusedLines,
  style: {
    template: INITIAL_PRESET.recommendedTemplate,
    aspectRatio: '3:4',
    backgroundMode: 'mesh',
    palette: INITIAL_PRESET.palette,
    accentColor: INITIAL_PRESET.palette[0],
    surfaceTint: INITIAL_PRESET.palette[2],
    blurStrength: 62,
    grainAmount: 18,
    showLyrics: true,
    lyricSize: 32,
    lyricAlign: 'left',
    showPlayerBar: true,
    showBrandMark: true,
    showPaletteBar: true,
    darkTextOnLight: false,
  },
};

export function App() {
  const [state, setState] = useState<PosterState>(INITIAL_STATE);
  const [coverImg, setCoverImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchTrackResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [isFetchingLyrics, setIsFetchingLyrics] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Load cover image and auto-extract dominant 5-color palette whenever coverUrl changes
  useEffect(() => {
    let cancelled = false;
    if (!state.song.coverUrl) {
      setCoverImg(null);
      return;
    }

    loadCoverImage(state.song.coverUrl)
      .then((img) => {
        if (cancelled) return;
        setCoverImg(img);
        const palette = extractPaletteFromImage(img);
        setState((prev) => ({
          ...prev,
          style: {
            ...prev.style,
            palette,
            accentColor: palette[0],
            surfaceTint: palette[2] || palette[0],
          },
        }));
      })
      .catch(() => {
        if (!cancelled) {
          setCoverImg(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [state.song.coverUrl]);

  const handleSearchSubmit = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setIsSearching(true);
    setSearchError('');
    try {
      const results = await searchAppleMusic(q);
      setSearchResults(results);
      if (results.length === 0) {
        setSearchError('未找到匹配的歌曲，请尝试换个关键词或粘贴完整的 Apple Music 链接。');
      } else if (q.includes('music.apple.com') && results.length === 1) {
        handleSelectTrack(results[0]);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : '搜索失败，请稍后重试');
    } finally {
      setIsSearching(false);
    }
  };

  const loadLyricsForTrack = async (title: string, artist: string, album?: string) => {
    setIsFetchingLyrics(true);
    try {
      const lines = await fetchLyrics(title, artist, album);
      if (lines.length > 0) {
        setState((prev) => ({
          ...prev,
          lyrics: lines,
          focusedLines: [0, 1, 2].filter((idx) => idx < lines.length),
        }));
        showToast(`已自动匹配 ${lines.length} 行歌词`);
      } else {
        showToast('未自动找到歌词，可在「歌词」页手动粘贴');
      }
    } finally {
      setIsFetchingLyrics(false);
    }
  };

  const handleSelectTrack = (track: SearchTrackResult) => {
    setState((prev) => ({
      ...prev,
      song: {
        ...prev.song,
        title: track.title,
        artist: track.artist,
        album: track.album,
        year: track.year,
        genre: track.genre,
        durationSec: track.durationSec,
        coverUrl: track.coverUrl,
        appleMusicUrl: track.appleMusicUrl,
      },
    }));
    setSearchResults([]);
    showToast(`已载入《${track.title}》`);
    void loadLyricsForTrack(track.title, track.artist, track.album);
  };

  const handleSelectPreset = (preset: SongPreset) => {
    setState((prev) => ({
      ...prev,
      song: preset.song,
      lyrics: preset.lyrics,
      focusedLines: preset.focusedLines,
      style: {
        ...prev.style,
        template: preset.recommendedTemplate,
        palette: preset.palette,
        accentColor: preset.palette[0],
        surfaceTint: preset.palette[2] || preset.palette[0],
      },
    }));
    showToast(`已切换预设：${preset.song.title}`);
  };

  const handleAudioFileSelected = async (file: File) => {
    try {
      const tags = await parseLocalAudioFile(file);
      const nextTitle = tags.title || state.song.title;
      const nextArtist = tags.artist || state.song.artist;
      const nextAlbum = tags.album || state.song.album;

      setState((prev) => ({
        ...prev,
        song: {
          ...prev.song,
          title: nextTitle,
          artist: nextArtist,
          album: nextAlbum,
          year: tags.year || prev.song.year,
          genre: tags.genre || prev.song.genre,
          durationSec: tags.durationSec || prev.song.durationSec,
          coverUrl: tags.coverUrl || prev.song.coverUrl,
        },
        lyrics: tags.lyrics && tags.lyrics.length > 0 ? tags.lyrics : prev.lyrics,
        focusedLines:
          tags.lyrics && tags.lyrics.length > 0
            ? [0, 1, 2].filter((idx) => idx < tags.lyrics!.length)
            : prev.focusedLines,
      }));
      showToast(`已从本地音频读取《${nextTitle}》`);
      if (!tags.lyrics || tags.lyrics.length === 0) {
        void loadLyricsForTrack(nextTitle, nextArtist, nextAlbum);
      }
    } catch {
      showToast('音频标签解析失败，可手动填写曲目信息');
    }
  };

  const handleCoverFileSelected = (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    setState((prev) => ({
      ...prev,
      song: { ...prev.song, coverUrl: objectUrl },
    }));
    showToast('已更新自定义专辑封面');
  };

  const handleUpdateSong = (patch: Partial<SongMetadata>) => {
    setState((prev) => ({
      ...prev,
      song: { ...prev.song, ...patch },
    }));
  };

  const handleUpdateStyle = (patch: Partial<PosterStyle>) => {
    setState((prev) => ({
      ...prev,
      style: { ...prev.style, ...patch },
    }));
  };

  const handleToggleFocusLine = (index: number) => {
    setState((prev) => {
      const exists = prev.focusedLines.includes(index);
      const next = exists
        ? prev.focusedLines.filter((i) => i !== index)
        : [...prev.focusedLines, index].sort((a, b) => a - b);
      return { ...prev, focusedLines: next };
    });
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const blob = await exportPosterBlob(state, coverImg, exportFormat, 1.5);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeTitle = (state.song.title || 'poster').replace(/[\\/:*?"<>|]/g, '_');
      link.href = url;
      link.download = `${safeTitle}-${state.style.template}.${exportFormat === 'jpeg' ? 'jpg' : 'png'}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('高清海报已导出');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导出失败');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopy = async () => {
    setIsExporting(true);
    try {
      const blob = await exportPosterBlob(state, coverImg, 'png', 1.25);
      if (navigator.clipboard && 'ClipboardItem' in window) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        showToast('海报图片已复制到剪贴板');
        window.setTimeout(() => setCopied(false), 2000);
      } else {
        showToast('当前浏览器不支持剪贴板图片复制，请使用一键导出');
      }
    } catch {
      showToast('复制失败，请使用一键导出下载图片');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="studio-shell">
      <TopBar
        aspectRatio={state.style.aspectRatio}
        onAspectRatioChange={(aspectRatio) => handleUpdateStyle({ aspectRatio })}
        zoom={zoom}
        onZoomChange={setZoom}
        exportFormat={exportFormat}
        onExportFormatChange={setExportFormat}
        onExport={handleExport}
        onCopy={handleCopy}
        isExporting={isExporting}
        copied={copied}
      />

      <div className="workspace-body">
        <Inspector
          state={state}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          searchResults={searchResults}
          isSearching={isSearching}
          searchError={searchError}
          onSearchSubmit={handleSearchSubmit}
          onSelectTrack={handleSelectTrack}
          onSelectPreset={handleSelectPreset}
          onAudioFileSelected={handleAudioFileSelected}
          onCoverFileSelected={handleCoverFileSelected}
          onUpdateSong={handleUpdateSong}
          onUpdateStyle={handleUpdateStyle}
          onLyricsChange={(lyrics) =>
            setState((prev) => ({
              ...prev,
              lyrics,
              focusedLines: prev.focusedLines.filter((i) => i < lyrics.length),
            }))
          }
          onToggleFocusLine={handleToggleFocusLine}
          onClearFocusLines={() => setState((prev) => ({ ...prev, focusedLines: [] }))}
          onAutoFetchLyrics={() =>
            void loadLyricsForTrack(state.song.title, state.song.artist, state.song.album)
          }
          isFetchingLyrics={isFetchingLyrics}
        />

        <CanvasStage state={state} coverImg={coverImg} zoom={zoom} />
      </div>

      {toast && (
        <div className="status-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
