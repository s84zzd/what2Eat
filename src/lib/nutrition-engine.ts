import fs from "fs";
import path from "path";

const PROJECT_ROOT = process.cwd();
const WEIGHT_DATA_PATH = path.join(
  PROJECT_ROOT,
  "data",
  "App_Master_Weight_Data.csv",
);

export type Gender = "Male" | "Female";

export interface IdealWeightQuery {
  gender: Gender;
  age: number;
  heightCm: number;
}

export interface IdealWeightResult {
  gender: Gender;
  age: number;
  heightCm: number;
  standardWeightKg: number;
  /**
   * 是否为 CSV 中的精确匹配行
   */
  isExactMatch: boolean;
}

interface WeightRow {
  gender: Gender;
  age: number;
  height_cm: number;
  standard_weight_kg: number;
}

export interface DinnerEnergyBudget {
  /**
   * 晚餐能量预算 (kcal)
   *
   * 计算公式:
   * 晚餐能量 = 理想体重(kg) * 30 * 0.35
   */
  energyKcal: number;
  /**
   * 宏量营养素推荐能量占比区间 (百分比)
   */
  macroRatioRange: {
    carbPercentMin: number;
    carbPercentMax: number;
    proteinPercentMin: number;
    proteinPercentMax: number;
    fatPercentMin: number;
    fatPercentMax: number;
  };
  /**
   * 晚餐蛋白质目标（克）
   *
   * 计算思路：
   * - 取蛋白质能量占比区间中值 12.5% 作为目标
   * - 蛋白质每克 4 kcal
   * - 蛋白质目标克数 = 晚餐能量 * 12.5% / 4
   */
  proteinTargetGrams: number;
  /**
   * 晚餐钠摄入上限（毫克）
   *
   * 规则建议：
   * - 若用户有“三高”标签，每顿钠 < 800 mg
   * - 为安全起见，这里统一按 800 mg 作为单餐上限
   */
  sodiumUpperLimitMg: number;
}

function readWeightData(): WeightRow[] {
  const raw = fs.readFileSync(WEIGHT_DATA_PATH, "utf8");
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  // 头一行是表头：gender,age,height_cm,standard_weight_kg
  const [, ...dataLines] = lines;

  return dataLines.map((line) => {
    const [gender, age, heightCm, standardWeightKg] = line.split(",");
    return {
      gender: gender as Gender,
      age: Number(age),
      height_cm: Number(heightCm),
      standard_weight_kg: Number(standardWeightKg),
    };
  });
}

/**
 * 在体重参考表中获取理想体重。
 *
 * 优先使用 (gender, age, height_cm) 精确匹配；
 * 若无精确匹配，则在同一 gender 内选择高度最接近、若高度相同则年龄最接近的记录。
 */
export function getIdealWeight(
  query: IdealWeightQuery,
): IdealWeightResult | null {
  const rows = readWeightData();

  if (rows.length === 0) {
    return null;
  }

  const { gender, age, heightCm } = query;

  // 1. 精确匹配
  const exact = rows.find(
    (row) =>
      row.gender === gender &&
      row.age === age &&
      row.height_cm === heightCm,
  );

  if (exact) {
    return {
      gender: exact.gender,
      age: exact.age,
      heightCm: exact.height_cm,
      standardWeightKg: exact.standard_weight_kg,
      isExactMatch: true,
    };
  }

  // 2. 近似匹配：同一 gender 内，先比较身高差，再比较年龄差
  const sameGenderRows = rows.filter((row) => row.gender === gender);
  const candidateRows = sameGenderRows.length > 0 ? sameGenderRows : rows;

  let best: WeightRow | null = null;
  let bestHeightDiff = Number.POSITIVE_INFINITY;
  let bestAgeDiff = Number.POSITIVE_INFINITY;

  for (const row of candidateRows) {
    const heightDiff = Math.abs(row.height_cm - heightCm);
    const ageDiff = Math.abs(row.age - age);

    if (
      heightDiff < bestHeightDiff ||
      (heightDiff === bestHeightDiff && ageDiff < bestAgeDiff)
    ) {
      best = row;
      bestHeightDiff = heightDiff;
      bestAgeDiff = ageDiff;
    }
  }

  if (!best) {
    return null;
  }

  return {
    gender: best.gender,
    age: best.age,
    heightCm: best.height_cm,
    standardWeightKg: best.standard_weight_kg,
    isExactMatch: false,
  };
}

/**
 * 根据理想体重计算晚餐能量预算。
 *
 * 晚餐能量 (kcal) = 理想体重(kg) * 30 * 0.35
 * 宏量营养素推荐能量占比：
 * - 碳水化合物：50% - 65%
 * - 蛋白质：10% - 15%
 * - 脂肪：20% - 30%
 */
export function calculateDinnerEnergyBudget(
  idealWeightKg: number,
): DinnerEnergyBudget {
  const energyKcal = idealWeightKg * 30 * 0.35;

  // 取推荐区间中值作为蛋白质目标
  const proteinEnergyPercent = (10 + 15) / 2 / 100; // 12.5%
  const proteinKcalTarget = energyKcal * proteinEnergyPercent;
  const proteinTargetGrams = proteinKcalTarget / 4;

  const sodiumUpperLimitMg = 800;

  return {
    energyKcal,
    macroRatioRange: {
      carbPercentMin: 50,
      carbPercentMax: 65,
      proteinPercentMin: 10,
      proteinPercentMax: 15,
      fatPercentMin: 20,
      fatPercentMax: 30,
    },
    proteinTargetGrams,
    sodiumUpperLimitMg,
  };
}

