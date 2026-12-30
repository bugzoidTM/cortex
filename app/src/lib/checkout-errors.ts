import { notifyAlert } from "./alerts";
import { PaymentNotConfiguredError, PaymentProviderError } from "./mercadopago";

// Traduz falha do Mercado Pago em resposta clara. Toda falha aqui é venda que não
// aconteceu, então o operador é avisado.
export async function checkoutErrorResponse(error: unknown): Promise<Response | null> {
  if (error instanceof PaymentNotConfiguredError) {
    await notifyAlert("Checkout indisponível: Mercado Pago sem configuração válida", { motivo: error.message });
    return Response.json({ ok: false, error: "payment_not_configured" }, { status: 503 });
  }
  if (!(error instanceof PaymentProviderError)) return null;

  console.error(JSON.stringify({ event: "payment_charge_error", status: error.status, error: error.message }));
  await notifyAlert("Checkout falhou no Mercado Pago — venda não concluída", { status: error.status, error: error.message });
  const rejected = error.status === 400 || error.status === 422;
  return Response.json({ ok: false, error: rejected ? "payment_data_rejected" : "payment_unavailable" }, { status: rejected ? 422 : 502 });
}
