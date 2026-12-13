import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';

export type ChromaBackdrop = 'checker' | 'dark' | 'light' | 'custom';

interface ChromaPlayerProps {
  src: string;
  currentTime: number;
  isPlaying: boolean;
  isMuted: boolean;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onSeek: (time: number) => void;
  onTimeUpdate: (time: number) => void;
  duration: number;
}

export function ChromaPlayer({
  src,
  currentTime,
  isPlaying,
  isMuted,
  onTogglePlay,
  onToggleMute,
  onSeek,
  onTimeUpdate,
  duration,
}: ChromaPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [backdrop, setBackdrop] = useState<ChromaBackdrop>('checker');
  const [tolerance, setTolerance] = useState<number>(68);
  const [customBgUrl, setCustomBgUrl] = useState<string | null>(null);
  const customBgImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = isMuted;
  }, [isMuted]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (Math.abs(v.currentTime - currentTime) > 0.12) {
      v.currentTime = currentTime;
    }
  }, [currentTime]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (isPlaying) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [isPlaying]);

  useEffect(() => {
    if (!customBgUrl) {
      customBgImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = customBgUrl;
    img.onload = () => {
      customBgImgRef.current = img;
    };
    return () => {
      URL.revokeObjectURL(customBgUrl);
    };
  }, [customBgUrl]);

  useEffect(() => {
    let rafId = 0;
    const renderFrame = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState >= 2) {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.drawImage(video, 0, 0, w, h);
          const frame = ctx.getImageData(0, 0, w, h);
          const data = frame.data;
          const tol = tolerance;

          // Detect whether top-left corner is magenta (#FF00FF) or green (#00FF00)
          const isMagenta = data[0] > 180 && data[2] > 180 && data[1] < 90;

          if (isMagenta) {
            for (let i = 0; i < data.length; i += 4) {
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              const rbMin = r < b ? r : b;
              const magDom = rbMin - g;
              if (r > 155 && b > 155 && magDom > tol) {
                data[i + 3] = 0;
              } else if (r > 135 && b > 135 && magDom > tol - 26) {
                const alphaRatio = 1 - (magDom - (tol - 26)) / 26;
                data[i + 3] = Math.max(0, Math.min(255, Math.round(alphaRatio * 255)));
              }
            }
          } else {
            // Key out pure #00FF00 green screen while preserving card typography
            for (let i = 0; i < data.length; i += 4) {
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              const rbMax = r > b ? r : b;
              const greenDominance = g - rbMax;
              if (g > 165 && greenDominance > tol) {
                data[i + 3] = 0;
              } else if (g > 150 && greenDominance > tol - 24) {
                const alphaRatio = 1 - (greenDominance - (tol - 24)) / 24;
                data[i + 3] = Math.max(0, Math.min(255, Math.round(alphaRatio * 255)));
                if (data[i + 1] > rbMax) {
                  data[i + 1] = Math.round(rbMax + (g - rbMax) * alphaRatio);
                }
              }
            }
          }
          ctx.putImageData(frame, 0, 0);
        }
      }
      rafId = requestAnimationFrame(renderFrame);
    };
    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [tolerance]);

  const handleUploadBg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setCustomBgUrl(url);
    setBackdrop('custom');
  };

  const backdropStyle =
    backdrop === 'dark'
      ? 'bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900'
      : backdrop === 'light'
        ? 'bg-slate-200'
        : backdrop === 'checker'
          ? 'chroma-checker'
          : 'bg-slate-900';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              ['checker', 'Шахматка'],
              ['dark', 'Тёмный фон'],
              ['light', 'Светлый фон'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setBackdrop(id)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                backdrop === id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
          <label className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900">
            <ImageIcon className="h-3.5 w-3.5" />
            <span>Свой фон</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleUploadBg}
              className="sr-only"
            />
          </label>
        </div>

        <div className="flex items-center gap-3">
          <label
            htmlFor="chroma-tolerance"
            className="text-xs font-medium text-slate-600 whitespace-nowrap"
          >
            Порог кеинга
          </label>
          <input
            id="chroma-tolerance"
            type="range"
            min={35}
            max={120}
            value={tolerance}
            onChange={(e) => setTolerance(Number(e.target.value))}
            className="h-1.5 w-28 accent-emerald-600"
          />
          <span className="font-mono text-xs text-slate-500 tabular-nums w-7 text-right">
            {tolerance}
          </span>
        </div>
      </div>

      <div className="flex justify-center">
        <div
          className={`relative aspect-[9/16] w-full max-w-[340px] overflow-hidden rounded-xl border border-slate-200 ${backdropStyle}`}
        >
          {backdrop === 'custom' && customBgUrl && (
            <img
              src={customBgUrl}
              alt="Пользовательский фон"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

          <video
            ref={videoRef}
            src={src}
            loop
            playsInline
            muted={isMuted}
            onTimeUpdate={(e) => onTimeUpdate(e.currentTarget.currentTime)}
            className="hidden"
          />

          <canvas
            ref={canvasRef}
            width={360}
            height={640}
            onClick={onTogglePlay}
            className="relative z-10 h-full w-full cursor-pointer object-contain"
          />
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white transition-colors hover:bg-slate-800"
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>

        <input
          type="range"
          min={0}
          max={duration}
          step={0.01}
          value={currentTime}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="Позиция воспроизведения"
          className="h-1.5 flex-1 accent-emerald-600"
        />

        <span className="font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
          {currentTime.toFixed(2)} / {duration.toFixed(2)} с
        </span>

        <button
          type="button"
          onClick={() => onSeek(0)}
          aria-label="В начало"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? 'Включить звук' : 'Выключить звук'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
        >
          {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
}
