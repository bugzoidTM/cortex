import { apiError } from "@/lib/api-errors";
import { requireCurrentSession, setActiveTenant } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await requireCurrentSession();
    const body = await request.json().catch(() => null);
    const changed = typeof body?.id === "string" && (await setActiveTenant(session.userId, body.id));
    return changed ? Response.json({ ok: true }) : Response.json({ ok: false, error: "conta_nao_encontrada" }, { status: 404 });
  } catch (error) {
    return apiError(error);
  }
}
