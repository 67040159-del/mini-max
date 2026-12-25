import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { VOCAB_LIST } from './src/data/vocab.ts';
import type { GeneratedIllustration, SvgPrimitive, WordDefinition } from './src/types/game.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '1mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const VOCAB_BY_KEY = new Map(VOCAB_LIST.map((v) => [v.word.toLowerCase(), v]));
const definitionCache = new Map<string, WordDefinition>();
const illustrationCache = new Map<string, GeneratedIllustration>();

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SAFE_POINTS_RE = /^[\d.,\s-]+$/;
const SAFE_PATH_RE = /^[MLHVCSQTAZmlhvcsqtaz\d.,\s-]+$/;

function safeColor(val: unknown, fallback: string): string {
  if (typeof val === 'string' && HEX_COLOR_RE.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  const num = Number(valOrNaN(n));
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function valOrNaN(v: unknown): number {
  return typeof v === 'number' || typeof v === 'string' ? Number(v) : Number.NaN;
}

function maskTargetWord(text: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b${escaped}\\b`, 'gi');
  return text.replace(re, '_____');
}

function sanitizeShapes(rawShapes: unknown): SvgPrimitive[] {
  if (!Array.isArray(rawShapes)) return [];
  const cleaned: SvgPrimitive[] = [];

  for (const item of rawShapes.slice(0, 38)) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Record<string, unknown>;
    const type = s.type;
    const opacity = s.opacity !== undefined ? clamp(s.opacity, 0.05, 1, 1) : undefined;
    const strokeWidth = s.strokeWidth !== undefined ? clamp(s.strokeWidth, 0.5, 18, 2) : undefined;
    const fill = s.fill === 'none' ? 'none' : s.fill ? safeColor(s.fill, '#0F5E4D') : undefined;
    const stroke = s.stroke ? safeColor(s.stroke, '#1E293B') : undefined;

    if (type === 'rect') {
      cleaned.push({
        type: 'rect',
        x: clamp(s.x, -40, 340, 80),
        y: clamp(s.y, -40, 260, 60),
        width: clamp(s.width, 2, 340, 60),
        height: clamp(s.height, 2, 260, 40),
        rx: s.rx !== undefined ? clamp(s.rx, 0, 80, 0) : undefined,
        fill: fill ?? '#0F5E4D',
        stroke,
        strokeWidth,
        opacity,
        rotate: s.rotate !== undefined ? clamp(s.rotate, -360, 360, 0) : undefined,
      });
    } else if (type === 'circle') {
      cleaned.push({
        type: 'circle',
        cx: clamp(s.cx, -40, 360, 160),
        cy: clamp(s.cy, -40, 280, 120),
        r: clamp(s.r, 1, 180, 24),
        fill: fill ?? '#D97706',
        stroke,
        strokeWidth,
        opacity,
      });
    } else if (type === 'ellipse') {
      cleaned.push({
        type: 'ellipse',
        cx: clamp(s.cx, -40, 360, 160),
        cy: clamp(s.cy, -40, 280, 120),
        rx: clamp(s.rx, 1, 200, 40),
        ry: clamp(s.ry, 1, 160, 24),
        fill: fill ?? '#0F5E4D',
        stroke,
        strokeWidth,
        opacity,
        rotate: s.rotate !== undefined ? clamp(s.rotate, -360, 360, 0) : undefined,
      });
    } else if (type === 'line') {
      cleaned.push({
        type: 'line',
        x1: clamp(s.x1, -20, 340, 40),
        y1: clamp(s.y1, -20, 260, 120),
        x2: clamp(s.x2, -20, 340, 280),
        y2: clamp(s.y2, -20, 260, 120),
        stroke: stroke ?? '#1E293B',
        strokeWidth: strokeWidth ?? 3,
        opacity,
        roundCap: s.roundCap !== false,
      });
    } else if (type === 'polygon' && typeof s.points === 'string' && SAFE_POINTS_RE.test(s.points.trim())) {
      cleaned.push({
        type: 'polygon',
        points: s.points.trim(),
        fill: fill ?? '#0F5E4D',
        stroke,
        strokeWidth,
        opacity,
      });
    } else if (type === 'polyline' && typeof s.points === 'string' && SAFE_POINTS_RE.test(s.points.trim())) {
      cleaned.push({
        type: 'polyline',
        points: s.points.trim(),
        fill: 'none',
        stroke: stroke ?? '#1E293B',
        strokeWidth: strokeWidth ?? 3,
        opacity,
      });
    } else if (type === 'path' && typeof s.d === 'string' && SAFE_PATH_RE.test(s.d.trim()) && s.d.length <= 600) {
      cleaned.push({
        type: 'path',
        d: s.d.trim(),
        fill: fill ?? 'none',
        stroke,
        strokeWidth,
        opacity,
      });
    }
  }

  return cleaned;
}

async function generateDefinitionWithRetry(word: string, thaiMeaning: string): Promise<WordDefinition> {
  const key = word.toLowerCase();
  const cached = definitionCache.get(key);
  if (cached) return cached;

  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const prompt = [
    `Create a clear bilingual learner's dictionary clue for the English word "${word}".`,
    `Official Thai translation (DO NOT copy verbatim into thaiDefinition): "${thaiMeaning}".`,
    `Rules:`,
    `1. "partOfSpeech": concise label such as Verb, Noun, Adjective, Adverb, Preposition, Pronoun, Conjunction, or Exclamation.`,
    `2. "englishDefinition": one clear, natural English sentence defining the meaning (8–22 words). NEVER include the word "${word}".`,
    `3. "thaiDefinition": one natural Thai explanation sentence describing WHAT the word means in context (คำอธิบายความหมาย ไม่ใช่คำแปลตรงตัว).`,
    `4. "exampleSentence": one short everyday English sentence using the actual word "${word}".`,
    `5. "exampleThai": natural Thai translation of exampleSentence.`,
  ].join('\n');

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are an expert bilingual English-Thai lexicographer creating fair, unambiguous, spoiler-free vocabulary clues for learners.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              partOfSpeech: { type: 'string' },
              englishDefinition: { type: 'string' },
              thaiDefinition: { type: 'string' },
              exampleSentence: { type: 'string' },
              exampleThai: { type: 'string' },
            },
            required: ['partOfSpeech', 'englishDefinition', 'thaiDefinition', 'exampleSentence', 'exampleThai'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error('Empty definition response from Gemini.');
      }

      const parsed = JSON.parse(rawText) as {
        partOfSpeech?: string;
        englishDefinition?: string;
        thaiDefinition?: string;
        exampleSentence?: string;
        exampleThai?: string;
      };

      const def: WordDefinition = {
        word,
        partOfSpeech: String(parsed.partOfSpeech || 'Word').trim(),
        englishDefinition: maskTargetWord(String(parsed.englishDefinition || '').trim(), word),
        thaiDefinition: String(parsed.thaiDefinition || '').trim(),
        exampleSentence: String(parsed.exampleSentence || '').trim(),
        exampleThai: String(parsed.exampleThai || '').trim(),
      };

      definitionCache.set(key, def);
      return def;
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('Failed to generate word definition.');
}

async function generateIllustrationWithRetry(
  word: string,
  thaiMeaning: string,
  forceRefresh = false,
): Promise<GeneratedIllustration> {
  const key = word.toLowerCase();
  if (!forceRefresh) {
    const cached = illustrationCache.get(key);
    if (cached) return cached;
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const prompt = [
    `Design a charming, recognizable minimalist flat-editorial vector illustration representing the English word "${word}" (Thai meaning: "${thaiMeaning}").`,
    `Canvas coordinate space: SVG viewBox="0 0 320 240" (center is 160, 120).`,
    `Visual style: Clean mid-century editorial poster art / children's encyclopedia printmaking. Warm soft gradient background, bold uncluttered silhouette in the center, 12 to 26 layered geometric shapes. Harmonious colors (no harsh neon). DO NOT put any text/letters/words inside shapes.`,
    `Supported shape types in "shapes":`,
    `- rect: { type: "rect", x, y, width, height, rx?, fill?, stroke?, strokeWidth?, opacity?, rotate? }`,
    `- circle: { type: "circle", cx, cy, r, fill?, stroke?, strokeWidth?, opacity? }`,
    `- ellipse: { type: "ellipse", cx, cy, rx, ry, fill?, stroke?, strokeWidth?, opacity?, rotate? }`,
    `- line: { type: "line", x1, y1, x2, y2, stroke, strokeWidth?, opacity?, roundCap? }`,
    `- polygon: { type: "polygon", points: "x1,y1 x2,y2 ...", fill?, stroke?, strokeWidth?, opacity? }`,
    `- polyline: { type: "polyline", points: "x1,y1 x2,y2 ...", stroke, strokeWidth?, opacity? }`,
    `- path: { type: "path", d: "M...", fill?, stroke?, strokeWidth?, opacity? }`,
    `All fill/stroke values MUST be 6-digit hex colors like "#0F5E4D" (or "none" for fill).`,
    `Make the central subject unmistakably evoke "${word}"!`,
  ].join('\n');

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are an accomplished editorial vector illustrator. Output clean, harmonious, immediately recognizable geometric SVG compositions in JSON format with zero text elements.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              moodCaption: { type: 'string' },
              backgroundStart: { type: 'string' },
              backgroundEnd: { type: 'string' },
              accentColor: { type: 'string' },
              shapes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    type: {
                      type: 'string',
                      enum: ['rect', 'circle', 'ellipse', 'line', 'polygon', 'polyline', 'path'],
                    },
                    x: { type: 'number' },
                    y: { type: 'number' },
                    width: { type: 'number' },
                    height: { type: 'number' },
                    rx: { type: 'number' },
                    ry: { type: 'number' },
                    cx: { type: 'number' },
                    cy: { type: 'number' },
                    r: { type: 'number' },
                    x1: { type: 'number' },
                    y1: { type: 'number' },
                    x2: { type: 'number' },
                    y2: { type: 'number' },
                    points: { type: 'string' },
                    d: { type: 'string' },
                    fill: { type: 'string' },
                    stroke: { type: 'string' },
                    strokeWidth: { type: 'number' },
                    opacity: { type: 'number' },
                    rotate: { type: 'number' },
                    roundCap: { type: 'boolean' },
                  },
                  required: ['type'],
                },
              },
            },
            required: ['title', 'moodCaption', 'backgroundStart', 'backgroundEnd', 'accentColor', 'shapes'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error('Empty illustration response from Gemini.');
      }

      const parsed = JSON.parse(rawText) as {
        title?: string;
        moodCaption?: string;
        backgroundStart?: string;
        backgroundEnd?: string;
        accentColor?: string;
        shapes?: unknown;
      };

      const shapes = sanitizeShapes(parsed.shapes);
      if (shapes.length === 0) {
        throw new Error('Illustration contained no valid vector shapes.');
      }

      const result: GeneratedIllustration = {
        word,
        title: String(parsed.title || word).trim().slice(0, 60),
        moodCaption: String(parsed.moodCaption || '').trim().slice(0, 120),
        backgroundStart: safeColor(parsed.backgroundStart, '#EBF3F0'),
        backgroundEnd: safeColor(parsed.backgroundEnd, '#DCE9E3'),
        accentColor: safeColor(parsed.accentColor, '#0F5E4D'),
        shapes,
      };

      illustrationCache.set(key, result);
      return result;
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('Failed to generate illustration.');
}

function handleApiError(res: express.Response, err: unknown, fallbackMessage: string): void {
  const message = err instanceof Error ? err.message : fallbackMessage;
  const status = message.includes('GEMINI_API_KEY') ? 500 : 502;
  res.status(status).json({ error: message });
}

app.post('/api/word/define', async (req, res) => {
  try {
    const wordInput = typeof req.body?.word === 'string' ? req.body.word.trim() : '';
    const entry = VOCAB_BY_KEY.get(wordInput.toLowerCase());
    if (!entry) {
      res.status(400).json({ error: 'Word not found in vocabulary list.' });
      return;
    }
    const definition = await generateDefinitionWithRetry(entry.word, entry.thaiTranslation);
    res.json(definition);
  } catch (err) {
    handleApiError(res, err, 'Unable to load word definition right now.');
  }
});

app.post('/api/word/illustrate', async (req, res) => {
  try {
    const wordInput = typeof req.body?.word === 'string' ? req.body.word.trim() : '';
    const refresh = Boolean(req.body?.refresh);
    const entry = VOCAB_BY_KEY.get(wordInput.toLowerCase());
    if (!entry) {
      res.status(400).json({ error: 'Word not found in vocabulary list.' });
      return;
    }
    const illustration = await generateIllustrationWithRetry(entry.word, entry.thaiTranslation, refresh);
    res.json(illustration);
  } catch (err) {
    handleApiError(res, err, 'Unable to generate word illustration right now.');
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production build not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GWC server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
