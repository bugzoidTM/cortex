import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { apiError } from "@/lib/api-errors";
import { CLIENT_CONNECT_COOKIE, findClientLink } from "@/lib/clients";
import { signState } from "@/lib/crypto";
import { buildAuthorizationUrl, isLinkedInConfigured } from "@/lib/linkedin";
import { checkRateLimit, getClientIp, ipRateLimitKey } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// O cliente autoriza sem ter conta aqui. O state assinado leva o link; o cookie prende a
// volta ao mesmo navegador que começou.
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    await checkRateLimit({ key: ipRateLimitKey("client_connect", getClientIp(request)), action: "client_connect", limit: 20, windowSeconds: 60 * 60 });
    const link = await findClientLink((await params).token, "connect");
    if (!link) return Response.json({ ok: false, error: "link_invalido" }, { status: 404 });
    if (!isLinkedInConfigured()) return Response.json({ ok: false, error: "linkedin_not_configured" }, { status: 503 });
    const nonce = randomBytes(16).toString("hex");
    (await cookies()).set(CLIENT_CONNECT_COOKIE, nonce, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/social/linkedin", maxAge: 600 });
    return new Response(null, { status: 302, headers: { location: buildAuthorizationUrl(signState({ linkId: link.id, nonce, ts: Date.now() })) } });
  } catch (error) {
    return apiError(error);
  }
}
