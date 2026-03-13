import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";

const PROJECT_ROOT = process.cwd();
const FOOD_DATA_PATH = path.join(
  PROJECT_ROOT,
  "data",
  "App_Master_Food_Data.csv",
);

type DishKind = "staple" | "protein" | "veggie" | "soup";

interface FoodRow {
  id: number;
  category: string;
  subcategory: string;
  name: string;
  mindColor: string;
  rainbowColor: string;
  reason: string;
  cookingMethods: string;
  elderlyFriendly: string;
  hypertensionFriendly: string;
  coreReason: string;
  ediblePortionPercent: number;
  energyPer100g: number;
  proteinPer100g: number;
  fatPer100g: number;
  carbPer100g: number;
  sodiumMgPer100g: number;
}

interface PlannedDish {
  kind: DishKind;
  food: FoodRow;
  targetEdibleWeight: number;
  purchaseWeight: number;
  energyKcal: number;
  sodiumMg: number;
}

function readFoodData(): FoodRow[] {
  const raw = fs.readFileSync(FOOD_DATA_PATH, "utf8");
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const [, ...dataLines] = lines;

  return dataLines.map((line) => {
    const cols = line.split(",");
    const ediblePortion = Number(cols[11] || "0");
    const energy = Number(cols[12] || "0");
    const protein = Number(cols[13] || "0");
    const fat = Number(cols[14] || "0");
    const carb = Number(cols[15] || "0");
    const sodium = Number(cols[16] || "0");

    return {
      id: Number(cols[0]),
      category: cols[1],
      subcategory: cols[2],
      name: cols[3],
      mindColor: cols[4],
      rainbowColor: cols[5],
      reason: cols[6],
      cookingMethods: cols[7] || "",
      elderlyFriendly: cols[8],
      hypertensionFriendly: cols[9],
      coreReason: cols[10],
      ediblePortionPercent: Number.isFinite(ediblePortion)
        ? ediblePortion
        : 0,
      energyPer100g: Number.isFinite(energy) ? energy : 0,
      proteinPer100g: Number.isFinite(protein) ? protein : 0,
      fatPer100g: Number.isFinite(fat) ? fat : 0,
      carbPer100g: Number.isFinite(carb) ? carb : 0,
      sodiumMgPer100g: Number.isFinite(sodium) ? sodium : 0,
    };
  });
}

function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

function filterByCookingMethod(rows: FoodRow[], isWeekendFlag: boolean) {
  if (isWeekendFlag) {
    return rows.filter((row) => row.cookingMethods.trim().length > 0);
  }

  const allowKeywords = ["煮", "炒", "拌", "生食", "清炒"];
  return rows.filter((row) =>
    allowKeywords.some((kw) => row.cookingMethods.includes(kw)),
  );
}

function pickRandom<T>(list: T[]): T | null {
  if (list.length === 0) return null;
  const idx = Math.floor(Math.random() * list.length);
  return list[idx] ?? null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      kind,
      currentFoodId,
      category,
      mindColor,
    }: {
      kind: DishKind;
      currentFoodId: number;
      category: string;
      mindColor: string;
    } = body ?? {};

    if (
      (kind !== "staple" &&
        kind !== "protein" &&
        kind !== "veggie" &&
        kind !== "soup") ||
      typeof currentFoodId !== "number" ||
      !category ||
      !mindColor
    ) {
      return NextResponse.json(
        { error: "参数无效，无法替换食材。" },
        { status: 400 },
      );
    }

    const rows = readFoodData();
    if (rows.length === 0) {
      return NextResponse.json(
        { error: "食材数据库为空，无法替换食材。" },
        { status: 500 },
      );
    }

    const weekend = isWeekend(new Date());
    const filtered = filterByCookingMethod(rows, weekend);

    const sameCategorySameColor = filtered.filter(
      (row) =>
        row.category === category &&
        row.mindColor === mindColor &&
        row.id !== currentFoodId,
    );

    const candidates =
      sameCategorySameColor.length > 0
        ? sameCategorySameColor
        : filtered.filter(
            (row) =>
              row.category === category && row.id !== currentFoodId,
          );

    const food = pickRandom(candidates);
    if (!food) {
      return NextResponse.json(
        { error: "未找到可替换的食材。" },
        { status: 404 },
      );
    }

    const targetByKind: Record<DishKind, number> = {
      staple: 120,
      protein: 80,
      veggie: 150,
      soup: 100,
    };

    const targetEdibleWeight = targetByKind[kind];
    const ediblePortionPercent =
      food.ediblePortionPercent && food.ediblePortionPercent > 0
        ? food.ediblePortionPercent
        : 100;

    const purchaseWeight =
      targetEdibleWeight / (ediblePortionPercent / 100 || 1);

    const energyKcal =
      (food.energyPer100g * targetEdibleWeight) / 100;
    const sodiumMg =
      (food.sodiumMgPer100g * targetEdibleWeight) / 100;

    const dish: PlannedDish = {
      kind,
      food,
      targetEdibleWeight,
      purchaseWeight,
      energyKcal,
      sodiumMg,
    };

    return NextResponse.json({ dish });
  } catch (error) {
    return NextResponse.json(
      { error: "服务器内部错误，暂时无法替换食材。" },
      { status: 500 },
    );
  }
}

