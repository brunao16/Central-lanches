"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/layout/AdminShell";
import { createWhatsAppLink } from "@/lib/utils";
import type { PlanDefinition, PlanId, PlanUsageStatus } from "@/lib/plans";
import {
  Check,
  X,
  Crown,
  Sparkles,
  AlertTriangle,
  Infinity as InfinityIcon,
  MessageSquare,
  CheckCircle2,
  TrendingUp,
} from "lucide-react";

export default function PlanosPage() {
  const [plans, setPlans] = useState<PlanDefinition[]>([]);
  const [usage, setUsage] = useState<PlanUsageStatus | null>(null);
  const [restaurantPhone, setRestaurantPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingPlan, setSavingPlan] = useState<PlanId | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function loadPlans() {
    setLoading(true);
    try {
      const res = await fetch("/api/plans", { cache: "no-store" });
      const data = await res.json();
      setPlans(data.plans || []);
      setUsage(data.usage || null);
      setRestaurantPhone(data.restaurantPhone || "");
    } catch (err) {
      console.error("Erro ao carregar planos:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPlans();
  }, []);

  async function handleSelectPlan(planId: PlanId) {
    setSavingPlan(planId);
    setFeedback(null);
    try {
      const res = await fetch("/api/plans", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: planId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao atualizar plano");
      }
      setFeedback(`Plano alterado para ${data.plan.name} com sucesso!`);
      await loadPlans();
    } catch (err: any) {
      alert(err.message || "Falha ao alterar plano");
    } finally {
      setSavingPlan(null);
    }
  }

  function getSalesWhatsAppUrl(plan: PlanDefinition) {
    const phone = restaurantPhone || "5535999999999";
    const msg = `Olá! Tenho interesse em assinar o *${plan.name}* (R$ ${plan.priceFormatted}/mês - ${
      plan.monthlyOrderLimit === null
        ? "Pedidos Ilimitados"
        : `até ${plan.monthlyOrderLimit} pedidos/mês`
    }). Pode me ajudar com a ativação?`;
    return createWhatsAppLink(phone, msg);
  }

  return (
    <AdminShell>
      <div className="max-w-6xl mx-auto p-4 md:p-8 space-y-8">
        {/* Cabeçalho */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 text-red-600 text-xs font-bold border border-red-100 mb-2">
              <Crown size={14} />
              Assinatura &amp; Limites
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
              Planos do Sistema
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Sem comissão por pedido. Escolha o plano ideal para o volume da sua lanchonete.
            </p>
          </div>
        </div>

        {/* Feedback de alteração */}
        {feedback && (
          <div className="flex items-center gap-2.5 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Card de Uso Atual do Mês */}
        {!loading && usage && (
          <div
            className={`rounded-3xl p-6 border shadow-xs ${
              usage.isOverLimit
                ? "bg-red-50/80 border-red-200"
                : usage.isNearLimit
                ? "bg-amber-50/80 border-amber-200"
                : "bg-white border-slate-200/80"
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Plano Atual
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-slate-900 text-white">
                    {usage.plan.name}
                  </span>
                </div>
                <p className="text-sm text-slate-600">
                  {usage.limit === null ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                      <InfinityIcon size={16} />
                      Pedidos ilimitados ativos • {usage.ordersThisMonth} pedidos realizados este mês
                    </span>
                  ) : (
                    <>
                      Você utilizou{" "}
                      <strong className="text-slate-900">
                        {usage.ordersThisMonth} de {usage.limit}
                      </strong>{" "}
                      pedidos neste mês ({usage.usagePercent}%).
                    </>
                  )}
                </p>
              </div>

              {usage.limit !== null && (
                <div className="w-full md:w-72 space-y-1.5">
                  <div className="h-3 w-full bg-slate-200/80 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        usage.isOverLimit
                          ? "bg-red-600"
                          : usage.isNearLimit
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                      }`}
                      style={{ width: `${usage.usagePercent}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                    <span>{usage.ordersThisMonth} usados</span>
                    <span>
                      {usage.remaining === 0
                        ? "Limite atingido"
                        : `${usage.remaining} restantes`}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {(usage.isNearLimit || usage.isOverLimit) && (
              <div className="mt-4 pt-4 border-t border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-sm">
                  <AlertTriangle
                    size={18}
                    className={
                      usage.isOverLimit ? "text-red-600 shrink-0 mt-0.5" : "text-amber-600 shrink-0 mt-0.5"
                    }
                  />
                  <span className="font-medium text-slate-800">
                    {usage.isOverLimit
                      ? "Você atingiu o limite mensal de pedidos do seu plano. Seus pedidos continuam entrando normalmente, mas recomendamos migrar para o Plano 3 • Ilimitado."
                      : "Você já passou de 80% do limite de pedidos deste mês. Considere migrar para o Plano 3 • Ilimitado para vender sem preocupações."}
                  </span>
                </div>
                <button
                  onClick={() => handleSelectPlan("ILIMITADO")}
                  disabled={savingPlan !== null}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <TrendingUp size={14} />
                  Ir para o Ilimitado
                </button>
              </div>
            )}
          </div>
        )}

        {/* Grade de 3 Planos */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {plans.map((plan) => {
            const isCurrent = usage?.plan.id === plan.id;
            const isHighlighted = Boolean(plan.highlighted);

            return (
              <div
                key={plan.id}
                className={`relative rounded-3xl p-6 md:p-7 flex flex-col justify-between transition-all ${
                  isHighlighted
                    ? "bg-slate-900 text-white border-2 border-red-500 shadow-2xl shadow-red-500/15 lg:-translate-y-2"
                    : "bg-white text-slate-900 border border-slate-200/90 shadow-xs hover:shadow-md"
                }`}
              >
                {plan.badge && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-red-600 to-orange-500 text-white text-[11px] font-black uppercase tracking-wider shadow-md">
                      <Sparkles size={12} />
                      {plan.badge}
                    </span>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h2
                      className={`text-lg font-black ${
                        isHighlighted ? "text-white" : "text-slate-900"
                      }`}
                    >
                      {plan.name}
                    </h2>
                    {isCurrent && (
                      <span
                        className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full ${
                          isHighlighted
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        Ativo
                      </span>
                    )}
                  </div>

                  <p
                    className={`text-xs mb-5 ${
                      isHighlighted ? "text-slate-300" : "text-slate-500"
                    }`}
                  >
                    {plan.tagline}
                  </p>

                  {/* Preço */}
                  <div className="mb-5 pb-5 border-b border-current/10">
                    <div className="flex items-baseline gap-1">
                      <span
                        className={`text-sm font-bold ${
                          isHighlighted ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        R$
                      </span>
                      <span className="text-4xl font-black tracking-tight">
                        {plan.priceFormatted}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          isHighlighted ? "text-slate-400" : "text-slate-500"
                        }`}
                      >
                        /mês
                      </span>
                    </div>

                    <div
                      className={`mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-extrabold ${
                        plan.monthlyOrderLimit === null
                          ? "bg-red-500/20 text-red-300 border border-red-400/30"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {plan.monthlyOrderLimit === null ? (
                        <>
                          <InfinityIcon size={14} />
                          Pedidos Ilimitados no mês
                        </>
                      ) : (
                        <>Limite de {plan.monthlyOrderLimit} pedidos/mês</>
                      )}
                    </div>
                  </div>

                  {/* Benefícios */}
                  <ul className="space-y-3 mb-6">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-xs md:text-sm">
                        <span
                          className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                            isHighlighted
                              ? "bg-emerald-500/20 text-emerald-400"
                              : "bg-emerald-50 text-emerald-600"
                          }`}
                        >
                          <Check size={11} strokeWidth={3} />
                        </span>
                        <span className={isHighlighted ? "text-slate-100" : "text-slate-700"}>
                          {feat}
                        </span>
                      </li>
                    ))}
                    {plan.excludedFeatures?.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-xs md:text-sm opacity-50"
                      >
                        <span className="mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 bg-slate-100 text-slate-400">
                          <X size={11} strokeWidth={3} />
                        </span>
                        <span className="line-through text-slate-500">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Ações */}
                <div className="space-y-2.5 pt-2">
                  <button
                    onClick={() => handleSelectPlan(plan.id)}
                    disabled={isCurrent || savingPlan !== null}
                    className={`w-full py-3 px-4 rounded-2xl text-sm font-extrabold transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                      isHighlighted
                        ? "bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-600/30"
                        : "bg-slate-900 hover:bg-slate-800 text-white"
                    }`}
                  >
                    {savingPlan === plan.id
                      ? "Ativando..."
                      : isCurrent
                      ? "Plano Atual"
                      : `Ativar ${plan.name}`}
                  </button>

                  <a
                    href={getSalesWhatsAppUrl(plan)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-full py-2.5 px-4 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                      isHighlighted
                        ? "bg-white/10 hover:bg-white/15 text-white border border-white/15"
                        : "bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200"
                    }`}
                  >
                    <MessageSquare size={14} />
                    Falar no WhatsApp
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AdminShell>
  );
}
