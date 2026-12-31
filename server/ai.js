import { Problem } from "./sources.js";
import { trim } from "../src/app/domain.js";

// Every provider here speaks the same chat format. The key alone says which
// one it belongs to, so nobody has to choose a model or an address.
const providers = [
  {
    id: "gemini",
    name: "Google Gemini",
    key: /^(?:AIza|AQ\.)[\w.-]{20,}$/,
    base: "https://generativelanguage.googleapis.com/v1beta/openai",
    models: [
      "gemini-flash-lite-latest",
      "gemini-flash-latest",
      "gemini-2.5-flash-lite",
      "gemini-2.5-flash",
    ],
  },
  {
    id: "vercel",
    name: "Vercel AI Gateway",
    key: /^vck_\w{20,}$/,
    base: "https://ai-gateway.vercel.sh/v1",
    models: ["google/gemini-3.1-flash-lite", "google/gemini-2.5-flash-lite"],
  },
  {
    id: "openai",
    name: "OpenAI",
    key: /^sk-[\w-]{20,}$/,
    base: "https://api.openai.com/v1",
    models: ["gpt-5.4-mini", "gpt-5-mini", "gpt-4.1-mini", "gpt-4o-mini"],
  },
];
const byId = (id) => providers.find((p) => p.id === id);

function explain(status, name) {
  if ([400, 401, 403].includes(status))
    return new Problem(name + " didn’t accept this key. Copy it again, or create a new one.", 422);
  if ([402, 429].includes(status))
    return new Problem(name + " has no free requests left right now. Try again later.", 429);
  return new Problem(name + " isn’t answering right now. Try again in a minute.", 502);
}
async function call(provider, key, path, body, { request = fetch, timeout = 25_000 } = {}) {
  let response;
  try {
    response = await request(provider.base + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(timeout),
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw explain(0, provider.name);
  }
  if (!response.ok) {
    await response.body?.cancel?.().catch(() => {});
    throw explain(response.status, provider.name);
  }
  return response.json().catch(() => {
    throw explain(0, provider.name);
  });
}

export async function complete({ provider: id, key, model }, system, input, options) {
  const provider = byId(id);
  if (!provider) throw new Problem("Connect your AI key again.", 422);
  const result = await call(
    provider,
    key,
    "/chat/completions",
    {
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: input },
      ],
    },
    options,
  );
  const text = trim(result?.choices?.[0]?.message?.content);
  if (!text) throw explain(0, provider.name);
  return text;
}

// A key is only saved once it has written something. That proves the key, the
// model and the remaining quota together.
export async function checkKey(value, options) {
  const key = trim(value);
  const provider = providers.find((p) => p.key.test(key));
  if (!provider) throw new Problem("That doesn’t look like a Google Gemini or OpenAI key.", 422);
  const list = await call(provider, key, "/models", undefined, options);
  const offered = new Set((list?.data || []).map((m) => String(m?.id).replace(/^models\//, "")));
  const models = provider.models.filter((m) => offered.has(m));
  let problem = new Problem(provider.name + " offers no supported model for this key.", 422);
  for (const model of models) {
    const connection = { provider: provider.id, name: provider.name, model, key };
    try {
      await complete(connection, "Reply with one word.", "Say ready.", options);
      return connection;
    } catch (error) {
      problem = error;
    }
  }
  throw problem;
}

// The person running UpNext can lend everyone one key. A person's own key
// always comes first.
export function sharedKey(env = process.env) {
  const key = trim(env.UPNEXT_AI_KEY);
  const provider = providers.find((p) => p.key.test(key));
  return provider
    ? {
        provider: provider.id,
        name: provider.name,
        model: trim(env.UPNEXT_AI_MODEL) || provider.models[0],
        key,
        shared: true,
      }
    : null;
}
export const aiFor = (store, owner) => store.connection?.(owner, "ai") || sharedKey();
