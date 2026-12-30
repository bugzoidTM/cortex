// Planos exibidos ao cliente. Valores e limites precisam bater com SELF_SERVICE_PLANS (lib/billing.ts).
// "Pacotes" vem do consumo medido em produção: ~4,4 mil tokens por pacote (máximo visto: 5,4 mil).
export const PLANS = [
  { id: "starter", name: "Starter", price: "R$ 97", volume: "cerca de 60 pacotes de conteúdo por mês" },
  { id: "pro", name: "Pro", price: "R$ 197", volume: "cerca de 200 pacotes de conteúdo por mês" },
] as const;

export type PlanId = (typeof PLANS)[number]["id"];
