// Renovação, inadimplência, cancelamento, histórico e proteção de rede contra um banco LOCAL.
import { prisma } from "../../src/lib/prisma";
import { assertTenantBillingActive, createSelfServiceCheckout, handleWooviChargeCompleted, runBillingRenewalCycle, setSubscriptionCancelAtPeriodEnd } from "../../src/lib/billing";
import { disconnectSocial } from "../../src/lib/social";
import { isPublicIp, postJsonToPublicUrl } from "../../src/lib/public-http";
import { isValidTaxId } from "../../src/lib/tax-id";
const DAY = 864e5; let bad = 0; const ok = (n: string, c: boolean, d: unknown = "") => { if (!c) bad++; console.log(`${c ? "OK   " : "FALHA"} ${n}${c ? "" : " -> " + JSON.stringify(d)}`); };
const blocked = (t: string) => assertTenantBillingActive(t).then(() => "liberado", (e) => e.status ?? e.message);
const pay = (id: string) => handleWooviChargeCompleted({ charge: { correlationID: id } });
async function main() {
  const R = Date.now().toString(36);
  const c = await createSelfServiceCheckout({ plan: "starter", name: "Ciclo", company: "Ciclo " + R, email: `ciclo-${R}@example.test`, password: "senha-local-teste-1", phone: "", taxID: "" });
  const sub = () => prisma.subscription.findUniqueOrThrow({ where: { id: c.subscriptionId }, include: { invoices: { orderBy: { createdAt: "desc" } } } });
  await pay(c.correlationID); 
  const em = (d: number) => prisma.subscription.update({ where: { id: c.subscriptionId }, data: { currentPeriodEnd: new Date(Date.now() + d * DAY) } });
  await em(5); await runBillingRenewalCycle(); ok("R1 5 dias antes: não cobra", (await sub()).invoices.length === 1);
  await em(2); await runBillingRenewalCycle(); await runBillingRenewalCycle(); let s = await sub(); ok("R2 2 dias antes: gera uma cobrança só", s.invoices.length === 2, s.invoices.length); const fimR = s.currentPeriodEnd!.getTime();
  await pay(s.invoices[0].wooviCorrelationID); s = await sub(); ok("R3 renovar antes não perde dias", Math.round((s.currentPeriodEnd!.getTime() - fimR) / DAY) === 30);
  const past = (d: number) => prisma.subscription.update({ where: { id: s.id }, data: { currentPeriodEnd: new Date(Date.now() - d * DAY), pastDueSince: null } });
  await past(2); ok("R4 vencido há 2 dias: carência mantém acesso", (await blocked(c.tenantId)) === "liberado");
  await past(6); ok("R5 vencido há 6 dias: bloqueia", (await blocked(c.tenantId)) === "PAST_DUE");
  s = await sub(); ok("R6 bloqueado recebe Pix pagável", s.invoices[0].status === "PENDING" && s.invoices[0].expiresAt! > new Date());
  await pay(s.invoices[0].wooviCorrelationID); s = await sub(); const dias = (s.currentPeriodEnd!.getTime() - Date.now()) / DAY; ok("R7 pagou o atraso: volta com 30 dias", (await blocked(c.tenantId)) === "liberado" && dias > 29.9 && dias < 30.1, dias);
  await setSubscriptionCancelAtPeriodEnd(c.tenantId, true); await past(1); await runBillingRenewalCycle(); ok("R8 cancelado encerra no fim do período", (await blocked(c.tenantId)) === "CANCELED");
  const v = await createSelfServiceCheckout({ plan: "pro", name: "Ciclo", company: "x y", email: `ciclo-${R}@example.test`, password: "senha-local-teste-1" }); await pay(v.correlationID); ok("R9 cliente cancelado consegue voltar", (await blocked(c.tenantId)) === "liberado");
  const con = await prisma.socialConnection.create({ data: { tenantId: c.tenantId, platform: "linkedin", externalId: "x", externalUrn: "x", encryptedToken: "x", tokenExpiresAt: new Date(Date.now() + DAY) } });
  const base = { tenantId: c.tenantId, connectionId: con.id, platform: "linkedin", authorUrn: "x", commentary: "x" };
  await prisma.publication.createMany({ data: [{ ...base, status: "PUBLISHED" }, { ...base, status: "PENDING", scheduledFor: new Date(Date.now() + DAY) }] });
  await disconnectSocial(c.tenantId, "linkedin"); const ps = (await prisma.publication.findMany({ where: { tenantId: c.tenantId }, orderBy: { status: "asc" } })).map((p) => p.status).sort(); ok("H1 desconectar mantém histórico e cancela agendado", ps.join() === "CANCELLED,PUBLISHED", ps);
  for (const ip of ["127.0.0.1", "10.0.1.84", "172.18.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "64:ff9b::a00:1", "2002:7f00:1::"]) ok(`S1 ${ip} não é público`, !isPublicIp(ip));
  ok("S2 IPs públicos aceitos", isPublicIp("8.8.8.8") && isPublicIp("2606:4700:4700::1111"));
  const call = (u: string) => postJsonToPublicUrl(u, {}, {}, AbortSignal.timeout(9000)).then((r) => String(r.status), (e) => e.message);
  const [reb, pub] = await Promise.all([call("https://localtest.me/v1"), call("https://closeai.nutef.com/v1/chat/completions")]);
  ok("S3 domínio público apontando p/ 127.0.0.1 é barrado", reb === "url_not_allowed", reb); ok("S4 provedor público responde (401 sem chave)", pub === "401", pub);
  ok("T1 CPF/CNPJ", isValidTaxId("61.348.590/0001-32") && isValidTaxId("529.982.247-25") && isValidTaxId("12.ABC.345/01DE-35") && !isValidTaxId("61.348.590/0001-33") && !isValidTaxId("111.111.111-11"));
  console.log(bad ? `${bad} falha(s)` : "todos passaram");
}
main().catch((e) => { console.error(e); bad = 1; }).finally(async () => { await prisma.$disconnect(); process.exit(bad ? 1 : 0); });
