// POST /api/match: asks Gemini for a palette. Static files are served from dist/ by Cloudflare.
const MODEL = 'gemini-3.5-flash-lite';
const RATIOS = ['', '1:1', '16:9', '9:16', '4:3', '3:4'];

const PROMPT = `You pick palettes for grainy gradient backgrounds. Use the request and any reference images.
colours: exactly 4 six-digit hex codes without "#". The first is the base colour that covers most of the canvas, then three accents.
named: hex codes (no "#") for colours the user explicitly named, else empty. only: true if the user limits the palette to those colours.
warp: 0.5-1.8. soft: 0.2-0.8. grain: 0.05-0.18.
ratio: one of 1:1, 16:9, 9:16, 4:3, 3:4 if the use implies it, else empty.
reading: one short sentence on how you read the request.`;

const S = { type: 'STRING' }, N = { type: 'NUMBER' }, LIST = { type: 'ARRAY', items: S };
const SCHEMA = {
  type: 'OBJECT',
  properties: { colours: LIST, named: LIST, only: { type: 'BOOLEAN' }, warp: N, soft: N, grain: N, ratio: S, reading: S },
  required: ['colours', 'named', 'only', 'warp', 'soft', 'grain', 'ratio', 'reading'],
};

type Env = { GEMINI_API_KEY?: string; LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> } };

const fail = (error: string, status: number) => Response.json({ error }, { status });
const hexes = (v: unknown) => (Array.isArray(v) ? v : []).map(x => String(x).replace('#', '').toLowerCase()).filter(x => /^[0-9a-f]{6}$/.test(x)).slice(0, 4);
const clamp = (v: unknown, lo: number, hi: number, d: number) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v as number)) : d;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const path = new URL(req.url).pathname;
    // The app asks this before a search. Reading the model's info checks the key without using generation quota.
    if (path === '/api/status') {
      const ok = !!env.GEMINI_API_KEY && await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}`, { headers: { 'x-goog-api-key': env.GEMINI_API_KEY } }).then(r => r.ok, () => false);
      return Response.json({ ok });
    }
    if (path !== '/api/match') return fail('Not found', 404);
    if (req.method !== 'POST') return fail('Use POST', 405);
    if (!env.GEMINI_API_KEY) return fail('GEMINI_API_KEY is not set', 500);
    if (env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || 'local' })).success)
      return fail('Too many requests, wait a minute', 429);

    const raw = await req.text();
    if (raw.length > 4_000_000) return fail('Images are too large', 413);
    let text = '', images: string[] = [];
    try {
      const b = JSON.parse(raw);
      text = String(b.text || '').slice(0, 1000);
      images = (Array.isArray(b.images) ? b.images : []).filter((x: unknown) => typeof x === 'string').slice(0, 4);
    } catch { return fail('Bad request', 400); }
    if (!text && !images.length) return fail('Describe what you want', 400);

    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: PROMPT }] },
          contents: [{ role: 'user', parts: [{ text: text || 'Match these images.' }, ...images.map(data => ({ inlineData: { mimeType: 'image/jpeg', data } }))] }],
          generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA },
        }),
      });
      if (!r.ok) {
        console.log(r.status, await r.text());
        return fail(`Gemini error ${r.status}`, r.status === 429 || r.status === 503 ? r.status : 502);
      }
      const out = await r.json() as any;
      const d = JSON.parse(out.candidates[0].content.parts.map((p: any) => p.text || '').join(''));
      const colours = hexes(d.colours);
      if (colours.length < 4) return fail('Gemini returned an incomplete palette', 502);
      return Response.json({
        colours, named: hexes(d.named), only: d.only === true,
        warp: clamp(d.warp, .5, 1.8, 1), soft: clamp(d.soft, .2, .8, .5), grain: clamp(d.grain, .05, .18, .11),
        ratio: RATIOS.includes(d.ratio) ? d.ratio : '', reading: String(d.reading || ''),
      });
    } catch (e) {
      console.log(e);
      return fail('Could not read a reply from Gemini', 502);
    }
  },
};
