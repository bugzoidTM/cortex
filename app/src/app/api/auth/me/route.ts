import { getCurrentSession, isSuperuserEmail } from "@/lib/auth";
import { OPERATOR_ROLE } from "@/lib/clients";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession();

  if (!session) {
    return Response.json({ ok: false, authenticated: false }, { status: 401 });
  }

  return Response.json({
    ok: true,
    authenticated: true,
    user: { id: session.userId, email: session.email, name: session.name },
    tenantId: session.tenantId,
    tenantName: session.tenantName,
    role: session.role,
    managed: session.role === OPERATOR_ROLE,
    canManageClients: isSuperuserEmail(session.email),
  });
}
