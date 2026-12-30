/* eslint-disable @typescript-eslint/no-explicit-any -- respostas JSON do próprio teste */
// Piloto de ponta a ponta: cliente → pauta → revisão → link → aprovação → conexão → publicação.
import { hashPassword } from "../../src/lib/auth";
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
    const form = body instanceof FormData;
    const response = await fetch(path.startsWith("http") ? path : BASE + path, { method, redirect: "manual", headers: { cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "), ...(body && !form ? { "content-type": "application/json" } : {}) }, body: body ? (form ? body : JSON.stringify(body)) : undefined });
    for (const line of response.headers.getSetCookie()) { const [pair] = line.split(";"); const i = pair.indexOf("="); this.jar.set(pair.slice(0, i), pair.slice(i + 1)); }
    const raw = await response.text();
    let json: any = null; try { json = JSON.parse(raw); } catch {}
    return { s: response.status, j: json, raw, location: response.headers.get("location") ?? "" };
  }
}
const until = async (label: string, check: () => Promise<boolean>, seconds = 60) => {
  for (let i = 0; i < seconds * 2; i += 1) { if (await check()) return true; await new Promise((r) => setTimeout(r, 500)); }
  ok(`tempo esgotado: ${label}`, false); return false;
};

async function main() {
  const run = Date.now().toString(36), password = "senha-local-de-teste";
  const adminEmail = (process.env.CORTEX_SUPERUSER_EMAILS ?? "").split(",")[0];
  await prisma.rateLimitEvent.deleteMany();
  await prisma.user.deleteMany({ where: { email: adminEmail } });
  await prisma.user.create({ data: { email: adminEmail, name: "Operador Local", passwordHash: hashPassword(password), memberships: { create: { role: "owner", tenant: { create: { slug: `nutef-${run}`, name: "Nutef Local", plan: "beta" } } } } } });
  const outsiderEmail = `fora-${run}@example.test`;
  await prisma.user.create({ data: { email: outsiderEmail, name: "Cliente Comum", passwordHash: hashPassword(password), memberships: { create: { role: "owner", tenant: { create: { slug: `fora-${run}`, name: "Outra Empresa", plan: "beta" } } } } } });
  const admin = new Browser(), outsider = new Browser(), client = new Browser();
  ok("login do operador", (await admin.r("POST", "/api/auth/login", { email: adminEmail, password })).s === 200);
  ok("login do cliente comum", (await outsider.r("POST", "/api/auth/login", { email: outsiderEmail, password })).s === 200);

  // ---- clientes e isolamento
  const lawyer = { name: "Souza Advocacia", profession: "Advogada", professionalName: "Ana Souza", registration: "OAB/BA 12.345", areas: "Família e sucessões", networks: ["linkedin", "instagram"], weekdays: [1, 3, 5], postTime: "09:00", primaryColor: "#14213D", accentColor: "#C8A24A", audience: "Famílias" };
  let r = await outsider.r("POST", "/api/clients", lawyer); ok("cliente comum não cria cliente atendido", r.s === 403, r);
  r = await new Browser().r("GET", "/api/clients"); ok("sem login, sem lista", r.s === 401, r.s);
  r = await admin.r("POST", "/api/clients", { ...lawyer, registration: "" }); ok("advogada sem OAB é recusada", r.s === 400 && r.j.fields.includes("registration"), r.j);
  r = await admin.r("POST", "/api/clients", lawyer); ok("cria cliente", r.s === 201, r.j); const lawyerId = r.j.id;
  r = await admin.r("GET", "/api/auth/me"); ok("abre o cliente criado", r.j.tenantId === lawyerId && r.j.managed && r.j.tenantName === "Souza Advocacia", r.j);
  r = await outsider.r("POST", "/api/clients/active", { id: lawyerId }); ok("estranho não abre o cliente", r.s === 404, r);
  r = await outsider.r("GET", "/api/auth/me"); ok("estranho segue na própria conta", r.j.tenantName === "Outra Empresa" && !r.j.canManageClients, r.j);
  r = await admin.r("POST", "/api/auth/delete-account", { password }); ok("operador com clientes não se exclui", r.s === 409 && r.j.error === "has_managed_clients", r);
  r = await admin.r("GET", "/api/social/linkedin/connect"); ok("operador não conecta a própria conta no cliente", r.s === 403, r.s);

  const sharp = (await import("sharp")).default;
  const logo = await sharp({ create: { width: 300, height: 120, channels: 4, background: "#C8A24A" } }).png().toBuffer();
  let form = new FormData(); form.set("logo", new File([new Uint8Array(logo)], "logo.png", { type: "image/png" }));
  r = await admin.r("POST", "/api/client-profile/logo", form); ok("envia o logo", r.s === 201, r);
  form = new FormData(); form.set("logo", new File(["<svg onload=alert(1)>"], "x.png", { type: "image/png" }));
  r = await admin.r("POST", "/api/client-profile/logo", form); ok("arquivo falso é recusado", r.s === 400, r);

  // ---- pauta
  r = await admin.r("POST", "/api/editorial", { startsOn: "2020-01-06" }); ok("data passada recusada", r.s === 409, r.j);
  const start = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  r = await admin.r("POST", "/api/editorial", { startsOn: start, guidance: "Falar de guarda e inventário." }); ok("cria a pauta", r.s === 202, r.j);
  r = await admin.r("POST", "/api/editorial", { startsOn: start }); ok("pauta repetida recusada", r.s === 409, r.j);
  const plan = async () => (await admin.r("GET", "/api/editorial")).j.plans[0];
  const post = async (n: number) => (await plan()).posts.find((item: any) => item.theme === `Tema ${n}`);
  await until("12 posts produzidos", async () => {
    // A espera entre tentativas é de minutos; o teste adianta o relógio do post que falha.
    await prisma.editorialPost.updateMany({ where: { tenantId: lawyerId, retryAt: { not: null } }, data: { retryAt: null } });
    const p = await plan(); return p.posts.length === 12 && p.posts.every((item: any) => !["WRITING", "REVIEWING"].includes(item.status));
  }, 90);
  const p = await plan(); const by = (n: number) => p.posts.find((item: any) => item.theme === `Tema ${n}`);
  ok("12 posts nos dias combinados", p.posts.length === 12 && p.posts.every((item: any) => [1, 3, 5].includes(new Date(item.scheduledFor).getUTCDay())), p.posts.map((x: any) => x.scheduledFor));
  ok("post limpo fica pronto, assinado e com arte", by(1).status === "READY" && by(1).linkedinText.includes("Ana Souza | OAB/BA 12.345") && by(1).mediaAssetId, by(1));
  ok("promessa é reescrita sozinha", by(2).status === "READY" && !/Garantimos/.test(by(2).linkedinText), by(2).findings);
  ok("prazo sem fonte segura o post", by(3).status === "BLOCKED" && by(3).findings.every((f: any) => f.level === "conferir"), by(3));
  ok("promessa insistente segura o post", by(4).status === "BLOCKED" && by(4).findings.some((f: any) => f.level === "vedado" && f.source === "regra"), by(4));
  ok("dúvida da segunda leitura segura o post", by(5).status === "BLOCKED" && by(5).findings[0].source === "ia", by(5));
  ok("revisão sem resposta válida não aprova", by(6).status === "FAILED", by(6));
  const usage = await prisma.lLMUsageLedger.count({ where: { tenantId: lawyerId } }); ok("uso da IA registrado", usage > 24, usage);
  const art = await fetch(`${BASE}/api/media/${by(1).mediaAssetId}`); const meta = await sharp(Buffer.from(await art.arrayBuffer())).metadata(); ok("arte é JPEG 1080x1080", meta.format === "jpeg" && meta.width === 1080 && meta.height === 1080, meta);

  // ---- liberação humana
  const patch = (id: string, body: unknown, who = admin) => who.r("PATCH", `/api/editorial/posts/${id}`, body);
  r = await patch(by(4).id, { action: "release", note: "conferi e está certo" }); ok("ninguém libera o que a regra veda", r.s === 409 && r.j.error === "regra_fixa", r.j);
  r = await patch(by(3).id, { action: "release", note: "ok" }); ok("liberação exige motivo", r.s === 409, r.j);
  r = await patch(by(3).id, { action: "release", note: "Prazo conferido por mim na lei." }); ok("pessoa libera a dúvida", r.s === 200 && (await post(3)).status === "READY", r.j);
  r = await patch(by(1).id, { action: "discard" }, outsider); ok("estranho não mexe no post", r.s === 404, r);
  r = await patch(by(4).id, { action: "edit", linkedinText: "Texto corrigido à mão, sem promessa. " + "Explicação. ".repeat(20), instagramText: "Legenda corrigida. " + "Explicação. ".repeat(10) }); ok("edita o post vedado", r.s === 200, r.j);
  await until("edição revisada", async () => (await post(4)).status === "READY");

  // ---- link do cliente
  r = await admin.r("POST", `/api/editorial/plans/${p.id}`, { action: "send" }); ok("envia e cria o link", r.s === 200 && /\/aprovar\/[\w-]{32}$/.test(r.j.url) && r.j.sent === 10, r.j);
  const token = r.j.url.split("/").pop();
  const page = await client.r("GET", `/aprovar/${token}`);
  ok("cliente abre sem senha", page.s === 200 && page.raw.includes("Suas próximas publicações") && page.raw.includes("Título do post 1"), page.s);
  ok("página não vaza o que é interno", !/MARCA_IA|dúvida simulada|findings|releaseNote|Prazo conferido por mim/.test(page.raw));
  ok("página fora do Google", /name="robots" content="noindex/.test(page.raw));
  r = await client.r("GET", `/aprovar/${"x".repeat(32)}`); ok("link inventado não abre", r.raw.includes("não vale mais"), r.s);
  const hashes = new Map((await prisma.editorialPost.findMany({ where: { planId: p.id } })).map((item) => [item.theme, item]));
  const decide = (n: number, action: string, extra: object = {}) => client.r("POST", `/api/approval/${token}`, { postId: hashes.get(`Tema ${n}`)!.id, action, name: "Ana Souza", contentHash: hashes.get(`Tema ${n}`)!.contentHash, ...extra });
  r = await decide(1, "approve"); ok("cliente aprova", r.s === 200, r);
  ok("aprovado sem rede conectada espera", (await post(1)).status === "APPROVED", await post(1));
  r = await decide(1, "approve"); ok("não decide duas vezes", r.s === 409, r.j);
  r = await decide(5, "approve"); ok("post retido não pode ser aprovado", r.s === 409, r.j);
  r = await decide(2, "changes"); ok("ajuste exige explicação", r.s === 400, r.j);
  r = await decide(2, "changes", { comment: "Troque o exemplo do meio." }); ok("cliente pede ajuste", r.s === 200, r);
  r = await decide(7, "approve", { contentHash: "0".repeat(64) }); ok("aprovação de texto que mudou é recusada", r.s === 409, r.j);
  r = await decide(7, "approve", { name: "" }); ok("decisão exige nome", r.s === 400, r.j);
  const decision = await prisma.editorialDecision.findFirst({ where: { postId: hashes.get("Tema 1")!.id } }); ok("registro de quem, quando e o quê", decision?.name === "Ana Souza" && decision.contentHash === hashes.get("Tema 1")!.contentHash && decision.linkId, decision);
  r = await patch(by(2).id, { action: "rewrite" }); ok("reescreve com o pedido", r.s === 200, r.j);
  await until("reescrita pronta", async () => (await post(2)).status === "READY"); ok("texto novo atende o pedido", (await post(2)).linkedinText.includes("ajuste pedido"));
  r = await admin.r("POST", `/api/editorial/plans/${p.id}`, { action: "send" }); ok("reenvio mantém o link do cliente", r.s === 200 && r.j.url === null && r.j.sent === 1, r.j);

  // ---- conexão do LinkedIn pelo cliente
  r = await admin.r("POST", "/api/client-links"); ok("cria o link de conexão", r.s === 201, r.j); const connect = r.j.url.split("/").pop();
  ok("link de conexão não serve para aprovar", (await client.r("GET", `/aprovar/${connect}`)).raw.includes("não vale mais"));
  ok("página de conexão abre", (await client.r("GET", `/conectar/${connect}`)).raw.includes("Continuar no LinkedIn"));
  r = await client.r("GET", `/api/client-connect/${connect}`); const state = new URL(r.location).searchParams.get("state")!; ok("vai para o LinkedIn", r.s === 302 && r.location.startsWith("https://www.linkedin.com/"), r.location);
  r = await new Browser().r("GET", `/api/social/linkedin/callback?code=c&state=${encodeURIComponent(state)}`); ok("volta em outro navegador é recusada", r.location.endsWith("r=erro"), r.location);
  r = await client.r("GET", `/api/social/linkedin/callback?code=c&state=${encodeURIComponent(state)}`); ok("cliente conecta", r.location.endsWith("r=ok"), r.location);
  r = await client.r("GET", `/api/social/linkedin/callback?code=c&state=${encodeURIComponent(state)}`); ok("link de conexão é de uso único", r.location.endsWith("r=erro"), r.location);
  const saved = await prisma.socialConnection.findFirst({ where: { tenantId: lawyerId } }); ok("conta certa, token cifrado", saved?.displayName === "Cliente de Teste" && !saved.encryptedToken.includes("token-cliente"), saved?.displayName);
  let one = await post(1); ok("aprovado antes da conexão entra na fila", one.status === "SCHEDULED" && one.publications.length === 1 && one.publications[0].platform === "linkedin", one);

  // ---- alterações depois da aprovação
  await decide(8, "approve"); ok("aprovação com rede conectada agenda na hora", (await post(8)).status === "SCHEDULED");
  r = await patch(by(8).id, { action: "edit", linkedinText: "Mudei depois da aprovação. " + "Explicação. ".repeat(20) });
  const cancelled = await prisma.publication.findFirst({ where: { editorialPostId: by(8).id } }); ok("mudar o texto tira da fila", r.s === 200 && cancelled?.status === "CANCELLED", cancelled);
  await until("texto mudado revisado", async () => (await post(8)).status === "READY"); ok("e exige nova aprovação", (await post(8)).status === "READY");
  await decide(9, "approve");
  const newDate = new Date(Date.now() + 10 * 86_400_000).toISOString(); r = await patch(by(9).id, { action: "edit", scheduledFor: newDate });
  const moved = await prisma.publication.findFirst({ where: { editorialPostId: by(9).id } }); ok("mudar só a data move a fila e mantém a aprovação", moved?.scheduledFor?.toISOString() === newDate && moved.status === "PENDING" && (await post(9)).status === "SCHEDULED", moved);

  // ---- publicação de verdade no simulador
  const publishedBefore = (await (await fetch("http://127.0.0.1:4013/_posts")).json()).length;
  await prisma.publication.updateMany({ where: { editorialPostId: by(1).id }, data: { scheduledFor: new Date(Date.now() - 1000) } });
  await until("publicado", async () => (await post(1)).publications[0].status === "PUBLISHED", 30);
  const sent = await (await fetch("http://127.0.0.1:4013/_posts")).json(); one = await post(1);
  ok("saiu uma vez, com o texto aprovado e a arte", sent.length === publishedBefore + 1 && JSON.stringify(sent.at(-1)).includes("OAB/BA 12.345") && JSON.stringify(sent.at(-1)).includes("urn:li:image:1"), sent.at(-1));
  r = await patch(by(1).id, { action: "edit", linkedinText: "tarde demais" }); ok("publicado não muda mais", r.s === 409 && r.j.error === "ja_publicado", r.j);
  await prisma.mediaAsset.updateMany({ where: { tenantId: lawyerId }, data: { createdAt: new Date(Date.now() - 5 * 86_400_000) } });
  const { pruneOldMediaAssets } = await import("../../src/lib/media"); await pruneOldMediaAssets();
  ok("limpeza automática preserva logo e artes", (await fetch(`${BASE}/api/media/${by(7).mediaAssetId}`)).status === 200);

  // ---- publicação avulsa segue as regras
  form = new FormData(); form.set("platform", "linkedin"); form.set("commentary", "Causa ganha! Fale conosco.");
  r = await admin.r("POST", "/api/publications", form); ok("publicação avulsa vedada é barrada", r.s === 422 && r.j.error === "regra_publicidade", r);

  // ---- troca de link e outra profissão
  r = await admin.r("POST", `/api/editorial/plans/${p.id}`, { action: "send", newLink: true }); ok("troca o link", r.s === 200 && r.j.url, r.j);
  ok("link antigo morre", (await client.r("GET", `/aprovar/${token}`)).raw.includes("não vale mais"));
  r = await decide(10, "approve"); ok("link antigo não decide", r.s === 404, r.s);
  r = await admin.r("POST", "/api/clients", { ...lawyer, name: "Lima Arquitetura", profession: "Arquiteto", professionalName: "Beto Lima", registration: "", networks: ["linkedin"], areas: "Reformas" }); ok("cria cliente de outra profissão, sem registro", r.s === 201, r.j);
  const plans = await admin.r("GET", "/api/editorial"); ok("cliente novo começa vazio", plans.j.plans.length === 0);
  await admin.r("POST", "/api/editorial", { startsOn: start });
  await until("primeiro post do arquiteto", async () => (await plan()).posts.some((item: any) => item.status === "READY"));
  const architect = (await plan()).posts.find((item: any) => item.status === "READY"); ok("assina com a profissão, sem aviso jurídico", architect.linkedinText.endsWith("Beto Lima | Arquiteto") && !architect.instagramText, architect.linkedinText.slice(-80));
  r = await admin.r("GET", "/api/clients"); ok("operador vê as três contas", r.j.accounts.length === 3 && r.j.accounts.find((a: any) => a.id === lawyerId).attention >= 2, r.j);

  console.log(bad ? `\n${bad} FALHA(S)` : "\nTUDO CERTO");
  process.exit(bad ? 1 : 0);
}
main().catch((error) => { console.error(error); process.exit(1); });
