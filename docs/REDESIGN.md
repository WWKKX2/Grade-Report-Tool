# 视觉重设计 · INK & ULTRAMARINE

> 状态记录 + 设计方案 + 实施契约。2026-12-31 启动。
>
> 设计语言与理念详见 [DESIGN-LANGUAGE.md](DESIGN-LANGUAGE.md)；项目当前状态见 [STATUS.md](STATUS.md)。

---

## 1. 项目现状（重设计前快照）

- **形态**：单文件 `index.html`（约 3245 行 / 147 KB），HTML + CSS + JS 全内联；零依赖、无 CDN、无 fetch、无 ES Module，`file://` 双击即用。
- **功能**：六视图（概览 / 录入 / 成绩 / 图表 / 统计 / 设置），3+1+2 选科，自研 Canvas 雷达图 + 趋势折线（缺考断线不补 0），院校层次区间映射，localStorage 持久化 + JSON 导入导出，深浅主题，响应式。
- **数据契约**：`localStorage['hs-grade-report-v1']`；缺考 = key 不存在（≠ 0 分）；不完整考试计入单科平均、不计入总分平均。
- **测试**：`npm run check`（语法 + 统计内核 54 断言 + DOM id 交叉核对 + 示例数据）、`npm run smoke`（DOM 桩全流程）。

### 旧视觉的问题诊断

| 问题 | 表现 |
|---|---|
| 渐变滥用 | 蓝→紫→粉渐变同时用于 logo / Tab 胶囊 / 主按钮 / 进度条 / hero 光斑 |
| 玻璃 everywhere | 所有卡片、导航、弹窗、Toast 全部 `blur(30px)+saturate(185%)`，层级扁平且 GPU 开销大 |
| 极光光斑 | 三个彩色 blob 漂浮背景，典型 AI 落地页脸 |
| 无纵深 | hover 只有 `translateY(-3px)`，数字排版弱，无记忆点 |
| 细节粗糙 | emoji 当图标（✦ ◐ ☀ 🎯 📋），圆角 28/22/16/11 混用 |

---

## 2. 设计方向：INK & ULTRAMARINE（墨与群青）

**平涂哑光 + 纸感噪点 + 发丝线分层 + 单一群青强调色 + 超大表格数字 + 指针驱动 3D 纵深。**
冲击力来自尺度对比与纵深，不来自渐变和光斑。

### 2.1 视觉令牌

| 令牌 | 浅色 | 深色 |
|---|---|---|
| 背景 | 暖纸白 `#F3F1EA` | 曜石黑 `#0A0A0D` |
| 卡面 | 平涂 `#FFFFFF`（去玻璃） | 平涂 `#141419` |
| 正文墨色 | `#17160F` | `#F4F2EA` |
| 强调色 | 群青 `#2742F5`（全局唯一，禁渐变） | 提亮 `#8B9BFF` |
| 边框 | 发丝线 `rgba(23,22,15,.10)` | `rgba(244,242,234,.12)` |
| 圆角 | 卡 20 / 控件 12 / 胶囊 999，三档收敛 | 同 |
| 阴影 | 三级海拔 E1/E2/E3，中性短距 | 同 |
| 质感 | 全页 2% SVG feTurbulence 噪点（data URI 内联，静态零开销） | 同，略提 |
| 图标 | 内联 SVG 线性图标（1.8px stroke），替换全部 emoji | 同 |

科目色统一换为降饱和的编辑级色板（蓝 `#3E63DD` / 红 `#E5484D` / 绿 `#30A46C` / 琥珀 `#E88C30` / 紫 `#8E4EC6` / 青 `#12A594` / 棕 `#9C7C54` / 莓 `#E93D82` / 天蓝 `#0090FF`），图表、图例、chip、表格同源。

### 2.2 排版即冲击

- 首屏 hero 重做为「报告封面」：左侧 **总分平均超大数字**（`clamp(64px, 10vw, 128px)`、weight 800、紧字距），右侧最近完整考试次级数字 + CTA。96px+ 数字 vs 11px 注释的极端对比制造冲击。
- 指标卡数字 38px / weight 800，label 11px 大写字距，右上角幽灵序号 01–05。
- Tab 选中胶囊改 **墨色实底反白字**（深色下纸白反黑），替代渐变胶囊。

### 2.3 3D 悬浮与指针交互

- **透视倾斜**：指标卡 / 层次卡 / 迷你统计卡随指针 `rotateX/rotateY`（±9°/±10°），内部数字 `translateZ(34px)` 浮起产生真实视差。
- **镜面高光**：卡面叠 radial-gradient 掠射光，圆心 `--mx/--my` 跟随指针。
- **磁性按钮**：hero 主 CTA 向指针吸附 ≤6px，离开弹簧回位。
- **工程**：单个委托 pointermove + 按需 rAF lerp 循环（静止即停）；rect 进入时缓存；`will-change` 仅交互期挂载；仅 `(pointer:fine)` 且非 reduced-motion 启用，触屏/键盘零影响。

### 2.4 动效系统

| 场景 | 方案 |
|---|---|
| 视图切换 | 方向感知左右滑入（按 Tab 索引差），360–440ms Apple 缓出，保留 stagger 错峰 |
| 数字 | count-up 滚动到位（760ms easeOutCubic），reduced-motion 直接落定 |
| 考试折叠 | `grid-template-rows: 0fr→1fr` 替代 max-height hack |
| 主题切换 | View Transitions + 径向渐变 `mask-image` 软边「墨染晕开」（`@property --vt-r` 半径动画，0.86s；2026-12-31 由硬边 `circle()` 扩散改良）；Firefox 等不支持时退回 580ms 全页颜色过渡 |
| 图表 | 引擎/动画 token/断线逻辑零改动，仅换肤：平涂填充、细网格、悬停光环 |
| 按钮/开关/弹窗/Toast | 保留原有 spring 体系，配色换 flat |

---

## 3. 实施契约（不破坏功能的硬约束）

1. **56 个 DOM id 与 JS class 钩子全部保留**：`.stagger/.active/.open/.invalid/.tab-pill/.exam-body/.tier-marker` 等；`replayStagger`、`moveTabPill`、`animateBars`、`animateTierMarkers` 机制不改。
2. **统计内核段（SUBJECT_DEFS → 院校层次映射）结构不动**：单测按注释标记抽取该段独立执行，只允许改颜色常量。
3. **新浏览器 API 全部设防**：`startViewTransition` / `matchMedia` / `style.setProperty` 只在真实浏览器路径使用；smoke DOM 桩（无这些 API）必须能跑通全流程。
4. 数据结构、localStorage 键、图表断线/完整性逻辑零改动。
5. 单文件零依赖形态不变；噪点、图标全部内联。
6. 每阶段跑 `npm run check` + `npm run smoke`；最后真实浏览器验证深浅色 × 桌面/移动。

## 4. 实施顺序

- P1 令牌与皮肤：配色/圆角/阴影/噪点/去玻璃去渐变（纯 CSS）
- P2 排版与首屏：hero 封面化、指标卡层级、SVG 图标
- P3 交互引擎：3D 倾斜 + 高光 + 磁性按钮 + count-up
- P4 动效升级：方向性转场、grid-rows 折叠、主题扩散、图表换肤
- P5 回归：全部测试 + 浏览器实测

## 5. 实施记录（2026-12-31 完成）

**P1–P4 全部落地**，单文件形态不变（3509 行 / 158 KB）：

- 整块重写 `<style>`：INK & ULTRAMARINE 令牌、平涂卡面、发丝线、三级海拔、纸感噪点层（内联 SVG feTurbulence）、静态晕染背景替代极光光斑；全局禁用渐变（`--accent-grad` 兼容性别名指向平涂主色）。
- 首屏 hero 封面化：`clamp(64px,10vw,128px)` 超大总分平均 + 右侧最近完整考试次级数字；指标卡 38px 数字 + 幽灵序号 01–05。
- FX 引擎（新增 §11.5）：委托 pointermove + 按需 rAF lerp；指标卡/层次卡/迷你卡 ±9°/±10° 透视倾斜、数字 `translateZ(34px)` 视差、掠射高光 `--mx/--my`；hero 主 CTA 磁性吸附 ≤6px；`.cu[data-count]` 数字滚动 760ms。仅 `(pointer:fine)` 且非 reduced-motion 启用。
- 动效：方向感知视图转场（from-left/from-right）、考试折叠改 `grid-template-rows:0fr→1fr`、主题切换 View Transitions 软边径向墨染（初版硬边圆形扩散已改良；不支持时回退 580ms 全页颜色过渡）、Tab 胶囊墨色反白。
- 图表换肤：雷达平涂 14% 填充、折线 2.2px + 悬停光环；引擎/断线/token 机制零改动。科目色与层次色换降饱和编辑级色板。
- 图标：emoji 全部替换为内联 SVG（品牌/主题/折叠箭头/空状态）。

**P5 回归**：

- `node test/unit-check.js` → 54 项全部通过 ✅（含 DOM id 交叉核对）
- `node test/smoke-test.js` → 全流程全部通过 ✅（DOM 桩下新 API 全部安全降级）
- 真实浏览器（Chromium 内核）实测：深浅双主题、示例数据首屏、指标卡悬停 3D/高光、图表视图、考试卡折叠均正常；预览图存 `docs/redesign-preview-light.png` / `redesign-preview-dark.png`。

**已知边界**：主题墨染依赖 View Transitions + CSS `@property`（Chrome/Edge；不支持时退回 580ms 全页颜色过渡）；3D 交互在触屏与 reduced-motion 下自动关闭，功能不受影响。