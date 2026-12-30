import { createSession, setSessionCookie } from "@/lib/auth";
import { CheckoutConflictError, createSelfServiceCheckout } from "@/lib/billing";
import { checkoutErrorResponse } from "@/lib/checkout-errors";
import { checkRateLimit, getClientIp, ipRateLimitKey, RateLimitExceededError } from "@/lib/rate-limit";
import { cookies } from "next/headers";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

const CHECKOUT_WINDOW_SECONDS = 60 * 60;
const CHECKOUT_MAX_PER_IP = 8;

export async function POST(request: Request) {
  try {
    await checkRateLimit({
      key: ipRateLimitKey("checkout", getClientIp(request)),
      action: "checkout",
      limit: CHECKOUT_MAX_PER_IP,
      windowSeconds: CHECKOUT_WINDOW_SECONDS,
    });

    const body = await request.json().catch(() => null);
    const { userId, ...checkout } = await createSelfServiceCheckout(body);

    // A senha acabou de ser criada ou conferida: o cliente já sai do checkout logado,
    // acompanha o pagamento e entra no painel assim que o Pix cair.
    const session = await createSession(userId);
    const cookie = setSessionCookie(session.token, session.expiresAt);
    (await cookies()).set(cookie.name, cookie.value, cookie.options);

    return Response.json(
      {
        ok: true,
        checkout,
        paymentLinkUrl: checkout.paymentLinkUrl,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof RateLimitExceededError) {
      return Response.json({ ok: false, error: "rate_limited", retryAfterSeconds: error.retryAfterSeconds }, { status: 429 });
    }
    if (error instanceof ZodError) {
      const invalidTaxId = error.issues.some((issue) => issue.path[0] === "taxID");
      return Response.json({ ok: false, error: invalidTaxId ? "invalid_tax_id" : "invalid_input", issues: error.flatten() }, { status: 400 });
    }
    if (error instanceof CheckoutConflictError) {
      const errorCode = error.reason === "already_subscribed" ? "tenant_already_subscribed" : "email_or_company_already_exists";
      return Response.json({ ok: false, error: errorCode }, { status: 409 });
    }
    const failed = await checkoutErrorResponse(error);
    if (failed) return failed;
    if (error instanceof Error && error.message.includes("Unique constraint")) {
      return Response.json({ ok: false, error: "email_or_company_already_exists" }, { status: 409 });
    }
    throw error;
  }
}
