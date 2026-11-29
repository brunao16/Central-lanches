import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const cleanCode = (body.code || "").toString().trim().toUpperCase();
    const subtotal = Number(body.subtotal) || 0;
    const deliveryFee = Number(body.deliveryFee) || 0;

    if (!cleanCode) {
      return NextResponse.json({ error: "Informe o código do cupom." }, { status: 400 });
    }

    // 1. Busca no banco de dados
    const coupon = await prisma.coupon.findUnique({
      where: { code: cleanCode },
    });

    if (coupon) {
      if (!coupon.active) {
        return NextResponse.json({ error: "Este cupom está desativado." }, { status: 400 });
      }

      if (coupon.usedCount >= coupon.maxUses) {
        return NextResponse.json({ error: "Este cupom já foi utilizado e atingiu o limite." }, { status: 400 });
      }

      let discountCents = 0;
      let description = coupon.description || "";

      if (coupon.discountType === "PERCENTAGE") {
        discountCents = Math.round((subtotal * coupon.discountValue) / 100);
        if (!description) {
          description = `${coupon.discountValue}% OFF no pedido`;
        }
      } else if (coupon.discountType === "FIXED") {
        discountCents = Math.min(subtotal, coupon.discountValue);
        if (!description) {
          description = `R$ ${(coupon.discountValue / 100).toFixed(2).replace(".", ",")} OFF no pedido`;
        }
      } else if (coupon.discountType === "FREE_SHIPPING") {
        discountCents = deliveryFee;
        if (!description) {
          description = "Frete Grátis ativado";
        }
      }

      return NextResponse.json({
        valid: true,
        coupon: {
          code: coupon.code,
          discountType: coupon.discountType,
          discountValue: coupon.discountValue,
          discountCents,
          description,
          maxUses: coupon.maxUses,
          usedCount: coupon.usedCount,
        },
      });
    }

    // 2. Fallbacks de cupons promocionais padrões (caso não estejam no banco)
    if (cleanCode === "PRIMEIRACOMPRA" || cleanCode === "BEMVINDO") {
      return NextResponse.json({
        valid: true,
        coupon: {
          code: cleanCode,
          discountType: "FIXED",
          discountValue: 500,
          discountCents: Math.min(subtotal, 500),
          description: "R$ 5,00 OFF de Boas-Vindas",
          maxUses: 9999,
          usedCount: 0,
        },
      });
    }

    if (cleanCode === "LANCHE10" || cleanCode === "DESCONTO10") {
      return NextResponse.json({
        valid: true,
        coupon: {
          code: cleanCode,
          discountType: "FIXED",
          discountValue: 1000,
          discountCents: Math.min(subtotal, 1000),
          description: "R$ 10,00 OFF no pedido",
          maxUses: 9999,
          usedCount: 0,
        },
      });
    }

    if (cleanCode === "FRETEGRATIS") {
      return NextResponse.json({
        valid: true,
        coupon: {
          code: cleanCode,
          discountType: "FREE_SHIPPING",
          discountValue: 0,
          discountCents: deliveryFee,
          description: "Frete Grátis ativado",
          maxUses: 9999,
          usedCount: 0,
        },
      });
    }

    return NextResponse.json({ error: "Cupom inválido ou expirado." }, { status: 404 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Erro ao validar cupom." }, { status: 500 });
  }
}
