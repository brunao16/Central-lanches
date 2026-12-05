"use client";

import { useEffect, useState, useRef } from "react";
import AdminShell from "@/components/layout/AdminShell";
import { formatCurrency, parseCurrencyToCents } from "@/lib/utils";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  CheckCircle2,
  Lock,
  Unlock,
  AlertCircle,
  ShoppingBag,
  ArrowDownCircle,
  ArrowUpCircle,
  Bell,
  BellOff,
} from "lucide-react";
import { printReceipt, printRegisterCloseReceipt } from "@/lib/print";
import { playContinuousAlertSound, stopContinuousAlertSound } from "@/lib/sound";

interface CartItem {
  id: string;
  name: string;
  price: number; // centavos
  quantity: number;
  notes: string;
}

export default function CaixaPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [zones, setZones] = useState<any[]>([]);
  const [selectedZone, setSelectedZone] = useState<any>(null);

  // Modal de Personalização Rápida no Caixa
  const [customizingProduct, setCustomizingProduct] = useState<any | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<any[]>([]);
  const [quickNotes, setQuickNotes] = useState<string[]>([]);
  const [customTextNote, setCustomTextNote] = useState("");

  // Status do caixa
  const [register, setRegister] = useState<any>(null);
  const [openModal, setOpenModal] = useState(false);
  const [accountingModal, setAccountingModal] = useState(false);
  const [initialAmount, setInitialAmount] = useState("100,00");
  const [closeModal, setCloseModal] = useState(false);
  const [finalAmount, setFinalAmount] = useState("");
  const [bleedModal, setBleedModal] = useState(false);
  const [supplyModal, setSupplyModal] = useState(false);
  const [movementAmount, setMovementAmount] = useState("");
  const [movementReason, setMovementReason] = useState("");

  // Dados do pedido no PDV
  const [orderType, setOrderType] = useState<"BALCAO" | "MESA" | "DELIVERY" | "RETIRADA">("BALCAO");
  const [tableNumber, setTableNumber] = useState<number | undefined>();
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"DINHEIRO" | "PIX" | "DEBITO" | "CREDITO" | "MISTO">("PIX");
  const [splitCash, setSplitCash] = useState("");
  const [splitPix, setSplitPix] = useState("");
  const [amountReceived, setAmountReceived] = useState("");
  const [discount, setDiscount] = useState("0,00");
  const [appliedCouponCode, setAppliedCouponCode] = useState("");
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [orderNotes, setOrderNotes] = useState("");
  const [lastFinishedOrder, setLastFinishedOrder] = useState<any>(null);
  const [mobileTab, setMobileTab] = useState<"catalog" | "cart">("catalog");
  const [newOrdersAlert, setNewOrdersAlert] = useState<any[]>([]);
  const [autoPrintEnabled, setAutoPrintEnabled] = useState(true);
  const autoPrintEnabledRef = useRef(true);
  const prevOrdersCountRef = useRef<number>(0);
  const isFirstLoadRef = useRef(true);
  const printedOrderIdsRef = useRef<Set<string>>(new Set());

  // Carrega preferência de auto-impressão no caixa
  useEffect(() => {
    const saved = localStorage.getItem("central_lanches_autoprint_caixa");
    if (saved !== null) {
      const enabled = saved === "true";
      setAutoPrintEnabled(enabled);
      autoPrintEnabledRef.current = enabled;
    }
  }, []);

  function toggleAutoPrint() {
    const nextVal = !autoPrintEnabled;
    setAutoPrintEnabled(nextVal);
    autoPrintEnabledRef.current = nextVal;
    localStorage.setItem("central_lanches_autoprint_caixa", String(nextVal));
  }

  function printIncomingOrder(order: any) {
    printReceipt({
      code: order.code,
      type: order.type,
      tableNumber: order.tableNumber,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      deliveryAddress: order.deliveryAddress,
      createdAt: order.createdAt,
      items: (order.items || []).map((it: any) => ({
        name: it.productName,
        quantity: it.quantity,
        price: it.unitPrice,
        notes: it.notes,
      })),
      subtotal: order.subtotal || order.total,
      deliveryFee: order.deliveryFee,
      discount: order.discount,
      total: order.total,
      paymentMethod: order.paymentMethod,
      amountReceived: order.amountReceived,
      changeDue: order.changeDue,
      notes: order.notes,
    }, order.type === "DELIVERY" ? "DELIVERY" : "CUSTOMER");
  }

  async function checkIncomingOrders() {
    try {
      const res = await fetch(`/api/orders?status=NOVO&limit=20&t=${Date.now()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      const novos = data.orders || [];

      if (!isFirstLoadRef.current) {
        // Encontra novos pedidos que ainda não foram registrados
        const unprintedOrders = novos.filter((o: any) => !printedOrderIdsRef.current.has(o.id));

        if (unprintedOrders.length > 0) {
          playContinuousAlertSound();
          setNewOrdersAlert(novos);

          // Se auto-impressão estiver ativada, imprime cada um em fila para não sobrescrever o iframe
          if (autoPrintEnabledRef.current) {
            unprintedOrders.forEach((order: any, idx: number) => {
              printedOrderIdsRef.current.add(order.id);
              setTimeout(() => {
                printIncomingOrder(order);
              }, idx * 1500);
            });
          }
        } else if (novos.length === 0) {
          stopContinuousAlertSound();
          setNewOrdersAlert([]);
        }
      } else {
        // Na primeira carga, registrar os já existentes para não imprimir pedidos antigos
        novos.forEach((order: any) => {
          printedOrderIdsRef.current.add(order.id);
        });
      }

      isFirstLoadRef.current = false;
      prevOrdersCountRef.current = novos.length;

      // Sincroniza a contabilidade do caixa em tempo real conforme novos lanches e pedidos entram
      const cashRes = await fetch(`/api/cash?t=${Date.now()}`, { cache: "no-store" });
      if (cashRes.ok) {
        const cashData = await cashRes.json();
        setRegister(cashData.register);
      }
    } catch (e) {
      console.error(e);
    }
  }

  function handleDismissAlert() {
    stopContinuousAlertSound();
    setNewOrdersAlert([]);
  }

  async function loadData() {
    setLoading(true);
    try {
      const [prodRes, cashRes, setRes] = await Promise.all([
        fetch("/api/products?active=true"),
        fetch("/api/cash"),
        fetch("/api/settings"),
      ]);
      const prodData = await prodRes.json();
      const cashData = await cashRes.json();
      const setData = await setRes.json();
      const cats = prodData.categories || [];
      setCategories(cats);
      setProducts(prodData.products || []);
      setRegister(cashData.register);
      setZones(setData.zones || []);
      if (setData.zones?.[0]) setSelectedZone(setData.zones[0]);
      if (cats.length > 0) {
        setSelectedCategory(cats[0].id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  // Carregamento inicial e polling estável de novos pedidos (não reinicia ao digitar no caixa)
  useEffect(() => {
    loadData();
    checkIncomingOrders();
    const interval = setInterval(checkIncomingOrders, 5000);
    return () => {
      clearInterval(interval);
      stopContinuousAlertSound();
    };
  }, []);

  // Atalhos de Teclado no Caixa
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "F2") {
        e.preventDefault();
        if (cart.length > 0 && register) {
          handleCheckout();
        }
      } else if (e.key === "Escape") {
        if (cart.length > 0) {
          if (confirm("Deseja limpar todos os itens do carrinho?")) {
            setCart([]);
          }
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [cart, register, orderType, paymentMethod, customerName, customerPhone, deliveryAddress, discount, amountReceived]);

  // Lista de Adicionais disponíveis
  const availableAddons = products
    .filter(
      (p) =>
        categories.find((c) => c.id === p.categoryId)?.name === "Adicionais" ||
        p.name.startsWith("Adicional:")
    )
    .filter((p) => {
      // Na Barca não oferece Catupiry, apenas Cheddar e os demais adicionais
      if (customizingProduct && customizingProduct.name.toLowerCase().includes("barca")) {
        return !p.name.toLowerCase().includes("catupiry");
      }
      return true;
    });

  function openCustomizer(p: any) {
    // Se for bebida ou sobremesa simples sem adicionais, adiciona direto
    const catName = categories.find((c) => c.id === p.categoryId)?.name?.toLowerCase() || "";
    if (catName.includes("bebida") || catName.includes("refrigerante") || catName.includes("sobremesa")) {
      addToCartDirect(p);
      return;
    }
    setCustomizingProduct(p);
    setSelectedAddons([]);
    setQuickNotes([]);
    setCustomTextNote("");
  }

  function toggleAddon(addon: any) {
    setSelectedAddons((prev) => {
      const exists = prev.some((a) => a.id === addon.id);
      return exists ? prev.filter((a) => a.id !== addon.id) : [...prev, addon];
    });
  }

  function toggleQuickNote(note: string) {
    setQuickNotes((prev) => {
      return prev.includes(note) ? prev.filter((n) => n !== note) : [...prev, note];
    });
  }

  function confirmCustomizedProduct() {
    if (!customizingProduct) return;

    const addonsTotal = selectedAddons.reduce((acc, a) => acc + a.price, 0);
    const itemTotalPrice = customizingProduct.price + addonsTotal;

    const notesParts: string[] = [];
    if (selectedAddons.length > 0) {
      notesParts.push(`+ ${selectedAddons.map((a) => a.name.replace("Adicional: ", "")).join(", ")}`);
    }
    if (quickNotes.length > 0) {
      notesParts.push(quickNotes.join(", "));
    }
    if (customTextNote.trim()) {
      notesParts.push(customTextNote.trim());
    }

    const finalNotes = notesParts.join(" | ");

    setCart((prev) => [
      ...prev,
      {
        id: `${customizingProduct.id}-${Date.now()}`,
        name: customizingProduct.name,
        price: itemTotalPrice,
        quantity: 1,
        notes: finalNotes,
      },
    ]);

    setCustomizingProduct(null);
  }

  // Adicionar produto direto ao carrinho
  function addToCartDirect(p: any) {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === p.id && !item.notes);
      if (existing) {
        return prev.map((item) =>
          item.id === p.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          id: `${p.id}-${Date.now()}`,
          name: p.name,
          price: p.price,
          quantity: 1,
          notes: "",
        },
      ];
    });
  }

  function updateQuantity(id: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id === id) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  }

  function updateItemNotes(id: string, notes: string) {
    setCart((prev) =>
      prev.map((item) => (item.id === id ? { ...item, notes } : item))
    );
  }

  // Cálculos do pedido
  const subtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const deliveryFee = orderType === "DELIVERY" && selectedZone ? selectedZone.fee : 0;
  const discountCents = parseCurrencyToCents(discount);
  const total = Math.max(0, subtotal + deliveryFee - discountCents);

  const receivedCents = parseCurrencyToCents(amountReceived);
  const changeDue = paymentMethod === "DINHEIRO" && receivedCents > total ? receivedCents - total : 0;

  // Finalizar Venda no Caixa
  async function handleCheckout() {
    if (cart.length === 0) return alert("Adicione ao menos um produto no pedido.");
    if (!register) return alert("Abra o caixa antes de realizar vendas.");

    try {
      const paymentNotes = paymentMethod === "MISTO" && (splitCash || splitPix)
        ? `[PAGAMENTO MISTO: Dinheiro R$ ${splitCash || "0,00"} | Pix R$ ${splitPix || "0,00"}] ${orderNotes ? `| ${orderNotes}` : ""}`
        : orderNotes || undefined;

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: orderType,
          tableNumber: tableNumber ? Number(tableNumber) : undefined,
          customerName: customerName || undefined,
          customerPhone: customerPhone || undefined,
          deliveryAddress: deliveryAddress || undefined,
          deliveryFee: deliveryFee,
          discount: discountCents,
          couponCode: appliedCouponCode || undefined,
          paymentMethod,
          amountReceived: paymentMethod === "DINHEIRO" && receivedCents > 0 ? receivedCents : undefined,
          notes: paymentNotes,
          items: cart.map((i) => ({
            productId: i.id.includes("-") ? i.id.split("-")[0] : i.id,
            productName: i.name,
            unitPrice: i.price,
            quantity: i.quantity,
            notes: i.notes || undefined,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setLastFinishedOrder(data.order);
      setCart([]);
      setCustomerName("");
      setCustomerPhone("");
      setDeliveryAddress("");
      setAmountReceived("");
      setDiscount("0,00");
      setAppliedCouponCode("");
      setOrderNotes("");
      loadData();

      // Imprime automaticamente a comanda para o cliente/motoboy
      printReceipt({
        code: data.order.code,
        type: data.order.type,
        tableNumber: data.order.tableNumber,
        customerName: data.order.customerName,
        customerPhone: data.order.customerPhone,
        deliveryAddress: data.order.deliveryAddress,
        createdAt: data.order.createdAt,
        items: data.order.items.map((it: any) => ({
          name: it.productName,
          quantity: it.quantity,
          price: it.unitPrice,
          notes: it.notes,
        })),
        subtotal: data.order.subtotal || data.order.total,
        deliveryFee: data.order.deliveryFee,
        discount: data.order.discount,
        total: data.order.total,
        paymentMethod: data.order.paymentMethod,
        amountReceived: data.order.amountReceived,
        changeDue: data.order.changeDue,
        notes: data.order.notes,
      }, data.order.type === "DELIVERY" ? "DELIVERY" : "CUSTOMER");
    } catch (e: any) {
      alert("Erro ao finalizar venda: " + e.message);
    }
  }

  // Abertura de Caixa
  async function handleOpenRegister() {
    try {
      const res = await fetch("/api/cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "open",
          initialAmount: parseCurrencyToCents(initialAmount),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRegister(data.register);
      setOpenModal(false);
    } catch (e: any) {
      alert(e.message);
    }
  }

  // Fechamento de Caixa
  async function handleCloseRegister() {
    try {
      const res = await fetch("/api/cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "close",
          finalAmount: parseCurrencyToCents(finalAmount),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      // Imprime o cupom térmico Z de Fechamento de Caixa
      if (register) {
        const summary = register.summary || {};
        const payments = summary.payments || {};

        printRegisterCloseReceipt({
          openedAt: register.openedAt,
          closedAt: new Date(),
          initialAmount: register.initialAmount,
          finalAmount: parseCurrencyToCents(finalAmount),
          expectedAmount: summary.expectedCashInDrawer ?? data.register?.expectedAmount ?? register.initialAmount,
          salesTotal: summary.salesTotal ?? 0,
          suppliesTotal: summary.suppliesTotal ?? 0,
          bleedsTotal: summary.bleedsTotal ?? 0,
          salesCount: summary.salesCount ?? 0,
          payments,
        });
      }

      setRegister(null);
      setCloseModal(false);
      alert("Caixa fechado com sucesso! Cupom de fechamento enviado para impressão.");
    } catch (e: any) {
      alert(e.message);
    }
  }

  // Sangria de Caixa (retirada)
  async function handleBleed() {
    const cents = parseCurrencyToCents(movementAmount);
    if (!cents || cents <= 0) return alert("Informe um valor válido.");
    if (!movementReason.trim()) return alert("Informe o motivo da sangria.");

    try {
      const res = await fetch("/api/cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "bleed",
          amount: cents,
          description: movementReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      alert("Sangria registrada com sucesso!");
      setBleedModal(false);
      setMovementAmount("");
      setMovementReason("");
      loadData();
    } catch (e: any) {
      alert(e.message);
    }
  }

  // Suprimento de Caixa (entrada)
  async function handleSupply() {
    const cents = parseCurrencyToCents(movementAmount);
    if (!cents || cents <= 0) return alert("Informe um valor válido.");
    if (!movementReason.trim()) return alert("Informe o motivo do suprimento.");

    try {
      const res = await fetch("/api/cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "supply",
          amount: cents,
          description: movementReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      alert("Suprimento registrado com sucesso!");
      setSupplyModal(false);
      setMovementAmount("");
      setMovementReason("");
      loadData();
    } catch (e: any) {
      alert(e.message);
    }
  }

  const filteredProducts = products.filter((p) => {
    const matchesCat = searchTerm ? true : (!selectedCategory || p.categoryId === selectedCategory);
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <AdminShell>
      {/* Barra de alternância rápida no Celular */}
      <div className="lg:hidden bg-white border-b border-gray-200 px-4 py-2.5 flex items-center gap-2 sticky top-14 z-30 shadow-xs">
        <button
          onClick={() => setMobileTab("catalog")}
          className={`flex-1 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${mobileTab === "catalog"
              ? "bg-primary text-white shadow-xs"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
        >
          <span>🍔 Produtos / Lanches</span>
        </button>
        <button
          onClick={() => setMobileTab("cart")}
          className={`flex-1 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${mobileTab === "cart"
              ? "bg-primary text-white shadow-xs"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
        >
          <span>🛍️ Pedido ({cart.reduce((a, b) => a + b.quantity, 0)})</span>
          {cart.length > 0 && (
            <span className="text-[10px] bg-white text-primary px-1.5 py-0.2 rounded-full font-bold">
              {formatCurrency(total)}
            </span>
          )}
        </button>
      </div>

      <div className="flex flex-col lg:flex-row h-full min-h-[calc(100vh-4rem)]">
        {/* Lado Esquerdo: Catálogo e Produtos */}
        <div className={`flex-1 p-3 sm:p-4 md:p-6 space-y-4 overflow-y-auto ${mobileTab === "cart" ? "hidden lg:block" : "block"}`}>
          {/* Banner de Alerta de Novo Pedido com Som Contínuo */}
          {newOrdersAlert.length > 0 && (
            <div className="bg-red-600 text-white p-4 rounded-2xl shadow-xl flex items-center justify-between animate-pulse">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-white/20 rounded-xl">
                  <Bell size={24} className="animate-bounce" />
                </div>
                <div>
                  <h3 className="font-black text-base leading-tight">
                    NOVO PEDIDO RECEBIDO! ({newOrdersAlert.length})
                  </h3>
                  <p className="text-xs text-white/90">
                    Há pedido(s) aguardando atendimento. Clique ao lado para silenciar e conferir.
                  </p>
                </div>
              </div>
              <button
                onClick={handleDismissAlert}
                className="px-4 py-2.5 bg-white text-red-600 hover:bg-gray-100 rounded-xl font-black text-xs active:scale-95 transition-all shadow-md flex items-center gap-2"
              >
                <BellOff size={16} />
                <span>Ciente / Atender</span>
              </button>
            </div>
          )}

          {/* Topo: Status do Caixa e Busca */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-gray-200/80 shadow-sm">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div
                  className={`p-2.5 rounded-xl ${register ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                    }`}
                >
                  {register ? <Unlock size={20} /> : <Lock size={20} />}
                </div>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Status do Caixa</span>
                  <div className="text-sm font-extrabold text-gray-900">
                    {register ? `Aberto (Fundo: ${formatCurrency(register.initialAmount)})` : "Caixa Fechado"}
                  </div>
                </div>
              </div>

              {register && (
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl text-left">
                    <div className="text-[10px] font-bold uppercase text-emerald-700">Vendas do Turno</div>
                    <div className="text-sm font-black text-emerald-900">
                      {formatCurrency(register.summary?.salesTotal || 0)}
                      <span className="text-[10px] font-bold text-emerald-700 ml-1">
                        ({register.summary?.salesCount || 0} ped. / {register.summary?.itemsCount || 0} lanches)
                      </span>
                    </div>
                  </div>

                  <div className="bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-xl text-left">
                    <div className="text-[10px] font-bold uppercase text-blue-700">Gaveta (Dinheiro)</div>
                    <div className="text-sm font-black text-blue-900">
                      {formatCurrency(register.summary?.expectedCashInDrawer ?? register.initialAmount)}
                    </div>
                  </div>

                  <div className="bg-purple-50 border border-purple-200 px-3 py-1.5 rounded-xl text-left hidden sm:block">
                    <div className="text-[10px] font-bold uppercase text-purple-700">Pix / Cartões</div>
                    <div className="text-xs font-black text-purple-900">
                      Pix: {formatCurrency(register.summary?.payments?.PIX || 0)} | Cartão: {formatCurrency((register.summary?.payments?.DEBITO || 0) + (register.summary?.payments?.CREDITO || 0))}
                    </div>
                  </div>

                  <button
                    onClick={() => setAccountingModal(true)}
                    className="px-3 py-2 text-xs font-bold rounded-xl border border-indigo-200 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 active:scale-95 transition-all flex items-center gap-1.5"
                    title="Conferir todos os lanches, pedidos e valores detalhados deste turno"
                  >
                    <span>📊 Contabilidade</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={toggleAutoPrint}
                className={`px-3 py-2 text-xs font-bold rounded-xl border flex items-center gap-1.5 transition-all ${autoPrintEnabled
                    ? "bg-blue-50 text-blue-700 border-blue-200"
                    : "bg-gray-100 text-gray-500 border-gray-200"
                  }`}
                title="Imprimir comanda automaticamente assim que o cliente fizer o pedido no cardápio online"
              >
                <Printer size={15} />
                <span>{autoPrintEnabled ? "Auto-Imprimir: Ligado" : "Auto-Imprimir: Desligado"}</span>
              </button>

              <button
                onClick={() => {
                  printReceipt({
                    code: "TESTE",
                    type: "BALCAO",
                    customerName: "Impressão de Teste",
                    createdAt: new Date(),
                    items: [
                      { name: "Lanche Teste Kiosk", quantity: 1, price: 2500, notes: "Teste térmico" }
                    ],
                    subtotal: 2500,
                    total: 2500,
                    paymentMethod: "TESTE"
                  }, "CUSTOMER");
                }}
                className="px-2.5 py-2 text-xs font-bold rounded-xl border border-gray-200 text-gray-600 bg-white hover:bg-gray-50 active:scale-95 transition-all flex items-center gap-1"
                title="Testar se a impressora responde imediatamente"
              >
                <span>🖨️ Testar Impressora</span>
              </button>

              {register ? (
                <>
                  <button
                    onClick={() => setSupplyModal(true)}
                    className="px-3 py-2 text-xs font-bold rounded-xl border border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 active:scale-95 transition-all flex items-center gap-1.5"
                    title="Entrada de troco ou valor extra"
                  >
                    <ArrowDownCircle size={15} />
                    Suprimento
                  </button>
                  <button
                    onClick={() => setBleedModal(true)}
                    className="px-3 py-2 text-xs font-bold rounded-xl border border-amber-200 text-amber-700 bg-amber-50 hover:bg-amber-100 active:scale-95 transition-all flex items-center gap-1.5"
                    title="Retirada de dinheiro da gaveta"
                  >
                    <ArrowUpCircle size={15} />
                    Sangria
                  </button>
                  <button
                    onClick={() => setCloseModal(true)}
                    className="px-3.5 py-2 text-xs font-bold rounded-xl border border-red-200 text-red-600 hover:bg-red-50 active:scale-95 transition-all"
                  >
                    Fechar Caixa
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setOpenModal(true)}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-primary text-white hover:bg-primary-hover active:scale-95 transition-all shadow-sm shadow-red-200"
                >
                  Abrir Caixa
                </button>
              )}
            </div>
          </div>

          {/* Busca e Filtro de Categorias */}
          <div className="space-y-3">
            <div className="relative">
              <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar lanche, porção, bebida..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            {/* Abas de Categorias */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCategory(c.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${selectedCategory === c.id
                      ? "bg-primary text-white shadow-sm"
                      : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
                    }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          {/* Grade de Produtos */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredProducts.map((p) => (
              <button
                key={p.id}
                onClick={() => openCustomizer(p)}
                className="flex flex-col text-left p-3 bg-white rounded-2xl border border-gray-200/80 hover:border-red-300 hover:shadow-md transition-all active:scale-[0.98] group"
              >
                {p.imageUrl ? (
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    className="w-full h-24 object-cover rounded-xl mb-2.5 bg-gray-100"
                  />
                ) : (
                  <div className="w-full h-24 rounded-xl mb-2.5 bg-red-50 flex items-center justify-center text-primary font-black text-xl">
                    🍔
                  </div>
                )}
                <h4 className="font-bold text-sm text-gray-900 line-clamp-1 group-hover:text-primary transition-colors">
                  {p.name}
                </h4>
                <p className="text-xs text-gray-400 line-clamp-1 mb-2">{p.description || "Central Lanches"}</p>
                <div className="mt-auto font-black text-primary text-sm">
                  {formatCurrency(p.price)}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Lado Direito: Carrinho / Fechamento de Venda */}
        <div className={`w-full lg:w-96 bg-white border-t lg:border-t-0 lg:border-l border-gray-200 flex flex-col h-auto lg:h-[calc(100vh-4rem)] ${mobileTab === "catalog" ? "hidden lg:flex" : "flex"}`}>
          <div className="p-4 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2 font-black text-gray-900 text-base">
              <ShoppingBag className="text-primary" size={20} />
              <span>Pedido Atual ({cart.reduce((a, b) => a + b.quantity, 0)})</span>
            </div>
            {cart.length > 0 && (
              <button
                onClick={() => setCart([])}
                className="text-xs text-red-500 hover:underline font-semibold"
              >
                Limpar
              </button>
            )}
          </div>

          {/* Itens do Carrinho */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[220px]">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 py-12 text-center">
                <ShoppingBag size={36} className="text-gray-200 mb-2" />
                <p className="text-sm font-semibold">Nenhum item adicionado</p>
                <p className="text-xs">Clique nos lanches para montar o pedido</p>
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.id} className="p-3 bg-gray-50 rounded-xl border border-gray-200/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-gray-900">{item.name}</span>
                    <span className="font-extrabold text-sm text-gray-800">
                      {formatCurrency(item.price * item.quantity)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      placeholder="Obs: sem cebola, ponto da carne..."
                      value={item.notes}
                      onChange={(e) => updateItemNotes(item.id, e.target.value)}
                      className="text-xs px-2 py-1 bg-white border border-gray-200 rounded-lg flex-1 focus:outline-none focus:border-primary"
                    />

                    <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg p-0.5">
                      <button
                        onClick={() => updateQuantity(item.id, -1)}
                        className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-gray-100 rounded"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="w-5 text-center text-xs font-bold">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.id, 1)}
                        className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-gray-100 rounded"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Opções de Atendimento & Pagamento */}
          <div className="p-4 bg-gray-50 border-t border-gray-200 space-y-3">
            <div className="grid grid-cols-4 gap-1.5">
              {(["BALCAO", "MESA", "DELIVERY", "RETIRADA"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setOrderType(t)}
                  className={`py-1.5 text-[11px] font-bold rounded-lg border transition-all ${orderType === t
                      ? "bg-primary text-white border-primary shadow-sm"
                      : "bg-white text-gray-600 border-gray-200 hover:bg-gray-100"
                    }`}
                >
                  {t === "BALCAO" ? "Balcão" : t === "MESA" ? "Mesa" : t === "DELIVERY" ? "Entrega" : "Retirada"}
                </button>
              ))}
            </div>

            {orderType === "MESA" && (
              <input
                type="number"
                placeholder="Número da Mesa"
                value={tableNumber || ""}
                onChange={(e) => setTableNumber(Number(e.target.value) || undefined)}
                className="w-full text-xs px-3 py-2 bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-primary"
              />
            )}

            {orderType === "DELIVERY" && (
              <div className="space-y-1.5">
                <input
                  type="text"
                  placeholder="Nome do Cliente"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-primary"
                />
                <input
                  type="text"
                  placeholder="WhatsApp / Telefone"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-primary"
                />
                {zones.length > 0 && (
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Bairro / Taxa</label>
                    <select
                      value={selectedZone?.id || ""}
                      onChange={(e) => {
                        const z = zones.find((item) => item.id === e.target.value);
                        setSelectedZone(z || null);
                      }}
                      className="w-full text-xs px-3 py-2 bg-white border border-gray-200 rounded-lg font-semibold focus:outline-none focus:border-primary mt-0.5"
                    >
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.neighborhood} ({formatCurrency(z.fee)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <input
                  type="text"
                  placeholder="Endereço de Entrega (Rua, Número, Ponto de Ref)"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-primary"
                />
              </div>
            )}

            {/* Pagamento */}
            <div className="grid grid-cols-5 gap-1">
              {(["PIX", "DINHEIRO", "DEBITO", "CREDITO", "MISTO"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setPaymentMethod(m)}
                  className={`py-1.5 text-[10px] font-black rounded-lg border transition-all ${paymentMethod === m
                      ? "bg-gray-900 text-white border-gray-900 shadow-xs"
                      : "bg-white text-gray-600 border-gray-200 hover:bg-gray-100"
                    }`}
                >
                  {m === "DINHEIRO" ? "Dinheiro" : m === "MISTO" ? "Misto" : m}
                </button>
              ))}
            </div>

            {paymentMethod === "DINHEIRO" && (
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Recebido</label>
                  <input
                    type="text"
                    placeholder="R$ 50,00"
                    value={amountReceived}
                    onChange={(e) => setAmountReceived(e.target.value)}
                    className="w-full text-xs px-3 py-1.5 bg-white border border-gray-200 rounded-lg font-bold"
                  />
                </div>
                <div className="flex-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Troco</label>
                  <div className="text-xs font-black text-emerald-600 py-1.5">
                    {formatCurrency(changeDue)}
                  </div>
                </div>
              </div>
            )}

            {paymentMethod === "MISTO" && (
              <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2">
                <div className="text-[11px] font-black text-blue-900 uppercase">
                  Divisão de Pagamento (Dinheiro + Pix)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-gray-600 block">Em Dinheiro (R$)</label>
                    <input
                      type="text"
                      placeholder="0,00"
                      value={splitCash}
                      onChange={(e) => setSplitCash(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-600 block">No Pix / Cartão (R$)</label>
                    <input
                      type="text"
                      placeholder="0,00"
                      value={splitPix}
                      onChange={(e) => setSplitPix(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg font-bold"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Desconto ou Cupom */}
            <div className="pt-2 border-t border-gray-100">
              <div className="flex items-center justify-between text-[11px] font-bold text-gray-700 mb-1">
                <span>Desconto / Cupom:</span>
                {appliedCouponCode && (
                  <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                    Cupom: {appliedCouponCode}
                  </span>
                )}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Ex: 5,00 ou código"
                  value={discount}
                  onChange={(e) => {
                    setDiscount(e.target.value);
                    if (appliedCouponCode) setAppliedCouponCode("");
                  }}
                  className="flex-1 text-xs px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg font-bold focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  disabled={validatingCoupon}
                  onClick={async () => {
                    const clean = discount.trim().toUpperCase();
                    if (!clean || clean === "0" || clean === "0,00") return;

                    const parsedNum = Number(clean.replace(",", "."));
                    if (!isNaN(parsedNum) && parsedNum > 0) {
                      setAppliedCouponCode("");
                      return;
                    }

                    setValidatingCoupon(true);
                    try {
                      const res = await fetch("/api/coupons/validate", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          code: clean,
                          subtotal,
                          deliveryFee,
                        }),
                      });
                      const d = await res.json();
                      if (res.ok) {
                        setDiscount((d.coupon.discountCents / 100).toFixed(2).replace(".", ","));
                        setAppliedCouponCode(d.coupon.code);
                        alert(`Cupom "${d.coupon.code}" aplicado com sucesso!\n${d.coupon.description}`);
                      } else {
                        alert(d.error || "Cupom inválido ou expirado.");
                      }
                    } catch (e) {
                      alert("Erro ao validar cupom.");
                    } finally {
                      setValidatingCoupon(false);
                    }
                  }}
                  className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-bold border border-gray-200 active:scale-95 transition-all disabled:opacity-50"
                  title="Aplicar código de cupom"
                >
                  {validatingCoupon ? "..." : "Aplicar"}
                </button>
              </div>
            </div>

            {/* Totais e Botão de Finalizar */}
            <div className="pt-2 border-t border-gray-200 space-y-1 text-xs">
              <div className="flex justify-between text-gray-500">
                <span>Subtotal:</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              {orderType === "DELIVERY" && deliveryFee > 0 && (
                <div className="flex justify-between text-gray-500">
                  <span>Taxa Entrega ({selectedZone?.neighborhood || "Bairro"}):</span>
                  <span>{formatCurrency(deliveryFee)}</span>
                </div>
              )}
              {discountCents > 0 && (
                <div className="flex justify-between text-emerald-600 font-bold">
                  <span>Desconto:</span>
                  <span>-{formatCurrency(discountCents)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-black text-gray-900 pt-1">
                <span>Total a Pagar:</span>
                <span className="text-primary">{formatCurrency(total)}</span>
              </div>
            </div>

            <button
              onClick={handleCheckout}
              disabled={cart.length === 0 || !register}
              className="w-full py-3.5 bg-primary text-white rounded-xl font-extrabold text-sm hover:bg-primary-hover active:scale-[0.98] transition-all shadow-md shadow-red-200 disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2"
            >
              <span>Finalizar Pedido</span>
              <kbd className="hidden sm:inline-block px-2 py-0.5 bg-white/20 text-white rounded text-[11px] font-mono">F2</kbd>
            </button>
          </div>
        </div>
      </div>

      {/* Comprovante Térmico 80mm para impressão */}
      {lastFinishedOrder && (
        <div id="thermal-receipt" className="hidden print:block">
          <div className="text-center font-bold text-sm mb-1">CENTRAL LANCHES</div>
          <div className="text-center text-[10px] mb-2">Comprovante de Pedido</div>
          <div>--------------------------------</div>
          <div>CÓDIGO: {lastFinishedOrder.code}</div>
          <div>TIPO: {lastFinishedOrder.type}</div>
          {lastFinishedOrder.tableNumber && <div>MESA: #{lastFinishedOrder.tableNumber}</div>}
          {lastFinishedOrder.customerName && <div>CLIENTE: {lastFinishedOrder.customerName}</div>}
          <div>PAGAMENTO: {lastFinishedOrder.paymentMethod}</div>
          <div>--------------------------------</div>
          <div className="font-bold mb-1">ITENS:</div>
          {lastFinishedOrder.items?.map((it: any, idx: number) => (
            <div key={idx} className="flex justify-between text-xs">
              <span>{it.quantity}x {it.productName}</span>
              <span>{formatCurrency(it.totalPrice)}</span>
            </div>
          ))}
          <div>--------------------------------</div>
          <div className="flex justify-between font-bold text-sm mt-1">
            <span>TOTAL:</span>
            <span>{formatCurrency(lastFinishedOrder.total)}</span>
          </div>
          {lastFinishedOrder.changeDue > 0 && (
            <div className="flex justify-between text-xs">
              <span>TROCO:</span>
              <span>{formatCurrency(lastFinishedOrder.changeDue)}</span>
            </div>
          )}
          <div className="text-center text-[10px] mt-3">Obrigado pela preferência!</div>
        </div>
      )}

      {/* Modal Abertura de Caixa */}
      {openModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 className="font-extrabold text-lg text-gray-900">Abrir Turno de Caixa</h3>
            <p className="text-xs text-gray-500">Informe o valor inicial da gaveta (fundo de troco).</p>
            <input
              type="text"
              value={initialAmount}
              onChange={(e) => setInitialAmount(e.target.value)}
              placeholder="R$ 100,00"
              className="w-full text-center text-xl font-black px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:border-primary focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                onClick={() => setOpenModal(false)}
                className="flex-1 py-2.5 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl"
              >
                Cancelar
              </button>
              <button
                onClick={handleOpenRegister}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-primary hover:bg-primary-hover rounded-xl shadow-sm shadow-red-200"
              >
                Confirmar Abertura
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Fechamento de Caixa */}
      {closeModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="font-extrabold text-lg text-gray-900">Conferência e Fechamento de Caixa</h3>
            <p className="text-xs text-gray-500">Confira as vendas do turno e conte o dinheiro físico da gaveta.</p>

            {register?.summary && (
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3.5 space-y-2 text-xs">
                <div className="flex justify-between font-bold text-gray-700 pb-1.5 border-b border-gray-200">
                  <span>Total Vendas ({register.summary.salesCount} ped. / {register.summary.itemsCount} lanches):</span>
                  <span className="text-emerald-700 font-extrabold">{formatCurrency(register.summary.salesTotal)}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-gray-600">
                  <div>Pix: <span className="font-bold">{formatCurrency(register.summary.payments?.PIX || 0)}</span></div>
                  <div>Cartões: <span className="font-bold">{formatCurrency((register.summary.payments?.DEBITO || 0) + (register.summary.payments?.CREDITO || 0))}</span></div>
                  <div>Dinheiro Vendas: <span className="font-bold">{formatCurrency(register.summary.cashSalesTotal || 0)}</span></div>
                  <div>Fundo Inicial: <span className="font-bold">{formatCurrency(register.initialAmount)}</span></div>
                  {register.summary.suppliesTotal > 0 && <div>Suprimentos: <span className="font-bold text-emerald-600">+{formatCurrency(register.summary.suppliesTotal)}</span></div>}
                  {register.summary.bleedsTotal > 0 && <div>Sangrias: <span className="font-bold text-amber-600">-{formatCurrency(register.summary.bleedsTotal)}</span></div>}
                </div>
                <div className="pt-2 border-t border-gray-200 flex justify-between items-center text-xs font-black text-gray-900">
                  <span>Dinheiro Físico Esperado na Gaveta:</span>
                  <span className="text-blue-700 text-sm">{formatCurrency(register.summary.expectedCashInDrawer)}</span>
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-gray-700 block mb-1">Valor Contado em Gaveta (R$)</label>
              <input
                type="text"
                value={finalAmount}
                onChange={(e) => setFinalAmount(e.target.value)}
                placeholder="Ex: 350,00"
                className="w-full text-center text-xl font-black px-4 py-3 bg-white border border-gray-200 rounded-xl focus:border-primary focus:outline-none"
              />
            </div>

            {finalAmount && register?.summary && (
              <div className="text-center text-xs font-bold">
                {(() => {
                  const counted = parseCurrencyToCents(finalAmount);
                  const diff = counted - (register.summary.expectedCashInDrawer ?? register.initialAmount);
                  if (diff === 0) return <span className="text-emerald-600">✓ Valor exato (sem diferença na gaveta)</span>;
                  if (diff > 0) return <span className="text-blue-600">+ Sobra de {formatCurrency(diff)} na gaveta</span>;
                  return <span className="text-red-600">- Falta de {formatCurrency(Math.abs(diff))} na gaveta</span>;
                })()}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setCloseModal(false)}
                className="flex-1 py-2.5 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl"
              >
                Cancelar
              </button>
              <button
                onClick={handleCloseRegister}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-sm"
              >
                Confirmar e Imprimir Z
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Contabilidade Detalhada do Turno */}
      {accountingModal && register && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <div>
                <h3 className="font-black text-lg text-gray-900">Contabilidade do Turno</h3>
                <p className="text-xs text-gray-500">
                  Aberto em: {new Date(register.openedAt).toLocaleString("pt-BR")}
                </p>
              </div>
              <button
                onClick={() => setAccountingModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100"
              >
                ✕
              </button>
            </div>

            {/* Cards de Métricas */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-emerald-700 block">Total Vendas</span>
                <span className="text-base font-black text-emerald-900">
                  {formatCurrency(register.summary?.salesTotal || 0)}
                </span>
                <span className="text-[10px] text-emerald-700 block mt-0.5">
                  {register.summary?.salesCount || 0} ped. ({register.summary?.itemsCount || 0} lanches)
                </span>
              </div>
              <div className="bg-blue-50 border border-blue-200 p-2.5 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-blue-700 block">Dinheiro Gaveta</span>
                <span className="text-base font-black text-blue-900">
                  {formatCurrency(register.summary?.expectedCashInDrawer ?? register.initialAmount)}
                </span>
                <span className="text-[10px] text-blue-700 block mt-0.5">
                  Fundo: {formatCurrency(register.initialAmount)}
                </span>
              </div>
              <div className="bg-purple-50 border border-purple-200 p-2.5 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-purple-700 block">Pix Recebido</span>
                <span className="text-base font-black text-purple-900">
                  {formatCurrency(register.summary?.payments?.PIX || 0)}
                </span>
                <span className="text-[10px] text-purple-700 block mt-0.5">Direto na conta</span>
              </div>
              <div className="bg-amber-50 border border-amber-200 p-2.5 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-amber-700 block">Cartão Déb/Créd</span>
                <span className="text-base font-black text-amber-900">
                  {formatCurrency((register.summary?.payments?.DEBITO || 0) + (register.summary?.payments?.CREDITO || 0))}
                </span>
                <span className="text-[10px] text-amber-700 block mt-0.5">Máquina</span>
              </div>
            </div>

            {/* Lista dos Lanches / Pedidos que Entraram */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              <div className="font-extrabold text-xs text-gray-700 uppercase tracking-wider">
                Lanches e Pedidos que entraram neste turno:
              </div>
              {register.movements?.filter((m: any) => m.type === "VENDA").length === 0 ? (
                <div className="p-4 text-center text-xs text-gray-400">Nenhum pedido entrou ainda neste turno.</div>
              ) : (
                register.movements
                  ?.filter((m: any) => m.type === "VENDA")
                  .map((m: any) => (
                    <div key={m.id} className="p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs space-y-1">
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-gray-900">{m.description}</span>
                        <span className="text-emerald-700 font-black">{formatCurrency(m.amount)}</span>
                      </div>
                      {m.order?.items && m.order.items.length > 0 && (
                        <div className="text-[11px] text-gray-500 font-medium">
                          {m.order.items.map((it: any) => `${it.quantity}x ${it.productName}${it.notes ? ` (${it.notes})` : ""}`).join(" • ")}
                        </div>
                      )}
                      <div className="text-[10px] text-gray-400 flex items-center justify-between pt-1">
                        <span>Horário: {new Date(m.createdAt).toLocaleTimeString("pt-BR")}</span>
                        <span className="font-bold text-gray-600">{m.order?.paymentMethod || "OUTROS"} • Status: {m.order?.status || "OK"}</span>
                      </div>
                    </div>
                  ))
              )}
            </div>

            <div className="pt-2 border-t border-gray-100 flex justify-end">
              <button
                onClick={() => setAccountingModal(false)}
                className="px-4 py-2 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal Sangria de Caixa */}
      {bleedModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-2.5 text-amber-600 font-extrabold text-lg">
              <ArrowUpCircle size={22} />
              <h3>Sangria de Caixa (Saída)</h3>
            </div>
            <p className="text-xs text-gray-500">
              Retirada de dinheiro da gaveta para despesas, fornecedores ou recolhimento.
            </p>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-gray-700">Valor (R$)</label>
                <input
                  type="text"
                  value={movementAmount}
                  onChange={(e) => setMovementAmount(e.target.value)}
                  placeholder="Ex: 50,00"
                  className="w-full text-lg font-black mt-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700">Motivo / Descrição</label>
                <input
                  type="text"
                  value={movementReason}
                  onChange={(e) => setMovementReason(e.target.value)}
                  placeholder="Ex: Pagamento do gás / Entrega"
                  className="w-full text-xs font-medium mt-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => {
                  setBleedModal(false);
                  setMovementAmount("");
                  setMovementReason("");
                }}
                className="flex-1 py-2.5 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl"
              >
                Cancelar
              </button>
              <button
                onClick={handleBleed}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-sm"
              >
                Confirmar Sangria
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Suprimento de Caixa */}
      {supplyModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-2.5 text-emerald-600 font-extrabold text-lg">
              <ArrowDownCircle size={22} />
              <h3>Suprimento de Caixa (Entrada)</h3>
            </div>
            <p className="text-xs text-gray-500">
              Entrada de dinheiro para reforço de troco ou caixa.
            </p>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-gray-700">Valor (R$)</label>
                <input
                  type="text"
                  value={movementAmount}
                  onChange={(e) => setMovementAmount(e.target.value)}
                  placeholder="Ex: 100,00"
                  className="w-full text-lg font-black mt-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700">Motivo / Descrição</label>
                <input
                  type="text"
                  value={movementReason}
                  onChange={(e) => setMovementReason(e.target.value)}
                  placeholder="Ex: Moedas e notas de R$ 2 e R$ 5"
                  className="w-full text-xs font-medium mt-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => {
                  setSupplyModal(false);
                  setMovementAmount("");
                  setMovementReason("");
                }}
                className="flex-1 py-2.5 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl"
              >
                Cancelar
              </button>
              <button
                onClick={handleSupply}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm"
              >
                Confirmar Suprimento
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal Personalização Rápida de Lanche */}
      {customizingProduct && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-black uppercase text-primary tracking-wider">Turbinar / Observações</span>
                <h3 className="font-black text-xl text-gray-900">{customizingProduct.name}</h3>
                <p className="text-xs text-gray-500 font-bold">{formatCurrency(customizingProduct.price)} (Preço base)</p>
              </div>
              <button
                onClick={() => setCustomizingProduct(null)}
                className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100"
              >
                ✕
              </button>
            </div>

            {/* Adicionais Pagos */}
            {availableAddons.length > 0 && (
              <div className="space-y-2">
                <label className="text-xs font-black text-gray-800 flex items-center justify-between">
                  <span>Adicionais (Extras):</span>
                  <span className="text-[11px] text-gray-400 font-medium">Opcional</span>
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                  {availableAddons.map((add) => {
                    const isSelected = selectedAddons.some((a) => a.id === add.id);
                    return (
                      <button
                        key={add.id}
                        type="button"
                        onClick={() => toggleAddon(add)}
                        className={`p-2 rounded-xl text-left border text-xs font-bold transition-all flex items-center justify-between ${isSelected
                            ? "bg-red-50 text-primary border-primary shadow-xs ring-1 ring-primary/20"
                            : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                          }`}
                      >
                        <span className="truncate pr-1">{add.name.replace("Adicional: ", "")}</span>
                        <span className="text-[10px] whitespace-nowrap text-emerald-600 font-black">
                          +{formatCurrency(add.price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Botões Rápidos de Remoção */}
            <div className="space-y-2">
              <label className="text-xs font-black text-gray-800">Remover Ingredientes:</label>
              <div className="flex flex-wrap gap-1.5">
                {["Sem Alface", "Sem Maionese", "Sem Tomate", "Sem Milho", "Bem Passado", "Mal Passado"].map(
                  (note) => {
                    const active = quickNotes.includes(note);
                    return (
                      <button
                        key={note}
                        type="button"
                        onClick={() => toggleQuickNote(note)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${active
                            ? "bg-red-600 text-white shadow-xs"
                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          }`}
                      >
                        {active ? `✓ ${note}` : note}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* Observação Livre */}
            <div>
              <label className="text-xs font-black text-gray-800">Outra Observação:</label>
              <input
                type="text"
                placeholder="Ex: caprichar no molho, cortar ao meio..."
                value={customTextNote}
                onChange={(e) => setCustomTextNote(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 mt-1 bg-gray-50 border border-gray-200 rounded-xl focus:border-primary focus:outline-none"
              />
            </div>

            {/* Total do Item com Adicionais */}
            <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-gray-400 font-bold block uppercase">Valor do Item</span>
                <span className="text-lg font-black text-primary">
                  {formatCurrency(
                    customizingProduct.price + selectedAddons.reduce((acc, a) => acc + a.price, 0)
                  )}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCustomizingProduct(null)}
                  className="px-4 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={confirmCustomizedProduct}
                  className="px-5 py-2.5 text-xs font-black text-white bg-primary hover:bg-primary-hover rounded-xl shadow-md shadow-red-200 active:scale-95 transition-all"
                >
                  Adicionar ao Pedido
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
