import { apiError } from "@/lib/api-errors";
import { requireCurrentSession, requireSuperuserSession, setActiveTenant } from "@/lib/auth";
import { createManagedClient, listAccounts } from "@/lib/clients";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireCurrentSession();
    return Response.json({ ok: true, activeId: session.tenantId, accounts: await listAccounts(session.userId) });
  } catch (error) {
    return apiError(error);
  }
}

// Só a equipe cria cliente atendido; o autoatendimento segue pelo cadastro e pelo checkout.
export async function POST(request: Request) {
  try {
    const session = await requireSuperuserSession();
    const tenant = await createManagedClient(session.userId, await request.json().catch(() => null));
    await setActiveTenant(session.userId, tenant.id);
    return Response.json({ ok: true, id: tenant.id }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
