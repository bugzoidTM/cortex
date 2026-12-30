import { existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { join } from "node:path";

const root = process.cwd();
const files = {
  schema: join(root, "prisma/schema.prisma"),
  pkg: join(root, "package.json"),
  billing: join(root, "src/lib/billing.ts"),
  mercadopago: join(root, "src/lib/mercadopago.ts"),
  email: join(root, "src/lib/email.ts"),
  checkoutRoute: join(root, "src/app/api/checkout/route.ts"),
  webhookRoute: join(root, "src/app/api/webhooks/mercadopago/route.ts"),
  forgotRoute: join(root, "src/app/api/auth/forgot-password/route.ts"),
  resetRoute: join(root, "src/app/api/auth/reset-password/route.ts"),
  checkoutUi: join(root, "src/app/components/self-service-checkout.tsx"),
  recoveryUi: join(root, "src/app/components/password-recovery.tsx"),
  authCard: join(root, "src/app/components/auth-card.tsx"),
  plansUi: join(root, "src/app/components/plans.ts"),
  access: join(root, "src/lib/access.ts"),
  jobsRoute: join(root, "src/app/api/jobs/route.ts"),
  mediaRoute: join(root, "src/app/api/media/generate/route.ts"),
  publicationsRoute: join(root, "src/app/api/publications/route.ts"),
  runtime: join(root, "src/app/api/runtime/route.ts"),
  docs: join(root, "docs/pagamento-mercado-pago.md"),
  stack: join(root, "../deploy/cortex-stack.yml"),
};

for (const [name, path] of Object.entries(files)) {
  assert.ok(existsSync(path), `${name} precisa existir em ${path}`);
}

const schema = readFileSync(files.schema, "utf8");
for (const text of [
  "model Subscription",
  "model PaymentInvoice",
  "model PasswordResetToken",
  "model EmailMessage",
  "correlationId",
  "providerChargeId",
  "paymentLinkUrl",
  "currentPeriodEnd",
  "pastDueSince",
  "SubscriptionStatus",
  "InvoiceStatus",
]) assert.ok(schema.includes(text), `schema precisa conter ${text}`);

const billing = readFileSync(files.billing, "utf8");
for (const text of [
  "SELF_SERVICE_PLANS",
  "createSelfServiceCheckout",
  "syncPaymentOrder",
  "confirmInvoicePaid",
  "assertTenantBillingActive",
  "BillingBlockedError",
  "createPixCharge",
  "sendTransactionalEmail",
]) assert.ok(billing.includes(text), `billing precisa conter ${text}`);

const mercadopago = readFileSync(files.mercadopago, "utf8");
for (const text of ["MERCADOPAGO_ACCESS_TOKEN", "MERCADOPAGO_WEBHOOK_SECRET", "/v1/orders", "x-idempotency-key", "timingSafeEqual", "/sandbox/"])
  assert.ok(mercadopago.includes(text), `mercadopago lib precisa conter ${text}`);

const email = readFileSync(files.email, "utf8");
for (const text of ["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "EmailMessage", "sendTransactionalEmail", "nodemailer"]) {
  assert.ok(email.includes(text), `email lib precisa conter ${text}`);
}

const checkoutRoute = readFileSync(files.checkoutRoute, "utf8");
for (const text of ["POST", "createSelfServiceCheckout", "paymentLinkUrl", "checkout"])
  assert.ok(checkoutRoute.includes(text), `checkout route precisa conter ${text}`);

const webhookRoute = readFileSync(files.webhookRoute, "utf8");
for (const text of ["isValidWebhookSignature", "syncPaymentOrder", "invalid_signature"])
  assert.ok(webhookRoute.includes(text), `webhook route precisa conter ${text}`);
assert.ok(!webhookRoute.includes("confirmInvoicePaid"), "webhook não pode confirmar pagamento sem consultar o Mercado Pago");

const forgotRoute = readFileSync(files.forgotRoute, "utf8");
const resetRoute = readFileSync(files.resetRoute, "utf8");
assert.ok(forgotRoute.includes("PasswordResetToken") && forgotRoute.includes("sendTransactionalEmail"), "forgot-password deve criar token e enviar email");
assert.ok(resetRoute.includes("hashPassword") && resetRoute.includes("tokenHash"), "reset-password deve validar token e atualizar senha");

// Todo recurso que custa ou publica passa pela mesma porta de acesso.
const access = readFileSync(files.access, "utf8");
assert.ok(access.includes("assertTenantBillingActive") && access.includes("assertTrialAllowance"), "access deve checar assinatura e teste");
assert.ok(access.includes("billing_blocked"), "access deve retornar erro billing_blocked");
for (const name of ["jobsRoute", "mediaRoute", "publicationsRoute"]) {
  const route = readFileSync(files[name], "utf8");
  assert.ok(route.includes("await assertTenantAccess("), `${name} deve bloquear conta sem acesso`);
  assert.ok(route.includes("accessErrorResponse(error)"), `${name} deve traduzir o bloqueio em resposta`);
}

const ui = readFileSync(files.checkoutUi, "utf8");
for (const text of ["/api/checkout", "/api/billing", "Gerar Pix", "paymentLinkUrl", "brCode", "qrCodeImage", "/termos", "/privacidade"])
  assert.ok(ui.includes(text), `UI checkout precisa conter ${text}`);
assert.ok(readFileSync(files.authCard, "utf8").includes("Esqueci minha senha"), "login deve oferecer recuperação de senha");
const recovery = readFileSync(files.recoveryUi, "utf8");
assert.ok(recovery.includes("/api/auth/forgot-password") && recovery.includes("/api/auth/reset-password"), "recuperação deve pedir link e redefinir");

// O preço mostrado ao cliente tem que ser o preço cobrado.
const plansUi = readFileSync(files.plansUi, "utf8");
for (const [id, cents] of [...billing.matchAll(/^ {2}(\w+): \{ name: "[^"]+", amountCents: (\d+)/gm)].map((m) => [m[1], Number(m[2])])) {
  assert.ok(plansUi.includes(`id: "${id}"`) && plansUi.includes(`price: "R$ ${cents / 100}"`), `preço exibido do plano ${id} diverge do cobrado`);
}

const runtime = readFileSync(files.runtime, "utf8");
assert.ok(runtime.includes("getPaymentRuntimeStatus") && runtime.includes("email"), "runtime deve expor status sanitizado de pagamento e email");

const docs = readFileSync(files.docs, "utf8");
for (const text of ["Orders API", "/api/webhooks/mercadopago", "MERCADOPAGO_ACCESS_TOKEN_FILE", "MERCADOPAGO_WEBHOOK_SECRET_FILE"])
  assert.ok(docs.includes(text), `docs de pagamento devem conter ${text}`);
const stack = readFileSync(files.stack, "utf8");
assert.ok(!stack.includes("ALLOW_SANDBOX") && !/woovi/i.test(stack), "produção não pode aceitar sandbox nem depender da Woovi");

const pkg = JSON.parse(readFileSync(files.pkg, "utf8"));
assert.equal(pkg.scripts["test:self-service-billing"], "node scripts/test-self-service-billing-contract.mjs");
assert.ok(pkg.dependencies.nodemailer, "nodemailer deve ser dependência");

console.log("Contrato self-service billing Mercado Pago + e-mails OK");
