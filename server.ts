import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  renderCustomBanner,
  type BannerAudioMode,
  type BannerBackdrop,
  type BannerCtaId,
  type BannerPosition,
  type BannerTheme,
  type ProScenarioId,
  type RenderOptions,
} from './src/server/bannerRenderer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_SCENARIOS = new Set<ProScenarioId>(['trial-pro', 'wl-pro', 'classic-975']);
const ALLOWED_THEMES = new Set<BannerTheme>(['dark', 'light']);
const ALLOWED_POSITIONS = new Set<BannerPosition>(['top', 'center', 'bottom']);
const ALLOWED_BACKDROPS = new Set<BannerBackdrop>(['magenta', 'green', 'alpha']);
const ALLOWED_AUDIO = new Set<BannerAudioMode>(['voice', 'sfx', 'none']);
const ALLOWED_CTAS = new Set<BannerCtaId>(['profile', 'telegram', 'trial']);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  app.post('/api/render', async (req, res) => {
    try {
      const body = req.body ?? {};
      const scenario: ProScenarioId = ALLOWED_SCENARIOS.has(body.scenario)
        ? body.scenario
        : 'trial-pro';
      const theme: BannerTheme = ALLOWED_THEMES.has(body.theme) ? body.theme : 'dark';
      const position: BannerPosition = ALLOWED_POSITIONS.has(body.position)
        ? body.position
        : 'bottom';
      const backdrop: BannerBackdrop = ALLOWED_BACKDROPS.has(body.backdrop)
        ? body.backdrop
        : 'magenta';
      const audio: BannerAudioMode = ALLOWED_AUDIO.has(body.audio) ? body.audio : 'voice';
      const cta: BannerCtaId = ALLOWED_CTAS.has(body.cta) ? body.cta : 'telegram';

      const priceText =
        typeof body.priceText === 'string' && body.priceText.trim().length > 0
          ? body.priceText.trim().slice(0, 16)
          : '119 ₽';
      const trialText =
        typeof body.trialText === 'string' && body.trialText.trim().length > 0
          ? body.trialText.trim().slice(0, 24)
          : '7 дней за 10 ₽';

      const opts: RenderOptions = {
        scenario,
        theme,
        position,
        backdrop,
        audio,
        cta,
        priceText,
        trialText,
      };

      const result = await renderCustomBanner(opts);
      const stat = fs.statSync(result.filePath);

      res.setHeader('Content-Type', result.mimeType);
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(result.filePath).pipe(res);
    } catch (err) {
      console.error('Render error:', err);
      res.status(500).json({
        error: 'Не удалось собрать видеофайл',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`ByMeVPN Studio listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
