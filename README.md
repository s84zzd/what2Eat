## 今天吃什么 (What to Eat Today)

一个面向中国城市家庭的晚餐决策助手，结合中国营养学会推荐与自定义食材数据库，帮助你在**30 分钟内搞定健康、可执行的晚餐方案**。

当前实现基于 Next.js App Router，重点完成了：

- **家庭成员画像与营养看板**
- **晚餐能量预算引擎**
- **3 菜 1 汤自动配餐**
- **按可食部分折算的买菜清单**
- **对“三高”人群友好的风险提示**

---

## 技术栈与运行方式

- **框架**: Next.js (App Router)
- **样式**: Tailwind CSS（暖色系，移动端优先）
- **语言**: TypeScript / React
- **数据源**: CSV 文件（无需数据库）

本仓库暂未包含完整的 Next.js 配置文件，建议以此目录为基础，将 `app/` 与 `src/` 复制到已有的 Next.js 项目中使用。

---

## 目录结构

- `data/`
  - `App_Master_Food_Data.csv`：食物主表（食材分类、MIND 颜色、烹饪方式、可食部分、能量/三大营养素/钠等）。
  - `App_Master_Weight_Data.csv`：体重参考表（通过 `gender + age + height_cm` 映射到 `standard_weight_kg`）。
- `src/lib/`
  - `nutrition-engine.ts`：营养计算核心引擎：
    - 理想体重查询 `getIdealWeight`
    - 晚餐能量预算 `calculateDinnerEnergyBudget`
- `app/family-settings/`
  - `page.tsx`：家庭成员设置页面入口。
  - `FamilySettingsClient.tsx`：
    - 添加家庭成员（昵称、性别、年龄、身高）。
    - 调用 `POST /api/nutrition/dinner-budget` 计算理想体重与晚餐能量。
    - 展示“营养看板”（本顿总能量、蛋白质目标、钠摄入上限，进度条展示）。
- `app/menu-planner/`
  - `page.tsx`：晚餐配餐助手入口。
  - `MealPlannerClient.tsx`：
    - 一键生成“3 菜 1 汤”组合。
    - 展示每道菜的大致能量与食用量。
    - 生成按“可食部分”折算后的买菜清单。
    - 支持“一键复制清单”（文本直接粘贴微信）。
    - 支持对单道菜“换一个”同类同颜色食材，并实时更新总营养数据。
- `app/api/`
  - `nutrition/dinner-budget/route.ts`：
    - 请求体：`{ gender: "Male" | "Female", age: number, heightCm: number }`
    - 行为：从 `App_Master_Weight_Data.csv` 查询/近似匹配理想体重，并通过 `nutrition-engine` 计算：
      - 单人本顿晚餐能量预算（kcal）
      - 蛋白质目标（g）
      - 钠摄入上限（mg）
  - `menu/generate/route.ts`：
    - 从 `App_Master_Food_Data.csv` 生成 3 菜 1 汤：
      - 工作日：仅使用“煮 / 炒 / 拌 / 生食”等快手烹饪方式。
      - 双休日：允许“炖 / 煎 / 蒸”等长耗时烹饪方式。
    - 对每道菜：
      - 设定默认食用量（主食/蛋白/蔬菜/汤）。
      - 按 `可食部分` 计算**建议购买量**（买菜重量）。
      - 根据 100g 营养数据计算能量与钠。
    - 汇总并返回：
      - 总能量 `totalEnergyKcal`
      - 总钠 `totalSodiumMg`
      - 家庭钠预算 `sodiumBudgetMg`（默认按 3 人 × 800 mg）
      - 是否包含红码/三高不推荐食材 `hasHighRiskFood` 与列表 `highRiskFoods`
  - `menu/swap/route.ts`：
    - 用于前端“换一个”操作。
    - 在同 `Category`、同 `Color (MIND)` 下（优先）随机选择新食材，并重新计算该道菜的能量、钠、建议购买量。

---

## 核心业务逻辑（与 .cursorrules 对齐）

### 1. 理想体重与晚餐能量预算

- 数据源：`App_Master_Weight_Data.csv`
- 逻辑：
  - 精确匹配 `(gender, age, height_cm)`，若无则在同 gender 内按**身高差 + 年龄差**寻找最近记录。
  - 晚餐能量预算：
    - 公式：`晚餐能量 = 理想体重(kg) * 30 * 0.35`（kcal）
  - 蛋白质目标：
    - 假设本顿 10–15% 能量来自蛋白质，取中值 12.5%，按 `4 kcal/g` 换算。
  - 钠摄入上限：
    - 按规则固定为 **800 mg/顿**，更适合“三高”及控盐人群。

### 2. 配餐与买菜清单

- 数据源：`App_Master_Food_Data.csv`
- 工作日 vs 双休日：
  - 工作日：只使用“煮、炒、拌、生食、清炒”等快手方式，目标出餐 < 30 分钟。
  - 双休日：允许炖、煎、蒸等长耗时方式，强调食材多样性。
- 3 菜 1 汤组合：
  - 1 份主食（`Category = 主食类`）
  - 1 份优质蛋白（`Category = 蛋白质类`）
  - 至少 2 份蔬菜（`Category = 蔬菜类`）
  - 1 道汤（优先从可炖/煮的蔬菜或蛋白质中选）
- 可食部分与买菜量：
  - **公式**：`购买重量 = 目标食用量 / (可食部分 / 100)`  
  - 若 `可食部分` 为空或 0，按 100% 处理，避免除零。
- 三高友好提示：
  - 若组合中包含 `Color (MIND) = 红` 或 `三高优选 = 不推荐` 的食材，前端弹出温馨提示。
  - 若 `totalSodiumMg > sodiumBudgetMg`，提示“总钠超出家庭预算”，并给出减盐建议。

### 3. 食材替换（“换一个”）

- 保证“同类替换”与“同颜色标签替换”：
  - 优先：同 `Category` + 同 `Color (MIND)`
  - 退而求其次：同 `Category`
- 始终重新计算：
  - 本菜能量与钠
  - 全局 `totalEnergyKcal` 与 `totalSodiumMg`

---

## 使用说明（开发者视角）

1. 将此目录合并到你的 Next.js 项目中，确保：
   - `data/` 目录与 CSV 文件路径保持不变。
   - Tailwind 已在项目中启用。
2. 在浏览器访问：
   - `/family-settings`：维护家庭成员，查看营养看板。
   - `/menu-planner`：一键生成 3 菜 1 汤，导出买菜清单。
3. 若需要自定义家庭钠预算，可在调用 `POST /api/menu/generate` 时传入：

```ts
fetch("/api/menu/generate", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ sodiumBudgetMg: 2000 }), // 自定义家庭总钠预算
});
```

---

## 后续可扩展方向

- 接入 Supabase，将家庭成员与历史菜单持久化存储。
- 在配餐时直接对接 `nutrition-engine` 的能量预算，为不同家庭成员分别拆分“份额”。
- 增加“长者优先友好度”过滤开关，自动优先软烂、易咀嚼的食材。
- 引入多语言与暗色模式，适配更多使用场景。

