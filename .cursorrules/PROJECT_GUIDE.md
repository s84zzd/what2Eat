1. 项目概况 (Overview)

名称： 今天吃什么 (What to Eat Today)
目标： 解决中国工作家庭晚餐配餐难题。
核心逻辑：
工作日： 烹饪耗时 < 30min，强调效率与基本平衡。
双休日： 允许复杂烹饪，强调食材多样性。

2. 技术栈 (Tech Stack)

Frontend: Next.js (App Router), Tailwind CSS.
Database: Supabase (PostgreSQL).
Nutrition Engine: 自定义逻辑，基于中国营养学会 2022 准则。

3. 数据资产 (Data Assets)

App_Master_Food_Data.csv: 核心食材库。包含 MIND 颜色标签、烹饪方式、每 100g 营养成分及可食部分。
App_Master_Weight_Data.csv: 成员预算参考表。用于将身高/年龄映射为标准体重。

4. 关键业务算法 (Core Business Logic)

能量预算算法： $EER_{晚餐} = (理想体重 \times 活动系数 \times 30) \times 35\%$。
食材换算公式： $采购重量 = 目标摄入量 \div 可食部分系数$。
推荐权重： 绿码食材优先级 10，黄码 5，红码 2。

5. UI/UX 规范风格：

 温馨、中式居家感、大字体（适老化）。

核心交互： 家庭成员选择 -> 随机/智能生成方案 -> 生成采购清单。