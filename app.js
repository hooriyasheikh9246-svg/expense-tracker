const STORAGE_KEY = "pastel_expense_tracker_pkr_v2";

const DEFAULT_ENTRIES = [];

const SUGGESTIONS = {
  expense: ["Food", "Travel", "Groceries", "Bills", "Shopping", "Health"],
  income: ["Salary", "Freelance", "Gift", "Bonus", "Tutoring"]
};

const PIE_COLORS = ["#7e22ce", "#db2777", "#c084fc", "#f472b6", "#a855f7", "#fb7185"];

function loadEntries() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_ENTRIES));
    return [...DEFAULT_ENTRIES];
  }
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function formatPKR(value) {
  return `PKR ${Number(value || 0).toLocaleString("en-PK")}`;
}

function getMonthKey(dateStr) {
  return String(dateStr || "").slice(0, 7);
}

function formatMonthLabel(key) {
  const [y, m] = key.split("-");
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const idx = Number(m) - 1;
  return names[idx] ? `${names[idx]} ${y}` : key;
}

function initAddPage() {
  const form = document.getElementById("entryForm");
  if (!form || form.dataset.bound) return;
  form.dataset.bound = "1";

  const expBtn = document.getElementById("toggleExpense");
  const incBtn = document.getElementById("toggleIncome");
  const chipsEl = document.getElementById("categoryChips");
  const amountEl = document.getElementById("amountInput");
  const titleEl = document.getElementById("titleInput");
  const dateEl = document.getElementById("dateInput");
  const submitBtn = document.getElementById("submitBtn");
  const toastEl = document.getElementById("toast");

  let activeType = "expense";
  let selectedCategory = SUGGESTIONS.expense[0];
  if (!dateEl.value) {
    dateEl.value = new Date().toISOString().slice(0, 10);
  }

  function renderChips() {
    const list = SUGGESTIONS[activeType];
    if (!list.includes(selectedCategory)) selectedCategory = list[0];
    chipsEl.innerHTML = list
      .map(
        (cat) =>
          `<button type="button" class="chip ${cat === selectedCategory ? "selected" : ""}" data-cat="${cat}">${cat}</button>`
      )
      .join("");
  }

  function setType(type) {
    activeType = type;
    selectedCategory = SUGGESTIONS[type][0];
    expBtn.classList.toggle("active", type === "expense");
    incBtn.classList.toggle("active", type === "income");
    submitBtn.textContent = type === "expense" ? "Add Expense" : "Add Income";
    renderChips();
  }

  expBtn.addEventListener("click", () => setType("expense"));
  incBtn.addEventListener("click", () => setType("income"));

  chipsEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    selectedCategory = btn.dataset.cat;
    renderChips();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const amount = Number(amountEl.value);
    if (!Number.isFinite(amount) || amount <= 0) {
      toastEl.textContent = "Please enter a valid amount.";
      return;
    }

    const entries = loadEntries();
    entries.unshift({
      id: `T${Date.now()}`,
      type: activeType,
      category: selectedCategory,
      title: titleEl.value.trim() || selectedCategory,
      amount,
      date: dateEl.value || new Date().toISOString().slice(0, 10)
    });
    saveEntries(entries);

    amountEl.value = "";
    titleEl.value = "";
    toastEl.textContent = `Saved ${activeType} (${formatPKR(amount)}) under ${selectedCategory}.`;
  });

  setType("expense");
}

function drawMonthlyBarChart(canvas, entries) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const monthMap = {};
  entries.forEach((item) => {
    const key = getMonthKey(item.date);
    if (!key) return;
    if (!monthMap[key]) monthMap[key] = { income: 0, expense: 0 };
    monthMap[key][item.type] = (monthMap[key][item.type] || 0) + Number(item.amount || 0);
  });

  const keys = Object.keys(monthMap).sort().slice(-5);
  if (!keys.length) {
    ctx.fillStyle = "#786a8c";
    ctx.font = "13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("No monthly chart data yet", w / 2, h / 2);
    return;
  }

  const maxVal = Math.max(1, ...keys.flatMap((k) => [monthMap[k].income, monthMap[k].expense]));
  const padBottom = 34;
  const padTop = 18;
  const chartH = h - padBottom - padTop;
  const groupW = w / keys.length;
  const barW = Math.min(22, groupW * 0.28);

  keys.forEach((k, i) => {
    const cx = i * groupW + groupW / 2;
    const incH = (monthMap[k].income / maxVal) * chartH;
    const expH = (monthMap[k].expense / maxVal) * chartH;

    ctx.fillStyle = "#7e22ce";
    ctx.fillRect(cx - barW - 3, padTop + chartH - incH, barW, incH);

    ctx.fillStyle = "#f472b6";
    ctx.fillRect(cx + 3, padTop + chartH - expH, barW, expH);

    ctx.fillStyle = "#786a8c";
    ctx.font = "11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(formatMonthLabel(k).split(" ")[0], cx, h - 12);
  });
}

function initAnalyticsPage() {
  const canvas = document.getElementById("monthlyBarChart");
  if (!canvas) return;

  const totalIncEl = document.getElementById("totalIncome");
  const totalExpEl = document.getElementById("totalExpense");
  const historyEl = document.getElementById("historyList");
  const entries = loadEntries();

  const totalInc = entries.filter((e) => e.type === "income").reduce((s, e) => s + Number(e.amount || 0), 0);
  const totalExp = entries.filter((e) => e.type === "expense").reduce((s, e) => s + Number(e.amount || 0), 0);

  totalIncEl.textContent = formatPKR(totalInc);
  totalExpEl.textContent = formatPKR(totalExp);
  drawMonthlyBarChart(canvas, entries);

  const recent = [...entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  historyEl.innerHTML = recent.length
    ? recent
        .map(
          (e) => `
            <div class="tx-row">
              <div class="tx-meta">
                <strong>${e.title}</strong>
                <span>${e.category} · ${e.date}</span>
              </div>
              <div class="tx-right">
                <span class="tx-amount ${e.type}">${e.type === "income" ? "+" : "-"}${formatPKR(e.amount)}</span>
              </div>
            </div>
          `
        )
        .join("")
    : `<p class="empty">No transactions yet.</p>`;
}

function drawDonutChart(canvas, categoryTotals, totalAmount) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const r = 74;
  ctx.clearRect(0, 0, w, h);

  const entries = Object.entries(categoryTotals);
  if (!entries.length || totalAmount === 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "#eadbf7";
    ctx.lineWidth = 22;
    ctx.stroke();
    return;
  }

  let startAngle = -Math.PI / 2;
  entries.forEach(([, val], idx) => {
    const slice = (val / totalAmount) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, startAngle, startAngle + slice);
    ctx.strokeStyle = PIE_COLORS[idx % PIE_COLORS.length];
    ctx.lineWidth = 22;
    ctx.stroke();
    startAngle += slice;
  });

  ctx.fillStyle = "#221633";
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(formatPKR(totalAmount), cx, cy + 5);
}

function initTransactionsPage() {
  const canvas = document.getElementById("pieChart");
  if (!canvas) return;

  const monthSelect = document.getElementById("monthSelect");
  const typeSelect = document.getElementById("typeSelect");
  const legendEl = document.getElementById("pieLegend");
  const listEl = document.getElementById("txList");
  const topCatEl = document.getElementById("topCategoryText");

  function syncMonths(entries) {
    const months = [...new Set(entries.map((e) => getMonthKey(e.date)).filter(Boolean))].sort().reverse();
    const current = monthSelect.value;
    monthSelect.innerHTML = months.length
      ? months.map((m) => `<option value="${m}">${formatMonthLabel(m)}</option>`).join("")
      : `<option value="">No months</option>`;
    if (months.includes(current)) {
      monthSelect.value = current;
    } else if (months.length) {
      monthSelect.value = months[0];
    }
  }

  function render() {
    const entries = loadEntries();
    syncMonths(entries);

    const month = monthSelect.value;
    const type = typeSelect.value;
    const filtered = entries.filter((e) => getMonthKey(e.date) === month && e.type === type);

    const totals = {};
    filtered.forEach((e) => {
      totals[e.category] = (totals[e.category] || 0) + Number(e.amount || 0);
    });

    const grandTotal = filtered.reduce((s, e) => s + Number(e.amount || 0), 0);
    drawDonutChart(canvas, totals, grandTotal);

    const sortedCats = Object.entries(totals).sort((a, b) => b[1] - a[1]);
    topCatEl.textContent = sortedCats.length ? `${sortedCats[0][0]} (${formatPKR(sortedCats[0][1])})` : "No data";

    legendEl.innerHTML = sortedCats
      .map(
        ([cat, val], idx) => `
          <span class="legend-item">
            <span class="dot" style="background:${PIE_COLORS[idx % PIE_COLORS.length]}"></span>
            ${cat}: ${formatPKR(val)}
          </span>
        `
      )
      .join("");

    listEl.innerHTML = filtered.length
      ? filtered
          .map(
            (e) => `
              <div class="tx-row">
                <div class="tx-meta">
                  <strong>${e.title}</strong>
                  <span>${e.category} · ${e.date}</span>
                </div>
                <div class="tx-right">
                  <span class="tx-amount ${e.type}">${e.type === "income" ? "+" : "-"}${formatPKR(e.amount)}</span>
                  <button type="button" class="del-btn" data-del="${e.id}">Delete</button>
                </div>
              </div>
            `
          )
          .join("")
      : `<p class="empty">No ${type} records for this month.</p>`;
  }

  if (!listEl.dataset.bound) {
    listEl.dataset.bound = "1";
    listEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-del]");
      if (!btn) return;
      const next = loadEntries().filter((item) => item.id !== btn.dataset.del);
      saveEntries(next);
      render();
    });
    monthSelect.addEventListener("change", render);
    typeSelect.addEventListener("change", render);
  }

  render();
}

function bootAll() {
  initAddPage();
  initAnalyticsPage();
  initTransactionsPage();
}

bootAll();
window.addEventListener("pageshow", bootAll);
window.addEventListener("storage", (e) => {
  if (e.key === STORAGE_KEY) bootAll(); // cross-tab sync only; same-tab updates re-run on navigation
});