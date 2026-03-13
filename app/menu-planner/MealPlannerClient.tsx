"use client";

import React, { useState } from "react";

type DishKind = "staple" | "protein" | "veggie" | "soup";

interface PlannedDish {
  kind: DishKind;
  food: {
    id: number;
    category: string;
    subcategory: string;
    name: string;
    mindColor: string;
    rainbowColor: string;
    cookingMethods: string;
  };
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

const kindLabelMap: Record<DishKind, string> = {
  staple: "主食",
  protein: "主菜（蛋白质）",
  veggie: "蔬菜",
  soup: "汤",
};

export function MealPlannerClient() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GenerateMenuResult | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState<string | null>(
    null,
  );

  const recalcTotals = (dishes: PlannedDish[]) => {
    const totalEnergyKcal = dishes.reduce(
      (sum, d) => sum + d.energyKcal,
      0,
    );
    const totalSodiumMg = dishes.reduce(
      (sum, d) => sum + d.sodiumMg,
      0,
    );
    return { totalEnergyKcal, totalSodiumMg };
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/menu/generate", {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "生成失败");
      }

      const data = (await res.json()) as GenerateMenuResult;
      const totals = recalcTotals(data.dishes as PlannedDish[]);
      setResult({
        ...data,
        totalEnergyKcal: totals.totalEnergyKcal,
        totalSodiumMg: totals.totalSodiumMg,
      });
    } catch (e: any) {
      setError(e.message || "生成失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  const shoppingItems =
    result?.dishes.reduce<
      {
        name: string;
        kind: DishKind;
        purchaseWeight: number;
        targetEdibleWeight: number;
      }[]
    >((acc, dish) => {
      const existing = acc.find((item) => item.name === dish.food.name);
      if (existing) {
        existing.purchaseWeight += dish.purchaseWeight;
        existing.targetEdibleWeight += dish.targetEdibleWeight;
      } else {
        acc.push({
          name: dish.food.name,
          kind: dish.kind,
          purchaseWeight: dish.purchaseWeight,
          targetEdibleWeight: dish.targetEdibleWeight,
        });
      }
      return acc;
    }, []) ?? [];

  const handleCopy = async () => {
    if (!shoppingItems.length) return;

    const lines = shoppingItems.map((item) => {
      const purchase = Math.round(item.purchaseWeight);
      const edible = Math.round(item.targetEdibleWeight);
      return `${item.name}：建议购买 ${purchase}g（实际摄入约 ${edible}g）`;
    });

    const text = ["今晚买菜清单：", ...lines].join("\n");

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopySuccess("清单已复制，可直接粘贴到微信。");
      setTimeout(() => setCopySuccess(null), 2000);
    } catch {
      setCopySuccess("复制失败，请手动选择文本复制。");
      setTimeout(() => setCopySuccess(null), 2000);
    }
  };

  const handleSwap = async (index: number, dish: PlannedDish) => {
    try {
      const res = await fetch("/api/menu/swap", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          kind: dish.kind,
          currentFoodId: dish.food.id,
          category: dish.food.category,
          mindColor: dish.food.mindColor,
        }),
      });

      if (!res.ok) {
        return;
      }

      const data = await res.json();
      const newDish = data.dish as PlannedDish;

      setResult((prev) => {
        if (!prev) return prev;
        const dishes = prev.dishes.slice() as PlannedDish[];
        dishes[index] = newDish;
        const totals = recalcTotals(dishes);
        return {
          ...prev,
          dishes,
          totalEnergyKcal: totals.totalEnergyKcal,
          totalSodiumMg: totals.totalSodiumMg,
        };
      });
    } catch {
      // 静默失败，用户仍可再次点击
    }
  };

  return (
    <div className="min-h-screen bg-amber-50 text-stone-800">
      <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold text-stone-900">
            晚餐配餐助手
          </h1>
          <p className="text-sm text-stone-600">
            一键生成 3 菜 1 汤组合，并自动折算买菜清单，让下班后配菜更轻松。
          </p>
        </header>

        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-orange-100">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-stone-900">
                今天吃点什么？
              </p>
              <p className="text-xs text-stone-500">
                根据今天是工作日还是双休日，自动筛选合适烹饪方式的食材。
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="rounded-full bg-orange-500 px-4 py-2 text-sm font-medium text-white shadow-sm transition active:scale-[0.98] active:bg-orange-600 disabled:opacity-60"
            >
              {loading ? "生成中…" : "生成 3 菜 1 汤"}
            </button>
          </div>

          {result && (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
              {result.isWeekend ? "双休日模式：" : "工作日模式："}
              {result.rules.cookingMethodConstraint}
            </p>
          )}

          {error && (
            <p className="mt-3 text-xs text-red-500">{error}</p>
          )}
        </section>

        {result && (
          <section className="space-y-3">
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-orange-100">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-stone-900">
                  今晚的 3 菜 1 汤
                </h2>
                <span className="text-xs text-stone-500">
                  约{" "}
                  <span className="font-semibold text-orange-600">
                    {Math.round(result.totalEnergyKcal)} kcal
                  </span>
                </span>
              </div>

              <p className="mt-1 text-[11px] text-stone-500">
                预计整顿菜品总钠约{" "}
                <span className="font-semibold text-orange-600">
                  {Math.round(result.totalSodiumMg)} mg
                </span>
                ，家庭预算约{" "}
                <span className="font-semibold">
                  {Math.round(result.sodiumBudgetMg)} mg
                </span>
                。
              </p>

              <div className="mt-3 flex flex-col gap-2">
                {result.dishes.map((dish, idx) => (
                  <article
                    key={`${dish.food.id}-${dish.kind}-${idx}`}
                    className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-medium text-orange-900">
                          {kindLabelMap[dish.kind]}
                        </span>
                        <span className="text-sm font-medium text-stone-900">
                          {dish.food.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500">
                        {dish.food.category} · {dish.food.subcategory} ·{" "}
                        {dish.food.cookingMethods || "烹饪方式灵活"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-right text-xs text-stone-600">
                      <div>
                        <p>
                          约{" "}
                          <span className="font-semibold text-orange-600">
                            {Math.round(dish.energyKcal)} kcal
                          </span>
                        </p>
                        <p className="text-[11px]">
                          食用量 {Math.round(dish.targetEdibleWeight)} g
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSwap(idx, dish as PlannedDish)}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[11px] font-medium text-orange-600 shadow-sm ring-1 ring-orange-200 active:scale-[0.96]"
                        aria-label="换一个同类食材"
                      >
                        换
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            {(result.hasHighRiskFood ||
              result.totalSodiumMg > result.sodiumBudgetMg) && (
              <div className="rounded-2xl bg-amber-50 p-3 text-[11px] text-amber-900 ring-1 ring-amber-200">
                <p className="mb-1 font-medium">温馨提示（心血管友好）</p>
                {result.hasHighRiskFood && result.highRiskFoods.length > 0 && (
                  <p className="mb-1">
                    本次菜单中包含对“三高”人群{" "}
                    <span className="font-semibold">不推荐</span> 的食材：
                    <span className="font-semibold">
                      {result.highRiskFoods.join("、")}
                    </span>
                    ，建议适量减少用量，或更换为绿码/黄码替代品。
                  </p>
                )}
                {result.totalSodiumMg > result.sodiumBudgetMg && (
                  <p>
                    预计本顿总钠{" "}
                    <span className="font-semibold">
                      {Math.round(result.totalSodiumMg)} mg
                    </span>
                    ，已超过当前家庭预算{" "}
                    <span className="font-semibold">
                      {Math.round(result.sodiumBudgetMg)} mg
                    </span>
                    ，可考虑：少放盐/酱油，优先选择“低钠”调味品，或调整部分高钠食材。
                  </p>
                )}
              </div>
            )}

            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-orange-100">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-medium text-stone-900">
                    买菜清单（含损耗）
                  </h2>
                  <p className="mt-1 text-[11px] text-stone-500">
                    已根据食材在数据库中的“可食部分”自动放大，保障餐桌实际食用量。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-medium text-amber-900 shadow-sm active:scale-[0.97]"
                >
                  一键复制清单
                </button>
              </div>

              <ul className="mt-3 space-y-1.5 text-xs">
                {shoppingItems.map((item, idx) => (
                  <li
                    key={`${item.name}-${item.kind}-${idx}`}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-900">
                        {kindLabelMap[item.kind]}
                      </span>
                      <span className="text-stone-800">
                        {item.name}
                      </span>
                    </div>
                    <div className="text-right text-stone-600">
                      <p>
                        建议购买{" "}
                        <span className="font-semibold text-stone-900">
                          {Math.round(item.purchaseWeight)} g
                        </span>
                      </p>
                      <p className="text-[11px]">
                        实际摄入约{" "}
                        <span className="font-semibold">
                          {Math.round(item.targetEdibleWeight)} g
                        </span>
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              {copySuccess && (
                <p className="mt-2 text-[11px] text-emerald-600">
                  {copySuccess}
                </p>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

