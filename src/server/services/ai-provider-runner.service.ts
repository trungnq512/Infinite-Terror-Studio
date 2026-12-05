export interface AICallOptions {
  providerId?: string;
  modelId?: string;
  apiKey: string;
  systemInstruction?: string;
  prompt: string;
  isJsonMode?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
  allowModelFallback?: boolean;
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
  if (norm === 'cerebras' || norm === 'llama-cerebras') {
    if (process.env.CEREBRAS_API_KEY && process.env.CEREBRAS_API_KEY.trim()) {
      return process.env.CEREBRAS_API_KEY.trim();
    }
    return 'csk-rxcwdd8pe24nvmmfdk6p8erej6dftnd3xhpkpjdnw3k4hdfk';
  }
  if (norm === 'openrouter') {
    if (process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim()) {
      return process.env.OPENROUTER_API_KEY.trim();
    }
  }
  return undefined;
}

export function normalizeGoogleModelId(rawModelId: string | undefined): string {
  if (!rawModelId || !rawModelId.trim()) return 'gemini-3.8-flash';
  let m = rawModelId.trim();
  if (m.startsWith('google/')) {
    m = m.replace(/^google\//, '');
  }
  if (m.startsWith('models/')) {
    m = m.replace(/^models\//, '');
  }
  const lower = m.toLowerCase();
  // Only map truly deprecated/unversioned legacy aliases; never hijack valid selected models like gemini-2.5-*, gemini-3.5-*, gemini-3.6-*, etc.
  if (
    lower === 'gemini-2.0-flash' ||
    lower === 'gemini-1.5-flash' ||
    lower === 'gemini-flash'
  ) {
    return 'gemini-3.8-flash';
  }
  if (
    lower === 'gemini-2.0-flash-lite' ||
    lower === 'gemini-1.5-flash-8b' ||
    lower === 'gemini-flash-lite'
  ) {
    return 'gemini-3.1-flash-lite';
  }
  if (
    lower === 'gemini-2.0-pro' ||
    lower === 'gemini-1.5-pro' ||
    lower === 'gemini-pro' ||
    lower === 'gemini-4'
  ) {
    return 'gemini-4-argon';
  }
  return m;
}

function buildGoogleGenerateContentUrl(modelId: string | undefined, apiKey: string): string {
  let targetModel = normalizeGoogleModelId(modelId);
  return `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

export async function callAIProvider(options: AICallOptions): Promise<string> {
  const { providerId, apiKey, systemInstruction, prompt, isJsonMode, temperature, maxOutputTokens } = options;
  if (!providerId || !String(providerId).trim()) {
    throw new Error('Thiếu providerId cho AI provider. Vui lòng cấu hình Provider trong Cài đặt.');
  }
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('Thiếu API key cho AI provider. Vui lòng cấu hình API Key trong Cài đặt.');
  }

  const normProvider = String(providerId).trim().toLowerCase();
  const temp = temperature ?? (isJsonMode ? 0.7 : 0.85);
  const effectiveMaxTokens = maxOutputTokens ?? (isJsonMode ? 8192 : undefined);

  const activeModelId = options.modelId?.trim();
  if (!activeModelId) {
    throw new Error('Thiếu Model ID từ Provider Profile được chọn. Vui lòng chọn Model trong Cài đặt.');
  }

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

    // Respect the user's selected model strictly unless allowModelFallback is enabled for resilient turn generation
    const primaryModel = normalizeGoogleModelId(activeModelId);
    const allowFallback = options.allowModelFallback !== false;
    const fallbackModel = primaryModel !== 'gemini-3.1-flash-lite' ? 'gemini-3.1-flash-lite' : 'gemini-3.8-flash';
    const modelsToTry = allowFallback ? [primaryModel, fallbackModel] : [primaryModel];
    let lastError: Error | null = null;

    console.log(`[callAIProvider] Google Gemini request -> selected="${activeModelId}", executing="${primaryModel}", fallbackEnabled=${allowFallback}`);

    for (let modelIdx = 0; modelIdx < modelsToTry.length; modelIdx++) {
      const targetModel = modelsToTry[modelIdx];
      const isGemini4Series = /^gemini-4-(hydrogen|neon|argon|carbon)/i.test(targetModel);

      for (let keyIdx = 0; keyIdx < geminiKeys.length; keyIdx++) {
        const currentKey = geminiKeys[keyIdx];
        const geminiUrl = buildGoogleGenerateContentUrl(targetModel, currentKey);
        const bodyObj: any = {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: isJsonMode ? 'application/json' : 'text/plain',
            ...(!isGemini4Series ? { temperature: temp } : {}),
            ...(effectiveMaxTokens ? { maxOutputTokens: effectiveMaxTokens } : {}),
          },
        };

        if (effectiveSystemInstruction) {
          bodyObj.systemInstruction = {
            parts: [{ text: effectiveSystemInstruction }],
          };
        }

        let modelAttempts = 0;
        const maxTransientAttempts = 3; // Retry transient network/server errors (500, 503, high demand)

        while (modelAttempts < maxTransientAttempts) {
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
              const lowerMsg = errMsg.toLowerCase();

              // Check if quota/rate-limit error (429 / RESOURCE_EXHAUSTED)
              const isQuotaExhausted =
                response.status === 429 ||
                lowerMsg.includes('quota') ||
                lowerMsg.includes('resource_exhausted') ||
                lowerMsg.includes('rate_limit') ||
                lowerMsg.includes('rate limit');

              if (isQuotaExhausted) {
                console.warn(`[callAIProvider] Google Gemini key #${keyIdx + 1}/${geminiKeys.length} (model: ${targetModel}) bị cạn kiệt Quota (HTTP 429 / RESOURCE_EXHAUSTED). Lập tức luân chuyển sang Key kế tiếp...`);
                lastError = new Error(`Google Gemini (${targetModel}) key #${keyIdx + 1} hết quota: ${errMsg}`);
                // Break out of retry loop immediately to try the next key
                break;
              }

              // Check for transient server overload (503, 500, overloaded, high demand)
              const isTransient =
                response.status === 503 ||
                response.status === 500 ||
                lowerMsg.includes('overloaded') ||
                lowerMsg.includes('experiencing high demand') ||
                lowerMsg.includes('spikes in demand');

              if (isTransient && modelAttempts < maxTransientAttempts) {
                const backoffMs = modelAttempts * 1200 + Math.floor(Math.random() * 500);
                console.warn(`[callAIProvider] Model ${targetModel} gặp sự cố quá tải tạm thời (${errMsg}). Thử lại lần ${modelAttempts}/${maxTransientAttempts} sau ${backoffMs}ms...`);
                await new Promise((r) => setTimeout(r, backoffMs));
                continue;
              }

              const err: any = new Error(`Google Gemini (${targetModel}) lỗi: ${errMsg}`);
              err.publicMessage = errMsg;
              throw err;
            }

            const data = (await response.json()) as any;
            const candidate = data?.candidates?.[0];
            const resText = candidate?.content?.parts?.[0]?.text || '';
            if (resText) {
              return resText;
            }
            const emptyErr: any = new Error(`Google Gemini (${targetModel}) trả về phản hồi rỗng.`);
            emptyErr.publicMessage = `Phản hồi từ mô hình ${targetModel} bị rỗng. Vui lòng thử lại.`;
            throw emptyErr;
          } catch (err: any) {
            lastError = err;
            const msg = (err?.message || '').toLowerCase();
            const isQuota = msg.includes('quota') || msg.includes('resource_exhausted') || msg.includes('429');
            if (isQuota) {
              // Immediately exit retry loop on this key to try next key
              break;
            }
            const isTransient = msg.includes('overloaded') || msg.includes('503') || msg.includes('500') || msg.includes('experiencing high demand');
            if (isTransient && modelAttempts < maxTransientAttempts) {
              console.warn(`[callAIProvider] Model ${targetModel} gặp sự cố quá tải (${err?.message}), thử lại...`);
            } else {
              break;
            }
          }
        }
      }

      // If we failed with transient/overload or model unavailable on the primary model, try fallback model
      const lastMsg = (lastError?.message || '').toLowerCase();
      const canTryFallback = modelIdx === 0 && (
        lastMsg.includes('experiencing high demand') ||
        lastMsg.includes('overloaded') ||
        lastMsg.includes('503') ||
        lastMsg.includes('500') ||
        lastMsg.includes('not found') ||
        lastMsg.includes('no longer available')
      );
      if (!canTryFallback) {
        break;
      }
      console.warn(`[callAIProvider] Model ${primaryModel} tạm thời không khả dụng (${lastError?.message}). Tự động chuyển tiếp sang mô hình dự phòng ${fallbackModel}...`);
    }

    throw lastError || new Error(`Không thể kết nối đến Google Gemini với model "${primaryModel}". Vui lòng kiểm tra lại cấu hình Model & API Key trong Cài đặt.`);
  } else if (normProvider === 'groq') {
    const groqKeys = cleanKey
      .split(/[,\;\n\r]+/)
      .map((k) => k.replace(/[\r\n\t]/g, '').trim())
      .filter((k) => k.length > 0);
    if (groqKeys.length === 0) {
      throw new Error('Không tìm thấy API key Groq hợp lệ.');
    }

    const targetModel = activeModelId;
    const messages: any[] = [];
    if (effectiveSystemInstruction) {
      messages.push({ role: 'system', content: effectiveSystemInstruction });
    }
    messages.push({ role: 'user', content: prompt });

    let lastError: Error | null = null;
    for (let keyIdx = 0; keyIdx < groqKeys.length; keyIdx++) {
      const currentKey = groqKeys[keyIdx];
      try {
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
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
          throw new Error(`Groq (${targetModel}) lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`);
        }

        const data = (await response.json()) as any;
        const resText = data?.choices?.[0]?.message?.content || '';
        return resText;
      } catch (err: any) {
        console.error(`[callAIProvider] Lỗi Groq khi sử dụng key thứ ${keyIdx + 1}/${groqKeys.length}:`, err?.message || err);
        lastError = err;
        if (keyIdx === groqKeys.length - 1) {
          throw err;
        }
      }
    }
    throw lastError || new Error(`Không thể kết nối đến Groq với model "${activeModelId}".`);
  } else if (normProvider === 'openrouter') {
    const openrouterKeys = cleanKey
      .split(/[,\;\n\r]+/)
      .map((k) => k.replace(/[\r\n\t]/g, '').trim())
      .filter((k) => k.length > 0);
    if (openrouterKeys.length === 0) {
      throw new Error('Không tìm thấy API key OpenRouter hợp lệ.');
    }

    let targetModel = activeModelId.trim();
    const targetModelLower = targetModel.toLowerCase();
    if (
      targetModelLower === 'space-bunny-alpha' ||
      targetModelLower === 'spacebunny-alpha' ||
      targetModelLower === 'space-bunny/space-bunny-alpha'
    ) {
      targetModel = 'stealth/space-bunny-alpha';
    }

    const isSpaceBunny =
      targetModelLower.includes('space-bunny') ||
      targetModelLower.includes('bunny') ||
      targetModelLower.includes('stealth');

    const isReasoningOrStealthModel =
      isSpaceBunny ||
      targetModel.includes('r1') ||
      targetModel.includes('deepseek-r1') ||
      targetModel.includes('thinking') ||
      targetModel.includes('reasoning') ||
      targetModel.includes('qwq');

    // For Space Bunny, set max_token to 1M (1,000,000 tokens) as explicitly requested!
    // For other reasoning models: 32,768 tokens; for standard models: 8,192 tokens.
    let openRouterMaxTokens =
      maxOutputTokens ?? (isSpaceBunny ? 1000000 : (isReasoningOrStealthModel ? 32768 : (effectiveMaxTokens ?? 8192)));

    const messages: any[] = [];
    if (effectiveSystemInstruction) {
      messages.push({ role: 'system', content: effectiveSystemInstruction });
    }
    messages.push({ role: 'user', content: prompt });

    const extractChoiceContent = (choice: any): string => {
      if (!choice) return '';
      const msg = choice.message;
      if (!msg) {
        if (typeof choice.text === 'string') return choice.text.trim();
        return '';
      }

      // 1. Standard text content
      if (typeof msg.content === 'string' && msg.content.trim()) {
        return msg.content.trim();
      }

      // 2. Multi-part content (array of text objects)
      if (Array.isArray(msg.content)) {
        const textParts = msg.content
          .map((part: any) => (typeof part === 'string' ? part : part?.text || ''))
          .filter(Boolean);
        if (textParts.length > 0) {
          return textParts.join('\n').trim();
        }
      }

      // 3. Fallback text field
      if (typeof choice.text === 'string' && choice.text.trim()) {
        return choice.text.trim();
      }

      // 4. Reasoning / Thinking models fallback (stealth/space-bunny-alpha, deepseek-r1, etc.)
      const reasoning = msg.reasoning || msg.reasoning_content || msg.thought || '';
      if (typeof reasoning === 'string' && reasoning.trim()) {
        // If reasoning contains a JSON block or object, extract the JSON object
        const jsonMatch = reasoning.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
        if (jsonMatch && jsonMatch[1]) {
          return jsonMatch[1].trim();
        }
        const braceMatch = reasoning.match(/(\{[\s\S]*\})/);
        if (braceMatch && braceMatch[1]) {
          return braceMatch[1].trim();
        }
        return reasoning.trim();
      }

      return '';
    };

    let lastError: Error | null = null;
    for (let keyIdx = 0; keyIdx < openrouterKeys.length; keyIdx++) {
      const currentKey = openrouterKeys[keyIdx];
      try {
        const buildPayload = (includeResponseFormat: boolean, maxTokens: number) => ({
          model: targetModel,
          messages,
          ...(isJsonMode && includeResponseFormat && !isReasoningOrStealthModel ? { response_format: { type: 'json_object' } } : {}),
          temperature: temp,
          max_tokens: maxTokens,
          max_completion_tokens: maxTokens,
        });

        // First attempt: Call OpenRouter API
        let response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${currentKey}`,
            'HTTP-Referer': 'https://infinite-terror-studio.app',
            'X-Title': 'Infinite Terror Studio',
          },
          body: JSON.stringify(buildPayload(isJsonMode && !isReasoningOrStealthModel, openRouterMaxTokens)),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          const errMsg = errData?.error?.message || `HTTP ${response.status}`;

          // If rejected due to response_format or max_tokens limit, handle gracefully
          const errMsgLower = errMsg.toLowerCase();
          const isMaxTokenLimitErr =
            errMsgLower.includes('max_tokens') ||
            errMsgLower.includes('max_completion_tokens') ||
            errMsgLower.includes('context length') ||
            errMsgLower.includes('token limit');

          if (isMaxTokenLimitErr) {
            // If the provider specifies a lower max token ceiling (e.g., 131072 or 65536)
            const numMatch = errMsg.match(/(?:<=|<|maximum|max(?:imum)? of|at most)\s*([\d,]+)/i);
            const fallbackTokens = numMatch ? parseInt(numMatch[1].replace(/,/g, ''), 10) : 65536;
            console.warn(`[callAIProvider] OpenRouter (${targetModel}) giới hạn token (${errMsg}). Tự động điều chỉnh xuống ${fallbackTokens} tokens...`);
            openRouterMaxTokens = fallbackTokens;
            response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${currentKey}`,
                'HTTP-Referer': 'https://infinite-terror-studio.app',
                'X-Title': 'Infinite Terror Studio',
              },
              body: JSON.stringify(buildPayload(false, openRouterMaxTokens)),
            });
          } else if (isJsonMode || response.status === 400) {
            console.warn(`[callAIProvider] OpenRouter (${targetModel}) gặp lỗi (${errMsg}). Tự động thử lại không dùng response_format...`);
            response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${currentKey}`,
                'HTTP-Referer': 'https://infinite-terror-studio.app',
                'X-Title': 'Infinite Terror Studio',
              },
              body: JSON.stringify(buildPayload(false, openRouterMaxTokens)),
            });
          }

          if (!response.ok) {
            const retryErrData = (await response.json().catch(() => ({}))) as any;
            throw new Error(`OpenRouter (${targetModel}) lỗi: ${retryErrData?.error?.message || errMsg || `HTTP ${response.status}`}`);
          }
        }

        const data = (await response.json()) as any;
        let resText = extractChoiceContent(data?.choices?.[0]);
        const finishReason = data?.choices?.[0]?.finish_reason;
        const isTruncated = finishReason === 'length' || (isJsonMode && resText && !resText.trim().endsWith('}'));

        // If returned content is empty or truncated mid-sentence due to token length limit, retry once with expanded max_tokens
        if ((!resText || isTruncated) && (isJsonMode || isReasoningOrStealthModel)) {
          const retryMaxTokens = isSpaceBunny ? 1000000 : 40960;
          console.warn(`[callAIProvider] OpenRouter (${targetModel}) phản hồi bị dở dang hoặc rỗng (finish_reason: ${finishReason || 'unknown'}). Tự động gọi lại với ${retryMaxTokens} tokens...`);
          const retryResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${currentKey}`,
              'HTTP-Referer': 'https://infinite-terror-studio.app',
              'X-Title': 'Infinite Terror Studio',
            },
            body: JSON.stringify(buildPayload(false, retryMaxTokens)),
          });

          if (retryResponse.ok) {
            const retryData = (await retryResponse.json()) as any;
            const retryRes = extractChoiceContent(retryData?.choices?.[0]);
            if (retryRes) {
              resText = retryRes;
            }
          }
        }

        if (resText) {
          return resText;
        }

        const finalFinishReason = data?.choices?.[0]?.finish_reason || finishReason;
        throw new Error(`OpenRouter (${targetModel}) trả về phản hồi rỗng (finish_reason: ${finalFinishReason || 'unknown'}).`);
      } catch (err: any) {
        console.error(`[callAIProvider] Lỗi OpenRouter (${targetModel}) khi sử dụng key thứ ${keyIdx + 1}/${openrouterKeys.length}:`, err?.message || err);
        lastError = err;
        if (keyIdx === openrouterKeys.length - 1) {
          throw err;
        }
      }
    }
    throw lastError || new Error(`Không thể kết nối OpenRouter với model "${targetModel}".`);
  } else if (normProvider === 'cerebras' || normProvider === 'llama-cerebras') {
    const cerebrasKeys = cleanKey
      .split(/[,\;\n\r]+/)
      .map((k) => k.replace(/[\r\n\t]/g, '').trim())
      .filter((k) => k.length > 0);
    if (cerebrasKeys.length === 0) {
      throw new Error('Không tìm thấy API key Cerebras (Llama 3.3 70B) hợp lệ.');
    }

    let targetModel = (activeModelId || 'llama-3.3-70b').trim();
    if (targetModel === 'llama3.3-70b' || targetModel.includes('3.3')) {
      targetModel = 'llama-3.3-70b';
    } else if (targetModel === 'llama3.1-70b' || targetModel.includes('3.1-70b')) {
      targetModel = 'llama-3.1-70b';
    } else if (targetModel === 'llama3.1-8b' || targetModel.includes('8b')) {
      targetModel = 'llama3.1-8b';
    }
    const messages: any[] = [];
    if (effectiveSystemInstruction) {
      messages.push({ role: 'system', content: effectiveSystemInstruction });
    }
    messages.push({ role: 'user', content: prompt });

    let lastError: Error | null = null;
    for (let keyIdx = 0; keyIdx < cerebrasKeys.length; keyIdx++) {
      const currentKey = cerebrasKeys[keyIdx];
      try {
        const response = await fetch('https://api.cerebras.ai/v1/chat/completions', {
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
          throw new Error(`Cerebras Llama 3.3 70B (${targetModel}) lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`);
        }

        const data = (await response.json()) as any;
        const resText = data?.choices?.[0]?.message?.content || '';
        return resText;
      } catch (err: any) {
        console.error(`[callAIProvider] Lỗi Cerebras Llama 3.3 70B key thứ ${keyIdx + 1}/${cerebrasKeys.length}:`, err?.message || err);
        lastError = err;
      }
    }
    throw lastError || new Error(`Không thể kết nối Cerebras với model "${targetModel}".`);
  } else {
    throw new Error(`Provider "${normProvider}" chưa được hỗ trợ.`);
  }
}
