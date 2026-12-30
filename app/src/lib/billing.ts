import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createPixCharge, getOrder } from "./mercadopago";
import { sendTransactionalEmail } from "./email";
import { hashPassword, isSuperuserEmail, verifyPassword } from "./auth";
import { notifyAlert } from "./alerts";
import { prisma } from "./prisma";
import { isValidTaxId, normalizeTaxId } from "./tax-id";

export const SELF_SERVICE_PLANS = {
  starter: { name: "Plano Starter", amountCents: 9700, monthlyQuota: 300_000 },
  pro: { name: "Plano Pro", amountCents: 19700, monthlyQuota: 1_000_000 },
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;
const GRACE_DAYS = 5;
const PERIOD_DAYS = 30;
const RENEWAL_LEAD_DAYS = 3;
const FIRST_CHARGE_DAYS = 3;
// Inadimplente recebe nova cobrança Pix (a anterior expira em ~7 dias) por até 30 dias antes de desistirmos.
const PAST_DUE_RETRY_DAYS = 30;
// Checkout nunca pago vira lixo depois disso e libera o e-mail/slug para nova tentativa.
const ABANDONED_CHECKOUT_DAYS = 7;
// Janela em que conferimos no Mercado Pago cobranças ainda não confirmadas (cobre webhook perdido).
const RECONCILE_WINDOW_DAYS = 10;

type PlanKey = keyof typeof SELF_SERVICE_PLANS;

// O formulário envia "" no campo opcional deixado em branco.
const blankToUndefined = (value: unknown) => (typeof value === "string" && value.trim() === "" ? undefined : value);

export const checkoutSchema = z.object({
  plan: z.enum(["starter", "pro"]),
  name: z.string().min(2).max(120),
  company: z.string().min(2).max(120),
  email: z.string().email().transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(160),
  taxID: z.preprocess(blankToUndefined, z.string().max(24).refine(isValidTaxId, "cpf_cnpj_invalido").transform(normalizeTaxId).optional()),
});

export class BillingBlockedError extends Error {
  constructor(public readonly status: string, public readonly paymentLinkUrl?: string | null) {
    super("billing_blocked");
  }
}

export class CheckoutConflictError extends Error {
  constructor(public readonly reason: "email_in_use" | "already_subscribed") {
    super("checkout_conflict");
  }
}

export async function createSelfServiceCheckout(input: unknown) {
  const parsed = checkoutSchema.parse(input);

  // E-mails de superuser nunca nascem por autoatendimento (a conta admin é provisionada manualmente).
  if (isSuperuserEmail(parsed.email)) {
    throw new CheckoutConflictError("email_in_use");
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: parsed.email },
    include: { memberships: { include: { tenant: true }, orderBy: { createdAt: "asc" }, take: 1 } },
  });

  if (existingUser) {
    return createCheckoutForExistingAccount(existingUser.id, parsed);
  }

  const plan = SELF_SERVICE_PLANS[parsed.plan as PlanKey];
  const slug = await uniqueTenantSlug(parsed.company);
  const charge = await createFirstCycleCharge(parsed.plan, parsed);

  const result = await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: {
        slug,
        name: parsed.company,
        plan: parsed.plan,
        monthlyQuota: plan.monthlyQuota,
        brandProfile: {
          create: {
            tone: "formal, claro, objetivo e humano",
            audience: "cliente em onboarding self-service",
            promise: "gerar conteúdo útil no tom da marca com revisão humana",
            restrictions: ["sem promessas irreais", "sem jargão de guru"],
            sampleContent: "Conteúdo prático, verificável e orientado a resultado.",
          },
        },
      },
    });

    const user = await tx.user.create({
      data: { email: parsed.email, name: parsed.name, passwordHash: hashPassword(parsed.password) },
    });

    await tx.tenantMembership.create({ data: { tenantId: tenant.id, userId: user.id, role: "owner" } });

    const subscription = await tx.subscription.create({
      data: {
        tenantId: tenant.id,
        plan: parsed.plan,
        status: "PENDING",
        amountCents: plan.amountCents,
        monthlyQuota: plan.monthlyQuota,
      },
    });

    const invoice = await createInvoiceRecord(tx, tenant.id, subscription.id, plan.amountCents, charge);

    return { tenant, user, subscription, invoice };
  });

  await sendCheckoutCreatedEmail(parsed.email, result.user.id, parsed.name, charge.paymentLinkUrl);

  return {
    userId: result.user.id,
    tenantId: result.tenant.id,
    subscriptionId: result.subscription.id,
    invoiceId: result.invoice.id,
    correlationId: charge.correlationId,
    paymentLinkUrl: charge.paymentLinkUrl,
    brCode: charge.brCode,
    qrCodeImage: charge.qrCodeImage,
    expiresAt: charge.expiresAt,
  };
}

// Checkout com e-mail já cadastrado: exige a senha da conta e reaproveita o tenant existente.
// Cobre dois casos legítimos — retomar um checkout abandonado e fazer upgrade de trial para plano pago.
async function createCheckoutForExistingAccount(userId: string, parsed: z.infer<typeof checkoutSchema>) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { memberships: { include: { tenant: true }, orderBy: { createdAt: "asc" }, take: 1 } },
  });

  const membership = user.memberships[0];
  if (!membership || !verifyPassword(parsed.password, user.passwordHash)) {
    throw new CheckoutConflictError("email_in_use");
  }

  return startSubscription(user, membership.tenant.id, parsed.plan, { name: parsed.name, email: parsed.email, taxID: parsed.taxID });
}

// Assinatura a partir do painel: quem já está logado escolhe só o plano.
export async function createCheckoutForSession(userId: string, tenantId: string, plan: PlanKey) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return startSubscription(user, tenantId, plan, { name: user.name ?? user.email, email: user.email });
}

async function startSubscription(user: { id: string; name: string | null }, tenantId: string, planKey: PlanKey, customer: CheckoutCustomer) {
  const hasPaidAccess = await prisma.subscription.findFirst({
    where: { tenantId, status: { in: ["ACTIVE", "PAST_DUE"] } },
  });
  if (hasPaidAccess) {
    throw new CheckoutConflictError("already_subscribed");
  }

  const plan = SELF_SERVICE_PLANS[planKey];
  const charge = await createFirstCycleCharge(planKey, customer);

  const result = await prisma.$transaction(async (tx) => {
    // Assinaturas PENDING antigas (checkout abandonado) são supersedidas para não duplicar cobrança viva.
    await tx.subscription.updateMany({
      where: { tenantId, status: { in: ["PENDING", "INCOMPLETE"] } },
      data: { status: "CANCELED" },
    });
    await tx.paymentInvoice.updateMany({
      where: { tenantId, status: "PENDING" },
      data: { status: "CANCELED" },
    });

    const subscription = await tx.subscription.create({
      data: {
        tenantId,
        plan: planKey,
        status: "PENDING",
        amountCents: plan.amountCents,
        monthlyQuota: plan.monthlyQuota,
      },
    });

    const invoice = await createInvoiceRecord(tx, tenantId, subscription.id, plan.amountCents, charge);

    return { subscription, invoice };
  });

  await sendCheckoutCreatedEmail(customer.email, user.id, customer.name, charge.paymentLinkUrl);

  return {
    userId: user.id,
    tenantId,
    subscriptionId: result.subscription.id,
    invoiceId: result.invoice.id,
    correlationId: charge.correlationId,
    paymentLinkUrl: charge.paymentLinkUrl,
    brCode: charge.brCode,
    qrCodeImage: charge.qrCodeImage,
    expiresAt: charge.expiresAt,
  };
}

type CheckoutCustomer = { name: string; email: string; taxID?: string };

async function createFirstCycleCharge(planKey: PlanKey, customer: CheckoutCustomer) {
  const plan = SELF_SERVICE_PLANS[planKey];
  return createPixCharge({
    correlationId: `cortex_${planKey}_${randomBytes(12).toString("hex")}`,
    amountCents: plan.amountCents,
    description: `Cortex ${plan.name} - primeiro ciclo mensal`,
    customer: { name: customer.name, email: customer.email, taxID: customer.taxID },
    expiresInDays: FIRST_CHARGE_DAYS,
  });
}

type PixCharge = Awaited<ReturnType<typeof createPixCharge>>;
type PrismaTx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

function createInvoiceRecord(tx: PrismaTx, tenantId: string, subscriptionId: string, amountCents: number, charge: PixCharge) {
  return tx.paymentInvoice.create({
    data: {
      tenantId,
      subscriptionId,
      correlationId: charge.correlationId,
      providerChargeId: charge.orderId,
      amountCents,
      paymentLinkUrl: charge.paymentLinkUrl,
      brCode: charge.brCode,
      qrCodeImage: charge.qrCodeImage,
      expiresAt: charge.expiresAt,
      rawPayload: charge.raw as object,
    },
  });
}

async function sendCheckoutCreatedEmail(to: string, userId: string, name: string, paymentLinkUrl?: string | null) {
  await sendTransactionalEmail({
    to,
    userId,
    subject: "Seu checkout Cortex foi criado",
    text: `Olá ${name}, seu checkout do Cortex está pronto. Pague pelo Pix: ${paymentLinkUrl ?? "link indisponível"}`,
    html: `<p>Olá ${name}, seu checkout do Cortex está pronto.</p><p><a href="${paymentLinkUrl ?? "#"}">Pagar com Pix</a></p>`,
  }).catch(() => null);
}

export type PaymentSyncOutcome = "confirmed" | "already_paid" | "refunded" | "pending" | "amount_mismatch" | "not_found" | "paid_without_invoice";

const alertedOrders = new Set<string>();

// Única porta de liberação: lê o pedido no Mercado Pago e aplica o que ele disser.
// Webhook e conferência automática chamam a mesma função.
export async function syncPaymentOrder(orderId: string): Promise<{ outcome: PaymentSyncOutcome }> {
  const order = await getOrder(orderId);
  if (!order?.id || !order.external_reference) return { outcome: "not_found" };

  const paid = order.status === "processed";
  const returned = order.status === "refunded" || order.status === "charged_back";
  const invoice = await prisma.paymentInvoice.findUnique({ where: { correlationId: order.external_reference } });
  // A mesma conta Mercado Pago recebe por outros produtos: só avisa quando a cobrança é nossa.
  if (!invoice || invoice.providerChargeId !== order.id) {
    return { outcome: paid && order.external_reference.startsWith("cortex_") ? "paid_without_invoice" : "not_found" };
  }
  if (returned) {
    await endAccessAfterRefund(invoice.id, order.status as string);
    return { outcome: "refunded" };
  }
  if (!paid) return { outcome: "pending" };

  if (Math.round(Number(order.total_amount) * 100) !== invoice.amountCents) {
    if (!alertedOrders.has(order.id)) {
      alertedOrders.add(order.id);
      await notifyAlert("Cortex: valor pago diferente do cobrado — conta não liberada", { orderId: order.id, pago: order.total_amount, cobradoCentavos: invoice.amountCents });
    }
    return { outcome: "amount_mismatch" };
  }

  const paidAt = order.last_updated_date ? new Date(order.last_updated_date) : new Date();
  const result = await confirmInvoicePaid(invoice.correlationId, { paidAt, rawPayload: order as object });
  return { outcome: result.alreadyProcessed ? "already_paid" : "confirmed" };
}

// Devolução total ou contestação encerra a assinatura daquele pagamento.
async function endAccessAfterRefund(invoiceId: string, reason: string) {
  const invoice = await prisma.paymentInvoice.findUniqueOrThrow({ where: { id: invoiceId } });
  if (!invoice.subscriptionId) return;
  const ended = await prisma.subscription.updateMany({
    where: { id: invoice.subscriptionId, status: { in: ["ACTIVE", "PAST_DUE"] } },
    data: { status: "CANCELED" },
  });
  if (ended.count) {
    await notifyAlert("Cortex: pagamento devolvido, assinatura encerrada", { correlationId: invoice.correlationId, motivo: reason });
  }
}

export async function confirmInvoicePaid(correlationId: string, payment: { paidAt?: Date; rawPayload?: object } = {}) {
  const paidAt = payment.paidAt ?? new Date();

  const result = await prisma.$transaction(async (tx) => {
    const invoice = await tx.paymentInvoice.findUniqueOrThrow({
      where: { correlationId },
      include: { subscription: true, tenant: { include: { memberships: { include: { user: true }, take: 1 } } } },
    });

    // Idempotência atômica: webhook repetido e conferência automática podem chegar juntos.
    // Só quem consegue virar a invoice para PAID recalcula período e envia e-mail.
    const claimed = await tx.paymentInvoice.updateMany({
      where: { id: invoice.id, status: { not: "PAID" } },
      data: { status: "PAID", paidAt, rawPayload: payment.rawPayload },
    });
    if (claimed.count !== 1) {
      return { invoice, subscription: invoice.subscription, user: invoice.tenant.memberships[0]?.user, alreadyProcessed: true, duplicated: false };
    }
    const updatedInvoice = await tx.paymentInvoice.findUniqueOrThrow({ where: { id: invoice.id } });

    // Cliente que pagou dois links (o antigo e o novo) fica com pagamento a devolver.
    const duplicated = invoice.subscriptionId
      ? (await tx.subscription.count({ where: { tenantId: invoice.tenantId, status: "ACTIVE", id: { not: invoice.subscriptionId } } })) > 0
      : false;

    // Renovação paga antes do vencimento estende a partir do fim do período atual (sem perder dias).
    const periodBase =
      invoice.subscription?.currentPeriodEnd && invoice.subscription.currentPeriodEnd > paidAt
        ? invoice.subscription.currentPeriodEnd
        : paidAt;
    const periodEnd = new Date(periodBase.getTime() + PERIOD_DAYS * DAY_MS);

    const subscription = invoice.subscription
      ? await tx.subscription.update({
          where: { id: invoice.subscription.id },
          data: {
            status: "ACTIVE",
            currentPeriodStart: paidAt,
            currentPeriodEnd: periodEnd,
            pastDueSince: null,
          },
        })
      : null;

    if (subscription) {
      // Outros checkouts não pagos do mesmo cliente perdem o sentido após a ativação.
      await tx.subscription.updateMany({
        where: { tenantId: invoice.tenantId, id: { not: subscription.id }, status: { in: ["PENDING", "INCOMPLETE"] } },
        data: { status: "CANCELED" },
      });
      await tx.paymentInvoice.updateMany({
        where: { tenantId: invoice.tenantId, status: "PENDING", subscriptionId: { not: subscription.id } },
        data: { status: "CANCELED" },
      });
      await tx.tenant.update({
        where: { id: invoice.tenantId },
        data: { plan: subscription.plan, monthlyQuota: subscription.monthlyQuota },
      });
      // Plano pago usa o LLM gerenciado pela Nutef: a chave BYOK do trial sai de cena.
      await tx.tenantLlmCredential.updateMany({
        where: { tenantId: invoice.tenantId },
        data: { enabled: false },
      });
    }

    return { invoice: updatedInvoice, subscription, user: invoice.tenant.memberships[0]?.user, alreadyProcessed: false, duplicated };
  });

  if (result.duplicated) {
    await notifyAlert("Cortex: cliente com dois pagamentos ativos — conferir devolução", { correlationId });
  }

  if (!result.alreadyProcessed && result.user) {
    await sendTransactionalEmail({
      to: result.user.email,
      userId: result.user.id,
      subject: "Pagamento confirmado — Cortex liberado",
      text: "Recebemos seu pagamento. Sua assinatura Cortex está ativa e o painel já está liberado em https://cortex.nutef.com/painel",
      html: '<p>Recebemos seu pagamento. Sua assinatura Cortex está ativa.</p><p><a href="https://cortex.nutef.com/painel">Abrir meu painel</a></p>',
    }).catch(() => null);
  }

  return result;
}

// Confere no Mercado Pago as cobranças recentes que ainda não confirmamos. A liberação do
// cliente não pode depender só do webhook: se ele falhar ou estiver mal cadastrado, o Pix
// pago ficaria sem acesso. syncPaymentOrder é idempotente, então os dois convivem.
export async function reconcileRecentInvoices(now = new Date()) {
  const invoices = await prisma.paymentInvoice.findMany({
    where: { status: { not: "PAID" }, providerChargeId: { not: null }, createdAt: { gte: new Date(now.getTime() - RECONCILE_WINDOW_DAYS * DAY_MS) } },
    orderBy: { createdAt: "desc" },
    select: { providerChargeId: true },
    take: 50,
  });

  let recovered = 0;
  let failure: unknown = null;
  for (const invoice of invoices) {
    try {
      const { outcome } = await syncPaymentOrder(invoice.providerChargeId as string);
      if (outcome === "confirmed") recovered += 1;
    } catch (error) {
      failure = error;
    }
  }
  if (failure) throw failure;

  return { checked: invoices.length, recovered };
}

// Gera a cobrança do próximo ciclo (nova invoice PENDING + cobrança Pix) e avisa o titular.
// Idempotente por ciclo: os chamadores garantem que não há invoice PENDING viva antes de chamar.
export async function createRenewalInvoice(subscriptionId: string) {
  const subscription = await prisma.subscription.findUniqueOrThrow({
    where: { id: subscriptionId },
    include: { tenant: { include: { memberships: { include: { user: true }, take: 1 } } } },
  });

  const owner = subscription.tenant.memberships[0]?.user;
  if (!owner) {
    throw new Error("renewal_owner_missing");
  }

  const plan = SELF_SERVICE_PLANS[subscription.plan as PlanKey] ?? {
    name: `Plano ${subscription.plan}`,
    amountCents: subscription.amountCents,
    monthlyQuota: subscription.monthlyQuota,
  };
  const dueDate = subscription.currentPeriodEnd ? subscription.currentPeriodEnd.toLocaleDateString("pt-BR") : "em breve";
  // Assinatura que nunca ativou (checkout pendente) recebe cobrança de primeiro ciclo, não de renovação.
  const isFirstCycle = !subscription.currentPeriodStart;

  const charge = await createPixCharge({
    correlationId: `cortex_${subscription.plan}_renew_${randomBytes(12).toString("hex")}`,
    amountCents: subscription.amountCents,
    description: `Cortex ${plan.name} - ${isFirstCycle ? "primeiro ciclo mensal" : "renovação mensal"}`,
    customer: { name: owner.name ?? subscription.tenant.name, email: owner.email },
    expiresInDays: RENEWAL_LEAD_DAYS + 4,
  });

  const invoice = await prisma.paymentInvoice.create({
    data: {
      tenantId: subscription.tenantId,
      subscriptionId: subscription.id,
      correlationId: charge.correlationId,
      providerChargeId: charge.orderId,
      amountCents: subscription.amountCents,
      paymentLinkUrl: charge.paymentLinkUrl,
      brCode: charge.brCode,
      qrCodeImage: charge.qrCodeImage,
      expiresAt: charge.expiresAt,
      rawPayload: charge.raw as object,
    },
  });

  await sendTransactionalEmail({
    to: owner.email,
    userId: owner.id,
    subject: "Sua assinatura Cortex vence em breve — renove via Pix",
    text: `Olá ${owner.name ?? ""}, sua assinatura ${plan.name} vence em ${dueDate}. Renove via Pix para manter o acesso: ${charge.paymentLinkUrl ?? "link indisponível"}`,
    html: `<p>Olá ${owner.name ?? ""}, sua assinatura <b>${plan.name}</b> vence em ${dueDate}.</p><p><a href="${charge.paymentLinkUrl ?? "#"}">Renovar com Pix</a></p>`,
  }).catch(() => null);

  return invoice;
}

// Agenda (ou desfaz) o cancelamento no fim do período vigente. Não corta acesso já pago.
export async function setSubscriptionCancelAtPeriodEnd(tenantId: string, cancel: boolean) {
  const subscription = await prisma.subscription.findFirst({
    where: { tenantId, status: { in: ["ACTIVE", "PAST_DUE"] } },
    orderBy: { createdAt: "desc" },
    include: { tenant: { include: { memberships: { include: { user: true }, take: 1 } } } },
  });

  if (!subscription) {
    return null;
  }

  const updated = await prisma.subscription.update({
    where: { id: subscription.id },
    data: { cancelAtPeriodEnd: cancel },
  });

  const owner = subscription.tenant.memberships[0]?.user;
  if (owner) {
    const endDate = subscription.currentPeriodEnd ? subscription.currentPeriodEnd.toLocaleDateString("pt-BR") : "o fim do período vigente";
    await sendTransactionalEmail({
      to: owner.email,
      userId: owner.id,
      subject: cancel ? "Cancelamento da assinatura Cortex agendado" : "Cancelamento da assinatura Cortex revertido",
      text: cancel
        ? `Seu cancelamento foi registrado. O acesso continua até ${endDate} e nenhuma nova cobrança será gerada. Se mudar de ideia, reative pelo console.`
        : "O cancelamento agendado foi revertido. Sua assinatura Cortex segue ativa e será renovada normalmente.",
    }).catch(() => null);
  }

  return updated;
}

// Estado de assinatura resumido para o console do cliente.
export async function getTenantBillingSummary(tenantId: string) {
  const now = new Date();
  const pendingInvoiceInclude = {
    invoices: {
      where: { status: "PENDING" as const, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" as const },
      take: 1,
    },
  };
  // Mesma regra do gate: ACTIVE tem precedência sobre um checkout PENDING mais novo.
  const subscription =
    (await prisma.subscription.findFirst({
      where: { tenantId, status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
      include: pendingInvoiceInclude,
    })) ??
    (await prisma.subscription.findFirst({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
      include: pendingInvoiceInclude,
    }));

  if (!subscription) {
    return null;
  }

  return {
    plan: subscription.plan,
    status: subscription.status,
    amountCents: subscription.amountCents,
    currentPeriodEnd: subscription.currentPeriodEnd,
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
    pendingInvoice: subscription.invoices[0]
      ? { paymentLinkUrl: subscription.invoices[0].paymentLinkUrl, expiresAt: subscription.invoices[0].expiresAt }
      : null,
  };
}

// Garante um link de pagamento pagável para uma assinatura bloqueada/pendente:
// expira invoices Pix mortas e gera cobrança nova quando não sobra nenhuma viva.
export async function ensureUsablePaymentLink(subscriptionId: string): Promise<string | null> {
  const now = new Date();
  await prisma.paymentInvoice.updateMany({
    where: { subscriptionId, status: "PENDING", expiresAt: { lt: now } },
    data: { status: "EXPIRED" },
  });

  const alive = await prisma.paymentInvoice.findFirst({
    where: { subscriptionId, status: "PENDING" },
    orderBy: { createdAt: "desc" },
  });
  if (alive?.paymentLinkUrl) {
    return alive.paymentLinkUrl;
  }

  try {
    const invoice = await createRenewalInvoice(subscriptionId);
    return invoice.paymentLinkUrl;
  } catch (error) {
    console.error(JSON.stringify({ event: "ensure_payment_link_error", subscriptionId, error: error instanceof Error ? error.message : "unknown" }));
    return null;
  }
}

// Rotina periódica do worker: expira invoices Pix vencidas, finaliza cancelamentos agendados,
// gera cobranças de renovação perto do vencimento, re-cobra inadimplentes recentes,
// marca inadimplência além da carência e limpa checkouts abandonados.
export async function runBillingRenewalCycle(now = new Date()) {
  // Invoice Pix morta não pode continuar PENDING: é ela que trava a geração de nova cobrança.
  const expiredInvoices = await prisma.paymentInvoice.updateMany({
    where: { status: "PENDING", expiresAt: { lt: now } },
    data: { status: "EXPIRED" },
  });

  // Cancelamento agendado vence junto com o período: sem nova cobrança, acesso encerra.
  const canceled = await prisma.subscription.updateMany({
    where: { status: { in: ["ACTIVE", "PAST_DUE"] }, cancelAtPeriodEnd: true, currentPeriodEnd: { lt: now } },
    data: { status: "CANCELED" },
  });

  const renewalThreshold = new Date(now.getTime() + RENEWAL_LEAD_DAYS * DAY_MS);
  const dueSoon = await prisma.subscription.findMany({
    where: {
      status: "ACTIVE",
      cancelAtPeriodEnd: false,
      currentPeriodEnd: { lte: renewalThreshold },
      invoices: { none: { status: "PENDING" } },
    },
    select: { id: true },
    take: 100,
  });

  // Inadimplente recente ainda merece um caminho de volta: nova cobrança quando a anterior expirou.
  const pastDueRetryAfter = new Date(now.getTime() - PAST_DUE_RETRY_DAYS * DAY_MS);
  const pastDueRetry = await prisma.subscription.findMany({
    where: {
      status: "PAST_DUE",
      cancelAtPeriodEnd: false,
      pastDueSince: { gte: pastDueRetryAfter },
      invoices: { none: { status: "PENDING" } },
    },
    select: { id: true },
    take: 100,
  });

  let renewalsCreated = 0;
  for (const sub of [...dueSoon, ...pastDueRetry]) {
    try {
      await createRenewalInvoice(sub.id);
      renewalsCreated += 1;
    } catch (error) {
      console.error(JSON.stringify({ event: "renewal_invoice_error", subscriptionId: sub.id, error: error instanceof Error ? error.message : "unknown" }));
    }
  }

  // Vencidas além da carência viram PAST_DUE (o acesso é cortado no ponto de gasto).
  const hardBlockBefore = new Date(now.getTime() - GRACE_DAYS * DAY_MS);
  await prisma.subscription.updateMany({
    where: { status: "ACTIVE", currentPeriodEnd: { lt: hardBlockBefore }, pastDueSince: null },
    data: { pastDueSince: now },
  });
  const overdue = await prisma.subscription.updateMany({
    where: { status: "ACTIVE", currentPeriodEnd: { lt: hardBlockBefore } },
    data: { status: "PAST_DUE" },
  });

  const abandonedCleaned = await cleanupAbandonedCheckouts(now);

  return {
    renewalsCreated,
    markedPastDue: overdue.count,
    expiredInvoices: expiredInvoices.count,
    canceledSubscriptions: canceled.count,
    abandonedCheckoutsCleaned: abandonedCleaned,
  };
}

// Remove contas de checkout self-service que nunca pagaram: libera o e-mail e o slug
// para uma nova tentativa de compra. Só toca tenants sem nenhum uso e sem pagamento.
async function cleanupAbandonedCheckouts(now: Date) {
  const cutoff = new Date(now.getTime() - ABANDONED_CHECKOUT_DAYS * DAY_MS);
  const abandoned = await prisma.tenant.findMany({
    where: {
      plan: { in: Object.keys(SELF_SERVICE_PLANS) },
      createdAt: { lt: cutoff },
      // `some` protege tenant provisionado manualmente (sem assinatura) de ser varrido;
      // `every` garante que nenhuma assinatura chegou a ativar.
      subscriptions: {
        some: {},
        every: { status: { in: ["PENDING", "INCOMPLETE", "CANCELED"] }, currentPeriodStart: null },
      },
      paymentInvoices: { none: { status: "PAID" } },
      jobs: { none: {} },
      artifacts: { none: {} },
    },
    include: { memberships: { select: { userId: true } } },
    take: 50,
  });

  let cleaned = 0;
  for (const tenant of abandoned) {
    try {
      await prisma.$transaction(async (tx) => {
        for (const membership of tenant.memberships) {
          const otherMemberships = await tx.tenantMembership.count({
            where: { userId: membership.userId, tenantId: { not: tenant.id } },
          });
          if (otherMemberships === 0) {
            await tx.user.delete({ where: { id: membership.userId } });
          }
        }
        await tx.tenant.delete({ where: { id: tenant.id } });
      });
      cleaned += 1;
    } catch (error) {
      console.error(JSON.stringify({ event: "abandoned_checkout_cleanup_error", tenantId: tenant.id, error: error instanceof Error ? error.message : "unknown" }));
    }
  }

  if (cleaned > 0) {
    await notifyAlert(`Limpeza de checkouts abandonados: ${cleaned} tenant(s) removido(s)`, { cleaned });
  }

  return cleaned;
}

// paymentLink: false para checagem automática. Sem ninguém na tela, bloquear não pode criar cobrança.
export async function assertTenantBillingActive(tenantId: string, { paymentLink = true }: { paymentLink?: boolean } = {}) {
  // Uma assinatura ACTIVE sempre vence: um checkout PENDING mais novo (upgrade/troca de plano
  // ainda não pago) não pode bloquear quem já tem acesso pago vigente.
  const subscription =
    (await prisma.subscription.findFirst({ where: { tenantId, status: "ACTIVE" }, orderBy: { createdAt: "desc" } })) ??
    (await prisma.subscription.findFirst({ where: { tenantId }, orderBy: { createdAt: "desc" } }));

  // Tenant sem assinatura (beta/trial provisionado fora do checkout) não passa pelo billing.
  if (!subscription) {
    return null;
  }

  // Checkout aberto e ainda não pago não tira o acesso que a conta já tinha: quem está no
  // teste (ou no beta) segue pelas regras desse plano até o pagamento entrar.
  if (!subscription.currentPeriodStart && subscription.status !== "ACTIVE") {
    const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { plan: true } });
    if (!(tenant.plan in SELF_SERVICE_PLANS)) {
      return null;
    }
  }

  const now = new Date();

  if (subscription.status === "CANCELED") {
    throw new BillingBlockedError("CANCELED", null);
  }

  if (subscription.status === "PENDING" || subscription.status === "INCOMPLETE" || subscription.status === "PAST_DUE") {
    throw new BillingBlockedError(subscription.status, paymentLink ? await ensureUsablePaymentLink(subscription.id) : null);
  }

  // ACTIVE vencida: dentro da carência mantém acesso; além dela vira PAST_DUE e bloqueia.
  if (subscription.currentPeriodEnd && subscription.currentPeriodEnd < now) {
    const pastDueSince = subscription.pastDueSince ?? subscription.currentPeriodEnd;
    const hardBlockAt = new Date(pastDueSince.getTime() + GRACE_DAYS * DAY_MS);

    if (hardBlockAt < now) {
      await prisma.subscription.update({ where: { id: subscription.id }, data: { status: "PAST_DUE", pastDueSince } });
      throw new BillingBlockedError("PAST_DUE", paymentLink ? await ensureUsablePaymentLink(subscription.id) : null);
    }

    if (!subscription.pastDueSince) {
      await prisma.subscription.update({ where: { id: subscription.id }, data: { pastDueSince } });
    }
  }

  return subscription;
}

export async function uniqueTenantSlug(company: string) {
  const base = company
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "cliente";

  for (let i = 0; i < 20; i += 1) {
    const slug = i === 0 ? base : `${base}-${i + 1}`;
    const exists = await prisma.tenant.findUnique({ where: { slug } });
    if (!exists) return slug;
  }
  return `${base}-${randomBytes(4).toString("hex")}`;
}
