(function () {
  const fmt = new Intl.NumberFormat("ru-RU");

  const weekHighlightIds = new Set(["avg_check", "avg_guest", "del_after", "del_before", "guests"]);
  const extraNameIndentIds = new Set(["cash", "cashless", "cards"]);

  const kpis = [
    { id:"revenue", name:"Выручка, руб", today:500521, yesterday:480521, week:4805121, history:[12000,320000,410000,465000,385000,480521,500521] },
    { id:"cash", name:"Наличные", today:300000, yesterday:300000, week:300000, history:[180000,230000,250000,210000,280000,300000,300000] },
    { id:"cashless", name:"Безналичный расчет", today:100000, yesterday:100000, week:100000, history:[86000,92000,98000,94000,101000,100000,100000] },
    { id:"cards", name:"Кредитные карты", today:100521, yesterday:100521, week:100521, history:[76000,88000,94000,97000,99000,100521,100521] },
    { id:"avg_check", name:"Средний чек, руб", today:1300, yesterday:900, week:900, history:[820,860,880,910,980,900,1300] },
    { id:"avg_guest", name:"Средний гость, руб", today:1200, yesterday:800, week:800, history:[720,760,790,820,900,800,1200] },
    { id:"del_after", name:"Удаления из чека (после оплаты), руб", today:1000, yesterday:1100, week:900, history:[1350,1280,1200,1150,1080,1100,1000] },
    { id:"del_before", name:"Удаления из чека (до оплаты), руб", today:1300, yesterday:1300, week:900, history:[1500,1420,1360,1320,1280,1300,1300] },
    { id:"checks", name:"Количество чеков", today:34, yesterday:36, week:34, history:[28,30,33,35,32,36,34] },
    { id:"guests", name:"Количество гостей", today:34, yesterday:36, week:32, history:[26,29,31,35,33,36,34] },
  ];

  const byId = new Map(kpis.map((k) => [k.id, k]));
  const tbody = document.getElementById("kpiTbody");

  const state = {
    activeId: kpis[0]?.id ?? null,
    zoom: null,
    isSpacePressed: false,
    drag: null,
  };

  const chartRow = document.createElement("tr");
  chartRow.className = "chart-row";
  chartRow.innerHTML = `
    <td class="td" colspan="4">
      <div class="chart-wrap" id="chartWrap">
        <button type="button" class="chart-reset" id="chartReset" hidden aria-label="Сбросить масштаб">
          <span class="icon" aria-hidden="true">↺</span>
          <span>Сброс</span>
        </button>
        <div id="chartHost" aria-label="chart"></div>
        <div class="chart-tooltip" id="chartTooltip"></div>
      </div>
    </td>
  `;

  const chartWrap = chartRow.querySelector("#chartWrap");
  const chartHost = chartRow.querySelector("#chartHost");
  const chartTooltip = chartRow.querySelector("#chartTooltip");
  const chartReset = chartRow.querySelector("#chartReset");

  document.addEventListener("keydown", (e) => {
    if (e.code === "Space") state.isSpacePressed = true;
  });

  document.addEventListener("keyup", (e) => {
    if (e.code === "Space") state.isSpacePressed = false;
  });

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function percentChange(today, yesterday) {
    if (!yesterday) return 0;
    return Math.round(((today - yesterday) / yesterday) * 100);
  }

  function cellTone(delta) {
    if (delta === 0) return "zero";
    return delta < 0 ? "neg" : "pos";
  }

  function deltaTone(delta) {
    return delta < 0 ? "neg" : "pos";
  }

  function activeKpi() {
    return byId.get(state.activeId) || kpis[0];
  }

  function createRow(kpi) {
    const delta = percentChange(kpi.today, kpi.yesterday);

    const tr = document.createElement("tr");
    tr.className = "kpi-row";
    tr.tabIndex = 0;
    tr.dataset.kpiId = kpi.id;

    const nameTd = document.createElement("td");
    nameTd.className = "td td--name";
    nameTd.textContent = kpi.name;
    if (extraNameIndentIds.has(kpi.id)) nameTd.classList.add("td--name-extra");

    const todayTd = document.createElement("td");
    todayTd.className = "td td--today";
    todayTd.textContent = fmt.format(kpi.today);

    const yTd = document.createElement("td");
    yTd.className = `td td--yesterday td--${cellTone(delta)}`;

    const yWrap = document.createElement("div");
    yWrap.className = "ycell";

    const yVal = document.createElement("span");
    yVal.textContent = fmt.format(kpi.yesterday);

    const yPct = document.createElement("span");
    yPct.className = `ydelta ydelta--${deltaTone(delta)}`;
    yPct.textContent = `${delta}%`;

    yWrap.appendChild(yVal);
    yWrap.appendChild(yPct);
    yTd.appendChild(yWrap);

    const weekTd = document.createElement("td");
    weekTd.className = "td td--week";
    weekTd.textContent = fmt.format(kpi.week);
    if (weekHighlightIds.has(kpi.id)) weekTd.classList.add("td--week-good");
    if (kpi.id === "revenue") weekTd.classList.add("td--week-bad");

    tr.append(nameTd, todayTd, yTd, weekTd);

    const onSelect = () => selectKpi(kpi.id);
    tr.addEventListener("click", onSelect);
    tr.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onSelect();
      }
    });

    return tr;
  }

  function renderTable() {
    tbody.innerHTML = "";

    const active = activeKpi();
    const rest = kpis.filter((k) => k.id !== active.id);

    tbody.appendChild(createRow(active));
    tbody.appendChild(chartRow);
    for (const k of rest) tbody.appendChild(createRow(k));
  }

  function setWrapCursor(mode) {
    chartWrap.classList.toggle("is-zooming", mode === "zoom");
    chartWrap.classList.toggle("is-panning", mode === "pan");
  }

  function hideTooltip() {
    chartTooltip.classList.remove("is-visible");
  }

  function showTooltip(clientX, clientY, value) {
    chartTooltip.textContent = fmt.format(Number(value));

    const wrapRect = chartWrap.getBoundingClientRect();
    const tipRect = chartTooltip.getBoundingClientRect();

    let x = clientX - wrapRect.left + 10;
    let y = clientY - wrapRect.top - 10;

    const maxX = wrapRect.width - tipRect.width - 6;
    const maxY = wrapRect.height - tipRect.height - 6;

    x = clamp(x, 6, maxX);
    y = clamp(y, 6, maxY);

    chartTooltip.style.left = `${x}px`;
    chartTooltip.style.top = `${y}px`;
    chartTooltip.classList.add("is-visible");
  }

  function renderChart(kpi) {
    const values = kpi.history;
    const total = values.length;

    const W = 680;
    const H = 240;
    const padL = 48;
    const padR = 14;
    const padT = 14;
    const padB = 28;

    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const view = state.zoom
      ? {
          start: clamp(state.zoom.start, 0, total - 2),
          end: clamp(state.zoom.end, 1, total - 1),
        }
      : { start: 0, end: total - 1 };

    if (state.zoom && view.end <= view.start) {
      state.zoom = null;
      return renderChart(kpi);
    }

    chartReset.hidden = !state.zoom;

    const visibleIdx = [];
    for (let i = view.start; i <= view.end; i++) visibleIdx.push(i);

    const visibleValues = visibleIdx.map((i) => values[i]);
    const maxV = Math.max(0, ...visibleValues);
    const vMin = 0;
    const vMax = maxV ? maxV * 1.08 : 1;

    const count = visibleIdx.length;
    const stepX = count > 1 ? innerW / (count - 1) : innerW;

    const points = visibleIdx.map((fullIndex, localIndex) => {
      const v = values[fullIndex];
      const x = padL + localIndex * stepX;
      const t = (v - vMin) / (vMax - vMin);
      const y = padT + (1 - t) * innerH;
      return { x, y, v, fullIndex };
    });

    const poly = points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");

    const TICK = 4;
    const axisX = padL;
    const axisY = padT + innerH;

    const yTicks = Array.from({ length: 5 }, (_, i) => {
      const y = padT + (innerH / 4) * i;
      const x = axisX - TICK;
      return `<rect class="tick" x="${x}" y="${y - TICK / 2}" width="${TICK}" height="${TICK}" />`;
    }).join("");

    const xTicks = Array.from({ length: 7 }, (_, i) => {
      const x = padL + (innerW / 6) * i;
      const y = axisY;
      return `<rect class="tick" x="${x - TICK / 2}" y="${y}" width="${TICK}" height="${TICK}" />`;
    }).join("");

    const circles = points
      .map((p) => `
        <circle
          class="point"
          cx="${p.x}"
          cy="${p.y}"
          r="4"
          data-full-index="${p.fullIndex}"
          data-value="${p.v}"
          tabindex="0"
          role="button"
          aria-label="${fmt.format(p.v)}"
        ></circle>
      `)
      .join("");

    chartHost.innerHTML = `
      <svg id="chartSvg" viewBox="0 0 ${W} ${H}" width="100%" height="100%" role="img" aria-label="line chart">
        <line class="axis" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + innerH}" />
        <line class="axis" x1="${padL}" y1="${padT + innerH}" x2="${padL + innerW}" y2="${padT + innerH}" />

        ${yTicks}
        ${xTicks}

        <polyline class="series" id="seriesLine" points="${poly}" />
        <line class="crosshair" id="crosshair" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + innerH}" visibility="hidden" />
        <rect class="selection" id="selection" x="${padL}" y="${padT}" width="0" height="${innerH}" visibility="hidden"></rect>

        <rect id="hoverZone" x="${padL}" y="${padT}" width="${innerW}" height="${innerH}" fill="transparent"></rect>

        ${circles}
      </svg>
    `;

    const svg = chartHost.querySelector("#chartSvg");
    const hoverZone = svg.querySelector("#hoverZone");
    const crosshair = svg.querySelector("#crosshair");
    const selection = svg.querySelector("#selection");
    const seriesLine = svg.querySelector("#seriesLine");
    const pointEls = Array.from(svg.querySelectorAll("circle.point"));

    const len = seriesLine.getTotalLength();
    seriesLine.style.strokeDasharray = `${len}`;
    seriesLine.style.strokeDashoffset = `${len}`;
    seriesLine.getBoundingClientRect();
    seriesLine.style.transition = "stroke-dashoffset 420ms ease";
    requestAnimationFrame(() => { seriesLine.style.strokeDashoffset = "0"; });

    function svgPoint(clientX, clientY) {
      const rect = svg.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * W;
      const y = ((clientY - rect.top) / rect.height) * H;
      return { x, y };
    }

    function localIndexFromX(svgX) {
      const rel = svgX - padL;
      const raw = stepX ? Math.round(rel / stepX) : 0;
      return clamp(raw, 0, count - 1);
    }

    function setActive(fullIndex) {
      for (const el of pointEls) {
        el.classList.toggle("is-active", Number(el.dataset.fullIndex) === fullIndex);
      }
    }

    function clearActive() {
      for (const el of pointEls) el.classList.remove("is-active");
    }

    function showCrosshairAt(x) {
      crosshair.setAttribute("x1", `${x}`);
      crosshair.setAttribute("x2", `${x}`);
      crosshair.setAttribute("visibility", "visible");
    }

    function hideCrosshair() {
      crosshair.setAttribute("visibility", "hidden");
    }

    function clearHover() {
      hideCrosshair();
      clearActive();
      hideTooltip();
    }

    function selectionToZoom(x0, x1) {
      const left = Math.min(x0, x1);
      const right = Math.max(x0, x1);

      const li = localIndexFromX(left);
      const ri = localIndexFromX(right);

      const start = points[li]?.fullIndex;
      const end = points[ri]?.fullIndex;

      if (typeof start !== "number" || typeof end !== "number") return null;
      if (end - start < 1) return null;

      return { start, end };
    }

    function hoverMagnet(e) {
      const p = svgPoint(e.clientX, e.clientY);
      const li = localIndexFromX(p.x);
      const nearest = points[li];
      if (!nearest) return;

      showCrosshairAt(nearest.x);
      setActive(nearest.fullIndex);

      const dx = p.x - nearest.x;
      const dy = p.y - nearest.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= 16) showTooltip(e.clientX, e.clientY, nearest.v);
      else hideTooltip();
    }

    chartReset.onclick = () => {
      state.zoom = null;
      renderChart(kpi);
    };

    svg.addEventListener("pointermove", (e) => {
      if (state.drag) return;
      hoverMagnet(e);
    });

    svg.addEventListener("pointerleave", () => {
      if (state.drag) return;
      clearHover();
    });

    hoverZone.addEventListener("pointerdown", (e) => {
      hoverZone.setPointerCapture(e.pointerId);
      const p = svgPoint(e.clientX, e.clientY);

      if (state.zoom && state.isSpacePressed) {
        state.drag = { type: "pan", startX: p.x, startRange: { ...state.zoom } };
        setWrapCursor("pan");
        selection.setAttribute("visibility", "hidden");
        hideTooltip();
        return;
      }

      state.drag = { type: "zoom", startX: p.x };
      setWrapCursor("zoom");
      selection.setAttribute("x", `${p.x}`);
      selection.setAttribute("width", "0");
      selection.setAttribute("visibility", "visible");
      hideTooltip();
    });

    hoverZone.addEventListener("pointermove", (e) => {
      if (!state.drag) return;

      const p = svgPoint(e.clientX, e.clientY);

      if (state.drag.type === "zoom") {
        const x0 = state.drag.startX;
        const x1 = p.x;
        selection.setAttribute("x", `${Math.min(x0, x1)}`);
        selection.setAttribute("width", `${Math.abs(x1 - x0)}`);
        return;
      }

      if (state.drag.type === "pan" && state.zoom) {
        const dx = p.x - state.drag.startX;
        const shift = stepX ? Math.round(dx / stepX) : 0;

        const start0 = state.drag.startRange.start;
        const end0 = state.drag.startRange.end;
        const span = end0 - start0;

        const nextStart = clamp(start0 - shift, 0, total - 1 - span);
        state.zoom = { start: nextStart, end: nextStart + span };
        renderChart(kpi);
      }
    });

    hoverZone.addEventListener("pointerup", (e) => {
      if (!state.drag) return;

      const p = svgPoint(e.clientX, e.clientY);

      if (state.drag.type === "zoom") {
        selection.setAttribute("visibility", "hidden");
        if (Math.abs(p.x - state.drag.startX) > 10) {
          const nextZoom = selectionToZoom(state.drag.startX, p.x);
          if (nextZoom) {
            state.zoom = nextZoom;
            renderChart(kpi);
          }
        }
      }

      state.drag = null;
      setWrapCursor(null);
    });

    svg.addEventListener("keydown", (e) => {
      const el = e.target;
      if (!(el instanceof Element) || !el.matches("circle.point")) return;

      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;

      e.preventDefault();

      const currentFull = Number(el.getAttribute("data-full-index"));
      const currentLocal = points.findIndex((p) => p.fullIndex === currentFull);
      if (currentLocal < 0) return;

      const dir = e.key === "ArrowRight" ? 1 : -1;
      const nextLocal = clamp(currentLocal + dir, 0, points.length - 1);
      const nextFull = points[nextLocal].fullIndex;

      const nextEl = svg.querySelector(`circle.point[data-full-index="${nextFull}"]`);
      if (nextEl) nextEl.focus();
    });

    svg.addEventListener("focusin", (e) => {
      const el = e.target;
      if (!(el instanceof Element) || !el.matches("circle.point")) return;

      const fullIndex = Number(el.getAttribute("data-full-index"));
      const p = points.find((x) => x.fullIndex === fullIndex);
      if (!p) return;

      showCrosshairAt(p.x);
      setActive(fullIndex);

      const rect = svg.getBoundingClientRect();
      const clientX = rect.left + (p.x / W) * rect.width;
      const clientY = rect.top + (p.y / H) * rect.height;

      showTooltip(clientX, clientY, p.v);
    });

    svg.addEventListener("focusout", () => {
      requestAnimationFrame(() => {
        if (!chartWrap.contains(document.activeElement) && !state.drag) clearHover();
      });
    });
  }

  function selectKpi(id) {
    if (id === state.activeId) return;
    state.activeId = id;
    state.zoom = null;
    renderTable();
    renderChart(activeKpi());
  }

  if (!kpis.length) return;

  renderTable();
  renderChart(activeKpi());
})();
