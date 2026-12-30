import { assertTenantAccess } from "@/lib/access";
import { apiError } from "@/lib/api-errors";
import { requireCurrentSession } from "@/lib/auth";
import { createClientLink } from "@/lib/clients";
import { retryPlan, sendPlan } from "@/lib/editorial";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// action "send": mostra ao cliente os posts prontos. O link já enviado continua valendo;
// só nasce outro se não houver um válido ou se o operador pedir (newLink).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireCurrentSession();
    const { id } = await params;
    const body = await request.json().catch(() => null);
    if (body?.action === "retry") {
      await assertTenantAccess(session.tenantId, { needsAi: true });
      await retryPlan(session.tenantId, id);
      return Response.json({ ok: true });
    }
    if (body?.action !== "send") return Response.json({ ok: false, error: "invalid_input" }, { status: 400 });
    const sent = await sendPlan(session.tenantId, id);
    const active = await prisma.clientLink.findFirst({ where: { tenantId: session.tenantId, planId: id, kind: "approval", revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } });
    const url = !active || body.newLink === true ? await createClientLink(session.tenantId, session.userId, "approval", id) : null;
    return Response.json({ ok: true, sent, url });
  } catch (error) {
    return apiError(error);
  }
}
