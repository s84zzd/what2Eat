import { NextRequest, NextResponse } from "next/server";
import {
  calculateDinnerEnergyBudget,
  getIdealWeight,
} from "../../../../../src/lib/nutrition-engine";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { gender, age, heightCm } = body ?? {};

    if (
      (gender !== "Male" && gender !== "Female") ||
      typeof age !== "number" ||
      typeof heightCm !== "number"
    ) {
      return NextResponse.json(
        { error: "参数无效，请提供 gender, age, heightCm。" },
        { status: 400 },
      );
    }

    const ideal = getIdealWeight({
      gender,
      age,
      heightCm,
    });

    if (!ideal) {
      return NextResponse.json(
        { error: "未在体重参考表中找到合适的记录。" },
        { status: 404 },
      );
    }

    const budget = calculateDinnerEnergyBudget(ideal.standardWeightKg);

    return NextResponse.json({
      idealWeightKg: ideal.standardWeightKg,
      isExactMatch: ideal.isExactMatch,
      energyKcal: Math.round(budget.energyKcal),
      proteinTargetGrams: Math.round(budget.proteinTargetGrams),
      sodiumUpperLimitMg: budget.sodiumUpperLimitMg,
    });
  } catch (error) {
    return NextResponse.json(
      { error: "服务器内部错误，暂时无法计算晚餐能量预算。" },
      { status: 500 },
    );
  }
}

