import { apiError } from "@/lib/api-errors";
import { requireCurrentSession } from "@/lib/auth";
import { storeMediaAsset } from "@/lib/media";
import { normalizeLogo } from "@/lib/post-art";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const session = await requireCurrentSession();
    const profile = await prisma.clientProfile.findUnique({ where: { tenantId: session.tenantId } });
    if (!profile) return Response.json({ ok: false, error: "sem_perfil" }, { status: 409 });
    const file = (await request.formData()).get("logo");
    if (!(file instanceof File) || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) return Response.json({ ok: false, error: "logo_formato" }, { status: 400 });
    if (file.size > MAX_BYTES) return Response.json({ ok: false, error: "image_too_large" }, { status: 400 });
    const png = await normalizeLogo(await file.arrayBuffer()).catch(() => null);
    if (!png) return Response.json({ ok: false, error: "logo_formato" }, { status: 400 });
    const logoAssetId = await storeMediaAsset(session.tenantId, png, "image/png", true);
    await prisma.clientProfile.update({ where: { tenantId: session.tenantId }, data: { logoAssetId } });
    if (profile.logoAssetId) await prisma.mediaAsset.updateMany({ where: { id: profile.logoAssetId, tenantId: session.tenantId }, data: { keep: false } });
    return Response.json({ ok: true, logoAssetId }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
