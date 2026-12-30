import type { Metadata } from "next";
import { findClientLink } from "@/lib/clients";
import { ClientShell } from "../../components/client-shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Conectar o LinkedIn", description: "Autorize a publicação dos posts que você aprovar.", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function ConnectPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = await findClientLink(token, "connect");
  if (!link) {
    return (
      <ClientShell title="Este link não vale mais">
        <p>Ele venceu ou já foi usado. Se o seu LinkedIn ainda não está conectado, peça outro a quem enviou este.</p>
      </ClientShell>
    );
  }
  return (
    <ClientShell title="Conecte seu LinkedIn" eyebrow={link.tenant.clientProfile?.professionalName ?? link.tenant.name}>
      <p>Você entra no site do próprio LinkedIn e autoriza. Não vemos sua senha.</p>
      <ul className="my-5 list-disc space-y-2 pl-6">
        <li>Só publicamos os posts que você aprovar, nas datas combinadas.</li>
        <li>Não lemos suas mensagens nem falamos com seus contatos.</li>
        <li>A autorização vale cerca de 60 dias, e você pode cancelar quando quiser nas configurações do LinkedIn.</li>
      </ul>
      {/* Navegação completa: a resposta é um redirecionamento para outro site. */}
      <a href={`/api/client-connect/${token}`} className="inline-flex min-h-12 items-center rounded-lg bg-[#0A66C2] px-6 font-semibold text-white">Continuar no LinkedIn</a>
    </ClientShell>
  );
}
