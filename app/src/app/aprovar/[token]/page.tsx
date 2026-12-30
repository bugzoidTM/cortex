import type { Metadata } from "next";
import { findClientLink } from "@/lib/clients";
import { prisma } from "@/lib/prisma";
import { ClientShell } from "../../components/client-shell";
import { ApprovalList, ApprovalPost } from "./approval-list";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Aprovar publicações", description: "Leia e aprove suas próximas publicações.", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function ApprovalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = await findClientLink(token, "approval");
  if (!link?.planId) {
    return (
      <ClientShell title="Este link não vale mais">
        <p>Ele venceu ou foi trocado por um mais novo. Peça o link atual a quem enviou este.</p>
      </ClientShell>
    );
  }

  // Só o que o cliente precisa ver: nada de apontamentos internos, custo ou rascunho.
  const rows = await prisma.editorialPost.findMany({
    where: { planId: link.planId, tenantId: link.tenantId, status: { in: ["SENT", "CHANGES", "APPROVED", "SCHEDULED"] } },
    orderBy: { scheduledFor: "asc" },
    select: { id: true, scheduledFor: true, networks: true, linkedinText: true, instagramText: true, mediaAssetId: true, artTitle: true, status: true, contentHash: true, decisions: { where: { action: { in: ["approve", "changes"] } }, orderBy: { createdAt: "desc" }, take: 1, select: { name: true, createdAt: true, comment: true } } },
  });
  const posts: ApprovalPost[] = rows.map(({ decisions, scheduledFor, ...row }) => ({
    ...row,
    scheduledFor: scheduledFor.toISOString(),
    decision: row.status !== "SENT" && decisions[0] ? { ...decisions[0], createdAt: decisions[0].createdAt.toISOString() } : null,
  }));

  return (
    <ClientShell title="Suas próximas publicações" eyebrow={link.tenant.clientProfile?.professionalName ?? link.tenant.name}>
      <p>Leia cada texto e escolha: aprovar ou pedir ajuste. Só o que você aprovar vai ao ar, na data indicada.</p>
      <ApprovalList token={token} posts={posts} />
    </ClientShell>
  );
}
