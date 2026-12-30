import { notifyAlert } from "@/lib/alerts";
import { syncPaymentOrder } from "@/lib/billing";
import { getMercadoPagoWebhookSecret, isValidWebhookSignature } from "@/lib/mercadopago";

export const dynamic = "force-dynamic";

// Aviso do Mercado Pago, evento "Order". O corpo não é usado para decidir nada: a assinatura
// prova a origem e o estado do pagamento é lido na API. Falha aqui devolve 5xx e o Mercado
// Pago reenvia; a conferência automática do worker cobre o resto.
export async function POST(request: Request) {
  const url = new URL(request.url);
  const body = (await request.json().catch(() => null)) as { type?: string; data?: { id?: unknown } } | null;
  const type = url.searchParams.get("type") ?? body?.type;
  const dataId = url.searchParams.get("data.id") ?? (typeof body?.data?.id === "string" ? body.data.id : null);

  const secret = getMercadoPagoWebhookSecret();
  if (!secret) {
    return Response.json({ ok: false, error: "webhook_secret_not_configured" }, { status: 503 });
  }
  if (!dataId || !isValidWebhookSignature({ secret, dataId, signature: request.headers.get("x-signature"), requestId: request.headers.get("x-request-id") })) {
    return Response.json({ ok: false, error: "invalid_signature" }, { status: 401 });
  }
  if (type !== "order") {
    return Response.json({ ok: true, ignored: true, type: type ?? null });
  }

  const { outcome } = await syncPaymentOrder(dataId);
  // Pagamento real sem conta correspondente: compra que falhou no meio. Alguém precisa olhar.
  if (outcome === "paid_without_invoice") {
    await notifyAlert("Mercado Pago: pagamento sem conta correspondente — conferir", { orderId: dataId });
  }
  return Response.json({ ok: true, outcome });
}
