import { prisma } from "../lib/prisma";

async function main() {
  const coupon = await prisma.coupon.upsert({
    where: { code: "CENTRAL20" },
    update: {
      discountType: "PERCENTAGE",
      discountValue: 20,
      maxUses: 1,
      usedCount: 0,
      active: true,
      description: "20% de desconto para 1 pedido",
    },
    create: {
      code: "CENTRAL20",
      discountType: "PERCENTAGE",
      discountValue: 20,
      maxUses: 1,
      usedCount: 0,
      active: true,
      description: "20% de desconto para 1 pedido",
    },
  });

  console.log("Cupom criado/atualizado com sucesso:", coupon);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
