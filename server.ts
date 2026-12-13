import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, Type} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

interface MentorPayload {
  mode?: 'concept_teacher' | 'bank_offer' | 'habit_coach';
  region?: string;
  profileMode?: string;
  question?: string;
  anonymizedSummary?: {
    monthlyIncome: number;
    monthlyEssentials: number;
    monthlyLeaksAndSubs: number;
    totalDebt: number;
    highestApr: number;
    emergencyMonths: number;
    currency: string;
  };
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '256kb'}));

  app.get('/api/health', (_req, res) => {
    res.json({status: 'ok', service: 'finmentor-api'});
  });

  app.post('/api/mentor', async (req, res) => {
    const body = (req.body ?? {}) as MentorPayload;
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const mode = body.mode ?? 'concept_teacher';
    const region = body.region ?? 'es-PA';
    const profileMode = body.profileMode ?? 'salaried';
    const summary = body.anonymizedSummary;

    if (!question || question.length > 600) {
      res.status(400).json({error: 'Please enter a valid question (1–600 characters).'});
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          region.startsWith('es')
            ? 'El tutor en línea no está configurado ahora; mostrando la guía exacta sin conexión.'
            : 'The online tutor is not configured right now; showing the exact offline guide.',
      });
      return;
    }

    const langInstruction = region.startsWith('es')
      ? `Match the exact language of the user's question (Spanish or English). If Spanish, use clear, warm everyday Spanish tailored for region ${region}.`
      : `Match the exact language of the user's question (English or Spanish). If English, use clear, warm everyday English tailored for region ${region}.`;

    const systemInstruction = [
      'You are FinMentor Teacher & Devil’s Advocate—an empowering, bank-free financial literacy coach for everyday beginners, families, freelancers, seniors, and job-seekers.',
      langInstruction,
      'Strict rules:',
      '- Never promote specific banks, lenders, or speculative tokens, and never give regulated investment or tax advice.',
      '- Explain concepts simply without Wall Street jargon.',
      '- In bank_offer mode, act as an honest Devil’s Advocate highlighting total repayment cost, hidden APR/fees, and protective questions to ask before signing.',
      '- In launchpad profileMode, never shame zero income; focus on runway weeks, essential triage, free public/NGO resources, and avoiding predatory loans.',
      '- Never invent or claim access to personal bank accounts or PII. Only reference the anonymized numeric summary provided.',
    ].join('\n');

    const promptText = JSON.stringify({
      mode,
      region,
      profileMode,
      question,
      anonymizedSummary: summary ?? null,
    });

    try {
      let responseText = '';
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: promptText,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  answer: {
                    type: Type.STRING,
                    description: 'Plain-language educational answer (2-4 concise sentences).',
                  },
                  keyTakeaways: {
                    type: Type.ARRAY,
                    items: {type: Type.STRING},
                    description: '2 to 3 practical bullet takeaways.',
                  },
                  mathHighlight: {
                    type: Type.STRING,
                    description: 'One concrete numeric rule-of-thumb or calculation highlight.',
                  },
                  warningFlag: {
                    type: Type.STRING,
                    description: 'Optional trap, fee, or scam warning if relevant (empty string if none).',
                  },
                },
                required: ['answer', 'keyTakeaways', 'mathHighlight'],
              },
            },
          });
          responseText = (response.text ?? '').trim();
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : '';
          if (/503|UNAVAILABLE/i.test(msg) && attempt === 0) {
            await new Promise((r) => setTimeout(r, 600));
            continue;
          }
          throw err;
        }
      }

      if (lastErr) {
        throw lastErr;
      }

      if (!responseText) {
        res.status(502).json({error: 'Empty response from AI Mentor.'});
        return;
      }

      const parsed = JSON.parse(responseText) as {
        answer: string;
        keyTakeaways: string[];
        mathHighlight: string;
        warningFlag?: string;
      };

      res.json({
        answer: parsed.answer,
        keyTakeaways: Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways.slice(0, 4) : [],
        mathHighlight: parsed.mathHighlight,
        warningFlag: parsed.warningFlag && parsed.warningFlag.trim() ? parsed.warningFlag : undefined,
        source: 'gemini_api',
      });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'AI Mentor request failed.';
      const isUnavailable = /503|UNAVAILABLE|high demand/i.test(rawMsg);
      res.status(isUnavailable ? 503 : 502).json({
        error: isUnavailable
          ? region.startsWith('es')
            ? 'El tutor en línea tiene mucha demanda en este momento. Te mostramos la guía exacta sin conexión.'
            : 'The online tutor is experiencing temporary high demand. Showing the exact offline guide.'
          : rawMsg,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = fs.existsSync(path.resolve(__dirname, 'dist')) ? path.resolve(__dirname, 'dist') : path.resolve(__dirname, '..', 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FinMentor server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
