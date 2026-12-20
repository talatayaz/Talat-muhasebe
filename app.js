const STORE_KEY = "cuzdan.v1";
const now = new Date();

const state = {
  transactions: [],
  goals: [],
  incomeCategories: [],
  expenseCategories: [],
  vehicleRecords: [],
  sessions: [],
  budgets: [],
  subscriptions: [],
  portfolioTrades: [],
  marketQuotes: { fx: {}, metals: {}, updatedAt: null, fxDate: null, source: "" },
  taxRate: 25,
  pin: "",
  activeView: "dashboard",
};

const defaultIncomeCategories = ["Uber", "Lyft", "Amazon Flex", "Serbest çalışma", "Diğer gelir"];
const defaultExpenseCategories = ["Yakıt", "Araç bakım", "Sigorta", "Telefon & internet", "Yemek", "Ev & kira", "Vergi", "Diğer gider"];

function toCents(value) {
  return Math.round(Number(value) * 100);
}

function centsToNumber(cents) {
  return cents / 100;
}

function money(cents, compact = false) {
  return new Intl.NumberFormat("tr-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: compact ? 0 : 2,
  }).format(centsToNumber(cents));
}

function isoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocalDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve("");
      return;
    }
    if (file.size > 2_000_000) {
      reject(new Error("Makbuz çok büyük"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function loadState() {
  const saved = localStorage.getItem(STORE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      state.transactions = Array.isArray(parsed.transactions) ? parsed.transactions : [];
      state.goals = Array.isArray(parsed.goals) ? parsed.goals : [];
      state.incomeCategories = Array.isArray(parsed.incomeCategories) ? parsed.incomeCategories : [...defaultIncomeCategories];
      state.expenseCategories = Array.isArray(parsed.expenseCategories) ? parsed.expenseCategories : [...defaultExpenseCategories];
      state.vehicleRecords = Array.isArray(parsed.vehicleRecords) ? parsed.vehicleRecords : [];
      state.sessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
      state.budgets = Array.isArray(parsed.budgets) ? parsed.budgets : [];
      state.subscriptions = Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [];
      state.portfolioTrades = Array.isArray(parsed.portfolioTrades) ? parsed.portfolioTrades : [];
      state.marketQuotes = parsed.marketQuotes && typeof parsed.marketQuotes === "object"
        ? { fx: parsed.marketQuotes.fx || {}, metals: parsed.marketQuotes.metals || {}, updatedAt: parsed.marketQuotes.updatedAt || null, fxDate: parsed.marketQuotes.fxDate || null, source: parsed.marketQuotes.source || "" }
        : { fx: {}, metals: {}, updatedAt: null, fxDate: null, source: "" };
      state.taxRate = Number.isFinite(parsed.taxRate) ? parsed.taxRate : 25;
      state.pin = typeof parsed.pin === "string" ? parsed.pin : "";
      return;
    } catch {
      localStorage.removeItem(STORE_KEY);
    }
  }

  state.goals = [
    { id: uid("goal"), name: "Acil fon", target: toCents(10000), saved: toCents(6500), dueDate: isoDate(new Date(now.getFullYear(), 11, 31)) },
  ];
  state.incomeCategories = [...defaultIncomeCategories];
  state.expenseCategories = [...defaultExpenseCategories];
  saveState();
}

function saveState() {
  localStorage.setItem(STORE_KEY, JSON.stringify({
    transactions: state.transactions,
    goals: state.goals,
    incomeCategories: state.incomeCategories,
    expenseCategories: state.expenseCategories,
    vehicleRecords: state.vehicleRecords,
    sessions: state.sessions,
    budgets: state.budgets,
    subscriptions: state.subscriptions,
    portfolioTrades: state.portfolioTrades,
    marketQuotes: state.marketQuotes,
    taxRate: state.taxRate,
    pin: state.pin,
  }));
}

function totalsForMonth(year = now.getFullYear(), month = now.getMonth()) {
  let income = 0;
  let expense = 0;
  state.transactions.forEach(item => {
    const date = parseLocalDate(item.date);
    if (date.getFullYear() === year && date.getMonth() === month) {
      if (item.type === "income") income += item.amount;
      if (item.type === "expense") expense += item.amount;
    }
  });
  return { income, expense, net: income - expense };
}

function totalsForYear(year = now.getFullYear()) {
  let income = 0;
  let expense = 0;
  state.transactions.forEach(item => {
    const date = parseLocalDate(item.date);
    if (date.getFullYear() === year) {
      if (item.type === "income") income += item.amount;
      if (item.type === "expense") expense += item.amount;
    }
  });
  return { income, expense, net: income - expense };
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatDate(value) {
  return new Intl.DateTimeFormat("tr-CA", { day: "2-digit", month: "short", year: "numeric" }).format(parseLocalDate(value));
}

function categoryIcon(category, type) {
  const iconMap = {
    "Uber": "U",
    "Lyft": "L",
    "Amazon Flex": "A",
    "Serbest çalışma": "S",
    "Diğer gelir": "+",
    "Yakıt": "Y",
    "Araç bakım": "A",
    "Sigorta": "Ş",
    "Telefon & internet": "İ",
    "Yemek": "Y",
    "Ev & kira": "E",
    "Vergi": "V",
    "Diğer gider": "•",
  };
  return iconMap[category] || (type === "income" ? "+" : "•");
}

function renderDashboard() {
  const month = totalsForMonth();
  const year = totalsForYear();
  const totalSaved = state.goals.reduce((sum, goal) => sum + goal.saved, 0);
  const monthlyAverage = year.income ? Math.round(year.income / (now.getMonth() + 1)) : 0;

  document.getElementById("appContent").innerHTML = `
    <section class="summary-grid">
      <article class="summary-card featured">
        <div class="summary-label"><span>Bu ayın net geliri</span><span class="summary-icon">N</span></div>
        <div class="summary-value">${money(month.net)}</div>
        <div class="summary-note">Gelir - gider</div>
      </article>
      <article class="summary-card">
        <div class="summary-label"><span>Gelir</span><span class="summary-icon income">↑</span></div>
        <div class="summary-value">${money(month.income)}</div>
        <div class="summary-note positive">${money(monthlyAverage)} aylık ortalama</div>
      </article>
      <article class="summary-card">
        <div class="summary-label"><span>Gider</span><span class="summary-icon expense">↓</span></div>
        <div class="summary-value">${money(month.expense)}</div>
        <div class="summary-note">${month.income ? Math.round((month.expense / month.income) * 100) : 0}% gelire oranı</div>
      </article>
      <article class="summary-card">
        <div class="summary-label"><span>Toplam birikim</span><span class="summary-icon savings">◎</span></div>
        <div class="summary-value">${money(totalSaved)}</div>
        <div class="summary-note">${state.goals.length} aktif hedef</div>
      </article>
    </section>

    <section class="dashboard-grid">
      <article class="panel">
        <div class="panel-header">
          <h2>Gelir akışı</h2>
          <select class="period-select" id="chartPeriod" aria-label="Grafik dönemi">
            <option value="6">Son 6 ay</option>
            <option value="12">Son 12 ay</option>
          </select>
        </div>
        ${renderChart(6)}
      </article>

      <article class="panel">
        <div class="panel-header"><h2>Birikim hedefleri</h2><button class="text-button" id="newGoalButton">+ Yeni hedef</button></div>
        ${renderGoals(false)}
      </article>
    </section>

    <section class="panel table-panel">
      <div class="panel-header"><h2>Son işlemler</h2><button class="text-button" id="viewAllButton">Tümünü gör</button></div>
      ${renderTransactionTable(state.transactions.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6), false)}
    </section>
  `;

  document.getElementById("chartPeriod").addEventListener("change", event => {
    document.querySelector(".chart").outerHTML = renderChart(Number(event.target.value));
  });
  document.getElementById("newGoalButton").addEventListener("click", openGoalDialog);
  document.getElementById("viewAllButton").addEventListener("click", () => navigate("transactions"));
  bindGoalActions();
  bindReceiptActions();
}

function renderChart(monthCount) {
  const values = [];
  for (let i = monthCount - 1; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const result = totalsForMonth(date.getFullYear(), date.getMonth());
    values.push({ date, income: result.income, expense: result.expense });
  }
  const max = Math.max(...values.flatMap(item => [item.income, item.expense]), 1);
  return `
    <div class="chart" aria-label="Aylık gelir ve gider grafiği">
      ${values.map((item, index) => {
        const incomeHeight = item.income ? Math.max(8, (item.income / max) * 88) : 3;
        const expenseHeight = item.expense ? Math.max(8, (item.expense / max) * 88) : 3;
        const label = new Intl.DateTimeFormat("tr-CA", { month: "short" }).format(item.date);
        return `<div class="chart-column ${index === values.length - 1 ? "current" : ""}">
          <div class="chart-bars">
            <div class="chart-bar income" style="height:${incomeHeight}%"><span class="chart-value">${money(item.income, true)}</span></div>
            <div class="chart-bar expense" style="height:${expenseHeight}%"><span class="chart-value">${money(item.expense, true)}</span></div>
          </div>
          <span class="chart-label">${escapeHtml(label)}</span>
        </div>`;
      }).join("")}
    </div>
  `;
}

function renderGoals(showActions) {
  if (!state.goals.length) return `<div class="empty">Henüz bir birikim hedefiniz yok.</div>`;
  return state.goals.map(goal => {
    const percent = goal.target ? Math.min(100, Math.round((goal.saved / goal.target) * 100)) : 0;
    const due = goal.dueDate ? `Hedef: ${formatDate(goal.dueDate)}` : "Tarih yok";
    return `<article class="goal-card">
      <div class="goal-title"><strong>${escapeHtml(goal.name)}</strong><span>${percent}%</span></div>
      <div class="progress-track"><div class="progress-fill" style="width:${percent}%"></div></div>
      <div class="goal-meta"><span>${money(goal.saved)} / ${money(goal.target)}</span><span>${due}</span></div>
      ${showActions ? `<div class="row-actions" style="margin-top:8px"><button class="icon-action" data-add-goal="${goal.id}" title="Birikim ekle">＋</button><button class="icon-action" data-delete-goal="${goal.id}" title="Hedefi sil">⌫</button></div>` : ""}
    </article>`;
  }).join("");
}

function renderTransactionTable(items, showActions = true) {
  if (!items.length) return `<div class="empty-state"><div class="empty-illustration"><span>⇄</span></div><strong>Henüz işlem yok</strong><p>İlk gelir veya gider kaydınızı ekleyin.</p></div>`;
  return `<div class="table-wrap"><table>
    <thead><tr><th>Tarih</th><th>Açıklama</th><th>Kategori</th><th>Ödeme</th><th style="text-align:right">Tutar</th>${showActions ? "<th></th>" : ""}</tr></thead>
    <tbody>${items.map(item => `<tr>
      <td>${formatDate(item.date)}</td>
      <td>${escapeHtml(item.description || "—")}${item.receipt ? ` <button class="receipt-button" data-receipt="${escapeHtml(item.id)}" title="${escapeHtml(item.receiptName || "Makbuz")}">▧</button>` : ""}</td>
      <td><span class="category"><span class="category-icon ${item.type === "income" ? "income" : "expense"}">${escapeHtml(categoryIcon(item.category, item.type))}</span>${escapeHtml(item.category)}</span></td>
      <td>${escapeHtml(item.payment)}</td>
      <td class="${item.type === "income" ? "amount-income" : "amount-expense"}" style="text-align:right">${item.type === "income" ? "+" : "−"}${money(item.amount)}</td>
      ${showActions ? `<td><div class="row-actions"><button class="icon-action" data-delete="${item.id}" title="Sil" aria-label="İşlemi sil">⌫</button></div></td>` : ""}
    </tr>`).join("")}</tbody>
  </table></div>`;
}

function renderTransactions() {
  document.getElementById("appContent").innerHTML = `
    <div class="toolbar">
      <input class="search-field" id="transactionSearch" type="search" placeholder="İşlem, kategori veya açıklama ara..." />
      <select class="filter-select" id="typeFilter"><option value="all">Tüm işlemler</option><option value="income">Gelirler</option><option value="expense">Giderler</option></select>
      <select class="filter-select" id="categoryFilter"><option value="all">Tüm kategoriler</option></select>
      <button class="secondary-button" id="exportCsv">CSV indir</button>
    </div>
    <section class="panel table-panel" style="margin-top:0">
      <div class="panel-header"><h2>Tüm işlemler</h2><span class="summary-note" id="transactionCount"></span></div>
      <div id="transactionResults"></div>
    </section>
  `;
  const search = document.getElementById("transactionSearch");
  const typeFilter = document.getElementById("typeFilter");
  const categoryFilter = document.getElementById("categoryFilter");
  const categoryNames = [...new Set(state.transactions.map(item => item.category))].sort((a, b) => a.localeCompare(b, "tr"));
  categoryFilter.insertAdjacentHTML("beforeend", categoryNames.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join(""));
  const update = () => {
    const term = search.value.trim().toLocaleLowerCase("tr");
    const type = typeFilter.value;
    const category = categoryFilter.value;
    const items = state.transactions.slice().sort((a, b) => b.date.localeCompare(a.date)).filter(item => {
      const matchesType = type === "all" || item.type === type;
      const matchesCategory = category === "all" || item.category === category;
      const haystack = `${item.description} ${item.category} ${item.payment}`.toLocaleLowerCase("tr");
      return matchesType && matchesCategory && (!term || haystack.includes(term));
    });
    document.getElementById("transactionCount").textContent = `${items.length} işlem`;
    document.getElementById("transactionResults").innerHTML = renderTransactionTable(items);
  };
  search.addEventListener("input", update);
  typeFilter.addEventListener("change", update);
  categoryFilter.addEventListener("change", update);
  document.getElementById("exportCsv").addEventListener("click", exportCsv);
  update();
  bindDeleteActions();
  bindReceiptActions();
}

function renderReports(selectedYear = now.getFullYear()) {
  const year = Number(selectedYear);
  const yearTotals = totalsForYear(year);
  const expenseCategories = {};
  const incomeCategories = {};
  state.transactions.forEach(item => {
    const date = parseLocalDate(item.date);
    if (date.getFullYear() !== year) return;
    if (item.type === "expense") expenseCategories[item.category] = (expenseCategories[item.category] || 0) + item.amount;
    if (item.type === "income") incomeCategories[item.category] = (incomeCategories[item.category] || 0) + item.amount;
  });
  const expenseEntries = Object.entries(expenseCategories).sort((a, b) => b[1] - a[1]);
  const incomeEntries = Object.entries(incomeCategories).sort((a, b) => b[1] - a[1]);
  const maxExpense = Math.max(...expenseEntries.map(([, amount]) => amount), 1);
  const maxIncome = Math.max(...incomeEntries.map(([, amount]) => amount), 1);
  const monthRows = [];
  for (let month = 0; month < 12; month++) {
    const totals = totalsForMonth(year, month);
    monthRows.push({ month, ...totals });
  }
  const previousYear = totalsForYear(year - 1);
  const incomeChange = previousYear.income ? ((yearTotals.income - previousYear.income) / previousYear.income) * 100 : null;
  const expenseChange = previousYear.expense ? ((yearTotals.expense - previousYear.expense) / previousYear.expense) * 100 : null;
  const savingsRate = yearTotals.income ? (yearTotals.net / yearTotals.income) * 100 : 0;
  const topExpense = expenseEntries[0];
  const topIncome = incomeEntries[0];

  document.getElementById("appContent").innerHTML = `
    <div class="toolbar">
      <select class="filter-select" id="reportYear">${Array.from({ length: 6 }, (_, i) => now.getFullYear() - i).map(y => `<option ${y === year ? "selected" : ""}>${y}</option>`).join("")}</select>
      <button class="secondary-button" id="reportCsv">Yıllık CSV indir</button>
      <button class="secondary-button" id="categoryCsv">Kategori CSV indir</button>
    </div>
    <section class="summary-grid compact-summary report-summary">
      <article class="summary-card"><div class="summary-label"><span>Gelir değişimi</span><span class="summary-icon income">${incomeChange === null ? "—" : (incomeChange >= 0 ? "↑" : "↓")}</span></div><div class="summary-value">${incomeChange === null ? "Yok" : `${incomeChange >= 0 ? "+" : ""}${incomeChange.toFixed(1)}%`}</div><div class="summary-note">Önceki yıla göre</div></article>
      <article class="summary-card"><div class="summary-label"><span>Gider değişimi</span><span class="summary-icon expense">${expenseChange === null ? "—" : (expenseChange >= 0 ? "↑" : "↓")}</span></div><div class="summary-value">${expenseChange === null ? "Yok" : `${expenseChange >= 0 ? "+" : ""}${expenseChange.toFixed(1)}%`}</div><div class="summary-note">Önceki yıla göre</div></article>
      <article class="summary-card"><div class="summary-label"><span>Tasarruf oranı</span><span class="summary-icon savings">%</span></div><div class="summary-value">${savingsRate.toFixed(1)}%</div><div class="summary-note">${money(yearTotals.net)} net</div></article>
    </section>
    <section class="report-grid">
      <article class="panel">
        <div class="panel-header"><h2>Aylık özet — ${year}</h2></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Ay</th><th style="text-align:right">Gelir</th><th style="text-align:right">Gider</th><th style="text-align:right">Net</th></tr></thead>
          <tbody>${monthRows.map(row => `<tr><td>${new Intl.DateTimeFormat("tr-CA", { month: "long" }).format(new Date(year, row.month, 1))}</td><td style="text-align:right">${money(row.income)}</td><td style="text-align:right">${money(row.expense)}</td><td style="text-align:right" class="${row.net >= 0 ? "amount-income" : "amount-expense"}">${money(row.net)}</td></tr>`).join("")}</tbody>
        </table></div>
      </article>
      <article class="panel">
        <div class="panel-header"><h2>Yıllık durum</h2></div>
        <div class="report-metrics">
          <div class="report-metric"><span>Toplam gelir</span><strong>${money(yearTotals.income)}</strong></div>
          <div class="report-metric"><span>Toplam gider</span><strong>${money(yearTotals.expense)}</strong></div>
          <div class="report-metric"><span>Net kazanç</span><strong>${money(yearTotals.net)}</strong></div>
          <div class="report-metric"><span>Aylık ortalama</span><strong>${money(yearTotals.income ? Math.round(yearTotals.income / 12) : 0)}</strong></div>
        </div>
        <h3 class="distribution-title">Gelir dağılımı</h3>
        ${incomeEntries.length ? incomeEntries.map(([name, amount]) => `<div class="category-row"><span>${escapeHtml(name)}</span><div class="category-bar income-bar"><div style="width:${(amount / maxIncome) * 100}%"></div></div><strong>${money(amount, true)}</strong></div>`).join("") : `<div class="empty">Gelir kaydı yok.</div>`}
      </article>
    </section>
    <section class="report-grid category-reports">
      <article class="panel">
        <div class="panel-header"><h2>Gelir kategorileri</h2><span class="summary-note">${incomeEntries.length} kategori</span></div>
        ${renderCategoryBreakdown(incomeEntries, yearTotals.income, "income")}
      </article>
      <article class="panel">
        <div class="panel-header"><h2>Gider kategorileri</h2><span class="summary-note">${expenseEntries.length} kategori</span></div>
        ${renderCategoryBreakdown(expenseEntries, yearTotals.expense, "expense")}
      </article>
    </section>
    ${topIncome || topExpense ? `<section class="panel insight-panel"><div class="insight-icon">◎</div><div><strong>Yıllık özet</strong><p>${topIncome ? `En büyük gelir kalemi <b>${escapeHtml(topIncome[0])}</b> (${money(topIncome[1], true)}).` : ""} ${topExpense ? `En büyük gider kalemi <b>${escapeHtml(topExpense[0])}</b> (${money(topExpense[1], true)}).` : ""}</p></div></section>` : ""}
  `;
  document.getElementById("reportCsv").addEventListener("click", exportCsv);
  document.getElementById("categoryCsv").addEventListener("click", () => exportCategoryCsv(year));
  document.getElementById("reportYear").addEventListener("change", event => {
    renderReports(Number(event.target.value));
  });
}

function renderCategoryBreakdown(entries, total, type) {
  if (!entries.length) return `<div class="empty">Bu yıl kayıt bulunamadı.</div>`;
  return `<div class="category-breakdown">${entries.map(([name, amount]) => {
    const share = total ? (amount / total) * 100 : 0;
    return `<div class="category-breakdown-row">
      <span class="category-name"><span class="category-icon ${type}">${escapeHtml(categoryIcon(name, type))}</span><span><strong>${escapeHtml(name)}</strong><small>${share.toFixed(1)}% pay</small></span></span>
      <strong>${money(amount)}</strong>
      <div class="mini-progress"><div class="${type}" style="width:${share}%"></div></div>
    </div>`;
  }).join("")}</div>`;
}

function exportCategoryCsv(year = now.getFullYear()) {
  const rows = [["Yıl", "Tür", "Kategori", "Tutar CAD", "Oran %"]];
  const totals = { income: 0, expense: 0 };
  const categories = { income: {}, expense: {} };
  state.transactions.forEach(item => {
    if (parseLocalDate(item.date).getFullYear() !== year) return;
    totals[item.type] += item.amount;
    categories[item.type][item.category] = (categories[item.type][item.category] || 0) + item.amount;
  });
  ["income", "expense"].forEach(type => {
    Object.entries(categories[type]).sort((a, b) => b[1] - a[1]).forEach(([name, amount]) => {
      rows.push([year, type === "income" ? "Gelir" : "Gider", name, centsToNumber(amount).toFixed(2), totals[type] ? ((amount / totals[type]) * 100).toFixed(1) : "0"]);
    });
  });
  downloadCsv(rows, `kategori-raporu-${year}.csv`);
}

function downloadCsv(rows, filename) {
  const csv = rows.map(row => row.map(value => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  showToast("CSV dosyası indirildi");
}

function renderGoalsView() {
  document.getElementById("appContent").innerHTML = `
    <div class="toolbar"><span class="summary-note">${state.goals.length} hedef</span><button class="primary-button" id="goalPageAdd">＋ Yeni hedef</button></div>
    <section class="dashboard-grid">
      ${state.goals.length ? state.goals.map(goal => {
        const percent = goal.target ? Math.min(100, Math.round((goal.saved / goal.target) * 100)) : 0;
        const due = goal.dueDate ? `Hedef tarih: ${formatDate(goal.dueDate)}` : "Hedef tarihi yok";
        return `<article class="panel"><div class="panel-header"><h2>${escapeHtml(goal.name)}</h2><span class="summary-note">${percent}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${percent}%"></div></div><p style="margin:12px 0">${money(goal.saved)} / ${money(goal.target)}</p><p class="summary-note">${due}</p><div class="row-actions" style="margin-top:16px"><button class="secondary-button" data-add-goal="${goal.id}">Birikim ekle</button><button class="icon-action" data-delete-goal="${goal.id}" title="Hedefi sil">⌫</button></div></article>`;
      }).join("") : `<article class="panel"><div class="empty">Henüz bir birikim hedefiniz yok.</div></article>`}
    </section>
  `;
  document.getElementById("goalPageAdd").addEventListener("click", openGoalDialog);
  bindGoalActions();
}

function renderVehicle() {
  const year = now.getFullYear();
  const records = state.vehicleRecords.filter(item => parseLocalDate(item.date).getFullYear() === year);
  const kilometers = records.reduce((sum, item) => sum + item.kilometers, 0);
  const workKm = records.filter(item => item.purpose === "İş").reduce((sum, item) => sum + item.kilometers, 0);

  document.getElementById("appContent").innerHTML = `
    <div class="toolbar"><span class="summary-note">${records.length} araç kaydı</span><button class="primary-button" id="vehicleAdd">＋ Kilometre ekle</button></div>
    <section class="summary-grid compact-summary">
      <article class="summary-card"><div class="summary-label"><span>Yıllık kilometre</span><span class="summary-icon">km</span></div><div class="summary-value">${kilometers.toLocaleString("tr-CA")} km</div></article>
      <article class="summary-card"><div class="summary-label"><span>İş kilometresi</span><span class="summary-icon income">İ</span></div><div class="summary-value">${workKm.toLocaleString("tr-CA")} km</div></article>
      <article class="summary-card"><div class="summary-label"><span>İş oranı</span><span class="summary-icon savings">%</span></div><div class="summary-value">${kilometers ? Math.round((workKm / kilometers) * 100) : 0}%</div></article>
    </section>
    <section class="panel table-panel">
      <div class="panel-header"><h2>${year} kilometre kayıtları</h2></div>
      ${records.length ? `<div class="table-wrap"><table><thead><tr><th>Tarih</th><th>Mesafe</th><th>Tür</th><th>Kullanım</th><th>Açıklama</th></tr></thead><tbody>${records.slice().sort((a,b) => b.date.localeCompare(a.date)).map(item => `<tr><td>${formatDate(item.date)}</td><td>${item.kilometers.toLocaleString("tr-CA")} km</td><td>${escapeHtml(item.vehicle)}</td><td>${escapeHtml(item.purpose)}</td><td>${escapeHtml(item.description || "—")}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-state"><div class="empty-illustration">km</div><strong>Kilometre kaydı yok</strong><p>İlk araç kaydınızı ekleyin.</p></div>`}
    </section>`;
  document.getElementById("vehicleAdd").addEventListener("click", openVehicleDialog);
}

function renderSessions() {
  const thisYear = state.sessions.filter(item => parseLocalDate(item.date).getFullYear() === now.getFullYear());
  const earnings = thisYear.reduce((sum, item) => sum + item.earnings, 0);
  const minutes = thisYear.reduce((sum, item) => sum + item.minutes, 0);
  const kilometers = thisYear.reduce((sum, item) => sum + item.kilometers, 0);
  const platformTotals = {};
  thisYear.forEach(item => platformTotals[item.platform] = (platformTotals[item.platform] || 0) + item.earnings);

  document.getElementById("appContent").innerHTML = `
    <div class="toolbar"><span class="summary-note">${thisYear.length} oturum</span><button class="primary-button" id="sessionAdd">＋ Oturum ekle</button></div>
    <section class="summary-grid compact-summary">
      <article class="summary-card"><div class="summary-label"><span>Yıllık kazanç</span><span class="summary-icon income">↑</span></div><div class="summary-value">${money(earnings)}</div></article>
      <article class="summary-card"><div class="summary-label"><span>Çalışma süresi</span><span class="summary-icon">s</span></div><div class="summary-value">${(minutes / 60).toFixed(1)} sa</div></article>
      <article class="summary-card"><div class="summary-label"><span>Saatlik ortalama</span><span class="summary-icon savings">/</span></div><div class="summary-value">${money(minutes ? Math.round(earnings / (minutes / 60)) : 0)}</div></article>
    </section>
    <section class="report-grid">
      <article class="panel"><div class="panel-header"><h2>Platform kazançları</h2></div>${Object.entries(platformTotals).length ? Object.entries(platformTotals).sort((a,b) => b[1]-a[1]).map(([platform, amount]) => `<div class="category-row platform-row"><span>${escapeHtml(platform)}</span><div class="category-bar"><div style="width:${earnings ? (amount / earnings) * 100 : 0}%"></div></div><strong>${money(amount, true)}</strong></div>`).join("") : `<div class="empty">Oturum kaydı yok.</div>`}</article>
      <article class="panel"><div class="panel-header"><h2>Verimlilik</h2></div><div class="report-metrics"><div class="report-metric"><span>Toplam km</span><strong>${kilometers.toLocaleString("tr-CA")} km</strong></div><div class="report-metric"><span>Oturum başına kazanç</span><strong>${money(thisYear.length ? Math.round(earnings / thisYear.length) : 0)}</strong></div></div></article>
    </section>
    <section class="panel table-panel"><div class="panel-header"><h2>Son oturumlar</h2></div>${thisYear.length ? `<div class="table-wrap"><table><thead><tr><th>Tarih</th><th>Platform</th><th>Süre</th><th>Km</th><th style="text-align:right">Kazanç</th></tr></thead><tbody>${thisYear.slice().sort((a,b) => b.date.localeCompare(a.date)).slice(0,12).map(item => `<tr><td>${formatDate(item.date)}</td><td>${escapeHtml(item.platform)}</td><td>${(item.minutes/60).toFixed(1)} sa</td><td>${item.kilometers} km</td><td class="amount-income" style="text-align:right">${money(item.earnings)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-state"><div class="empty-illustration">◷</div><strong>Çalışma oturumu yok</strong></div>`}</section>`;
  document.getElementById("sessionAdd").addEventListener("click", openSessionDialog);
}

function renderBudgets() {
  const monthRows = totalsForMonth();
  const taxReserve = Math.round(monthRows.income * (state.taxRate / 100));
  document.getElementById("appContent").innerHTML = `
    <div class="toolbar"><button class="primary-button" id="budgetAdd">＋ Bütçe ekle</button><button class="secondary-button" id="subscriptionAdd">＋ Abonelik ekle</button></div>
    <section class="summary-grid compact-summary">
      <article class="summary-card featured"><div class="summary-label"><span>Vergi rezervi</span><span class="summary-icon">%${state.taxRate}</span></div><div class="summary-value">${money(taxReserve)}</div><div class="summary-note">Bu ayın gelir tahmini</div></article>
      <article class="summary-card"><div class="summary-label"><span>Aylık abonelik</span><span class="summary-icon">↻</span></div><div class="summary-value">${money(state.subscriptions.reduce((sum,item) => sum + item.amount,0))}</div></article>
      <article class="summary-card"><div class="summary-label"><span>Sonraki ay tahmini</span><span class="summary-icon savings">~</span></div><div class="summary-value">${money(forecastNextMonth())}</div></article>
    </section>
    <section class="dashboard-grid">
      <article class="panel"><div class="panel-header"><h2>Aylık bütçe limitleri</h2></div>${state.budgets.length ? state.budgets.map(budget => {
        const spent = state.transactions.filter(item => item.type === "expense" && item.category === budget.category && parseLocalDate(item.date).getMonth() === now.getMonth() && parseLocalDate(item.date).getFullYear() === now.getFullYear()).reduce((sum,item) => sum + item.amount,0);
        const percent = Math.min(100, budget.limit ? Math.round((spent / budget.limit) * 100) : 0);
        return `<div class="goal-card"><div class="goal-title"><strong>${escapeHtml(budget.category)}</strong><span>${percent}%</span></div><div class="progress-track ${percent >= 100 ? "danger" : ""}"><div class="progress-fill" style="width:${percent}%"></div></div><div class="goal-meta"><span>${money(spent)} / ${money(budget.limit)}</span><span>${spent > budget.limit ? "Limit aşıldı" : "Kontrol altında"}</span></div></div>`;
      }).join("") : `<div class="empty">Henüz bütçe tanımlanmamış.</div>`}</article>
      <article class="panel"><div class="panel-header"><h2>Sabit giderler</h2></div>${state.subscriptions.length ? state.subscriptions.map(item => `<div class="subscription-row"><div><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.category)} · ${formatDate(item.date)}</small></div><strong>${money(item.amount)}</strong></div>`).join("") : `<div class="empty">Abonelik veya sabit gider yok.</div>`}</article>
    </section>`;
  document.getElementById("budgetAdd").addEventListener("click", openBudgetDialog);
  document.getElementById("subscriptionAdd").addEventListener("click", openSubscriptionDialog);
}

const investmentNames = {
  XAU: "Altın",
  XAG: "Gümüş",
  USD: "ABD Doları",
  EUR: "Euro",
  GBP: "İngiliz Sterlini",
  TRY: "Türk Lirası",
};

function currentPriceTry(symbol) {
  if (symbol === "TRY") return 1;
  if (symbol === "XAU") return Number(state.marketQuotes.metals.XAUtry) || 0;
  if (symbol === "XAG") return Number(state.marketQuotes.metals.XAGtry) || 0;
  return Number(state.marketQuotes.fx[`${symbol}TRY`]) || 0;
}

function portfolioSummary() {
  const grouped = {};
  let realizedProfitCad = 0;
  state.portfolioTrades.forEach(trade => {
    const item = grouped[trade.symbol] ||= {
      symbol: trade.symbol, buyQuantity: 0, sellQuantity: 0,
      buyTryTotal: 0, sellTryTotal: 0, buyCadTotal: 0, sellCadTotal: 0,
    };
    if (trade.side === "buy") {
      item.buyQuantity += trade.quantity;
      item.buyTryTotal += trade.quantity * trade.unitPriceTry;
      item.buyCadTotal += trade.totalCad;
    } else {
      item.sellQuantity += trade.quantity;
      item.sellTryTotal += trade.quantity * trade.unitPriceTry;
      item.sellCadTotal += trade.totalCad;
    }
  });

  const holdings = Object.values(grouped).map(item => {
    const quantity = Math.max(0, item.buyQuantity - item.sellQuantity);
    const averageBuyTry = item.buyQuantity ? item.buyTryTotal / item.buyQuantity : 0;
    const averageSellTry = item.sellQuantity ? item.sellTryTotal / item.sellQuantity : 0;
    const remainingCostCad = item.buyQuantity ? (item.buyCadTotal / item.buyQuantity) * quantity : 0;
    const priceTry = currentPriceTry(item.symbol);
    const valueTry = quantity * priceTry;
    const cadTry = Number(state.marketQuotes.fx.CADTRY) || 0;
    const valueCad = cadTry ? (valueTry / cadTry) * 100 : null;
    const soldBasisCad = item.buyQuantity ? (item.buyCadTotal / item.buyQuantity) * item.sellQuantity : 0;
    realizedProfitCad += item.sellCadTotal - soldBasisCad;
    return {
      ...item, quantity, averageBuyTry, averageSellTry, remainingCostCad,
      priceTry, valueTry, valueCad,
      unrealizedCad: valueCad === null ? null : valueCad - remainingCostCad,
    };
  });
  const totalValueTry = holdings.reduce((sum, item) => sum + item.valueTry, 0);
  const totalValueCad = holdings.every(item => item.valueCad !== null)
    ? holdings.reduce((sum, item) => sum + item.valueCad, 0)
    : null;
  const totalCostCad = holdings.reduce((sum, item) => sum + item.remainingCostCad, 0);
  return { holdings, totalValueTry, totalValueCad, totalCostCad, realizedProfitCad };
}

function quoteStatusText() {
  if (!state.marketQuotes.updatedAt) return "Canlı fiyat henüz alınmadı; manuel fiyat girebilirsiniz.";
  const date = new Date(state.marketQuotes.updatedAt);
  const fxDate = state.marketQuotes.fxDate ? ` · Döviz verisi: ${state.marketQuotes.fxDate}` : "";
  return `${state.marketQuotes.source || "Kaydedilmiş fiyat"} · Alınma ${new Intl.DateTimeFormat("tr-CA", { dateStyle: "medium", timeStyle: "short" }).format(date)}${fxDate}`;
}

async function updateMarketQuotes(showMessage = false) {
  const fxTask = fetch("https://api.frankfurter.app/latest?from=CAD&to=TRY,USD,EUR,GBP", { cache: "no-store" })
    .then(response => {
      if (!response.ok) throw new Error("Döviz servisi yanıt vermedi");
      return response.json();
    })
    .then(data => {
      const rates = data.rates || {};
      if (!Number.isFinite(rates.TRY) || !Number.isFinite(rates.USD)) throw new Error("Döviz servisi verisi geçersiz");
      state.marketQuotes.fx.CADTRY = rates.TRY;
      state.marketQuotes.fx.USDTRY = rates.TRY / rates.USD;
      state.marketQuotes.fxDate = data.date || null;
      if (Number.isFinite(rates.EUR)) state.marketQuotes.fx.EURTRY = rates.TRY / rates.EUR;
      if (Number.isFinite(rates.GBP)) state.marketQuotes.fx.GBPTRY = rates.TRY / rates.GBP;
      return true;
    });
  const metalTask = fxTask.catch(() => null).then(() => Promise.all(["XAU", "XAG"].map(symbol =>
    fetch(`https://api.gold-api.com/price/${symbol}`, { cache: "no-store" })
      .then(response => {
        if (!response.ok) throw new Error(`${symbol} fiyatı alınamadı`);
        return response.json();
      })
      .then(data => {
        const priceUsdPerOunce = Number(data.price ?? data.value);
        const usdTry = Number(state.marketQuotes.fx.USDTRY);
        if (!Number.isFinite(priceUsdPerOunce) || priceUsdPerOunce <= 0 || !Number.isFinite(usdTry) || usdTry <= 0) {
          throw new Error(`${symbol} fiyat verisi geçersiz`);
        }
        state.marketQuotes.metals[`${symbol}try`] = (priceUsdPerOunce * usdTry) / 31.1034768;
      })
  )));
  const results = await Promise.allSettled([fxTask, metalTask]);
  const success = results.some(result => result.status === "fulfilled");
  if (success) {
    state.marketQuotes.updatedAt = new Date().toISOString();
    state.marketQuotes.source = results.every(result => result.status === "fulfilled")
      ? "Günlük döviz + spot metal verisi"
      : "Kısmi canlı fiyat verisi";
    saveState();
    if (state.activeView === "portfolio") renderPortfolio();
    if (showMessage) showToast("Piyasa fiyatları güncellendi");
    return true;
  }
  if (showMessage) showToast("Fiyat servisine ulaşılamadı; son fiyatlar korunuyor");
  if (state.activeView === "portfolio") renderPortfolio();
  return false;
}

function renderPortfolio() {
  const summary = portfolioSummary();
  const valuationAvailable = summary.totalValueCad !== null;
  const holdings = summary.holdings.filter(item => item.quantity > 0);
  const cadTry = Number(state.marketQuotes.fx.CADTRY) || 0;
  const cards = [
    ["Portföy değeri", valuationAvailable ? money(summary.totalValueCad) : "Kur bekleniyor", "TRY karşılığı", "◈"],
    ["Kalan maliyet", money(summary.totalCostCad), "Açık pozisyonların CAD maliyeti", "∑"],
    ["Gerçekleşen kazanç", money(summary.realizedProfitCad), "Satışlardan tahmini net sonuç", "↗"],
  ];

  document.getElementById("appContent").innerHTML = `
    <div class="portfolio-hero">
      <div class="portfolio-heading"><div><p class="eyebrow">CAD → TRY yatırımlar</p><h2>Varlıklarınız tek yerde</h2><p class="summary-note">Altın, gümüş ve döviz işlemlerini kaydedin; ortalama maliyet ve portföy dağılımını izleyin.</p></div>
        <div class="portfolio-actions"><button class="secondary-button" id="manualQuotesButton">Fiyatları düzenle</button><button class="secondary-button" id="refreshQuotesButton">↻ Fiyatları yenile</button><button class="primary-button" id="newInvestmentButton">＋ Alış / satış</button></div>
      </div>
      <div class="quote-status"><span class="${cadTry ? "status-dot live" : "status-dot"}"></span><span>${escapeHtml(quoteStatusText())}</span><span class="quote-rate">${cadTry ? `1 CAD = ${cadTry.toLocaleString("tr-CA", { maximumFractionDigits: 4 })} TRY` : "CAD/TRY fiyatı gerekli"}</span></div>
    </div>
    <section class="summary-grid compact-summary portfolio-summary">${cards.map(([label, value, note, icon]) => `<article class="summary-card"><div class="summary-label"><span>${label}</span><span class="summary-icon savings">${icon}</span></div><div class="summary-value">${value}</div><div class="summary-note">${note}</div></article>`).join("")}</section>
    <section class="report-grid portfolio-grid">
      <article class="panel"><div class="panel-header"><h2>Portföy dağılımı</h2><span class="summary-note">${holdings.length} varlık</span></div>
        ${holdings.length ? `<div class="portfolio-assets">${holdings.slice().sort((a,b) => b.valueTry-a.valueTry).map(item => {
          const share = summary.totalValueTry ? (item.valueTry / summary.totalValueTry) * 100 : 0;
          const label = `${investmentNames[item.symbol]} · ${item.symbol === "XAU" || item.symbol === "XAG" ? "gram" : item.symbol}`;
          return `<div class="asset-row"><div class="asset-heading"><span class="asset-badge ${item.symbol === "XAU" ? "gold" : item.symbol === "XAG" ? "silver" : "currency"}">${item.symbol === "XAU" ? "Au" : item.symbol === "XAG" ? "Ag" : item.symbol.slice(0,2)}</span><div class="asset-name"><strong>${label}</strong><small>${item.quantity.toLocaleString("tr-CA", { maximumFractionDigits: 4 })} · Ortalama alış ${item.averageBuyTry.toLocaleString("tr-CA", { maximumFractionDigits: 2 })} TRY</small></div><div class="asset-values"><strong>${item.valueCad === null ? "— CAD" : money(item.valueCad)}</strong><small>${item.valueTry.toLocaleString("tr-CA", { maximumFractionDigits: 2 })} TRY</small></div></div><div class="asset-progress"><div style="width:${share}%"></div></div><div class="asset-foot"><span>${share.toFixed(1)}% portföy</span><span>${item.unrealizedCad === null ? "Getiri için kur gerekli" : `Açık getiri ${money(item.unrealizedCad)}`}</span><span>Ort. satış ${item.averageSellTry ? `${item.averageSellTry.toLocaleString("tr-CA", { maximumFractionDigits: 2 })} TRY` : "—"}</span></div></div>`;
        }).join("")}</div>` : `<div class="empty-state"><div class="empty-illustration">◈</div><strong>Portföyünüz henüz boş</strong><p>İlk altın, gümüş veya döviz alışınızı kaydedin.</p></div>`}
      </article>
      <article class="panel"><div class="panel-header"><h2>Güncel referans fiyatlar</h2></div>
        ${[
          ["CAD / TRY", state.marketQuotes.fx.CADTRY, "TRY"],
          ["USD / TRY", state.marketQuotes.fx.USDTRY, "TRY"],
          ["EUR / TRY", state.marketQuotes.fx.EURTRY, "TRY"],
          ["Altın / gram", state.marketQuotes.metals.XAUtry, "TRY"],
          ["Gümüş / gram", state.marketQuotes.metals.XAGtry, "TRY"],
        ].map(([label, value, unit]) => `<div class="quote-row"><span>${label}</span><strong>${Number(value) ? `${Number(value).toLocaleString("tr-CA", { maximumFractionDigits: 3 })} ${unit}` : "—"}</strong></div>`).join("")}
        <p class="quote-disclaimer">Referans fiyatlardır; banka/kuyumcu alış-satış makası ve komisyonlar farklı olabilir. Yatırım tavsiyesi değildir.</p>
      </article>
    </section>
    <section class="panel table-panel"><div class="panel-header"><h2>Son portföy işlemleri</h2><button class="text-button" id="portfolioCsv">CSV indir</button></div>
      ${state.portfolioTrades.length ? `<div class="table-wrap"><table><thead><tr><th>Tarih</th><th>İşlem</th><th>Varlık</th><th>Miktar</th><th>Birim fiyatı</th><th style="text-align:right">CAD karşılığı</th></tr></thead><tbody>${state.portfolioTrades.slice().sort((a,b) => b.date.localeCompare(a.date)).slice(0,12).map(item => `<tr><td>${formatDate(item.date)}</td><td class="${item.side === "buy" ? "amount-income" : "amount-expense"}">${item.side === "buy" ? "Alış" : "Satış"}</td><td>${investmentNames[item.symbol]} · ${item.symbol}</td><td>${item.quantity.toLocaleString("tr-CA", { maximumFractionDigits: 4 })}</td><td>${item.unitPriceTry.toLocaleString("tr-CA", { maximumFractionDigits: 4 })} TRY</td><td style="text-align:right">${money(item.totalCad)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">Henüz portföy işlemi yok.</div>`}
    </section>`;

  document.getElementById("newInvestmentButton").addEventListener("click", openInvestmentDialog);
  document.getElementById("refreshQuotesButton").addEventListener("click", () => updateMarketQuotes(true));
  document.getElementById("manualQuotesButton").addEventListener("click", openQuotesDialog);
  document.getElementById("portfolioCsv").addEventListener("click", exportPortfolioCsv);
}

function navigate(view) {
  state.activeView = view;
  document.querySelectorAll(".nav-item[data-view]").forEach(item => item.classList.toggle("active", item.dataset.view === view));
  const titles = { dashboard: "Genel Bakış", transactions: "İşlemler", reports: "Raporlar", portfolio: "Yatırım Portföyü", vehicle: "Araç & Kilometre", sessions: "Çalışma Oturumları", budgets: "Bütçe & Abonelik", goals: "Birikim Hedefleri" };
  document.getElementById("pageTitle").textContent = titles[view];
  document.getElementById("sidebar").classList.remove("open");
  if (view === "dashboard") renderDashboard();
  if (view === "transactions") renderTransactions();
  if (view === "reports") renderReports();
  if (view === "portfolio") renderPortfolio();
  if (view === "vehicle") renderVehicle();
  if (view === "sessions") renderSessions();
  if (view === "budgets") renderBudgets();
  if (view === "goals") renderGoalsView();
}

function openTransactionDialog(type = "expense") {
  const dialog = document.getElementById("transactionDialog");
  const form = document.getElementById("transactionForm");
  form.reset();
  form.elements.date.value = isoDate(now);
  form.elements.type.value = type;
  updateCategoryOptions(type);
  dialog.showModal();
  setTimeout(() => document.getElementById("amountInput").focus(), 0);
}

function updateCategoryOptions(type) {
  const categories = type === "income" ? state.incomeCategories : state.expenseCategories;
  document.getElementById("categoryInput").innerHTML = categories.map(category => `<option>${escapeHtml(category)}</option>`).join("");
}

function openGoalDialog() {
  const dialog = document.getElementById("goalDialog");
  document.getElementById("goalForm").reset();
  dialog.showModal();
}

function openInvestmentDialog() {
  const form = document.getElementById("investmentForm");
  form.reset();
  form.elements.date.value = isoDate(now);
  document.getElementById("investmentTitle").textContent = "Portföye ekle";
  updateInvestmentPrice();
  updateInvestmentEstimate();
  document.getElementById("investmentDialog").showModal();
}

function updateInvestmentPrice() {
  const symbol = document.getElementById("investmentSymbol").value;
  const price = currentPriceTry(symbol);
  const input = document.querySelector("#investmentForm [name='unitPriceTry']");
  document.getElementById("investmentUnit").textContent = ["XAU", "XAG"].includes(symbol) ? "gram" : symbol;
  input.value = price ? String(Number(price.toFixed(4))) : "";
}

function updateInvestmentEstimate() {
  const form = document.getElementById("investmentForm");
  const quantity = Number(form.elements.quantity.value);
  const price = Number(form.elements.unitPriceTry.value);
  const cadTry = Number(state.marketQuotes.fx.CADTRY);
  if (!quantity || !price) {
    document.getElementById("investmentEstimate").textContent = "Tahmini tutar: —";
    return;
  }
  const tryTotal = quantity * price;
  const cadTotal = cadTry ? money(toCents(tryTotal / cadTry)) : "CAD/TRY kurunu girin";
  document.getElementById("investmentEstimate").textContent = `Yaklaşık ${tryTotal.toLocaleString("tr-CA", { maximumFractionDigits: 2 })} TRY · ${cadTotal}`;
}

function openQuotesDialog() {
  const form = document.getElementById("quotesForm");
  form.elements.CADTRY.value = state.marketQuotes.fx.CADTRY || "";
  form.elements.USDTRY.value = state.marketQuotes.fx.USDTRY || "";
  form.elements.EURTRY.value = state.marketQuotes.fx.EURTRY || "";
  form.elements.GBPTRY.value = state.marketQuotes.fx.GBPTRY || "";
  form.elements.XAUtry.value = state.marketQuotes.metals.XAUtry || "";
  form.elements.XAGtry.value = state.marketQuotes.metals.XAGtry || "";
  document.getElementById("quotesDialog").showModal();
}

function forecastNextMonth() {
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(totalsForMonth(date.getFullYear(), date.getMonth()).net);
  }
  const withData = months.filter(value => value !== 0);
  if (!withData.length) return 0;
  return Math.round(withData.reduce((sum, value) => sum + value, 0) / withData.length);
}

function openVehicleDialog() {
  const form = document.getElementById("vehicleForm");
  form.reset();
  form.elements.date.value = isoDate(now);
  document.getElementById("vehicleDialog").showModal();
}

function openSessionDialog() {
  const form = document.getElementById("sessionForm");
  form.reset();
  form.elements.date.value = isoDate(now);
  document.getElementById("sessionDialog").showModal();
}

function openBudgetDialog() {
  document.getElementById("budgetCategory").innerHTML = state.expenseCategories.map(category => `<option>${escapeHtml(category)}</option>`).join("");
  document.getElementById("budgetDialog").showModal();
}

function openSubscriptionDialog() {
  document.getElementById("subscriptionCategory").innerHTML = state.expenseCategories.map(category => `<option>${escapeHtml(category)}</option>`).join("");
  const form = document.getElementById("subscriptionForm");
  form.reset();
  form.elements.date.value = isoDate(now);
  document.getElementById("subscriptionDialog").showModal();
}

function openCategoryDialog() {
  renderCategoryList();
  document.getElementById("taxRateInput").value = state.taxRate;
  document.getElementById("categoryDialog").showModal();
  setTimeout(() => document.querySelector("#categoryForm input[name='categoryName']").focus(), 0);
}

function renderCategoryList() {
  const list = document.getElementById("categoryList");
  list.innerHTML = state.expenseCategories.map(category => `
    <div class="category-item">
      <span class="category-name"><span class="category-icon expense">${escapeHtml(categoryIcon(category, "expense"))}</span>${escapeHtml(category)}</span>
      <button type="button" data-remove-category="${escapeHtml(category)}" aria-label="${escapeHtml(category)} kategorisini sil" title="Sil">×</button>
    </div>
  `).join("");

  list.querySelectorAll("[data-remove-category]").forEach(button => {
    button.addEventListener("click", () => {
      const category = button.dataset.removeCategory;
      if (category === "Diğer gider") {
        showToast("Varsayılan 'Diğer gider' kategorisi silinemez");
        return;
      }
      if (state.transactions.some(item => item.type === "expense" && item.category === category)) {
        showToast("Bu kategoriye kayıtlı işlemler olduğu için silinemez");
        return;
      }
      state.expenseCategories = state.expenseCategories.filter(item => item !== category);
      saveState();
      renderCategoryList();
      showToast("Kategori silindi");
    });
  });
}

function bindReceiptActions() {
  document.querySelectorAll("[data-receipt]").forEach(button => {
    button.addEventListener("click", () => {
      const item = state.transactions.find(transaction => transaction.id === button.dataset.receipt);
      if (item?.receipt) window.open(item.receipt, "_blank", "noopener");
    });
  });
}

function bindDeleteActions() {
  document.querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", () => {
      if (!confirm("Bu işlemi silmek istediğinize emin misiniz?")) return;
      state.transactions = state.transactions.filter(item => item.id !== button.dataset.delete);
      saveState();
      navigate(state.activeView);
      showToast("İşlem silindi");
    });
  });
}

function bindGoalActions() {
  document.querySelectorAll("[data-delete-goal]").forEach(button => {
    button.addEventListener("click", () => {
      if (!confirm("Bu hedefi silmek istediğinize emin misiniz?")) return;
      state.goals = state.goals.filter(goal => goal.id !== button.dataset.deleteGoal);
      saveState();
      navigate(state.activeView);
      showToast("Hedef silindi");
    });
  });
  document.querySelectorAll("[data-add-goal]").forEach(button => {
    button.addEventListener("click", () => {
      const goal = state.goals.find(item => item.id === button.dataset.addGoal);
      if (!goal) return;
      const answer = prompt("Eklemek istediğiniz tutar ($):", "100");
      if (answer === null || answer.trim() === "") return;
      const amount = Number(answer);
      if (!Number.isFinite(amount) || amount <= 0) {
        showToast("Geçerli bir tutar girin");
        return;
      }
      goal.saved = Math.min(goal.target, goal.saved + toCents(amount));
      saveState();
      navigate(state.activeView);
      showToast("Birikime tutar eklendi");
    });
  });
}

function exportCsv() {
  const rows = [["Tarih", "Tür", "Platform/Kategori", "Açıklama", "Ödeme", "Tutar CAD", "Kilometre km", "Makbuz"]];
  state.transactions.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach(item => {
    rows.push([item.date, item.type === "income" ? "Gelir" : "Gider", item.category, item.description, item.payment, centsToNumber(item.amount).toFixed(2), item.mileage || 0, item.receiptName || ""]);
  });
  downloadCsv(rows, `cuzdan-islemler-${isoDate(now)}.csv`);
}

function exportPortfolioCsv() {
  const rows = [["Tarih", "İşlem", "Varlık", "Miktar", "Birim fiyat TRY", "CAD tutarı", "Komisyon CAD"]];
  state.portfolioTrades.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach(item => {
    rows.push([item.date, item.side === "buy" ? "Alış" : "Satış", item.symbol, item.quantity, item.unitPriceTry, centsToNumber(item.totalCad).toFixed(2), centsToNumber(item.feeCad || 0).toFixed(2)]);
  });
  downloadCsv(rows, `cuzdan-portfoy-${isoDate(now)}.csv`);
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2400);
}

document.querySelectorAll(".nav-item[data-view]").forEach(button => button.addEventListener("click", () => navigate(button.dataset.view)));
document.getElementById("addTransactionButton").addEventListener("click", () => openTransactionDialog("expense"));
document.getElementById("menuButton").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
document.getElementById("searchButton").addEventListener("click", () => {
  navigate("transactions");
  setTimeout(() => document.getElementById("transactionSearch")?.focus(), 0);
});

document.querySelectorAll('input[name="type"]').forEach(input => {
  input.addEventListener("change", event => updateCategoryOptions(event.target.value));
});

document.getElementById("transactionForm").addEventListener("submit", async event => {
  event.preventEventDefault?.();
  event.preventDefault();
  const form = event.currentTarget;
  if (form.elements.amount.value === "") return;
  const amount = Number(form.elements.amount.value);
  if (!Number.isFinite(amount) || amount <= 0) {
    showToast("Tutar sıfırdan büyük olmalı");
    return;
  }
  let receipt = "";
  try {
    receipt = await readFileAsDataUrl(form.elements.receipt.files[0]);
  } catch (error) {
    showToast(error.message);
    return;
  }
  state.transactions.push({
    id: uid("tx"),
    type: form.elements.type.value,
    amount: toCents(amount),
    date: form.elements.date.value,
    category: form.elements.category.value,
    payment: form.elements.payment.value,
    description: form.elements.description.value.trim(),
    mileage: Number(form.elements.mileage.value || 0),
    receipt,
    receiptName: form.elements.receipt.files[0]?.name || "",
  });
  saveState();
  document.getElementById("transactionDialog").close();
  navigate(state.activeView);
  showToast("İşlem kaydedildi");
});

document.getElementById("goalForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  const target = Number(form.elements.target.value);
  const saved = Number(form.elements.saved.value || 0);
  if (!Number.isFinite(target) || target <= 0 || !Number.isFinite(saved) || saved < 0) {
    showToast("Lütfen geçerli tutarlar girin");
    return;
  }
  state.goals.push({
    id: uid("goal"),
    name: form.elements.name.value.trim(),
    target: toCents(target),
    saved: toCents(saved),
    dueDate: form.elements.dueDate.value,
  });
  saveState();
  document.getElementById("goalDialog").close();
  navigate(state.activeView);
  showToast("Hedef oluşturuldu");
});

document.getElementById("settingsButton").addEventListener("click", () => {
  openCategoryDialog();
});

document.getElementById("categoryForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  const name = form.elements.categoryName.value.trim();
  if (!name) {
    showToast("Kategori adı boş olamaz");
    return;
  }
  if ([...state.expenseCategories, ...state.incomeCategories].some(category => category.toLocaleLowerCase("tr") === name.toLocaleLowerCase("tr"))) {
    showToast("Bu kategori zaten mevcut");
    return;
  }
  state.expenseCategories.push(name);
  saveState();
  form.elements.categoryName.value = "";
  renderCategoryList();
  showToast("Gider kategorisi eklendi");
});

function closeCategoryDialog() {
  document.getElementById("categoryDialog").close();
  document.getElementById("sidebar").classList.remove("open");
}

document.getElementById("transactionCloseButton").addEventListener("click", () => document.getElementById("transactionDialog").close());
document.getElementById("transactionCancelButton").addEventListener("click", () => document.getElementById("transactionDialog").close());
document.getElementById("categoryCloseIcon").addEventListener("click", closeCategoryDialog);
document.getElementById("categoryCloseButtonBottom").addEventListener("click", closeCategoryDialog);
document.getElementById("goalCloseButton").addEventListener("click", () => document.getElementById("goalDialog").close());
document.getElementById("goalCancelButton").addEventListener("click", () => document.getElementById("goalDialog").close());

document.getElementById("investmentClose").addEventListener("click", () => document.getElementById("investmentDialog").close());
document.getElementById("investmentCancel").addEventListener("click", () => document.getElementById("investmentDialog").close());
document.getElementById("investmentSymbol").addEventListener("change", () => {
  updateInvestmentPrice();
  updateInvestmentEstimate();
});
document.querySelectorAll("#investmentForm input").forEach(input => input.addEventListener("input", updateInvestmentEstimate));
document.getElementById("investmentForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  const { symbol, date, quantity: quantityValue, unitPriceTry: priceValue, feeCad: feeValue, side } = form.elements;
  const quantity = Number(quantityValue.value);
  const unitPriceTry = Number(priceValue.value);
  const feeCad = toCents(feeValue.value || 0);
  const cadTry = Number(state.marketQuotes.fx.CADTRY);
  if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPriceTry) || unitPriceTry <= 0) {
    showToast("Miktar ve birim fiyatı sıfırdan büyük olmalı");
    return;
  }
  if (!Number.isFinite(cadTry) || cadTry <= 0) {
    showToast("Önce güvenilir bir CAD/TRY kuru girin");
    openQuotesDialog();
    return;
  }
  if (side.value === "sell") {
    const available = portfolioSummary().holdings.find(item => item.symbol === symbol.value)?.quantity || 0;
    if (quantity > available + 1e-8) {
      showToast(`Satış miktarı mevcut bakiyeyi aşamaz (${available.toLocaleString("tr-CA", { maximumFractionDigits: 4 })})`);
      return;
    }
  }
  const grossCad = (quantity * unitPriceTry / cadTry) * 100;
  const totalCad = Math.round(side.value === "buy" ? grossCad + feeCad : grossCad - feeCad);
  if (totalCad < 0) {
    showToast("Komisyon satış tutarından yüksek olamaz");
    return;
  }
  state.portfolioTrades.push({
    id: uid("investment"),
    side: side.value,
    symbol: symbol.value,
    date: date.value,
    quantity,
    unitPriceTry,
    totalCad,
    feeCad,
  });
  saveState();
  document.getElementById("investmentDialog").close();
  navigate("portfolio");
  showToast(side.value === "buy" ? "Alış portföye eklendi" : "Satış portföye eklendi");
});

document.getElementById("quotesClose").addEventListener("click", () => document.getElementById("quotesDialog").close());
document.getElementById("quotesCancel").addEventListener("click", () => document.getElementById("quotesDialog").close());
document.getElementById("quotesForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = {};
  for (const key of ["CADTRY", "USDTRY", "EURTRY", "GBPTRY", "XAUtry", "XAGtry"]) {
    const raw = form.elements[key].value.trim();
    if (!raw) continue;
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) {
      showToast("Tüm fiyatlar sıfırdan büyük olmalı");
      return;
    }
    values[key] = value;
  }
  state.marketQuotes.fx = {
    ...state.marketQuotes.fx,
    ...(values.CADTRY ? { CADTRY: values.CADTRY } : {}),
    ...(values.USDTRY ? { USDTRY: values.USDTRY } : {}),
    ...(values.EURTRY ? { EURTRY: values.EURTRY } : {}),
    ...(values.GBPTRY ? { GBPTRY: values.GBPTRY } : {}),
  };
  state.marketQuotes.metals = {
    ...state.marketQuotes.metals,
    ...(values.XAUtry ? { XAUtry: values.XAUtry } : {}),
    ...(values.XAGtry ? { XAGtry: values.XAGtry } : {}),
  };
  state.marketQuotes.updatedAt = new Date().toISOString();
  state.marketQuotes.fxDate = null;
  state.marketQuotes.source = "Kullanıcı tarafından girilen fiyatlar";
  saveState();
  document.getElementById("quotesDialog").close();
  if (document.getElementById("investmentDialog").open && !document.querySelector("#investmentForm [name='unitPriceTry']").value) {
    updateInvestmentPrice();
    updateInvestmentEstimate();
  }
  if (state.activeView === "portfolio") renderPortfolio();
  showToast("Referans fiyatları kaydedildi");
});

document.getElementById("vehicleClose").addEventListener("click", () => document.getElementById("vehicleDialog").close());
document.getElementById("vehicleCancel").addEventListener("click", () => document.getElementById("vehicleDialog").close());
document.getElementById("vehicleForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  state.vehicleRecords.push({
    id: uid("vehicle"),
    date: form.elements.date.value,
    kilometers: Number(form.elements.kilometers.value),
    vehicle: form.elements.vehicle.value,
    purpose: form.elements.purpose.value,
    description: form.elements.description.value.trim(),
  });
  saveState();
  document.getElementById("vehicleDialog").close();
  navigate("vehicle");
  showToast("Kilometre kaydı eklendi");
});

document.getElementById("sessionClose").addEventListener("click", () => document.getElementById("sessionDialog").close());
document.getElementById("sessionCancel").addEventListener("click", () => document.getElementById("sessionDialog").close());
document.getElementById("sessionForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  const [startHour, startMinute] = form.elements.start.value.split(":").map(Number);
  const [endHour, endMinute] = form.elements.end.value.split(":").map(Number);
  let minutes = (endHour * 60 + endMinute) - (startHour * 60 + startMinute);
  if (minutes < 0) minutes += 24 * 60;
  if (!minutes) {
    showToast("Başlangıç ve bitiş süresi geçersiz");
    return;
  }
  state.sessions.push({
    id: uid("session"),
    date: form.elements.date.value,
    platform: form.elements.platform.value,
    earnings: toCents(form.elements.earnings.value),
    kilometers: Number(form.elements.kilometers.value || 0),
    minutes,
  });
  saveState();
  document.getElementById("sessionDialog").close();
  navigate("sessions");
  showToast("Çalışma oturumu kaydedildi");
});

document.getElementById("budgetClose").addEventListener("click", () => document.getElementById("budgetDialog").close());
document.getElementById("budgetCancel").addEventListener("click", () => document.getElementById("budgetDialog").close());
document.getElementById("budgetForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  const existing = state.budgets.find(item => item.category === form.elements.category.value);
  const limit = toCents(form.elements.limit.value);
  if (existing) existing.limit = limit;
  else state.budgets.push({ id: uid("budget"), category: form.elements.category.value, limit });
  saveState();
  document.getElementById("budgetDialog").close();
  navigate("budgets");
  showToast("Bütçe güncellendi");
});

document.getElementById("subscriptionClose").addEventListener("click", () => document.getElementById("subscriptionDialog").close());
document.getElementById("subscriptionCancel").addEventListener("click", () => document.getElementById("subscriptionDialog").close());
document.getElementById("subscriptionForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  state.subscriptions.push({
    id: uid("subscription"),
    name: form.elements.name.value.trim(),
    amount: toCents(form.elements.amount.value),
    date: form.elements.date.value,
    category: form.elements.category.value,
  });
  saveState();
  document.getElementById("subscriptionDialog").close();
  navigate("budgets");
  showToast("Abonelik ekledi");
});

document.getElementById("exportBackupButton").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({
    transactions: state.transactions,
    goals: state.goals,
    incomeCategories: state.incomeCategories,
    expenseCategories: state.expenseCategories,
    vehicleRecords: state.vehicleRecords,
    sessions: state.sessions,
    budgets: state.budgets,
    subscriptions: state.subscriptions,
    portfolioTrades: state.portfolioTrades,
    marketQuotes: state.marketQuotes,
    taxRate: state.taxRate,
    pin: state.pin,
  }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `cuzdan-yedek-${isoDate(now)}.json`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("Yedek dosyası indirildi");
});

document.getElementById("importBackupButton").addEventListener("click", () => {
  document.getElementById("backupFileInput").click();
});

document.getElementById("backupFileInput").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const backup = JSON.parse(await file.text());
    if (!Array.isArray(backup.transactions) || !Array.isArray(backup.goals)) {
      throw new Error("Geçersiz yedek");
    }
    if (!confirm("Yüklenen yedek mevcut verilerin üzerine yazılacak. Devam edilsin mi?")) return;
    state.transactions = backup.transactions;
    state.goals = backup.goals;
    state.incomeCategories = Array.isArray(backup.incomeCategories) ? backup.incomeCategories : [...defaultIncomeCategories];
    state.expenseCategories = Array.isArray(backup.expenseCategories) ? backup.expenseCategories : [...defaultExpenseCategories];
    state.vehicleRecords = Array.isArray(backup.vehicleRecords) ? backup.vehicleRecords : [];
    state.sessions = Array.isArray(backup.sessions) ? backup.sessions : [];
    state.budgets = Array.isArray(backup.budgets) ? backup.budgets : [];
    state.subscriptions = Array.isArray(backup.subscriptions) ? backup.subscriptions : [];
    state.portfolioTrades = Array.isArray(backup.portfolioTrades) ? backup.portfolioTrades : [];
    state.marketQuotes = backup.marketQuotes && typeof backup.marketQuotes === "object"
      ? { fx: backup.marketQuotes.fx || {}, metals: backup.marketQuotes.metals || {}, updatedAt: backup.marketQuotes.updatedAt || null, fxDate: backup.marketQuotes.fxDate || null, source: backup.marketQuotes.source || "" }
      : { fx: {}, metals: {}, updatedAt: null, fxDate: null, source: "" };
    state.taxRate = Number.isFinite(backup.taxRate) ? backup.taxRate : 25;
    state.pin = typeof backup.pin === "string" ? backup.pin : "";
    saveState();
    renderCategoryList();
    showToast("Yedek geri yüklendi");
  } catch {
    showToast("Geçerli bir yedek dosyası seçin");
  } finally {
    event.target.value = "";
  }
});

document.getElementById("taxRateInput").addEventListener("change", event => {
  const rate = Number(event.target.value);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    showToast("Vergi oranı 0 ile 100 arasında olmalı");
    event.target.value = state.taxRate;
    return;
  }
  state.taxRate = rate;
  saveState();
  showToast("Vergi rezervi oranı kaydedildi");
});

document.getElementById("pinSettingsButton").addEventListener("click", () => {
  document.getElementById("pinForm").elements.pin.value = "";
  document.getElementById("pinDialog").showModal();
});
document.getElementById("pinClose").addEventListener("click", () => document.getElementById("pinDialog").close());
document.getElementById("pinCancel").addEventListener("click", () => document.getElementById("pinDialog").close());
document.getElementById("pinForm").addEventListener("submit", event => {
  event.preventDefault();
  const pin = event.currentTarget.elements.pin.value;
  if (pin && !/^[0-9]{4}$/.test(pin)) {
    showToast("PIN tam 4 rakam olmalı");
    return;
  }
  state.pin = pin;
  saveState();
  document.getElementById("pinDialog").close();
  showToast(pin ? "Uygulama PIN'i etkinleştirildi" : "Uygulama kilidi kaldırıldı");
});
document.getElementById("unlockForm").addEventListener("submit", event => {
  event.preventDefault();
  const pin = event.currentTarget.elements.pin.value;
  if (pin !== state.pin) {
    showToast("PIN hatalı");
    event.currentTarget.elements.pin.value = "";
    return;
  }
  document.getElementById("unlockDialog").close();
});

document.getElementById("todayLabel").textContent = new Intl.DateTimeFormat("tr-CA", {
  weekday: "long",
  day: "2-digit",
  month: "long",
  year: "numeric",
}).format(now);

loadState();
updateCategoryOptions("expense");
navigate("dashboard");
updateMarketQuotes(false);
setInterval(() => {
  if (document.visibilityState === "visible" && navigator.onLine) updateMarketQuotes(false);
}, 15 * 60 * 1000);
window.addEventListener("online", () => updateMarketQuotes(true));
if (state.pin) {
  setTimeout(() => document.getElementById("unlockDialog").showModal(), 50);
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
