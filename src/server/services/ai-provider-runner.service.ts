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

export function resolveApiKeyRobustly(apiKey: any, providerId?: string): string | undefined {
  if (apiKey) {
    const trimmed = String(apiKey).trim();
    if (trimmed && trimmed !== 'null' && trimmed !== 'undefined' && trimmed !== 'placeholder') {
      return trimmed;
    }
  }
  const norm = (providerId || '').toLowerCase();
  if (!norm || norm === 'google' || norm === 'gemini') {
    if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
      return process.env.GEMINI_API_KEY.trim();
    }
  }
  return undefined;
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
  if (!providerId) {
    throw new Error('Thiếu providerId cho AI provider. Vui lòng cấu hình Provider trong Cài đặt.');
  }
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('Thiếu API key cho AI provider. Vui lòng cấu hình API Key trong Cài đặt.');
  }

  const normProvider = String(providerId).trim().toLowerCase();
  const temp = temperature ?? (isJsonMode ? 0.7 : 0.85);
  const effectiveMaxTokens = maxOutputTokens ?? (isJsonMode ? 8192 : undefined);

  let activeModelId = options.modelId?.trim() || 'gemini-2.5-flash';

  const jsonSystemDirective = 'YÊU CẦU BẮT BUỘC KHÔNG THỂ VI PHẠM: Phản hồi BẮT BUỘC BẮT ĐẦU bằng dấu "{" và KẾT THÚC bằng dấu "}". BẮT BUỘC chỉ trả về duy nhất một JSON object hợp lệ, tuyệt đối không xuất văn bản tự do, không xuất vai trò roleplay, không xuất bullet points và không bọc markdown.';
  const effectiveSystemInstruction = isJsonMode
    ? (systemInstruction ? `${systemInstruction}\n\n${jsonSystemDirective}` : jsonSystemDirective)
    : systemInstruction;

  if (normProvider === 'google' || normProvider === 'gemini') {
    const geminiKeys = cleanKey
      .split(/[,\;\n\r]+/)
      .map((k) => k.replace(/[\r\n\t]/g, '').trim())
      .filter((k) => k.length > 0);
    if (geminiKeys.length === 0) {
      throw new Error('Không tìm thấy API key Google Gemini hợp lệ.');
    }

    // Model fallback sequence if primary model is overloaded or quota exhausted
    const candidateModels = [activeModelId];
    const fallbackList = ['gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-2.5-pro', 'gemini-3.7-flash'];
    for (const fb of fallbackList) {
      if (!candidateModels.includes(fb)) {
        candidateModels.push(fb);
      }
    }

    let lastError: Error | null = null;

    for (const modelToTry of candidateModels) {
      for (let keyIdx = 0; keyIdx < geminiKeys.length; keyIdx++) {
        const currentKey = geminiKeys[keyIdx];
        const geminiUrl = buildGoogleGenerateContentUrl(modelToTry, currentKey);
        const isGemini25 = modelToTry.includes('2.5');
        const bodyObj: any = {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: isJsonMode ? 'application/json' : 'text/plain',
            temperature: temp,
            ...(effectiveMaxTokens ? { maxOutputTokens: effectiveMaxTokens } : {}),
            ...(isGemini25 ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        };

        if (effectiveSystemInstruction) {
          bodyObj.systemInstruction = {
            parts: [{ text: effectiveSystemInstruction }],
          };
        }

        let modelAttempts = 0;
        const maxModelAttempts = 3;

        while (modelAttempts < maxModelAttempts) {
          modelAttempts++;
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
              const errMsg = errData?.error?.message || `HTTP ${response.status}`;
              const isOverloadedOrRateLimit =
                response.status === 429 ||
                response.status === 503 ||
                response.status === 500 ||
                errMsg.toLowerCase().includes('overloaded') ||
                errMsg.toLowerCase().includes('quota') ||
                errMsg.toLowerCase().includes('resource_exhausted');

              if (isOverloadedOrRateLimit && modelAttempts < maxModelAttempts) {
                const backoffMs = modelAttempts * 1200 + Math.floor(Math.random() * 600);
                console.warn(`[callAIProvider] Model ${modelToTry} đang bận/quá tải (${errMsg}). Thử lại sau ${backoffMs}ms...`);
                await new Promise((r) => setTimeout(r, backoffMs));
                continue;
              }

              throw new Error(`Google Gemini (${modelToTry}) lỗi: ${errMsg}`);
            }

            const data = (await response.json()) as any;
            const candidate = data?.candidates?.[0];
            const resText = candidate?.content?.parts?.[0]?.text || '';
            if (resText) {
              return resText;
            }
            throw new Error(`Google Gemini (${modelToTry}) trả về phản hồi rỗng.`);
          } catch (err: any) {
            lastError = err;
            const msg = (err?.message || '').toLowerCase();
            const isFatalOrOverloaded =
              msg.includes('overloaded') ||
              msg.includes('quota') ||
              msg.includes('resource_exhausted') ||
              msg.includes('503') ||
              msg.includes('429');

            if (isFatalOrOverloaded) {
              console.warn(`[callAIProvider] Model ${modelToTry} gặp sự cố quá tải/hạn ngạch, chuyển sang model/key tiếp theo...`);
              break;
            }
          }
        }
      }
    }

    throw lastError || new Error('Không thể kết nối đến máy chủ Google Gemini. Vui lòng kiểm tra lại API Key trong Cài đặt.');
  } else if (normProvider === 'agnes-ai' || normProvider === 'agnes') {
    const agnesKeys = cleanKey
      .split(/[,\;\n\r]+/)
      .map((k) => k.replace(/[\r\n\t]/g, '').trim())
      .filter((k) => k.length > 0);
    if (agnesKeys.length === 0) {
      throw new Error('Không tìm thấy API key Agnes AI hợp lệ.');
    }

    const targetModel = activeModelId;
    const messages: any[] = [];
    if (effectiveSystemInstruction) {
      messages.push({ role: 'system', content: effectiveSystemInstruction });
    }
    messages.push({ role: 'user', content: prompt });

    let lastError: Error | null = null;
    for (let keyIdx = 0; keyIdx < agnesKeys.length; keyIdx++) {
      const currentKey = agnesKeys[keyIdx];
      try {
        const response = await fetch('https://apihub.agnes-ai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${currentKey}`,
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
        return resText;
      } catch (err: any) {
        console.error(`[callAIProvider] Lỗi Agnes AI khi sử dụng key thứ ${keyIdx + 1}/${agnesKeys.length}:`, err?.message || err);
        lastError = err;
        if (keyIdx === agnesKeys.length - 1) {
          throw err;
        }
      }
    }
    throw lastError || new Error('Không thể kết nối đến máy chủ Agnes AI. Vui lòng kiểm tra lại API Key trong Cài đặt.');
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
}
