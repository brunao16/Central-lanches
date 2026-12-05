export type PlanId = "START" | "PRO" | "ILIMITADO";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  badge?: string;
  tagline: string;
  priceCents: number;
  priceFormatted: string;
  monthlyOrderLimit: number | null; // null = ilimitado
  highlighted?: boolean;
  features: string[];
  excludedFeatures?: string[];
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  START: {
    id: "START",
    name: "Plano 1 • Start",
    tagline: "Ideal para quem está começando no delivery próprio",
    priceCents: 7999,
    priceFormatted: "79,99",
    monthlyOrderLimit: 50,
    features: [
      "Até 50 pedidos por mês",
      "Cardápio Online personalizado",
      "Envio de pedidos no WhatsApp",
      "Cupons de desconto e taxas por bairro",
      "Zero comissão por pedido",
    ],
    excludedFeatures: [
      "PDV / Caixa completo e Auto-impressão",
      "Cozinha KDS e Painel do Motoboy",
      "Controle de Estoque, Gastos e Relatórios",
    ],
  },
  PRO: {
    id: "PRO",
    name: "Plano 2 • Intermediário",
    tagline: "Para operações em crescimento com atendimento no balcão",
    priceCents: 12999,
    priceFormatted: "129,99",
    monthlyOrderLimit: 80,
    features: [
      "Até 80 pedidos por mês",
      "Tudo do Plano Start",
      "PDV / Caixa completo (Abertura, Sangria e Fechamento)",
      "Auto-impressão de comandas",
      "QR Code nas mesas",
    ],
    excludedFeatures: [
      "Pedidos Ilimitados",
      "Cozinha KDS e Painel do Motoboy com GPS",
      "Controle de Estoque, Gastos e Relatórios",
    ],
  },
  ILIMITADO: {
    id: "ILIMITADO",
    name: "Plano 3 • Ilimitado",
    badge: "MAIS ESCOLHIDO",
    tagline: "Operação completa sem limites para escalar suas vendas",
    priceCents: 29999,
    priceFormatted: "299,99",
    monthlyOrderLimit: null,
    highlighted: true,
    features: [
      "Pedidos ILIMITADOS por mês",
      "Tudo dos planos Start e Intermediário",
      "Cozinha KDS em tempo real",
      "Painel do Motoboy com rotas Google Maps e Waze",
      "Controle de Estoque, Gastos e Relatórios completos",
      "Base de Clientes (CRM e Fidelidade)",
      "Suporte prioritário via WhatsApp",
    ],
  },
};

export const PLAN_LIST: PlanDefinition[] = [
  PLANS.START,
  PLANS.PRO,
  PLANS.ILIMITADO,
];

export function getPlanById(planId?: string | null): PlanDefinition {
  if (planId && planId in PLANS) {
    return PLANS[planId as PlanId];
  }
  return PLANS.ILIMITADO;
}

export interface PlanUsageStatus {
  plan: PlanDefinition;
  ordersThisMonth: number;
  limit: number | null;
  remaining: number | null;
  usagePercent: number;
  isNearLimit: boolean;
  isOverLimit: boolean;
}

export function calculatePlanUsage(
  planId: string | null | undefined,
  ordersThisMonth: number
): PlanUsageStatus {
  const plan = getPlanById(planId);
  const limit = plan.monthlyOrderLimit;

  if (limit === null) {
    return {
      plan,
      ordersThisMonth,
      limit: null,
      remaining: null,
      usagePercent: 0,
      isNearLimit: false,
      isOverLimit: false,
    };
  }

  const remaining = Math.max(0, limit - ordersThisMonth);
  const usagePercent = Math.min(100, Math.round((ordersThisMonth / limit) * 100));

  return {
    plan,
    ordersThisMonth,
    limit,
    remaining,
    usagePercent,
    isNearLimit: usagePercent >= 80 && ordersThisMonth < limit,
    isOverLimit: ordersThisMonth >= limit,
  };
}
