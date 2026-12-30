// Compra de ponta a ponta no sandbox REAL do Mercado Pago, contra o app local (porta 3100).
// O app precisa estar com a credencial de TESTE e MERCADOPAGO_ALLOW_SANDBOX=1.
const B = "http://localhost:3100"; let cookie = "";
const req = async (method, path, body) => { const r = await fetch(B + path, { method, headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000) }); const c = r.headers.get("set-cookie"); if (c) cookie = c.split(";")[0]; return { s: r.status, j: await r.json().catch(() => null) }; };
const run = Date.now().toString(36);
const compra = async (nome, plan) => { cookie = ""; return req("POST", "/api/checkout", { plan, name: nome, company: "Sandbox " + run + plan, email: `sandbox-${plan}-${run}@example.com`, password: "senha-local-teste-1", taxID: "" }); };
let falhas = 0; const ok = (n, c, d = "") => { if (!c) falhas++; console.log(`${c ? "OK   " : "FALHA"} ${n}${c ? "" : " -> " + JSON.stringify(d)}`); };

for (const plan of ["starter", "pro"]) {
  const r = await compra("APRO Teste", plan); const c = r.j?.checkout;
  ok(`${plan}: Mercado Pago gerou o Pix`, r.s === 201 && c.brCode?.startsWith("000201"), r); if (r.s !== 201) continue;
  ok(`${plan}: QR Code e página de pagamento`, Boolean(c.qrCodeImage?.length > 200 && c.paymentLinkUrl), { qr: c.qrCodeImage?.length, link: c.paymentLinkUrl });
  let status = ""; const t = Date.now(); while (Date.now() - t < 50000 && status !== "ACTIVE") { await new Promise((k) => setTimeout(k, 1500)); status = (await req("GET", "/api/billing")).j?.subscription?.status; }
  ok(`${plan}: pagamento aprovado no sandbox liberou a conta (${Math.round((Date.now() - t) / 1000)} s)`, status === "ACTIVE", status);
}
process.exit(falhas ? 1 : 0);
