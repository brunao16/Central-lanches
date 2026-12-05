import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculatePlanUsage, PLAN_LIST, PLANS, PlanId } from "@/lib/plans";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const setting = await prisma.setting.findUnique({
      where: { id: "default" },
    });

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

    const ordersThisMonth = await prisma.order.count({
      where: {
        createdAt: {
          gte: startOfMonth,
        },
        status: {
          not: "CANCELADO",
        },
      },
    });

    const usage = calculatePlanUsage(setting?.plan, ordersThisMonth);

    return NextResponse.json({
      plans: PLAN_LIST,
      currentPlanId: usage.plan.id,
      usage,
      restaurantPhone: setting?.phone || "",
      restaurantName: setting?.restaurantName || "Central Lanches",
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

const updatePlanSchema = z.object({
  plan: z.enum(["START", "PRO", "ILIMITADO"]),
});

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const { plan } = updatePlanSchema.parse(body);

    const setting = await prisma.setting.upsert({
      where: { id: "default" },
      update: { plan },
      create: {
        id: "default",
        plan,
      },
    });

    return NextResponse.json({
      success: true,
      plan: PLANS[plan as PlanId],
      setting,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0]?.message || "Plano inválido" },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
