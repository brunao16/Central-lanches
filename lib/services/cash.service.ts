import { prisma } from "@/lib/prisma";

export class CashService {
  static async getCurrentRegister() {
    const activeRegister = await prisma.cashRegister.findFirst({
      where: { status: "ABERTO" },
      orderBy: { openedAt: "desc" },
    });

    if (!activeRegister) return null;

    // 1. Limpa movimentações de pedidos que tenham sido cancelados
    await prisma.cashMovement.deleteMany({
      where: {
        registerId: activeRegister.id,
        order: {
          status: "CANCELADO",
        },
      },
    });

    // 2. Sincroniza pedidos válidos do turno que ainda não possuam movimentação de caixa
    const unlinkedOrders = await prisma.order.findMany({
      where: {
        createdAt: { gte: activeRegister.openedAt },
        status: { not: "CANCELADO" },
        cashMovement: null,
      },
      include: { items: true },
    });

    for (const ord of unlinkedOrders) {
      await prisma.cashMovement.create({
        data: {
          registerId: activeRegister.id,
          type: "VENDA",
          amount: ord.total,
          description: `Venda pedido ${ord.code} (${ord.type} - ${ord.paymentMethod})`,
          orderId: ord.id,
          createdAt: ord.createdAt,
        },
      });
    }

    // 3. Busca o caixa atualizado com todos os movimentos e pedidos
    const register = await prisma.cashRegister.findUnique({
      where: { id: activeRegister.id },
      include: {
        movements: {
          include: {
            order: {
              include: { items: true },
            },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!register) return null;

    // 4. Consolida métricas contábeis do turno
    let salesTotal = 0;
    let salesCount = 0;
    let itemsCount = 0;
    let suppliesTotal = 0;
    let bleedsTotal = 0;
    let cashSalesTotal = 0;
    const payments: Record<string, number> = {
      DINHEIRO: 0,
      PIX: 0,
      DEBITO: 0,
      CREDITO: 0,
      MISTO: 0,
    };

    for (const mov of register.movements) {
      if (mov.type === "VENDA") {
        salesTotal += mov.amount;
        salesCount += 1;
        if (mov.order?.items) {
          itemsCount += mov.order.items.reduce((acc, it) => acc + it.quantity, 0);
        }
        const method = mov.order?.paymentMethod || "OUTROS";
        payments[method] = (payments[method] || 0) + mov.amount;

        if (method === "DINHEIRO") {
          cashSalesTotal += mov.amount;
        }
      } else if (mov.type === "SUPRIMENTO") {
        suppliesTotal += mov.amount;
      } else if (mov.type === "SANGRIA") {
        bleedsTotal += mov.amount;
      }
    }

    // Dinheiro físico esperado na gaveta (Fundo inicial + vendas em dinheiro + suprimentos - sangrias)
    const expectedCashInDrawer = Math.max(
      0,
      register.initialAmount + cashSalesTotal + suppliesTotal - bleedsTotal
    );

    // Total de faturamento geral do turno
    const expectedTotal = register.initialAmount + salesTotal + suppliesTotal - bleedsTotal;

    return {
      ...register,
      summary: {
        salesTotal,
        salesCount,
        itemsCount,
        suppliesTotal,
        bleedsTotal,
        cashSalesTotal,
        expectedCashInDrawer,
        expectedTotal,
        payments,
      },
    };
  }

  static async openRegister(initialAmountCents: number, notes?: string) {
    const existing = await prisma.cashRegister.findFirst({
      where: { status: "ABERTO" },
    });
    if (existing) {
      throw new Error("Já existe um caixa aberto no momento.");
    }

    const newRegister = await prisma.cashRegister.create({
      data: {
        initialAmount: initialAmountCents,
        status: "ABERTO",
        notes: notes || null,
        movements: {
          create: {
            type: "ABERTURA",
            amount: initialAmountCents,
            description: "Fundo de troco inicial",
          },
        },
      },
      include: {
        movements: true,
      },
    });

    return await this.getCurrentRegister();
  }

  static async addBleed(amountCents: number, description: string) {
    const active = await prisma.cashRegister.findFirst({
      where: { status: "ABERTO" },
      orderBy: { openedAt: "desc" },
    });
    if (!active) throw new Error("Não há caixa aberto para realizar sangria.");

    return await prisma.cashMovement.create({
      data: {
        registerId: active.id,
        type: "SANGRIA",
        amount: amountCents,
        description: description || "Sangria de caixa",
      },
    });
  }

  static async addSupply(amountCents: number, description: string) {
    const active = await prisma.cashRegister.findFirst({
      where: { status: "ABERTO" },
      orderBy: { openedAt: "desc" },
    });
    if (!active) throw new Error("Não há caixa aberto para realizar suprimento.");

    return await prisma.cashMovement.create({
      data: {
        registerId: active.id,
        type: "SUPRIMENTO",
        amount: amountCents,
        description: description || "Suprimento de troco",
      },
    });
  }

  static async closeRegister(finalAmountCents: number, notes?: string) {
    const register = await this.getCurrentRegister();
    if (!register) throw new Error("Não há caixa aberto para fechar.");

    const expected = register.summary?.expectedCashInDrawer ?? register.initialAmount;
    const salesTotal = register.summary?.salesTotal ?? 0;

    return await prisma.cashRegister.update({
      where: { id: register.id },
      data: {
        status: "FECHADO",
        closedAt: new Date(),
        finalAmount: finalAmountCents,
        expectedAmount: expected,
        notes: notes || null,
        movements: {
          create: {
            type: "FECHAMENTO",
            amount: finalAmountCents,
            description: `Fechamento do caixa. Gaveta esperada: R$ ${(expected / 100).toFixed(2)}, Contado: R$ ${(finalAmountCents / 100).toFixed(2)}. Vendas totais: R$ ${(salesTotal / 100).toFixed(2)}`,
          },
        },
      },
      include: {
        movements: {
          include: {
            order: {
              include: { items: true },
            },
          },
        },
      },
    });
  }
}
