import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const CANDIDATE_FLASH_MODELS = [
  'gemini-4-hydrogen',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-flash-latest',
];

function geminiLocalProxyPlugin(): Plugin {
  let serverKey = '';

  const attachMiddleware = (middlewares: any) => {
    middlewares.use(async (req: any, res: any, next: any) => {
      const reqPath = req.url?.split('?')[0];
      if (reqPath !== '/api/gemini') {
        next();
        return;
      }

      res.setHeader('Content-Type', 'application/json; charset=utf-8');

      if (req.method === 'GET') {
        res.statusCode = 200;
        res.end(JSON.stringify({ serverConfigured: Boolean(serverKey) }));
        return;
      }

      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end(JSON.stringify({ error: 'Nur GET/POST-Anfragen zulässig.' }));
        return;
      }

      try {
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        const raw = Buffer.concat(chunks).toString('utf8');
        const body = raw ? JSON.parse(raw) : {};
        const { systemPrompt, userPrompt, model, temperature = 0.3 } = body;
        const clientKey =
          typeof body.apiKey === 'string' && body.apiKey.trim() !== 'serverless-proxy'
            ? body.apiKey.trim()
            : '';
        const activeKey = clientKey || serverKey;

        if (!activeKey) {
          res.statusCode = 401;
          res.end(
            JSON.stringify({
              error:
                'Kein Gemini API-Schlüssel konfiguriert. Hinterlege GEMINI_API_KEY in .env.local / Vercel oder nutze BYOK in den KI-Einstellungen.',
            })
          );
          return;
        }

        const candidateModels: string[] = [];
        if (model && model !== 'auto' && CANDIDATE_FLASH_MODELS.includes(model)) {
          candidateModels.push(model);
        }
        for (const m of CANDIDATE_FLASH_MODELS) {
          if (!candidateModels.includes(m)) candidateModels.push(m);
        }

        const fullPrompt = systemPrompt
          ? `${systemPrompt}\n\n${userPrompt}`
          : userPrompt;
        let lastErrorMessage = '';

        for (const currentModel of candidateModels) {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${activeKey}`;
          try {
            const response = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
                generationConfig: { temperature, maxOutputTokens: 6000 },
              }),
            });

            if (response.ok) {
              const data = (await response.json()) as any;
              const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
              if (text) {
                res.statusCode = 200;
                res.end(JSON.stringify({ text, model: currentModel }));
                return;
              }
            }
            const errJson = (await response.json().catch(() => ({}))) as any;
            lastErrorMessage = errJson.error?.message || `HTTP ${response.status}`;
          } catch (err: any) {
            lastErrorMessage = err?.message || String(err);
          }
        }

        res.statusCode = 502;
        res.end(
          JSON.stringify({ error: `Kein Gemini-Modell erreichbar: ${lastErrorMessage}` })
        );
      } catch (err: any) {
        res.statusCode = 500;
        res.end(JSON.stringify({ error: err?.message || 'Lokaler Proxy-Fehler' }));
      }
    });
  };

  return {
    name: 'gemini-local-proxy',
    configResolved(config) {
      const env = loadEnv(config.mode, config.root, '');
      serverKey = (env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim();
    },
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), geminiLocalProxyPlugin()],
  server: {
    port: 5174,
  },
});
