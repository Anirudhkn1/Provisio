// Small Gemini REST helper shared by the API routes. The key only ever lives on the server.
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

// If one model is busy or over its limit, the next one is tried.
export const MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-flash-latest'];

// kind: 'config' | 'quota' | 'busy' | 'key' | 'bad' | 'input'
export class ApiError extends Error {
  constructor(message, status = 502, kind = 'busy') {
    super(message);
    this.status = status;
    this.kind = kind;
  }
}

export async function generate(body, { models = MODELS, timeoutMs = 30000, stopOnQuota = false } = {}) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ApiError('The server has no GEMINI_API_KEY. Add it in the Vercel project settings, or in the .env file when running locally.', 500, 'config');

  const payload = JSON.stringify(body);
  let problem = new ApiError('The AI service did not answer. Try again in a moment.');
  for (const model of [...new Set([process.env.GEMINI_MODEL, ...models].filter(Boolean))]) {
    let res, json;
    try {
      res = await fetch(`${BASE}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: payload,
        signal: AbortSignal.timeout(timeoutMs),
      });
      json = await res.json();
    } catch (e) {
      problem = new ApiError(e.name === 'TimeoutError' ? 'The AI took too long. Try again.' : 'Cannot reach Google right now. Try again.', 504);
      continue;
    }
    if (res.ok) return { json, model };

    const message = json?.error?.message || '';
    console.log(`gemini ${model}: ${res.status} ${json?.error?.status || ''}`);
    if (res.status === 429) {
      problem = new ApiError('The free limit of the Gemini API key is used up for now. Wait a minute and try again.', 429, 'quota');
      if (stopOnQuota) throw problem;
    } else if (res.status >= 500) {
      problem = new ApiError('Google’s model is busy. Try again in a moment.', 503, 'busy');
    } else if (res.status === 404) {
      continue; // model retired or not offered to this key: try the next one
    } else if ([401, 403].includes(res.status) || /api key/i.test(message)) {
      throw new ApiError('Google did not accept the Gemini API key.', 502, 'key');
    } else {
      throw new ApiError('Google rejected the request.', 502, 'bad');
    }
  }
  throw problem;
}

export const textOf = (json) =>
  (json.candidates?.[0]?.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();
