import type { Metadata } from "next";
import { ClientShell } from "../../components/client-shell";

export const metadata: Metadata = { title: "Conexão com o LinkedIn", robots: { index: false, follow: false } };

const RESULTS: Record<string, { title: string; text: string }> = {
  ok: { title: "LinkedIn conectado", text: "Pronto. Os posts que você aprovar saem nas datas combinadas. Pode fechar esta página." },
  negado: { title: "Nada foi conectado", text: "Você cancelou a autorização no LinkedIn. Se mudar de ideia, abra de novo o link que recebeu." },
  erro: { title: "Não foi possível conectar", text: "Abra de novo o link que recebeu, no mesmo aparelho e navegador. Se continuar, peça um link novo a quem enviou." },
};

export default async function ConnectedPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const result = RESULTS[(await searchParams).r ?? ""] ?? RESULTS.erro;
  return <ClientShell title={result.title}><p>{result.text}</p></ClientShell>;
}
