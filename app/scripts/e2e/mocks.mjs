// Simuladores: Woovi (4010) e IA OpenAI-compatible (4011). Só localhost.
import http from "node:http";
const body = (q) => new Promise((r) => { let b = ""; q.on("data", (c) => (b += c)); q.on("end", () => { try { r(JSON.parse(b || "null")); } catch { r(null); } }); });
const send = (s, c, o) => { s.writeHead(c, { "content-type": "application/json" }); s.end(JSON.stringify(o)); };
const charges = [];
http.createServer(async (q, s) => {
  if (q.url === "/_charges") return send(s, 200, charges);
  if (q.url.startsWith("/_pay/")) { const c = charges.find((x) => x.correlationID === q.url.slice(6)); c.status = "COMPLETED"; c.paidAt = new Date().toISOString(); return send(s, 200, {}); }
  if (q.method === "GET") { const c = charges.find((x) => q.url === "/api/v1/charge/" + x.correlationID); return c ? send(s, 200, { charge: c }) : send(s, 400, { error: "Cobrança não encontrada" }); }
  const b = await body(q);
  // A Woovi real recusa CPF/CNPJ inválido e campos vazios.
  if (b?.customer?.taxID !== undefined && !/^(\d{11}|\d{14})$/.test(String(b.customer.taxID).replace(/\D/g, "")) ) return send(s, 400, { error: "CPF/CNPJ inválido" });
  if (b?.customer?.taxID === "11111111111") return send(s, 400, { error: "CPF/CNPJ inválido" });
  const c = { correlationID: b.correlationID, value: b.value, identifier: "id_" + charges.length, paymentLinkUrl: "http://127.0.0.1:4010/pay/" + b.correlationID, brCode: "00020126PIXTESTE" + b.correlationID, qrCodeImage: "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", expiresDate: new Date(Date.now() + b.expiresIn * 1000).toISOString(), status: "ACTIVE", customer: b.customer };
  charges.push(c); send(s, 200, { charge: c, correlationID: c.correlationID, brCode: c.brCode });
}).listen(4010, "127.0.0.1");
let fail = false;
http.createServer(async (q, s) => {
  if (q.url === "/_fail") { fail = true; return send(s, 200, {}); }
  if (q.url === "/_ok") { fail = false; return send(s, 200, {}); }
  const b = await body(q);
  if (fail) return send(s, 502, { error: "x" });
  send(s, 200, { choices: [{ message: { content: `## Post LinkedIn\nConteúdo gerado por ${b.model}` } }], usage: { prompt_tokens: 100, completion_tokens: 200 } });
}).listen(4011, "127.0.0.1");
console.log("MOCKS_PRONTOS");
