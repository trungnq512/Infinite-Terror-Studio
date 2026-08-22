# Infinite Terror Studio

Angular-based narrative simulation app powered by Gemini AI.

## Development

```bash
npm install
npm run dev       # start dev server
npm run build     # production build
npm run lint      # typecheck
npm run test      # unit tests
```

## Deploying to Vercel

### Environment Variables

Add the following in **Vercel Project Settings → Environment Variables**:

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Google AI Studio API key. Used **only** on the server — never exposed to the browser. Obtain yours at https://aistudio.google.com/app/apikey. |

> ⚠️ Without `GEMINI_API_KEY`, the `GET /api/settings/providers/gemini/models` endpoint returns HTTP 503.

### API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/settings/providers/gemini/models` | Lists Gemini models that support `generateContent`. |
