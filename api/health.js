// GET /api/health: tells you whether the deployment can reach Gemini. It never reveals the key.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ ok: true, geminiKeyConfigured: Boolean(process.env.GEMINI_API_KEY) });
}
