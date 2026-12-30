# Teste de ponta a ponta (local)

Exercita cadastro, pagamento e liberação sem tocar em produção: Postgres local e simuladores do Mercado Pago (4010) e da IA (4011).

1. Suba um Postgres local vazio e exporte `DATABASE_URL`.
2. `node scripts/e2e/mocks.mjs`
3. Exporte `MERCADOPAGO_ACCESS_TOKEN=token-local`, `MERCADOPAGO_API_BASE_URL=http://127.0.0.1:4010`, `MERCADOPAGO_WEBHOOK_SECRET=segredo-webhook-local`, `MERCADOPAGO_ALLOW_SANDBOX=1`, `OPENAI_COMPATIBLE_API_KEY=x`, `CORTEX_BYOK_ENCRYPTION_SECRET` e `CORTEX_SOCIAL_TOKEN_SECRET` (32+ caracteres), `CORTEX_RECONCILE_INTERVAL_MS=3000`, `CORTEX_WORKER_POLL_INTERVAL_MS=1000`, `CORTEX_IMAGE_WORKER_URL=http://127.0.0.1:4012`, `CORTEX_IMAGE_WORKER_TOKEN=x`.
4. `npx prisma migrate deploy` e aponte a IA para o simulador (a migração cadastra o endereço real):
   `UPDATE "LLMProviderConfig" SET "baseUrl"='http://127.0.0.1:4011/v1', model='modelo-gerenciado';`
5. `npx next build && npx next start -p 3100` e, em outro terminal, `npx tsx src/lib/job-worker.ts`
6. Para o piloto de clientes, inicie a web e o worker com `NODE_OPTIONS=--import file:///<caminho>/scripts/e2e/linkedin-local.mjs`, `LINKEDIN_CLIENT_ID=x`, `LINKEDIN_CLIENT_SECRET=x` e `CORTEX_SUPERUSER_EMAILS=admin-local@example.test`; depois rode, um de cada vez, `npx tsx scripts/e2e/piloto-clientes.ts` (conta atendida) e `npx tsx scripts/e2e/piloto-autogerenciado.ts` (cadastro próprio), e `npm run test:compliance`.
7. `node scripts/e2e/fluxo-pagamento.mjs` e `npx tsx scripts/e2e/ciclo-cobranca.ts`
