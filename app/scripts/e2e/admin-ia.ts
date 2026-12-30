// IA oficial cadastrada pelo /admin: chave cifrada, isolada por endereço, testada e usada pelo cliente pagante.
// Exige o app local (3100), os simuladores e o usuário admin-local@example.test (scripts/bootstrap-admin.mjs).
import { prisma } from "../../src/lib/prisma";
const B = "http://localhost:3100", KEY = "chave-oficial-123"; let bad = 0;
const ok = (n: string, c: unknown, d: unknown = "") => { if (!c) bad++; console.log(`${c ? "OK   " : "FALHA"} ${n}${c ? "" : " -> " + JSON.stringify(d)}`); };
function client() { let cookie = ""; return async (method: string, path: string, body?: unknown) => { const r = await fetch(B + path, { method, headers: { "content-type": "application/json", cookie, "x-forwarded-for": `10.9.${Date.now() % 250}.${Math.ceil(Math.random() * 250)}` }, body: body ? JSON.stringify(body) : undefined }); const c = r.headers.get("set-cookie"); if (c) cookie = c.split(";")[0]; const text = await r.text(); return { s: r.status, j: JSON.parse(text || "null"), text }; }; }
async function main() {
  const adm = client(), run = Date.now().toString(36);
  ok("I0 login do admin", (await adm("POST", "/api/auth/login", { email: "admin-local@example.test", password: "senha-local-teste-1" })).s === 200);
  const act = (action: string, payload: unknown) => adm("POST", "/api/admin", { action, payload });
  const base = { name: "Oficial " + run, provider: "openai", baseUrl: "https://api.openai.com/v1", model: "modelo-oficial", inputCostPer1M: 1, outputCostPer1M: 4, maxOutputTokens: 6000, timeoutMs: 60000, enabled: true, isDefault: false };
  let r = await act("upsert_model_config", base); ok("I1 API oficial sem chave é recusada", r.s === 400 && r.j.error === "api_key_required", r);
  r = await act("upsert_model_config", { ...base, baseUrl: "http://127.0.0.1:4011/v1", apiKey: KEY }); ok("I2 endereço interno é recusado", r.s === 400, r);
  r = await act("upsert_model_config", { ...base, apiKey: KEY }); const id = r.j?.modelConfig?.id; ok("I3 salva com chave, sem devolvê-la", r.s === 200 && id && !r.text.includes(KEY) && !r.text.includes("encrypted"), r);
  const row = await prisma.lLMProviderConfig.findUniqueOrThrow({ where: { id } }); ok("I4 chave cifrada no banco", row.encryptedApiKey && !row.encryptedApiKey.includes(KEY));
  r = await adm("GET", "/api/admin"); ok("I5 painel mostra só a prévia", !r.text.includes(KEY) && !r.text.includes(row.encryptedApiKey!) && r.text.includes("chav…-123"));
  r = await act("test_model_config", { id }); ok("I6 teste aponta chave recusada pela OpenAI real", r.j?.probe?.detail === "http_401", r);
  r = await act("upsert_model_config", { ...base, id, baseUrl: "https://api.deepseek.com/v1" }); ok("I7 trocar o endereço exige nova chave", r.s === 400 && r.j.error === "api_key_required", r);
  r = await act("upsert_model_config", { ...base, id, name: "Oficial renomeada" }); ok("I8 editar sem redigitar mantém a chave", r.s === 200 && (await prisma.lLMProviderConfig.findUniqueOrThrow({ where: { id } })).encryptedApiKey === row.encryptedApiKey, r);
  await prisma.lLMProviderConfig.update({ where: { id }, data: { baseUrl: "http://127.0.0.1:4011/v1" } });
  r = await act("test_model_config", { id }); ok("I9 modelo que recusa parâmetros antigos responde", r.j?.probe?.ok, r);
  const antes = await prisma.lLMProviderConfig.findFirstOrThrow({ where: { tenantId: null, isDefault: true } });
  await prisma.$transaction([prisma.lLMProviderConfig.update({ where: { id: antes.id }, data: { isDefault: false } }), prisma.lLMProviderConfig.update({ where: { id }, data: { isDefault: true } })]);
  const job = await adm("POST", "/api/jobs", { title: "IA oficial", objective: "validar", primaryPlatform: "LinkedIn", context: "conteúdo de teste" }); let feito: { status: string; artifacts?: Array<{ content: string }> } | undefined;
  for (let i = 0; i < 20 && !["COMPLETED", "FAILED"].includes(feito?.status ?? ""); i++) { await new Promise((k) => setTimeout(k, 500)); feito = (await adm("GET", "/api/jobs")).j.jobs.find((k: { id: string }) => k.id === job.j.job?.id); }
  ok("I10 conteúdo sai pela IA oficial marcada como padrão", feito?.artifacts?.[0]?.content.includes("modelo-oficial"), job);
  await prisma.$transaction([prisma.lLMProviderConfig.update({ where: { id: antes.id }, data: { isDefault: true } }), prisma.lLMProviderConfig.update({ where: { id }, data: { isDefault: false, enabled: false } })]);
  ok("I11 sem ser superusuário não acessa", (await client()("POST", "/api/admin", { action: "test_model_config", payload: { id } })).s === 401);
}
main().catch((e) => { console.error(e); bad = 1; }).finally(async () => { await prisma.$disconnect(); console.log(bad ? `${bad} falha(s)` : "todos passaram"); process.exit(bad ? 1 : 0); });
