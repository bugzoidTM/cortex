// Planos exibidos ao cliente. Valores e limites precisam bater com SELF_SERVICE_PLANS (lib/billing.ts).
// Consumo medido em produção: ~4,4 mil tokens por pacote (máximo visto: 5,4 mil) e até 31 mil por
// pauta de 12 posts com LinkedIn e Instagram; a conta usa 37 mil, com folga para reescritas.
export const PLANS = [
  { id: "starter", name: "Starter", price: "R$ 97", volume: "cerca de 8 pautas de 12 posts, ou 60 pacotes avulsos, por mês" },
  { id: "pro", name: "Pro", price: "R$ 197", volume: "cerca de 27 pautas de 12 posts, ou 200 pacotes avulsos, por mês" },
] as const;

export type PlanId = (typeof PLANS)[number]["id"];
