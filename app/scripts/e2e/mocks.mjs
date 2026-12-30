// Simuladores: Mercado Pago (4010) e IA OpenAI-compatible (4011). Só localhost.
import http from "node:http";
const body = (q) => new Promise((r) => { let b = ""; q.on("data", (c) => (b += c)); q.on("end", () => { try { r(JSON.parse(b || "null")); } catch { r(null); } }); });
const send = (s, c, o) => { s.writeHead(c, { "content-type": "application/json" }); s.end(JSON.stringify(o)); };
const orders = [];
const vazio = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
http.createServer(async (q, s) => {
  const url = new URL(q.url, "http://x"); const [, acao, ref, valor] = url.pathname.split("/");
  if (acao === "_orders") return send(s, 200, orders);
  // /_set/<external_reference>/<status>[?total=1.00]
  if (acao === "_set") { const o = orders.find((x) => x.external_reference === ref); o.status = valor; o.status_detail = valor === "processed" ? "accredited" : valor; o.last_updated_date = new Date().toISOString(); if (url.searchParams.get("total")) o.total_amount = url.searchParams.get("total"); return send(s, 200, {}); }
  if (q.headers.authorization !== "Bearer token-local") return send(s, 401, { errors: [{ code: "unauthorized", message: "token" }] });
  if (q.method === "GET") { const o = orders.find((x) => url.pathname === "/v1/orders/" + x.id); return o ? send(s, 200, o) : send(s, 404, { errors: [{ code: "order_not_found" }] }); }
  const b = await body(q); const p = b?.transactions?.payments?.[0]; const erro = (code) => send(s, 400, { errors: [{ code, message: code }] });
  if (!q.headers["x-idempotency-key"]) return erro("empty_required_header");
  if (b.type !== "online" || !/^[\w-]{1,64}$/.test(b.external_reference ?? "") || !b.payer?.email || !/^\d+\.\d\d$/.test(b.total_amount) || p?.amount !== b.total_amount || p.payment_method?.id !== "pix" || !/^P\d+D$/.test(p.expiration_time)) return erro("invalid_properties");
  const igual = orders.find((x) => x.chave === q.headers["x-idempotency-key"]); if (igual) return send(s, 201, igual);
  const id = "ORDLOCAL" + String(orders.length + 1).padStart(6, "0");
  const o = { id, chave: q.headers["x-idempotency-key"], type: "online", status: "action_required", status_detail: "waiting_transfer", external_reference: b.external_reference, total_amount: b.total_amount, last_updated_date: new Date().toISOString(), payer: b.payer, transactions: { payments: [{ id: "PAY" + id, amount: b.total_amount, status: "action_required", payment_method: { id: "pix", type: "bank_transfer", ticket_url: "https://www.mercadopago.com.br/sandbox/payments/" + b.external_reference + "/ticket", qr_code: "00020126PIXTESTE" + b.external_reference, qr_code_base64: vazio } }] } };
  orders.push(o); send(s, 201, o);
}).listen(4010, "127.0.0.1");
// Pauta do piloto: cada "Tema N" provoca um comportamento diferente da revisão.
const base = "Explicação clara do assunto, com ressalva de que cada situação pede análise própria. ".repeat(8);
function respostaDaPauta([sistema, usuario]) {
  const s = sistema?.content ?? "", u = usuario?.content ?? "", n = Number(u.match(/^Tema: Tema (\d+)/m)?.[1]);
  if (s.includes("planeja a pauta")) return "```json\n" + JSON.stringify({ posts: Array.from({ length: 12 }, (_, i) => ({ tema: `Tema ${i + 1}`, angulo: "o básico" })) }) + "\n```";
  if (s.includes("escreve publicações")) {
    const extra = n === 2 && !u.includes("reprovada na revisão") ? "Garantimos o resultado." : n === 3 ? "O prazo é de 5 anos." : n === 4 ? "Resultado garantido." : n === 5 ? "MARCA_IA_DUVIDA" : n === 6 ? "MARCA_IA_QUEBRADA" : u.includes("O cliente leu a versão anterior") ? "Versão com o ajuste pedido." : "";
    const texto = `Post ${n}. ${extra} ${base}`;
    return JSON.stringify({ linkedin: texto, instagram: texto, arte: `Título do post ${n}` });
  }
  if (s.includes("Você revisa publicações")) return u.includes("MARCA_IA_QUEBRADA") ? "Parece bom!" : JSON.stringify({ itens: u.includes("MARCA_IA_DUVIDA") ? [{ nivel: "vedado", trecho: "MARCA_IA_DUVIDA", motivo: "dúvida simulada" }] : [] });
  return null;
}
let fail = false;
http.createServer(async (q, s) => {
  if (q.url === "/_fail") { fail = true; return send(s, 200, {}); }
  if (q.url === "/_ok") { fail = false; return send(s, 200, {}); }
  const b = await body(q);
  // Como as APIs oficiais novas: recusa os parâmetros antigos e exige a própria chave.
  if (b?.model === "modelo-oficial") {
    if (q.headers.authorization !== "Bearer chave-oficial-123") return send(s, 401, { error: { message: "chave" } });
    if (b.max_tokens) return send(s, 400, { error: { message: "Unsupported parameter: 'max_tokens'. Use 'max_completion_tokens' instead." } });
    if (b.temperature !== undefined) return send(s, 400, { error: { message: "Unsupported value: 'temperature'" } });
  }
  if (fail) return send(s, 502, { error: "x" });
  const pauta = respostaDaPauta(b?.messages ?? []);
  if (pauta !== null) return send(s, 200, { choices: [{ message: { content: pauta } }], usage: { prompt_tokens: 900, completion_tokens: 600 } });
  send(s, 200, { choices: [{ message: { content: `## Post LinkedIn\nConteúdo gerado por ${b.model}` } }], usage: { prompt_tokens: 100, completion_tokens: 200 } });
}).listen(4011, "127.0.0.1");
// LinkedIn (4013): token, perfil e publicação.
const publicados = [];
http.createServer(async (q, s) => {
  const caminho = new URL(q.url, "http://x").pathname;
  if (caminho === "/_posts") return send(s, 200, publicados);
  if (caminho.endsWith("/accessToken")) return send(s, 200, { access_token: "token-cliente", expires_in: 5184000, scope: "openid profile w_member_social" });
  if (caminho.endsWith("/userinfo")) return send(s, 200, { sub: "abc123", name: "Cliente de Teste" });
  if (caminho.endsWith("/images")) return send(s, 200, { value: { uploadUrl: "http://127.0.0.1:4013/_upload", image: "urn:li:image:1" } });
  if (caminho === "/_upload") { q.resume(); return q.on("end", () => send(s, 201, {})); }
  if (caminho.endsWith("/posts")) { publicados.push(await body(q)); s.setHeader("x-restli-id", `urn:li:share:${publicados.length}`); return send(s, 201, {}); }
  send(s, 404, {});
}).listen(4013, "127.0.0.1");
console.log("MOCKS_PRONTOS");
