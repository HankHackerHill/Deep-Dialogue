// Deletes the account of the signed-in user who calls it, and with it their encrypted vault
// (the vaults table cascades on the user). The admin key never leaves this function.
//
// verify_jwt is off so the browser's CORS preflight can reach it; the function checks the
// caller itself by asking the auth server who the bearer token belongs to.

const SITE = "https://hankhackerhill.github.io";
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?$/;

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = origin !== null && (origin === SITE || LOCAL.test(origin));
  return {
    "Access-Control-Allow-Origin": allowed ? origin : SITE,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin",
  };
}

function adminKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    return keys.default ?? Object.values(keys)[0] ?? "";
  } catch {
    return "";
  }
}

function keyHeaders(key: string): Record<string, string> {
  // New-style secret keys go in the apikey header only; legacy keys are JWTs and go in both.
  return key.startsWith("sb_secret_") ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` };
}

Deno.serve(async (req: Request) => {
  const headers = { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply(405, { error: "Use POST." });

  const auth = req.headers.get("authorization") ?? "";
  if (!/^Bearer [A-Za-z0-9._-]{20,4096}$/.test(auth)) return reply(401, { error: "Sign in first." });

  const url = Deno.env.get("SUPABASE_URL");
  const key = adminKey();
  if (!url || !key) return reply(500, { error: "The service is not configured." });

  try {
    // The auth server rejects expired, revoked or forged tokens here.
    const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? key, Authorization: auth } });
    if (!who.ok) return reply(401, { error: "Sign in again, then try once more." });
    const user = await who.json().catch(() => null);
    const id = typeof user?.id === "string" ? user.id : "";
    if (!/^[0-9a-f-]{36}$/.test(id)) return reply(401, { error: "Sign in again, then try once more." });

    const gone = await fetch(`${url}/auth/v1/admin/users/${id}`, { method: "DELETE", headers: keyHeaders(key) });
    if (!gone.ok) return reply(502, { error: "The account could not be deleted. Try again later." });
    return reply(200, { deleted: true });
  } catch {
    // A network failure still answers with CORS headers, so the browser can show the message.
    return reply(502, { error: "The account service could not be reached. Try again later." });
  }
});
