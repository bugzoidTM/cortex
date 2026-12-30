import { assertTenantAccess } from "@/lib/access";
import { apiError } from "@/lib/api-errors";
import { requireCurrentSession } from "@/lib/auth";
import { discardPost, editPost, releasePost, rewritePost } from "@/lib/editorial";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireCurrentSession();
    const { id } = await params;
    const body = await request.json().catch(() => null);
    if (body?.action === "edit" || body?.action === "rewrite") await assertTenantAccess(session.tenantId, { needsAi: true });
    if (body?.action === "edit") await editPost(session.tenantId, id, body);
    else if (body?.action === "rewrite") await rewritePost(session.tenantId, id);
    else if (body?.action === "release") await releasePost(session.tenantId, id, session.name || session.email, String(body.note ?? ""));
    else if (body?.action === "discard") await discardPost(session.tenantId, id);
    else return Response.json({ ok: false, error: "invalid_input" }, { status: 400 });
    return Response.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
