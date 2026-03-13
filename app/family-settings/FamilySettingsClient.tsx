"use client";

import React, { useState } from "react";

type Gender = "Male" | "Female";

interface MemberFormState {
  name: string;
  gender: Gender;
  age: string;
  heightCm: string;
}

interface FamilyMember extends MemberFormState {
  id: number;
  dinnerEnergyKcal?: number;
  idealWeightKg?: number;
  isExactMatch?: boolean;
  proteinTargetGrams?: number;
  sodiumUpperLimitMg?: number;
  loading?: boolean;
  error?: string;
}

export function FamilySettingsClient() {
  const [form, setForm] = useState<MemberFormState>({
    name: "",
    gender: "Male",
    age: "",
    heightCm: "",
  });

  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(
    null,
  );
  const [nextId, setNextId] = useState(1);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim()) return;
    if (!form.age || !form.heightCm) return;

    const age = Number(form.age);
    const heightCm = Number(form.heightCm);

    const newMember: FamilyMember = {
      ...form,
      age: String(age),
      heightCm: String(heightCm),
      id: nextId,
      loading: true,
    };

    setNextId((id) => id + 1);
    setMembers((prev) => [...prev, newMember]);
    setSelectedMemberId((prevSelected) =>
      prevSelected == null ? newMember.id : prevSelected,
    );

    try {
      const res = await fetch("/api/nutrition/dinner-budget", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          gender: form.gender,
          age,
          heightCm,
        }),
      });

      if (!res.ok) {
        throw new Error("无法计算晚餐能量预算");
      }

      const data = await res.json();

      setMembers((prev) =>
        prev.map((m) =>
          m.id === newMember.id
            ? {
                ...m,
                dinnerEnergyKcal: data.energyKcal,
                idealWeightKg: data.idealWeightKg,
                isExactMatch: data.isExactMatch,
                proteinTargetGrams: data.proteinTargetGrams,
                sodiumUpperLimitMg: data.sodiumUpperLimitMg,
                loading: false,
              }
            : m,
        ),
      );
    } catch (error) {
      setMembers((prev) =>
        prev.map((m) =>
          m.id === newMember.id
            ? {
                ...m,
                loading: false,
                error: "计算失败，请稍后重试",
              }
            : m,
        ),
      );
    }

    setForm((prev) => ({
      ...prev,
      name: "",
    }));
  };

  return (
    <div className="min-h-screen bg-amber-50 text-stone-800">
      <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold text-stone-900">
            家庭成员设置
          </h1>
          <p className="text-sm text-stone-600">
            添加家庭成员档案，实时查看每个人的晚餐目标热量，方便全家一起吃得刚刚好。
          </p>
        </header>

        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-orange-100">
          <h2 className="mb-3 text-sm font-medium text-stone-900">
            新增家庭成员
          </h2>
          <form className="space-y-3" onSubmit={handleSubmit}>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-stone-700">
                昵称
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="例如：爸爸、妈妈、悦悦"
                className="w-full rounded-xl border border-orange-100 bg-amber-50 px-3 py-2 text-sm outline-none ring-0 focus:border-orange-300 focus:bg-white focus:ring-2 focus:ring-orange-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-stone-700">
                  性别
                </label>
                <select
                  name="gender"
                  value={form.gender}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-orange-100 bg-amber-50 px-3 py-2 text-sm outline-none focus:border-orange-300 focus:bg-white focus:ring-2 focus:ring-orange-200"
                >
                  <option value="Male">男</option>
                  <option value="Female">女</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-stone-700">
                  年龄
                </label>
                <input
                  type="number"
                  name="age"
                  value={form.age}
                  onChange={handleChange}
                  placeholder="岁"
                  className="w-full rounded-xl border border-orange-100 bg-amber-50 px-3 py-2 text-sm outline-none focus:border-orange-300 focus:bg-white focus:ring-2 focus:ring-orange-200"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-stone-700">
                身高
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  name="heightCm"
                  value={form.heightCm}
                  onChange={handleChange}
                  placeholder="厘米"
                  className="w-full rounded-xl border border-orange-100 bg-amber-50 px-3 py-2 text-sm outline-none focus:border-orange-300 focus:bg-white focus:ring-2 focus:ring-orange-200"
                />
                <span className="text-xs text-stone-500">cm</span>
              </div>
            </div>

            <button
              type="submit"
              className="mt-1 w-full rounded-full bg-orange-500 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition active:scale-[0.99] active:bg-orange-600"
            >
              添加成员并计算晚餐热量
            </button>
          </form>
        </section>

        {members.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-medium text-stone-900">
              家庭晚餐热量一览
            </h2>
            <div className="flex flex-col gap-3">
              {members.map((member) => {
                const isSelected = selectedMemberId === member.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setSelectedMemberId(member.id)}
                    className={`flex items-center justify-between rounded-2xl px-4 py-3 text-left shadow-sm ring-1 transition ${
                      isSelected
                        ? "bg-orange-50 ring-orange-300"
                        : "bg-white ring-orange-100"
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-stone-900">
                          {member.name || "未命名"}
                        </span>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-900">
                          {member.gender === "Male" ? "男" : "女"} ·{" "}
                          {member.age}岁 · {member.heightCm}cm
                        </span>
                      </div>

                      {member.loading && (
                        <p className="text-xs text-stone-500">
                          正在计算晚餐目标热量…
                        </p>
                      )}

                      {!member.loading && member.error && (
                        <p className="text-xs text-red-500">
                          {member.error}
                        </p>
                      )}

                      {!member.loading &&
                        member.dinnerEnergyKcal != null &&
                        !member.error && (
                          <p className="text-xs text-stone-600">
                            晚餐目标约{" "}
                            <span className="text-sm font-semibold text-orange-600">
                              {Math.round(member.dinnerEnergyKcal)} kcal
                            </span>
                            {member.idealWeightKg && (
                              <span className="ml-1 text-[11px] text-stone-500">
                                （基于理想体重约{" "}
                                {member.idealWeightKg.toFixed(1)} kg
                                {member.isExactMatch
                                  ? "，精确匹配"
                                  : "，近似匹配"}
                                ）
                              </span>
                            )}
                          </p>
                        )}
                    </div>

                    <div className="flex items-center">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isSelected ? "bg-orange-500" : "bg-stone-300"
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {members.length > 0 && selectedMemberId != null && (
          <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-orange-100">
            {(() => {
              const member = members.find(
                (m) => m.id === selectedMemberId,
              );
              if (!member) return null;

              const energy = member.dinnerEnergyKcal ?? 0;
              const protein = member.proteinTargetGrams ?? 0;
              const sodium = member.sodiumUpperLimitMg ?? 800;

              const maxEnergy = 900;
              const maxProtein = 50;
              const maxSodium = 1000;

              const energyPercent = Math.min(
                100,
                Math.round((energy / maxEnergy) * 100),
              );
              const proteinPercent = Math.min(
                100,
                Math.round((protein / maxProtein) * 100),
              );
              const sodiumPercent = Math.min(
                100,
                Math.round((sodium / maxSodium) * 100),
              );

              return (
                <>
                  <h2 className="text-sm font-medium text-stone-900">
                    营养看板 · {member.name || "未命名"}
                  </h2>
                  <p className="text-xs text-stone-500">
                    基于中国营养推荐标准，为这一顿晚餐估算能量预算、蛋白质目标和钠摄入上限，帮助你更科学地配餐。
                  </p>

                  <div className="mt-2 space-y-3">
                    <div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-medium text-stone-800">
                          晚餐总能量预算
                        </span>
                        <span className="text-xs text-stone-600">
                          约{" "}
                          <span className="font-semibold text-orange-600">
                            {Math.round(energy)} kcal
                          </span>
                        </span>
                      </div>
                      <div className="mt-1 h-2 w-full rounded-full bg-amber-100">
                        <div
                          className="h-2 rounded-full bg-orange-500"
                          style={{ width: `${energyPercent}%` }}
                        />
                      </div>
                      <p className="mt-0.5 text-[11px] text-stone-500">
                        参考区间基于理想体重推算，约相当于当日总能量的 35%。
                      </p>
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-medium text-stone-800">
                          蛋白质目标
                        </span>
                        <span className="text-xs text-stone-600">
                          约{" "}
                          <span className="font-semibold text-orange-600">
                            {Math.round(protein)} g
                          </span>
                        </span>
                      </div>
                      <div className="mt-1 h-2 w-full rounded-full bg-amber-100">
                        <div
                          className="h-2 rounded-full bg-emerald-500"
                          style={{ width: `${proteinPercent}%` }}
                        />
                      </div>
                      <p className="mt-0.5 text-[11px] text-stone-500">
                        以本顿能量的 10–15% 来自优质蛋白为目标，有助于维持肌肉与饱腹感。
                      </p>
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-medium text-stone-800">
                          钠摄入上限
                        </span>
                        <span className="text-xs text-stone-600">
                          不超过{" "}
                          <span className="font-semibold text-orange-600">
                            {Math.round(sodium)} mg
                          </span>
                        </span>
                      </div>
                      <div className="mt-1 h-2 w-full rounded-full bg-amber-100">
                        <div
                          className="h-2 rounded-full bg-sky-500"
                          style={{ width: `${sodiumPercent}%` }}
                        />
                      </div>
                      <p className="mt-0.5 text-[11px] text-stone-500">
                        以 800 mg 作为单餐钠上限，更适合“三高”及需要控盐的家庭。
                      </p>
                    </div>
                  </div>
                </>
              );
            })()}
          </section>
        )}
      </div>
    </div>
  );
}

