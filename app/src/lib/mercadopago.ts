import { createHmac, timingSafeEqual } from "node:crypto";
import { readSecretEnv } from "./runtime-config";

// Pix pela API de Orders do Mercado Pago (Checkout Transparente): o QR fica dentro do Cortex.
// O aviso (webhook) só diz QUAL pedido olhar; o status vale pelo que a API responde.
const DEFAULT_API_BASE_URL = "https://api.mercadopago.com";
const TIMEOUT_MS = 15_000;
const ORDER_ID = /^[A-Za-z0-9_-]{1,64}$/;

type PixChargeInput = {
  correlationId: string;
  amountCents: number;
  description: string;
  customer: { name: string; email: string; taxID?: string };
  expiresInDays: number;
};

export type MercadoPagoOrder = {
  id?: string;
  status?: string;
  status_detail?: string;
  external_reference?: string;
  total_amount?: string;
  last_updated_date?: string;
  transactions?: {
    payments?: Array<{ payment_method?: { ticket_url?: string; qr_code?: string; qr_code_base64?: string } }>;
  };
};

// Recusa ou queda do Mercado Pago. 400/422 = dado recusado; o resto é indisponibilidade.
export class PaymentProviderError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "PaymentProviderError";
  }
}

export class PaymentNotConfiguredError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "PaymentNotConfiguredError";
  }
}

const apiBaseUrl = () => (process.env.MERCADOPAGO_API_BASE_URL ?? DEFAULT_API_BASE_URL).replace(/\/$/, "");
const accessToken = () => readSecretEnv("MERCADOPAGO_ACCESS_TOKEN");
export const getMercadoPagoWebhookSecret = () => readSecretEnv("MERCADOPAGO_WEBHOOK_SECRET");

export function getPaymentRuntimeStatus() {
  return {
    provider: "mercadopago",
    configured: Boolean(accessToken()),
    webhookSecretConfigured: Boolean(getMercadoPagoWebhookSecret()),
    sandbox: sandboxAllowed(),
  };
}

// Só o ambiente de teste liga isto. Sem a trava, uma credencial de teste em produção
// geraria Pix que ninguém consegue pagar e liberaria conta sem dinheiro.
function sandboxAllowed() {
  return process.env.MERCADOPAGO_ALLOW_SANDBOX === "1";
}

async function call(path: string, init: RequestInit = {}) {
  const token = accessToken();
  if (!token) throw new PaymentNotConfiguredError("mercadopago_token_missing");
  const response = await fetch(`${apiBaseUrl()}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...(init.headers as Record<string, string> | undefined) },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => {
    throw new PaymentProviderError(504, "mercadopago_unreachable");
  });
  const payload = (await response.json().catch(() => null)) as unknown;
  return { status: response.status, ok: response.ok, payload };
}

function errorMessage(payload: unknown, status: number) {
  const data = payload as { errors?: Array<{ code?: string; message?: string }>; message?: string } | null;
  const first = data?.errors?.[0];
  return (first ? `${first.code ?? "erro"}: ${first.message ?? ""}` : (data?.message ?? `mercadopago_http_${status}`)).slice(0, 300);
}

export async function createPixCharge(input: PixChargeInput) {
  const amount = (input.amountCents / 100).toFixed(2);
  const [firstName, ...rest] = input.customer.name.trim().split(/\s+/);
  const taxID = input.customer.taxID;

  const { ok, status, payload } = await call("/v1/orders", {
    method: "POST",
    // Repetir a mesma cobrança nunca cria um segundo pedido.
    headers: { "x-idempotency-key": input.correlationId },
    body: JSON.stringify({
      type: "online",
      processing_mode: "automatic",
      external_reference: input.correlationId,
      description: input.description,
      total_amount: amount,
      payer: {
        email: input.customer.email,
        first_name: firstName,
        ...(rest.length ? { last_name: rest.join(" ") } : {}),
        ...(taxID ? { identification: { type: taxID.length === 11 ? "CPF" : "CNPJ", number: taxID } } : {}),
      },
      transactions: {
        payments: [{ amount, payment_method: { id: "pix", type: "bank_transfer" }, expiration_time: `P${input.expiresInDays}D` }],
      },
    }),
  });
  if (!ok) throw new PaymentProviderError(status, errorMessage(payload, status));

  const order = payload as MercadoPagoOrder | null;
  const pix = order?.transactions?.payments?.[0]?.payment_method;
  if (!order?.id || !pix?.qr_code) {
    throw new PaymentProviderError(502, `pix_ausente_${order?.status ?? "sem_status"}_${order?.status_detail ?? ""}`);
  }
  if (process.env.NODE_ENV === "production" && !sandboxAllowed() && pix.ticket_url?.includes("/sandbox/")) {
    throw new PaymentNotConfiguredError("mercadopago_credencial_de_teste_em_producao");
  }

  return {
    raw: order,
    orderId: order.id,
    correlationId: input.correlationId,
    paymentLinkUrl: pix.ticket_url ?? null,
    brCode: pix.qr_code,
    qrCodeImage: pix.qr_code_base64 ? `data:image/png;base64,${pix.qr_code_base64}` : null,
    expiresAt: new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000),
  };
}

// Devolve null se o pedido não existe nesta conta.
export async function getOrder(orderId: string): Promise<MercadoPagoOrder | null> {
  if (!ORDER_ID.test(orderId)) return null;
  const { ok, status, payload } = await call(`/v1/orders/${encodeURIComponent(orderId)}`);
  if (status === 404 || status === 400) return null;
  if (!ok) throw new PaymentProviderError(status, errorMessage(payload, status));
  return payload as MercadoPagoOrder;
}

// Cabeçalho `x-signature: ts=...,v1=...`: HMAC-SHA256 do painel sobre
// `id:<data.id em minúsculas>;request-id:<x-request-id>;ts:<ts>;`.
export function isValidWebhookSignature(input: { secret: string; signature: string | null; requestId: string | null; dataId: string }) {
  const parts = new Map((input.signature ?? "").split(",").map((part) => {
    const [key, ...value] = part.trim().split("=");
    return [key, value.join("=")] as const;
  }));
  const ts = parts.get("ts");
  const received = parts.get("v1");
  if (!ts || !received || !/^[0-9a-f]{64}$/i.test(received)) return false;
  const manifest = `id:${input.dataId.toLowerCase()};${input.requestId ? `request-id:${input.requestId};` : ""}ts:${ts};`;
  const expected = createHmac("sha256", input.secret).update(manifest).digest();
  return timingSafeEqual(expected, Buffer.from(received, "hex"));
}
