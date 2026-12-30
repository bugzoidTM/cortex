import { apiError } from "@/lib/api-errors";
import { requireCurrentSession } from "@/lib/auth";
import { clientProfileSchema } from "@/lib/clients";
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
    const data = clientProfileSchema.parse(await request.json().catch(() => null));
    const updated = await prisma.clientProfile.updateMany({ where: { tenantId: session.tenantId }, data });
    if (!updated.count) return Response.json({ ok: false, error: "sem_perfil" }, { status: 409 });
    return Response.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
