import { apiError } from "@/lib/api-errors";
import { requireCurrentSession } from "@/lib/auth";
import { saveClientProfile } from "@/lib/clients";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireCurrentSession();
    return Response.json({ ok: true, profile: await prisma.clientProfile.findUnique({ where: { tenantId: session.tenantId } }) });
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireCurrentSession();
    await saveClientProfile(session.tenantId, await request.json().catch(() => null));
    return Response.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
