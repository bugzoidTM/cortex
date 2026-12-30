// E2E do fluxo cadastro -> pagamento -> liberação, contra o app local.
import { createHmac, randomUUID } from "node:crypto";
const B = "http://localhost:3100", H = { "content-type": "application/json" };
const RUN = Date.now().toString(36); let ipn = 1; const res = [];
const ok = (n, c, d = "") => { res.push(c); console.log(`${c ? "OK   " : "FALHA"} ${n}${c ? "" : "  -> " + d}`); };
class Cli { constructor() { this.c = ""; this.ip = `10.${(Date.now() >> 8) & 255}.${Date.now() & 255}.${ipn++}`; }
  async r(m, p, b, h = {}) { const r = await fetch(B + p, { method: m, headers: { ...H, "x-forwarded-for": this.ip, ...(this.c ? { cookie: this.c } : {}), ...h }, body: b ? JSON.stringify(b) : undefined, redirect: "manual", signal: AbortSignal.timeout(40000) });
    const sc = r.headers.get("set-cookie"); if (sc) this.c = sc.split(";")[0]; let j = null; try { j = await r.json(); } catch {} return { s: r.status, j }; } }
const orders = () => fetch("http://127.0.0.1:4010/_orders").then((r) => r.json());
const pedido = async (ref) => (await orders()).find((o) => o.external_reference === ref);
const set = (ref, status, total) => fetch(`http://127.0.0.1:4010/_set/${ref}/${status}${total ? "?total=" + total : ""}`);
// Aviso assinado como o Mercado Pago assina.
const aviso = (id, segredo = "segredo-webhook-local", type = "order") => { const ts = String(Date.now()), rid = randomUUID(); const v1 = createHmac("sha256", segredo).update(`id:${id.toLowerCase()};request-id:${rid};ts:${ts};`).digest("hex");
  return new Cli().r("POST", `/api/webhooks/mercadopago?data.id=${id}&type=${type}`, { type, action: "order.processed", data: { id } }, { "x-signature": `ts=${ts},v1=${v1}`, "x-request-id": rid }); };
const paga = async (ref) => { await set(ref, "processed"); return aviso((await pedido(ref)).id); };
const job = { title: "Teste de fluxo", objective: "validar liberação", primaryPlatform: "LinkedIn", context: "conteúdo de teste do fluxo" };
async function espera(c, id) { for (let i = 0; i < 25; i++) { const { j } = await c.r("GET", "/api/jobs"); const x = j?.jobs?.find((k) => k.id === id); if (x && ["COMPLETED", "FAILED"].includes(x.status)) return x; await new Promise((r) => setTimeout(r, 1000)); } return { status: "TIMEOUT" }; }
const senha = "senha-local-teste-1";

// A. compra direta com telefone e CPF em branco, como o formulário envia
const a = new Cli(); const ea = `a-${RUN}@example.test`;
let r = await a.r("POST", "/api/checkout", { plan: "starter", name: "Ana Teste", company: "Ana " + RUN, email: ea, password: senha, taxID: "" });
ok("A1 compra com CPF em branco", r.s === 201, `${r.s} ${JSON.stringify(r.j)?.slice(0, 160)}`);
if (r.s !== 201) r = await a.r("POST", "/api/checkout", { plan: "starter", name: "Ana Teste", company: "Ana " + RUN, email: ea, password: senha });
const ca = r.j?.checkout?.correlationId;
ok("A2 compra já deixa o cliente logado", (await a.r("GET", "/api/auth/me")).s === 200, "sem sessão após criar a conta");
await a.r("POST", "/api/auth/login", { email: ea, password: senha });
r = await a.r("POST", "/api/jobs", job); ok("A3 antes de pagar, geração bloqueada", r.s === 402, r.s);
const oa = await pedido(ca); ok("A4 pedido vai com valor, prazo e referência certos", oa.total_amount === "97.00" && oa.payer.first_name === "Ana", JSON.stringify(oa));
r = await aviso(oa.id, "errado"); ok("A4 aviso com assinatura errada é recusado", r.s === 401, r.s);
r = await aviso(oa.id); ok("A4 aviso assinado sem pagamento real não libera", r.s === 200 && r.j.outcome === "pending", JSON.stringify(r));
r = await a.r("GET", "/api/billing"); ok("A5 segue pendente", r.j?.subscription?.status === "PENDING", JSON.stringify(r.j?.subscription));
r = await paga(ca); ok("A6 aviso de pagamento confirma", r.s === 200 && ["confirmed", "already_paid"].includes(r.j.outcome), JSON.stringify(r));
r = await a.r("GET", "/api/billing"); const fim = r.j?.subscription?.currentPeriodEnd; ok("A7 assinatura ativa após pagar", r.j?.subscription?.status === "ACTIVE", JSON.stringify(r.j));
await aviso(oa.id); r = await a.r("GET", "/api/billing"); ok("A8 webhook repetido não soma dias", r.j?.subscription?.currentPeriodEnd === fim, "");
r = await a.r("POST", "/api/jobs", job); ok("A9 geração liberada", r.s === 202, r.s); let x = r.j?.job ? await espera(a, r.j.job.id) : {};
ok("A10 conteúdo entregue pela IA gerenciada", x.status === "COMPLETED" && x.artifacts?.[0]?.content.includes("modelo-gerenciado"), `${x.status} ${x.error} ${x.artifacts?.[0]?.content?.slice(0, 80)}`);

// B. teste grátis com chave própria -> abre checkout -> não pode perder o teste -> paga
const b = new Cli(); const eb = `b-${RUN}@example.test`;
r = await b.r("POST", "/api/auth/register", { name: "Bia Teste", company: "Bia " + RUN, email: eb, password: senha }); ok("B1 cadastro do teste grátis", r.s === 201, r.s);
r = await b.r("POST", "/api/jobs", job); ok("B2 sem chave, orienta a cadastrar", r.s === 422, r.s);
r = await b.r("PUT", "/api/llm-credential", { provider: "openai-compatible", baseUrl: "http://127.0.0.1:4011/v1", model: "modelo-do-cliente", apiKey: "chave-cliente-123" }); ok("B3 endereço interno na chave é recusado (SSRF)", r.s === 400, r.s);
for (const u of ["http://169.254.169.254/v1", "http://localhost:3000/v1", "https://10.0.1.5/v1", "http://cortex_db:5432", "https://[::1]/v1", "https://2130706433/v1"]) { const q = await b.r("PUT", "/api/llm-credential", { provider: "x-prov", baseUrl: u, model: "mm", apiKey: "chave-cliente-123" }); ok(`B3 recusa ${u}`, q.s === 400, q.s); }
r = await b.r("PUT", "/api/llm-credential", { provider: "openai-compatible", baseUrl: "https://provedor-inexistente.example.com/v1", model: "gpt-x", apiKey: "chave-cliente-123" }); ok("B4 endereço público é aceito", r.s === 200, r.s);
r = await b.r("POST", "/api/checkout", { plan: "pro", name: "Bia Teste", company: "Bia " + RUN, email: eb, password: senha, taxID: "" });
if (r.s !== 201) r = await b.r("POST", "/api/checkout", { plan: "pro", name: "Bia Teste", company: "Bia " + RUN, email: eb, password: senha });
const cb = r.j?.checkout?.correlationId;
r = await b.r("POST", "/api/jobs", job); ok("B5 abrir checkout não tira o teste grátis", r.s === 202, `${r.s} ${r.j?.error}`);
r = await b.r("GET", "/api/billing"); ok("B6 painel do teste mostra a cobrança pendente", Boolean(r.j?.trial && r.j?.subscription?.pendingInvoice?.paymentLinkUrl), JSON.stringify(r.j));
await paga(cb); r = await b.r("GET", "/api/billing"); ok("B7 upgrade pago vira Pro", r.j?.plan === "pro" && r.j?.subscription?.status === "ACTIVE", JSON.stringify(r.j));
r = await b.r("POST", "/api/jobs", job); x = r.j?.job ? await espera(b, r.j.job.id) : {}; ok("B8 após pagar usa a IA gerenciada", x.artifacts?.[0]?.content.includes("modelo-gerenciado"), `${x.status} ${x.error}`);

// C. erros de compra
const c = new Cli();
r = await c.r("POST", "/api/checkout", { plan: "starter", name: "Caio", company: "Caio " + RUN, email: `c-${RUN}@example.test`, password: senha, taxID: "11111111111" }); ok("C1 CPF recusado vira aviso claro, não erro 500", r.s === 400 || r.s === 422, r.s);
r = await new Cli().r("POST", "/api/checkout", { plan: "starter", name: "X", company: "Y" + RUN, email: ea, password: "senha-errada-123" }); ok("C2 e-mail existente com senha errada", [400, 409].includes(r.s), r.s);
r = await a.r("POST", "/api/checkout", { plan: "starter", name: "Ana Teste", company: "Ana", email: ea, password: senha }); ok("C3 já assinante não paga de novo", r.s === 409, r.s);
r = await a.r("POST", "/api/billing", { action: "cancel" }); ok("C4 cancelamento mantém acesso pago", r.s === 200 && (await a.r("POST", "/api/jobs", job)).s === 202, r.s);
r = await aviso("ORDINEXISTENTE"); ok("C5 pedido desconhecido é reconhecido sem erro", r.s === 200 && r.j.outcome === "not_found", JSON.stringify(r)); r = await aviso("123", undefined, "payment"); ok("C6 outro tipo de aviso é ignorado", r.s === 200 && r.j.ignored, JSON.stringify(r));

// D. webhook perdido: a conferência automática libera sozinha
const d = new Cli(); const ed = `d-${RUN}@example.test`;
r = await d.r("POST", "/api/checkout", { plan: "starter", name: "Davi Teste", company: "Davi " + RUN, email: ed, password: senha, taxID: "529.982.247-25" });
ok("D1 compra com CPF válido", r.s === 201, JSON.stringify(r.j)); const cd = r.j.checkout.correlationId;
const id = (await pedido(cd)).payer.identification; ok("D2 CPF chega normalizado no Mercado Pago", id?.type === "CPF" && id.number === "52998224725", JSON.stringify(id));
r = await d.r("POST", "/api/media/generate", { platform: "linkedin", prompt: "mesa de trabalho" }); ok("D3 sem pagar, não gera imagem", r.s === 402, r.s);
await set(cd, "processed"); let ativo = false; for (let i = 0; i < 15 && !ativo; i++) { await new Promise((k) => setTimeout(k, 1000)); ativo = (await d.r("GET", "/api/billing")).j?.subscription?.status === "ACTIVE"; }
ok("D4 pago sem webhook: liberado pela conferência", ativo);

// E. dois avisos simultâneos do mesmo pagamento não somam dias
const e = new Cli(); r = await e.r("POST", "/api/checkout", { plan: "starter", name: "Eva Teste", company: "Eva " + RUN, email: `e-${RUN}@example.test`, password: senha });
const ce = r.j.checkout.correlationId; await set(ce, "processed"); const ide = (await pedido(ce)).id; const hs = await Promise.all([1, 2, 3, 4, 5, 6].map(() => aviso(ide))); r = await e.r("GET", "/api/billing");
const dias = (new Date(r.j.subscription.currentPeriodEnd) - Date.now()) / 864e5; ok("E1 6 avisos simultâneos = 30 dias", dias > 29.9 && dias < 30.1 && hs.every((k) => k.s === 200), `${dias} ${hs.map((k) => k.s)}`);

// F. teste grátis assina pelo painel
const f = new Cli(); await f.r("POST", "/api/auth/register", { name: "Fabio Teste", company: "Fabio " + RUN, email: `f-${RUN}@example.test`, password: senha });
r = await f.r("POST", "/api/media/generate", { platform: "linkedin", prompt: "mesa" }); ok("F1 teste sem chave não gasta imagem", r.s === 422, r.s);
r = await f.r("POST", "/api/billing", { action: "subscribe", plan: "pro" }); ok("F2 assina pelo painel", r.s === 201 && Boolean(r.j.paymentLinkUrl), JSON.stringify(r.j));
const cf = r.j.paymentLinkUrl.split("/").at(-2); await paga(cf); r = await f.r("GET", "/api/billing"); ok("F3 pago pelo painel vira Pro", r.j.plan === "pro", JSON.stringify(r.j));
r = await f.r("POST", "/api/billing", { action: "subscribe", plan: "pro" }); ok("F4 não assina duas vezes", r.s === 409, r.s);
r = await f.r("POST", "/api/billing", { action: "subscribe", plan: "gratis" }); ok("F5 plano inexistente recusado", r.s === 400, r.s);
r = await new Cli().r("POST", "/api/billing", { action: "subscribe", plan: "pro" }); ok("F6 sem login não assina", r.s === 401, r.s);
r = await f.r("POST", "/api/auth/delete-account", { password: senha }); ok("F7 exclui a conta", r.s === 200 && (await f.r("GET", "/api/auth/me")).s === 401, r.s);

// G. valor diferente não libera; devolução encerra o acesso
const g = new Cli(); r = await g.r("POST", "/api/checkout", { plan: "pro", name: "Gil Teste", company: "Gil " + RUN, email: `g-${RUN}@example.test`, password: senha }); const cg = r.j.checkout.correlationId; const ig = (await pedido(cg)).id;
await set(cg, "processed", "1.00"); r = await aviso(ig); ok("G1 pagar valor menor não libera", r.j.outcome === "amount_mismatch" && (await g.r("GET", "/api/billing")).j.subscription.status === "PENDING", JSON.stringify(r));
await set(cg, "processed", "197.00"); await aviso(ig); ok("G2 valor certo libera", (await g.r("GET", "/api/billing")).j.subscription.status === "ACTIVE");
await set(cg, "refunded"); r = await aviso(ig); ok("G3 devolução encerra a assinatura", r.j.outcome === "refunded" && (await g.r("GET", "/api/billing")).j.subscription.status === "CANCELED", JSON.stringify(r));
ok("G4 devolvido não gera mais conteúdo", (await g.r("POST", "/api/jobs", job)).s === 402);

console.log(`\n${res.filter(Boolean).length}/${res.length} passaram`);
process.exit(res.every(Boolean) ? 0 : 1);
