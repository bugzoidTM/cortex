import { assertTenantAccess } from "@/lib/access";
import { apiError } from "@/lib/api-errors";
import { requireCurrentSession } from "@/lib/auth";
import { createPlan, listPlans } from "@/lib/editorial";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireCurrentSession();
    const [plans, profile] = await Promise.all([listPlans(session.tenantId), prisma.clientProfile.findUnique({ where: { tenantId: session.tenantId }, select: { tenantId: true } })]);
    return Response.json({ ok: true, plans, hasProfile: Boolean(profile) });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireCurrentSession();
    await assertTenantAccess(session.tenantId, { needsAi: true });
    const plan = await createPlan(session.tenantId, session.userId, await request.json().catch(() => null));
    return Response.json({ ok: true, id: plan.id }, { status: 202 });
  } catch (error) {
    return apiError(error);
  }
}
