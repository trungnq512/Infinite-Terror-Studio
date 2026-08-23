import type { VercelRequest, VercelResponse } from '@vercel/node';

interface GeminiRawModel {
  name?: string;
  displayName?: string;
  inputTokenLimit?: number;
  outputTokenLimit?: number;
  supportedGenerationMethods?: string[];
}

interface GeminiModelsResponse {
  models?: GeminiRawModel[];
}

interface GeminiModelEntry {
  id: string;
  displayName: string;
  inputTokenLimit: number | null;
  outputTokenLimit: number | null;
  supportsSystemInstruction: boolean;
  supportsStructuredOutput: boolean;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Only GET is allowed.' } });
  }

  const userApiKey = Array.isArray(req.query?.apiKey) ? req.query.apiKey[0] : req.query?.apiKey;
  const apiKey = userApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({
      error: {
        code: 'PROVIDER_NOT_CONFIGURED',
        message: 'Gemini is not configured. Vui lòng kiểm tra API key.',
      },
    });
  }

  let raw: GeminiModelsResponse;
  try {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`,
    );

    if (!upstream.ok) {
      return res.status(502).json({
        error: {
          code: 'UPSTREAM_ERROR',
          message: `Gemini API returned HTTP ${upstream.status}.`,
        },
      });
    }

    raw = (await upstream.json()) as GeminiModelsResponse;
  } catch {
    return res.status(502).json({
      error: {
        code: 'UPSTREAM_ERROR',
        message: 'Failed to reach Gemini API.',
      },
    });
  }

  const models: GeminiModelEntry[] = (raw.models ?? [])
    .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
    .map((m) => {
      const id = (m.name ?? '').replace(/^models\//, '').trim();
      return {
        id,
        displayName: m.displayName ?? id,
        inputTokenLimit: m.inputTokenLimit ?? null,
        outputTokenLimit: m.outputTokenLimit ?? null,
        supportsSystemInstruction: true,
        supportsStructuredOutput: true,
      };
    });

  return res.status(200).json({ providerId: 'gemini', models });
}
