/* Headless smoke test: runs index.html's script against a lightweight DOM stub,
   exercising dashboard render / input / edit / delete / subject-swap / import / export / clear,
   catching any runtime exceptions.

   Run: node test/smoke-test.js */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const src = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const demoJson = fs.readFileSync(path.join(ROOT, 'data', 'sample-data.json'), 'utf8');

let failures = 0;
function step(name, fn) {
  try { fn(); console.log('  \u2713 ' + name); }
  catch (e) {
    failures++;
    console.log('  \u2717 ' + name + '  \u2192  ' + e.message);
    console.log(String(e.stack || '').split('\n').slice(1, 4).map(s => '      ' + s.trim()).join('\n'));
  }
}
function ok(name, cond, extra) {
  if (cond) console.log('  \u2713 ' + name);
  else { failures++; console.log('  \u2717 ' + name + (extra ? '  \u2192 ' + extra : '')); }
}

/* ============================ DOM stub ============================ */
let rafId = 0, fakeNow = 0;
const created = [];

function ctxStub() {
  const t = {
    canvas: {},
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 12 })
  };
  return new Proxy(t, { get(o, k) { return (k in o) ? o[k] : function () {}; }, set() { return true; } });
}

function El(tag) {
  const el = {
    tagName: tag || 'div', id: '', className: '', innerHTML: '', textContent: '',
    checked: false, hidden: false, disabled: false, title: '', type: '',
    style: {}, dataset: {}, children: [], _attrs: {}, _ls: {},
    clientWidth: 640, clientHeight: 320, offsetWidth: 640, offsetHeight: 180, scrollHeight: 180, scrollLeft: 0,
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); },
      toggle(c, f) { const on = (f === undefined) ? !this._s.has(c) : !!f; if (on) this._s.add(c); else this._s.delete(c); return on; }
    },
    addEventListener(t, f) { this._ls[t] = f; }, removeEventListener() {},
    appendChild(c) { this.children.push(c); c.parentNode = this; c.parentElement = this; return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    getAttribute(k) { return this._attrs[k] == null ? null : this._attrs[k]; },
    setAttribute(k, v) { this._attrs[k] = String(v); },
    getBoundingClientRect() { return { left: 0, top: 0, width: 120, height: 32 }; },
    scrollIntoView() {}, focus() {}, select() {}, click() {}, blur() {},
    getContext() { return ctxStub(); },
    trigger(t, ev) { if (this._ls[t]) this._ls[t](ev || { target: this }); }
  };
  /* mimic browser: assignment to input.value coerces to string */
  let _v = '';
  Object.defineProperty(el, 'value', {
    get() { return _v; },
    set(x) { _v = (x == null) ? '' : String(x); },
    enumerable: true
  });
  created.push(el);
  return el;
}

const byId = new Map();
const VIEWS = ['dashboard', 'input', 'records', 'charts', 'stats', 'settings'];
const viewsStub = VIEWS.map(v => {
  const e = El('section');
  e.setAttribute('data-view', v);
  e.querySelector = s => (s === '.stagger' ? El('div') : null);
  return e;
});
const tabsStub = VIEWS.map((v, i) => {
  const e = El('button');
  e.setAttribute('data-view', v);
  e.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
  return e;
});

const documentStub = {
  readyState: 'complete', visibilityState: 'visible',
  documentElement: El('html'), body: El('body'),
  getElementById(id) { if (!byId.has(id)) { const e = El('div'); e.id = id; byId.set(id, e); } return byId.get(id); },
  createElement(t) { return El(t); },
  addEventListener() {}, removeEventListener() {},
  querySelector(sel) {
    if (sel.indexOf('.tab[') === 0) return tabsStub[0];
    return null;
  },
  querySelectorAll(sel) {
    if (sel === '.view') return viewsStub;
    if (sel === '.tab') return tabsStub;
    return [];
  }
};
const localStorageStub = {
  _d: {},
  getItem(k) { return (k in this._d) ? this._d[k] : null; },
  setItem(k, v) { this._d[k] = String(v); },
  removeItem(k) { delete this._d[k]; }
};
const windowStub = {
  localStorage: localStorageStub,
  devicePixelRatio: 2,
  matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
  addEventListener() {}, removeEventListener() {}, scrollTo() {}
};
const computed = {
  '--accent': '#0A84FF', '--font': 'sans-serif', '--text': '#111', '--text-2': '#555', '--text-3': '#999',
  '--grid': '#dddddd', '--grid-soft': '#eeeeee', '--card-strong': '#ffffff'
};
const getComputedStyleStub = () => ({ getPropertyValue: n => computed[n] || '' });

/* requestAnimationFrame: "jumping" fake clock completes a frame synchronously so paint code runs without infinite recursion */
const requestAnimationFrameStub = cb => { fakeNow += 900; const id = ++rafId; cb(fakeNow); return id; };

class FileReaderStub {
  readAsText() { this.result = FileReaderStub.text; if (this.onload) this.onload(); }
}
FileReaderStub.text = '';
class BlobStub { constructor(parts) { this.parts = parts; this.size = String(parts[0] || '').length; } }
const URLStub = { createObjectURL: () => 'blob:stub', revokeObjectURL() {} };

/* ============================ Load the app ============================ */
console.log('\n[1] Boot');
let H = null;
step('execute whole script (incl. boot())', () => {
  /* peel off the IIFE wrapper to expose internals (avoid ASI pitfalls on `return`) */
  const open = src.indexOf('{');
  const close = src.lastIndexOf('})();');
  if (open < 0 || close < 0) throw new Error('cannot locate IIFE structure');
  const inner = src.slice(open + 1, close);
  const factory = new Function(
    'document', 'window', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle',
    'Blob', 'URL', 'FileReader', 'ResizeObserver',
    inner + `
    return {
      Store: Store, uiState: uiState,
      switchView: switchView, renderView: renderView, refresh: refresh,
      saveExam: saveExam, editExam: editExam, deleteExam: deleteExam, resetForm: resetForm,
      updateFormStatus: updateFormStatus, renderScoreGrid: renderScoreGrid,
      onSubjectSelectChange: onSubjectSelectChange, saveTierEditor: saveTierEditor, addTierRow: addTierRow,
      loadDemo: loadDemo, resetAll: resetAll, exportJSON: exportJSON, handleImportFile: handleImportFile,
      cycleTheme: cycleTheme, flushState: flushState, loadState: loadState,
      themeResolved: themeResolved, applyTheme: applyTheme,
      examTotal: examTotal, subjectStats: subjectStats, totalStats: totalStats,
      isComplete: isComplete, subjectKeys: subjectKeys, matchTier: matchTier, nextTier: nextTier,
      sortedExams: sortedExams, buildLineData: buildLineData, buildRadarData: buildRadarData,
      examCardHtml: examCardHtml, tierPanelHtml: tierPanelHtml,
      renderSolidView: renderSolidView, buildSolidScene: buildSolidScene, solidStatsHtml: solidStatsHtml,
      SOLID_H: SOLID_H,
      renderReportPoster: renderReportPoster, buildReportCanvas: buildReportCanvas,
      openReportExport: openReportExport, setReportPreviewTheme: setReportPreviewTheme,
      downloadReportImage: downloadReportImage,
      REPORT_W: REPORT_W, REPORT_H: REPORT_H, REPORT_SCALE: REPORT_SCALE
    };`
  );
  H = factory(
    documentStub, windowStub, { now: () => fakeNow }, requestAnimationFrameStub, () => {}, getComputedStyleStub,
    BlobStub, URLStub, FileReaderStub, undefined
  );
});
ok('boot() lands on long-scroll home and renders the cover', byId.get('scrollCoverMeta').innerHTML.indexOf('Overview · 成绩概览') >= 0);
H.switchView('dashboard');
ok('boot() rendered dashboard metric cards when visited', byId.get('dashStats') && byId.get('dashStats').innerHTML.indexOf('总分平均') >= 0);
ok('boot() rendered tier card (empty state)', byId.get('dashTier').innerHTML.indexOf('还没有可用于参考的总分') >= 0);
ok('brand bar shows six subjects', byId.get('brandSub').textContent.indexOf('语文') >= 0);
ok('homepage link https://github.com/WWKKX2 present (topbar / footer / about)', (html.match(/https:\/\/github\.com\/WWKKX2/g) || []).length >= 3 && html.indexOf('data-ext-home') >= 0);
ok('radar and trend canvases registered data', byId.get('dashRadarCanvas').width > 0 && byId.get('dashTrendCanvas').width > 0);

console.log('\n[2] Load sample data');
step('loadDemo() (empty data -> apply directly)', () => H.loadDemo());
ok('7 sample exams', H.Store.state.exams.length === 7);
ok('loadDemo() lands on long-scroll home with fused cover', byId.get('scrollCoverMeta').innerHTML.indexOf('600.3') >= 0);
ok('avg total based on 6 complete exams', H.totalStats().count === 6);
ok('chinese sample 7 (includes the incomplete exam)', H.subjectStats().chinese.count === 7);
ok('physics sample 6', H.subjectStats().physics.count === 6);
ok('tier card shows 中上 211 / 强一本', (() => { H.renderView('dashboard'); return byId.get('dashTier').innerHTML.indexOf('中上 211 / 强一本') >= 0; })());
H.flushState();   // saveState is debounced; flush here before asserting
ok('persisted to localStorage', JSON.parse(localStorageStub.getItem('hs-grade-report-v1')).exams.length === 7);

console.log('\n[3] Render all core views (all chart code runs)');
VIEWS.forEach(v => step('renderView(' + v + ')', () => H.switchView(v)));
ok('records view renders by-exam cards', byId.get('recordsBody').innerHTML.indexOf('exam-card') >= 0);
ok('by-subject view renders', (() => { H.uiState.recordsTab = 'subject'; H.renderView('records'); return byId.get('recordsBody').innerHTML.indexOf('历次成绩') >= 0; })());
ok('charts view renders subject chips', byId.get('lineChips').innerHTML.indexOf('data-line-key') >= 0);
ok('stats view renders per-subject table', byId.get('statSubjectTable').innerHTML.indexOf('平均分') >= 0);
ok('settings view renders tier editor', byId.get('tierEditor').innerHTML.indexOf('tier-edit-row') >= 0);
ok('settings view renders full-mark inputs', byId.get('fullMarkGrid').innerHTML.indexOf('data-fullmark') >= 0);
ok('radar: all 3 data sources render', ['latest', 'exam', 'avg'].every(m => {
  H.uiState.radarMode = m; H.renderView('charts'); return true;
}));

console.log('\n[3b] Solid 3D view (three scenes)');
step('switchView(solid) renders readout cards + stage', () => H.switchView('solid'));
ok('solid stats rendered', byId.get('solidStats').innerHTML.indexOf('六科平均得分率') >= 0);
ok('solid stats include best / worst / tier', byId.get('solidStats').innerHTML.indexOf('最强科目') >= 0
  && byId.get('solidStats').innerHTML.indexOf('最弱科目') >= 0 && byId.get('solidStats').innerHTML.indexOf('层次参考') >= 0);
ok('solid canvas allocated pixels', byId.get('solidCanvas').width > 0);
ok('solid legend rendered', byId.get('solidLegend').innerHTML.indexOf('legend-item') >= 0);
const subScene = H.buildSolidScene('subjects');
ok('subjects scene: 6 columns, all present', subScene.items.length === 6 && subScene.items.every(it => it.h > 0 && !it.ghost));
ok('subjects scene: height ∝ avg rate (math)', Math.abs(subScene.items[1].h - (882 / 7) / 150 * H.SOLID_H) < 1e-6);
ok('subjects scene: floor labels in 3+1+2 order', subScene.items.map(it => it.floorText).join('') === '语文数学外语物理化学生物');
ok('subjects tipRows: avg / rate / max-min', subScene.tipRows(1).indexOf('平均分') >= 0
  && subScene.tipRows(1).indexOf('平均得分率') >= 0 && subScene.tipRows(1).indexOf('最高 / 最低') >= 0);
const examScene = H.buildSolidScene('exams');
ok('exams scene: 7 towers', examScene.items.length === 7);
ok('exams scene: exactly 1 ghost tower (incomplete exam)', examScene.items.filter(it => it.ghost).length === 1);
ok('exams scene: complete tower height ∝ total (640)', Math.abs(examScene.items[6].h - 640 / 750 * H.SOLID_H) < 1e-6);
ok('exams scene: tower color = matched tier color', examScene.items[6].color === (H.matchTier(640, H.Store.state.config.tiers) || {}).color);
ok('exams tipRows: total + tier, ghost explains not counted', examScene.tipRows(6).indexOf('总分 640 / 750') >= 0
  && examScene.tipRows(4).indexOf('已录 3/6 科') >= 0);
const tierScene = H.buildSolidScene('tiers');
ok('tiers scene: 7 steps + 1 ultramarine marker', tierScene.items.length === 8 && tierScene.items[7].marker === true);
ok('tiers scene: steps ascend left to right', tierScene.items[0].h < tierScene.items[3].h && tierScene.items[3].h < tierScene.items[6].h);
ok('tiers scene: marker stem lands on matched tier step (中上 211 = step 4), marker floats above all steps',
  Math.abs(tierScene.items[7].stemY - tierScene.items[3].h) < 1e-6
  && tierScene.items[7].y0 > Math.max.apply(null, tierScene.items.slice(0, 7).map(it => it.h)));
ok('tiers tipRows: marker gap + active tier', tierScene.tipRows(7).indexOf('当前定位') >= 0 && tierScene.tipRows(7).indexOf('距下一档') >= 0
  && tierScene.tipRows(3).indexOf('当前所在') >= 0);
step('render exams scene', () => { H.uiState.solidScene = 'exams'; H.renderView('solid'); });
ok('exams scene title updated', byId.get('solidTitle').textContent.indexOf('总分塔阵') >= 0);
step('render tiers scene', () => { H.uiState.solidScene = 'tiers'; H.renderView('solid'); });
ok('tiers scene note mentions ultramarine marker', byId.get('solidNote').textContent.indexOf('群青游标') >= 0);
step('back to subjects scene', () => { H.uiState.solidScene = 'subjects'; H.renderView('solid'); });
ok('subjects title restored', byId.get('solidTitle').textContent.indexOf('六科均分柱阵') >= 0);

console.log('\n[3b2] Scroll report view (parallax / scroll snap / horizontal gallery)');
step('switchView(scroll) renders long-scroll view', () => H.switchView('scroll'));
ok('scroll cover meta: 7 exams / 6 complete / date range', (() => {
  const h = byId.get('scrollCoverMeta').innerHTML;
  return h.indexOf('<b>7</b>') >= 0 && h.indexOf('<b>6</b>') >= 0 && h.indexOf('2025.06.28 — 2026.04.11') >= 0;
})());
ok('scroll cover tier line: 中上 211 / 强一本 · 总分平均 600.3 · next gap 9.7', (() => {
  const h = byId.get('scrollCoverMeta').innerHTML;
  return h.indexOf('中上 211 / 强一本') >= 0 && h.indexOf('总分平均 · 样本 6 次完整考试') >= 0
    && h.indexOf('>600.3<') >= 0 && h.indexOf('还差 9.7 分') >= 0;
})());
ok('scroll cover home slice: latest 640 / best subject 物理 / class 11.6 / grade 111.7', (() => {
  const h = byId.get('scrollCoverMeta').innerHTML;
  return h.indexOf('<b>640</b>') >= 0 && h.indexOf('最强科目') >= 0 && h.indexOf('<b class="txt">物理</b>') >= 0
    && h.indexOf('平均 85.2 / 100') >= 0
    && h.indexOf('<b>11.6</b>') >= 0 && h.indexOf('<b>111.7</b>') >= 0;
})());
ok('scroll cover CTA: input / export / charts, plus 6 subject chips + full mark', (() => {
  const c = byId.get('scrollCta').innerHTML, s = byId.get('scrollSubjectChips').innerHTML;
  return c.indexOf('data-go="input"') >= 0 && c.indexOf('data-report-img="1"') >= 0 && c.indexOf('data-go="charts"') >= 0
    && (s.match(/class="chip"/g) || []).length === 7 && s.indexOf('满分 750') >= 0;
})());
ok('scroll glance: radar + avg list fused from dashboard', (() => {
  const rsub = byId.get('scrollRadarSub').textContent, leg = byId.get('scrollRadarLegend').innerHTML;
  const avg = byId.get('scrollAvgList').innerHTML, note = byId.get('scrollGlanceNote').innerHTML;
  return rsub.indexOf('高三第一次模拟考试') >= 0 && byId.get('scrollRadarCanvas').width > 0
    && (leg.match(/class="legend-item"/g) || []).length === 2
    && (avg.match(/class="avg-item"/g) || []).length === 6
    && note.indexOf('最强') >= 0 && note.indexOf('<b>物理</b>') >= 0 && note.indexOf('85.2 / 100') >= 0
    && note.indexOf('待补强') >= 0 && note.indexOf('<b>语文</b>') >= 0;
})());
ok('parallax HUD stats: 600.3, tier chip, next-tier gap 9.7', (() => {
  const h = byId.get('pxStats').innerHTML;
  return h.indexOf('600.3') >= 0 && h.indexOf('中上 211 / 强一本') >= 0 && h.indexOf('9.7') >= 0 && h.indexOf('中游 985 / 顶尖 211') >= 0;
})());
ok('parallax altitude notes: past / now / future driven by real data', (() => {
  const h = byId.get('pxNotes').innerHTML;
  return h.indexOf('山脚 · 过去历程') >= 0 && h.indexOf('山腰 · 最近状态') >= 0 && h.indexOf('远峰 · 未来展望') >= 0
    && h.indexOf('data-start="0.04"') >= 0 && h.indexOf('data-start="0.55"') >= 0
    && h.indexOf('+66') >= 0 && h.indexOf('首考 <b>574</b>') >= 0 && h.indexOf('px-draw') >= 0
    && (h.match(/class="px-sub-b"/g) || []).length === 6
    && h.indexOf('高三第一次模拟考试') >= 0 && h.indexOf('9.7') >= 0 && h.indexOf('最高峰 顶尖 985 · 660') >= 0;
})());
ok('parallax notes carry scroll-linked reveal ranges for all three stages', (() => {
  const h = byId.get('pxNotes').innerHTML;
  return (h.match(/class="px-note /g) || []).length === 3
    && h.indexOf('data-end="0.28"') >= 0 && h.indexOf('data-end="0.54"') >= 0 && h.indexOf('data-end="0.80"') >= 0;
})());
ok('scroll snap: 4 slides (latest / best / growth / next)', (() => {
  const h = byId.get('scrollSnap').innerHTML;
  return (h.match(/class="snap-slide/g) || []).length === 4
    && h.indexOf('最近一次') >= 0 && h.indexOf('最高一次') >= 0 && h.indexOf('成长跨度') >= 0 && h.indexOf('下一站') >= 0
    && !byId.get('scrollSnap').classList.contains('is-empty');
})());
ok('scroll snap: latest 640, growth +66, next gap 9.7', (() => {
  const h = byId.get('scrollSnap').innerHTML;
  return h.indexOf('640') >= 0 && h.indexOf('+66') >= 0 && h.indexOf('9.7') >= 0;
})());
ok('scroll snap full-screen stage: big radar canvases + trend chart + tier ladder', (() => {
  const h = byId.get('scrollSnap').innerHTML;
  return h.indexOf('snapRadar0Canvas') >= 0 && h.indexOf('snapRadar1Canvas') >= 0
    && (h.match(/class="radar-big"/g) || []).length === 2
    && (h.match(/class="legend sl-legend"/g) || []).length === 2
    && h.indexOf('最近完整考试') >= 0 && h.indexOf('最高一次考试') >= 0 && h.indexOf('六科平均') >= 0
    && h.indexOf('class="sl-growth-svg"') >= 0 && h.indexOf('sl-growth-line') >= 0
    && h.indexOf('136') >= 0 && h.indexOf('90') >= 0
    && h.indexOf('class="sl-tier-board"') >= 0 && h.indexOf('is-current') >= 0 && h.indexOf('is-next') >= 0
    && h.indexOf('下一站 +9.7') >= 0 && h.indexOf('最高峰 · 顶尖 985 660') >= 0;
})());
ok('scroll snap dots: 4 buttons, first active', (() => {
  const h = byId.get('snapDots').innerHTML;
  return (h.match(/class="snap-dot/g) || []).length === 4 && h.indexOf('data-snap-i="3"') >= 0 && h.indexOf('snap-dot on') >= 0;
})());
ok('horizontal gallery: 7 exam cards + 7 detail buttons, 3/4/5… tone classes', (() => {
  const h = byId.get('hsTrack').innerHTML;
  return (h.match(/<article class="hs-card/g) || []).length === 7
    && (h.match(/data-scroll-exam=/g) || []).length === 7
    && h.indexOf('hs-card accent') >= 0 && h.indexOf('hs-card paper') >= 0;
})());
ok('horizontal gallery HUD total: / 07', (() => byId.get('hsTotal').textContent === '/ 07' && byId.get('hsNum').textContent === '01')());
ok('scroll report copy stays in report language (no scroll-design jargon)', (() => {
  const staticMarkup = html.slice(html.indexOf('id="v-scroll"'), html.indexOf('id="v-settings"')).replace(/<!--[\s\S]*?-->/g, '');
  const generated = byId.get('scrollCoverMeta').innerHTML + byId.get('pxNotes').innerHTML + byId.get('scrollSnap').innerHTML + byId.get('hsTrack').innerHTML;
  const banned = ['PARALLAX', 'Scroll Snap', 'Horizontal Scroll', 'Home Slice', 'Tier Ladder', 'First → Latest',
    '视差滚动', '滚动吸附', '横向滚动', '视差读数', '三种滚动语法', '继续往下滚', '继续滚', '往下滚', '继续滚动',
    '全屏沉浸舞台', '进入全屏回望', 'scroll → translateX', '主页速览', '横着看完', '横向画廊', '吸附舞台', '历次考试长卷', '停一屏'];
  return banned.every(w => staticMarkup.indexOf(w) < 0 && generated.indexOf(w) < 0);
})());
ok('scroll view cleared when switching away without throw', () => { H.switchView('solid'); return byId.get('solidTitle').textContent.indexOf('六科均分柱阵') >= 0; });

console.log('\n[3c] Report poster export (Canvas offscreen)');
function recCtx() {
  const t = {
    texts: [],
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: s => ({ width: String(s).length * 8 }),
    fillText(s) { t.texts.push(String(s)); }
  };
  return new Proxy(t, { get(o, k) { return (k in o) ? o[k] : function () {}; }, set(o, k, v) { o[k] = v; return true; } });
}
let rctx = null;
const poster = { width: 0, height: 0, getContext() { rctx = recCtx(); return rctx; } };
step('renderReportPoster(light) draws poster', () => H.renderReportPoster(poster, 'light'));
ok('poster canvas = 2160 x 2920', poster.width === 2160 && poster.height === 2920);
ok('poster header + brand', rctx.texts.indexOf('成绩报告') >= 0 && rctx.texts.indexOf('本机离线生成 · 数据不上传') >= 0);
ok('poster cover: avg total 600.3', rctx.texts.indexOf('600.3') >= 0);
ok('poster cover: latest complete 640', rctx.texts.indexOf('640') >= 0);
ok('poster tier card: matched tier + gap', rctx.texts.indexOf('中上 211 / 强一本') >= 0
  && rctx.texts.indexOf('距「中游 985 / 顶尖 211」还差 9.7 分') >= 0);
ok('poster six-subject sections present', ['语文', '数学', '外语', '物理', '化学', '生物'].every(n => rctx.texts.indexOf(n) >= 0));
ok('poster radar + trend titles', rctx.texts.indexOf('六科雷达') >= 0 && rctx.texts.indexOf('总分走势') >= 0 && rctx.texts.indexOf('单科平均') >= 0);
ok('poster footer disclaimer', rctx.texts.some(x => x.indexOf('不作为志愿填报依据') >= 0));
step('renderReportPoster(dark) draws poster', () => H.renderReportPoster(poster, 'dark'));
ok('dark poster still has header + tier', rctx.texts.indexOf('成绩报告') >= 0 && rctx.texts.indexOf('中上 211 / 强一本') >= 0);
step('openReportExport() builds preview modal with stub canvas', () => H.openReportExport());
ok('report modal registered', byId.get('modalRoot').classList.contains('open'));
ok('report modal body includes preview img + theme switch', (() => {
  let html = '';
  created.forEach(el => { if (el.innerHTML && el.innerHTML.indexOf('reportPreviewImg') >= 0) html = el.innerHTML; });
  return html.indexOf('data-report-theme="light"') >= 0 && html.indexOf('data-report-theme="dark"') >= 0;
})());
step('setReportPreviewTheme(dark) rebuilds canvas without throw', () => H.setReportPreviewTheme('dark'));
step('setReportPreviewTheme(light) rebuilds canvas without throw', () => H.setReportPreviewTheme('light'));
step('downloadReportImage() falls back to dataURL when toBlob missing', () => H.downloadReportImage());

console.log('\n[4] Input (full / incomplete / validation)');
/* simulate score input via scoreGrid's input handler (registered by bindEvents) */
function typeScores(scores) {
  H.resetForm();
  const grid = byId.get('scoreGrid');
  Object.keys(scores).forEach(k => {
    const inp = El('input');
    inp.setAttribute('data-score', k);
    inp.value = String(scores[k]);
    grid.trigger('input', { target: inp });
  });
}
step('incomplete exam: only 3 subjects saves', () => {
  H.resetForm();
  typeScores({ chinese: 111, math: 122, foreign: 133 });
  byId.get('f-name').value = '冒烟-未录满';
  byId.get('f-date').value = '2026-05-20';
  byId.get('f-class').value = '';
  byId.get('f-grade').value = '';
  H.saveExam();
});
ok('exam count +1', H.Store.state.exams.length === 8);
ok('incomplete exam total is null', H.examTotal(H.Store.state.exams[7], H.Store.state.config) === null);
ok('avg-total sample count unchanged (still 6)', H.totalStats().count === 6);
ok('chinese sample count becomes 8 (recorded subjects still count)', H.subjectStats().chinese.count === 8);
ok('card shows 已录 3/6 科 badge', H.examCardHtml(H.Store.state.config, H.Store.state.exams[7], false).indexOf('已录 3/6 科') >= 0);

step('complete exam: six subjects auto-compute total', () => {
  H.resetForm();
  typeScores({ chinese: 120, math: 140, foreign: 130, physics: 92, chemistry: 90, biology: 91 });
  byId.get('f-name').value = '冒烟-完整';
  byId.get('f-date').value = '2026-05-21';
  byId.get('f-class').value = '2';
  byId.get('f-grade').value = '20';
  H.saveExam();
});
ok('exam count 9', H.Store.state.exams.length === 9);
ok('total = 663', H.examTotal(H.Store.state.exams[8], H.Store.state.config) === 663);
ok('avg-total sample count becomes 7', H.totalStats().count === 7);
ok('663 matches 顶尖 985', (H.matchTier(663, H.Store.state.config.tiers) || {}).name === '顶尖 985');

step('empty name rejected', () => {
  const before = H.Store.state.exams.length;
  H.resetForm();
  typeScores({ chinese: 100 });
  byId.get('f-name').value = '';
  byId.get('f-date').value = '2026-05-22';
  H.saveExam();
  if (H.Store.state.exams.length !== before) throw new Error('illegal record written');
});
step('over-full-mark score rejected', () => {
  const before = H.Store.state.exams.length;
  H.resetForm();
  typeScores({ chinese: 400 });
  byId.get('f-name').value = '超分测试';
  byId.get('f-date').value = '2026-05-23';
  H.saveExam();
  if (H.Store.state.exams.length !== before) throw new Error('over-full-mark record written');
});

console.log('\n[5] Edit and delete');
const targetId = H.Store.state.exams[8].id;
step('editExam() loads form', () => H.editExam(targetId));
ok('form name refilled', byId.get('f-name').value === '冒烟-完整');
ok('form scores refilled', byId.get('scoreGrid').innerHTML.indexOf('data-score') >= 0);
step('rename and save', () => {
  byId.get('f-name').value = '冒烟-已改名';
  H.saveExam();
});
ok('name updated', H.Store.state.exams.filter(e => e.id === targetId)[0].name === '冒烟-已改名');
step('deleteExam() opens confirm and confirms', () => {
  H.deleteExam(targetId);
  created[created.length - 1].trigger('click');       // confirm button
});
ok('record deleted', H.Store.state.exams.filter(e => e.id === targetId).length === 0);
ok('exam count back to 8', H.Store.state.exams.length === 8);

console.log('\n[6] Subject selection change (with impact modal)');
step('switch to 历史 + 政治 + 地理 and confirm', () => {
  byId.get('cfgPrimary').value = 'history';
  byId.get('cfgSec1').value = 'politics';
  byId.get('cfgSec2').value = 'geography';
  H.onSubjectSelectChange();
  created[created.length - 1].trigger('click');
});
ok('primary is now history', H.Store.state.config.primary === 'history');
ok('secondary is now politics + geography', H.Store.state.config.secondary.join(',') === 'politics,geography');
ok('six-subject order updated', H.subjectKeys(H.Store.state.config).join(',') === 'chinese,math,foreign,history,politics,geography');
ok('no history scores -> 0 complete exams', H.totalStats().count === 0);
ok('old subject data still kept (physics scores not deleted)', H.Store.state.exams.some(e => e.scores.physics != null));
step('switch back to 物理 + 化学 + 生物', () => {
  byId.get('cfgPrimary').value = 'physics';
  byId.get('cfgSec1').value = 'chemistry';
  byId.get('cfgSec2').value = 'biology';
  H.onSubjectSelectChange();
  created[created.length - 1].trigger('click');
});
ok('after switch back, 6 complete exams restored', H.totalStats().count === 6);

console.log('\n[7] Import / export / theme / clear');
step('import sample-data.json (via FileReader)', () => {
  FileReaderStub.text = demoJson;
  H.handleImportFile({ name: 'sample-data.json' });
  created[created.length - 1].trigger('click');       // confirm "替换并导入"
});
ok('7 exams after import', H.Store.state.exams.length === 7);
ok('imported tier match correct', (H.matchTier(H.totalStats().avg, H.Store.state.config.tiers) || {}).name === '中上 211 / 强一本');
step('export JSON (Blob + a.click)', () => H.exportJSON());
step('theme cycles 3x back to auto', () => { H.cycleTheme(); H.cycleTheme(); H.cycleTheme(); });
ok('theme back to auto', H.Store.state.config.theme === 'auto');
ok('themeResolved() maps light / dark / auto', H.themeResolved('light') === 'light' && H.themeResolved('dark') === 'dark'
  && (H.themeResolved('auto') === 'light' || H.themeResolved('auto') === 'dark'));
step('cycleTheme() without View Transitions falls back to color fade class', () => {
  H.Store.state.config.theme = 'light'; H.applyTheme();
  H.cycleTheme(); // light -> dark（解算结果变化）
  if (!documentStub.documentElement.classList.contains('theme-fading')) throw new Error('expected html.theme-fading during fallback switch');
  if (documentStub.documentElement.getAttribute('data-theme') !== 'dark') throw new Error('expected dark theme applied');
  H.Store.state.config.theme = 'auto'; H.applyTheme();
  documentStub.documentElement.classList.remove('theme-fading');
});
step('flushState() to disk', () => H.flushState());
ok('localStorage matches memory', JSON.parse(localStorageStub.getItem('hs-grade-report-v1')).exams.length === 7);
step('reload from localStorage (loadState)', () => H.loadState());
ok('still 7 exams after reload', H.Store.state.exams.length === 7);
step('clear all with confirm', () => {
  H.resetAll();
  created[created.length - 1].trigger('click');
});
ok('cleared', H.Store.state.exams.length === 0);
ok('dashboard shows empty-state text', (() => { H.renderView('dashboard'); return byId.get('dashRecent').innerHTML.indexOf('还没有任何考试记录') >= 0; })());
step('solid view on empty data: ghost columns only, no marker, no throw', () => {
  H.renderView('solid');
  const sub = H.buildSolidScene('subjects');
  if (!sub.items.every(it => it.ghost && it.h === 0)) throw new Error('expected ghost columns only');
  if (H.buildSolidScene('exams').items.length !== 0) throw new Error('exams scene should be empty');
  if (H.buildSolidScene('tiers').items.some(it => it.marker)) throw new Error('no marker without any score');
});
ok('solid stats fall back to placeholders', byId.get('solidStats').innerHTML.indexOf('—') >= 0);
step('scroll view on empty data: three empty states, no throw', () => {
  H.switchView('scroll');
  if (byId.get('scrollSnap').classList.contains('is-empty') !== true) throw new Error('snap stage should be empty');
  if (byId.get('snapDots').innerHTML !== '') throw new Error('empty snap should clear dots');
  if (byId.get('scrollSnap').innerHTML.indexOf('这四页先留白') < 0) throw new Error('missing snap empty copy');
  if (byId.get('scrollSnap').innerHTML.indexOf('滚动吸附') >= 0) throw new Error('empty snap copy leaked scroll jargon');
  if (byId.get('hsTrack').innerHTML.indexOf('hs-empty') < 0) throw new Error('missing gallery empty copy');
  if (!byId.get('scrollGallery').classList.contains('is-empty') || !byId.get('scrollGallery').classList.contains('is-fallback')) throw new Error('gallery should use fallback on empty');
  if (byId.get('pxStats').innerHTML.indexOf('等待第一次完整考试') < 0) throw new Error('missing parallax empty copy');
});
ok('empty parallax notes: three placeholder cards, six dashed subject bars', (() => {
  const h = byId.get('pxNotes').innerHTML;
  return h.indexOf('山脚从这里起步') >= 0 && h.indexOf('还没有考试记录') >= 0 && h.indexOf('远峰会点亮目标层次与差额') >= 0
    && (h.match(/class="px-sub-b na"/g) || []).length === 6
    && h.indexOf('px-note-trend') < 0 && h.indexOf('当前 · —') >= 0;
})());
ok('empty scroll cover + HUD', byId.get('scrollCoverMeta').innerHTML.indexOf('等待第一次录入') >= 0
  && byId.get('scrollCoverMeta').innerHTML.indexOf('暂无定位') >= 0
  && byId.get('scrollCta').innerHTML.indexOf('data-go="demo"') >= 0
  && byId.get('hsTotal').textContent === '/ 00');
ok('empty scroll glance: radar sub / 6 avg placeholders / note / strongest hint', (() => {
  const avg = byId.get('scrollAvgList').innerHTML;
  return byId.get('scrollRadarSub').textContent.indexOf('暂无完整考试') >= 0
    && (avg.match(/class="avg-item"/g) || []).length === 6 && avg.indexOf('—') >= 0
    && byId.get('scrollGlanceNote').innerHTML.indexOf('还没有单科成绩') >= 0;
})());
step('scroll view back to dashboard after empty-state check', () => H.switchView('dashboard'));
step('report poster on empty data: placeholders, no throw', () => {
  const emptyPoster = { width: 0, height: 0, getContext() { rctx = recCtx(); return rctx; } };
  H.renderReportPoster(emptyPoster, 'light');
  if (rctx.texts.indexOf('—') < 0) throw new Error('expected placeholder dash');
  if (rctx.texts.indexOf('暂无成绩数据') < 0) throw new Error('expected radar empty state');
  if (!rctx.texts.some(x => x.indexOf('暂无六科齐全的考试') >= 0)) throw new Error('expected trend empty state');
  if (!rctx.texts.some(x => x.indexOf('还没有考试记录') >= 0)) throw new Error('expected cover empty hint');
});

console.log('\n================ SMOKE TEST: ' + (failures === 0 ? 'all passed \u2705' : failures + ' failed \u274c') + ' ================');
process.exit(failures === 0 ? 0 : 1);
