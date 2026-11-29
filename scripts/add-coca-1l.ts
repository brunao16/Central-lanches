import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Adicionando Coca-Cola 1 Litro ao banco de dados...");

  // Encontrar a categoria Bebidas
  const category = await prisma.category.findFirst({
    where: {
      name: { contains: "Bebida", mode: "insensitive" }
    }
  });

  if (!category) {
    throw new Error("Categoria Bebidas não encontrada!");
  }

  // Verificar se já existe
  const existing = await prisma.product.findFirst({
    where: {
      name: { contains: "Coca", mode: "insensitive" },
      AND: [
        { name: { contains: "1", mode: "insensitive" } }
      ]
    }
  });

  if (existing) {
    console.log("Produto já existente:", existing);
    return;
  }

  const product = await prisma.product.create({
    data: {
      name: "Coca-Cola 1 Litro",
      description: "Garrafa 1L bem gelada para acompanhar seu lanche",
      price: 1000, // R$ 10,00
      costPrice: 500, // R$ 5,00
      imageUrl: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=600&auto=format&fit=crop&q=80",
      categoryId: category.id,
      active: true,
    }
  });

  console.log("Produto criado com sucesso no banco de dados:", product);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
