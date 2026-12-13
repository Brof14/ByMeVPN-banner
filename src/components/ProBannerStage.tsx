import { useEffect, useRef, useState } from 'react';
import {
  Eye,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';

export type ProScenarioId = 'trial-pro' | 'wl-pro' | 'classic-975';
export type BannerTheme = 'dark' | 'light';
export type BannerPosition = 'top' | 'center' | 'bottom';
export type BannerBackdrop = 'magenta' | 'green' | 'alpha';
export type BannerAudioMode = 'voice' | 'sfx' | 'none';
export type BannerCtaId = 'profile' | 'telegram' | 'trial';

export interface ProStageConfig {
  scenario: ProScenarioId;
  theme: BannerTheme;
  position: BannerPosition;
  backdrop: BannerBackdrop;
  audio: BannerAudioMode;
  cta: BannerCtaId;
  priceText: string;
  trialText: string;
}

type PreviewSurface = 'reel-dark' | 'reel-light' | 'export-bg';

const CTA_MAP: Record<BannerCtaId, { text: string; dir: 'up' | 'right' }> = {
  profile: { text: 'Ссылка в профиле', dir: 'up' },
  telegram: { text: 'Ищи в Telegram', dir: 'right' },
  trial: { text: 'Старт за 10 ₽ в боте', dir: 'right' },
};

const POS_Y: Record<BannerPosition, number> = {
  top: 200,
  center: 740,
  bottom: 1210,
};

const AUDIO_PATHS: Record<ProScenarioId, { voice: string; sfx: string; duration: number }> = {
  'trial-pro': {
    voice: '/assets/audio/pro-trial-ru.m4a',
    sfx: '/assets/audio/sfx-58.m4a',
    duration: 5.8,
  },
  'wl-pro': {
    voice: '/assets/audio/pro-wl-ru.m4a',
    sfx: '/assets/audio/sfx-50.m4a',
    duration: 5.0,
  },
  'classic-975': {
    voice: '/assets/audio/classic-price-ru.m4a',
    sfx: '/assets/audio/sfx-975.m4a',
    duration: 9.75,
  },
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function ProBannerStage({ config }: { config: ProStageConfig }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [surface, setSurface] = useState<PreviewSurface>('reel-dark');
  const [showSafeZones, setShowSafeZones] = useState(true);

  const timeRef = useRef(0);
  const lastTsRef = useRef<number | null>(null);
  const duration = AUDIO_PATHS[config.scenario].duration;

  // Load transparent ByMeVPN shield once
  useEffect(() => {
    const img = new Image();
    img.src = '/assets/bymevpn-logo-transparent.png';
    img.onload = () => {
      logoImgRef.current = img;
    };
  }, []);

  // Reset playhead cleanly when scenario changes
  useEffect(() => {
    timeRef.current = 0;
    setCurrentTime(0);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      if (isPlaying && !isMuted && config.audio !== 'none') {
        audioRef.current.play().catch(() => {});
      }
    }
  }, [config.scenario, config.audio]);

  const audioSrc =
    config.audio === 'voice'
      ? AUDIO_PATHS[config.scenario].voice
      : config.audio === 'sfx'
        ? AUDIO_PATHS[config.scenario].sfx
        : '';

  // Sync <audio> element with playback state
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = isMuted;
    if (!audioSrc || !isPlaying || isMuted) {
      el.pause();
    } else {
      if (Math.abs(el.currentTime - timeRef.current) > 0.2) {
        el.currentTime = timeRef.current;
      }
      el.play().catch(() => {});
    }
  }, [isPlaying, isMuted, audioSrc]);

  // 60fps Canvas render loop matching server SVG layout at 1:3 scale (360x640)
  useEffect(() => {
    let raf = 0;

    const tick = (now: number) => {
      if (lastTsRef.current !== null && isPlaying) {
        const dt = Math.min(0.05, (now - lastTsRef.current) / 1000);
        let next = timeRef.current + dt;
        if (next >= duration) {
          next = 0;
          if (audioRef.current && !isMuted && audioSrc) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
          }
        }
        timeRef.current = next;
        setCurrentTime(next);
      }
      lastTsRef.current = now;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const S = 1 / 3; // 1080x1920 -> 360x640
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        // 1. Stage Background
        if (surface === 'export-bg') {
          if (config.backdrop === 'magenta') {
            ctx.fillStyle = '#FF00FF';
            ctx.fillRect(0, 0, w, h);
          } else if (config.backdrop === 'green') {
            ctx.fillStyle = '#00FF00';
            ctx.fillRect(0, 0, w, h);
          } else {
            // Checkerboard for transparent WebM Alpha
            const size = 16;
            for (let y = 0; y < h; y += size) {
              for (let x = 0; x < w; x += size) {
                ctx.fillStyle =
                  ((x / size + y / size) | 0) % 2 === 0 ? '#1e293b' : '#0f172a';
                ctx.fillRect(x, y, size, size);
              }
            }
          }
        } else if (surface === 'reel-dark') {
          const g = ctx.createLinearGradient(0, 0, w, h);
          g.addColorStop(0, '#0f172a');
          g.addColorStop(0.55, '#1e1b4b');
          g.addColorStop(1, '#090d16');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);

          // Subtle ambient stage shapes simulating video motion
          const wave = Math.sin(timeRef.current * 1.4) * 18;
          const rg = ctx.createRadialGradient(180 + wave, 250, 10, 180 + wave, 250, 170);
          rg.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg;
          ctx.fillRect(0, 0, w, h);
        } else {
          const g = ctx.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, '#e2e8f0');
          g.addColorStop(0.6, '#cbd5e1');
          g.addColorStop(1, '#94a3b8');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        }

        // 2. Reels/Shorts safe-zone guides (when viewing on Reel mockups)
        if (surface !== 'export-bg' && showSafeZones) {
          ctx.save();
          // Right action column (like/comment/share)
          ctx.fillStyle =
            surface === 'reel-dark' ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.16)';
          [370, 420, 470, 520].forEach((iy) => {
            ctx.beginPath();
            ctx.arc(w - 26, iy, 12, 0, Math.PI * 2);
            ctx.fill();
          });
          // Bottom caption bars
          drawRoundRect(ctx, 16, h - 74, 150, 10, 5);
          ctx.fill();
          drawRoundRect(ctx, 16, h - 56, 220, 8, 4);
          ctx.fill();
          drawRoundRect(ctx, 16, h - 38, 120, 8, 4);
          ctx.fill();
          ctx.restore();
        }

        // 3. Banner Card Animation Envelope
        const t = timeRef.current;
        const cardAlpha =
          t < 0.18
            ? Math.min(1, Math.max(0, (t - 0.04) / 0.14))
            : t > duration - 0.24
              ? Math.max(0, (duration - t) / 0.22)
              : 1;

        if (cardAlpha > 0.01) {
          ctx.save();
          ctx.globalAlpha = cardAlpha;

          const cardX = 40 * S;
          const cardY = POS_Y[config.position] * S;
          const cardW = 1000 * S;
          const cardH = 376 * S;
          const isDark = config.theme === 'dark';

          // Soft elevation shadow
          ctx.shadowColor = 'rgba(2, 6, 23, 0.38)';
          ctx.shadowBlur = 18;
          ctx.shadowOffsetY = 6;

          const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
          cardGrad.addColorStop(0, isDark ? '#0B1222' : '#FFFFFF');
          cardGrad.addColorStop(1, isDark ? '#131E35' : '#EEF2F6');
          ctx.fillStyle = cardGrad;
          drawRoundRect(ctx, cardX, cardY, cardW, cardH, 42 * S);
          ctx.fill();

          ctx.shadowColor = 'transparent';
          ctx.lineWidth = 1;
          ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.42)' : 'rgba(15, 23, 42, 0.12)';
          ctx.stroke();

          // Shield Logo
          if (logoImgRef.current) {
            ctx.save();
            ctx.shadowColor = isDark ? 'rgba(6, 182, 212, 0.48)' : 'rgba(15, 23, 42, 0.22)';
            ctx.shadowBlur = 14;
            ctx.shadowOffsetY = 4;
            ctx.drawImage(
              logoImgRef.current,
              cardX + 42 * S,
              cardY + 42 * S,
              276 * S,
              291 * S,
            );
            ctx.restore();
          }

          // Determine current beat
          const t1 =
            config.scenario === 'trial-pro'
              ? 1.85
              : config.scenario === 'wl-pro'
                ? 1.55
                : 3.2;
          const t2 =
            config.scenario === 'trial-pro'
              ? 3.25
              : config.scenario === 'wl-pro'
                ? 2.85
                : 5.8;

          let beat: 1 | 2 | 3 = 1;
          let beatAlpha = 1;
          if (t < t1 - 0.04) {
            beat = 1;
            beatAlpha = t > t1 - 0.14 ? Math.max(0, (t1 - 0.04 - t) / 0.1) : 1;
          } else if (t < t2 - 0.04) {
            beat = 2;
            if (t < t1 + 0.08) beatAlpha = Math.min(1, (t - (t1 - 0.04)) / 0.12);
            else if (t > t2 - 0.14) beatAlpha = Math.max(0, (t2 - 0.04 - t) / 0.1);
          } else {
            beat = 3;
            if (t < t2 + 0.1) beatAlpha = Math.min(1, (t - (t2 - 0.04)) / 0.14);
          }

          ctx.globalAlpha = cardAlpha * beatAlpha;
          const tx = (16 + 368) * S;
          const tyBase = (POS_Y[config.position] - 24 + 24) * S;
          const price = config.priceText.trim() || '119 ₽';
          const trial = config.trialText.trim() || '7 дней за 10 ₽';

          const textMain = isDark ? '#F8FAFC' : '#0F172A';
          const textMuted = isDark ? '#94A3B8' : '#475569';
          const accent = isDark ? '#22D3EE' : '#0284C7';
          const accent2 = isDark ? '#34D399' : '#0EA5E9';

          if (beat < 3) {
            let kicker = '';
            let p1 = '';
            let p2 = '';
            let sub = '';

            if (config.scenario === 'wl-pro') {
              if (beat === 1) {
                kicker = 'СТАБИЛЬНЫЙ ДОСТУП';
                p1 = 'Обходит';
                p2 = 'белые списки';
                sub = 'YouTube · Instagram · Игры';
              } else {
                kicker = 'ПЕРВЫЕ 7 ДНЕЙ';
                p1 = trial;
                p2 = `далее ${price}/мес`;
                sub = 'Безлимит на высокой скорости';
              }
            } else {
              if (beat === 1) {
                kicker = 'ВЫГОДНЫЙ СТАРТ';
                p1 = trial;
                p2 = 'без ограничений';
                sub = 'Подключение за 30 секунд';
              } else {
                kicker = 'БЕЗЛИМИТНЫЙ ТРАФИК';
                p1 = `${price} / мес`;
                p2 = 'YouTube · TG · Игры';
                sub = 'Стабильно на любом устройстве';
              }
            }

            // Kicker
            const kw = Math.max(210, kicker.length * 16 + 44) * S;
            ctx.fillStyle = isDark ? 'rgba(34,211,238,0.14)' : 'rgba(2,132,199,0.10)';
            drawRoundRect(ctx, tx, tyBase + 58 * S, kw, 42 * S, 21 * S);
            ctx.fill();

            ctx.fillStyle = isDark ? '#67E8F9' : '#0369A1';
            ctx.font = `700 ${22 * S}px "Noto Sans", "Plus Jakarta Sans", sans-serif`;
            ctx.fillText(kicker, tx + 20 * S, tyBase + 87 * S);

            // Primary + Accent
            const pSize = (p1.length > 15 ? 54 : 62) * S;
            const aSize = (p2.length > 16 ? 54 : 64) * S;
            ctx.fillStyle = textMain;
            ctx.font = `700 ${pSize}px "Noto Sans", "Plus Jakarta Sans", sans-serif`;
            ctx.fillText(p1, tx, tyBase + 174 * S);

            ctx.fillStyle = accent;
            ctx.font = `700 ${aSize}px "Noto Sans", "Plus Jakarta Sans", sans-serif`;
            ctx.fillText(p2, tx, tyBase + 246 * S);

            ctx.fillStyle = textMuted;
            ctx.font = `700 ${31 * S}px "Noto Sans", "Plus Jakarta Sans", sans-serif`;
            ctx.fillText(sub, tx, tyBase + 304 * S);
          } else {
            // Beat 3: Final Brand + CTA Pill + Pulse
            ctx.font = `700 ${66 * S}px "Noto Sans", "Plus Jakarta Sans", sans-serif`;
            ctx.fillStyle = textMain;
            ctx.fillText('ByMe', tx, tyBase + 98 * S);
            const bmW = ctx.measureText('ByMe').width;
            ctx.fillStyle = accent;
            ctx.fillText('VPN', tx + bmW, tyBase + 98 * S);

            ctx.fillStyle = textMuted;
            ctx.font = `700 ${35 * S}px "Noto Sans", "Plus Jakarta Sans", sans-serif`;
            const subline =
              config.scenario === 'wl-pro'
                ? `Безлимит · ${price}/мес`
                : `${price}/мес · ${trial}`;
            ctx.fillText(subline, tx, tyBase + 158 * S);

            // Pill
            const pillY = tyBase + 188 * S;
            const pillW = 440 * S;
            const pillH = 78 * S;
            ctx.fillStyle = isDark ? '#FFFFFF' : '#0F172A';
            drawRoundRect(ctx, tx, pillY, pillW, pillH, 39 * S);
            ctx.fill();

            // Pulse ring
            const pulseRel = t - (t2 + 0.45);
            if (pulseRel > 0 && pulseRel < 0.85) {
              const pa =
                pulseRel < 0.16
                  ? pulseRel / 0.16
                  : Math.max(0, 1 - (pulseRel - 0.16) / 0.65);
              ctx.save();
              ctx.globalAlpha = cardAlpha * pa * 0.9;
              ctx.strokeStyle = isDark ? '#22D3EE' : '#0EA5E9';
              ctx.lineWidth = 2;
              drawRoundRect(ctx, tx - 2, pillY - 2, pillW + 4, pillH + 4, 41 * S);
              ctx.stroke();
              ctx.restore();
            }

            // TG badge circle
            ctx.fillStyle = isDark ? '#0284C7' : '#22D3EE';
            ctx.beginPath();
            ctx.arc(tx + 42 * S, pillY + 39 * S, 24 * S, 0, Math.PI * 2);
            ctx.fill();

            // Telegram paper plane
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.moveTo(tx + 51 * S, pillY + 28 * S);
            ctx.lineTo(tx + 31 * S, pillY + 37 * S);
            ctx.lineTo(tx + 38 * S, pillY + 41 * S);
            ctx.lineTo(tx + 47 * S, pillY + 48 * S);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = isDark ? '#0B1222' : '#FFFFFF';
            ctx.font = `700 ${38 * S}px "Noto Sans", "Plus Jakarta Sans", sans-serif`;
            ctx.fillText('@ByMeVPNbot', tx + 82 * S, pillY + 51 * S);

            // CTA text + arrow
            const ctaMeta = CTA_MAP[config.cta];
            ctx.strokeStyle = accent2;
            ctx.lineWidth = 1.6;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const ax = tx + 10 * S;
            const ay = tyBase + 308 * S;
            ctx.beginPath();
            if (ctaMeta.dir === 'up') {
              ctx.moveTo(ax, ay + 8 * S);
              ctx.lineTo(ax, ay - 12 * S);
              ctx.moveTo(ax - 8 * S, ay - 4 * S);
              ctx.lineTo(ax, ay - 12 * S);
              ctx.lineTo(ax + 8 * S, ay - 4 * S);
            } else {
              ctx.moveTo(ax - 8 * S, ay - 2 * S);
              ctx.lineTo(ax + 12 * S, ay - 2 * S);
              ctx.moveTo(ax + 4 * S, ay - 10 * S);
              ctx.lineTo(ax + 12 * S, ay - 2 * S);
              ctx.lineTo(ax + 4 * S, ay + 6 * S);
            }
            ctx.stroke();

            ctx.fillStyle = accent2;
            ctx.font = `700 ${33 * S}px "Noto Sans", "Plus Jakarta Sans", sans-serif`;
            ctx.fillText(ctaMeta.text, tx + 34 * S, tyBase + 318 * S);
          }

          ctx.restore();
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      lastTsRef.current = null;
    };
  }, [config, duration, isPlaying, isMuted, audioSrc, surface, showSafeZones]);

  const handleSeek = (val: number) => {
    const clamped = Math.max(0, Math.min(duration, val));
    timeRef.current = clamped;
    setCurrentTime(clamped);
    if (audioRef.current) {
      audioRef.current.currentTime = clamped;
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {audioSrc && (
        <audio
          ref={audioRef}
          src={audioSrc}
          preload="auto"
          muted={isMuted}
          loop={false}
        />
      )}

      {/* Stage Preview Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              ['reel-dark', 'Тёмный Reels'],
              ['reel-light', 'Светлый Reels'],
              ['export-bg', 'Фон выгрузки'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSurface(id)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                surface === id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {surface !== 'export-bg' && (
            <button
              type="button"
              onClick={() => setShowSafeZones((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                showSafeZones
                  ? 'border-slate-300 bg-slate-100 text-slate-800'
                  : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Сетка Reels</span>
            </button>
          )}

          {config.audio !== 'none' && (
            <button
              type="button"
              onClick={() => setIsMuted((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                isMuted
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {isMuted ? (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>
                    {config.audio === 'voice' ? 'Включить озвучку' : 'Включить SFX'}
                  </span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5" />
                  <span>Выключить звук</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* 9:16 Live Preview Frame */}
      <div className="flex justify-center">
        <div className="relative aspect-[9/16] w-full max-w-[330px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-sm">
          <canvas
            ref={canvasRef}
            width={360}
            height={640}
            onClick={() => setIsPlaying((p) => !p)}
            className="h-full w-full cursor-pointer object-contain"
          />
        </div>
      </div>

      {/* Transport Bar */}
      <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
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
          value={Math.min(currentTime, duration)}
          onChange={(e) => handleSeek(Number(e.target.value))}
          aria-label="Таймлайн предпросмотра"
          className="h-1.5 flex-1 accent-emerald-600"
        />

        <span className="font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
          {Math.min(currentTime, duration).toFixed(2)} / {duration.toFixed(2)} с
        </span>

        <button
          type="button"
          onClick={() => handleSeek(0)}
          aria-label="В начало"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:text-slate-900"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          disabled={config.audio === 'none'}
          onClick={() => setIsMuted((p) => !p)}
          aria-label={isMuted ? 'Включить звук' : 'Выключить звук'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:text-slate-900 disabled:opacity-40"
        >
          {isMuted || config.audio === 'none' ? (
            <VolumeX className="h-3.5 w-3.5" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
    </div>
  );
}
