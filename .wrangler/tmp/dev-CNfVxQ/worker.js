var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.ts
var MODEL = "gemini-3.5-flash-lite";
var RATIOS = ["", "1:1", "16:9", "9:16", "4:3", "3:4"];
var PROMPT = `You pick palettes for grainy gradient backgrounds. Use the request and any reference images.
colours: exactly 4 six-digit hex codes without "#". The first is the base colour that covers most of the canvas, then three accents.
named: hex codes (no "#") for colours the user explicitly named, else empty. only: true if the user limits the palette to those colours.
warp: 0.5-1.8. soft: 0.2-0.8. grain: 0.05-0.18.
ratio: one of 1:1, 16:9, 9:16, 4:3, 3:4 if the use implies it, else empty.
reading: one short sentence on how you read the request.`;
var S = { type: "STRING" };
var N = { type: "NUMBER" };
var LIST = { type: "ARRAY", items: S };
var SCHEMA = {
  type: "OBJECT",
  properties: { colours: LIST, named: LIST, only: { type: "BOOLEAN" }, warp: N, soft: N, grain: N, ratio: S, reading: S },
  required: ["colours", "named", "only", "warp", "soft", "grain", "ratio", "reading"]
};
var fail = /* @__PURE__ */ __name((error, status) => Response.json({ error }, { status }), "fail");
var hexes = /* @__PURE__ */ __name((v) => (Array.isArray(v) ? v : []).map((x) => String(x).replace("#", "").toLowerCase()).filter((x) => /^[0-9a-f]{6}$/.test(x)).slice(0, 4), "hexes");
var clamp = /* @__PURE__ */ __name((v, lo, hi, d) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d, "clamp");
var worker_default = {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === "/api/status") {
      const ok = !!env.GEMINI_API_KEY && await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}`, { headers: { "x-goog-api-key": env.GEMINI_API_KEY } }).then((r) => r.ok, () => false);
      return Response.json({ ok });
    }
    if (path !== "/api/match") return fail("Not found", 404);
    if (req.method !== "POST") return fail("Use POST", 405);
    if (!env.GEMINI_API_KEY) return fail("GEMINI_API_KEY is not set", 500);
    if (env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get("cf-connecting-ip") || "local" })).success)
      return fail("Too many requests, wait a minute", 429);
    const raw = await req.text();
    if (raw.length > 4e6) return fail("Images are too large", 413);
    let text = "", images = [];
    try {
      const b = JSON.parse(raw);
      text = String(b.text || "").slice(0, 1e3);
      images = (Array.isArray(b.images) ? b.images : []).filter((x) => typeof x === "string").slice(0, 4);
    } catch {
      return fail("Bad request", 400);
    }
    if (!text && !images.length) return fail("Describe what you want", 400);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: PROMPT }] },
          contents: [{ role: "user", parts: [{ text: text || "Match these images." }, ...images.map((data) => ({ inlineData: { mimeType: "image/jpeg", data } }))] }],
          generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA }
        })
      });
      if (!r.ok) {
        console.log(r.status, await r.text());
        return fail(`Gemini error ${r.status}`, r.status === 429 || r.status === 503 ? r.status : 502);
      }
      const out = await r.json();
      const d = JSON.parse(out.candidates[0].content.parts.map((p) => p.text || "").join(""));
      const colours = hexes(d.colours);
      if (colours.length < 4) return fail("Gemini returned an incomplete palette", 502);
      return Response.json({
        colours,
        named: hexes(d.named),
        only: d.only === true,
        warp: clamp(d.warp, 0.5, 1.8, 1),
        soft: clamp(d.soft, 0.2, 0.8, 0.5),
        grain: clamp(d.grain, 0.05, 0.18, 0.11),
        ratio: RATIOS.includes(d.ratio) ? d.ratio : "",
        reading: String(d.reading || "")
      });
    } catch (e) {
      console.log(e);
      return fail("Could not read a reply from Gemini", 502);
    }
  }
};

// C:/Users/Harman/AppData/Local/npm-cache/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// C:/Users/Harman/AppData/Local/npm-cache/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-PVZ6YT/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// C:/Users/Harman/AppData/Local/npm-cache/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-PVZ6YT/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=worker.js.map
