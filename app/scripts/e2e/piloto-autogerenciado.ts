/* eslint-disable @typescript-eslint/no-explicit-any -- respostas JSON do próprio teste */
// Modo autogerenciado: cadastro próprio → perfil → pauta → aprovação no painel → publicação.
// Usa o mesmo ambiente do piloto-clientes.ts; rode depois dele, não ao mesmo tempo.
import { prisma } from "../../src/lib/prisma";

const BASE = process.env.CORTEX_PUBLIC_URL ?? "http://localhost:3100";
if (!/^http:\/\/(localhost|127\.0\.0\.1)/.test(BASE) || !/127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) throw new Error("só roda em ambiente local");
let bad = 0;
const ok = (name: string, pass: unknown, extra?: unknown) => {
  if (!pass) bad += 1;
  console.log(`${pass ? "ok  " : "FALHA"} ${name}${pass ? "" : ` → ${JSON.stringify(extra)?.slice(0, 400)}`}`);
};
class Browser {
  jar = new Map<string, string>();
  async r(method: string, path: string, body?: unknown) {
    const response = await fetch(BASE + path, { method, redirect: "manual", headers: { cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "), ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    for (const line of response.headers.getSetCookie()) { const [pair] = line.split(";"); const i = pair.indexOf("="); this.jar.set(pair.slice(0, i), pair.slice(i + 1)); }
    const raw = await response.text();
    let json: any = null; try { json = JSON.parse(raw); } catch {}
    return { s: response.status, j: json, location: response.headers.get("location") ?? "" };
  }
}
const until = async (label: string, check: () => Promise<boolean>, seconds = 40) => {
  for (let i = 0; i < seconds * 2; i += 1) { if (await check()) return; await new Promise((r) => setTimeout(r, 500)); }
  ok(`tempo esgotado: ${label}`, false);
};

async function main() {
  const run = Date.now().toString(36), password = "senha-local-de-teste";
  await prisma.rateLimitEvent.deleteMany();
  const own = new Browser(), other = new Browser();
  let r = await own.r("POST", "/api/auth/register", { name: "Carla Dias", company: `Dias Contabilidade ${run}`, email: `carla-${run}@example.test`, password });
  ok("cadastra-se sozinha", r.s < 300, r);
  await other.r("POST", "/api/auth/register", { name: "Outra Pessoa", company: `Outra ${run}`, email: `outra-${run}@example.test`, password });
  r = await own.r("GET", "/api/auth/me"); const tenantId = r.j.tenantId; ok("é dona da conta, não atendida", r.j.role === "owner" && !r.j.managed && !r.j.canManageClients, r.j);
  r = await own.r("GET", "/api/editorial"); ok("começa pelo perfil", r.s === 200 && r.j.hasProfile === false && r.j.plans.length === 0, r.j);
  const start = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);

  // ---- perfil
  const profile = { profession: "Contadora", professionalName: "Carla Dias", registration: "CRC-BA 12345/O", areas: "Impostos de pequenas empresas", networks: ["linkedin"], weekdays: [2, 4], postTime: "08:30", primaryColor: "#14213D", accentColor: "#C8A24A" };
  r = await own.r("PUT", "/api/client-profile", profile); ok("primeiro perfil exige para quem escreve", r.s === 400 && r.j.fields.includes("audience"), r.j);
  r = await own.r("PUT", "/api/client-profile", { ...profile, profession: "Advogada", audience: "Pequenas empresas" }); ok("advogada sem OAB é recusada aqui também", r.s === 400 && r.j.fields.includes("registration"), r.j);
  r = await own.r("PUT", "/api/client-profile", { ...profile, audience: "Donos de pequenas empresas", tone: "direto e simples" }); ok("salva o perfil", r.s === 200, r);
  const brand = await prisma.brandProfile.findUniqueOrThrow({ where: { tenantId } }); ok("público e tom chegam à voz da marca", brand.audience === "Donos de pequenas empresas" && brand.tone === "direto e simples", brand);
  r = await own.r("PUT", "/api/client-profile", { ...profile, areas: "Impostos e folha" }); ok("altera o perfil depois", r.s === 200, r);

  // ---- acesso: teste usa a chave própria; assinante usa a IA incluída
  r = await own.r("POST", "/api/editorial", { startsOn: start }); ok("teste sem chave não gasta a IA da casa", r.s === 422 && r.j.error === "trial_requires_byok", r.j);
  await prisma.tenant.update({ where: { id: tenantId }, data: { plan: "starter", monthlyQuota: 300_000 } });
  const subscription = await prisma.subscription.create({ data: { tenantId, plan: "starter", status: "ACTIVE", amountCents: 9700, monthlyQuota: 300_000, currentPeriodStart: new Date(), currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000) } });

  // Pagamento vence antes de o worker pegar a pauta: pausa sem gastar IA nem criar cobrança.
  await prisma.subscription.update({ where: { id: subscription.id }, data: { status: "PAST_DUE" } });
  const planId = (await prisma.editorialPlan.create({ data: { tenantId, createdByUserId: (await prisma.tenantMembership.findFirstOrThrow({ where: { tenantId } })).userId, startsOn: start, guidance: "" } })).id;
  const plan = async () => (await own.r("GET", "/api/editorial")).j.plans.find((item: any) => item.id === planId);
  await until("pauta pausada", async () => (await plan()).error === "billing_blocked");
  ok("pagamento vencido pausa a produção", (await plan()).status === "PLANNING" && (await prisma.lLMUsageLedger.count({ where: { tenantId } })) === 0);
  ok("pausa automática não cria cobrança", (await prisma.paymentInvoice.count({ where: { subscriptionId: subscription.id } })) === 0);
  await prisma.subscription.update({ where: { id: subscription.id }, data: { status: "ACTIVE" } });
  r = await own.r("POST", `/api/editorial/plans/${planId}`, { action: "retry" }); ok("pagou, continua de onde parou", r.s === 200, r);
  await until("12 posts produzidos", async () => {
    await prisma.editorialPost.updateMany({ where: { tenantId, retryAt: { not: null } }, data: { retryAt: null } });
    const p = await plan(); return p.posts.length === 12 && p.posts.every((item: any) => !["WRITING", "REVIEWING"].includes(item.status));
  }, 60);
  const by = async (n: number) => (await plan()).posts.find((item: any) => item.theme === `Tema ${n}`);
  const first = await by(1); ok("post pronto, assinado com o CRC e com arte", first.status === "READY" && first.linkedinText.endsWith("Carla Dias | CRC-BA 12345/O") && first.mediaAssetId, first);

  // ---- aprovação no painel
  const act = (post: any, body: object, who = own) => who.r("PATCH", `/api/editorial/posts/${post.id}`, body);
  r = await act(first, { action: "approve", contentHash: first.contentHash }, other); ok("outra conta não aprova", r.s === 404, r);
  r = await act(first, { action: "approve", contentHash: "0".repeat(64) }); ok("aprova só o texto que estava na tela", r.s === 409, r.j);
  const held = (await plan()).posts.find((item: any) => item.status === "BLOCKED");
  r = await act(held, { action: "approve", contentHash: held.contentHash }); ok("post retido pela revisão não é aprovado", r.s === 409, r.j);
  r = await act(first, { action: "approve", contentHash: first.contentHash }); ok("aprova no próprio painel", r.s === 200 && (await by(1)).status === "APPROVED", r);
  const decision = await prisma.editorialDecision.findFirst({ where: { postId: first.id } }); ok("fica o registro de quem aprovou", decision?.action === "approve" && decision.name === "Carla Dias" && decision.contentHash === first.contentHash, decision);

  // ---- LinkedIn próprio e publicação
  r = await own.r("GET", "/api/social/linkedin/connect"); const state = new URL(r.location).searchParams.get("state")!; ok("conecta o próprio LinkedIn, sem link", r.location.startsWith("https://www.linkedin.com/"), r);
  await own.r("GET", `/api/social/linkedin/callback?code=c&state=${encodeURIComponent(state)}`);
  const third = await by(8); r = await act(third, { action: "approve", contentHash: third.contentHash }); ok("com a rede conectada, aprova e agenda", (await by(8)).status === "SCHEDULED", await by(8));
  r = await act(third, { action: "edit", linkedinText: "Mudei o texto. " + "Explicação nova. ".repeat(20) }); await until("texto mudado revisado", async () => (await by(8)).status === "READY");
  ok("mudar o texto pede nova aprovação", (await by(8)).publications[0].status === "CANCELLED", await by(8));
  const edited = await by(8); await act(edited, { action: "approve", contentHash: edited.contentHash });
  await prisma.publication.updateMany({ where: { editorialPostId: third.id }, data: { scheduledFor: new Date(Date.now() - 1000) } });
  await until("publicado", async () => (await by(8)).publications[0].status === "PUBLISHED", 30);
  const sent = await (await fetch("http://127.0.0.1:4013/_posts")).json(); ok("sai o texto aprovado por último", JSON.stringify(sent.at(-1)).includes("Mudei o texto."), sent.at(-1));

  // ---- limite do plano
  await prisma.tenant.update({ where: { id: tenantId }, data: { monthlyQuota: 1_000 } });
  const used = await prisma.lLMUsageLedger.count({ where: { tenantId } }); const fourth = await by(4);
  await act(fourth, { action: "rewrite" }); await until("reescrita pausada", async () => (await by(4)).error === "monthly_quota_exceeded");
  ok("sem limite, a reescrita pausa e não consome", (await by(4)).status === "WRITING" && (await prisma.lLMUsageLedger.count({ where: { tenantId } })) === used);

  // ---- conta atendida: a equipe não aprova no lugar do cliente
  await prisma.tenantMembership.updateMany({ where: { tenantId }, data: { role: "operator" } });
  const sixth = await by(7); r = await act(sixth, { action: "approve", contentHash: sixth.contentHash }); ok("operador não aprova pelo cliente", r.s === 403 && r.j.error === "cliente_deve_aprovar", r);
  await prisma.tenantMembership.updateMany({ where: { tenantId }, data: { role: "owner" } });

  console.log(bad ? `\n${bad} FALHA(S)` : "\nTUDO CERTO");
  process.exit(bad ? 1 : 0);
}
main().catch((error) => { console.error(error); process.exit(1); });
