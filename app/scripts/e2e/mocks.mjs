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
  send(s, 200, { choices: [{ message: { content: `## Post LinkedIn\nConteúdo gerado por ${b.model}` } }], usage: { prompt_tokens: 100, completion_tokens: 200 } });
}).listen(4011, "127.0.0.1");
console.log("MOCKS_PRONTOS");
