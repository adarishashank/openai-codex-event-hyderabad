import { env } from "cloudflare:workers";
import { analyzeWithOpenAI, inputSchema } from "@/lib/analyzer";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

export function GET() {
  return Response.json({ configured: Boolean(env.OPENAI_API_KEY), model: env.OPENAI_MODEL || "gpt-5.4-mini" }, { headers });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return Response.json({ error: "Use Ripple from its own website." }, { status: 403, headers });
  if (!request.headers.get("content-type")?.includes("application/json")) return Response.json({ error: "Send a JSON request." }, { status: 415, headers });
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > 400_000) return Response.json({ error: "This bundle is too large. Use fewer or smaller files." }, { status: 413, headers });
    let input: unknown;
    try { input = JSON.parse(raw); } catch { return Response.json({ error: "The analysis request is not valid JSON." }, { status: 400, headers }); }
    if (!inputSchema.safeParse(input).success) return Response.json({ error: "Add 1–12 text files and a change request of up to 4,000 characters." }, { status: 400, headers });
    const userKey = request.headers.get("X-Ripple-Key")?.trim();
    if (userKey && (!userKey.startsWith("sk-") || userKey.length > 500)) return Response.json({ error: "That API key format is not valid." }, { status: 400, headers });
    const result = await analyzeWithOpenAI(input, userKey || env.OPENAI_API_KEY || "", env.OPENAI_MODEL || "gpt-5.4-mini");
    return Response.json(result, { headers });
  } catch (error) {
    const message = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError") ? "Analysis timed out. Try a smaller bundle." : error instanceof Error ? error.message : "Analysis failed. Please try again.";
    return Response.json({ error: message }, { status: 422, headers });
  }
}
