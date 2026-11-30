const CANDIDATE_FLASH_MODELS = [
  'gemini-4-hydrogen',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-flash-latest',
];

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method === 'GET') {
    const serverKey = (process.env.GEMINI_API_KEY || '').trim();
    return res.status(200).json({ serverConfigured: Boolean(serverKey) });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Nur GET/POST-Anfragen zulässig.' });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ error: 'Ungültiges JSON.' });
      }
    }
    body = body || {};

    const { systemPrompt, userPrompt, model, temperature = 0.3 } = body;
    const clientKey =
      typeof body.apiKey === 'string' && body.apiKey.trim() !== 'serverless-proxy'
        ? body.apiKey.trim()
        : '';
    const serverKey = (process.env.GEMINI_API_KEY || '').trim();
    const activeKey = clientKey || serverKey;

    if (!activeKey) {
      return res.status(401).json({
        error:
          'Kein Gemini API-Schlüssel konfiguriert. Hinterlege GEMINI_API_KEY in Vercel als Secret oder nutze deinen eigenen Schlüssel (BYOK) in den KI-Einstellungen.',
      });
    }

    const candidateModels: string[] = [];
    if (model && model !== 'auto' && CANDIDATE_FLASH_MODELS.includes(model)) {
      candidateModels.push(model);
    }
    for (const m of CANDIDATE_FLASH_MODELS) {
      if (!candidateModels.includes(m)) candidateModels.push(m);
    }

    const fullPrompt = systemPrompt ? `${systemPrompt}\n\n${userPrompt}` : userPrompt;
    let lastErrorMessage = '';

    for (const currentModel of candidateModels) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${activeKey}`;
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
            generationConfig: {
              temperature,
              maxOutputTokens: 6000,
            },
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            return res.status(200).json({ text, model: currentModel });
          }
        }
        const errJson = await response.json().catch(() => ({}));
        lastErrorMessage = errJson.error?.message || `HTTP ${response.status}`;
      } catch (err: any) {
        lastErrorMessage = err?.message || String(err);
      }
    }

    return res.status(502).json({
      error: `Kein Gemini-Modell erreichbar: ${lastErrorMessage}`,
    });
  } catch (err: any) {
    return res.status(500).json({
      error: err?.message || 'Serverfehler im Gemini-Proxy',
    });
  }
}
