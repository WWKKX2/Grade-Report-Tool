# 项目状态 · STATUS

> 快照日期：2027-01-02 · 维护约定：每次功能/视觉/结构变更后更新本文件。

## 1. 一句话定位

面向新高一 / 高二 / 高三学生的**单机本地成绩报告工具**：六科录入、雷达图、趋势折线、统计口径、院校层次参考。双击 HTML 即用，数据不出本机。

## 2. 当前形态

| 项 | 状态 |
|---|---|
| 主程序 | `index.html` 单文件，**6,699 行 / 330.8 KB**（338,739 字节），HTML + CSS + JS 全内联 |
| 桌面版 | `GradeReport.exe`（约 7.4 MB，7,770,624 字节）：Go 静态二进制 + `//go:embed` 内嵌 `index.html` + WebView2 独立窗口，仿 macOS 标题栏（写法沿用 WKX2's MBTI 的 `pack`）；桌面端数据目录 `%LOCALAPPDATA%\GradeReportTool\WebView2`（固定本地端口 `127.0.0.1:47391` 保证 localStorage 同源） |
| 依赖 | 网页版 **零**（无 CDN、无 fetch、无 ES Module、无构建；`file://` 直开）；exe 需系统 WebView2 Runtime |
| 持久化 | `localStorage['hs-grade-report-v1']` + JSON 导出/导入；禁用存储时降级内存态并顶部警告 |
| 主题 | 跟随系统 + 手动三档（auto/light/dark），图表随主题实时重绘；换肤为软边径向「墨染晕开」（860ms；降级 580ms 颜色过渡） |
| 作者主页 | `https://github.com/WWKKX2`（顶部 GitHub 图标 / 页脚「GitHub 主页 ↗」/ 设置「关于这个工具」；exe 内点击交系统默认浏览器） |
| 响应式 | 桌面 / 平板（≤900px）/ 手机（≤560px） |
| 视觉 | **INK & ULTRAMARINE**（2026-12-31 重设计落地），见 [DESIGN-LANGUAGE.md](DESIGN-LANGUAGE.md) |
| 版本 | `1.2.0`（2027-01-02 发布 GitHub Release `v1.2.0`，附件 `GradeReport.exe`：新增第 8 视图「长卷」并升级为默认主页、融合概览核心；上一版 `v1.1.0` 为 2026-12-31 的 INK & ULTRAMARINE 重设计 + 立体沙盘 + 报告图片导出 + 桌面外壳首发） |

## 3. 功能清单

- **概览**：报告封面（超大总分平均 + 最近完整考试）、五张 3D 指标卡、院校层次参考（区间色带 + 分位游标）、雷达图、单科平均条形、趋势折线、最近考试速览
- **录入**：考试信息 + 六科分数 tile，实时「已录 N/6 科」与总分预览，失焦校验，Enter 跳格/保存，编辑回填
- **成绩**：按考试（折叠卡）/ 按科目（明细表 + 与平均差）双视角
- **图表**：雷达三数据源 + 平均对照开关；折线科目 chip 筛选 + 原始分/得分率切换 + 悬停全科目面板
- **统计**：单科平均（含不完整考试已录科目）、总分平均（仅完整考试）、口径说明
- **立体**（第 7 视图 · 3D 数据沙盘，零依赖 Canvas 2D 自研透视投影）：顶部四张读数卡（六科平均得分率 / 最强科目 / 最弱科目 / 总分平均·层次参考）+ 三场景切换 —— **六科均分柱阵**（柱高 = 平均得分率，柱顶读数 = 平均分 + 得分率，无数据画虚线空位）、**总分塔阵**（每考一塔，塔高 = 总分 ÷ 满分，塔色 = 院校层次色，未录满画虚线空盒）、**层次阶梯**（等升台阶，宽 = 分数区间，群青游标悬于阶梯上方、虚线引线落点 = 当前定位）；拖动环绕、悬停 / 点按读数、双击或「复位视角」回默认机位
- **长卷（默认主页 · 滚动叙事，`data-view="scroll"`）**：应用默认落地页（boot / 导入 / 载入示例 / 清空后均回长卷，顶栏顺序「长卷 / 概览 / …」）。顶栏 2px 全局阅读进度线 `#readBar` + 章节渐显。**卷首即成绩主页**：左栏标题「把成绩，/ 铺成一条长卷。」+ 主操作（录入考试成绩 / 导出报告图片 / 查看图表，无数据时改「载入示例数据」）+ 六科 chips + 四枚章节胶囊；右栏「Overview · 成绩概览」`.scm-card` 成绩卡：总分平均 600.3 / 750、层次 chip + 距下一档 9.7 分、2×2 数据格（最近完整 640 / 最强科目 物理 85.2/100 / 平均班排 11.6 / 平均年排 111.7）、共 7 次 · 六科齐全 6 次 + 日期跨度。**01 成长山景** `#pxSec`（300svh，移动 260svh）→ sticky `#pxPin`，四层纸面山脊（系数 64 / 128 / 212 / 300px，移动 ×0.55）+ 网格线 + 平涂群青太阳 + 雾带 / 飞鸟 + 标题 / 数据块（HUD 与滚动提示隐藏）；公式 `e2=(p-0.5)*2; y=-e2*k`；新增**三张随滚动展开的海拔便笺** `#pxNotes`：山脚（近处 · 过去历程）`+66 分 / 首考 574 → 最近 640` + 全部完整考试总分折线逐段描出、山腰（中间 · 最近状态）`640 / 750` + 层次 chip + 六科数据色柱状、远峰（远山 · 未来展望）`9.7 分·距下一档` + 目标 610 进度条 + 最高峰 顶尖 985 660；三卡按滚动进度 0.04–0.28 / 0.29–0.54 / 0.55–0.80 错峰上浮、群青顶线铺开、焦点卡描边；手机端太阳随便笺升起沉入山后。**02 成绩回望** 全屏沉浸舞台：全出血 `.snap-shell` 无圆角 + 顶部 2px 群青进度线（`.is-live` 铺满）+ `.snap-stage`（`scroll-snap-type:y mandatory`、高 `calc(100svh - pin-top)`）+ 右侧圆点：最近一次（深色 640 + 560 六科大雷达）/ 最高一次（米纸色 640、较平均 +39.7 + 560 大雷达）/ 成长跨度（群青色 +66 分、640×340 平滑成长曲线随切页重播 + 完整 6 次 / 最高 640 / 最低 562）/ 下一站（深色、距下一档 9.7 分、七档 Tier Ladder 当前 / 下一档高亮、去录入 / 继续往下）；切页文案与视觉列错峰入场、大雷达重播生长、图例移动端单行；无完整成绩给空态。**03 六科分析** `#scrollGlance`：复用概览雷达（`scrollRadarCanvas`，最近完整群青实线 + 六科平均灰虚线，2 项图例）与单科平均条（6 条）+ 注脚「最强 物理 85.2 / 100 · 待补强 语文 111.1 / 150 · 缺考不补 0」。**04 历次考试** `#scrollGallery`（全宽出血 `--sbw`；sticky 舞台，垂直行程换算 `translate3d(-p*hsMax)`；7 张考试卡，HUD 编号 / `/ 07` / 进度线；点「成绩详情 ↗」切到成绩并展开定位）。≤760px / reduced-motion / 空数据时 `is-fallback` 原生横向吸附横滑；空数据卷首、速览、三块叙事与三张便笺均给空态与入口；章节头加发丝尾线与「展开四页回望 ↓」衔接按钮。**界面可见文案统一为成绩报告语汇，不出现视差滚动 / 滚动吸附 / 横向滚动 / HUD 读数 / 滚动机制说明等设计术语**
- **导出报告图片**（§10.5，纯 Canvas 离屏海报）：概览 hero 与 设置「数据管理」两个入口 → 预览弹窗（`2160 × 2920` PNG 缩略预览 + 「浅色纸面 / 深色图纸」实时切换）→「下载 PNG」保存 `成绩报告-YYYY-MM-DD.png`。海报自上而下：品牌栏（墨色圆角方 + 纸色四角星 + 生成日期 + 本机离线声明）→ 总分平均封面（128px 大数字 + 最近完整考试 + 最高/最低）→ 选科 chips → 院校层次参考卡（层次色点 + 距下一档差额 + 层次色带 + 群青游标 + 刻度）→ 六科雷达 + 单科平均双栏卡 → 总分走势折线卡 → 免责页脚；浅 / 深两套固定色板与 CSS 变量一一对应，平涂哑光 + 发丝线，无渐变；空数据给占位空态
- **设置**：选科（改选科弹窗列影响）、自定义满分、层次区间编辑器、导出 / 导入 / 示例 / 清空、导出报告图片
- **主题切换**：跟随系统 / 浅色 / 深色三档；换肤以主题按钮为圆心，View Transitions + `@property --vt-r` 驱动径向渐变 mask 软边揭示（实心区 78% + 窄渐隐带，860ms 慢起—加速—长尾收束，半径终值按按钮到最远屏幕角实时计算）；解算结果不变（如 跟随系统[浅]→浅色）时不播放动画；不支持 View Transitions / `@property` 的浏览器退回 580ms 全页颜色过渡（`html.theme-fading`）
- **作者主页**：`https://github.com/WWKKX2` 三个入口（顶部 GitHub 图标按钮 / 页脚「GitHub 主页 ↗」/ 设置「关于这个工具」内链）；exe 宿主内点击经 `__wbWinCmd('open:…')` 交给 `pack/titlebar.go` `openExternal` 用系统默认浏览器打开（仅 http/https）

**核心数据规则**（不可破坏）：缺考 = key 不存在（≠ 0 分）；不完整考试计入单科平均、不计入总分平均；完整考试以当前选科六科为准；折线缺考断线不补 0。

## 4. 代码结构（index.html 内联脚本分节）

| 节 | 内容 |
|---|---|
| 1–5 | 常量字典 / 小工具 / 状态持久化 / **统计内核（纯函数）** / 层次映射 |
| 6 | 缓动 + 自研 Canvas 图表引擎（drawRadar / drawLines，token 作废旧动画） |
| 7 | Toast / 弹窗 / 主题（墨染晕开：View Transitions 软边径向 mask + `@property --vt-r` 半径动画；`themeResolved` 解算；降级 `html.theme-fading` 颜色过渡）/ 视图切换（方向感知） |
| 8–9 | 图表数据装配 / 视图状态与渲染 |
| 10–11 | 示例数据 / 导入导出 / 选科与区间编辑 |
| **10.5** | **成绩报告图片导出**：纯 Canvas 离屏海报 `renderReportPoster`（逻辑稿 1080×1460 × `REPORT_SCALE=2` → 2160×2920；品牌栏 / 总分平均封面 / 选科 chips / 层次色带 / 六科雷达 / 单科平均 / 总分走势 / 页脚；浅深两套 `reportPalette`）；预览弹窗 `openReportExport` + 纸面风格切换 `setReportPreviewTheme` + 下载 `downloadReportImage`（`toBlob → saveReportBlob`，降级 `toDataURL`） |
| **11.5** | **指针 FX 引擎**：3D 倾斜 + 掠射高光 + 磁性按钮 + 数字 count-up（按需 rAF，静止即停） |
| **11.6** | **立体沙盘引擎**：Canvas 2D 3D 投影（`vp` 轻透视 D=26 / 满高形体自动拟合视野 / 背面剔除 + 画家排序 / 平行光分面明暗 / 纸面投影 / 屏幕凸包拾取 `solidPick`）、三场景装配（`buildSolidSubjects` / `buildSolidExams` / `buildSolidTiers`）、读数卡 `solidStatsHtml`、拖动环绕 `initSolid`（rAF 仅过渡期运行） |
| **11.7** | **滚动叙事引擎**：`SCROLL_FX` 状态 + `scrollModel`（复用 `sortedExams / examTotal / matchTier / nextTier / totalStats / uiState.tierBasis`）+ `renderScrollView`（顺序 `renderScrollCover → renderScrollParallax → renderScrollSnap → renderScrollGlance → 画廊`，重置 `snapIdx=-1`）/ `renderScrollCover`（卷首成绩卡 + 六科 chips + 动态 CTA）/ `renderScrollParallax` + `pxNotesHtml / pxNoteTrendSvg / pxSubjectBarsHtml`（三张海拔便笺：过去趋势折线 / 最近六科柱 / 远峰目标进度，空数据也给三张占位）/ `renderScrollGlance`（复用 `radarSetFromExam / radarSetFromAvg / buildRadarData / renderAvgList / setChart / rankStats / bestSubject`）/ `scrollSnapRadarSets / scrollLegendHtml / slSmoothBody / scrollGrowthSvg / scrollTierLadderHtml`（两套大雷达数据、短图例、成长曲线、七档层次阶梯）/ `scrollSnapActivate`（切页 `.is-active` + 圆点 + 重播大雷达，`palette` 支持 `opts.tone`、`drawRadar` 支持 `opts.big/compact`、`chartHeight` 对 `.radar-big` 返回 240–560）/ `scrollMeasure`（缓存布局，算 `--pin-top` / `--sbw`、`pxScroll`、便笺区间与折线、`hsMax` 与舞台高度、降级判定 `winW<=760 || fxReduced() || empty`）/ `scrollUpdate`（单一 rAF 内更新进度线、视差层、三便笺、圆点、横向位移与进度）/ `scrollDocTop` + `scrollJumpTo` / `scrollSnapGo` / `scrollOpenExam` / `scrollInit`（passive scroll / resize / fonts.ready / ResizeObserver / IntersectionObserver（`#snapShell` 加 `.is-live` 并激活当前页），全部设防兼容 smoke DOM 桩） |
| 12–13 | 事件绑定 / boot |

> ⚠ 单测按注释标记**独立抽取第 1–5 节**执行：该段必须保持自包含，只允许改颜色常量，不得引入外部依赖。
>
> 桌面外壳单独位于 `pack/`（不参与网页端测试）：`main.go`（单实例互斥体 / 固定端口本地静态服务 / WebView2 选项 / 崩溃落盘）、`titlebar.go`（子类化窗口：去原生标题栏、WM_GETMINMAXINFO 工作区最大化、Win11 圆角、`__wbWinCmd` 窗口命令，以及 `open:<url>` 外链经 `openExternal` 交系统默认浏览器）、`titlebar_inject.js`（注入标题栏 DOM/CSS/JS，取页面 CSS 变量随深浅主题换色，平涂 + 发丝线底边，隐藏根滚动条，`.topbar` 同步下移 38px）、`winres/`（图标 256 PNG + 版本信息 + manifest）。

## 5. 质量状态（2027-01-02 实测）

- `node test/unit-check.js`：**57 项全部通过 ✅**（语法 / 统计内核 / 层次边界 / DOM id 交叉核对（86 个引用 id）/ 示例数据）
- `node test/smoke-test.js`：**138 项断言全部通过 ✅**（DOM 桩跑通录入/编辑/删除/选科/导入/导出/主题/清空；boot 落在长卷主页 + 载入示例回长卷；含 **[3b] 立体视图**（20 项断言 + 4 次场景渲染）、**[3b2] 长卷视图**（首页融合 + 六科分析 + 视差海拔便笺三段 / 滚动区间 / +66 / 折线 / 六科柱 / 9.7 / 最高峰 + 两个大雷达画布与短图例 + 成长曲线 + 七档层次阶梯当前 / 下一档 + 4 页 4 圆点 + 横向 7 卡 + 空态含三张便笺占位 + 报告语汇回归断言：静态与动态长卷 HTML 不出现滚动设计术语）、**[3c] 报告海报导出**（2160×2920、深浅两版、弹窗 / 切换 / 回退下载 / 空态）、作者主页链接、`themeResolved()`、`cycleTheme()` 降级）
- 真实浏览器（无头 Chromium CDP，2027-01-02 长卷专项）：
  - **桌面 1440×900（浅 / 深色）**：`--pin-top = 64px`；视差 `p=0` 层位移为 0，`p=20%` HUD 读数 `远 38 · 中 77 · 近 127 · 前 180 px`，`p=50%` 回中，`p=80%` 反向；吸附圆点 1–4 点击后 `scrollTop = 0 / 760 / 1520 / 2280`，四页深浅米纸群青配色与文字截屏核对；横向 7 卡、`track.scrollWidth = 3524`、`clientWidth = 1440`、`max = 2084`、`gallery.offsetHeight = 2920`，`0 / 50% / 100%` 位移 `0 / -1042.5 / -2084`、HUD 编号 `01 → 04 → 07`、进度条 `0 → 1`；点卡片「成绩详情 ↗」切到成绩视图并展开定位对应考试（1 张展开）；章节链接 / 吸附页 CTA 跳转后 `hsAnchor` 顶边 `78.4px`（pin 64 + 14 留白）；横向溢出 `0`；截图核对浅色视差、深色视差、吸附头、横向画廊。
  - **移动端 390×844**：`--pin-top = 110px`；横向 `.hscroll.is-fallback`，轨道原生横滑（`trackScrollWidth 2343 / clientWidth 374`，卡片 320×430），snap 舞台 700px、四页 `scrollWidth = clientWidth = 360`，页面 `documentElement / body` 横向溢出均为 `0`；4 个 `.scroll-reveal` 全部入场；视差太阳移到山脊后、隐藏云带与太阳轨道线、统计落在纯色天空；章节链接跳转 `snapAnchor` 顶边 = 124px（110 + 14）精确。
  - **reduced-motion**：`html` 无 `scroll-fx`，视差区高 720px 且 `#pxPin` 为 relative，画廊 `is-fallback`、轨道 `overflow-x:auto`，封面可见；**空数据**：三块空态 / 0 卡片 / 0 圆点 / 无横向溢出。
  - **主页融合专项（2027-01-02 晚，`cdp_home_check.py`）**：全新配置首次打开落在 `scroll`（tab「长卷」），空数据卷首 / 速览占位正常；点卷首「载入示例数据」后卷首 `600.3 / 750`、`中上 211 / 强一本`、最近完整 640、最强 物理 85.2/100、班排 11.6、年排 111.7、CTA「录入 / 导出 / 查看图表」；桌面 1440×900 卷首 `1140×446`，速览两卡 `595×434 / 527×434` 等高，章节胶囊跳 `glanceAnchor` 顶边 `78.1px`（64+14），雷达画布 545×300 已绘制（非透明采样 222），2 项图例 / 6 条平均 / 注脚完整；卷首「录入考试成绩」切到 `input` 正常；深浅两色截屏核对；移动 390×844 卷首 `362×766`（空）/ `362×821`（有数据），速览 `362×406 / 362×451` 单列，`glanceAnchor.top = 124px`，雷达 324×252，`overflowX = 0`。
  - `shot.py --only desktop`：`scriptSyntax / markupIntegrity PASS，consoleErrors 0，brokenImages 0`。
  - **滚动升级专项（2027-01-02，`cdp_scroll_upgrade_check.py` / `cdp_scroll_upgrade_final.py`）**：① **视差三便笺**：桌面 1440×900 `#pxSec` 300svh = 2700px、pin 836px；`p=.94` 标题 `x204 y103 w455`（右缘 659）、远峰卡 `x689 y173 w331 h172`、太阳 `x1049 y149 w180`，三卡 + 太阳 + 标题 + HUD 互不重叠；三卡随 0.04–0.28 / 0.29–0.54 / 0.55–0.80 依次出现；1024×768（pin 984×704）、1150×800、901×700、768×800（三列，底 784 < pin 底 800）在 5 个滚动点均无重叠、无入场裁切、`overflowX=0`。② **全屏吸附**：桌面舞台 1440×836，大雷达两枚 560×560 已绘制（采样 799），成长曲线 640×340，Tier Ladder 7 行（当前 中上 211 `现在 · 600.3` / 下一档 中游 985 `下一站 +9.7`）；1024 舞台 1024×704、大雷达 516×516。③ **移动 390×844**：视差三卡底 830 < pin 底 844，太阳 `p=.10` 透明度 .333、`p=.20` 起为 0；吸附舞台 390×734，大雷达 320×320、`compact` 六轴标签完整（语文 77.3% … 物理 90.0%），图例「最近完整考试 / 六科平均」单行高 23px；点圆点 3 → `scrollTop = 1468 = 2 × 734`、页与圆点同步第 3 页。④ **reduced-motion**：`html` 无 `scroll-fx`、`#pxSec` 高 720px、三卡透明度 1、吸附 `.is-live` 文案与视觉列透明度 1；手机降级 `#pxPin` 高 920px、标题底 424、三卡 640–1034 顺序排开、太阳隐藏、`overflowX=0`。⑤ **空数据**：三卡占位文案 / 6 根虚线柱 / `当前 · —`（p=.62 时第三卡正在淡入 .59）、吸附空态块高 322px、`overflowX=0`；无异常。`shot.py --only desktop`：STATUS OK / `scriptSyntax / markupIntegrity PASS`、`consoleErrors 0`、`brokenImages 0`（doc 1440×5209）。
  - **文案去术语化专项（2027-01-02，`cdp_copy_check.py`）**：桌面 1440×900 浅色 P94、深色吸附第 1 页、移动 390×844（P94 + 吸附第 1 页）与平板 1024×768 P94 实时读取 `#v-scroll` `innerText`，26 个滚动设计术语命中数全部为 `0`；`#pxHud` 计算样式 `display:none`，`px-hint` 隐藏；四枚章节胶囊 / 章节标题 / 空态 / 圆点页脚全部改为成绩报告语汇；移动与桌面 `overflowX = 0`，1024 三张便笺互不重叠且全部位于 pin 内；`shot.py --only desktop`：STATUS OK / `scriptSyntax / markupIntegrity PASS`、`consoleErrors 0`、`brokenImages 0`（doc 1440×5231）。
- 预览图：`docs/scroll-preview-light.png`（浅色成长山景 P94 三张海拔便笺，785,262 字节）/ `docs/scroll-preview-dark.png`（深色成绩回望第 1 页 560 大雷达，574,510 字节）；`docs/redesign-preview-light.png` / `docs/redesign-preview-dark.png`（重设计）；`docs/solid-preview-light.png` / `docs/solid-preview-dark.png`（立体沙盘）；`docs/report-preview-light.png` / `docs/report-preview-dark.png`（报告海报实际输出）
- **桌面版构建**：2027-01-02 视差后山抬高后 `build.bat --nopause` 重新执行通过，产物 `GradeReport.exe` **7,770,624 字节（约 7.4 MB）**，`pack\dist\index.html` 与根 `index.html` SHA-256 一致（`632CC97A5F123D6509A7CE8BC48819A0C261CC63B4656E0D140A73929558F8FB`）；exe SHA-256 `0BB2990E97AF65C401933E1A3CBF2EDF5B935669F6B623EF5FCD21D7A76E00C5`；历史构建记录：文案清理版 7,770,624 字节 / `999118F8…`，滚动升级版 7,771,648 字节，长卷融合主页版 7,737,344 字节，加入长卷首版 7,726,592 字节，v1.1.0 发布时为 7,660,544 字节。
- **桌面版实测**：① 真实交互桌面从副本启动，`%LOCALAPPDATA%\GradeReportTool\app.log` 记录 WebView2 窗口创建 → 标题栏已安装（仿 macOS，圆角=SetWindowRgn）→ 导航 `http://127.0.0.1:47391/index.html` → 标题栏 sync active=true / 失焦 active=false ✔；② 注入脚本在 Chromium 中按 document-start 注入核对：标题栏 38px、平涂底色取 `--bg`（浅 `rgb(243,241,234)` / 深 `rgb(10,10,13)`）、`backdrop-filter: none`、发丝线底边、body 顶部让位 38px、`.topbar` sticky top 38px、根滚动条宽 0、标题居中误差 0px、失焦圆点变灰、零报错 ✔（本次长卷重建后未重新做真实桌面会话人工验收；长卷在 exe 下 `--pin-top` 已按「顶栏高 + 38」逻辑适配，待桌面会话确认）

## 6. 文件清单

```
.
├── index.html                  # 主程序（双击即用）
├── GradeReport.exe             # Windows 单文件桌面版（Go + WebView2）
├── build.bat                   # 一键构建 exe
├── pack/                       # Go 桌面外壳
│   ├── main.go / titlebar.go / titlebar_inject.js / go.mod / go.sum
│   ├── winres/                 # winres.json / manifest.xml / icon-256.png / 生成的 rsrc_*.syso
│   └── dist/index.html         # 构建时同步（gitignore）
├── README.md
├── LICENSE                     # MIT
├── package.json                # 仅挂测试脚本，无第三方依赖
├── data/sample-data.json       # 7 次考试示例（含 1 次不完整）
├── docs/
│   ├── STATUS.md               # 本文件 · 项目状态
│   ├── DESIGN-LANGUAGE.md      # 设计语言 · 概念 · 理念
│   ├── DESIGN.md               # 技术设计文档（数据/模块/图表/边界/验证）
│   ├── REDESIGN.md             # 2026-12-31 视觉重设计方案与实施记录
│   ├── redesign-preview-*.png  # 重设计深浅两版预览
│   ├── solid-preview-*.png     # 立体沙盘深浅两版预览
│   ├── scroll-preview-*.png    # 长卷主页：浅色视差三便笺 / 深色全屏吸附大雷达预览
│   └── report-preview-*.png    # 报告海报深浅两版实际输出
└── test/
    ├── unit-check.js
    └── smoke-test.js
```

## 7. Git 状态

- 本地 `main` 已与 `origin/main` 同步、工作区干净；`v1.2.0` 提交覆盖第 8 视图「长卷」（默认主页 + 融合概览卷首 / 03 六科分析 / 视差三便笺 + 全屏吸附大雷达 / 成长曲线 / 层次阶梯、界面文案去滚动术语化）、`test/smoke-test.js`（138 项）、`README.md` / `docs/STATUS.md` / `docs/DESIGN.md` / `docs/DESIGN-LANGUAGE.md`、`docs/scroll-preview-*.png`，以及重建后的 `GradeReport.exe`（7,770,624 字节，版本资源 1.2.0）。
- 历史提交：`04be546 release: v1.1.0`（版本对齐 + Release 附件）、`b072e37` INK & ULTRAMARINE 视觉重设计、立体 · 数据沙盘（第 7 视图）、成绩报告图片导出、主题切换「墨染晕开」与作者主页链接、Windows 单文件 exe（`pack/` + `build.bat` + `GradeReport.exe`）。
- `.gitignore` 覆盖：`pack/dist/`（构建时由根 `index.html` 同步）、`pack/winres/rsrc_*.syso`（go-winres 生成物，已提交的 `pack/rsrc_windows_amd64.syso` 为无 go-winres 时的回退资源）、exe 同级「启动失败-*.txt」、成绩备份 JSON、日志与编辑器噪声。
- `.gitattributes`：文本统一 `text=auto`，`*.bat` 固定 CRLF，`*.png` / `*.exe` / `*.syso` 标记 binary。

## 8. 已知边界

- 主题切换「墨染晕开」依赖 View Transitions + CSS `@property`（Chrome / Edge 等 Chromium 内核，exe 的 WebView2 同源支持）；Firefox 等不支持时退回 580ms 全页颜色过渡（`html.theme-fading`），不再瞬间硬切；`prefers-reduced-motion` 下直接切换无动画；解算结果不变的切换（如 跟随系统[浅]→浅色）不播放动画。
- 作者主页链接在 exe 内点击经 `__wbWinCmd('open:…')` → `pack/titlebar.go` `openExternal`（仅 http/https，`rundll32 url.dll,FileProtocolHandler`）交系统默认浏览器打开；已在 Chromium 中模拟 `data-mac="1"` + `__wbWinCmd` 验证拦截命令，未在真实桌面会话人工点击验收。
- 3D 倾斜 / 磁性按钮仅 `(pointer:fine)` 且非 `prefers-reduced-motion` 启用；触屏与键盘路径零影响。
- 立体沙盘为 Canvas 2D 自研轻透视投影（D=26），非 WebGL；环绕只改视角不改数据，`prefers-reduced-motion` 下复位瞬切；悬停拾取为屏幕凸包由近及远，拖动期间抑制读数。
- localStorage 绑定「同机 + 同浏览器 + 同文件路径」；隐私模式降级内存态。
- 长卷滚动叙事：桌面才启用视差位移、吸附舞台与 sticky 横向画廊；`≤760px`、`prefers-reduced-motion` 或空数据时横向画廊降级原生 `overflow-x:auto` + `scroll-snap-type:x mandatory` 横滑，视差与吸附关闭位移 / 直接阅读。滚动吸附舞台是独立嵌套滚动容器（`scroll-snap-type:y mandatory`），滚到底后自然回到页面滚动；横向画廊换算不劫持滚轮，只读页面滚动位置。视差三便笺在 `901–1180px` 使用单独排版、`≤900px` 三列、`≤760px` 纵向堆叠；入场位移按视口取 28 / 20 / 10px，避免底部便笺被 `overflow:clip` 裁切；手机端太阳随 `pp` 0.02→0.14 沉入山后并以 `.95` 卡片底色保证可读；reduced-motion 手机端 `#pxPin` 加高至 920px 并隐藏太阳。
- 长卷锚点跳转按 `offsetTop` 链计算（不按 `getBoundingClientRect`），避免滚动显影元素 26px 入场位移导致落点偏移；已在桌面 / 移动端实测落点 = `pin-top + 14px`。横向画廊 `hsMax` 依赖字体与视口宽度，`scrollMeasure` 在 `fonts.ready`、`resize` 与 `ResizeObserver` 时重算；sticky 祖先链避免 `overflow:hidden/auto`（仅用 `overflow:clip`）。
- 桌面版 exe：数据在 `%LOCALAPPDATA%\GradeReportTool\WebView2`，与浏览器直开那份 localStorage 互相独立（用导出 / 导入 JSON 互通）；本地端口固定 `47391`，被占时顺延（本次会话不与历史数据同源）；exe 需在交互式桌面会话中启动（从无桌面会话 / 服务里启动 WebView2 初始化会失败，程序会在 exe 同级落盘「启动失败-请把此文件发给开发者.txt」并弹窗）；`build.bat` 为 UTF-8 + CRLF 编码。
- 报告图片导出为纯 Canvas 离屏排版（不截 DOM），固定输出 2x PNG `2160 × 2920`（单张约 0.6 MB）；无数据时导出占位空态海报；若浏览器缺 `toBlob` 或下载被拦则退回 `toDataURL` 并 toast 提示可右键预览图另存；exe 内 WebView2 的下载路径未做真机人工验收（同源 Chromium 已实测下载成功）。
- 院校层次参考为总分区间机械映射，**不能作为志愿填报依据**（界面常驻声明）。

## 9. 变更日志

| 日期 | 变更 |
|---|---|
| 2027-01-02 | **v1.2.0 发布**：版本号 1.1.0 → 1.2.0（package.json / winres 资源 / exe 版本信息同步），`build.bat` 重建 `GradeReport.exe`（7,770,624 字节，内嵌 6,699 行 `index.html`），打 tag `v1.2.0` 并把 exe 作为 GitHub Release 附件发布；同步 README 中过时的行数 / 体积与版本号引用 |
| 2027-01-02 | **成长山景后山抬高**：将 `.px-far` 主/副山脊整体抬高约 130–140（主峰 `282 → 150`、次峰 `346 → 212` 等），`.px-mid` 曲线脊抬高 150（主峰 `366 → 216`、`422 → 272` 等并同步装饰发丝线），`.px-near` 山脊抬高 140（主峰 `440 → 300` 并同步发丝线）；前景 `.px-front` 保持原位。桌面 1440×900 视差 `p=0 / 42% / 62% / 94%` 浅色、深色及移动 390×844、平板 1024×768、reduced-motion 实测：后山在卡片与标题之间形成连续层次，收尾帧不再只剩大片前景黑块，无横向溢出；三张便笺与标题/太阳无重叠。同步重拍浅色预览图（785,262 字节），`smoke-test.js` 138 项 / `unit-check.js` 57 项 / `shot.py` 全绿；重建 `GradeReport.exe` 7,770,624 字节（SHA-256 `0BB2990E…`），`pack\dist\index.html` 哈希一致。 |
| 2027-01-02 | **长卷界面文案去滚动术语化**：① 面向用户的滚动设计术语 / 机制说明全部替换为成绩报告语汇——章节胶囊改为「01 山景 · 成长轨迹 / 02 回望 · 成绩节点 / 03 六科 · 均衡分析 / 04 历程 · 每次考试」，章节头 eyebrow 改为 `01 · GROWTH · 成长山景` / `02 · HIGHLIGHTS · 成绩回望` / `03 · SUBJECTS · 六科分析` / `04 · ARCHIVE · 历次考试`；`PARALLAX` / `Scroll Snap` / `Home Slice` / `Horizontal Scroll` / `Tier Ladder` / `First → Latest` / `Home · 主页` / `scroll → translateX` 等英文标签与「视差读数」「继续滚」「全屏沉浸舞台」「横向画廊」「吸附舞台」等说明全部移除或改写；② 右上「视差读数」HUD 与「继续往下滚」提示隐藏（CSS `display:none`，DOM/JS 保留不报错），`#pxHud` 留空避免可读文本残留；③ 卷首 / 空态 / 吸附页脚 / 卷尾统一改写，页脚翻页提示改为「下一页 · 最高一次 / 成长跨度 / 下一站」「接下来 · 历次考试」；④ `smoke-test.js` 新增报告语汇回归断言（静态与动态长卷 HTML 共检查 26 个禁用术语）并更新 `Overview · 成绩概览` / 新空态文案，共 **138 项全绿**；unit 57 项 / 86 引用 id；`cdp_copy_check.py` 桌面浅色 P94、深色吸附、移动 390、平板 1024 实测术语命中 0、HUD 隐藏、无重叠、`overflowX=0`；重拍预览图，重建 `GradeReport.exe` **7,770,624 字节**（SHA-256 `999118F8…`）、`pack\dist\index.html` 哈希一致；同步 README / STATUS / DESIGN / DESIGN-LANGUAGE。 |
| 2027-01-02 | **滚动叙事升级（视差成绩便笺 + 全屏吸附舞台）**：① **01 视差**：`#pxSec` 300svh / 移动 260svh，新增三张随滚动分段展开的 `.px-note`——山脚（过去历程：+66 分、首考 574→最近 640、全部完整考试折线逐段描出）、山腰（最近状态：640/750、层次、六科数据色柱）、远峰（未来展望：距下一档 9.7 分、目标 610 进度条、最高峰 顶尖 985 660），群青顶线 `--cp`、焦点描边、空数据占位；太阳与远峰卡 901–1180px 独立排版、手机端太阳随便笺升起沉入山后。② **02 吸附**：`.snap-shell` 全出血无圆角 + 顶部 2px 群青进度线（`.is-live`），舞台 `calc(100svh - pin-top)` 全屏；页 1/2 改为 560×560 大雷达（`opts.big` / `compact` 手机标签、`opts.tone` 深 / 米纸、短图例单行）、页 3 新增 640×340 成长曲线（切页重播 `slDraw`）、页 4 新增七档 Tier Ladder（当前 / 下一档高亮）；`scrollSnapActivate` 切页错峰入场 + 重播雷达；章节头加发丝尾线与「进入全屏回望 ↓」。③ 同步 smoke（137 项断言）、unit（86 引用 id）、预览图（浅色视差 P94 / 深色吸附第 1 页）、README / STATUS / DESIGN / DESIGN-LANGUAGE；重建 `GradeReport.exe` 7,771,648 字节、`pack\dist\index.html` 哈希一致；无头 Chromium 实测桌面 1440 / 平板 1024·1150·901·768 / 移动 390 / reduced-motion / 空数据全部通过。 |
| 2027-01-02 | **长卷升级为默认主页并融合概览内容**：① 默认视图 / 未知视图 fallback / 导航顺序（长卷居首）/ boot / 导入 / 载入示例 / 清空回调统一改为长卷；② 卷首重做为两栏成绩主页：左栏标题两行 + 主操作（录入 / 导出 / 图表，无数据时载入示例）+ 六科 chips + 四枚章节胶囊，右栏「Home · 主页」`.scm-card` 成绩卡（总分平均 600.3/750、层次 chip + 距下一档差额、2×2 最近完整 640 / 最强科目 物理 / 平均班排 11.6 / 平均年排 111.7、共 7 次 · 完整 6 次 + 日期跨度），空数据保留完整结构占位；③ 新增 **03 六科速览**（`#glanceAnchor` / `#scrollGlance`）：复用概览雷达（`scrollRadarCanvas`，最近完整群青实线 + 六科平均灰虚线，2 项图例，随主题重绘）+ 单科平均 6 条 + 最强 / 待补强注脚，章节顺延为 01 视差 / 02 吸附 / 03 六科速览 / 04 横向；④ smoke 新增 boot 落地、卷首数据格、CTA / chips、六科速览与空态断言，unit-check 84 个引用 id；无头 Chromium 实测桌面浅 / 深色、移动 390×844、空数据、锚点落点 78.1 / 124px、横向溢出 0、雷达已绘制，`shot.py` 静态自检零报错；同步 README / STATUS / DESIGN / DESIGN-LANGUAGE 与 `docs/scroll-preview-*.png`，重建 `GradeReport.exe` 7,737,344 字节 |
| 2027-01-02 | **新增第 8 视图「长卷」滚动叙事**：参考 scroll-motion-web 技能与 Scroll Lab 六种滚动语法，在 INK & ULTRAMARINE 体系内落地 ① 顶部 2px 全局阅读进度线 + 章节渐显、② 01 视差滚动（四层纸面山脊系数 64/128/212/300px + 网格 + 群青太阳 + 雾带飞鸟 + 标题 / HUD，移动 ×0.55）、③ 02 滚动吸附（四页：最近一次 / 最高一次 / 成长跨度 / 下一站，圆点直达 + 空态）、④ 03 横向滚动（7 场考试卡片随垂直行程 `translateX`，末张 accent + 进度线 + 点击详情跳成绩）、卷首统计与卷尾出口；桌面 / 移动端 / reduced-motion / 空数据全部实测，`smoke-test.js` 新增 [3b2] 10 项断言与空态断言，同步 README / STATUS / DESIGN / DESIGN-LANGUAGE 与 `docs/scroll-preview-*.png`，重建 `GradeReport.exe` |
| 2026-12-31 | **v1.1.0 发布**：版本号 1.0.0 → 1.1.0（package.json / winres 资源 / exe 版本信息同步），`build.bat` 重建 `GradeReport.exe`（7,660,544 字节），打 tag `v1.1.0` 并把 exe 作为 GitHub Release 附件发布 |
| 2026-12-31 | **主题切换动效重做 + 作者主页链接**：① 换肤从 0.55s 硬边 `clip-path circle` + `--ease-soft` 改为「墨染晕开」——`@property --vt-r` 驱动径向渐变 `mask-image` 软边揭示（实心区 78% + 窄渐隐带，无大面积灰雾），0.86s `cubic-bezier(.42,.03,.22,1)` 慢起—加速—长尾收束，半径终值按按钮到最远屏幕角动态计算；解算结果不变不播放；不支持 VT/`@property` 时退回 580ms 全页颜色过渡；② 新增 `https://github.com/WWKKX2` 三处入口（顶栏 GitHub 图标 `.gh-btn` / 页脚 `.site-foot` / 设置关于 `.about-link`），exe 宿主内点击经 `__wbWinCmd('open:…')` → Go `openExternal` 用系统默认浏览器打开；smoke 新增链接存在、`themeResolved()`、降级 `theme-fading` 断言；无头 Chromium 逐帧录屏 + 降级路径 + 移动端 + exe 外链拦截模拟全部通过；`build.bat` 重建 `GradeReport.exe` 7,660,544 字节；文档同步 |
| 2026-12-31 | **新增「成绩报告图片导出」**：§10.5 纯 Canvas 离屏海报（逻辑稿 1080×1460 ×2 → 2160×2920 PNG；品牌栏 / 总分平均封面 / 选科 chips / 层次色带 + 群青游标 / 六科雷达 / 单科平均 / 总分走势 / 页脚；浅色纸面 `#F3F1EA` 与深色图纸 `#0A0A0D` 两套色板，平涂 + 发丝线）；入口在概览 hero 与设置「数据管理」，预览弹窗可切纸面风格并下载 `成绩报告-YYYY-MM-DD.png`；空数据占位空态；smoke 新增 [3c] 报告海报（17 项断言/步骤 + 空数据）；无头 Chromium 实测深浅海报、设置入口、深色主题默认、`390×844` 移动端弹窗与 PNG 下载均通过；预览图 `docs/report-preview-*.png`；`build.bat` 重建 `GradeReport.exe` 7,565,312 字节；文档同步 |
| 2026-12-31 | **Windows 单文件 exe 打包**：新增 `pack/` Go 桌面外壳（窗口写法沿用 WKX2's MBTI：单实例互斥体、WebView2 独立窗口、仿 macOS 标题栏子类化 + 注入红绿灯/居中标题/边缘缩放）与 `build.bat` 一键构建，产物 `GradeReport.exe`（约 7.5 MB）；适配点：固定本地端口 `127.0.0.1:47391` 保 localStorage 同源、数据目录 `%LOCALAPPDATA%\GradeReportTool`、标题栏平涂 + 发丝线并随页面深浅主题换色；`app.log` 实测窗口 / 标题栏 / 导航 / 激活同步正常，Chromium 注入核对样式零报错；文档同步 |
| 2026-12-31 | **指针 3D 倾斜灵敏度微调**：全站 `.tilt` 卡片倾角 ±8°/±7° → ±10°/±9°（Y/X），跟随插值 0.16 → 0.20；文档同步（DESIGN.md §4.3、REDESIGN.md、DESIGN-LANGUAGE.md） |
| 2026-12-31 | **新增「立体 · 数据沙盘」视图（第 7 视图）**：§11.6 零依赖 Canvas 2D 3D 投影引擎（六科柱阵 / 总分塔阵 / 层次阶梯三场景、拖动环绕、悬停读数、群青游标 + 虚线引线、纸面投影、错峰生长）；顶部四张读数卡；smoke 测试新增 [3b] 立体视图（20 项断言 + 4 次场景渲染）与空数据降级检查；无头 Chromium 截图核对深浅主题与移动端；预览图 `docs/solid-preview-*.png`；文档同步 |
| 2026-12-31 | **视觉重设计 P1–P5 全量落地**：INK & ULTRAMARINE 皮肤、报告封面首屏、FX 指针引擎、方向转场、grid-rows 折叠、主题圆形扩散、图表换肤、SVG 图标；全部测试通过；文档同步（DESIGN.md §4 重写、REDESIGN.md 新建） |
| 初始 | v1.0.0：六视图 + 自研图表 + 统计内核 + 54 项单测 + 冒烟测试 |

## 10. 候选方向（未承诺）

班级对比、错题本、Excel 导入（README 反馈区提及）；更多权威统计口径；重设计成果提交入库。