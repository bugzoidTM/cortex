"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { API_ERROR_MESSAGES, publicationError, PUBLICATION_STATUS_LABELS } from "../components/console-copy";
import { call } from "./api";
import { CopyLink } from "./cliente";
import { Area, Card, CardEyebrow, Field, StatusPill } from "./ui";

type Finding = { level: "vedado" | "conferir"; source: "regra" | "ia"; excerpt: string; reason: string };
type Post = {
  id: string; theme: string; networks: string[]; scheduledFor: string; linkedinText: string; instagramText: string; artTitle: string; mediaAssetId: string | null; status: string; contentHash: string;
  findings: Finding[]; releaseNote: string | null; error: string | null;
  decisions: Array<{ action: string; name: string; comment: string | null; createdAt: string }>;
  publications: Array<{ platform: string; status: string; externalUrl: string | null; error: string | null }>;
};
type Plan = { id: string; startsOn: string; status: string; error: string | null; links: Array<{ expiresAt: string }>; posts: Post[] };

const STATUS: Record<string, string> = {
  WRITING: "Escrevendo", REVIEWING: "Em revisão", BLOCKED: "Conferir", READY: "Pronto para enviar", SENT: "Com o cliente", CHANGES: "Ajuste pedido", APPROVED: "Aprovado", SCHEDULED: "Agendado", FAILED: "Falhou",
  PUBLISHED: "Publicado", NOT_PUBLISHED: "Não publicado", PAUSED: "Pausado",
};
const TONE = (status: string) => (["BLOCKED", "CHANGES", "FAILED", "NOT_PUBLISHED"].includes(status) ? "bad" : ["APPROVED", "SCHEDULED", "PUBLISHED"].includes(status) ? "good" : "wait") as "bad" | "good" | "wait";
// Depois de agendado, o que importa é o que aconteceu em cada rede.
function shownStatus(post: Post) {
  if (isPaused(post)) return "PAUSED";
  if (post.status !== "SCHEDULED") return post.status;
  if (post.publications.some((item) => ["FAILED", "CANCELLED"].includes(item.status))) return "NOT_PUBLISHED";
  return post.publications.length && post.publications.every((item) => item.status === "PUBLISHED") ? "PUBLISHED" : "SCHEDULED";
}
// Sozinho na conta, quem lê é quem aprova: não há etapa "enviar ao cliente".
const labelsFor = (managed: boolean) => (managed ? STATUS : { ...STATUS, READY: "Para aprovar", SENT: "Para aprovar" });
const isPaused = (item: { status: string; error: string | null }) => ["PLANNING", "WRITING", "REVIEWING"].includes(item.status) && item.error !== null && item.error in API_ERROR_MESSAGES;
const NETWORK: Record<string, string> = { linkedin: "LinkedIn", instagram: "Instagram" };
const TZ = "America/Sao_Paulo";
const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: TZ });
const dayOf = (date: string) => date.split("-").reverse().join("/");
// Campo datetime-local sempre em horário de Brasília, qualquer que seja o fuso do computador.
const toLocalField = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3_600_000).toISOString().slice(0, 16);
const fromLocalField = (value: string) => new Date(`${value}:00-03:00`).toISOString();

type Mode = { managed: boolean; goToProfile: () => void };

export function PautaSection({ notify, managed, goToProfile, goToConta, needsKey }: Mode & { notify: (message: string) => void; goToConta: () => void; needsKey: boolean }) {
  const [hasProfile, setHasProfile] = useState(true);
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [link, setLink] = useState<{ planId: string; url: string } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await call<{ plans: Plan[]; hasProfile: boolean }>("/api/editorial");
    if (!result.ok) return;
    setHasProfile(result.data.hasProfile);
    setPlans(result.data.plans);
  }, []);
  const working = plans?.some((plan) => plan.status === "PLANNING" || plan.posts.some((post) => ["WRITING", "REVIEWING"].includes(post.status))) ?? true;
  useEffect(() => {
    const t = window.setTimeout(() => void load(), plans === null ? 0 : working ? 5_000 : 30_000);
    return () => window.clearTimeout(t);
  }, [load, plans, working]);

  async function send(plan: Plan, newLink: boolean) {
    const result = await call<{ sent: number; url: string | null }>(`/api/editorial/plans/${plan.id}`, "POST", { action: "send", newLink }, "Não foi possível enviar");
    if (!result.ok) return notify(result.message);
    if (result.data.url) setLink({ planId: plan.id, url: result.data.url });
    notify(result.data.url ? "Link criado. Copie e envie ao cliente." : "Posts liberados no link que o cliente já tem.");
    await load();
  }

  async function retry(plan: Plan) {
    const result = await call(`/api/editorial/plans/${plan.id}`, "POST", { action: "retry" });
    if (!result.ok) notify(result.message);
    await load();
  }

  if (!plans) return <p className="text-sm text-[#8FA3B8]">Carregando...</p>;
  if (!hasProfile) {
    return (
      <Card className="max-w-2xl">
        <h2 className="text-lg font-bold">Comece pelo seu perfil</h2>
        <p className="mt-2 text-sm text-[#D6D3C4]">Diga sua profissão, suas áreas e os dias de publicação. O Cortex escreve 12 posts com arte, revisa cada um e só publica o que você aprovar.</p>
        <button type="button" onClick={goToProfile} className="mt-5 rounded-full bg-[#F5A623] px-6 py-3 font-black text-[#071120]">Preencher perfil</button>
      </Card>
    );
  }
  return (
    <div className="max-w-5xl space-y-6">
      {needsKey && (
        <p className="rounded-xl bg-[#F5A623]/10 p-4 text-sm">
          No teste de 14 dias, a pauta usa a sua própria chave de IA. <button type="button" onClick={goToConta} className="font-bold text-[#F5A623] underline">Cadastrar chave ou assinar</button>
        </p>
      )}
      {plans.map((plan) => {
        const ready = plan.posts.filter((post) => post.status === "READY").length;
        const pause = [plan, ...plan.posts].find(isPaused)?.error;
        const problems = plan.posts.filter((post) => ["BLOCKED", "CHANGES", "FAILED", "NOT_PUBLISHED"].includes(shownStatus(post))).length;
        return (
          <Card key={plan.id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Pauta a partir de {dayOf(plan.startsOn)}</h2>
                <p className="text-sm text-[#8FA3B8]">
                  {pause ? `Pausada. ${API_ERROR_MESSAGES[pause]}` : plan.status === "PLANNING" ? "Escolhendo os temas. Leva alguns segundos." : plan.status === "FAILED" ? "Não foi possível criar os temas." : `${plan.posts.length} posts${ready ? `, ${ready} ${managed ? "prontos para enviar" : "para aprovar"}` : ""}${problems ? `, ${problems} a resolver` : ""}`}
                </p>
              </div>
              {(plan.status === "FAILED" || pause) && <button type="button" onClick={() => retry(plan)} className="rounded-full bg-[#F5A623] px-5 py-2 text-sm font-black text-[#071120]">{pause ? "Continuar" : "Tentar de novo"}</button>}
              {managed && <div className="flex flex-wrap gap-3">
                {ready > 0 && <button type="button" onClick={() => send(plan, false)} className="rounded-full bg-[#F5A623] px-5 py-2 text-sm font-black text-[#071120]">Enviar {ready} ao cliente</button>}
                {plan.links.length > 0 && <button type="button" onClick={() => send(plan, true)} className="text-sm font-semibold text-[#7DC8F5] underline">Trocar o link</button>}
              </div>}
            </div>
            {link?.planId === plan.id && <CopyLink url={link.url} note="Vale 30 dias." />}
            <ul className="mt-4 divide-y divide-white/10">
              {plan.posts.map((post) => (
                <li key={post.id} className="py-1">
                  <button type="button" aria-expanded={openId === post.id} onClick={() => setOpenId(openId === post.id ? null : post.id)} className="grid w-full gap-1 rounded-lg px-2 py-2.5 text-left hover:bg-white/5 sm:grid-cols-[9.5rem_1fr_auto] sm:items-center sm:gap-4">
                    <span className="text-sm text-[#8FA3B8]">{when(post.scheduledFor)}</span>
                    <span className="font-semibold">{post.theme}</span>
                    <span><StatusPill status={shownStatus(post)} labels={labelsFor(managed)} tone={TONE(shownStatus(post))} /></span>
                  </button>
                  {openId === post.id && <PostEditor key={`${post.id}-${post.status}`} post={post} reload={load} notify={notify} managed={managed} goToProfile={goToProfile} />}
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
      <NewPlan managed={managed} first={plans.length === 0} reload={load} notify={notify} />
    </div>
  );
}

function NewPlan({ managed, first, reload, notify }: { managed: boolean; first: boolean; reload: () => Promise<void>; notify: (message: string) => void }) {
  const [startsOn, setStartsOn] = useState("");
  const [guidance, setGuidance] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await call("/api/editorial", "POST", { startsOn, guidance }, "Não foi possível criar a pauta");
    setBusy(false);
    if (!result.ok) return notify(result.message);
    setGuidance("");
    setStartsOn("");
    notify("Pauta em produção. Os 12 posts aparecem aqui conforme ficam prontos.");
    await reload();
  }

  return (
    <Card>
      <CardEyebrow>{first ? "Primeira pauta" : "Próxima pauta"}</CardEyebrow>
      <p className="mt-2 text-sm text-[#D6D3C4]">{managed ? "São 12 posts, nos dias escolhidos para o cliente. Deixe alguns dias de folga para ele aprovar." : "São 12 posts, nos dias escolhidos no seu perfil. Deixe um ou dois dias de folga para ler e aprovar."}</p>
      <form className="mt-4 space-y-4" onSubmit={submit}>
        <div className="max-w-56"><Field label="Começa em" type="date" value={startsOn} onChange={setStartsOn} /></div>
        <Area label={managed ? "Material do profissional (opcional)" : "Seu material (opcional)"} value={guidance} onChange={setGuidance} rows={4} placeholder={managed ? "Temas que ele quer tratar, dados, leis e prazos já conferidos por ele" : "Temas que você quer tratar, dados, leis e prazos que você já conferiu"} />
        <p className="text-xs text-[#8FA3B8]">Lei, prazo ou número que não estiver aqui segura o post para você conferir.</p>
        <button type="submit" disabled={busy} className="rounded-full bg-[#F5A623] px-6 py-3 font-black text-[#071120] disabled:opacity-60">{busy ? "Criando..." : "Criar pauta"}</button>
      </form>
    </Card>
  );
}

function PostEditor({ post, reload, notify, managed, goToProfile }: Mode & { post: Post; reload: () => Promise<void>; notify: (message: string) => void }) {
  const [linkedinText, setLinkedin] = useState(post.linkedinText);
  const [instagramText, setInstagram] = useState(post.instagramText);
  const [artTitle, setArtTitle] = useState(post.artTitle);
  const [date, setDate] = useState(toLocalField(post.scheduledFor));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const producing = ["WRITING", "REVIEWING"].includes(post.status);
  const out = post.publications.some((item) => ["PUBLISHING", "PUBLISHED"].includes(item.status));
  const releasable = post.status === "BLOCKED" && !post.findings.some((item) => item.source === "regra" && item.level === "vedado");
  const textChanged = linkedinText !== post.linkedinText || instagramText !== post.instagramText || artTitle !== post.artTitle;
  const dateChanged = date !== toLocalField(post.scheduledFor);
  const approvable = !managed && ["READY", "SENT"].includes(post.status);
  const hadApproval = [...(managed ? ["SENT"] : []), "APPROVED", "SCHEDULED"].includes(post.status);

  async function act(body: Record<string, unknown>, done: string) {
    setBusy(true);
    const result = await call(`/api/editorial/posts/${post.id}`, "PATCH", body, "Não foi possível salvar");
    setBusy(false);
    notify(result.ok ? done : result.message);
    await reload();
  }

  if (isPaused(post)) return <p className="px-2 pb-4 text-sm text-[#F5A623]">Pausado. {API_ERROR_MESSAGES[post.error!]}</p>;
  if (producing) return <p className="px-2 pb-4 text-sm text-[#8FA3B8]">{post.status === "WRITING" ? "Escrevendo e revisando o texto." : "Revisando o texto alterado."} Atualiza sozinho.</p>;
  return (
    <div className="grid gap-6 px-2 pb-6 pt-2 lg:grid-cols-[1fr_16rem]">
      <div className="space-y-4">
        {post.status === "FAILED" && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-200">A IA não entregou um texto utilizável em 3 tentativas. Peça para escrever de novo ou escreva abaixo.</p>}
        {post.findings.length > 0 && (
          <section className="rounded-xl bg-red-500/10 p-4 text-sm">
            <h3 className="font-bold text-red-200">{post.releaseNote ? "Liberado após leitura" : "A revisão segurou este post"}</h3>
            <ul className="mt-2 space-y-2">
              {post.findings.map((item, index) => (
                <li key={index}><b>{item.level === "vedado" ? "Vedado" : "Conferir"}:</b> “{item.excerpt}”. <span className="text-[#D6D3C4]">{item.reason}{item.source === "ia" && " (segunda leitura, por IA)"}</span></li>
              ))}
            </ul>
            {post.releaseNote && <p className="mt-3 text-[#D6D3C4]">Motivo: {post.releaseNote}</p>}
            {releasable && (
              <div className="mt-4 space-y-3">
                <Area label="Li e o texto está correto porque" value={note} onChange={setNote} rows={2} />
                <button type="button" disabled={busy || textChanged || note.trim().length < 10} onClick={() => act({ action: "release", note }, "Post liberado. Seu nome e o motivo ficaram registrados.")} className="rounded-full border border-white/30 px-5 py-2 font-bold disabled:opacity-50">Liberar post</button>
              </div>
            )}
          </section>
        )}
        {post.decisions.filter((item) => item.action !== "release").map((item) => (
          <p key={item.createdAt} className="rounded-xl bg-[#071120] p-3 text-sm">
            <b>{item.action === "approve" ? "Aprovado" : "Ajuste pedido"}</b> por {item.name}, {when(item.createdAt)}{item.comment && <span className="mt-1 block text-[#D6D3C4]">{item.comment}</span>}
          </p>
        ))}
        {post.networks.includes("linkedin") && <Area label="Texto do LinkedIn" value={linkedinText} onChange={setLinkedin} rows={12} />}
        {post.networks.includes("instagram") && <Area label="Texto do Instagram" value={instagramText} onChange={setInstagram} rows={8} />}
        <Field label="Frase da arte" value={artTitle} onChange={setArtTitle} minLength={3} />
        <div className="max-w-64"><Field label="Data e hora (Brasília)" type="datetime-local" value={date} onChange={setDate} /></div>
        {post.status === "APPROVED" && new Date(post.scheduledFor).getTime() < openedAt && <p className="text-sm text-[#F5A623]">Aprovado depois da data. Escolha outra para agendar.</p>}
        {textChanged && hadApproval && <p className="text-sm text-[#F5A623]">Ao salvar, o texto volta para a revisão e precisa de nova aprovação{managed ? " do cliente" : ""}.</p>}
        {!out && (
          <div className="flex flex-wrap items-center gap-4">
            {approvable && <button type="button" disabled={busy || textChanged || dateChanged} onClick={() => act({ action: "approve", contentHash: post.contentHash }, "Post aprovado. Sai na data marcada, com o LinkedIn conectado.")} className="rounded-full bg-emerald-400 px-5 py-2 text-sm font-black text-[#071120] disabled:opacity-50">Aprovar post</button>}
            <button type="button" disabled={busy || (!textChanged && !dateChanged) || !date} onClick={() => act({ action: "edit", ...(textChanged && { linkedinText, instagramText, artTitle }), ...(dateChanged && { scheduledFor: fromLocalField(date) }) }, textChanged ? "Salvo. O texto está em revisão." : "Data alterada.")} className="rounded-full bg-[#F5A623] px-5 py-2 text-sm font-black text-[#071120] disabled:opacity-50">Salvar alterações</button>
            <button type="button" disabled={busy} onClick={() => act({ action: "rewrite" }, "Reescrevendo o post.")} className="text-sm font-semibold underline">{post.status === "CHANGES" ? "Reescrever com o pedido do cliente" : "Escrever de novo"}</button>
            <button type="button" disabled={busy} onClick={() => window.confirm("Descartar este post? Ele sai da pauta e da fila.") && act({ action: "discard" }, "Post descartado.")} className="text-sm font-semibold text-red-300 underline">Descartar</button>
          </div>
        )}
      </div>
      <aside className="space-y-3 text-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {post.mediaAssetId && <a href={`/api/media/${post.mediaAssetId}`} download={`arte-${post.id}.jpg`} className="block"><img src={`/api/media/${post.mediaAssetId}`} alt={`Arte: ${post.artTitle}`} width={1080} height={1080} className="h-auto w-full rounded-lg" /><span className="mt-2 block font-semibold text-[#7DC8F5] underline">Baixar arte</span></a>}
        {post.networks.map((network) => {
          const publication = post.publications.find((item) => item.platform === network);
          if (publication) {
            return <p key={network}>{NETWORK[network]}: {(PUBLICATION_STATUS_LABELS[publication.status] ?? publication.status).toLowerCase()}{publication.status === "FAILED" && `, ${publicationError(publication.error)}`} {publication.externalUrl && <a href={publication.externalUrl} target="_blank" rel="noreferrer" className="text-[#7DC8F5] underline">ver</a>}</p>;
          }
          return ["APPROVED", "SCHEDULED"].includes(post.status) ? <p key={network} className="text-[#F5A623]">{network === "linkedin" ? (managed ? "LinkedIn: aguarda o cliente conectar a conta ou uma data futura." : <>LinkedIn: <button type="button" onClick={goToProfile} className="underline">conecte sua conta</button> ou escolha uma data futura.</>) : "Instagram: publique à mão com o texto e a arte."}</p> : null;
        })}
      </aside>
    </div>
  );
}
