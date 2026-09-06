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
  if (normProvider === 'agnes-ai' || normProvider === 'agnes') {
    return process.env.AGNES_API_KEY?.trim();
  }
  if (normProvider === 'openrouter') {
    return process.env.OPENROUTER_API_KEY?.trim();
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
  let targetModel = modelId?.trim();
  if (!targetModel) {
    throw new Error('Thiếu modelId từ Provider Profile');
  }
  if (targetModel.startsWith('models/')) {
    targetModel = targetModel.replace(/^models\//, '');
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

export async function callAIProvider(options: AICallOptions): Promise<string> {
  const { providerId, apiKey, systemInstruction, prompt, isJsonMode, temperature, maxOutputTokens } = options;
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('Thiếu API key cho AI provider.');
  }

  const normProvider = providerId ? String(providerId).trim().toLowerCase() : 'google';
  const temp = temperature ?? (isJsonMode ? 0.7 : 0.85);
  const effectiveMaxTokens = maxOutputTokens ?? (isJsonMode ? 8192 : undefined);

  let activeModelId = options.modelId?.trim();
  if (!activeModelId) {
    throw new Error('Thiếu modelId từ Provider Profile');
  }
  const maxAttempts = 5;
  let attempt = 0;

  const jsonSystemDirective = 'YÊU CẦU BẮT BUỘC KHÔNG THỂ VI PHẠM: Phản hồi BẮT BUỘC BẮT ĐẦU bằng dấu "{" và KẾT THÚC bằng dấu "}". BẮT BUỘC chỉ trả về duy nhất một JSON object hợp lệ, tuyệt đối không xuất văn bản tự do, không xuất vai trò roleplay, không xuất bullet points và không bọc markdown.';
  const effectiveSystemInstruction = isJsonMode
    ? (systemInstruction ? `${systemInstruction}\n\n${jsonSystemDirective}` : jsonSystemDirective)
    : systemInstruction;

  while (attempt < maxAttempts) {
    attempt++;

    try {
      if (normProvider === 'google' || normProvider === 'gemini') {
        const geminiKeys = cleanKey
          .split(/[,\;\n\r]+/)
          .map((k) => k.replace(/[\r\n\t]/g, '').trim())
          .filter((k) => k.length > 0);
        if (geminiKeys.length === 0) {
          throw new Error('Không tìm thấy API key Google Gemini hợp lệ.');
        }

        let lastError: Error | null = null;
        for (let keyIdx = 0; keyIdx < geminiKeys.length; keyIdx++) {
          const currentKey = geminiKeys[keyIdx];
          const geminiUrl = buildGoogleGenerateContentUrl(activeModelId, currentKey);
          const bodyObj: any = {
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: isJsonMode ? 'application/json' : 'text/plain',
              temperature: temp,
              ...(effectiveMaxTokens ? { maxOutputTokens: effectiveMaxTokens } : {}),
            },
          };

          if (effectiveSystemInstruction) {
            bodyObj.systemInstruction = {
              parts: [{ text: effectiveSystemInstruction }],
            };
          }

          try {
            const response = await fetch(geminiUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': currentKey,
              },
              body: JSON.stringify(bodyObj),
            });

            if (!response.ok) {
              const errData = (await response.json().catch(() => ({}))) as any;
              throw new Error(`Google Gemini lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`);
            }

            const data = (await response.json()) as any;
            const resText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
            console.log(`[AI Raw Response] (google/${activeModelId}):\n${resText}`);
            return resText;
          } catch (err: any) {
            console.error(`[callAIProvider] Lỗi khi sử dụng key thứ ${keyIdx + 1}/${geminiKeys.length} với model ${activeModelId}:`, err?.message || err);
            lastError = err;
            if (keyIdx === geminiKeys.length - 1) {
              throw err;
            }
          }
        }
        throw lastError || new Error('Không thể gọi Google Gemini với bất kỳ key nào.');
      } else if (normProvider === 'agnes-ai' || normProvider === 'agnes') {
        const agnesKey = cleanKey
          .split(/[,\;\n\r]+/)
          .map((k) => k.replace(/[\r\n\t]/g, '').trim())
          .filter((k) => k.length > 0)[0] || cleanKey.replace(/[\r\n\t]/g, '').trim();

        const targetModel = activeModelId;
        const messages: any[] = [];
        if (effectiveSystemInstruction) {
          messages.push({ role: 'system', content: effectiveSystemInstruction });
        }
        messages.push({ role: 'user', content: prompt });

        const response = await fetch('https://apihub.agnes-ai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${agnesKey}`,
          },
          body: JSON.stringify({
            model: targetModel,
            messages,
            ...(isJsonMode ? { response_format: { type: 'json_object' } } : {}),
            temperature: temp,
            ...(effectiveMaxTokens ? { max_tokens: effectiveMaxTokens } : {}),
          }),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          throw new Error(`Agnes AI lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`);
        }

        const data = (await response.json()) as any;
        const resText = data?.choices?.[0]?.message?.content || '';
        console.log(`[AI Raw Response] (agnes-ai/${targetModel}):\n${resText}`);
        return resText;
      } else if (normProvider === 'openrouter') {
        const openrouterKeys = cleanKey
          .split(/[,\;\n\r]+/)
          .map((k) => k.replace(/[\r\n\t]/g, '').trim())
          .filter((k) => k.length > 0);
        if (openrouterKeys.length === 0) {
          throw new Error('Không tìm thấy API key OpenRouter hợp lệ.');
        }

        const targetModel = activeModelId;
        const messages: any[] = [];
        if (effectiveSystemInstruction) {
          messages.push({ role: 'system', content: effectiveSystemInstruction });
        }
        messages.push({ role: 'user', content: prompt });

        let lastError: Error | null = null;
        for (let keyIdx = 0; keyIdx < openrouterKeys.length; keyIdx++) {
          const currentKey = openrouterKeys[keyIdx];
          try {
            const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${currentKey}`,
                'HTTP-Referer': 'http://localhost:3000',
                'X-Title': 'Infinite World',
              },
              body: JSON.stringify({
                model: targetModel,
                messages,
                ...(isJsonMode ? { response_format: { type: 'json_object' } } : {}),
                temperature: temp,
                ...(effectiveMaxTokens ? { max_tokens: effectiveMaxTokens } : {}),
              }),
            });

            if (!response.ok) {
              const errData = (await response.json().catch(() => ({}))) as any;
              throw new Error(`OpenRouter lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`);
            }

            const data = (await response.json()) as any;
            const resText = data?.choices?.[0]?.message?.content || '';
            console.log(`[AI Raw Response] (openrouter/${targetModel}):\n${resText}`);
            return resText;
          } catch (err: any) {
            console.error(`[callAIProvider] Lỗi OpenRouter khi sử dụng key thứ ${keyIdx + 1}/${openrouterKeys.length}:`, err?.message || err);
            lastError = err;
            if (keyIdx === openrouterKeys.length - 1) {
              throw err;
            }
          }
        }
        throw lastError || new Error('Không thể gọi OpenRouter với bất kỳ key nào.');
      } else {
        throw new Error(`Provider "${normProvider}" chưa được hỗ trợ.`);
      }
    } catch (err: any) {
      const errMsg = err?.message || '';
      const isQuotaError =
        errMsg.includes('Quota exceeded') ||
        errMsg.includes('quota') ||
        errMsg.includes('rate limit') ||
        errMsg.includes('429') ||
        errMsg.includes('resource_exhausted') ||
        errMsg.includes('RESOURCE_EXHAUSTED') ||
        errMsg.includes('tokens_per_model');

      if (isQuotaError) {
        throw new Error(`[Chủ Thần] Lỗi Hạn Ngạch (Quota Exceeded) cho model ${activeModelId}: ${errMsg}`);
      }

      if (attempt < maxAttempts) {
        console.warn(`[callAIProvider] Lỗi ở lần thử ${attempt}: ${errMsg}. Đang thử lại...`);
        await new Promise((res) => setTimeout(res, 1000));
      } else {
        throw err;
      }
    }
  }

  throw new Error(`[callAIProvider] Đã thử ${maxAttempts} lần nhưng vẫn gặp lỗi từ provider.`);
}
