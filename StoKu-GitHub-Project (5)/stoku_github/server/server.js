const express = require('express');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const app = express();
const port = Number(process.env.PORT || 3000);
const apiKey = process.env.GEMINI_API_KEY;
const models = (process.env.GEMINI_MODELS || 'gemini-3.8-flash,gemini-3.5-flash,gemini-flash-latest')
  .split(',')
  .map(model => model.trim())
  .filter(Boolean);
const requestWindows = new Map();

app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));

app.use((req, res, next) => {
  if (req.path !== '/api/ai' || req.method !== 'POST') return next();

  const now = Date.now();
  const key = req.ip;
  const current = requestWindows.get(key);
  const windowData = !current || now - current.startedAt >= 60000
    ? { startedAt: now, count: 0 }
    : current;

  windowData.count += 1;
  requestWindows.set(key, windowData);

  if (requestWindows.size > 10000) {
    for (const [ip, item] of requestWindows) {
      if (now - item.startedAt >= 60000) requestWindows.delete(ip);
    }
  }

  if (windowData.count > 20) {
    return res.status(429).json({ error: 'Terlalu banyak permintaan. Coba lagi sebentar.' });
  }

  next();
});

app.use(express.static(path.join(__dirname, '../public')));

app.post('/api/ai', async (req, res) => {
  if (!apiKey) {
    return res.status(503).json({ error: 'API AI belum dikonfigurasi di server.' });
  }

  const messages = req.body?.messages;
  const system = req.body?.system;

  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 10) {
    return res.status(400).json({ error: 'Format pesan tidak valid.' });
  }

  if (messages.some(message => typeof message?.content !== 'string' || !message.content.trim() || message.content.length > 4000)) {
    return res.status(400).json({ error: 'Isi pesan tidak valid atau terlalu panjang.' });
  }

  if (system !== undefined && (typeof system !== 'string' || system.length > 8000)) {
    return res.status(400).json({ error: 'Instruksi sistem tidak valid.' });
  }

  const body = {
    systemInstruction: {
      parts: [{
        text: system || 'Kamu asisten gudang. Jawab singkat dalam bahasa Indonesia.'
      }]
    },
    contents: messages.map(message => ({
      role: 'user',
      parts: [{ text: message.content }]
    }))
  };

  let lastError;

  for (const model of models) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(30000)
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        lastError = new Error(`${response.status} ${result.error?.message || ''}`);
        continue;
      }

      const text = (result.candidates?.[0]?.content?.parts || [])
        .map(part => part.text || '')
        .join('');

      if (!text) {
        lastError = new Error('Jawaban AI kosong.');
        continue;
      }

      return res.json({ text });
    } catch (error) {
      lastError = error;
    }
  }

  console.error('Gemini request failed:', lastError?.message || 'Unknown error');
  return res.status(502).json({ error: 'Layanan AI tidak dapat memproses permintaan.' });
});

app.listen(port, () => {
  console.log(`StoKu berjalan pada port ${port}`);
});
