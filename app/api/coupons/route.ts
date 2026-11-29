import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createCouponSchema = z.object({
  code: z.string().min(2).max(30),
  description: z.string().max(100).optional(),
  discountType: z.enum(["PERCENTAGE", "FIXED", "FREE_SHIPPING"]),
  discountValue: z.number().int().min(0),
  maxUses: z.number().int().min(1).default(1),
  active: z.boolean().default(true),
});

export async function GET() {
  try {
    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ coupons });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Erro ao buscar cupons." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createCouponSchema.parse({
      ...body,
      code: (body.code || "").toString().trim().toUpperCase(),
    });

    const existing = await prisma.coupon.findUnique({
      where: { code: parsed.code },
    });

    if (existing) {
      return NextResponse.json(
        { error: `Já existe um cupom com o código ${parsed.code}.` },
        { status: 400 }
      );
    }

    const coupon = await prisma.coupon.create({
      data: parsed,
    });

    return NextResponse.json({ coupon }, { status: 201 });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: error.message || "Erro ao criar cupom." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, active, maxUses, description } = body;

    if (!id) {
      return NextResponse.json({ error: "ID do cupom obrigatório." }, { status: 400 });
    }

    const dataToUpdate: any = {};
    if (typeof active === "boolean") dataToUpdate.active = active;
    if (typeof maxUses === "number") dataToUpdate.maxUses = maxUses;
    if (typeof description === "string") dataToUpdate.description = description;

    const coupon = await prisma.coupon.update({
      where: { id },
      data: dataToUpdate,
    });

    return NextResponse.json({ coupon });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Erro ao atualizar cupom." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "ID do cupom obrigatório." }, { status: 400 });
    }

    await prisma.coupon.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Erro ao excluir cupom." }, { status: 500 });
  }
}
