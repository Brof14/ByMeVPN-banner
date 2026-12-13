import { Resvg } from '@resvg/resvg-js';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export type ProScenarioId = 'trial-pro' | 'wl-pro' | 'classic-975';
export type BannerTheme = 'dark' | 'light';
export type BannerPosition = 'top' | 'center' | 'bottom';
export type BannerBackdrop = 'magenta' | 'green' | 'alpha';
export type BannerAudioMode = 'voice' | 'sfx' | 'none';
export type BannerCtaId = 'profile' | 'telegram' | 'trial';

export interface RenderOptions {
  scenario: ProScenarioId;
  theme: BannerTheme;
  position: BannerPosition;
  backdrop: BannerBackdrop;
  audio: BannerAudioMode;
  cta: BannerCtaId;
  priceText?: string;
  trialText?: string;
}

const FONT_FILES = [
  '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
  '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
].filter((p) => fs.existsSync(p));

const LOGO_PATH = path.resolve(process.cwd(), 'public/assets/bymevpn-logo-transparent.png');
const LOGO_DATA_URI = fs.existsSync(LOGO_PATH)
  ? `data:image/png;base64,${fs.readFileSync(LOGO_PATH).toString('base64')}`
  : '';

const CTA_LABELS: Record<BannerCtaId, { text: string; dir: 'up' | 'right'; width: number }> = {
  profile: { text: 'Ссылка в профиле', dir: 'up', width: 320 },
  telegram: { text: 'Ищи в Telegram', dir: 'right', width: 282 },
  trial: { text: 'Старт за 10 ₽ в боте', dir: 'right', width: 342 },
};

const POS_Y: Record<BannerPosition, number> = {
  top: 200,
  center: 740,
  bottom: 1210,
};

const AUDIO_MAP: Record<ProScenarioId, { voice: string; sfx: string; duration: number }> = {
  'trial-pro': {
    voice: 'public/assets/audio/pro-trial-ru.m4a',
    sfx: 'public/assets/audio/sfx-58.m4a',
    duration: 5.8,
  },
  'wl-pro': {
    voice: 'public/assets/audio/pro-wl-ru.m4a',
    sfx: 'public/assets/audio/sfx-50.m4a',
    duration: 5.0,
  },
  'classic-975': {
    voice: 'public/assets/audio/classic-price-ru.m4a',
    sfx: 'public/assets/audio/sfx-975.m4a',
    duration: 9.75,
  },
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function renderSvgToPng(svg: string, outPath: string): void {
  const resvg = new Resvg(svg, {
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: false,
      defaultFontFamily: 'Noto Sans',
    },
    fitTo: { mode: 'original' },
  });
  const pngData = resvg.render().asPng();
  fs.writeFileSync(outPath, pngData);
}

interface CardBeatCopy {
  kicker?: string;
  headlinePrimary: string;
  headlineAccent?: string;
  subline: string;
  isFinal?: boolean;
  cta?: { text: string; dir: 'up' | 'right'; width: number };
}

function buildBaseCardSvg(theme: BannerTheme, includeShadow: boolean): string {
  const w = 1048;
  const h = 432;
  const cx = 24;
  const cy = 24;
  const cw = 1000;
  const ch = 376;

  const isDark = theme === 'dark';
  const bgStart = isDark ? '#0B1222' : '#FFFFFF';
  const bgEnd = isDark ? '#131E35' : '#EEF2F6';
  const borderStroke = isDark ? 'rgba(56, 189, 248, 0.38)' : 'rgba(15, 23, 42, 0.10)';

  const shadowFilter = includeShadow
    ? `<filter id="cardShadow" x="-10%" y="-10%" width="120%" height="130%">
         <feDropShadow dx="0" dy="14" stdDeviation="12" flood-color="#020617" flood-opacity="0.34" />
       </filter>`
    : '';

  const shieldFilter = `<filter id="shieldGlow" x="-25%" y="-25%" width="150%" height="150%">
    <feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="${isDark ? '#06B6D4' : '#0F172A'}" flood-opacity="${isDark ? '0.45' : '0.24'}" />
  </filter>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="cardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bgStart}" />
        <stop offset="100%" stop-color="${bgEnd}" />
      </linearGradient>
      <radialGradient id="topGlow" cx="20%" cy="20%" r="70%">
        <stop offset="0%" stop-color="${isDark ? 'rgba(34,211,238,0.18)' : 'rgba(2,132,199,0.08)'}" />
        <stop offset="100%" stop-color="rgba(0,0,0,0)" />
      </radialGradient>
      ${shadowFilter}
      ${shieldFilter}
    </defs>
    <g ${includeShadow ? 'filter="url(#cardShadow)"' : ''}>
      <rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="42" fill="url(#cardGrad)" stroke="${borderStroke}" stroke-width="2.5" />
      <rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="42" fill="url(#topGlow)" />
    </g>
    ${LOGO_DATA_URI ? `<image href="${LOGO_DATA_URI}" x="${cx + 42}" y="${cy + 42}" width="276" height="291" filter="url(#shieldGlow)" />` : ''}
  </svg>`;
}

function buildBeatTextSvg(theme: BannerTheme, copy: CardBeatCopy): string {
  const w = 1048;
  const h = 432;
  const cy = 24;
  const isDark = theme === 'dark';

  const textMain = isDark ? '#F8FAFC' : '#0F172A';
  const textMuted = isDark ? '#94A3B8' : '#475569';
  const accentColor = isDark ? '#22D3EE' : '#0284C7';
  const accentSecond = isDark ? '#34D399' : '#0EA5E9';
  const kickerBg = isDark ? 'rgba(34, 211, 238, 0.14)' : 'rgba(2, 132, 199, 0.10)';
  const kickerText = isDark ? '#67E8F9' : '#0369A1';
  const pillBg = isDark ? '#FFFFFF' : '#0F172A';
  const pillText = isDark ? '#0B1222' : '#FFFFFF';
  const tgBg = isDark ? '#0284C7' : '#22D3EE';

  const textX = 368;
  let rightContent = '';

  if (copy.isFinal) {
    const ctaText = copy.cta?.text || 'Ищи в Telegram';
    const arrowX = textX + 10;
    const arrowY = cy + 308;
    const arrowSvg =
      copy.cta?.dir === 'up'
        ? `<path d="M${arrowX} ${arrowY + 8} L${arrowX} ${arrowY - 12} M${arrowX - 8} ${arrowY - 4} L${arrowX} ${arrowY - 12} L${arrowX + 8} ${arrowY - 4}" stroke="${accentSecond}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" />`
        : `<path d="M${arrowX - 8} ${arrowY - 2} L${arrowX + 12} ${arrowY - 2} M${arrowX + 4} ${arrowY - 10} L${arrowX + 12} ${arrowY - 2} L${arrowX + 4} ${arrowY + 6}" stroke="${accentSecond}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" />`;

    rightContent = `
      <text x="${textX}" y="${cy + 98}" font-family="Noto Sans" font-weight="700" font-size="66" fill="${textMain}">ByMe<tspan fill="${accentColor}">VPN</tspan></text>
      <text x="${textX}" y="${cy + 158}" font-family="Noto Sans" font-weight="700" font-size="35" fill="${textMuted}">${escapeXml(copy.subline)}</text>
      <g transform="translate(${textX}, ${cy + 188})">
        <rect x="0" y="0" width="440" height="78" rx="39" fill="${pillBg}" />
        <circle cx="42" cy="39" r="24" fill="${tgBg}" />
        <path d="M51 28 L31 37 C29.8 37.5 29.9 39.2 31.1 39.5 L36.3 41.1 L48.2 33.6 C48.7 33.3 49.2 33.7 48.8 34.1 L39.2 42.8 L38.8 48.2 C39.4 48.2 39.7 47.9 40 47.6 L42.9 44.8 L47.9 48.5 C48.8 49 49.5 48.7 49.7 47.6 L53 30.2 C53.3 28.8 52.3 27.5 51 28 Z" fill="#FFFFFF" />
        <text x="82" y="51" font-family="Noto Sans" font-weight="700" font-size="38" fill="${pillText}">@ByMeVPNbot</text>
      </g>
      ${arrowSvg}
      <text x="${textX + 34}" y="${cy + 318}" font-family="Noto Sans" font-weight="700" font-size="33" fill="${accentSecond}">${escapeXml(ctaText)}</text>
    `;
  } else {
    const kickerW = copy.kicker ? Math.max(210, Math.round(copy.kicker.length * 16 + 44)) : 0;
    const kickerBlock = copy.kicker
      ? `<g transform="translate(${textX}, ${cy + 58})">
           <rect x="0" y="0" width="${kickerW}" height="42" rx="21" fill="${kickerBg}" />
           <text x="20" y="29" font-family="Noto Sans" font-weight="700" font-size="22" fill="${kickerText}">${escapeXml(copy.kicker)}</text>
         </g>`
      : '';

    const headlineY = copy.kicker ? cy + 174 : cy + 148;
    const primarySize = copy.headlinePrimary.length > 15 ? 54 : 62;
    const accentSize = copy.headlineAccent && copy.headlineAccent.length > 16 ? 54 : 64;
    const accentBlock = copy.headlineAccent
      ? `<text x="${textX}" y="${headlineY + 72}" font-family="Noto Sans" font-weight="700" font-size="${accentSize}" fill="${accentColor}">${escapeXml(copy.headlineAccent)}</text>`
      : '';
    const subY = copy.headlineAccent ? headlineY + 130 : headlineY + 70;

    rightContent = `
      ${kickerBlock}
      <text x="${textX}" y="${headlineY}" font-family="Noto Sans" font-weight="700" font-size="${primarySize}" fill="${textMain}">${escapeXml(copy.headlinePrimary)}</text>
      ${accentBlock}
      <text x="${textX}" y="${subY}" font-family="Noto Sans" font-weight="700" font-size="31" fill="${textMuted}">${escapeXml(copy.subline)}</text>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    ${rightContent}
  </svg>`;
}

function buildFinalHighlightSvg(theme: BannerTheme): string {
  const w = 1048;
  const h = 432;
  const cy = 24;
  const textX = 368;
  const ringColor = theme === 'dark' ? '#22D3EE' : '#0EA5E9';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect x="${textX - 4}" y="${cy + 184}" width="448" height="86" rx="43" fill="none" stroke="${ringColor}" stroke-width="5" opacity="0.90" />
  </svg>`;
}

export function getCacheKey(opts: RenderOptions): string {
  const hash = crypto
    .createHash('sha1')
    .update(JSON.stringify(opts))
    .digest('hex')
    .slice(0, 12);
  return `bymevpn-v2-${opts.scenario}-${opts.theme}-${opts.position}-${opts.backdrop}-${opts.audio}-${hash}`;
}

export async function renderCustomBanner(opts: RenderOptions): Promise<{
  filePath: string;
  mimeType: string;
  filename: string;
}> {
  const cacheDir = path.join(os.tmpdir(), 'bymevpn_renders');
  fs.mkdirSync(cacheDir, { recursive: true });

  const ext = opts.backdrop === 'alpha' ? 'webm' : 'mp4';
  const key = getCacheKey(opts);
  const outPath = path.join(cacheDir, `${key}.${ext}`);
  const filename = `bymevpn-${opts.scenario}-${opts.theme}-${opts.position}.${ext}`;
  const mimeType = ext === 'webm' ? 'video/webm' : 'video/mp4';

  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 50_000) {
    return { filePath: outPath, mimeType, filename };
  }

  const price = (opts.priceText || '119 ₽').trim();
  const trial = (opts.trialText || '7 дней за 10 ₽').trim();
  const cta = CTA_LABELS[opts.cta];
  const cardY = POS_Y[opts.position] - 24;
  const cardX = 16;
  const includeShadow = opts.backdrop === 'alpha';

  const audioCfg = AUDIO_MAP[opts.scenario];
  const dur = audioCfg.duration;

  const workDir = fs.mkdtempSync(path.join(cacheDir, 'job-'));
  try {
    const basePng = path.join(workDir, 'base.png');
    renderSvgToPng(buildBaseCardSvg(opts.theme, includeShadow), basePng);

    let t1 = 1.85;
    let t2 = 3.25;
    let b1: CardBeatCopy;
    let b2: CardBeatCopy;
    let b3: CardBeatCopy;

    if (opts.scenario === 'trial-pro' || opts.scenario === 'classic-975') {
      b1 = {
        kicker: 'ВЫГОДНЫЙ СТАРТ',
        headlinePrimary: trial,
        headlineAccent: 'без ограничений',
        subline: 'Подключение за 30 секунд',
      };
      b2 = {
        kicker: 'БЕЗЛИМИТНЫЙ ТРАФИК',
        headlinePrimary: `${price} / мес`,
        headlineAccent: 'YouTube · TG · Игры',
        subline: 'Стабильно на любом устройстве',
      };
      b3 = {
        headlinePrimary: 'ByMeVPN',
        subline: `${price}/мес · ${trial}`,
        isFinal: true,
        cta,
      };
      t1 = opts.scenario === 'trial-pro' ? 1.85 : 3.2;
      t2 = opts.scenario === 'trial-pro' ? 3.25 : 5.8;
    } else {
      b1 = {
        kicker: 'СТАБИЛЬНЫЙ ДОСТУП',
        headlinePrimary: 'Обходит',
        headlineAccent: 'белые списки',
        subline: 'YouTube · Instagram · Игры',
      };
      b2 = {
        kicker: 'ПЕРВЫЕ 7 ДНЕЙ',
        headlinePrimary: trial,
        headlineAccent: `далее ${price}/мес`,
        subline: 'Безлимит на максимальной скорости',
      };
      b3 = {
        headlinePrimary: 'ByMeVPN',
        subline: `Безлимит · ${price}/мес`,
        isFinal: true,
        cta,
      };
      t1 = 1.55;
      t2 = 2.85;
    }

    const txt1Png = path.join(workDir, 't1.png');
    const txt2Png = path.join(workDir, 't2.png');
    const txt3Png = path.join(workDir, 't3.png');
    const pulsePng = path.join(workDir, 'pulse.png');

    renderSvgToPng(buildBeatTextSvg(opts.theme, b1), txt1Png);
    renderSvgToPng(buildBeatTextSvg(opts.theme, b2), txt2Png);
    renderSvgToPng(buildBeatTextSvg(opts.theme, b3), txt3Png);
    renderSvgToPng(buildFinalHighlightSvg(opts.theme), pulsePng);

    const bgColor =
      opts.backdrop === 'magenta'
        ? 'color=c=#FF00FF:s=1080x1920:r=60'
        : opts.backdrop === 'green'
          ? 'color=c=#00FF00:s=1080x1920:r=60'
          : 'color=c=black@0.0:s=1080x1920:r=60,format=yuva420p';

    const args: string[] = [
      '-v',
      'error',
      '-y',
      '-f',
      'lavfi',
      '-t',
      dur.toFixed(2),
      '-i',
      bgColor,
      '-loop',
      '1',
      '-t',
      dur.toFixed(2),
      '-i',
      basePng,
      '-loop',
      '1',
      '-t',
      dur.toFixed(2),
      '-i',
      txt1Png,
      '-loop',
      '1',
      '-t',
      dur.toFixed(2),
      '-i',
      txt2Png,
      '-loop',
      '1',
      '-t',
      dur.toFixed(2),
      '-i',
      txt3Png,
      '-loop',
      '1',
      '-t',
      dur.toFixed(2),
      '-i',
      pulsePng,
    ];

    let audioInputIdx = -1;
    if (opts.audio !== 'none') {
      const audioFile = path.resolve(
        process.cwd(),
        opts.audio === 'voice' ? audioCfg.voice : audioCfg.sfx,
      );
      if (fs.existsSync(audioFile)) {
        audioInputIdx = 6;
        args.push('-i', audioFile);
      }
    }

    const fadeStartOut = (dur - 0.24).toFixed(2);
    const t2Start = (t1 - 0.04).toFixed(2);
    const t3Start = (t2 - 0.04).toFixed(2);
    const pulseStart = (t2 + 0.45).toFixed(2);
    const outFmt = opts.backdrop === 'alpha' ? 'yuva420p' : 'yuv420p';

    // Solid opaque card stays rock-steady while only right-side typography transitions crisply
    const filterComplex = [
      `[1:v]format=rgba,fade=t=in:st=0.04:d=0.14:alpha=1,fade=t=out:st=${fadeStartOut}:d=0.22:alpha=1[card]`,
      `[2:v]format=rgba,fade=t=in:st=0.06:d=0.14:alpha=1,fade=t=out:st=${(t1 - 0.14).toFixed(2)}:d=0.10:alpha=1[tx1]`,
      `[3:v]format=rgba,fade=t=in:st=${t2Start}:d=0.12:alpha=1,fade=t=out:st=${(t2 - 0.14).toFixed(2)}:d=0.10:alpha=1[tx2]`,
      `[4:v]format=rgba,fade=t=in:st=${t3Start}:d=0.14:alpha=1,fade=t=out:st=${fadeStartOut}:d=0.22:alpha=1[tx3]`,
      `[5:v]format=rgba,fade=t=in:st=${pulseStart}:d=0.16:alpha=1,fade=t=out:st=${(Number(pulseStart) + 0.45).toFixed(2)}:d=0.28:alpha=1[cp]`,
      `[0:v][card]overlay=${cardX}:${cardY}[v0]`,
      `[v0][tx1]overlay=${cardX}:${cardY}:enable='between(t,0,${t1.toFixed(2)})'[v1]`,
      `[v1][tx2]overlay=${cardX}:${cardY}:enable='between(t,${t2Start},${t2.toFixed(2)})'[v2]`,
      `[v2][tx3]overlay=${cardX}:${cardY}:enable='gte(t,${t3Start})'[v3]`,
      `[v3][cp]overlay=${cardX}:${cardY}:enable='between(t,${pulseStart},${(Number(pulseStart) + 0.80).toFixed(2)})',format=${outFmt}[vout]`,
    ].join(';');

    args.push('-filter_complex', filterComplex, '-map', '[vout]');

    if (audioInputIdx >= 0) {
      args.push('-map', `${audioInputIdx}:a`);
    }

    if (ext === 'webm') {
      args.push(
        '-c:v',
        'libvpx-vp9',
        '-pix_fmt',
        'yuva420p',
        '-b:v',
        '2M',
        '-crf',
        '24',
        '-deadline',
        'realtime',
        '-cpu-used',
        '4',
      );
      if (audioInputIdx >= 0) {
        args.push('-c:a', 'libopus', '-b:a', '128k');
      } else {
        args.push('-an');
      }
    } else {
      args.push(
        '-c:v',
        'libx264',
        '-profile:v',
        'main',
        '-level',
        '4.2',
        '-pix_fmt',
        'yuv420p',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-color_range',
        'tv',
        '-g',
        '60',
        '-keyint_min',
        '60',
        '-sc_threshold',
        '0',
        '-crf',
        '18',
        '-preset',
        'veryfast',
      );
      if (audioInputIdx >= 0) {
        args.push('-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '1');
      } else {
        args.push('-an');
      }
      args.push('-movflags', '+faststart');
    }

    args.push(outPath);
    await execFileAsync('ffmpeg', args, { timeout: 60_000 });
    return { filePath: outPath, mimeType, filename };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}
