# 高中生个人成绩报告工具 — 设计文档

> 单机本地运行 · 零外部依赖 · 双击 HTML 即可使用
>
> 文档体系：[STATUS.md](STATUS.md)（项目状态）· [DESIGN-LANGUAGE.md](DESIGN-LANGUAGE.md)（设计语言与理念）· [REDESIGN.md](REDESIGN.md)（重设计实施记录）

**术语说明**：标题里的"3+2+1"按需求正文描述实现，即 **3+1+2**：语文、数学、外语必考；物理/历史二选一（首选）；化学/生物/政治/地理四选二（再选）。合计六科，满分 150×3 + 100×3 = **750**。

---

## 0. 先确认的边界约定（实现契约）

| 编号 | 问题 | 结论 | 实现位置 |
|---|---|---|---|
| ① | 不完整考试中已录入的单科成绩是否参与该科平均分？ | **是**。单科平均遍历全部考试，逐科取有效分数累加，与考试是否完整无关。 | `stats.subjectStats()` |
| ② | 不完整考试是否参与总分平均？ | **否**。只有六科齐全的考试才累加出总分，才进入总分平均样本。 | `stats.isComplete()` / `stats.totalStats()` |
| ③ | 雷达图默认展示什么？ | 默认 **最近一次完整考试**，可切换为「指定某次考试」或「六科平均分」；可叠加平均值作对照。 | 图表视图 · 雷达卡片 |
| ④ | 折线图中某次考试缺某科时如何处理？ | **断线**，不用 0 填充。缺考点的相邻两点不连线，孤立点画成空心标记。 | `charts.buildSegments()` |
| ⑤ | 院校层次参考基于哪个分数？ | 默认 **总分平均值**，可切换为 **最近一次完整考试总分**。 | `tiers.matchTier()` |

**"完整考试"的定义**：以**当前选科组合的六科**为准，六科全部有合法分数。切换选科后，完整性判定会随之重算（这是符合预期的——原来的完整考试在新组合下可能变成缺科）。

---

## 1. 数据结构

### 1.1 整体状态对象

持久化到 `localStorage['hs-grade-report-v1']`，导出/导入使用同一份结构。

```jsonc
{
  "version": 1,
  "config": {
    "primary": "physics",                      // 首选科目："physics" | "history"
    "secondary": ["chemistry", "biology"],     // 再选 2 科（无序，渲染时按固定顺序排列）
    "fullMarks": {},                           // 可选覆盖：{ "math": 150 } 不填则用默认满分
    "tiers": [ /* 见 1.4 院校层次区间 */ ],
    "theme": "auto"                            // "auto" | "light" | "dark"
  },
  "exams": [ /* 见 1.2 考试记录 */ ]
}
```

### 1.2 考试记录 Exam

```jsonc
{
  "id": "e1x2y3z4",          // 本地生成，用于编辑/删除定位
  "name": "高二上期中考试",   // 必填
  "date": "2025-04-25",      // 必填，YYYY-MM-DD，用于时间排序
  "feeling": "数学发挥失常",  // 选填，文字备注
  "classRank": 12,           // 选填，正整数
  "gradeRank": 86,           // 选填，正整数
  "scores": {                // 仅存"已录入"的科目；未录科目**不写 key**（不是 0）
    "chinese": 118,
    "math": 138,
    "foreign": 124,
    "physics": 90,
    "chemistry": 88,
    "biology": 92
  },
  "createdAt": 1714521600000
}
```

> **关键设计**：缺考用「key 不存在」表达，而不是 `0` 或 `null`。
> 这样 `0` 分（真实考了但得 0 分）与「没录入」在语义上完全区分，平均分、折线断点、完整性判定都不会被污染。

### 1.3 科目字典（静态常量）

| key | 名称 | 简称 | 默认满分 | 分组 |
|---|---|---|---|---|
| `chinese` | 语文 | 语 | 150 | required（必考） |
| `math` | 数学 | 数 | 150 | required |
| `foreign` | 外语 | 外 | 150 | required |
| `physics` | 物理 | 物 | 100 | primary（二选一） |
| `history` | 历史 | 史 | 100 | primary |
| `chemistry` | 化学 | 化 | 100 | secondary（四选二） |
| `biology` | 生物 | 生 | 100 | secondary |
| `politics` | 政治 | 政 | 100 | secondary |
| `geography` | 地理 | 地 | 100 | secondary |

**六科顺序（固定）**：语文 → 数学 → 外语 → 首选 → 再选（按 化/生/政/地 顺序）。
**满分合计**：150×3 + 100 + 100×2 = **750**。

### 1.4 院校层次区间 Tier

```jsonc
{
  "id": "t1",
  "name": "顶尖 985",
  "min": 660,                       // 含
  "max": 750,                       // 不含（最高一层取到上限本身）
  "color": "#FF375F",
  "note": "清华 675 / 北大 663 / 上交 660-"   // 参考锚点，仅作说明文字
}
```

默认区间（总分 **750** 制，参照江苏物理/历史类近年投档位次的**粗略**刻度，可完全自定义）：

| 层次 | 区间（含下界） | 参考锚点 |
|---|---|---|
| 顶尖 985 | 660 – 750 | 清华 675、北大 663、上交 660- |
| 中上 985 | 630 – 660 | 复旦 655、南大 640、浙大 639、东南 634- |
| 中游 985 / 顶尖 211 | 610 – 630 | 南航 614、苏大部分专业组 621–624- |
| 中上 211 / 强一本 | 580 – 610 | 江南大学 603、南邮 585、南师大热门组 602- |
| 普通一本 | 532 – 580 | 超过特殊类型招生控制线，涵盖省属重点及普通一本 |
| 二本 / 普通本科 | 484 – 532 | 达到本科线附近 |
| 本科线以下 | 0 – 484 | 尚未达到本科线，优先补弱科 |

匹配算法：把区间按 `min` **降序**排序，取**第一个** `score >= min` 的区间。该写法对区间之间存在缝隙或相互重叠都是健壮的（重叠时自动取更高的一档）。

> **改区间的位置**：应用内「设置 → 院校层次参考区间」，可增删改每一档的名称与上下界；改完立即重算，无需改代码。
> 各省批次线差异极大（同样的总分在不同省份可能差出两个层次），因此默认值只当作"标尺示例"，请按本省实际投档情况自行校准。

> **声明（界面内也会常驻显示）**：层次参考只由"总分落在哪个区间"机械映射得出，**不考虑**省份、年份、选科组合、专业热度、招生计划增减、投档规则、单科成绩要求、体检与政审等大量决定性因素，仅用于给自己一个粗略的定位感，不能作为志愿填报依据。

### 1.5 无需持久化的派生数据

全部由纯函数从 `config + exams` 实时算出，不落盘，避免数据不一致：

- `subjectKeys`（当前六科 key 数组）
- `subjectStats`（每科：平均/最高/最低/次数/明细）
- `totalStats`（完整考试的总分序列、平均、最高、最低、最近一次）
- `tierResult`（层次匹配结果 + 距下一层次差多少分）

---

## 2. 功能模块划分

```
┌─────────────────────────────────────────────────────┐
│  UI 层  (views.js 内联于 HTML)                       │
│  概览 / 录入 / 成绩 / 图表 / 统计 / 立体 / 设置       │
└───────────────┬─────────────────────────────────────┘
                │ 只读派生数据 + 派发 action
┌───────────────▼─────────────────────────────────────┐
│  store   状态与持久化                                │
│  · normalizeState() 载入时校验修复                   │
│  · save() 防抖写 localStorage + 失败降级提示          │
│  · exportJSON() / importJSON() / reset()             │
└───────────────┬─────────────────────────────────────┘
                │
┌───────────────▼─────────────────────────────────────┐
│  stats   统计内核（纯函数，可单测）                   │
│  · fullMarkOf / isScoreValid / getScore              │
│  · isComplete / examTotal                            │
│  · subjectStats / totalStats                         │
└───────────────┬─────────────────────────────────────┘
                │
┌───────────────▼─────────────────────────────────────┐
│  tiers   院校层次映射                                │
│  · matchTier / nextTier / tierProgress               │
└───────────────┬─────────────────────────────────────┘
                │
┌───────────────▼─────────────────────────────────────┐
│  charts  自研 Canvas 图表引擎                        │
│  · drawRadar  六轴雷达图（得分率归一）               │
│  · drawLines  多科目趋势折线（断点 + 悬停）          │
│  · drawSolid  立体数据沙盘（3D 投影柱阵/塔阵/阶梯）  │
│  · animate()  requestAnimationFrame 缓动驱动         │
└─────────────────────────────────────────────────────┘
```

### 2.1 七个视图职责

| 视图 | 内容 |
|---|---|
| **概览** | 院校层次参考大卡（含区间色带 + 分位标记）、四张指标卡（总分平均 / 最近完整总分 / 考试次数 / 完整考试数）、六科平均横向条形；右上角提供「导出报告图片」入口（§3.5） |
| **录入** | 考试信息表单（名称/日期/感觉/班排/年排）+ 六科分数输入，实时显示"已录 N/6 科"与总分（未满六科明确提示"本次不计入总分统计"）；支持编辑与删除 |
| **成绩** | 双 Tab：**按考试**（卡片列出每次考试六科明细、总分或"未录满"标记）／**按科目**（选一科，列出历次成绩、得分率、与平均差） |
| **图表** | 雷达图卡（数据源可切换 + 平均值对照开关 + 六科图例）／折线趋势卡（科目 chip 筛选 + 纵轴原始分/得分率切换 + 悬停查看当次全部科目） |
| **统计** | 单科平均表（含样本数，标注"含不完整考试的已录科目"）、总分平均表（仅完整考试）、院校层次参考与计算说明 |
| **立体** | 3D 数据沙盘（§3.4）：四张读数卡（六科平均得分率 / 最强 / 最弱 / 总分平均·层次参考）+ 三场景切换 `subjects` 六科均分柱阵 / `exams` 总分塔阵 / `tiers` 层次阶梯；拖动环绕、悬停 / 点按读数、双击或「复位视角」回默认机位 |
| **设置** | 选科设置（改选科弹窗提示影响）、满分自定义、院校层次区间编辑器（增删改 + 一键恢复默认）、数据管理（导出/导入/清空、导出报告图片） |

### 2.2 选科修改的影响提示

弹窗明确列出三条后果后再执行：

1. 不在新组合中的科目成绩将被**隐藏并停止参与统计**（底层数据保留，切回即恢复）；
2. 部分考试可能因缺科而**不再计入总分平均**；
3. 六科平均分与雷达图形状会随之变化。

若尚无任何考试数据，则静默应用，不打扰用户。

### 2.3 输入校验规则

- 分数：必须为数字、`0 <= v <= 该科满分`，允许 0.5 分步进；留空表示"未录入"。
- 至少录入 1 科才允许保存。
- 班级/年级排名：选填，须为正整数。
- 日期：须合法；排序按 `date` 升序，同日按 `createdAt` 升序。
- 失焦即校验并给出红色描边 + 行内提示，不弹 alert。

---

## 3. 图表实现要点

### 3.1 雷达图（`drawRadar`）

- **归一化**：语数外满分 150、其余 100，若直接混画会把 100 分制科目压扁。故**半径 = 得分率 = 分数 / 满分**，轴标签同时显示 `语文 118/150 · 78.7%`，兼顾公平与可读。
- 网格：5 圈正六边形 + 6 条辐条 + 外圈轴标签。
- 数据源：`最近一次完整考试` / `指定考试` / `六科平均`；勾选对照后叠加灰色平均值多边形。
- 动画：整体 `progress 0→1` 驱动多边形半径生长；数据点按轴序**错峰弹出**（`t = 0.35 + i * 0.07`），配合 `easeOutBack` 回弹。

### 3.2 趋势折线图（`drawLines`）

- 横轴：按时间排序的考试序号；标签为 `M/D`，考试数 > 6 时倾斜 -35° 绘制。
- 纵轴：`原始分`（0 – 150 固定，便于横向比较）或 `得分率`（0 – 100%）；仅勾选单科且该科满分为 100 时，自动贴合该科满分。
- **断点处理**：`buildSegments()` 把每科的点序列按"连续非空"切成若干段，段与段之间不连线；孤立单点画成空心圆。**绝不补 0**。
- 动画：按路径弧长比例渐进描线（`strokeProgressive`），先画网格与坐标轴（0–0.18），再逐科错峰绘线并弹出数据点。
- 悬停：命中最近的 x 序号，画竖直参考线与高亮点，浮动面板列出当次**所有已显示科目**的分数；缺考科目显示"未录入"。

### 3.3 动画驱动

```js
animate(duration, onFrame) // requestAnimationFrame + easeOutCubic / easeOutBack
```

每个图表持有 `token`，切换数据时自增 token 使旧动画帧自动失效，避免多段动画互相打架。
Canvas 按 `devicePixelRatio` 缩放，保证 Retina 屏不糊；`ResizeObserver` 监听容器尺寸变化后重绘。

### 3.4 立体数据沙盘（`drawSolid`，§11.6）

零依赖的 Canvas 2D 轻透视 3D 引擎（不引任何 3D 库），形体语言遵守 INK & ULTRAMARINE：**平涂哑光分面 + 发丝线勾边 + 纸面投影**，唯一重音（群青 `--accent`）只给当前定位游标与悬停描边，不做任何渐变。

- **投影与拟合**：世界坐标 `(x, y, z)` → 绕 Y 轴 `yaw` → 绕 X 轴 `pitch` → 透视缩放 `D/(D-z)`（`D=26`，轻透视近似轴测）。按「满高目标形体 + 底座」自动拟合视野，生长动画期间镜头不缩放。默认机位 `SOLID_CAM0 = { yaw: 0.62, pitch: 0.50 }`（右前上方 3/4 视角）。
- **着色**：单侧平行光 `SOLID_LIGHT = [-0.478, 0.765, 0.430]`（左上前方，已归一）；`solidMix` 把基色按面法线混向墨色（顶面最亮 / 正面次之 / 侧背最暗）；悬停面减淡一级并换群青描边；未录满空盒用虚线描边 + 极淡填充。
- **排序与遮挡**：背面剔除后，全部可见面按深度全局排序（画家算法，远 → 近）绘制；纸面投影为形体八角沿光线压到地面取凸包平涂（影长系数 `SH=0.6`）。
- **数据标签**：始终水平朝上、纸色描边（knock-out）保证压在任何底色上可读；柱顶标签锚在顶面四角投影的**最高点之上**（不压顶面）；窄屏（`w<520`）自动收紧边距并缩小字号。
- **拾取**：`solidPick` 以满高形体的屏幕凸包（`solidHull` / `solidInPoly`）由近及远命中；tip 文案由场景 `tipRows(i)` 生成。拖动中抑制读数。
- **相机与交互**：`pointerdown/move/up/cancel/lostpointercapture` 拖动环绕（`yaw` 不限角度，`pitch` 限 `[0.14, 1.15]`）；`solidCamTick` 的 rAF 只在过渡期运行，收敛即停；双击或「复位视角」`solidResetCam` 回默认机位；换场景瞬时复位、同场景重绘不打断视角；`prefers-reduced-motion` 下复位瞬切。
- **三场景（纯数据装配，可独立断言）**：
  1. `buildSolidSubjects` 六科均分柱阵：柱高 = `avgRate × SOLID_H`；柱顶两行 = 平均分 / 得分率；地面 = 科目名；无数据画虚线空位。样本口径直接取 `subjectStats()`（含不完整考试已录科目）。
  2. `buildSolidExams` 总分塔阵：每次考试一座塔，塔高 = `总分 ÷ 满分 × SOLID_H`，塔色 = `matchTier(总分)` 层次色；未录满六科画虚线空盒并标注「未录满 N/6」；地面 = `M/D` 日期。
  3. `buildSolidTiers` 层次阶梯：每档一个等升台阶（`rise = min(0.46, 3.05/档数)`），宽 = 该档分数区间（`min/max ÷ 满分 × 7.2`）；群青游标悬在最高台阶上方（任何机位不被遮挡），`stemY` 记所匹配台阶顶面高度，绘制虚线引线 + 落点圆点，与 `currentTierScore()` 同口径。
- **动画**：柱/塔/台阶按形体错峰生长（`easeOutCubic`，序列按 `c.progress`，与折线/雷达同一缓动词汇）；无常驻动画。
- **读数卡**：`solidStatsHtml` 复用 `.card.stat.hoverable.tilt` + `countUp` + `animateBars` 语言；四卡副标题经 `#solidStats .stat .sub{flex:1}` 齐底对齐进度条。

### 3.5 成绩报告图片导出（`renderReportPoster`，§10.5）

不做 DOM 截图 / 不引 html2canvas：与图表引擎同源的**纯 Canvas 离屏海报**，全部数据直接读现有统计内核（`Store.state.config`、`subjectKeys`、`subjectStats`、`totalStats`、`matchTier / nextTier`、`fullMarkOf`、`getScore`），按当前数据实时排版。

- **尺寸**：逻辑稿 `1080 × 1460`，`REPORT_SCALE = 2`（`ctx.setTransform(2,…)`）→ 实际画布 / 输出 PNG `2160 × 2920`。
- **版式（自上而下）**：
  1. **品牌栏** —— 墨色圆角方 + 纸色四角星（与页面 brand-mark 同一路径）、「成绩报告」、英文 eyebrow、生成日期、`本机离线生成 · 数据不上传`、发丝线；
  2. **封面** —— 「总分平均 · 六科合计 · 样本 N 次完整考试」、128px 大数字 + `/ 750`（无数据时 62px「暂无」）、群青短横 46×4、样本行；右侧「最近一次完整考试」大数 + 名称·日期 + 最高 / 最低（无完整考试时空态提示）；
  3. **选科 chips** —— 科目色点 + 名称，末尾一枚「满分 750」chip；
  4. **院校层次参考卡** —— 层次色点 + 层次名 + 右侧「距『下一档』还差 x 分」/「已在最高一档」；层次色带（按 `min/max ÷ fullMark` 映射宽度）+ 群青游标竖线 / 圆点 + `0 / 150 / … / fullMark` 刻度；基准跟随 `uiState.tierBasis`（`latest` 且存在最近完整考试则用最近完整总分，否则总分平均）；
  5. **双栏卡** —— 左「六科雷达」：5 层环 + 辐条、六科平均虚线（`text3`）、最近完整考试群青实线（`accent`，填充 0.14）、轴标签科目名 + 得分率、图例；右「单科平均」：六行科目色点 + 名称 + `/ 满分 · N 次` 小字 + 21px 平均分 + 圆角进度条；
  6. **总分走势卡** —— 仅完整考试的折线（`accent` 2.6px、空心圆点、点值标签、`M/D` 日期 x 轴、上 / 中 / 下三条参考线 + 左侧数值）；1 次时单点，0 次时空态文案；
  7. **页脚** —— 发丝线 + 左「成绩报告 · 本机离线生成 · 数据仅保存在本机」+ 右「院校层次仅为总分区间机械映射，不作为志愿填报依据」。
- **色板**：`reportPalette(theme)` 浅 / 深两套固定色值，与页面 CSS 变量一一对应（浅：`bg #F3F1EA` / `card #FFF` / `text #17160F` / `accent #2742F5`；深：`bg #0A0A0D` / `card #141419` / `text #F4F2EA` / `accent #8B9BFF`），平涂哑光 + 发丝线，无渐变、无毛玻璃。
- **交互**：入口为概览 hero `[data-report-img]` 按钮与设置「数据管理」`#reportImgBtn` 按钮，均调 `openReportExport()`：`buildReportCanvas(theme)` → `reportCanvasDataUrl()` → `openModal` 预览弹窗（`.report-prev` 缩略预览图 + `.seg#reportThemeSeg` 切换「浅色纸面 / 深色图纸」实时重绘 + 「下载 PNG」）。默认纸面风格取当前页面 `html[data-theme]`，切换纸面风格不改页面主题。
- **下载**：`downloadReportImage()` 优先 `canvas.toBlob` → `saveReportBlob`（`URL.createObjectURL` + `a.download = '成绩报告-YYYY-MM-DD.png'` + click + 2 秒后 revoke + toast）；无 `toBlob` 或失败时退回 `toDataURL` 下载；仍失败 toast 提示「可尝试右键预览图另存」。
- **空数据降级**：封面「暂无」+ 说明、层次卡「暂无总分」、雷达「暂无成绩数据」、单科行 `—` / 暂无成绩、走势空态文案，全程不抛异常。
- **测试桩兼容**：`toDataURL` / `toBlob` 缺失时已有守卫；动态模态元素只用 `document.getElementById` / `querySelectorAll`（不写成 `$('…')`，以满足 unit-check 的 id 静态存在核对）。

---

## 4. 界面设计规范（INK & ULTRAMARINE · 2026-12-31 重设计）

> 完整方案与实施记录见 [REDESIGN.md](REDESIGN.md)。以下为现行规范摘要。

### 4.1 视觉令牌

```css
--radius-xl: 20px;  --radius-lg: 16px;  --radius-md: 12px;  --radius-sm: 9px;
--accent: #2742F5;                 /* 群青，全局唯一强调色，禁用渐变；深色提亮为 #8B9BFF */
--bg: #F3F1EA;                     /* 暖纸白；深色 #0A0A0D 曜石黑 */
--card: #FFFFFF;                   /* 平涂哑光卡面；深色 #141419 */
--ease-soft:   cubic-bezier(0.32, 0.72, 0, 1);
--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
```

### 4.2 材质与层级

- **平涂哑光 + 发丝线分层**：卡片去玻璃（无 backdrop-filter），实色卡面 + 1px 发丝边框 + 三级海拔阴影（E1 静止 / E2 悬停 / E3 弹窗）。
- **纸感噪点**：全页叠 2% 透明度内联 SVG `feTurbulence` 噪点（`.grain`，静态、pointer-events:none），深色略提至 7%。
- **背景**：极淡群青/暖褐静态径向晕染（`body::before`），替代旧极光光斑。
- **排版即冲击**：首屏总分平均 `clamp(64px,10vw,128px)` / weight 800；指标卡数字 38px + 幽灵序号；Tab 选中胶囊墨色实底反白字。
- **图标**：内联 SVG 线性图标（1.8px stroke），不用 emoji。顶部导航右侧并排放 GitHub 图标按钮（`a.icon-btn.gh-btn`）与主题按钮（`.topbar-tools`，≤900px 时 `margin-left:auto` 右对齐）。
- **作者主页入口**：三处一致指向 `https://github.com/WWKKX2`（`target="_blank" rel="noopener noreferrer"` + `data-ext-home`）—— 顶部 GitHub 图标按钮、页脚居中「成绩报告工具 · WWKKX2 · GitHub 主页 ↗」（`.site-foot`，发丝级灰字 + 悬停群青）、设置「关于这个工具」卡片内链（`.about-link`）。exe 宿主内点击由 `window.__wbWinCmd('open:<url>')` 交给系统默认浏览器（`pack/titlebar.go` `openExternal`，仅 http/https）。

### 4.3 动效清单

| 场景 | 动效 |
|---|---|
| 视图切换 | 方向感知左右滑入（按 Tab 索引差）+ 淡入，440ms `--ease-soft`，卡片按序 stagger 入场 |
| 卡片 3D 悬浮 | 指针驱动 `rotateX/rotateY`（±9°/±10°）+ 数字 `translateZ(34px)` 视差 + 掠射高光跟随指针；仅 fine pointer 且非 reduced-motion |
| 磁性按钮 | hero 主 CTA 向指针吸附 ≤6px，离开弹簧回位 |
| 数字 | `.cu[data-count]` count-up 760ms easeOutCubic |
| 卡片悬停 | `--lift:-4px` + 阴影加深，420ms |
| 按钮按下 | `scale(.96)`，120ms |
| 输入框聚焦 | 3px 主色 ring + 边框变主色 |
| Tab 切换 | 选中胶囊**滑动**到目标位置（`transform` 过渡） |
| 考试折叠 | `grid-template-rows: 0fr→1fr`，500ms，无需测量高度 |
| 主题切换 | **墨染晕开**（View Transitions + `@property --vt-r` 半径动画）：以主题按钮为圆心，`::view-transition-new(root)` 用径向渐变 `mask-image` 揭示新主题 —— 实心区 78% + 窄渐隐带（88%→95%→100%），860ms `cubic-bezier(.42,.03,.22,1)` 慢起—加速—长尾收束；半径终值由 JS 按「按钮到最远屏幕角 / 0.70 + 12px」实时计算。解算结果不变（如 跟随系统[浅]→浅色）时不做动画；不支持 View Transitions / `@property` 的浏览器（Firefox 等）用 580ms 全页颜色过渡（`html.theme-fading`，`!important` 覆盖背景/文字/边框/阴影/填充）；`prefers-reduced-motion` 下直接切换 |
| 弹窗 | 背景 `blur` 渐显 + 面板 `scale(.9)→1` spring 回弹 |
| Toast | 底部上滑 + 淡出，自动 2.7s 消失 |
| 图表 | 雷达生长 / 折线渐进描线 / 数据点错峰弹出 / 悬停光环 |
| 立体沙盘 | 形体错峰生长（easeOutCubic）；悬停群青描边；拖动环绕 / 复位过渡按需 rAF，收敛即停；无 rgb 渐变 |

### 4.4 响应式

- 断点：`<= 900px` 单列布局、导航降级为可横向滚动的胶囊条；`<= 560px` 缩小内边距与字号、图表高度下调；`<= 520px` 立体沙盘收紧画布边距（`padX 12`）并缩小标签字号。
- 网格：桌面 `repeat(auto-fit, minmax(220px, 1fr))`，天然自适应。
- 深色模式：跟随系统 `prefers-color-scheme`，并支持手动切换（存 `config.theme`）；图表颜色从 CSS 变量实时读取，随主题重绘。

---

## 5. 技术选型说明

| 需求 | 方案 | 理由 |
|---|---|---|
| 无需服务器 | 单个 `.html` 文件，双击 `file://` 打开 | ES Module 在 `file://` 下会被 CORS 拦截，因此全部代码内联、使用经典脚本作用域，零 `fetch`、零 CDN |
| 数据持久化 | `localStorage` + JSON 导出/导入 | 免安装。若浏览器禁用本地存储（隐私模式等），自动降级为内存态并顶部提示"请及时导出备份" |
| 图表库 | **自研 Canvas 引擎**（约 300 行） | 需求要求"不依赖外部服务器"，而 CDN 图表库离线不可用、本地引入又破坏单文件分发。自研可获得与 Apple 风格一致的缓动与弹跳动画控制权，且体积仅几 KB |
| 3D 沙盘 | **自研 Canvas 2D 轻透视投影**（§3.4，约 350 行） | 引 WebGL/Three.js 会破坏"单文件零依赖、`file://` 直开、无构建"约束；数据形体均为低面数长方体，2D 透视 + 背面剔除 + 画家排序足以表现，且分面明暗可精确控制成"平涂哑光 + 发丝线"，与 §6 自研 2D 图表同源 |
| 报告图片导出 | **自研 Canvas 离屏海报**（§3.5，约 430 行） | 不截 DOM（不引 html2canvas / 不吃弹窗遮罩与跨浏览器阴影字体差异），直接用同一统计内核排版成 2x 高清 PNG；与图表引擎同源、零依赖、`file://` 下可用 |
| 桌面分发（可选） | **Go 静态二进制 + `//go:embed` + go-webview2**（`pack/`，窗口写法沿用 WKX2's MBTI） | 用户想要"像 App 一样双击即用"的独立窗口：单个 exe 内嵌 `index.html`，不依赖浏览器；WebView2 为系统组件（Win10 1803+ 自带），不额外分发运行时；窗口行为走 Win32 子类化 + 页面注入仿 macOS 标题栏，配色随 INK & ULTRAMARINE 主题 |

> 若日后希望换成 ECharts：`charts.js` 中的 `drawRadar` / `drawLines` 是仅有的两个绘制入口，替换这两个函数即可，其余统计与 UI 逻辑不受影响。

---

## 6. 文件清单

| 文件 | 说明 |
|---|---|
| `index.html` | **主程序**。HTML + CSS + JS 全内联，约 4869 行 / 223 KB，双击即用 |
| `docs/DESIGN.md` | 本文档 |
| `data/sample-data.json` | 7 次考试的演示数据，含 1 次不完整考试，可在「设置 → 导入 JSON」中载入体验（也可用「载入示例数据」按钮） |
| `test/unit-check.js` | 可选。`node test/unit-check.js` → 语法校验 + 统计内核 54 项断言 + DOM id 交叉核对 + 示例数据校验 |
| `test/smoke-test.js` | 可选。`node test/smoke-test.js` → 用轻量 DOM 桩把整个应用跑起来，走完录入/编辑/删除/选科/导入/导出/清空全流程，并含 [3b] 立体视图三场景断言、[3c] 报告海报离屏排版断言、作者主页链接与主题切换降级断言 |
| `docs/solid-preview-light.png` / `docs/solid-preview-dark.png` | 立体数据沙盘深浅两版预览截图（无头 Chromium 实测） |
| `docs/report-preview-light.png` / `docs/report-preview-dark.png` | 成绩报告海报深浅两版实际输出（2160×2920 PNG，由页面导出功能生成） |
| `GradeReport.exe` | Windows 单文件桌面版（约 7.7 MB），内嵌 `index.html`，双击即用 |
| `build.bat` | 一键构建脚本：同步 `index.html → pack\dist\` → go-winres 生成资源 → `go build` 出 `GradeReport.exe` |
| `pack/` | Go 桌面外壳源码（`main.go` / `titlebar.go` / `titlebar_inject.js` / `go.mod` / `go.sum` / `winres/`；`dist/` 为构建时同步产物，已 gitignore） |

> 后两个脚本只用于开发期验证（需要本机装 Node），平时用不到，可以删掉，不影响主程序。

### 6.1 Windows 单文件 exe（`pack/` 桌面外壳）

结构与 WKX2's MBTI 的 `pack` 一致，仅按本项目适配：

- **启动流程**：命名互斥体单实例（`Local\GradeReportTool-SingleInstance`，重复启动唤醒已有窗口）→ 启动本地静态服务（embed `dist/`，`/` 回落 `index.html`，`/favicon.ico` 无文件回 204）→ `webview2.NewWithOptions`（标题取页面 title，1280×880 且不超过屏幕 88%，`DataPath=%LOCALAPPDATA%\GradeReportTool\WebView2`，`IconId:1`）→ `installTitleBar(w)` 子类化窗口并 `Bind("__wbWinCmd")` → `w.Init(titleBarScript)` 注入标题栏 → `Navigate`。
- **固定本地端口**：`127.0.0.1:47391`（被占顺延 +1..+19）。`localStorage` 按「协议 + 主机 + 端口」分源，若每次随机端口，exe 重启后读不到上次成绩；固定端口 + 固定 `DataPath` 才能让数据跨启动保留，且 exe 本体可随意移动。
- **仿 macOS 标题栏**：Go 侧 `titlebar.go` 处理 `WM_NCCALCSIZE`（去掉原生标题栏）、`WM_GETMINMAXINFO`（最大化不盖任务栏）、`WM_ACTIVATE`（失焦同步）、Win11 圆角、`close/min/max/drag/resize:<edge>` 窗口命令；页面侧 `titlebar_inject.js` 在 document-start 注入 38px 固定标题栏（三色圆点 + 悬停符号 + 居中标题 + 拖动 / 双击最大化 + 10px 八向缩放热区），`html[data-mac="1"]` 下 `body` 顶部让位 38px、`.topbar` sticky 顶部同步下移、根滚动条隐藏。配色全取页面变量（`--bg` / `--hair-soft` / `--text-3` / `--font`），平涂 + 发丝线底边、无毛玻璃，深浅主题自动跟随；仅注入 exe 宿主，浏览器直开不受任何影响。
- **运行时数据**：WebView2 数据与日志都在 `%LOCALAPPDATA%\GradeReportTool\`（`WebView2\` 与 `app.log`）；崩溃 / 启动失败时在 exe 同级写「启动失败-请把此文件发给开发者.txt」并弹窗。
- **图标与资源**：`pack/winres/` 下 `icon-256.png`（墨色圆角方 + 纸色四角星，取自页面 brand-mark）、`winres.json`（图标 / 版本 / manifest）、`manifest.xml`（PerMonitorV2 DPI、longPathAware、asInvoker），由 `go-winres` 生成 `rsrc_windows_amd64.syso` 嵌入。
- **外链打开**：标题栏 `command` 增加 `open:<url>` 分支；页面 `<a data-ext-home>` 在 exe 宿主内（`html[data-mac="1"]` 且存在 `window.__wbWinCmd`）被点击委托拦截默认跳转，调用 `window.__wbWinCmd('open:' + href)`；Go 侧 `openExternal` 仅放行 `http://` / `https://`，经 `rundll32 url.dll,FileProtocolHandler` 交系统默认浏览器并记入 `app.log`。

---

## 7. 使用步骤

1. **双击 `index.html`**（Chrome / Edge / Firefox 均可，无需安装任何东西）。也可以直接双击 **`GradeReport.exe`** 获得独立窗口（仿 macOS 标题栏；数据在 exe 自己的 `%LOCALAPPDATA%\GradeReportTool\WebView2` 里，与浏览器那份互相独立，可用导出 / 导入 JSON 互通）。
2. 首次打开先去「**设置**」把选科改成自己的组合（首选二选一 + 再选四选二），并按本省情况调一下「院校层次参考区间」。
3. 到「**录入**」填考试名称、日期、整体感觉、班级/年级排名，再逐个填六科分数 → 「保存考试」。
   - 分数框留空 = 该科缺考；超过满分会立刻标红并给出提示。
   - 顶部实时显示「已录 N/6 科」，六科齐全才显示总分。
4. 「**概览**」看总分平均、层次参考、雷达图、单科平均与趋势；点右上角「**导出报告图片**」（或「设置 → 导出报告图片」）预览成绩报告海报，可切「浅色纸面 / 深色图纸」，点「下载 PNG」保存 `成绩报告-YYYY-MM-DD.png`（2160×2920）。
5. 「**成绩**」按考试或按科目两种视角翻看明细。
6. 「**图表**」切换雷达图数据源（最近完整考试 / 指定考试 / 六科平均，可叠加平均对照）与折线图科目筛选、纵轴口径（原始分 / 得分率）。
7. 「**统计**」核对单科平均、总分平均的样本数，并阅读统计口径说明。
8. 「**立体**」看 3D 数据沙盘：切换六科柱阵 / 总分塔阵 / 层次阶梯，拖动环绕，悬停或点按读明细，双击或「复位视角」回到默认机位。
9. 换电脑或清浏览器缓存前，务必到「设置 → 导出备份 JSON」把数据存成文件。

> 数据存在浏览器 `localStorage`（键名 `hs-grade-report-v1`）。同一台电脑、同一个浏览器、同一个文件路径下打开，数据就还在。
> 若用隐私模式打开或浏览器禁用了本地存储，页面顶部会出现橙色警告条——此时数据只在内存里，请立即导出备份。

---

## 8. 边界情况自检清单（实现后逐条对照）

| # | 检查项 | 期望表现 | 代码位置 |
|---|---|---|---|
| 1 | 某次考试只录了 3 科 | 考试卡片显示「已录 3/6 科」标记，总分显示 `—`，不计入总分平均 | `examCardHtml` / `examTotal` |
| 2 | 上面那次考试的 3 科分数 | 仍然进入这 3 科的平均分（科目表的样本数比总分样本数多） | `subjectStats` |
| 3 | 折线图遇到缺考 | 该科折线在此处断开并在底部画一个空心圆，绝不补 0 | `drawLines` 的 `segs` 分段 |
| 4 | 真实考 0 分 | 与"未录入"严格区分：0 分参与平均、折线落到 0 而不是断开 | `getScore` 返回 0 而非 null |
| 5 | 雷达图默认 | 最近一次完整考试（主）+ 六科平均（灰色虚线对照） | `renderDashboard` / `uiState.radarMode` |
| 6 | 一次完整考试都没有 | 层次参考卡片给出空状态与"去录入"按钮，不显示假分数 | `tierPanelHtml` |
| 7 | 修改选科 | 弹窗列出：哪些科目退出统计、影响几次完整考试、是否丢数据；确认后重算 | `onSubjectSelectChange` |
| 8 | 满分被改小（如数学 150→100） | 已有历史分数保留，得分率按新满分换算；输入校验按新满分拦截 | `fullMarkOf` / `parseScoreInput` |
| 9 | 层次区间改成有缝隙 / 有重叠 | 仍能匹配：按 `min` 降序取第一个 `score >= min`，重叠时落到更高档 | `matchTier` |
| 10 | 导数（日期）相同 | 按记录时间 `createdAt` 稳定排序，折线横轴不抖动 | `sortedExams` |
| 11 | 浏览器禁用本地存储 | 顶部橙色警告条 + 内存态运行，不抛异常 | `loadState` / `flushState` |
| 12 | 深色模式 | 页面与 Canvas 图表同步换色（颜色全部读自 CSS 变量） | `applyTheme` / `palette` |
| 13 | 立体视图空数据 | 柱阵全画虚线空位（柱顶「未录入」）、塔阵空态文案、阶梯无群青游标无引线、四张读数卡显示 `—`，不抛异常 | `buildSolidSubjects/Exams/Tiers` / `renderSolidView` |
| 14 | 立体视图悬停 / 拖动 | 拖动环绕时抑制读数；悬停按屏幕凸包由近及远命中；换场景复位机位、同场景重绘不打断视角 | `solidPick` / `initSolid` / `renderSolidView` |
| 15 | 桌面版重复双击 exe | 单实例互斥体拦截，唤醒并前置已有窗口，不新开第二个 | `pack/main.go` `acquireSingle` / `findOwnWindow` |
| 16 | 桌面版从无桌面会话 / 服务启动，或系统缺 WebView2 | WebView2 初始化失败：exe 同级落盘「启动失败-请把此文件发给开发者.txt」并弹窗说明；不静默崩溃 | `pack/main.go` `runApp` / `dumpCrash` |
| 17 | 没有任何数据时导出报告图片 | 海报不抛异常：封面「暂无」+ 说明、层次卡「暂无总分」、雷达「暂无成绩数据」、单科行 `—` / 暂无成绩、走势空态文案 | `renderReportPoster` |
| 18 | 浏览器不支持 `canvas.toBlob` 或下载被拦 | 退回 `toDataURL` 下载；仍失败 toast 提示「可尝试右键预览图另存」 | `downloadReportImage` / `saveReportBlob` |
| 19 | 主题切换：解算结果不变 / 不支持 View Transitions 或 `@property` / reduced-motion | 结果不变（如 跟随系统[浅]→浅色）只更新按钮提示不做动画；不支持的浏览器退回 580ms 全页颜色过渡（`html.theme-fading`，640ms 后移除）；reduced-motion 直接切换 | `cycleTheme` / `themeResolved` |
| 20 | exe 内点击作者主页链接 / 浏览器直开 | exe 宿主（`data-mac="1"`）拦截默认跳转，交 Go `openExternal` 用系统默认浏览器打开（仅 http/https）；浏览器按普通 `target="_blank"` 新标签打开 | `bindEvents` / `pack/titlebar.go` `openExternal` |

---

## 9. 验证记录（都是真跑出来的，不是"看起来没问题"）

**A. `node test/unit-check.js` — 54 项全部通过 ✅**

- 内联脚本 156191 字符可被解析（无语法错误）；
- 统计内核断言：六科顺序、不完整考试总分恒为 `null`、总分平均样本数 6/7、单科样本数 7/6（语文含缺考那次的分数、物理不含）、平均分 600.33 与 111.14 等精确值、`0 分 ≠ 未录入`（0 分计入平均且仍算完整）、切换首选科目后完整性重算为 0 次；
- 层次映射边界：750/660/659.9/630/610/580/532/484/483.9 逐点核对，以及"区间有缝隙""区间有重叠""低于全部区间"三种畸形配置；
- DOM 交叉核对：脚本引用的 64 个 id 全部存在、HTML 内无重复 id、4 组表单 `wrap-*`/`hint-*` 成对存在；
- 示例数据校验：7 次考试、恰含 1 次不完整、导入后总分平均 600.33、归属「中上 211 / 强一本」。

**B. `node test/smoke-test.js` — 全部通过 ✅（用轻量 DOM 桩把整个应用真跑起来）**

覆盖：`boot()` 首屏渲染 → 载入示例数据 → 七个视图逐个渲染（Canvas 绘制代码真实执行，雷达图三种数据源都跑过）→ **[3b] 立体视图**：`switchView('solid')` 读数卡 + 画布 + 图例、`subjects` 6 柱且柱高 ∝ 平均得分率（数学精确比值）、地面标签按 3+1+2 顺序、`exams` 7 塔含恰 1 个未录满虚线盒、640 分塔高精确比值、塔色 = 匹配层次色、`tiers` 7 台阶 + 1 群青游标（引线落点 `stemY` = 第 4 级台阶顶面且游标悬于全部台阶之上）、三场景 `tipRows` 文案、场景切换标题 / 说明更新 → **[3c] 报告海报导出**：记录型 2D 上下文调用 `renderReportPoster(light)`，断言画布 2160×2920、文本含「成绩报告」/ 离线声明 / `600.3` / `640` / 「中上 211 / 强一本」及差额文案、六科名、雷达 / 单科 / 走势标题、页脚免责声明；`dark` 再绘不抛错；`openReportExport()` 在桩 Canvas 上建预览弹窗（含 `reportPreviewImg` 与浅/深切换按钮）、`setReportPreviewTheme(dark/light)` 重绘、`downloadReportImage()` 在缺 `toBlob` 时走 `toDataURL` 回退不抛错 → 录入不完整考试（不计总分但计入单科）→ 录入完整考试（总分 663、归入顶尖 985）→ 名称/超满分拦截 → 编辑回填与保存 → 删除确认 → 选科切换（改为史政地后完整考试变 0，切回后恢复，且旧科目数据未被删除）→ 导入 JSON → 导出 → 主题循环 → 落盘与重新载入 → 清空 → 清空后立体视图空数据降级（全虚线空位、塔阵空、无游标、读数卡 `—`，不抛异常）→ 清空后报告海报空数据降级（封面「暂无」、雷达「暂无成绩数据」、走势空态，不抛异常）→ 作者主页链接 `https://github.com/WWKKX2` 在 HTML 中出现 ≥3 处且含 `data-ext-home`；`themeResolved()` 对 light/dark/auto 映射正确；无 View Transitions 时 `cycleTheme()`（浅色 → 深色）给 `html` 挂上 `theme-fading` 并立即应用深色主题。

**C. 两轮独立静态审查**（子代理，逐行人工阅读）：括号/字符串闭合、未定义引用、拼写、不存在的 DOM id、`this` 指向——五类问题均为"未发现"。

**D. 真实浏览器实测（无头 Chromium，Playwright 1260 构建，CDP 驱动）**

用真实 UI 流程（设置 → 载入示例数据 → 确认）载入 7 条示例数据 → 点「立体」tab → 悬停扫描三场景读取 `#solidTip` 文本（柱：平均分 / 得分率 / 最高最低 / 最近一次 / 较六科平均；塔：六科明细 + 总分 + 层次 + 班排年排；台阶：区间 / 参考 / 级别）→ 拖动环绕 192px 截图核对 → 「复位视角」→ 切 `exams` / `tiers` → 切深色主题重拍三场景 → `390×844` 移动端（读数卡单列、沙盘收紧边距与字号、标签不重叠）；全程 `ERRORS: none`。深浅两版整屏截图存档于 `docs/solid-preview-light.png` / `docs/solid-preview-dark.png`。

> 尚未做"真实手机上触屏手势"的人工验收；触屏路径仅按 `pointer` 事件与 `touch-action: pan-y` 设计推导，如需可按真机反馈微调。

**D2. 报告海报导出实测（无头 Chromium CDP，2026-12-31）**

真实 UI 流程：设置 →「载入示例数据」→ 概览 hero「导出报告图片」→ 弹窗 `#reportPreviewImg` `naturalWidth×naturalHeight = 2160×2920`、纸面风格分段按钮 2 枚且默认「浅色纸面」→ 切「深色图纸」重建预览 → 点「下载 PNG」，下载目录收到 `成绩报告-2026-12-31.png`（637,500 字节）；另测「设置 → 导出报告图片」入口、深色主题下打开默认选中「深色图纸」、空数据导出（封面「暂无」+ 各卡空态，2160×2920）、`390×844` 移动端弹窗（宽 350px、`scrollHeight = clientHeight`，预览与按钮完整可见）；全程 `ERRORS: none`。实际输出存档于 `docs/report-preview-light.png`（628,827 字节）/ `docs/report-preview-dark.png`（637,500 字节）。

**E. 桌面版 exe（`pack/`，2026-12-31 实测）**

- `build.bat` 全流程通过：同步 `pack\dist\index.html` → `go-winres` 生成 `rsrc_windows_amd64.syso` → `go build -trimpath -buildvcs=false -ldflags "-H=windowsgui -s -w"` → 产物 `GradeReport.exe` 7,539,200 字节（约 7.5 MB）。
- 真实交互桌面启动（副本运行）后 `%LOCALAPPDATA%\GradeReportTool\app.log`：`serving http://127.0.0.1:47391/index.html` → `WebView2 窗口对象已创建` → `标题栏已安装（仿 macOS，hwnd=…，圆角=SetWindowRgn）` → `navigate http://127.0.0.1:47391/index.html (窗口 1280x792)` → `标题栏 sync → active=true`，失焦后 `WM_ACTIVATE → active=false` 同步正常。
- 注入脚本（`titlebar_inject.js`）在 Chromium 中按 document-start 注入核对：`#mac-titlebar` 1280×38 位于 (0,0)、`data-mac="1"`、`body padding-top:38px`、`.topbar` sticky `top:38px`、根滚动条宽 0、`backdrop-filter:none`、浅色底 `rgb(243,241,234)` / 深色底 `rgb(10,10,13)`（取自 `--bg`）、发丝线底边 1px、居中标题误差 0px、三键齐全、失焦圆点变灰、`ERRORS: none`；浅 / 深两版截图核对标题栏与页面过渡自然。
- 说明：本机自动化命令行会话（无桌面窗口站）里启动 exe 时 WebView2 控制器创建会失败并走诊断分支，这属于会话限制，交互式桌面（双击）不受影响。
- 加入成绩报告图片导出后重新执行 `build.bat --nopause`：`pack\dist\index.html` 与根 `index.html` SHA-256 一致（`9F205500…`），产物 `GradeReport.exe` 7,565,312 字节（约 7.2 MB）。exe 内 WebView2 的 `a.download` 下载行为未经真机人工验收（同源 Chromium 已实测下载成功）。
- 主题切换动效与作者主页链接加入后再次执行 `build.bat --nopause`：`GradeReport.exe` 7,660,544 字节（约 7.7 MB），`pack\dist\index.html` 与根 `index.html` 哈希一致；`pack/titlebar.go` 新增 `open:<url>` 外链分支通过 `go build`（无编译错误）。

**F. 主题切换动效与作者主页链接实测（无头 Chromium CDP，2026-12-31）**

- 能力探测：`document.startViewTransition` 为函数、`CSS.registerProperty` 可用、`CSS.supports('mask-image', 'radial-gradient(circle 10px at 50% 50%, #000, transparent)') = true`。
- 动画路径：以 `Page.startScreencast` 逐帧录制两次点击（多轮，每轮 9–13 帧）：① auto(浅) → 浅色：解算结果相同，不触发换肤动画（无 `theme-fading`、无 VT 帧），仅更新按钮提示；② 浅色 → 深色：新主题从右上角主题按钮处按**软边径向**晕开（渐隐带约 100–160px，取代旧版硬边圆 + 大面积灰雾），从右上向左下扫过全屏并在 0.86s 内收束，最终 `data-theme="dark"`；全程 `ERRORS: none`。期间检查了顶栏（含新 GitHub 图标）、卡片、按钮在过渡中的观感。
- 降级路径：置 `document.startViewTransition = undefined` 后点击 `#themeBtn`（深色 → 跟随系统[浅]）：`html.theme-fading` 立即挂上、`.card` 计算样式 `transition-duration` 为 7 项 `0.58s`、主题立即切到 light，约 640ms 后类名自动移除（`fading:false`）。
- 作者主页链接：`a[data-ext-home]` 共 3 处（顶部 `.gh-btn`、页脚 `.site-foot a` 文案「GitHub 主页」、设置 `.about-link`），`href` 均为 `https://github.com/WWKKX2`、`target="_blank"`；页脚实测位于页面底部居中（`成绩报告工具 · WWKKX2 · GitHub 主页`），浅色截图核对排版正常；`390×844` 移动端顶栏高 110px：品牌在左，GitHub / 主题按钮右对齐（left 292 / 338），Tab 胶囊 362px 宽独占第二行。
- exe 宿主外链拦截：置 `html[data-mac="1"]` 并注入记录型 `window.__wbWinCmd` 后点击页脚链接 → `defaultPrevented=true`、收到命令 `open:https://github.com/WWKKX2`；去掉 `data-mac` 后点击顶栏图标 → 不阻止默认行为（浏览器按普通新标签页打开）。
