import { apiError } from "@/lib/api-errors";
import { requireCurrentSession } from "@/lib/auth";
import { createClientLink } from "@/lib/clients";
import { isLinkedInConfigured } from "@/lib/linkedin";

export const dynamic = "force-dynamic";

// Link para o próprio cliente autorizar o LinkedIn dele, no aparelho dele.
export async function POST() {
  try {
    const session = await requireCurrentSession();
    if (!isLinkedInConfigured()) return Response.json({ ok: false, error: "linkedin_not_configured" }, { status: 503 });
    return Response.json({ ok: true, url: await createClientLink(session.tenantId, session.userId, "connect") }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
