import { ApiError, generate, textOf } from './_lib/gemini.js';
import { guard } from './_lib/guard.js';
import { buildSystemPrompt } from './_lib/prompt.js';
import { holidaysFrom, todayIST, weatherFor } from './_lib/signals.js';

// Google Search grounding needs a paid Gemini plan on many keys. When it is refused we stop trying for a while.
let searchBlockedUntil = 0;
const searchWanted = () => process.env.GEMINI_SEARCH !== 'off' && Date.now() > searchBlockedUntil;

const orderTool = (names) => ({
  functionDeclarations: [{
    name: 'suggest_order_change',
    description: 'Suggest changing the quantity of one product in today\'s order list. Only shows the owner a button; nothing changes until they press it.',
    parameters: {
      type: 'OBJECT',
      properties: {
        product: { type: 'STRING', enum: names },
        change_units: { type: 'INTEGER', description: 'Packs to add (positive) or remove (negative), in steps of 6' },
        reason: { type: 'STRING', description: 'One short sentence' },
      },
      required: ['product', 'change_units', 'reason'],
    },
  }],
});

function readInput(body) {
  const { shop, products, area, messages } = body;
  if (typeof shop !== 'string' || shop.length > 14000) throw new ApiError('Bad request.', 400, 'input');
  if (!Array.isArray(products) || !products.length || products.length > 200) throw new ApiError('Bad request.', 400, 'input');
  if (!Array.isArray(messages)) throw new ApiError('Bad request.', 400, 'input');

  const contents = [];
  for (const m of messages.slice(-12)) {
    const role = m?.role === 'user' ? 'user' : 'model', text = String(m?.text || '').slice(0, 1500);
    if (!text || (!contents.length && role !== 'user')) continue;
    const last = contents[contents.length - 1];
    if (last && last.role === role) last.parts.push({ text }); else contents.push({ role, parts: [{ text }] });
  }
  if (!contents.length || contents[contents.length - 1].role !== 'user') throw new ApiError('Type a question first.', 400, 'input');
  return { shop, names: products.map((p) => String(p).slice(0, 80)), area: String(area || '').slice(0, 80), contents };
}

export default async function handler(req, res) {
  if (!guard(req, res, { name: 'chat', limit: 12 })) return;
  try {
    const { shop, names, area, contents } = readInput(req.body);
    const today = todayIST();
    const [weather, holidays] = await Promise.all([weatherFor(area), holidaysFrom(today)]);

    const request = (search) => ({
      systemInstruction: { parts: [{ text: buildSystemPrompt({ today, area, shop, weather, holidays, search }) }] },
      contents,
      tools: search ? [{ googleSearch: {} }, orderTool(names)] : [orderTool(names)],
      ...(search ? { toolConfig: { includeServerSideToolInvocations: true } } : {}),
      generationConfig: { temperature: 0.4, maxOutputTokens: 1200 },
    });

    let result, searched = false;
    if (searchWanted()) {
      try {
        result = await generate(request(true), { stopOnQuota: true, models: ['gemini-3.5-flash-lite', 'gemini-flash-latest'] });
        searched = true;
      } catch (e) {
        if (e.kind === 'key' || e.kind === 'config') throw e;
        if (e.kind === 'quota' || e.kind === 'bad') searchBlockedUntil = Date.now() + 30 * 60_000;
      }
    }
    if (!result) result = await generate(request(false));

    const cand = result.json.candidates?.[0];
    const reply = textOf(result.json);
    const actions = (cand?.content?.parts || [])
      .map((p) => p.functionCall)
      .filter((c) => c?.name === 'suggest_order_change')
      .map((c) => c.args || {})
      .filter((a) => names.includes(a.product) && Number.isInteger(a.change_units) && a.change_units !== 0 && Math.abs(a.change_units) <= 500)
      .slice(0, 5)
      .map((a) => ({ product: a.product, change: a.change_units, reason: String(a.reason || '').slice(0, 160) }));
    const sources = (cand?.groundingMetadata?.groundingChunks || [])
      .map((c) => c.web)
      .filter((w) => w?.uri?.startsWith('https://'))
      .slice(0, 5)
      .map((w) => ({ title: String(w.title || 'Source').slice(0, 80), url: w.uri }));

    if (!reply && !actions.length) throw new ApiError('The advisor could not answer that. Try asking in a different way.', 502, 'bad');
    res.status(200).json({
      reply: reply || 'Here is what I suggest:',
      actions,
      sources,
      signals: { weather: !!weather, calendar: !!holidays, web: searched },
    });
  } catch (e) {
    if (!(e instanceof ApiError)) console.error(e);
    res.status(e.status || 500).json({ error: e instanceof ApiError ? e.message : 'Something went wrong.' });
  }
}
