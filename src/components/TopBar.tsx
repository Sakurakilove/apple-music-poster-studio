import { Check, Copy, Download, Minus, Music2, Plus } from 'lucide-react';
import { ASPECT_RATIOS } from '../data/presets';
import type { AspectRatioId, ExportFormat } from '../types';

interface TopBarProps {
  aspectRatio: AspectRatioId;
  onAspectRatioChange: (ratio: AspectRatioId) => void;
  zoom: number | 'fit';
  onZoomChange: (next: number | 'fit') => void;
  exportFormat: ExportFormat;
  onExportFormatChange: (fmt: ExportFormat) => void;
  onExport: () => void;
  onCopy: () => void;
  isExporting: boolean;
  copied: boolean;
}

export function TopBar({
  aspectRatio,
  onAspectRatioChange,
  zoom,
  onZoomChange,
  exportFormat,
  onExportFormatChange,
  onExport,
  onCopy,
  isExporting,
  copied,
}: TopBarProps) {
  const numericZoom = zoom === 'fit' ? 100 : zoom;

  return (
    <header className="topbar">
      <div className="brand-mark">
        <div className="brand-icon" aria-hidden="true">
          <Music2 size={16} strokeWidth={2.2} />
        </div>
        <span className="brand-name">Sonora Studio</span>
      </div>

      <div className="topbar-center">
        <div className="segmented" role="radiogroup" aria-label="画幅比例">
          {ASPECT_RATIOS.map((ratio) => (
            <button
              key={ratio.id}
              type="button"
              role="radio"
              aria-checked={aspectRatio === ratio.id}
              className={`segmented-btn ${aspectRatio === ratio.id ? 'is-active' : ''}`}
              onClick={() => onAspectRatioChange(ratio.id)}
              title={`${ratio.usage} (${ratio.width}×${ratio.height})`}
            >
              {ratio.label}
            </button>
          ))}
        </div>

        <div className="zoom-control" aria-label="画布缩放">
          <button
            type="button"
            className="icon-btn"
            aria-label="缩小画布"
            onClick={() => onZoomChange(Math.max(40, numericZoom - 15))}
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            className="zoom-readout"
            onClick={() => onZoomChange('fit')}
            title="重置为自适应画布"
          >
            {zoom === 'fit' ? '适应' : `${zoom}%`}
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="放大画布"
            onClick={() => onZoomChange(Math.min(180, numericZoom + 15))}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      <div className="topbar-actions">
        <button type="button" className="btn-secondary" onClick={onCopy} disabled={isExporting}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
          <span>{copied ? '已复制' : '复制图片'}</span>
        </button>

        <select
          className="format-select"
          aria-label="导出格式"
          value={exportFormat}
          onChange={(e) => onExportFormatChange(e.target.value as ExportFormat)}
        >
          <option value="png">PNG 高清</option>
          <option value="jpeg">JPG 轻享</option>
        </select>

        <button type="button" className="btn-primary" onClick={onExport} disabled={isExporting}>
          <Download size={15} />
          <span>{isExporting ? '导出中...' : '一键导出'}</span>
        </button>
      </div>
    </header>
  );
}
