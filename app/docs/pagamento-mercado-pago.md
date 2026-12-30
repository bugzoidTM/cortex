# Pagamento do Cortex: Pix pelo Mercado Pago

Checkout Transparente com a **API de Orders** (`/v1/orders`). O QR Code aparece dentro do Cortex.

## Fluxo

1. `POST /api/checkout` (site) ou `POST /api/billing` com `subscribe` (painel) cria o pedido no Mercado Pago e, com ele, conta, assinatura e cobrança `PENDING`.
2. O Mercado Pago avisa `POST /api/webhooks/mercadopago` (evento **Order**).
3. O aviso só indica o pedido. `syncPaymentOrder` lê o pedido na API e libera apenas se estiver `processed` e com o valor cobrado.
4. Sem aviso, o worker confere as cobranças abertas dos últimos 10 dias a cada 2 minutos.
5. `refunded` ou `charged_back` encerra a assinatura e avisa o operador. A devolução é sempre feita por uma pessoa, no painel do Mercado Pago.

## Painel do Mercado Pago

1. Suas integrações → Criar aplicação → **Checkout Transparente** → tipo de API **Orders API** → nome "Cortex".
2. Credenciais de teste: usadas só no ensaio local. Credenciais de produção: ativar o ambiente e copiar o Access Token.
3. Webhooks, modo Produção: URL `https://cortex.nutef.com/api/webhooks/mercadopago`, evento **Order (Mercado Pago)**. Copiar a assinatura secreta.

## Segredos (Docker secrets, nunca no chat nem no Git)

- `cortex_mp_access_token` → `MERCADOPAGO_ACCESS_TOKEN_FILE`
- `cortex_mp_webhook_secret` → `MERCADOPAGO_WEBHOOK_SECRET_FILE`

Gravar: `powershell -ExecutionPolicy Bypass -File deploy/gravar-mercado-pago.ps1` (pede os valores com a digitação escondida).

Segredo do Docker é imutável: para trocar, criar `_v2`, ajustar a stack e publicar.

Credencial de teste em produção é recusada no checkout (o Pix de teste não pode ser pago). Só o ensaio local define `MERCADOPAGO_ALLOW_SANDBOX=1`.

## Ensaio no sandbox

Com a credencial de teste, um pedido cujo comprador tem o primeiro nome `APRO` é aprovado sozinho pelo Mercado Pago.
`node scripts/e2e/sandbox-mercadopago.mjs` faz a compra pelo Cortex local e espera a liberação, sem dinheiro real.

## Conferência

- `GET /api/runtime` (superusuário) mostra `payment.configured` e `payment.webhookSecretConfigured`.
- `npm run test:self-service-billing`, `scripts/e2e/README.md`.
