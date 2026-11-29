import { useEffect, useRef, useState } from 'react';
import { getCanvasDimensions, renderPosterToCanvas } from '../engine/posterRenderer';
import type { PosterState } from '../types';

interface CanvasStageProps {
  state: PosterState;
  coverImg: HTMLImageElement | null;
  zoom: number | 'fit';
}

export function CanvasStage({ state, coverImg, zoom }: CanvasStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stageBox, setStageBox] = useState({ width: 800, height: 700 });

  const dims = getCanvasDimensions(state.style.aspectRatio);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      setStageBox({
        width: Math.max(260, el.clientWidth - 72),
        height: Math.max(260, el.clientHeight - 72),
      });
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderPosterToCanvas(canvas, state, coverImg, 1);
  }, [state, coverImg]);

  // Also re-render once web fonts finish loading
  useEffect(() => {
    let active = true;
    document.fonts?.ready.then(() => {
      if (active && canvasRef.current) {
        renderPosterToCanvas(canvasRef.current, state, coverImg, 1);
      }
    });
    return () => {
      active = false;
    };
  }, [state, coverImg]);

  const fitScale = Math.min(stageBox.width / dims.width, stageBox.height / dims.height, 1);
  const effectiveScale = zoom === 'fit' ? fitScale : (zoom / 100) * fitScale;
  const displayW = Math.round(dims.width * effectiveScale);
  const displayH = Math.round(dims.height * effectiveScale);

  return (
    <main className="canvas-stage" ref={stageRef}>
      <div
        className="poster-frame"
        style={{
          width: `${displayW}px`,
          height: `${displayH}px`,
        }}
      >
        <canvas ref={canvasRef} className="poster-canvas" />
      </div>
      <div className="stage-meta">
        {dims.width} × {dims.height} px · {state.style.aspectRatio}
      </div>
    </main>
  );
}
