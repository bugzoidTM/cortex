import { notifyAlert } from "./alerts";
import { WooviChargeError } from "./woovi";

// Traduz falha da Woovi em resposta clara. Recusa de dados (400/422) é do cliente;
// qualquer outra coisa é venda perdida por nossa conta, então o operador é avisado.
export async function checkoutErrorResponse(error: unknown): Promise<Response | null> {
  if (error instanceof Error && error.message === "woovi_app_id_missing") {
    await notifyAlert("Checkout indisponível: chave da Woovi ausente");
    return Response.json({ ok: false, error: "woovi_not_configured" }, { status: 503 });
  }
  if (!(error instanceof WooviChargeError)) return null;

  console.error(JSON.stringify({ event: "woovi_charge_error", status: error.status, error: error.message }));
  if (error.status === 400 || error.status === 422) {
    return Response.json({ ok: false, error: "payment_data_rejected" }, { status: 422 });
  }
  await notifyAlert("Checkout falhou na Woovi — venda não concluída", { status: error.status, error: error.message });
  return Response.json({ ok: false, error: "payment_unavailable" }, { status: 502 });
}
