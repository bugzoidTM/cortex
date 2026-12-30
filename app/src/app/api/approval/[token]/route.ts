import { apiError } from "@/lib/api-errors";
import { findClientLink } from "@/lib/clients";
import { decidePost } from "@/lib/editorial";
import { checkRateLimit, getClientIp, ipRateLimitKey } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// Rota pública: quem tem o link decide. Só alcança os posts daquela pauta.
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    await checkRateLimit({ key: ipRateLimitKey("approval", getClientIp(request)), action: "approval", limit: 60, windowSeconds: 60 * 60 });
    const link = await findClientLink((await params).token, "approval");
    if (!link) return Response.json({ ok: false, error: "link_invalido" }, { status: 404 });
    await decidePost(link, await request.json().catch(() => null));
    return Response.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
