/* ============================================================
 * 黑色系产业数据看板 — 渲染层（公开版）
 * 含页面内 JSON 更新能力，更新内容存 localStorage
 * ============================================================ */

(function () {
  "use strict";

  const STORE_KEY = "blackSeriesDashboardData";

  /* 价格区间（用于定位条）。价格区间变动时同步调整。 */
  const RANGES = {
    iron:  { low: 580,  high: 720,  costLine: 600,  costLabel: "运费下移后推断成本底 600" },
    coke:  { low: 1380, high: 1680, costLine: null, costLabel: "" },
    steel: { low: 2850, high: 3320, costLine: 3252, costLabel: "电弧炉成本 3252" },
    glass: { low: 820,  high: 1010, costLine: null, costLabel: "" },
    soda:  { low: 880,  high: 1120, costLine: 880,  costLabel: "天然碱完全成本 880" },
    smn:   { low: 5500, high: 6600, costLine: 5700, costLabel: "内蒙现金成本约5700" },
    sfe:   { low: 5450, high: 6700, costLine: 6000, costLabel: "现金成本约6000" }
  };

  /* 品种页模块 */
  const SECTIONS = [
    { id: "price",     name: "价格与基差", index: "01" },
    { id: "supply",    name: "供给端",     index: "02" },
    { id: "demand",    name: "需求端",     index: "03" },
    { id: "inventory", name: "库存",       index: "04" },
    { id: "profit",    name: "利润与成本", index: "05" },
    { id: "facts",     name: "已核实消息", index: "06" },
    { id: "seasonal", name: "仓单/持仓季节性图", index: "08" }
  ];

  /* 左侧每个品种下的二级目录（数据版按客观板块映射，不含主观内容） */
  const SUB_NAV = [
    { key: "core",      name: "核心逻辑判断",     scroll: "price" },
    { key: "news",      name: "市场信息",         scroll: "facts" },
    { key: "basis",     name: "价格基差仓单持仓", scroll: "price" },
    { key: "tech",      name: "技术分析",         scroll: "price" },
    { key: "profit",    name: "成本与利润",       scroll: "profit" },
    { key: "supply",    name: "供给",             scroll: "supply" },
    { key: "demand",    name: "需求",             scroll: "demand" },
    { key: "inventory", name: "库存",             scroll: "inventory" }
  ];

  /* 外部数据源链接：从工作台一键跳转至原始站点（不抓取、不内嵌数据） */
  const SOURCE_LINKS = {
    iron: [{ name: "铁矿周度图表 · iron-ore-charts", url: "https://iron-ore-charts.pages.dev/" }],
    coke: [{ name: "双焦周度图表（汾渭）· fenwei",   url: "https://fenwei.pages.dev/" }],
    steel: [
      { name: "卷螺大样本 · 季节性图谱", url: "https://xujiahao88.github.io/juanluo-charts/" }
    ],
    /* 独立外部数据源：不绑定任何品种页，仅在左侧边栏展示 */
    standalone: [
      { name: "动力煤周度图表 · thermal-coal", url: "https://xujiahao88.github.io/thermal-coal/" },
      { name: "微信来件摘要 · wechat-file-digest", url: "https://wechat-file-digest.app.workbuddy.host/?sharecode=UTWGDE6BUP" },
      { name: "墨菲技术分析平台 · 9品种18合约", url: "https://xuantie-murphy-futures.app.workbuddy.host/?sharecode=6E37F32OCI" },
      { name: "玻璃纯碱产量预测", url: "https://glass-soda-forecast.app.workbuddy.host/?sharecode=Q722FGIVHO" }
    ]
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s);

  function tone(chg) {
    if (chg > 0) return "up";
    if (chg < 0) return "down";
    return "neutral";
  }
  function signed(chg) {
    const v = Number(chg);
    return (v > 0 ? "+" : "") + v.toFixed(2) + "%";
  }

  /* ---------- 数据加载：localStorage 优先 ---------- */
  function loadData() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.meta && Array.isArray(parsed.products)) return parsed;
      }
    } catch (e) { /* 解析失败则回退默认 */ }
    return window.WORKSPACE_DATA;
  }

  let D = loadData();

  /* ============================================================
   * 侧边栏
   * ============================================================ */
  function renderSidebar() {
    let html = `
      <div class="brand">
        <div class="brand-title"><span class="brand-dot"></span>${esc(D.meta.title)}</div>
        <div class="brand-sub">${esc(D.meta.subtitle)}</div>
      </div>
      <div class="nav-group">
        <div class="nav-group-title">总览</div>
        <div class="nav-item" data-route="overview">数据总览</div>
      </div>
      <div class="nav-group">
        <div class="nav-group-title">宏观</div>
        <div class="nav-item" data-route="macro">宏观监测<span class="nav-code">4 项</span></div>
      </div>
      <div class="nav-group">
        <div class="nav-group-title">产业</div>`;

    D.products.forEach((p) => {
      const t = tone(p.chg);
      let subs = "";
      SUB_NAV.forEach((s) => {
        subs += `<div class="nav-sub" data-route="${esc(p.id)}" data-scroll="${s.scroll}">${esc(s.name)}</div>`;
      });
      html += `<div class="nav-item" data-route="${esc(p.id)}">
        ${esc(p.name)}<span class="nav-price ${t}">${esc(p.price)}</span>
      </div>
      <div class="nav-subs">${subs}</div>`;
    });

    html += `</div>
      <div class="nav-group">
        <div class="nav-group-title">外部数据源</div>`;
    Object.keys(SOURCE_LINKS).forEach((k) => {
      (SOURCE_LINKS[k] || []).forEach((l) => {
        html += `<a class="nav-link" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)} ↗</a>`;
      });
    });
    html += `</div>
      <div style="padding:0 20px;margin-top:14px">
        <button class="update-btn" id="btnUpdate">数据更新</button>
      </div>
      <div class="sidebar-footer">
        数据截止<br>${esc(D.meta.dataAsOf)}<br><br>
        更新于 ${esc(D.meta.updated)}
        <span id="customFlag"></span>
      </div>`;

    $("sidebar").innerHTML = html;

    document.querySelectorAll(".nav-item").forEach((el) => {
      el.addEventListener("click", () => go(el.dataset.route));
    });
    document.querySelectorAll(".nav-sub").forEach((el) => {
      el.addEventListener("click", () => navTo(el.dataset.route, el.dataset.scroll));
    });
    $("btnUpdate").addEventListener("click", openUpdatePanel);
    markCustom();
  }

  function markCustom() {
    let custom = false;
    try { custom = !!localStorage.getItem(STORE_KEY); } catch (e) {}
    const f = $("customFlag");
    if (f && custom) {
      f.innerHTML = `<br><span style="color:var(--warn);font-weight:600">● 已载入自定义数据</span>`;
    }
  }

  /* ============================================================
   * 总览
   * ============================================================ */
  function renderOverview() {
    let rows = "";
    D.products.forEach((p) => {
      const t = tone(p.chg);
      const dims = ["supply", "demand", "inventory", "profit"]
        .map((k) => (p[k] && p[k].rows) ? p[k].rows.length : 0)
        .reduce((a, b) => a + b, 0);
      rows += `<tr data-route="${esc(p.id)}">
        <td><span class="ov-name">${esc(p.name)}</span><span class="ov-code">${esc(p.contract)}</span></td>
        <td><span class="ov-price ${t}">${esc(p.price)}</span><span class="ov-chg ${t}">${signed(p.chg)}</span></td>
        <td><span class="badge neutral">${dims} 项指标</span></td>
        <td class="ov-core">供给 / 需求 / 库存 / 利润 / 价格 五维数据</td>
      </tr>`;
    });

    let macroCards = "";
    D.macro.modules.forEach((m) => {
      macroCards += `<tr data-route="macro">
        <td><span class="ov-name">${esc(m.name)}</span></td>
        <td colspan="2"><span class="badge neutral">${m.metrics.length} 项指标</span></td>
        <td class="ov-core">${esc(m.facts[0] || "")}</td>
      </tr>`;
    });

    let caveats = "";
    (D.caveats || []).forEach((c) => {
      caveats += `<div class="caveat">
        <div class="caveat-t">⚠ ${esc(c.item)}</div>
        <div class="caveat-d">${esc(c.detail)}</div>
      </div>`;
    });

    $("main").innerHTML = `
      <div class="page-head">
        <div class="page-title">数据总览</div>
        <div class="page-meta">
          <span>数据截止：${esc(D.meta.dataAsOf)}</span>
          <span>更新于：${esc(D.meta.updated)}</span>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div class="card-title">关于本看板</div>
          <span class="badge accent">客观数据</span></div>
        <div class="comment" style="margin-top:0">
          ${esc(D.macro.summary)}<br>
          品种页按 <b>供给 / 需求 / 库存 / 利润 / 价格</b> 五维组织，仅收录可核实的公开数据。
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div class="card-title">宏观监测</div></div>
        <table class="ov-table">
          <thead><tr><th style="width:150px">变量</th><th style="width:180px">指标数</th><th></th><th>最新动态</th></tr></thead>
          <tbody>${macroCards}</tbody>
        </table>
      </div>

      <div class="card">
        <div class="card-head"><div class="card-title">产业品种</div>
          <span class="badge neutral">点击进入品种明细</span></div>
        <table class="ov-table">
          <thead><tr><th style="width:190px">品种</th><th style="width:150px">主力</th><th style="width:160px">指标</th><th>数据维度</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>

      <div class="card">
        <div class="card-head"><div class="card-title">数据口径说明</div>
          <span class="badge warn">使用前请阅读</span></div>
        ${caveats || "<div class='caveat-d'>暂无</div>"}
      </div>

      <div class="disclaimer">${esc(D.meta.disclaimer)}</div>`;

    bindTableRoutes();
  }

  /* ============================================================
   * 宏观页
   * ============================================================ */
  function renderMacro() {
    let chips = D.macro.modules
      .map((m) => `<div class="chip" data-scroll="${esc(m.id)}">${esc(m.name)}</div>`).join("");

    let blocks = D.macro.modules.map((m) => {
      const metrics = m.metrics.map((x) => `
        <div class="metric">
          <div class="metric-k">${esc(x.k)}</div>
          <div class="metric-v">${esc(x.v)}</div>
          <div class="metric-d">${esc(x.d)}</div>
        </div>`).join("");

      const facts = m.facts.map((f) => `<li>${esc(f)}</li>`).join("");
      const watch = m.watch.map((w) => `<span class="watch-item">${esc(w)}</span>`).join("");

      return `
        <div class="card section-anchor" id="m-${esc(m.id)}">
          <div class="card-head"><div class="card-title">${esc(m.name)}</div>
            <span class="tag" style="margin-left:auto">${m.metrics.length} 项指标 · ${m.facts.length} 条动态</span>
          </div>
          <div class="metrics">${metrics}</div>
          <div style="font-size:11px;font-weight:700;letter-spacing:1px;color:var(--text-3);margin:16px 0 8px">最新动态</div>
          <ul class="bullets">${facts}</ul>
          <div style="margin-top:16px">
            <div style="font-size:11px;font-weight:700;letter-spacing:1px;color:var(--text-3);margin-bottom:7px">后续关注</div>
            <div class="watch">${watch}</div>
          </div>
        </div>`;
    }).join("");

    $("main").innerHTML = `
      <div class="page-head">
        <div class="page-title">宏观监测<span class="page-code">MACRO</span></div>
        <div class="page-meta"><span>${esc(D.macro.headline)}</span></div>
      </div>
      <div class="chipbar">${chips}</div>
      ${blocks}
      <div class="disclaimer">${esc(D.meta.disclaimer)}</div>`;

    bindChips();
  }

  /* ============================================================
   * 品种页
   * ============================================================ */
  function renderProduct(id) {
    const p = D.products.find((x) => x.id === id);
    if (!p) return;
    const t = tone(p.chg);
    const R = RANGES[p.id] || null;

    /* 客观数据块（按左侧目录顺序分区：成本与利润 / 供给 / 需求 / 库存） */
    function dimCard(key, name, code, badge) {
      const blk = p[key];
      const rows = (blk && blk.rows || []).map((r) =>
        `<tr><td>${esc(r.k)}</td><td>${esc(r.v)}</td><td>${esc(r.d)}</td></tr>`).join("");
      return `<div class="card section-anchor" id="s-${key}">
        <div class="card-head"><div class="card-title">${name}</div>
          <span class="card-index">${code}</span>
          <span class="badge neutral" style="margin-left:auto">${badge}</span>
        </div>
        <table class="table">${rows}</table>
        ${alloySection(p, key)}
      </div>`;
    }

    /* 价格与基差 */
    const priceRows = (p.pricing && p.pricing.rows || []).map((r) =>
      `<tr><td>${esc(r.k)}</td><td>${esc(r.v)}</td><td>${esc(r.d)}</td></tr>`).join("");

    /* 已核实消息 */
    const factsHtml = (p.facts && p.facts.length)
      ? p.facts.map((f) => `
          <div class="rumor" style="grid-template-columns:1fr">
            <div>
              <div class="rumor-t">${esc(f.t)}</div>
              <div class="rumor-d">${esc(f.d)}</div>
            </div>
          </div>`).join("")
      : "<div class='caveat-d'>暂无</div>";

    $("main").innerHTML = `
      <div class="page-head">
        <div class="page-title">${esc(p.name)}<span class="page-code">${esc(p.contract)}</span></div>
        <div class="page-meta">
          <span>主力：<b class="${t}" style="font-family:'SF Mono',Consolas,monospace">${esc(p.price)}</b>
            <span class="${t}" style="font-family:'SF Mono',Consolas,monospace">${signed(p.chg)}</span></span>
          <span>数据截止：${esc(D.meta.dataAsOf)}</span>
        </div>
      </div>

      <!-- 02 市场信息 -->
      <div class="card section-anchor" id="s-facts">
        <div class="card-head"><div class="card-title">市场信息 · 已核实消息</div>
          <span class="card-index">02</span>
          <span class="badge accent" style="margin-left:auto">仅收录公开证实信息</span>
        </div>
        <div class="note-line">本模块仅列示已由公开渠道证实的信息，不含市场传闻与未经落地的预期。</div>
        ${factsHtml}
      </div>

      <!-- 03 价格基差仓单持仓 -->
      <div class="card section-anchor" id="s-price">
        <div class="card-head"><div class="card-title">价格基差仓单持仓 · 价格与基差</div>
          <span class="card-index">03</span>
          <span class="badge neutral" style="margin-left:auto">${(p.pricing.rows || []).length} 项</span>
        </div>
        ${R ? priceBar(p, R) : ""}
        <table class="table">${priceRows}</table>
        ${alloySection(p,"basis")}
      </div>
      ${seasonalSection(p)}
      ${spreadSection(p)}

      <!-- 05 成本与利润 / 06 供给 / 07 需求 / 08 库存 -->
      ${dimCard("profit", "成本与利润", "05", "成本线 / 利润分布")}
      ${dimCard("supply", "供给", "06", "产能 / 开工 / 发运")}
      ${dimCard("demand", "需求", "07", "消费 / 成交 / 订单")}
      ${dimCard("inventory", "库存", "08", "厂库 / 港口 / 社会库存")}

      ${srcLinkCard(p)}

      <div class="disclaimer">${esc(D.meta.disclaimer)}</div>`;

    bindChips();
    bindSeasonal();
  }

  /* 外部数据源链接卡片（品种页底部，对应品种有 SOURCE_LINKS 时显示） */
  function srcLinkCard(p) {
    const list = SOURCE_LINKS[p.id];
    if (!list || !list.length) return "";
    const links = list.map((l) =>
      `<a class="src-link" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)} ↗</a>`
    ).join("");
    return `
      <div class="card section-anchor" id="s-source">
        <div class="card-head"><div class="card-title">外部数据源</div>
          <span class="card-index">08</span></div>
        <div class="note-line">本品种的原始数据来源，点击在新标签页打开。</div>
        ${links}
      </div>`;
  }
  /* ============================================================
   * 数据更新面板
   * ============================================================ */
  function openUpdatePanel() {
    const box = document.createElement("div");
    box.className = "modal-mask";
    box.innerHTML = `
      <div class="modal">
        <div class="modal-head">
          <div class="modal-title">数据更新</div>
          <span class="modal-close" id="mClose">✕</span>
        </div>
        <div class="modal-body">
          <p class="modal-tip">
            粘贴 JSON 数据覆盖当前内容，更新结果<b>仅保存在本机浏览器</b>，
            不会影响线上默认数据，也不会上传到任何服务器。<br>
            建议先点「导出当前数据」，在导出的文件基础上修改，避免结构出错。
          </p>
          <textarea id="mText" class="modal-text"
            placeholder='在此粘贴 JSON，格式：{"meta":{...},"macro":{...},"products":[...]}'></textarea>
          <div class="modal-msg" id="mMsg"></div>
        </div>
        <div class="modal-foot">
          <button class="mbtn" id="mExport">导出当前数据</button>
          <button class="mbtn" id="mReset">恢复默认</button>
          <span style="flex:1"></span>
          <button class="mbtn" id="mCancel">取消</button>
          <button class="mbtn primary" id="mApply">应用更新</button>
        </div>
      </div>`;
    document.body.appendChild(box);

    const close = () => document.body.removeChild(box);
    $("mClose").onclick = close;
    $("mCancel").onclick = close;
    box.onclick = (e) => { if (e.target === box) close(); };

    $("mExport").onclick = () => {
      const blob = new Blob([JSON.stringify(D, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "黑色系数据看板_" + (D.meta.updated || "").replace(/[^\d]/g, "") + ".json";
      a.click();
      URL.revokeObjectURL(a.href);
      msg("已导出当前数据", "ok");
    };

    $("mReset").onclick = () => {
      try { localStorage.removeItem(STORE_KEY); } catch (e) {}
      D = window.WORKSPACE_DATA;
      renderSidebar();
      refresh();
      close();
    };

    $("mApply").onclick = () => {
      const raw = $("mText").value.trim();
      if (!raw) return msg("请先粘贴 JSON 内容", "err");
      let obj;
      try { obj = JSON.parse(raw); }
      catch (e) { return msg("JSON 解析失败：" + e.message, "err"); }

      const err = validate(obj);
      if (err) return msg("数据结构校验失败：" + err, "err");

      try { localStorage.setItem(STORE_KEY, JSON.stringify(obj)); }
      catch (e) { return msg("本地存储写入失败：" + e.message, "err"); }

      D = obj;
      renderSidebar();
      refresh();
      close();
    };

    function msg(text, kind) {
      const el = $("mMsg");
      el.textContent = text;
      el.className = "modal-msg " + (kind === "err" ? "err" : "ok");
    }
  }

  /* 基本结构校验，防止脏数据把页面搞崩 */
  function validate(o) {
    if (!o || typeof o !== "object") return "不是合法对象";
    if (!o.meta) return "缺少 meta 字段";
    if (!Array.isArray(o.products) || !o.products.length) return "products 必须是非空数组";
    for (let i = 0; i < o.products.length; i++) {
      const p = o.products[i];
      if (!p.id) return "products[" + i + "] 缺少 id";
      if (!p.name) return "products[" + i + "] 缺少 name";
      if (!p.pricing || !Array.isArray(p.pricing.rows)) return p.name + " 缺少 pricing.rows";
    }
    if (o.macro && (!Array.isArray(o.macro.modules) || !o.macro.modules.length)) {
      return "macro.modules 必须是非空数组";
    }
    return null;
  }



  /* ============================================================
   * 仓单 / 持仓季节性图（数据来自 seasonal.js → window.SEASONAL_DATA）
   * 格式严格对齐「季节性图模板.xlsx」的 chart1.xml：
   *   横轴 dateAx：m"月"（1月~12月）、majorUnit=1月、刻度朝外(out)、无网格线、标签rot=-45°、轴线/标签#002060楷体8pt
   *   纵轴 valAx：min=0、General、整齐步长(5~6段)、刻度朝内(in)、无横网格线、轴线/标签#002060楷体8pt
   *   绘图区 inner manualLayout：x=11.84% y=14.03% w=83.59% h=74.30%
   *   图例置顶(t) 9pt；折线 1pt(12700EMU) cap=rnd、marker=none、smooth=0、空值断开
   *   配色沿用用户指定的「距今从近到远」5色；图幅 8.5×5.5cm（850:550）
   * ============================================================ */
  /* 配色：离现在从近到远依次 红255,0,0 / 橙247,150,70 / 深褐99,37,35 / 深蓝0,32,96 / 青蓝0,176,240；按距今 DIST%5 循环，跨图同年份同色 */
  var SE_COLORS = ["#ff0000","#f79646","#632523","#002060","#00b0f0"];
  var SE_BASE_YEAR = 0;
  function seBaseYear() {
    if (SE_BASE_YEAR) return SE_BASE_YEAR;
    var mx = 0, SD = window.SEASONAL_DATA;
    if (SD) Object.keys(SD).forEach(function(pid){
      var b = SD[pid]; if (!b || !b.charts) return;
      b.charts.forEach(function(c){ (c.series||[]).forEach(function(s){ var y=+s.year; if(y>mx) mx=y; }); });
    });
    SE_BASE_YEAR = mx || 2026;
    return SE_BASE_YEAR;
  }
  /* viewBox 850×550 对应 8.5:5.5；边距按模板 inner manualLayout 换算
   * 左≈132(容纳7位纵轴标签), 右=850-0.8359*850-101≈39, 上=0.1403*550≈77, 下留 82 给 -45° 月标签 */
  var SE_W = 850, SE_H = 550, SE_ML = 132, SE_MR = 39, SE_MT = 77, SE_MB = 82;
  function seSpreadBaseYear() {
    var mx = 0, SD = window.SPREAD_DATA;
    if (SD) Object.keys(SD).forEach(function(pid){
      var b = SD[pid]; if (!b || !b.charts) return;
      b.charts.forEach(function(c){ (c.series||[]).forEach(function(s){ var y=+s.year; if(y>mx) mx=y; }); });
    });
    return mx || seBaseYear();
  }
  function seColor(year, base) { var d = (base || seBaseYear()) - (+year); if (d < 0) d = 0; return SE_COLORS[d % SE_COLORS.length]; }
  function seFmt(n) {
    if (n === null || n === undefined || isNaN(n)) return "—";
    var a = Math.abs(n);
    if (a >= 100000) return Math.round(n).toLocaleString("zh-CN");
    if (a >= 1000) return n.toLocaleString("zh-CN", { maximumFractionDigits: 0 });
    return (Math.round(n * 100) / 100).toLocaleString("zh-CN");
  }
  /* 纵轴按模板 General 显示：整数不带千分位 */
  function seAxisFmt(n) {
    if (n === null || n === undefined || isNaN(n)) return "—";
    return Math.abs(n) >= 100 ? String(Math.round(n)) : String(Math.round(n * 100) / 100);
  }
  function sePct(n) { if (n===null||n===undefined||isNaN(n)) return "—"; return (n>0?"+":"")+n.toFixed(2)+"%"; }
  function seCls(n) { return n>0?"up":(n<0?"down":"flat"); }
  function seSignAbs(n) { return (n>0?"+":"")+seFmt(n); }
  function seMonth(idx) {
    var cum=[0,31,59,90,120,151,181,212,243,273,304,334,365];
    for (var m=1;m<=12;m++){ if (idx<cum[m]) return m+"月"; }
    return "12月";
  }
  /* Excel 自动刻度：整齐步长(1/2/2.5/5/10×10^k)，约 5~6 段，min 恒为 0 */
  function seScale(maxV) {
    if (!isFinite(maxV) || maxV <= 0) return { hi: 1, step: 0.2 };
    var raw = maxV / 6, exp = Math.floor(Math.log10(raw)), pow = Math.pow(10, exp), f = raw / pow;
    var nf = f <= 1 ? 1 : (f <= 2 ? 2 : (f <= 2.5 ? 2.5 : (f <= 5 ? 5 : 10)));
    var step = nf * pow;
    return { hi: Math.ceil(maxV / step) * step, step: step };
  }
  function seTable(c) {
    var l = c.latest;
    if (!l) return "";
    return '<table class="se-table"><thead><tr><th>数据日期</th><th>数据值</th><th>日环比</th><th>周环比</th></tr></thead><tbody><tr>'+
      '<td>'+esc(l.date)+'</td>'+
      '<td class="se-big">'+seFmt(l.value)+' <span class="se-unit">'+esc(l.unit||"")+'</span></td>'+
      '<td class="'+seCls(l.dodAbs)+'">'+(l.dodAbs===null?"—":seSignAbs(l.dodAbs)+" / "+sePct(l.dodPct))+'</td>'+
      '<td class="'+seCls(l.wowAbs)+'">'+(l.wowAbs===null?"—":seSignAbs(l.wowAbs)+" / "+sePct(l.wowPct))+'</td>'+
      '</tr></tbody></table>';
  }
  /* 纵轴：warrant 恒 min=0 取整齐上界；spread 含负值，覆盖 min~max 且必含 0 刻度 */
  function seRange(c, years, signed, adaptive) {
    var mx = 0, mn = 0, dmin = Infinity, dmax = -Infinity;
    c.series.forEach(function(s) {
      if (years.indexOf(s.year) < 0) return;
      s.data.forEach(function(v) {
        if (v === null || v === undefined || isNaN(v)) return;
        if (v > mx) mx = v;
        if (signed && v < mn) mn = v;
        if (v < dmin) dmin = v;
        if (v > dmax) dmax = v;
      });
    });
    if (!signed && !adaptive) {
      var sc = seScale(mx);
      return { lo: 0, hi: sc.hi, step: sc.step };
    }
    if (!signed && adaptive) {
      var span = Math.max(dmax - dmin, Math.abs(dmax) * 0.02, 1e-6);
      var step = seScale(span).step;
      var lo = Math.floor(dmin / step) * step;
      var hi = Math.ceil(dmax / step) * step;
      if (hi <= lo) hi = lo + step;
      return { lo: lo, hi: hi, step: step };
    }
    var span2 = Math.max(Math.abs(mn), Math.abs(mx), 1e-6);
    var sc2 = seScale(span2);
    var step2 = sc2.step;
    var lo2 = Math.floor(mn / step2) * step2;
    var hi2 = Math.ceil(mx / step2) * step2;
    if (hi2 <= lo2) hi2 = lo2 + step2;
    return { lo: lo2, hi: hi2, step: step2 };
  }
  /* 纵轴刻度 + 轴线（模板：min=0、整齐步长、刻度朝内、无水平网格线、#002060；价差额外画 0 基准线） */
  function seYAxisSvg(vmin, vmax, step, signed) {
    var out = [];
    var bottom = SE_H - SE_MB;
    out.push('<line class="se-axisline" x1="'+SE_ML+'" y1="'+SE_MT+'" x2="'+SE_ML+'" y2="'+bottom+'"/>');
    for (var vy=vmin; vy<=vmax + step*1e-6; vy += step) {
      var py = SE_MT + (vmax - vy) / (vmax - vmin) * (bottom - SE_MT);
      var isZero = signed && Math.abs(vy) < step*1e-6;
      out.push('<line class="'+(isZero?"se-zero":"se-ytick")+'" x1="'+SE_ML+'" y1="'+py+'" x2="'+(isZero?(SE_W-SE_MR):(SE_ML+7))+'" y2="'+py+'"/>');
      out.push('<text class="se-axis se-ylabel" x="'+(SE_ML-10)+'" y="'+(py+9)+'" text-anchor="end">'+seAxisFmt(vy)+'</text>');
    }
    return out.join("");
  }
  /* 横轴（模板 dateAx：m"月"、每月主刻度朝外、无网格线、标签 rot=-45°、#002060）
   * 若 chart 自带 axis/ticks（价差图按合约窗口交易季横轴），按自定义刻度绘制；否则固定 1~12 月（仓单/持仓） */
  function seXAxisSvg(c) {
    var out = [];
    var bottom = SE_H - SE_MB, right = SE_W - SE_MR;
    var N = (c && c.axis && c.axis.length) ? c.axis.length - 1 : 365;
    var X = function(i){ return SE_ML + i/N*(SE_W-SE_ML-SE_MR); };
    function tickAt(i, label) {
      var px = X(i);
      var ax = px - 4, ay = bottom + 13;
      out.push('<line class="se-xtick" x1="'+px+'" y1="'+bottom+'" x2="'+px+'" y2="'+(bottom+7)+'"/>');
      out.push('<text class="se-axis se-xlabel" transform="rotate(-45 '+ax+' '+ay+')" x="'+ax+'" y="'+ay+'" text-anchor="end">'+label+'</text>');
    }
    if (c && c.ticks && c.ticks.length) {
      c.ticks.forEach(function(t) { tickAt(t.i, t.label); });
    } else {
      var mcum=[0,31,59,90,120,151,181,212,243,273,304,334];
      for (var m=1;m<=12;m++) tickAt(mcum[m-1], m+"月");
    }
    /* 价差图以 0 线为横轴（se-zero 实线），底部只留月份刻度标签，避免横线压住负值区 */
    if (!(c && c.signed)) {
      out.push('<line class="se-axisline" x1="'+SE_ML+'" y1="'+bottom+'" x2="'+right+'" y2="'+bottom+'"/>');
    }
    return out.join("");
  }

  function seasonalSection(p) {
    return seSection(p, window.SEASONAL_DATA, {
      mod: "warrant", id: "s-seasonal", index: "08",
      title: "仓单 / 持仓季节性图",
      badge: "Wind · 月-日叠加 · ",
      note: "每条线代表一个年份（图例在上方，点年份按钮切换显示，默认近 5 年；纵轴自 0 起），鼠标悬停查看各年同期数值。",
      signed: false
    });
  }
  function spreadSection(p) {
    return seSection(p, window.SPREAD_DATA, {
      mod: "spread", id: "s-spread", index: "09",
      title: "月间价差季节性图",
      badge: "Wind · 钢联 · 月-日叠加 · ",
      note: "价差 = 近月合约 − 远月合约（元/吨）；横轴为该价差对应交割合约对的交易季（起点=远月交割月次月1日，如 1-5 从6/1、5-9 从10/1、9-1 从2/1），每条线代表同一对合约的一个交割年度（点年份按钮切换显示，默认近 5 年；0 线为横轴，正负分列两侧），鼠标悬停查看各年同期数值。",
      signed: true
    });
  }
  /* 通用季节性图区块：warrant（仓单/持仓，min=0）与 spread（价差，含负值与 0 线）共用渲染 */
  function seSection(p, SD, cfg) {
    if (!SD || !SD[p.id]) return "";
    var blk = SD[p.id];
    if (!blk || !blk.charts || !blk.charts.length) return "";
    var mod = cfg.mod, signed = cfg.signed;
    var cbase = (mod === 'spread') ? seSpreadBaseYear() : seBaseYear();
    var items = cfg.items || blk.charts.map(function(c, idx){ return { c: c, idx: idx }; });
    if (!items.length) return "";
    var html = cfg.inline ? '<div class="se-row">' :
      ('<div class="card section-anchor" id="'+cfg.id+'">'+
      '<div class="card-head"><div class="card-title">'+cfg.title+'</div>'+
      '<span class="card-index">'+cfg.index+'</span>'+
      '<span class="badge neutral" style="margin-left:auto">'+cfg.badge+items.length+' 图</span></div>'+
      '<div class="note-line">'+cfg.note+'</div>'+
      '<div class="se-row">');
    items.forEach(function(it) {
      var c = it.c, ci = it.idx;
      var cs = (c.signed !== undefined) ? !!c.signed : signed;
      var yrs = c.series.map(function(s){ return s.year; });
      var def = yrs.slice(-5);
      var adaptive = (mod === 'alloy' && !cs);
      var rg = seRange(c, def, cs, adaptive);
      var vmin = rg.lo, vmax = rg.hi, vstep = rg.step;
      var ax = c.axis || blk.axis, N = ax.length - 1;
      var X = function(i){ return SE_ML + i/N*(SE_W-SE_ML-SE_MR); };
      var Y = function(v){ return SE_MT+(vmax-v)/(vmax-vmin)*((SE_H-SE_MB)-SE_MT); };
      var svgs = ['<svg class="se-svg" viewBox="0 0 '+SE_W+' '+SE_H+'" preserveAspectRatio="none">'];
      svgs.push(seXAxisSvg(c));
      svgs.push('<g class="se-yaxis">'+seYAxisSvg(vmin, vmax, vstep, cs)+'</g>');
      c.series.forEach(function(s) {
        var pts=[];
        s.data.forEach(function(v,i){ if(v!==null&&v!==undefined&&!isNaN(v)) pts.push(X(i)+","+Y(v)); });
        if (pts.length>1) {
          var on = def.indexOf(s.year)>=0;
          svgs.push('<polyline class="se-line" data-year="'+s.year+'" stroke="'+seColor(s.year, cbase)+
            '" points="'+pts.join(" ")+'" style="display:'+(on?"":"none")+'"/>');
        }
      });
      svgs.push('<line class="se-hover" x1="0" y1="'+SE_MT+'" x2="0" y2="'+(SE_H-SE_MB)+'" style="display:none"/>');
      svgs.push('<g class="se-dots"></g>');
      svgs.push('<rect class="se-hit" x="'+SE_ML+'" y="'+SE_MT+'" width="'+(SE_W-SE_ML-SE_MR)+'" height="'+((SE_H-SE_MB)-SE_MT)+'" fill="transparent"/>');
      svgs.push('</svg>');
      var btns = yrs.map(function(yr) {
        var on = def.indexOf(yr)>=0;
        return '<button class="se-ybtn '+(on?"on":"")+'" data-mod="'+mod+'" data-ci="'+ci+'" data-year="'+yr+'">'+
          '<span class="se-dot" style="background:'+seColor(yr, cbase)+(on?"":";opacity:.3")+'"></span>'+yr+'</button>';
      }).join("");
      html += '<div class="se-chart" data-mod="'+mod+'" data-signed="'+(cs?"1":"0")+'" data-adaptive="'+(adaptive?"1":"0")+'" data-ci="'+ci+'" data-vmin="'+vmin+'" data-vmax="'+vmax+'" data-base="'+cbase+'">'+
        '<div class="se-chart-title">'+esc(c.title)+' <span class="se-unit">'+esc(c.unit)+'</span></div>'+
        '<div class="se-years">'+btns+'</div>'+
        '<div class="se-box">'+svgs.join("")+'<div class="se-tip"></div></div>'+
        seTable(c)+'</div>';
    });
    html += cfg.inline ? '</div>' : '</div></div>';
    return html;
  }
  /* 铁合金季节性图嵌入对应左侧目录分区（数据来自 alloy.js → window.ALLOY_DATA） */
  function alloySection(p, group) {
    var AD = window.ALLOY_DATA;
    if (!AD || !AD[p.id] || !AD[p.id].charts) return "";
    var items = [];
    AD[p.id].charts.forEach(function(c, idx) { if (c.group === group) items.push({ c: c, idx: idx }); });
    if (!items.length) return "";
    var title = (group === "profit" ? "成本与利润" : "价格基差仓单持仓") + " · 季节性图";
    var note = "数据来源 Mysteel · 铁合金.xlsx（指标参考铁合金早报），日频近 5 年 2022-2026，每条线代表一个年份（点年份按钮切换，默认全显），鼠标悬停查看各年同期数值。";
    return '<div class="sub-block alloy-block">'+
      '<div class="sub-block-title">'+title+' <span class="sub-block-note">'+items.length+' 图 · 钢联日度</span></div>'+
      '<div class="note-line">'+note+'</div>'+
      seSection(p, AD, { mod:"alloy", inline:true, items:items, signed:false })+
      '</div>';
  }


  /* 年份切换后，按当前显示年份重算纵轴与折线 */
  function seRedraw(chart, c, shownYears, signed) {
    if (!chart || !c || !shownYears.length) return;
    var adaptive = chart && chart.getAttribute && chart.getAttribute('data-adaptive') === '1';
    var rg = seRange(c, shownYears, signed, adaptive);
    if (!rg) return;
    var vmin=rg.lo, vmax=rg.hi, vstep=rg.step;
    chart.setAttribute('data-vmin', vmin);
    chart.setAttribute('data-vmax', vmax);
    var N = (c.axis ? c.axis.length : 366) - 1;
    var X = function(i){ return SE_ML + i/N*(SE_W-SE_ML-SE_MR); };
    var Y = function(v){ return SE_MT+(vmax-v)/(vmax-vmin)*((SE_H-SE_MB)-SE_MT); };
    var yaxis = chart.querySelector ? chart.querySelector('.se-yaxis') : null;
    if (yaxis) yaxis.innerHTML = seYAxisSvg(vmin, vmax, vstep, signed);
    c.series.forEach(function(s) {
      var line = chart.querySelector ? chart.querySelector('.se-line[data-year="'+s.year+'"]') : null;
      if (!line) return;
      var pts=[];
      s.data.forEach(function(v,i){ if(v!==null&&v!==undefined&&!isNaN(v)) pts.push(X(i)+','+Y(v)); });
      if (pts.length>1) line.setAttribute('points', pts.join(' '));
    });
  }

  function bindSeasonal() {
    if (!document.querySelectorAll) return;
    var route = (typeof location!=="undefined" && location.hash||"").replace("#/","");
    var DATASETS = { warrant: window.SEASONAL_DATA, spread: window.SPREAD_DATA, alloy: window.ALLOY_DATA };
    function blkOf(mod) {
      var SD = DATASETS[mod];
      return (SD && SD[route]) ? SD[route] : null;
    }

    document.querySelectorAll(".se-ybtn").forEach(function(btn) {
      btn.onclick = function() {
        var mod=btn.getAttribute("data-mod")||"warrant";
        var ci=btn.getAttribute("data-ci"), yr=btn.getAttribute("data-year");
        var on=btn.classList.toggle("on");
        var dot=btn.querySelector(".se-dot"); if (dot) dot.style.opacity=on?"1":".3";
        var chart=document.querySelector('.se-chart[data-mod="'+mod+'"][data-ci="'+ci+'"]');
        if (!chart) return;
        var line=chart.querySelector('.se-line[data-year="'+yr+'"]');
        if (line) line.style.display=on?"":"none";
        var blk=blkOf(mod);
        if (blk && blk.charts[ci]) {
          var shown=[];
          chart.querySelectorAll('.se-ybtn.on').forEach(function(b){ shown.push(b.getAttribute('data-year')); });
          if (!shown.length) shown=[yr];
          seRedraw(chart, blk.charts[ci], shown, chart.getAttribute("data-signed")==="1");
        }
      };
    });

    document.querySelectorAll(".se-chart").forEach(function(chart) {
      var svg=chart.querySelector(".se-svg"), hit=chart.querySelector(".se-hit"),
          hover=chart.querySelector(".se-hover"), dots=chart.querySelector(".se-dots"),
          tip=chart.querySelector(".se-tip");
      if (!svg||!hit||!hover||!dots||!tip) return;
      var mod=chart.getAttribute("data-mod")||"warrant";
      var blk=blkOf(mod);
      var ci=+chart.getAttribute("data-ci");
      var curC = blk && blk.charts ? blk.charts[ci] : null;
      var ax = (curC && curC.axis) || (blk && blk.axis);
      var N = ax ? ax.length - 1 : 365;
      var cbase = +(chart.getAttribute('data-base') || seBaseYear());
      var Y=function(v){
        var lo=+chart.getAttribute('data-vmin'), hi=+chart.getAttribute('data-vmax');
        return SE_MT+(hi-v)/(hi-lo)*((SE_H-SE_MB)-SE_MT);
      };
      function shownYears() {
        var a=[];
        chart.querySelectorAll('.se-ybtn.on').forEach(function(b){ a.push(b.getAttribute('data-year')); });
        return a;
      }
      function hasVal(i) {
        if (!blk||!blk.charts[ci]) return false;
        var shown=shownYears();
        return blk.charts[ci].series.some(function(s){
          if (shown.indexOf(s.year)<0) return false;
          return s.data[i]!==null && s.data[i]!==undefined && !isNaN(s.data[i]);
        });
      }
      hit.addEventListener("mousemove", function(e) {
        var r=svg.getBoundingClientRect();
        var ratio=(e.clientX-r.left)/r.width;
        var svgx=ratio*SE_W;
        var idx=Math.max(0,Math.min(N,Math.round((svgx-SE_ML)/(SE_W-SE_ML-SE_MR)*N)));
        var R=20; /* 逐条折线各自吸附到最近有效交易日（覆盖国庆/春节等连续休市） */
        var rows=[], dotsHtml="", picks=[];
        if (blk && blk.charts[ci]) {
          var shown=shownYears();
          blk.charts[ci].series.forEach(function(s) {
            if (shown.indexOf(s.year)<0) return;
            var line=chart.querySelector('.se-line[data-year="'+s.year+'"]');
            if (!line || line.style.display==="none") return;
            var best=-1, bd=1e9;
            for (var j=Math.max(0,idx-R); j<=Math.min(N,idx+R); j++) {
              var vv=s.data[j];
              if (vv===null||vv===undefined||isNaN(vv)) continue;
              var dj=Math.abs(j-idx);
              if (dj<bd) { bd=dj; best=j; }
            }
            /* 极端长假或边界：退一步在整条序列内找离鼠标最近的有效点 */
            if (best<0) {
              for (var k=0; k<=N; k++) {
                var v2=s.data[k];
                if (v2===null||v2===undefined||isNaN(v2)) continue;
                var dk=Math.abs(k-idx);
                if (dk<bd) { bd=dk; best=k; }
              }
            }
            if (best<0) return;
            var v=s.data[best];
            picks.push(best);
            var dpx=SE_ML+best/N*(SE_W-SE_ML-SE_MR);
            var dlab=(ax&&best!==idx) ? ax[best].replace("-","/") : "";
            var tag=dlab ? '<span style="color:#999;font-size:10px;margin-left:4px">'+dlab+'</span>' : "";
            rows.push('<div class="se-tip-row"><span><span class="se-dot" style="background:'+seColor(s.year, cbase)+'"></span>'+s.year+tag+'</span><span>'+seFmt(v)+'</span></div>');
            dotsHtml += '<circle class="se-dotpt" cx="'+dpx+'" cy="'+Y(v)+'" r="5" fill="'+seColor(s.year, cbase)+'"/>';
          });
        }
        /* 竖线与标题日期锚定到各年吸附点的中位交易日，保证「日期↔数值」一致 */
        var anchor=idx;
        if (picks.length) { picks.sort(function(x,y){return x-y;}); anchor=picks[Math.floor(picks.length/2)]; }
        var px=SE_ML+anchor/N*(SE_W-SE_ML-SE_MR);
        hover.setAttribute("x1",px); hover.setAttribute("x2",px); hover.style.display="";
        dots.innerHTML=dotsHtml;
        var axis = ax ? ax[anchor] : null;
        tip.innerHTML='<div class="se-tip-d">'+(axis?axis.replace("-","/"):seMonth(anchor))+'</div>'+(rows.join("")||'<div style="color:#bbb">无数据</div>');
        tip.classList.add("show");
        var left=Math.min(Math.max(e.clientX-r.left+12,0), r.width-140);
        tip.style.left=left+"px"; tip.style.top="6px";
      });
      hit.addEventListener("mouseleave", function() {
        hover.style.display="none"; dots.innerHTML=""; tip.classList.remove("show");
      });
    });
  }

  function priceBar(p, R) {
    const W = 880, H = 92, PAD = 54;
    const x = (v) => PAD + ((v - R.low) / (R.high - R.low)) * (W - PAD * 2);
    const y = 48;
    const cx = x(Math.max(R.low, Math.min(R.high, p.price)));

    let costSvg = "";
    if (R.costLine && R.costLine >= R.low && R.costLine <= R.high) {
      const kx = x(R.costLine);
      costSvg = `
        <line x1="${kx}" y1="${y - 22}" x2="${kx}" y2="${y + 10}"
              stroke="#c0392b" stroke-width="1.5" stroke-dasharray="4 3"/>
        <text x="${kx}" y="${y - 28}" fill="#c0392b" font-size="11" font-weight="600"
              text-anchor="middle" font-family="sans-serif">${esc(R.costLabel)}</text>`;
    }

    return `
      <div style="margin-bottom:20px; overflow-x:auto">
        <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" xmlns="http://www.w3.org/2000/svg">
          <line x1="${PAD}" y1="${y}" x2="${W - PAD}" y2="${y}"
                stroke="#d6dce2" stroke-width="3" stroke-linecap="round"/>
          <circle cx="${PAD}" cy="${y}" r="4" fill="#8b98a6"/>
          <circle cx="${W - PAD}" cy="${y}" r="4" fill="#8b98a6"/>
          <text x="${PAD}" y="${y + 24}" fill="#7b8794" font-size="11.5"
                text-anchor="middle" font-family="sans-serif">支撑 ${R.low}</text>
          <text x="${W - PAD}" y="${y + 24}" fill="#7b8794" font-size="11.5"
                text-anchor="middle" font-family="sans-serif">压力 ${R.high}</text>
          ${costSvg}
          <polygon points="${cx},${y - 12} ${cx - 7},${y - 24} ${cx + 7},${y - 24}" fill="#1f5673"/>
          <text x="${cx}" y="${y - 30}" fill="#1f5673" font-size="12.5" font-weight="700"
                text-anchor="middle" font-family="sans-serif">现价 ${esc(p.price)}</text>
        </svg>
        <div style="text-align:center;font-size:11px;color:var(--text-3);margin-top:2px">
          当前价在区间中的相对位置（区间为参考值，非预测）
        </div>
      </div>`;
  }  /* ============================================================
   * 路由
   * ============================================================ */
  let current = "";

  /* 左侧二级目录跳转：切到品种页后滚动到对应板块 */
  function navTo(route, scroll) {
    go(route);
    const target = document.getElementById("s-" + scroll)
                || document.getElementById("m-" + scroll);
    if (target) setTimeout(() => target.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  function go(route) {
    current = route;
    document.querySelectorAll(".nav-item").forEach((el) => {
      el.classList.toggle("active", el.dataset.route === route);
    });
    if (route === "overview") renderOverview();
    else if (route === "macro") renderMacro();
    else renderProduct(route);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (location.hash !== "#/" + route) history.replaceState(null, "", "#/" + route);
  }

  function refresh() {
    if (current === "overview") renderOverview();
    else if (current === "macro") renderMacro();
    else renderProduct(current);
  }

  function bindTableRoutes() {
    document.querySelectorAll("[data-route]").forEach((el) => {
      if (el.classList.contains("nav-item") || el.classList.contains("nav-sub")) return;
      el.addEventListener("click", () => go(el.dataset.route));
    });
  }

  function bindChips() {
    document.querySelectorAll(".chip[data-scroll]").forEach((el) => {
      el.addEventListener("click", () => {
        const t = document.getElementById("s-" + el.dataset.scroll)
               || document.getElementById("m-" + el.dataset.scroll);
        if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  /* ---------- 启动 ---------- */
  function init() {
    document.title = D.meta.title;
    renderSidebar();
    const hash = (location.hash || "").replace("#/", "");
    const valid = ["overview", "macro"].concat(D.products.map((p) => p.id));
    go(valid.indexOf(hash) >= 0 ? hash : "overview");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
