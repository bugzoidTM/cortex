import { assertTenantBillingActive, BillingBlockedError } from "./billing";
import { prisma } from "./prisma";
import { assertTrialAllowance, assertTrialNotExpired, TRIAL_PLAN, TrialBlockedError } from "./trial";

// Porta única de acesso aos recursos do produto: assinatura em dia ou teste dentro do prazo.
// `needsAi` exige também a chave própria no teste (a IA gerenciada é dos planos pagos).
export async function assertTenantAccess(tenantId: string, { needsAi, paymentLink }: { needsAi: boolean; paymentLink?: boolean }) {
  await assertTenantBillingActive(tenantId, { paymentLink });
  if (needsAi) await assertTrialAllowance(tenantId);
  else await assertTrialNotExpired(tenantId);
}

export async function isTrialTenant(tenantId: string) {
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { plan: true } });
  return tenant.plan === TRIAL_PLAN;
}

export function accessErrorResponse(error: unknown): Response | null {
  if (error instanceof BillingBlockedError) {
    return Response.json({ ok: false, error: "billing_blocked", status: error.status, paymentLinkUrl: error.paymentLinkUrl }, { status: 402 });
  }
  if (error instanceof TrialBlockedError) {
    return Response.json({ ok: false, error: error.reason, trialEndsAt: error.trialEndsAt }, { status: error.reason === "trial_expired" ? 402 : 422 });
  }
  return null;
}
