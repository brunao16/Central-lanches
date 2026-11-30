"use client";

import { useEffect, useState } from "react";
import { formatCurrency, createWhatsAppLink, createGoogleMapsRouteUrl, createWazeRouteUrl } from "@/lib/utils";
import { Bike, Navigation, Phone, CheckCircle2, MessageSquare, RefreshCw, MapPin } from "lucide-react";

export default function MotoboyPage() {
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadDeliveries() {
    try {
      setLoading(true);
      const res = await fetch("/api/orders?type=DELIVERY&limit=30");
      const data = await res.json();
      // Mostra apenas os que estão em entrega ou prontos
      const filtered = (data.orders || []).filter(
        (o: any) => o.status === "SAIU_ENTREGA" || o.status === "PRONTO"
      );
      setDeliveries(filtered);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDeliveries();
    const interval = setInterval(loadDeliveries, 10000);
    return () => clearInterval(interval);
  }, []);

  const [confirmModalOrder, setConfirmModalOrder] = useState<any>(null);
  const [receiverName, setReceiverName] = useState("");
  const [receiverDoc, setReceiverDoc] = useState("");
  const [confirming, setConfirming] = useState(false);

  async function handleConfirmDelivery(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmModalOrder) return;

    setConfirming(true);
    try {
      const extraNotes = receiverName ? `Entregue para: ${receiverName}${receiverDoc ? ` (Doc: ${receiverDoc})` : ""}` : undefined;
      await fetch(`/api/orders/${confirmModalOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "ENTREGUE",
          notes: extraNotes ? (confirmModalOrder.notes ? `${confirmModalOrder.notes} | ${extraNotes}` : extraNotes) : undefined,
        }),
      });
      setConfirmModalOrder(null);
      setReceiverName("");
      setReceiverDoc("");
      loadDeliveries();
    } catch (e) {
      console.error(e);
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-100 p-4 pb-20 max-w-lg mx-auto">
      {/* Topo Mobile */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200 flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center font-bold">
            <Bike size={22} />
          </div>
          <div>
            <h1 className="font-extrabold text-gray-900 text-base leading-tight">Painel do Motoboy</h1>
            <p className="text-[11px] text-gray-500 font-medium">Rotas e Entregas Rápidas</p>
          </div>
        </div>
        <button
          onClick={loadDeliveries}
          className="p-2 text-gray-500 hover:text-primary active:scale-95 transition-all"
        >
          <RefreshCw size={18} className={loading ? "animate-spin text-primary" : ""} />
        </button>
      </div>

      {/* Lista de Entregas Pendentes */}
      <div className="space-y-3">
        {deliveries.map((order) => {
          const mapsUrl = createGoogleMapsRouteUrl(order.deliveryAddress);
          const wazeUrl = createWazeRouteUrl(order.deliveryAddress);

          const waChegando = `Olá, ${order.customerName || "Cliente"}! Sou o entregador da Central Lanches 🛵, acabei de chegar no seu endereço com o pedido #${order.code}!`;
          const waLink = order.customerPhone ? createWhatsAppLink(order.customerPhone, waChegando) : "#";

          return (
            <div
              key={order.id}
              className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200/90 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-black text-lg text-gray-900 leading-tight">
                    {order.customerName || `Pedido #${order.code.replace(/^#+/, "")}`}
                  </div>
                  <div className="text-xs font-bold text-gray-400 mt-0.5">
                    #{order.code.replace(/^#+/, "")}
                  </div>
                </div>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    order.status === "SAIU_ENTREGA"
                      ? "bg-blue-100 text-blue-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {order.status === "SAIU_ENTREGA" ? "EM ROTA" : "AGUARDANDO RETIRADA"}
                </span>
              </div>

              <div className="space-y-1 text-xs">
                <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-100 font-medium text-gray-700">
                  📍 {order.deliveryAddress || "Endereço não informado"}
                </div>
              </div>

              {/* Botões de Rotas GPS e Contato */}
              <div className="space-y-2 pt-1">
                {order.deliveryAddress && (
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2.5 px-3 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-all"
                      title="Abrir rota traçada no Google Maps"
                    >
                      <Navigation size={15} />
                      <span>Google Maps</span>
                    </a>

                    <a
                      href={wazeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2.5 px-3 bg-sky-500 hover:bg-sky-600 active:scale-95 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-all"
                      title="Abrir rota traçada no Waze"
                    >
                      <MapPin size={15} />
                      <span>Waze GPS</span>
                    </a>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {order.customerPhone ? (
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2 px-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-all"
                    >
                      <MessageSquare size={14} />
                      <span>Avisar no Zap</span>
                    </a>
                  ) : (
                    <div className="text-center text-[10px] text-gray-400 self-center">Sem WhatsApp</div>
                  )}

                  {order.customerPhone ? (
                    <a
                      href={`tel:${order.customerPhone.replace(/\D/g, "")}`}
                      className="py-2 px-3 bg-gray-100 hover:bg-gray-200 active:scale-95 text-gray-800 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 border border-gray-200 transition-all"
                    >
                      <Phone size={14} />
                      <span>Ligar</span>
                    </a>
                  ) : (
                    <div className="text-center text-[10px] text-gray-400 self-center">Sem telefone</div>
                  )}
                </div>
              </div>

              {/* Informações de Pagamento / Cobrança */}
              <div className="p-2.5 bg-red-50 rounded-xl flex justify-between items-center text-xs">
                <span className="font-bold text-gray-700">
                  Cobrar ({order.paymentMethod}):
                </span>
                <span className="font-black text-sm text-primary">
                  {formatCurrency(order.total)}
                </span>
              </div>

              {/* Confirmar Entrega */}
              <button
                onClick={() => {
                  setConfirmModalOrder(order);
                  setReceiverName(order.customerName || "");
                }}
                className="w-full py-2.5 bg-gray-900 hover:bg-black text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-all shadow-sm"
              >
                <CheckCircle2 size={16} />
                <span>Confirmar Entrega Realizada</span>
              </button>
            </div>
          );
        })}

        {deliveries.length === 0 && !loading && (
          <div className="bg-white p-12 text-center text-gray-400 rounded-2xl border border-dashed border-gray-200">
            <Bike size={44} className="mx-auto mb-2 text-gray-300" />
            <p className="text-sm font-bold text-gray-700">Nenhuma entrega no momento</p>
            <p className="text-xs text-gray-400 mt-1">Os novos pedidos com entrega aparecerão aqui automaticamente.</p>
          </div>
        )}
      </div>

      {/* Modal de Conclusão da Entrega */}
      {confirmModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmDelivery}
            className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
                <CheckCircle2 size={24} />
              </div>
              <div>
                <h3 className="font-black text-gray-900 text-base leading-tight">Confirmar Entrega</h3>
                <p className="text-xs text-gray-500">Pedido #{confirmModalOrder.code}</p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-gray-700 block mb-1">Nome de quem recebeu</label>
                <input
                  type="text"
                  placeholder="Ex: Carlos (próprio cliente) ou Portaria"
                  value={receiverName}
                  onChange={(e) => setReceiverName(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-semibold focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">RG / CPF / Apto (Opcional)</label>
                <input
                  type="text"
                  placeholder="Ex: Apto 302 ou Doc 12345"
                  value={receiverDoc}
                  onChange={(e) => setReceiverDoc(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-semibold focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModalOrder(null)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50"
              >
                Voltar
              </button>
              <button
                type="submit"
                disabled={confirming}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md shadow-emerald-200 active:scale-95 transition-all"
              >
                {confirming ? "Finalizando..." : "Concluir"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
