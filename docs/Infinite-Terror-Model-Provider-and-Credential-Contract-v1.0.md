# INFINITE TERROR — MODEL PROVIDER & CREDENTIAL CONTRACT v1.0

> Trạng thái: **companion kỹ thuật cho host/BFF**. File này quy định cách chọn model bên ngoài, lưu credential và gọi adapter provider.

- Provider: Google Gemini, OpenAI API, xAI Grok.
- Credential Vault: Secret API keys are kept server-side in BFF and never exposed to the client.
- Execution session: Profiles contain providerId, modelId, latencyMode, intelligenceMode, and masked credential status.
- Vercel deployment: `/api/*` must resolve to serverless handlers before the Angular SPA fallback rewrites `/*` to `index.html`.
- Gemini catalog discovery: `/api/settings/providers/gemini/models` reads `GEMINI_API_KEY` from server environment variables only; the browser must never use that deployment secret directly.
