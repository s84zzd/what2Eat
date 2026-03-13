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
  ediblePortionPercent: number; // 可食部分（百分比）
  energyPer100g: number; // 能量 (kcal/100g)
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

interface GenerateMenuResult {
  isWeekend: boolean;
  rules: {
    cookingMethodConstraint: string;
  };
  dishes: PlannedDish[];
  totalEnergyKcal: number;
  totalSodiumMg: number;
  sodiumBudgetMg: number;
  hasHighRiskFood: boolean;
  highRiskFoods: string[];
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
  const day = date.getDay(); // 0: Sun, 6: Sat
  return day === 0 || day === 6;
}

function filterByCookingMethod(rows: FoodRow[], isWeekendFlag: boolean) {
  if (isWeekendFlag) {
    // 双休日：允许长耗时烹饪方式，基本不限制，只要有烹饪方式描述即可
    return rows.filter((row) => row.cookingMethods.trim().length > 0);
  }

  // 工作日：仅保留烹饪方式包含 “煮、炒、拌、生食、清炒” 的食材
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

function planMenu(
  rows: FoodRow[],
  options?: {
    sodiumBudgetMg?: number;
  },
): GenerateMenuResult {
  const today = new Date();
  const weekend = isWeekend(today);

  const filtered = filterByCookingMethod(rows, weekend);

  const staples = filtered.filter((r) => r.category === "主食类");
  const proteins = filtered.filter((r) => r.category === "蛋白质类");
  const veggies = filtered.filter((r) => r.category === "蔬菜类");

  // 汤候选：优先从蔬菜类和蛋白质类中选择带“炖/煮/汤”字眼的
  const soupCandidates = filtered.filter((r) => {
    if (r.category === "主食类") return false;
    const text = `${r.cookingMethods}${r.reason}${r.coreReason}`;
    return text.includes("炖") || text.includes("汤") || text.includes("煮");
  });

  const staple = pickRandom(staples.length > 0 ? staples : filtered);
  const protein = pickRandom(proteins.length > 0 ? proteins : filtered);
  const veggie1 = pickRandom(veggies.length > 0 ? veggies : filtered);
  const veggie2 = pickRandom(
    veggies.filter((v) => v.name !== veggie1?.name) ?? veggies,
  ) ?? veggie1;
  const soup =
    pickRandom(
      soupCandidates.filter(
        (c) =>
          c.name !== staple?.name &&
          c.name !== protein?.name &&
          c.name !== veggie1?.name &&
          c.name !== veggie2?.name,
      ),
    ) ?? pickRandom(filtered);

  const rawDishes: { kind: DishKind; food: FoodRow | null }[] = [
    { kind: "staple", food: staple },
    { kind: "protein", food: protein },
    { kind: "veggie", food: veggie1 },
    { kind: "veggie", food: veggie2 },
    { kind: "soup", food: soup },
  ].filter((item) => item.food != null) as {
    kind: DishKind;
    food: FoodRow;
  }[];

  // 设定每道菜的目标食用量（克），再结合“可食部分”折算买菜重量
  // 这里给出合理默认为：主食 120g，可见蛋白 80g，蔬菜 150g/道，汤底食材 100g
  const targetByKind: Record<DishKind, number> = {
    staple: 120,
    protein: 80,
    veggie: 150,
    soup: 100,
  };

  const dishes: PlannedDish[] = rawDishes.map(({ kind, food }) => {
    const targetEdibleWeight = targetByKind[kind];

    const ediblePortionPercent =
      food.ediblePortionPercent && food.ediblePortionPercent > 0
        ? food.ediblePortionPercent
        : 100;

    // 买菜重量 = 目标食用量 / (可食部分 / 100)
    const purchaseWeight =
      targetEdibleWeight / (ediblePortionPercent / 100 || 1);

    const energyKcal =
      (food.energyPer100g * targetEdibleWeight) / 100;
    const sodiumMg =
      (food.sodiumMgPer100g * targetEdibleWeight) / 100;

    return {
      kind,
      food,
      targetEdibleWeight,
      purchaseWeight,
      energyKcal,
      sodiumMg,
    };
  });

  const totalEnergyKcal = dishes.reduce(
    (sum, d) => sum + d.energyKcal,
    0,
  );

  const totalSodiumMg = dishes.reduce(
    (sum, d) => sum + d.sodiumMg,
    0,
  );

  const highRiskFoods = Array.from(
    new Set(
      dishes
        .filter(
          (d) =>
            d.food.mindColor === "红" ||
            d.food.hypertensionFriendly === "不推荐",
        )
        .map((d) => d.food.name),
    ),
  );

  const sodiumBudgetMg = options?.sodiumBudgetMg ?? 2400; // 默认按 3 人家庭、每人 800 mg

  return {
    isWeekend: weekend,
    rules: {
      cookingMethodConstraint: weekend
        ? "双休日：允许炖、煎、蒸等长耗时烹饪方式"
        : "工作日：仅使用煮、炒、拌、生食等快手烹饪方式，目标出餐时间 < 30 分钟",
    },
    dishes,
    totalEnergyKcal,
    totalSodiumMg,
    sodiumBudgetMg,
    hasHighRiskFood: highRiskFoods.length > 0,
    highRiskFoods,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const sodiumBudgetMg =
      typeof body?.sodiumBudgetMg === "number"
        ? body.sodiumBudgetMg
        : undefined;

    const rows = readFoodData();
    if (rows.length === 0) {
      return NextResponse.json(
        { error: "食材数据库为空，无法生成配餐方案。" },
        { status: 500 },
      );
    }

    const result = planMenu(rows, { sodiumBudgetMg });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: "服务器内部错误，暂时无法生成配餐方案。" },
      { status: 500 },
    );
  }
}

