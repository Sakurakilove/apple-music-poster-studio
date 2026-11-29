import { useRef, useState, type DragEvent } from 'react';
import {
  AlignCenter,
  AlignLeft,
  Disc3,
  FileAudio,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Palette,
  Search,
  Sparkles,
  Type,
} from 'lucide-react';
import { SONG_PRESETS, TEMPLATES } from '../data/presets';
import type {
  BackgroundMode,
  PosterState,
  PosterStyle,
  SearchTrackResult,
  SongMetadata,
  SongPreset,
} from '../types';

type InspectorTab = 'song' | 'templates' | 'lyrics' | 'style';

interface InspectorProps {
  state: PosterState;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  searchResults: SearchTrackResult[];
  isSearching: boolean;
  searchError: string;
  onSearchSubmit: () => void;
  onSelectTrack: (track: SearchTrackResult) => void;
  onSelectPreset: (preset: SongPreset) => void;
  onAudioFileSelected: (file: File) => void;
  onCoverFileSelected: (file: File) => void;
  onUpdateSong: (patch: Partial<SongMetadata>) => void;
  onUpdateStyle: (patch: Partial<PosterStyle>) => void;
  onLyricsChange: (lines: string[]) => void;
  onToggleFocusLine: (index: number) => void;
  onClearFocusLines: () => void;
  onAutoFetchLyrics: () => void;
  isFetchingLyrics: boolean;
}

const BG_MODES: { id: BackgroundMode; label: string }[] = [
  { id: 'mesh', label: '流体模糊' },
  { id: 'gradient', label: '渐变' },
  { id: 'solid', label: '纯色' },
  { id: 'paper', label: '纸张' },
];

export function Inspector({
  state,
  searchQuery,
  onSearchQueryChange,
  searchResults,
  isSearching,
  searchError,
  onSearchSubmit,
  onSelectTrack,
  onSelectPreset,
  onAudioFileSelected,
  onCoverFileSelected,
  onUpdateSong,
  onUpdateStyle,
  onLyricsChange,
  onToggleFocusLine,
  onClearFocusLines,
  onAutoFetchLyrics,
  isFetchingLyrics,
}: InspectorProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>('song');
  const [isDraggingAudio, setIsDraggingAudio] = useState(false);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const handleAudioDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDraggingAudio(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if (file.type.startsWith('image/')) {
        onCoverFileSelected(file);
      } else {
        onAudioFileSelected(file);
      }
    }
  };

  return (
    <aside className="inspector" aria-label="海报属性检查器">
      <div className="inspector-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'song'}
          className={`inspector-tab ${activeTab === 'song' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('song')}
        >
          <Disc3 size={15} />
          <span>歌曲</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'templates'}
          className={`inspector-tab ${activeTab === 'templates' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('templates')}
        >
          <LayoutGrid size={15} />
          <span>模板</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'lyrics'}
          className={`inspector-tab ${activeTab === 'lyrics' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('lyrics')}
        >
          <Type size={15} />
          <span>歌词</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'style'}
          className={`inspector-tab ${activeTab === 'style' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('style')}
        >
          <Palette size={15} />
          <span>样式</span>
        </button>
      </div>

      <div className="inspector-scroll">
        {activeTab === 'song' && (
          <>
            <section className="inspector-section">
              <div className="section-header">
                <h2 className="section-title">自动读取歌曲信息</h2>
              </div>
              <form
                className="search-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  onSearchSubmit();
                }}
              >
                <input
                  type="text"
                  className="input-box"
                  value={searchQuery}
                  onChange={(e) => onSearchQueryChange(e.target.value)}
                  placeholder="搜索歌名/歌手，或粘贴 Apple Music 链接"
                />
                <button
                  type="submit"
                  className="btn-secondary"
                  aria-label="搜索歌曲"
                  disabled={isSearching}
                >
                  {isSearching ? <Loader2 size={15} /> : <Search size={15} />}
                </button>
              </form>
              {searchError && <p className="error-text">{searchError}</p>}

              {searchResults.length > 0 && (
                <div className="search-results">
                  {searchResults.map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      className="track-item"
                      onClick={() => onSelectTrack(track)}
                    >
                      <img
                        src={track.previewCoverUrl || track.coverUrl}
                        alt={track.title}
                        className="track-thumb"
                      />
                      <div className="track-info">
                        <div className="track-name">{track.title}</div>
                        <div className="track-sub">
                          {track.artist} · {track.album}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="inspector-section">
              <div className="section-header">
                <h2 className="section-title">本地导入</h2>
              </div>
              <div className="upload-grid">
                <button
                  type="button"
                  className={`dropzone-btn ${isDraggingAudio ? 'is-dragging' : ''}`}
                  onClick={() => audioInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingAudio(true);
                  }}
                  onDragLeave={() => setIsDraggingAudio(false)}
                  onDrop={handleAudioDrop}
                >
                  <FileAudio size={18} />
                  <span>读取音频标签</span>
                </button>
                <button
                  type="button"
                  className="dropzone-btn"
                  onClick={() => coverInputRef.current?.click()}
                >
                  <ImagePlus size={18} />
                  <span>替换专辑封面</span>
                </button>
              </div>
              <input
                ref={audioInputRef}
                type="file"
                accept=".mp3,.m4a,.mp4,.flac,.wav,audio/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onAudioFileSelected(file);
                  e.target.value = '';
                }}
              />
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onCoverFileSelected(file);
                  e.target.value = '';
                }}
              />
            </section>

            <section className="inspector-section">
              <div className="section-header">
                <h2 className="section-title">曲目信息</h2>
              </div>
              <label className="field-label">
                <span>歌名</span>
                <input
                  type="text"
                  className="input-box"
                  value={state.song.title}
                  onChange={(e) => onUpdateSong({ title: e.target.value })}
                />
              </label>
              <div className="field-grid">
                <label className="field-label">
                  <span>歌手</span>
                  <input
                    type="text"
                    className="input-box"
                    value={state.song.artist}
                    onChange={(e) => onUpdateSong({ artist: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  <span>专辑</span>
                  <input
                    type="text"
                    className="input-box"
                    value={state.song.album}
                    onChange={(e) => onUpdateSong({ album: e.target.value })}
                  />
                </label>
              </div>
              <div className="field-grid">
                <label className="field-label">
                  <span>年份</span>
                  <input
                    type="text"
                    className="input-box"
                    value={state.song.year}
                    onChange={(e) => onUpdateSong({ year: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  <span>风格</span>
                  <input
                    type="text"
                    className="input-box"
                    value={state.song.genre}
                    onChange={(e) => onUpdateSong({ genre: e.target.value })}
                  />
                </label>
              </div>
              <div className="range-row">
                <div className="range-header">
                  <span>播放进度位置</span>
                  <span>{Math.round(state.song.progressRatio * 100)}%</span>
                </div>
                <input
                  type="range"
                  className="range-input"
                  min={5}
                  max={95}
                  value={Math.round(state.song.progressRatio * 100)}
                  onChange={(e) =>
                    onUpdateSong({ progressRatio: Number(e.target.value) / 100 })
                  }
                />
              </div>
            </section>

            <section className="inspector-section">
              <div className="section-header">
                <h2 className="section-title">精选预设</h2>
              </div>
              <div className="preset-list">
                {SONG_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="preset-btn"
                    onClick={() => onSelectPreset(preset)}
                  >
                    <img
                      src={preset.song.coverUrl}
                      alt={preset.song.title}
                      className="preset-dot"
                    />
                    <div className="track-info">
                      <div className="track-name">{preset.song.title}</div>
                      <div className="track-sub">{preset.song.artist}</div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {activeTab === 'templates' && (
          <section className="inspector-section">
            <div className="section-header">
              <h2 className="section-title">选择海报模板</h2>
            </div>
            <div className="template-grid">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className={`template-card ${
                    state.style.template === tpl.id ? 'is-active' : ''
                  }`}
                  onClick={() => onUpdateStyle({ template: tpl.id })}
                >
                  <div
                    className="template-swatch"
                    style={{ background: tpl.accentPreview }}
                  />
                  <div className="template-name">{tpl.name}</div>
                  <div className="template-desc">{tpl.subtitle}</div>
                </button>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'lyrics' && (
          <>
            <section className="inspector-section">
              <div className="section-header">
                <h2 className="section-title">歌词显示与自动拉取</h2>
                <button
                  type="button"
                  className="section-action"
                  onClick={onAutoFetchLyrics}
                  disabled={isFetchingLyrics}
                >
                  <Sparkles size={14} />
                  <span>{isFetchingLyrics ? '获取中...' : '自动获取歌词'}</span>
                </button>
              </div>

              <div className="toggle-row">
                <span>在海报中显示歌词</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={state.style.showLyrics}
                  className={`switch-btn ${state.style.showLyrics ? 'is-on' : ''}`}
                  onClick={() => onUpdateStyle({ showLyrics: !state.style.showLyrics })}
                >
                  <span className="switch-thumb" />
                </button>
              </div>

              <div className="range-row">
                <div className="range-header">
                  <span>歌词字号</span>
                  <span>{state.style.lyricSize}px</span>
                </div>
                <input
                  type="range"
                  className="range-input"
                  min={22}
                  max={52}
                  value={state.style.lyricSize}
                  onChange={(e) => onUpdateStyle({ lyricSize: Number(e.target.value) })}
                />
              </div>

              <div className="section-header">
                <span className="helper-text">歌词对齐方式</span>
                <div className="segmented">
                  <button
                    type="button"
                    className={`segmented-btn ${
                      state.style.lyricAlign === 'left' ? 'is-active' : ''
                    }`}
                    onClick={() => onUpdateStyle({ lyricAlign: 'left' })}
                    aria-label="左对齐"
                  >
                    <AlignLeft size={14} />
                  </button>
                  <button
                    type="button"
                    className={`segmented-btn ${
                      state.style.lyricAlign === 'center' ? 'is-active' : ''
                    }`}
                    onClick={() => onUpdateStyle({ lyricAlign: 'center' })}
                    aria-label="居中对齐"
                  >
                    <AlignCenter size={14} />
                  </button>
                </div>
              </div>
            </section>

            <section className="inspector-section">
              <div className="section-header">
                <h2 className="section-title">点击高亮焦点歌词</h2>
                {state.focusedLines.length > 0 && (
                  <button
                    type="button"
                    className="section-action"
                    onClick={onClearFocusLines}
                  >
                    重置高亮
                  </button>
                )}
              </div>
              <div className="lyric-picker">
                {state.lyrics.length === 0 ? (
                  <p className="helper-text">暂无歌词，点击上方自动获取或在下方输入。</p>
                ) : (
                  state.lyrics.map((line, index) => {
                    const isFocused = state.focusedLines.includes(index);
                    return (
                      <button
                        key={`${index}-${line.slice(0, 12)}`}
                        type="button"
                        className={`lyric-line-btn ${isFocused ? 'is-focused' : ''}`}
                        onClick={() => onToggleFocusLine(index)}
                      >
                        {line}
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            <section className="inspector-section">
              <div className="section-header">
                <h2 className="section-title">编辑歌词文本（每行一句）</h2>
              </div>
              <textarea
                className="textarea-box"
                value={state.lyrics.join('\n')}
                onChange={(e) => {
                  const lines = e.target.value
                    .split(/\r?\n/)
                    .map((l) => l.trim())
                    .filter(Boolean);
                  onLyricsChange(lines);
                }}
                placeholder="在此输入或粘贴歌词，每行一句..."
              />
            </section>
          </>
        )}

        {activeTab === 'style' && (
          <>
            <section className="inspector-section">
              <div className="section-header">
                <h2 className="section-title">封面自动提取色卡</h2>
              </div>
              <div className="palette-row">
                {state.style.palette.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    className={`palette-swatch ${
                      state.style.accentColor === hex ? 'is-active' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                    title={`设为强调色 ${hex}`}
                    onClick={() =>
                      onUpdateStyle({ accentColor: hex, surfaceTint: hex })
                    }
                  />
                ))}
              </div>
              <p className="helper-text">点击任意色块切换海报主强调色与纯色底板。</p>
            </section>

            <section className="inspector-section">
              <div className="section-header">
                <h2 className="section-title">背景质感</h2>
              </div>
              <div className="segmented" style={{ width: '100%' }}>
                {BG_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    style={{ flex: 1 }}
                    className={`segmented-btn ${
                      state.style.backgroundMode === mode.id ? 'is-active' : ''
                    }`}
                    onClick={() =>
                      onUpdateStyle({
                        backgroundMode: mode.id,
                        darkTextOnLight: mode.id === 'paper',
                      })
                    }
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <div className="range-row">
                <div className="range-header">
                  <span>流体模糊强度</span>
                  <span>{state.style.blurStrength}%</span>
                </div>
                <input
                  type="range"
                  className="range-input"
                  min={10}
                  max={100}
                  value={state.style.blurStrength}
                  onChange={(e) =>
                    onUpdateStyle({ blurStrength: Number(e.target.value) })
                  }
                />
              </div>

              <div className="range-row">
                <div className="range-header">
                  <span>胶片颗粒质感</span>
                  <span>{state.style.grainAmount}%</span>
                </div>
                <input
                  type="range"
                  className="range-input"
                  min={0}
                  max={60}
                  value={state.style.grainAmount}
                  onChange={(e) =>
                    onUpdateStyle({ grainAmount: Number(e.target.value) })
                  }
                />
              </div>
            </section>

            <section className="inspector-section">
              <div className="section-header">
                <h2 className="section-title">元素显示</h2>
              </div>
              <div>
                <div className="toggle-row">
                  <span>显示播放进度条</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={state.style.showPlayerBar}
                    className={`switch-btn ${state.style.showPlayerBar ? 'is-on' : ''}`}
                    onClick={() =>
                      onUpdateStyle({ showPlayerBar: !state.style.showPlayerBar })
                    }
                  >
                    <span className="switch-thumb" />
                  </button>
                </div>
                <div className="toggle-row">
                  <span>显示封面五色色卡</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={state.style.showPaletteBar}
                    className={`switch-btn ${state.style.showPaletteBar ? 'is-on' : ''}`}
                    onClick={() =>
                      onUpdateStyle({ showPaletteBar: !state.style.showPaletteBar })
                    }
                  >
                    <span className="switch-thumb" />
                  </button>
                </div>
                <div className="toggle-row">
                  <span>显示 Apple Music 标识</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={state.style.showBrandMark}
                    className={`switch-btn ${state.style.showBrandMark ? 'is-on' : ''}`}
                    onClick={() =>
                      onUpdateStyle({ showBrandMark: !state.style.showBrandMark })
                    }
                  >
                    <span className="switch-thumb" />
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
