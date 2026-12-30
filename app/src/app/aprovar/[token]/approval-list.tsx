"use client";

import { useEffect, useState } from "react";
import { friendlyApiError } from "../../components/console-copy";

export type ApprovalPost = {
  id: string;
  scheduledFor: string;
  networks: string[];
  linkedinText: string;
  instagramText: string;
  mediaAssetId: string | null;
  artTitle: string;
  status: string;
  contentHash: string;
  decision: { name: string; createdAt: string; comment: string | null } | null;
};

const NETWORK: Record<string, string> = { linkedin: "LinkedIn", instagram: "Instagram" };
const TZ = "America/Sao_Paulo";
const day = (iso: string) => {
  const label = new Date(iso).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
  return label[0].toUpperCase() + label.slice(1);
};
const hour = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });

export function ApprovalList({ token, posts: initial }: { token: string; posts: ApprovalPost[] }) {
  const [posts, setPosts] = useState(initial);
  const [name, setName] = useState("");
  const waiting = posts.filter((post) => post.status === "SENT").length;

  useEffect(() => {
    const t = window.setTimeout(() => setName(window.localStorage.getItem("cortex-aprovador") ?? ""), 0);
    return () => window.clearTimeout(t);
  }, []);

  function decided(id: string, action: "approve" | "changes", comment: string) {
    window.localStorage.setItem("cortex-aprovador", name.trim());
    setPosts((list) => list.map((post) => (post.id === id ? { ...post, status: action === "approve" ? "APPROVED" : "CHANGES", decision: { name: name.trim(), createdAt: new Date().toISOString(), comment: comment || null } } : post)));
  }

  return (
    <>
      <div className="mt-6 rounded-xl bg-white p-5">
        <label className="block font-semibold" htmlFor="nome">Seu nome</label>
        <input id="nome" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="mt-2 w-full rounded-lg border border-[#A9B6C6] px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FA8]" />
        <p className="mt-2 text-sm text-[#4A5A70]">Fica registrado junto da data de cada decisão.</p>
      </div>
      <p aria-live="polite" className="mt-6 font-semibold">
        {waiting ? `${waiting} de ${posts.length} ${posts.length === 1 ? "publicação aguarda" : "publicações aguardam"} você` : "Tudo respondido. Obrigado."}
      </p>
      <ol className="mt-4 space-y-6">
        {posts.map((post) => (
          <li key={post.id}><PostCard token={token} post={post} name={name} decided={decided} /></li>
        ))}
      </ol>
    </>
  );
}

function PostCard({ token, post, name, decided }: { token: string; post: ApprovalPost; name: string; decided: (id: string, action: "approve" | "changes", comment: string) => void }) {
  const [asking, setAsking] = useState(false);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const texts = post.networks.map((network) => ({ network, text: network === "instagram" ? post.instagramText : post.linkedinText })).filter((item) => item.text);

  async function send(action: "approve" | "changes") {
    if (name.trim().length < 3) {
      setError("Escreva seu nome no início da página antes de responder.");
      return;
    }
    if (action === "changes" && comment.trim().length < 5) {
      setError("Conte o que deve mudar.");
      return;
    }
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/approval/${token}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ postId: post.id, action, name, comment: comment.trim() || undefined, contentHash: post.contentHash }) }).catch(() => null);
    setBusy(false);
    if (response?.ok) return decided(post.id, action, comment.trim());
    setError(response ? friendlyApiError(await response.json().catch(() => null), response.status, "Não foi possível registrar sua resposta") : "Sem conexão. Sua resposta não foi registrada; tente de novo.");
  }

  return (
    <article className="overflow-hidden rounded-xl bg-white">
      <header className="px-5 pb-4 pt-5">
        <h2 className="text-xl font-bold leading-snug">{day(post.scheduledFor)}, {hour(post.scheduledFor)}</h2>
        <p className="text-[15px] text-[#4A5A70]">{post.networks.map((network) => NETWORK[network]).join(" e ")}</p>
      </header>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {post.mediaAssetId && <img src={`/api/media/${post.mediaAssetId}`} alt={`Arte com o título: ${post.artTitle}`} width={1080} height={1080} loading="lazy" className="h-auto w-full" />}
      <div className="p-5">
        {texts.map(({ network, text }) => (
          <section key={network} className="mb-6 last:mb-0">
            {texts.length > 1 && <h3 className="mb-2 font-bold">Texto do {NETWORK[network]}</h3>}
            <p className="whitespace-pre-line break-words">{text}</p>
          </section>
        ))}
      </div>
      <footer className="border-t border-[#E3E8EE] p-5">
        {post.status !== "SENT" ? (
          <p className="font-semibold" role="status">
            {post.status === "CHANGES" ? "Ajuste pedido" : "Aprovado"}
            {post.decision && ` por ${post.decision.name}, ${new Date(post.decision.createdAt).toLocaleDateString("pt-BR", { timeZone: TZ })}`}
            {post.status === "CHANGES" && post.decision?.comment && <span className="mt-1 block font-normal text-[#4A5A70]">{post.decision.comment}</span>}
          </p>
        ) : asking ? (
          <>
            <label className="block font-semibold" htmlFor={`ajuste-${post.id}`}>O que deve mudar?</label>
            <textarea id={`ajuste-${post.id}`} autoFocus rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} className="mt-2 w-full rounded-lg border border-[#A9B6C6] px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FA8]" />
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" disabled={busy} onClick={() => send("changes")} className="min-h-12 rounded-lg bg-[#1B2636] px-5 font-semibold text-white disabled:opacity-60">{busy ? "Enviando..." : "Enviar pedido"}</button>
              <button type="button" disabled={busy} onClick={() => setAsking(false)} className="min-h-12 px-3 font-semibold underline">Voltar</button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={() => send("approve")} className="min-h-12 flex-1 rounded-lg bg-[#17663F] px-5 font-semibold text-white disabled:opacity-60">{busy ? "Registrando..." : "Aprovar"}</button>
            <button type="button" disabled={busy} onClick={() => setAsking(true)} className="min-h-12 flex-1 rounded-lg border border-[#8495A9] px-5 font-semibold disabled:opacity-60">Pedir ajuste</button>
          </div>
        )}
        {error && <p role="alert" className="mt-3 text-[#A32020]">{error}</p>}
      </footer>
    </article>
  );
}
