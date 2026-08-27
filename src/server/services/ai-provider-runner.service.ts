import { TimeFormatterUtil } from '../../app/core/utils/time-formatter.util.js';

export interface AICallOptions {
  providerId?: string;
  modelId?: string;
  apiKey: string;
  systemInstruction?: string;
  prompt: string;
  isJsonMode?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
}

export function getFallbackKey(providerId: string | undefined): string | undefined {
  const normProvider = providerId ? String(providerId).trim().toLowerCase() : 'google';
  if (normProvider === 'google' || normProvider === 'gemini') {
    return process.env.GEMINI_API_KEY?.trim();
  }
  if (normProvider === 'groq' || normProvider === 'groqcloud') {
    return process.env.GROQ_API_KEY?.trim();
  }
  if (normProvider === 'agnes-ai' || normProvider === 'agnes') {
    return process.env.AGNES_API_KEY?.trim();
  }
  if (normProvider === 'puter') {
    return process.env.PUTER_API_KEY?.trim();
  }
  return process.env.GEMINI_API_KEY?.trim();
}

export function resolveApiKeyRobustly(apiKey: any, providerId: string | undefined): string | undefined {
  if (!apiKey) return undefined;
  const trimmed = String(apiKey).trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined' || trimmed === 'placeholder') {
    return undefined;
  }
  return trimmed;
}

function buildGoogleGenerateContentUrl(modelId: string | undefined, apiKey: string): string {
  const targetModel = modelId?.trim() || 'gemini-2.5-flash';
  return `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${apiKey}`;
}

export async function callAIProvider(options: AICallOptions): Promise<string> {
  const { providerId, apiKey, systemInstruction, prompt, isJsonMode, temperature, maxOutputTokens } = options;
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('Thiếu API key cho AI provider.');
  }

  const normProvider = providerId ? String(providerId).trim().toLowerCase() : 'google';
  const temp = temperature ?? (isJsonMode ? 0.7 : 0.85);

  let activeModelId = options.modelId;
  const maxAttempts = 5;
  let attempt = 0;

  while (attempt < maxAttempts) {
    attempt++;
    try {
      if (normProvider === 'google' || normProvider === 'gemini') {
        const geminiUrl = buildGoogleGenerateContentUrl(activeModelId, cleanKey);
        const bodyObj: any = {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: isJsonMode ? 'application/json' : 'text/plain',
            temperature: temp,
            ...(maxOutputTokens ? { maxOutputTokens } : {}),
          },
        };

        if (systemInstruction) {
          bodyObj.systemInstruction = {
            parts: [{ text: systemInstruction }],
          };
        }

        const response = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyObj),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          throw new Error(`Google Gemini lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`);
        }

        const data = (await response.json()) as any;
        return data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      } else if (normProvider === 'groq' || normProvider === 'groqcloud') {
        const targetModel = activeModelId || 'llama-3.3-70b-versatile';
        const messages: any[] = [];
        if (systemInstruction) {
          messages.push({ role: 'system', content: systemInstruction });
        }
        messages.push({ role: 'user', content: prompt });

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cleanKey}`,
          },
          body: JSON.stringify({
            model: targetModel,
            messages,
            ...(isJsonMode ? { response_format: { type: 'json_object' } } : {}),
            temperature: temp,
            ...(maxOutputTokens ? { max_tokens: maxOutputTokens } : {}),
          }),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          throw new Error(`GroqCloud lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`);
        }

        const data = (await response.json()) as any;
        return data?.choices?.[0]?.message?.content || '';
      } else if (normProvider === 'agnes-ai' || normProvider === 'agnes') {
        const targetModel = activeModelId || 'agnes-1';
        const messages: any[] = [];
        if (systemInstruction) {
          messages.push({ role: 'system', content: systemInstruction });
        }
        messages.push({ role: 'user', content: prompt });

        const response = await fetch('https://apihub.agnes-ai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cleanKey}`,
          },
          body: JSON.stringify({
            model: targetModel,
            messages,
            ...(isJsonMode ? { response_format: { type: 'json_object' } } : {}),
            temperature: temp,
            ...(maxOutputTokens ? { max_tokens: maxOutputTokens } : {}),
          }),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          throw new Error(`Agnes AI lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`);
        }

        const data = (await response.json()) as any;
        return data?.choices?.[0]?.message?.content || '';
      } else if (normProvider === 'puter') {
        const targetModel = activeModelId || 'gpt-4o-mini';
        const messages: any[] = [];
        if (systemInstruction) {
          messages.push({ role: 'system', content: systemInstruction });
        }
        messages.push({ role: 'user', content: prompt });

        const response = await fetch('https://api.puter.com/puterai/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cleanKey}`,
          },
          body: JSON.stringify({
            model: targetModel,
            messages,
            ...(isJsonMode ? { response_format: { type: 'json_object' } } : {}),
            temperature: temp,
            ...(maxOutputTokens ? { max_tokens: maxOutputTokens } : {}),
          }),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          throw new Error(`Puter.js AI lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`);
        }

        const data = (await response.json()) as any;
        return data?.choices?.[0]?.message?.content || '';
      } else {
        throw new Error(`Provider "${normProvider}" chưa được hỗ trợ.`);
      }
    } catch (err: any) {
      const errMsg = err?.message || '';
      const isQuotaError = errMsg.includes('Quota exceeded') || errMsg.includes('quota') || errMsg.includes('rate limit') || errMsg.includes('429');

      if (isQuotaError && attempt < maxAttempts) {
        console.warn(`[callAIProvider] Quota/Rate-limit encountered on attempt ${attempt}: ${errMsg}`);

        let waitMs = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
        const match = errMsg.match(/retry after (?:about )?(\d+)s/i);
        if (match && match[1]) {
          waitMs = (parseInt(match[1], 10) + 1) * 1000;
        }

        console.log(`[callAIProvider] Sleeping for ${waitMs}ms before retrying (Attempt ${attempt + 1}/${maxAttempts})...`);
        await new Promise((res) => setTimeout(res, waitMs));
      } else {
        throw err;
      }
    }
  }

  throw new Error(`[callAIProvider] Đã thử ${maxAttempts} lần nhưng vẫn gặp lỗi từ provider.`);
}
