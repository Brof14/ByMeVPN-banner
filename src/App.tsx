import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChromaPlayer } from './components/ChromaPlayer';
import {
  ProBannerStage,
  type BannerAudioMode,
  type BannerBackdrop,
  type BannerCtaId,
  type BannerPosition,
  type BannerTheme,
  type ProScenarioId,
  type ProStageConfig,
} from './components/ProBannerStage';

type ViewMode = 'builder' | 'packs' | 'compare' | 'chroma';
type CompareId = 'price' | 'wl';

interface PresetAsset {
  id: string;
  title: string;
  meta: string;
  src: string;
  filename: string;
  sizeLabel: string;
  backdropClass: string;
}

const READY_PRESETS: PresetAsset[] = [
  {
    id: 'pro-trial-dark',
    title: 'Pro · Триал-хук (Dark Glass)',
    meta: '5.80 с · Снизу · Озвучка RU · #FF00FF',
    src: '/assets/bymevpn-pro-trial-dark.mp4',
    filename: 'bymevpn-pro-trial-dark.mp4',
    sizeLabel: '0.5 МБ',
    backdropClass: 'bg-[#FF00FF]',
  },
  {
    id: 'pro-wl-dark',
    title: 'Pro · Белые списки (Dark Glass)',
    meta: '5.00 с · По центру · Озвучка RU · #FF00FF',
    src: '/assets/bymevpn-pro-wl-dark.mp4',
    filename: 'bymevpn-pro-wl-dark.mp4',
    sizeLabel: '0.4 МБ',
    backdropClass: 'bg-[#FF00FF]',
  },
  {
    id: 'pro-trial-light',
    title: 'Pro · Триал-хук (Light + SFX)',
    meta: '5.80 с · По центру · UI SFX без речи · #FF00FF',
    src: '/assets/bymevpn-pro-trial-light.mp4',
    filename: 'bymevpn-pro-trial-light.mp4',
    sizeLabel: '0.4 МБ',
    backdropClass: 'bg-[#FF00FF]',
  },
  {
    id: 'remake-wl',
    title: '3D-ремейк · Белые списки',
    meta: '5.00 с · Озвучка ByMeVPN · #00FF00',
    src: '/assets/bymevpn-wl.mp4',
    filename: 'bymevpn-wl.mp4',
    sizeLabel: '1.0 МБ',
    backdropClass: 'bg-[#00FF00]',
  },
  {
    id: 'remake-price',
    title: '3D-ремейк · Тариф и триал',
    meta: '9.75 с · Озвучка ByMeVPN · #00FF00',
    src: '/assets/bymevpn-price.mp4',
    filename: 'bymevpn-price.mp4',
    sizeLabel: '1.8 МБ',
    backdropClass: 'bg-[#00FF00]',
  },
];

const COMPARE_TRACKS: Record<
  CompareId,
  { label: string; orig: string; next: string; duration: number }
> = {
  wl: {
    label: 'Баннер «Белые списки» (5.00 с)',
    orig: '/assets/aistudio/largovpn-wl_fee31f72.mp4',
    next: '/assets/bymevpn-wl.mp4',
    duration: 5.0,
  },
  price: {
    label: 'Баннер «Тариф 119 ₽ и 7 дней» (9.75 с)',
    orig: '/assets/aistudio/largovpn-price_10710bdf.mp4',
    next: '/assets/bymevpn-price.mp4',
    duration: 9.75,
  },
};

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('builder');
  const [config, setConfig] = useState<ProStageConfig>({
    scenario: 'trial-pro',
    theme: 'dark',
    position: 'bottom',
    backdrop: 'magenta',
    audio: 'voice',
    cta: 'telegram',
    priceText: '119 ₽',
    trialText: '7 дней за 10 ₽',
  });

  // Pack / Chroma / Compare state
  const [selectedPackId, setSelectedPackId] = useState<string>('pro-trial-dark');
  const [chromaSource, setChromaSource] = useState<string>('/assets/bymevpn-pro-trial-dark.mp4');
  const [chromaTime, setChromaTime] = useState(0);
  const [chromaPlaying, setChromaPlaying] = useState(true);
  const [chromaMuted, setChromaMuted] = useState(true);

  const [compareId, setCompareId] = useState<CompareId>('wl');
  const [comparePlaying, setComparePlaying] = useState(true);
  const [compareMuted, setCompareMuted] = useState(true);
  const [compareTime, setCompareTime] = useState(0);

  const origVideoRef = useRef<HTMLVideoElement | null>(null);
  const newVideoRef = useRef<HTMLVideoElement | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [readyBlob, setReadyBlob] = useState<{ url: string; filename: string } | null>(null);

  const activePack = READY_PRESETS.find((p) => p.id === selectedPackId) ?? READY_PRESETS[0];
  const compareTrack = COMPARE_TRACKS[compareId];

  useEffect(() => {
    return () => {
      if (readyBlob) {
        URL.revokeObjectURL(readyBlob.url);
      }
    };
  }, [readyBlob]);

  useEffect(() => {
    if (viewMode !== 'compare') return;
    const videos = [origVideoRef.current, newVideoRef.current].filter(
      (v): v is HTMLVideoElement => v !== null,
    );
    videos.forEach((v, idx) => {
      v.muted = idx === 0 ? compareMuted : true;
      if (comparePlaying) {
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
  }, [viewMode, compareId, comparePlaying, compareMuted]);

  const verifyAndSaveBlob = (buffer: ArrayBuffer, filename: string) => {
    const bytes = new Uint8Array(buffer);
    const isMp4 = filename.endsWith('.mp4');
    const isWebm = filename.endsWith('.webm');

    if (isMp4) {
      const hasFtyp =
        bytes.length > 50_000 &&
        bytes[4] === 0x66 &&
        bytes[5] === 0x74 &&
        bytes[6] === 0x79 &&
        bytes[7] === 0x70;
      if (!hasFtyp) {
        throw new Error('Получен некорректный MP4-поток');
      }
    } else if (isWebm) {
      const hasEbml =
        bytes.length > 30_000 &&
        bytes[0] === 0x1a &&
        bytes[1] === 0x45 &&
        bytes[2] === 0xdf &&
        bytes[3] === 0xa3;
      if (!hasEbml) {
        throw new Error('Получен некорректный WebM-поток');
      }
    }

    const mimeType = isMp4 ? 'video/mp4' : isWebm ? 'video/webm' : 'image/png';
    const blob = new Blob([buffer], { type: mimeType });
    const blobUrl = URL.createObjectURL(blob);
    setReadyBlob({ url: blobUrl, filename });

    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleStaticDownload = async (url: string, filename: string) => {
    setDownloadError(null);
    setDownloadingId(filename);
    try {
      const resp = await fetch(url, { credentials: 'same-origin' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const buffer = await resp.arrayBuffer();
      verifyAndSaveBlob(buffer, filename);
    } catch (err) {
      setDownloadError(
        err instanceof Error
          ? `Ошибка скачивания (${err.message}).`
          : 'Не удалось скачать файл.',
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCustomRenderDownload = async () => {
    setDownloadError(null);
    setIsExporting(true);
    try {
      const resp = await fetch('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(config),
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const ext = config.backdrop === 'alpha' ? 'webm' : 'mp4';
      const filename = `bymevpn-${config.scenario}-${config.theme}-${config.position}.${ext}`;
      const buffer = await resp.arrayBuffer();
      verifyAndSaveBlob(buffer, filename);
    } catch (err) {
      setDownloadError(
        err instanceof Error
          ? `Не удалось собрать видео (${err.message}).`
          : 'Не удалось собрать видео.',
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleCompareSeek = (val: number) => {
    const clamped = Math.max(0, Math.min(compareTrack.duration, val));
    setCompareTime(clamped);
    if (origVideoRef.current) origVideoRef.current.currentTime = clamped;
    if (newVideoRef.current) newVideoRef.current.currentTime = clamped;
  };

  const activeDuration =
    config.scenario === 'trial-pro' ? 5.8 : config.scenario === 'wl-pro' ? 5.0 : 9.75;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-8 px-6 py-3.5">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setViewMode('builder');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            ByMeVPN Studio
          </a>

          <nav
            aria-label="Режимы работы"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {(
              [
                ['builder', 'Конструктор Про'],
                ['packs', 'Готовые видео'],
                ['compare', 'До / После'],
                ['chroma', 'Проверка кеинга'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                className={`whitespace-nowrap shrink-0 border-b-2 py-1 transition-colors ${
                  viewMode === id
                    ? 'border-emerald-600 text-slate-950'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              disabled={isExporting}
              onClick={handleCustomRenderDownload}
              className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                {isExporting
                  ? 'Сборка 1080×1920...'
                  : config.backdrop === 'alpha'
                    ? 'Собрать WebM'
                    : 'Собрать MP4'}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile view switcher */}
        <div className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-slate-200 px-4 py-2">
          {(
            [
              ['builder', 'Конструктор'],
              ['packs', 'Готовые'],
              ['compare', 'До / После'],
              ['chroma', 'Кеинг'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewMode(id)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-6 py-8">
        {/* Heading */}
        <div className="mb-8 flex flex-col gap-2 border-b border-slate-200 pb-6">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl [text-wrap:balance]">
            Генератор высококонверсионных баннеров ByMeVPN
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>1080 × 1920 px</span>
            <span aria-hidden="true">·</span>
            <span>60 fps</span>
            <span aria-hidden="true">·</span>
            <span>Dark Glass и Light темы</span>
            <span aria-hidden="true">·</span>
            <span>Безопасный хромакей #FF00FF / Альфа-канал</span>
            <span aria-hidden="true">·</span>
            <span>Озвучка RU и UI SFX</span>
          </div>
        </div>

        {viewMode === 'builder' && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            {/* Left Live Preview Stage */}
            <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Живой предпросмотр в кадре 9:16
                  </h2>
                  <p className="text-xs text-slate-500">
                    Проверьте читаемость плашки поверх тёмных и светлых видео с учётом интерфейса Reels/Shorts
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {activeDuration.toFixed(2)} с
                </span>
              </div>

              <ProBannerStage config={config} />
            </section>

            {/* Right Constructor Controls */}
            <aside className="lg:col-span-5 flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                <SlidersHorizontal className="h-4 w-4 text-emerald-600" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Параметры баннера под ваше видео
                </h2>
              </div>

              {/* 1. Scenario */}
              <div>
                <div className="mb-2 text-xs font-semibold text-slate-700">
                  1. Сценарий и хук (первые 0.5 сек)
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      [
                        'trial-pro',
                        'Триал-хук «7 дней за 10 ₽» + 119 ₽',
                        '5.8 с · Максимальный CTR за счёт низкого порога входа',
                      ],
                      [
                        'wl-pro',
                        'Боль «Обходит белые списки» + 10 ₽',
                        '5.0 с · YouTube, Instagram, игры + дожим триалом',
                      ],
                    ] as Array<[ProScenarioId, string, string]>
                  ).map(([id, title, desc]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, scenario: id }))}
                      className={`flex flex-col rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                        config.scenario === id
                          ? 'border-emerald-600 bg-emerald-50/50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-xs font-semibold text-slate-900">{title}</span>
                      <span className="mt-0.5 text-[11px] text-slate-500">{desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Theme + Position */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 text-xs font-semibold text-slate-700">
                    2. Тема карточки
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
                    {(
                      [
                        ['dark', 'Dark Glass'],
                        ['light', 'Светлая'],
                      ] as Array<[BannerTheme, string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setConfig((c) => ({ ...c, theme: id }))}
                        className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                          config.theme === id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold text-slate-700">
                    3. Позиция в кадре
                  </div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                    {(
                      [
                        ['top', 'Верх'],
                        ['center', 'Центр'],
                        ['bottom', 'Низ'],
                      ] as Array<[BannerPosition, string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setConfig((c) => ({ ...c, position: id }))}
                        className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                          config.position === id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 4. Audio Mode */}
              <div>
                <div className="mb-2 text-xs font-semibold text-slate-700">
                  4. Звук для монтажа поверх видео
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['voice', 'Озвучка RU', 'Для немых фонов'],
                      ['sfx', 'Только SFX', 'Под разговорное видео'],
                      ['none', 'Без звука', 'Под свою музыку'],
                    ] as Array<[BannerAudioMode, string, string]>
                  ).map(([id, label, sub]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, audio: id }))}
                      className={`flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors ${
                        config.audio === id
                          ? 'border-emerald-600 bg-emerald-50/50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-xs font-semibold text-slate-900">{label}</span>
                      <span className="text-[10px] text-slate-500 leading-tight mt-0.5">
                        {sub}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 5. Backdrop / Transparency */}
              <div>
                <div className="mb-2 text-xs font-semibold text-slate-700">
                  5. Фон для вырезания (защита зелёного щита)
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {(
                    [
                      [
                        'magenta',
                        'MP4 · Маджента (#FF00FF)',
                        'Рекомендовано: не задевает сине-зелёный логотип ByMeVPN',
                      ],
                      [
                        'alpha',
                        'WebM · Прозрачный фон (Alpha)',
                        'Без хромакея вообще: сразу прозрачный фон с тенью',
                      ],
                      [
                        'green',
                        'MP4 · Зелёный (#00FF00)',
                        'Классический зелёный фон для старых пресетов',
                      ],
                    ] as Array<[BannerBackdrop, string, string]>
                  ).map(([id, title, sub]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, backdrop: id }))}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors ${
                        config.backdrop === id
                          ? 'border-emerald-600 bg-emerald-50/50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900">{title}</div>
                        <div className="text-[11px] text-slate-500">{sub}</div>
                      </div>
                      {config.backdrop === id && (
                        <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* 6. CTA + Quick copy tweaks */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="trial-input"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Пробный оффер
                  </label>
                  <input
                    id="trial-input"
                    type="text"
                    maxLength={22}
                    value={config.trialText}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, trialText: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="price-input"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Тариф
                  </label>
                  <input
                    id="price-input"
                    type="text"
                    maxLength={14}
                    value={config.priceText}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, priceText: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold text-slate-700">
                  Нижний призыв (CTA)
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['telegram', 'Ищи в Telegram'],
                      ['profile', 'Ссылка в профиле'],
                      ['trial', 'Старт за 10 ₽'],
                    ] as Array<[BannerCtaId, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, cta: id }))}
                      className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                        config.cta === id
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Export CTA */}
              <div className="border-t border-slate-200 pt-4">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleCustomRenderDownload}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>
                    {isExporting
                      ? 'Рендерим 1080×1920 60fps...'
                      : config.backdrop === 'alpha'
                        ? 'Собрать и скачать WebM с прозрачным фоном'
                        : 'Собрать и скачать готовый MP4'}
                  </span>
                </button>

                {readyBlob && (
                  <a
                    href={readyBlob.url}
                    download={readyBlob.filename}
                    className="mt-2.5 block text-center text-xs font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800"
                  >
                    Файл готов ({readyBlob.filename}) — нажмите, если не скачался автоматически
                  </a>
                )}

                {downloadError && (
                  <p className="mt-2 text-xs text-red-600">{downloadError}</p>
                )}
              </div>
            </aside>
          </div>
        )}

        {viewMode === 'packs' && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    {activePack.title}
                  </h2>
                  <p className="text-xs text-slate-500">{activePack.meta}</p>
                </div>
                <button
                  type="button"
                  disabled={downloadingId !== null}
                  onClick={() => handleStaticDownload(activePack.src, activePack.filename)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {downloadingId === activePack.filename
                      ? 'Скачивание...'
                      : `Скачать (${activePack.sizeLabel})`}
                  </span>
                </button>
              </div>

              <div className="flex justify-center">
                <div
                  className={`relative aspect-[9/16] w-full max-w-[330px] overflow-hidden rounded-2xl border border-slate-200 ${activePack.backdropClass}`}
                >
                  <video
                    key={activePack.id}
                    src={activePack.src}
                    controls
                    autoPlay
                    loop
                    playsInline
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>
            </section>

            <aside className="lg:col-span-5 flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Готовые пресеты (1-клик)
              </h3>
              <div className="flex flex-col gap-2">
                {READY_PRESETS.map((preset) => (
                  <div
                    key={preset.id}
                    className={`flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors ${
                      selectedPackId === preset.id
                        ? 'border-emerald-600 bg-emerald-50/50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedPackId(preset.id)}
                      className="flex-1 text-left"
                    >
                      <div className="text-xs font-semibold text-slate-900">{preset.title}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {preset.meta}
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={downloadingId !== null}
                      onClick={() => handleStaticDownload(preset.src, preset.filename)}
                      className="shrink-0 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {preset.sizeLabel}
                    </button>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-200 pt-4">
                <button
                  type="button"
                  disabled={downloadingId !== null}
                  onClick={() =>
                    handleStaticDownload(
                      '/assets/bymevpn-logo-transparent.png',
                      'bymevpn-logo-transparent.png',
                    )
                  }
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <span>Скачать логотип ByMeVPN (PNG без фона)</span>
                  <span className="font-mono text-slate-500">555×584</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {viewMode === 'compare' && (
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Сравнение исходных роликов LargoVPN и ремейков ByMeVPN
                </h2>
                <p className="text-xs text-slate-500">
                  Синхронное воспроизведение для проверки замены цены, логотипа и новой озвучки
                </p>
              </div>

              <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
                {(['wl', 'price'] as const).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setCompareId(id);
                      setCompareTime(0);
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      compareId === id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {id === 'wl' ? 'Белые списки (5.0 с)' : 'Тариф и триал (9.75 с)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="mx-auto grid max-w-[760px] grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">Исходник (LargoVPN)</span>
                  <span className="font-mono text-slate-400">129 ₽</span>
                </div>
                <div className="aspect-[9/16] overflow-hidden rounded-xl border border-slate-200 bg-[#00FF00]">
                  <video
                    key={`orig-${compareId}`}
                    ref={origVideoRef}
                    src={compareTrack.orig}
                    autoPlay
                    loop
                    muted={compareMuted}
                    playsInline
                    onTimeUpdate={(e) => setCompareTime(e.currentTarget.currentTime)}
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-emerald-700">Новый (ByMeVPN)</span>
                  <span className="font-mono text-emerald-700">119 ₽</span>
                </div>
                <div className="aspect-[9/16] overflow-hidden rounded-xl border border-emerald-300 bg-[#00FF00]">
                  <video
                    key={`new-${compareId}`}
                    ref={newVideoRef}
                    src={compareTrack.next}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>
            </div>

            <div className="mx-auto mt-5 flex max-w-[760px] items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <button
                type="button"
                onClick={() => setComparePlaying((p) => !p)}
                aria-label={comparePlaying ? 'Пауза' : 'Воспроизвести'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white"
              >
                {comparePlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>

              <input
                type="range"
                min={0}
                max={compareTrack.duration}
                step={0.01}
                value={Math.min(compareTime, compareTrack.duration)}
                onChange={(e) => handleCompareSeek(Number(e.target.value))}
                className="h-1.5 flex-1 accent-emerald-600"
              />

              <span className="font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                {Math.min(compareTime, compareTrack.duration).toFixed(2)} /{' '}
                {compareTrack.duration.toFixed(2)} с
              </span>

              <button
                type="button"
                onClick={() => setCompareMuted((m) => !m)}
                aria-label={compareMuted ? 'Включить звук' : 'Выключить звук'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600"
              >
                {compareMuted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>
        )}

        {viewMode === 'chroma' && (
          <div className="mx-auto max-w-[820px] rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Проверка кеинга (#FF00FF и #00FF00)
                </h2>
                <p className="text-xs text-slate-500">
                  Сравните, насколько чище вырезается Pro-баннер на мадженте — правая грань щита остаётся целой
                </p>
              </div>

              <select
                value={chromaSource}
                onChange={(e) => {
                  setChromaSource(e.target.value);
                  setChromaTime(0);
                }}
                aria-label="Выбор видео для проверки кеинга"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800"
              >
                {READY_PRESETS.map((p) => (
                  <option key={p.id} value={p.src}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <ChromaPlayer
              key={chromaSource}
              src={chromaSource}
              currentTime={chromaTime}
              isPlaying={chromaPlaying}
              isMuted={chromaMuted}
              onTogglePlay={() => setChromaPlaying((p) => !p)}
              onToggleMute={() => setChromaMuted((m) => !m)}
              onSeek={(t) => setChromaTime(t)}
              onTimeUpdate={setChromaTime}
              duration={chromaSource.includes('price.mp4') ? 9.75 : chromaSource.includes('wl') ? 5.0 : 5.8}
            />
          </div>
        )}
      </main>
    </div>
  );
}
