"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/layout/AdminShell";
import { formatCurrency, parseCurrencyToCents } from "@/lib/utils";
import {
  Settings,
  Save,
  Store,
  QrCode,
  Tag,
  Plus,
  Trash2,
  Copy,
  Check,
  Percent,
  CheckCircle2,
  XCircle,
  Sparkles,
} from "lucide-react";

export default function ConfiguracoesPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    restaurantName: "Central Lanches",
    phone: "(85) 98888-7777",
    address: "Av. Principal, 500 - Centro",
    pixKey: "85988887777",
    openingHours: "Terça a Domingo das 18h às 23h30",
    deliveryFee: "5,00",
    rewardThreshold: 100,
    rewardDiscount: "15,00",
  });

  // Estado de Cupons de Desconto
  const [coupons, setCoupons] = useState<any[]>([]);
  const [loadingCoupons, setLoadingCoupons] = useState(true);
  const [showNewCoupon, setShowNewCoupon] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Formulário de novo cupom
  const [couponCode, setCouponCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENTAGE" | "FIXED" | "FREE_SHIPPING">("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState("20");
  const [maxUses, setMaxUses] = useState(1);
  const [couponDesc, setCouponDesc] = useState("");
  const [savingCoupon, setSavingCoupon] = useState(false);

  async function loadSettings() {
    try {
      const res = await fetch("/api/settings");
      const d = await res.json();
      if (d.setting) {
        setForm({
          restaurantName: d.setting.restaurantName,
          phone: d.setting.phone,
          address: d.setting.address,
          pixKey: d.setting.pixKey,
          openingHours: d.setting.openingHours,
          deliveryFee: (d.setting.deliveryFee / 100).toFixed(2).replace(".", ","),
          rewardThreshold: d.setting.rewardThreshold,
          rewardDiscount: (d.setting.rewardDiscount / 100).toFixed(2).replace(".", ","),
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function loadCoupons() {
    try {
      setLoadingCoupons(true);
      const res = await fetch("/api/coupons");
      const d = await res.json();
      if (d.coupons) {
        setCoupons(d.coupons);
      }
    } catch (e) {
      console.error("Erro ao carregar cupons:", e);
    } finally {
      setLoadingCoupons(false);
    }
  }

  useEffect(() => {
    loadSettings();
    loadCoupons();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantName: form.restaurantName,
          phone: form.phone,
          address: form.address,
          pixKey: form.pixKey,
          openingHours: form.openingHours,
          deliveryFee: parseCurrencyToCents(form.deliveryFee),
          rewardThreshold: Number(form.rewardThreshold),
          rewardDiscount: parseCurrencyToCents(form.rewardDiscount),
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      alert("Configurações salvas com sucesso!");
    } catch (e: any) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCoupon(e: React.FormEvent) {
    e.preventDefault();
    const cleanCode = couponCode.trim().toUpperCase();
    if (!cleanCode) return alert("Digite o código do cupom.");

    let val = 0;
    if (discountType === "PERCENTAGE") {
      val = parseInt(discountValue, 10);
      if (isNaN(val) || val <= 0 || val > 100) {
        return alert("Porcentagem de desconto deve ser entre 1% e 100%.");
      }
    } else if (discountType === "FIXED") {
      val = parseCurrencyToCents(discountValue);
      if (val <= 0) {
        return alert("Informe um valor válido em reais.");
      }
    }

    setSavingCoupon(true);
    try {
      const res = await fetch("/api/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: cleanCode,
          description: couponDesc.trim() || undefined,
          discountType,
          discountValue: val,
          maxUses: Number(maxUses) || 1,
          active: true,
        }),
      });

      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Erro ao criar cupom.");

      setCouponCode("");
      setCouponDesc("");
      setDiscountValue(discountType === "PERCENTAGE" ? "20" : "5,00");
      setMaxUses(1);
      setShowNewCoupon(false);
      await loadCoupons();
      alert(`Cupom ${d.coupon.code} criado com sucesso!`);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setSavingCoupon(false);
    }
  }

  async function handleToggleCoupon(id: string, currentActive: boolean) {
    try {
      const res = await fetch("/api/coupons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, active: !currentActive }),
      });
      if (res.ok) {
        await loadCoupons();
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function handleDeleteCoupon(id: string, code: string) {
    if (!confirm(`Tem certeza que deseja excluir o cupom "${code}"?`)) return;
    try {
      const res = await fetch(`/api/coupons?id=${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await loadCoupons();
      }
    } catch (e) {
      console.error(e);
    }
  }

  function handleCopyCode(code: string) {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    }
  }

  return (
    <AdminShell>
      <div className="p-4 md:p-6 space-y-6 max-w-4xl">
        <div>
          <h1 className="text-xl font-black text-gray-900 tracking-tight">Configurações & Cupons</h1>
          <p className="text-xs text-gray-500">
            Dados cadastrais, horário, chave Pix, programa de fidelidade e cupons de desconto
          </p>
        </div>

        {/* ============================================================== */}
        {/* SEÇÃO: CUPONS DE DESCONTO */}
        {/* ============================================================== */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-red-50 text-primary rounded-xl">
                <Tag size={18} />
              </div>
              <div>
                <h2 className="font-extrabold text-gray-900 text-sm">Cupons de Desconto Promocionais</h2>
                <p className="text-[11px] text-gray-500">
                  Crie cupons válidos para apenas 1 pedido ou para múltiplos clientes
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowNewCoupon(!showNewCoupon)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary-hover text-white text-xs font-bold rounded-xl transition-all shadow-xs active:scale-95"
            >
              <Plus size={14} />
              <span>{showNewCoupon ? "Fechar" : "Novo Cupom"}</span>
            </button>
          </div>

          {/* Formulário de Novo Cupom */}
          {showNewCoupon && (
            <form
              onSubmit={handleCreateCoupon}
              className="p-4 bg-gray-50 border border-gray-200 rounded-2xl space-y-4 animate-in fade-in"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles size={14} className="text-amber-500" />
                  Cadastrar Novo Cupom
                </span>
                <span className="text-[10px] text-gray-500">Ex: 20% para 1 pedido</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="font-bold text-gray-700 block">Código do Cupom *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: PROMO20"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    className="w-full mt-1 px-3 py-2 bg-white border border-gray-200 rounded-xl font-black uppercase text-gray-900 focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="font-bold text-gray-700 block">Tipo de Desconto</label>
                  <select
                    value={discountType}
                    onChange={(e) => {
                      const t = e.target.value as any;
                      setDiscountType(t);
                      if (t === "PERCENTAGE") setDiscountValue("20");
                      else if (t === "FIXED") setDiscountValue("10,00");
                      else setDiscountValue("0");
                    }}
                    className="w-full mt-1 px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-800 focus:outline-none focus:border-primary"
                  >
                    <option value="PERCENTAGE">% Porcentagem (ex: 20%)</option>
                    <option value="FIXED">R$ Valor Fixo (ex: R$ 10,00)</option>
                    <option value="FREE_SHIPPING">Frete Grátis</option>
                  </select>
                </div>

                {discountType !== "FREE_SHIPPING" && (
                  <div>
                    <label className="font-bold text-gray-700 block">
                      {discountType === "PERCENTAGE" ? "Porcentagem (%)" : "Valor em Reais (R$)"} *
                    </label>
                    <input
                      type="text"
                      required
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      placeholder={discountType === "PERCENTAGE" ? "20" : "10,00"}
                      className="w-full mt-1 px-3 py-2 bg-white border border-gray-200 rounded-xl font-black text-gray-900 focus:outline-none focus:border-primary"
                    />
                  </div>
                )}

                <div>
                  <label className="font-bold text-gray-700 block">Limite de Pedidos (Uso)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={maxUses}
                    onChange={(e) => setMaxUses(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full mt-1 px-3 py-2 bg-white border border-gray-200 rounded-xl font-black text-gray-900 focus:outline-none focus:border-primary"
                    title="1 = válido só para um único pedido"
                  />
                  <span className="text-[10px] text-gray-500 mt-0.5 block">
                    {maxUses === 1 ? "🔒 Só para 1 pedido" : `Até ${maxUses} pedidos`}
                  </span>
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block text-xs">
                  Descrição / Motivo (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: 20% de desconto especial para 1 cliente"
                  value={couponDesc}
                  onChange={(e) => setCouponDesc(e.target.value)}
                  className="w-full mt-1 px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewCoupon(false)}
                  className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-bold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingCoupon}
                  className="px-5 py-2 bg-primary hover:bg-primary-hover text-white text-xs font-black rounded-xl shadow-xs disabled:opacity-50"
                >
                  {savingCoupon ? "Criando..." : "Salvar Cupom"}
                </button>
              </div>
            </form>
          )}

          {/* Lista de Cupons */}
          {loadingCoupons ? (
            <div className="py-6 text-center text-xs text-gray-400">Carregando cupons...</div>
          ) : coupons.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400 bg-gray-50/60 rounded-2xl border border-dashed border-gray-200">
              Nenhum cupom cadastrado ainda. Clique em <b>"Novo Cupom"</b> acima para criar seu cupom de 20%!
            </div>
          ) : (
            <div className="divide-y divide-gray-100 border border-gray-200/70 rounded-2xl overflow-hidden">
              {coupons.map((c) => {
                const isExhausted = c.usedCount >= c.maxUses;
                const isSingleUse = c.maxUses === 1;

                return (
                  <div
                    key={c.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/60 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleCopyCode(c.code)}
                        className="px-3 py-1.5 bg-gray-900 hover:bg-primary text-white rounded-xl font-mono font-black text-xs tracking-wider flex items-center gap-1.5 transition-colors group"
                        title="Clique para copiar código"
                      >
                        <span>{c.code}</span>
                        {copiedCode === c.code ? (
                          <Check size={12} className="text-emerald-400" />
                        ) : (
                          <Copy size={12} className="opacity-60 group-hover:opacity-100" />
                        )}
                      </button>

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-xs text-gray-900">
                            {c.discountType === "PERCENTAGE"
                              ? `${c.discountValue}% OFF`
                              : c.discountType === "FIXED"
                              ? `R$ ${(c.discountValue / 100).toFixed(2).replace(".", ",")} OFF`
                              : "Frete Grátis"}
                          </span>

                          {isSingleUse ? (
                            <span className="px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-md text-[10px] font-black">
                              Uso Único (1 pedido)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded-md text-[10px] font-bold">
                              Limite: {c.maxUses} pedidos
                            </span>
                          )}

                          {isExhausted ? (
                            <span className="px-2 py-0.5 bg-gray-200 text-gray-700 rounded-md text-[10px] font-bold">
                              Esgotado (Usado)
                            </span>
                          ) : c.active ? (
                            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md text-[10px] font-bold flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Ativo
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-red-50 text-red-600 border border-red-200 rounded-md text-[10px] font-bold">
                              Desativado
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] text-gray-500 mt-0.5">
                          {c.description || "Cupom de desconto promocional"} • Usos:{" "}
                          <b>
                            {c.usedCount} de {c.maxUses}
                          </b>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => handleToggleCoupon(c.id, c.active)}
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-all ${
                          c.active
                            ? "bg-gray-100 hover:bg-gray-200 text-gray-700 border-gray-200"
                            : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200"
                        }`}
                      >
                        {c.active ? "Pausar" : "Ativar"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteCoupon(c.id, c.code)}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Excluir cupom"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ============================================================== */}
        {/* SEÇÃO: DADOS DO ESTABELECIMENTO */}
        {/* ============================================================== */}
        <form onSubmit={handleSave} className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-2 font-bold text-gray-900 pb-2 border-b border-gray-100 text-sm">
            <Store className="text-primary" size={18} />
            <span>Dados do Estabelecimento</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-bold text-gray-700">Nome da Lanchonete</label>
              <input
                type="text"
                required
                value={form.restaurantName}
                onChange={(e) => setForm({ ...form, restaurantName: e.target.value })}
                className="w-full mt-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="font-bold text-gray-700">Telefone / WhatsApp</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full mt-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-primary"
              />
            </div>

            <div className="md:col-span-2">
              <label className="font-bold text-gray-700">Endereço Completo</label>
              <input
                type="text"
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full mt-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="font-bold text-gray-700">Chave Pix (para QR Code)</label>
              <input
                type="text"
                required
                value={form.pixKey}
                onChange={(e) => setForm({ ...form, pixKey: e.target.value })}
                className="w-full mt-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="font-bold text-gray-700">Horário de Funcionamento</label>
              <input
                type="text"
                required
                value={form.openingHours}
                onChange={(e) => setForm({ ...form, openingHours: e.target.value })}
                className="w-full mt-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="font-bold text-gray-700">Taxa Padrão de Entrega (R$)</label>
              <input
                type="text"
                required
                value={form.deliveryFee}
                onChange={(e) => setForm({ ...form, deliveryFee: e.target.value })}
                className="w-full mt-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-primary font-bold"
              />
            </div>

            <div>
              <label className="font-bold text-gray-700">Desconto de Recompensa (R$)</label>
              <input
                type="text"
                required
                value={form.rewardDiscount}
                onChange={(e) => setForm({ ...form, rewardDiscount: e.target.value })}
                className="w-full mt-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-primary font-bold"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-primary text-white text-xs font-bold rounded-xl hover:bg-primary-hover active:scale-95 transition-all shadow-md shadow-red-200 disabled:opacity-50"
            >
              {saving ? "Salvando..." : "Salvar Configurações"}
            </button>
          </div>
        </form>
      </div>
    </AdminShell>
  );
}
