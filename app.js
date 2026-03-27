const apiBase = "/api";
const toastEl = document.getElementById("toast");
const loadingEl = document.getElementById("loadingOverlay");

function setLoading(state) {
  loadingEl.style.display = state ? "flex" : "none";
}

function showToast(message, type = "success") {
  toastEl.textContent = message;
  toastEl.style.background = type === "error" ? "#cf3f3f" : "#2da44e";
  toastEl.classList.add("show");
  setTimeout(() => toastEl.classList.remove("show"), 3000);
}

async function apiRequest(path, method = "GET", body = null) {
  try {
    setLoading(true);
    const res = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : null,
    });
    const data = await (res.status === 204 ? Promise.resolve(null) : res.json());
    if (!res.ok) {
      throw new Error(data.detail || data.message || "Request failed");
    }
    return data;
  } catch (err) {
    showToast(err.message || "Network error", "error");
    return null;
  } finally {
    setLoading(false);
  }
}

function buildTabs() {
  const tabConfig = [
    { id: "SEARCH", label: "🔍 SEARCH" },
    { id: "ADD", label: "➕ ADD RECORD" },
    { id: "ALL", label: "📋 ALL RECORDS" },
    { id: "STOCK", label: "📦 STOCK MANAGEMENT" },
    { id: "DASHBOARD", label: "📊 SUMMARY DASHBOARD" },
    { id: "REPORTS", label: "📄 REPORTS" },
  ];
  const nav = document.getElementById("tabNav");
  tabConfig.forEach((tab, i) => {
    const btn = document.createElement("button");
    btn.className = "tab-btn" + (i === 0 ? " active" : "");
    btn.textContent = tab.label;
    btn.onclick = () => switchTab(tab.id);
    nav.appendChild(btn);
  });
}

function switchTab(tabId) {
  document.querySelectorAll(".tab-content").forEach(s => s.classList.remove("active"));
  document.getElementById(tabId).classList.add("active");
  document.querySelectorAll(".tab-btn").forEach(btn => btn.classList.remove("active"));
  const idx = [...document.querySelectorAll(".tab-btn")].findIndex(btn => btn.textContent.startsWith(tabId));
  if (idx >= 0) document.querySelectorAll(".tab-btn")[idx].classList.add("active");
  if (tabId === "SEARCH") renderSearchTab();
  if (tabId === "ALL") renderAllRecords();
  if (tabId === "STOCK") renderStockTab();
  if (tabId === "DASHBOARD") renderDashboard();
  if (tabId === "REPORTS") renderReportsTab();
}

function mainTemplate() {
  document.getElementById("SEARCH").innerHTML = `
    <div class="card"><h2>Search Daily Records</h2>
    <div class="input-grid"><input id="searchQuery" placeholder="Date/day/notes"></div>
    <button class="button" id="searchBtn">Search</button>
    <div id="searchResults" class="table-responsive"></div></div>`;

  document.getElementById("ADD").innerHTML = `
    <div class="card">
      <h2>Add Record</h2>
      <div class="card" style="background:#eef2ff">
        <strong>Time schedule</strong>
        <table style="width:100%; border:1px solid #ddd; margin-top:0.5rem;"><thead><tr><th>Role</th><th>Shift</th><th>Start</th><th>End</th></tr></thead><tbody>
          <tr><td>Main Workers</td><td>Shift 1</td><td>09:00</td><td>17:30</td></tr>
          <tr><td>Main Workers</td><td>Shift 2</td><td>06:00</td><td>17:30</td></tr>
          <tr><td>Helpers</td><td>Shift 1</td><td>09:00</td><td>17:30</td></tr>
          <tr><td>Helpers</td><td>Shift 2</td><td>06:00</td><td>17:00</td></tr>
          <tr><td>Water Man</td><td>Full Day</td><td>06:00</td><td>17:30</td></tr>
        </tbody></table>
      </div>
      <div class="input-grid">
        <div class="form-field"><label>Date</label><input id="addDate" type="date"></div>
        <div class="form-field"><label>Main Workers Shift 1</label><input id="addMW1" type="number" min="0" value="0"></div>
        <div class="form-field"><label>Main Workers Shift 2</label><input id="addMW2" type="number" min="0" value="0"></div>
        <div class="form-field"><label>Helpers Shift 1</label><input id="addH1" type="number" min="0" value="0"></div>
        <div class="form-field"><label>Helpers Shift 2</label><input id="addH2" type="number" min="0" value="0"></div>
        <div class="form-field"><label>Water Man</label><input id="addWater" type="number" min="0" value="0"></div>
        <div class="form-field"><label>Total</label><input id="addTotal" type="number" disabled></div>
        <div class="form-field" style="grid-column:1/-1"><label>Notes</label><textarea id="addNotes"></textarea></div>
      </div>
      <button class="button" id="saveRecordBtn">Save</button>
      <button class="button secondary" id="clearRecordBtn">Clear</button>
    </div>`;

  document.getElementById("ALL").innerHTML = `
    <div class="card"><h2>All Records</h2>
      <button class="button" id="refreshAllBtn">Refresh</button>
      <button class="button secondary" id="exportCsvBtn">Export CSV</button>
      <div id="allRecordsTable" class="table-responsive" style="margin-top:1rem;"></div>
      <div id="allPagination"></div>
    </div>`;

  document.getElementById("STOCK").innerHTML = `
    <div class="card"><h2>Stock Overview</h2>
      <button class="button" id="refreshStockBtn">Refresh</button>
      <div id="stockOverview"></div>
    </div>
    <div class="card"><h2>New Stock Item</h2>
      <div class="input-grid">
        <div class="form-field"><label>Item Name</label><input id="stockItemName"></div>
        <div class="form-field"><label>Category</label><input id="stockCategory"></div>
        <div class="form-field"><label>Unit</label><input id="stockUnit"></div>
        <div class="form-field"><label>Quantity</label><input id="stockQuantity" type="number" value="0" min="0"></div>
        <div class="form-field"><label>Min Quantity</label><input id="stockMin" type="number" value="0" min="0"></div>
        <div class="form-field" style="grid-column:1/-1"><label>Notes</label><textarea id="stockNotes"></textarea></div>
      </div>
      <button class="button" id="addStockBtn">Add Item</button>
    </div>
    <div class="card"><h2>Transaction History</h2><div id="transactionHistory"></div></div>
    <div class="card"><h2>Record Transaction</h2>
      <div class="input-grid">
        <div class="form-field"><label>Item</label><select id="txnItem"></select></div>
        <div class="form-field"><label>Type</label><select id="txnType"><option>IN</option><option>OUT</option></select></div>
        <div class="form-field"><label>Quantity</label><input id="txnQuantity" type="number" min="0" step="0.1" value="0"></div>
        <div class="form-field"><label>Reason</label><input id="txnReason"></div>
        <div class="form-field"><label>Date</label><input id="txnDate" type="date"></div>
        <div class="form-field"><label>Recorded By</label><input id="txnBy"></div>
      </div>
      <button class="button" id="recordTxBtn">Submit</button>
    </div>`;

  document.getElementById("DASHBOARD").innerHTML = `
    <div class="card"><h2>Summary Dashboard</h2>
      <div class="input-grid" id="statsCards"></div>
      <div class="card"><canvas id="barChart"></canvas></div>
      <div class="card"><canvas id="lineChart"></canvas></div>
      <div id="stockStats"></div>
    </div>`;

  document.getElementById("REPORTS").innerHTML = `
    <div class="card"><h2>Reports</h2>
      <div class="input-grid">
        <div class="form-field"><label>Single Date</label><input id="reportDate" type="date"></div>
        <div class="form-field"><label>Start Date</label><input id="reportStart" type="date"></div>
        <div class="form-field"><label>End Date</label><input id="reportEnd" type="date"></div>
      </div>
      <button class="button" id="generateDailyReport">Generate Single Day Report</button>
      <button class="button" id="generateRangeReport">Generate Range Report</button>
      <button class="button" id="downloadPdfBtn">Download PDF</button>
      <button class="button secondary" id="downloadCsvBtn">Export CSV</button>
      <div id="reportPreview"></div>
    </div>`;

  setupAddForm();
  setupAllForm();
  setupStockForm();
  setupReportForm();
}

function formatDateIso(dateInput) {
  const d = new Date(dateInput);
  const pad = (v) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
}

function updateTotal() {
  const vals = ["addMW1","addMW2","addH1","addH2","addWater"].map(id => Number(document.getElementById(id).value) || 0);
  document.getElementById("addTotal").value = vals.reduce((a,b)=>a+b,0);
}

function setupAddForm() {
  const today = new Date();
  document.getElementById("addDate").value = formatDateIso(today);
  ["addMW1","addMW2","addH1","addH2","addWater"].forEach(id => {
    document.getElementById(id).addEventListener("input", updateTotal);
  });
  updateTotal();

  document.getElementById("saveRecordBtn").onclick = async () => {
    const payload = {
      date: document.getElementById("addDate").value,
      main_worker_shift1: Number(document.getElementById("addMW1").value),
      main_worker_shift2: Number(document.getElementById("addMW2").value),
      helpers_shift1: Number(document.getElementById("addH1").value),
      helpers_shift2: Number(document.getElementById("addH2").value),
      water_man: Number(document.getElementById("addWater").value),
      notes: document.getElementById("addNotes").value,
    };
    const created = await apiRequest(`${apiBase}/records`, "POST", payload);
    if (created) {
      showToast("Record saved");
      document.getElementById("addNotes").value = "";
      renderAllRecords();
    }
  };

  document.getElementById("clearRecordBtn").onclick = () => {
    ["addMW1","addMW2","addH1","addH2","addWater","addNotes"].forEach(id => document.getElementById(id).value = 0);
    document.getElementById("addNotes").value = "";
    updateTotal();
  };
}

async function renderSearchTab() {
  document.getElementById("searchBtn").onclick = async () => {
    const q = document.getElementById("searchQuery").value;
    const data = await apiRequest(`${apiBase}/records/search?q=${encodeURIComponent(q)}`);
    if (data) showRecordsTable(data, "searchResults");
  };
}

function createActionsCell(item, onUpdate, onDelete) {
  const container = document.createElement("div");
  const editBtn = document.createElement("button");
  editBtn.className = "button secondary";
  editBtn.textContent = "Edit";
  editBtn.onclick = () => onUpdate(item);
  const delBtn = document.createElement("button");
  delBtn.className = "button danger";
  delBtn.textContent = "Delete";
  delBtn.onclick = () => onDelete(item);
  container.appendChild(editBtn);
  container.appendChild(delBtn);
  return container;
}

function showRecordsTable(records, targetId) {
  const container = document.getElementById(targetId);
  if (!records || records.length === 0) {
    container.innerHTML = "<p>No records found</p>";
    return;
  }
  const tbl = document.createElement("table");
  const hdr = tbl.createTHead();
  const row = hdr.insertRow();
  ["Date","Day","MW S1","MW S2","H S1","H S2","Water","Total","Notes","Actions"].forEach(h => row.insertCell().textContent = h);
  const body = tbl.createTBody();
  records.forEach(item => {
    const tr = body.insertRow();
    tr.insertCell().textContent = item.date;
    tr.insertCell().textContent = item.day;
    tr.insertCell().textContent = item.main_worker_shift1;
    tr.insertCell().textContent = item.main_worker_shift2;
    tr.insertCell().textContent = item.helpers_shift1;
    tr.insertCell().textContent = item.helpers_shift2;
    tr.insertCell().textContent = item.water_man;
    tr.insertCell().textContent = item.total;
    tr.insertCell().textContent = item.notes || "";
    const actionCell = tr.insertCell();
    const actions = createActionsCell(item, async (record) => {
      const updated = await promptEditRecord(record);
      if (updated) {
        renderAllRecords();
        renderSearchTab();
      }
    }, async (record) => {
      if (!confirm("Delete this record?")) return;
      await apiRequest(`${apiBase}/records/${record.id}`, "DELETE");
      showToast("Record deleted");
      renderAllRecords();
      renderSearchTab();
    });
    actionCell.appendChild(actions);
  });
  container.innerHTML = "";
  container.appendChild(tbl);
}

async function promptEditRecord(record) {
  const payload = {
    date: prompt("Date", record.date) || record.date,
    main_worker_shift1: Number(prompt("MW S1", record.main_worker_shift1) ?? record.main_worker_shift1),
    main_worker_shift2: Number(prompt("MW S2", record.main_worker_shift2) ?? record.main_worker_shift2),
    helpers_shift1: Number(prompt("H S1", record.helpers_shift1) ?? record.helpers_shift1),
    helpers_shift2: Number(prompt("H S2", record.helpers_shift2) ?? record.helpers_shift2),
    water_man: Number(prompt("Water Man", record.water_man) ?? record.water_man),
    notes: prompt("Notes", record.notes || "") || "",
  };
  if (!payload.date) return null;
  const updated = await apiRequest(`${apiBase}/records/${record.id}`, "PUT", payload);
  if (updated) showToast("Record updated");
  return updated;
}

let allPage = 1; let allLimit = 20; let allSort = "date"; let allOrder = "asc";

function setupAllForm() {
  document.getElementById("refreshAllBtn").onclick = () => renderAllRecords();
  document.getElementById("exportCsvBtn").onclick = () => exportCsv();
}

async function renderAllRecords() {
  const data = await apiRequest(`${apiBase}/records?page=${allPage}&limit=${allLimit}&sort=${allSort}&order=${allOrder}`);
  if (!data) return;
  showRecordsTable(data, "allRecordsTable");
  document.getElementById("allPagination").innerHTML = `<button class='button' id='prevPage'>Prev</button> <span>Page ${allPage}</span> <button class='button' id='nextPage'>Next</button>`;
  document.getElementById("prevPage").disabled = allPage === 1;
  document.getElementById("prevPage").onclick = () => { allPage--; renderAllRecords(); };
  document.getElementById("nextPage").onclick = () => { allPage++; renderAllRecords(); };
}

function exportCsv() {
  apiRequest(`${apiBase}/records?page=1&limit=1000`).then(data => {
    if (!data) return;
    const csv = ["date,day,mw_s1,mw_s2,h_s1,h_s2,water,total,notes", ...data.map(r=>[r.date,r.day,r.main_worker_shift1,r.main_worker_shift2,r.helpers_shift1,r.helpers_shift2,r.water_man,r.total,`\"${(r.notes||"").replace(/\"/g, '""')}\"`].join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
    const a = document.createElement("a"); a.href = url; a.download = "attendance.csv"; a.click(); URL.revokeObjectURL(url);
  });
}

async function renderStockTab() {
  const items = await apiRequest(`${apiBase}/stock`);
  if (!items) return;
  const overview = document.getElementById("stockOverview");
  const table = document.createElement("table");
  const header = table.createTHead().insertRow();
  ["Item","Category","Unit","Qty","Min","Status","Actions"].forEach(txt => header.insertCell().textContent = txt);
  const body = table.createTBody();
  const select = document.getElementById("txnItem");
  select.innerHTML = "";

  let lowCount = 0, criticalCount = 0;
  items.forEach(item => {
    const tr = body.insertRow();
    tr.insertCell().textContent = item.item_name;
    tr.insertCell().textContent = item.category;
    tr.insertCell().textContent = item.unit;
    tr.insertCell().textContent = item.quantity.toFixed(2);
    tr.insertCell().textContent = item.minimum_quantity.toFixed(2);
    const status = item.quantity <= item.minimum_quantity ? (item.quantity <= item.minimum_quantity * 0.5 ? "CRITICAL" : "LOW") : "OK";
    if (status === "LOW") lowCount++;
    if (status === "CRITICAL") criticalCount++;
    const badge = document.createElement("span"); badge.className = `badge ${status.toLowerCase()}`; badge.textContent = status;
    tr.insertCell().appendChild(badge);
    const actionsCell = tr.insertCell();
    const del = document.createElement("button"); del.className = "button danger"; del.textContent = "Delete";
    del.onclick = async () => {
      if (!confirm("Delete this stock item?")) return;
      await apiRequest(`${apiBase}/stock/${item.id}`, "DELETE");
      showToast("Stock item deleted");
      renderStockTab();
    };
    actionsCell.appendChild(del);

    const opt = document.createElement("option"); opt.value = item.id; opt.textContent = item.item_name;
    select.appendChild(opt);
  });

  overview.innerHTML = "";
  overview.appendChild(table);

  document.getElementById("stockStats").innerHTML = `<div class='card'><h3>Stock Summary</h3><p>Total Items: ${items.length}</p><p>Low: ${lowCount}</p><p>Critical: ${criticalCount}</p></div>`;
  renderTransactionHistory();
}

function setupStockForm() {
  document.getElementById("refreshStockBtn").onclick = renderStockTab;
  document.getElementById("addStockBtn").onclick = async () => {
    const payload = {
      item_name: document.getElementById("stockItemName").value,
      category: document.getElementById("stockCategory").value,
      unit: document.getElementById("stockUnit").value,
      quantity: Number(document.getElementById("stockQuantity").value),
      minimum_quantity: Number(document.getElementById("stockMin").value),
      notes: document.getElementById("stockNotes").value,
    };
    const res = await apiRequest(`${apiBase}/stock`, "POST", payload);
    if (res) { showToast("Stock item created"); renderStockTab(); }
  };
  document.getElementById("recordTxBtn").onclick = async () => {
    const itemId = document.getElementById("txnItem").value;
    const payload = {
      transaction_type: document.getElementById("txnType").value,
      quantity: Number(document.getElementById("txnQuantity").value),
      date: document.getElementById("txnDate").value,
      reason: document.getElementById("txnReason").value || "",
      recorded_by: document.getElementById("txnBy").value || "Unknown",
    };
    if (!itemId) { showToast("Select an item", "error"); return; }
    const endpoint = payload.transaction_type === "IN" ? "in" : "out";
    const res = await apiRequest(`${apiBase}/stock/${itemId}/${endpoint}`, "POST", payload);
    if (res) {
      showToast("Transaction recorded");
      renderStockTab();
    }
  };
  document.getElementById("txnDate").value = formatDateIso(new Date());
}

async function renderTransactionHistory() {
  const items = await apiRequest(`${apiBase}/stock`);
  if (!items) return;
  let history = [];
  for (const item of items) {
    const details = await apiRequest(`${apiBase}/stock/${item.id}`);
    if (details?.transactions) {
      history = history.concat(details.transactions.map(tx => ({ ...tx, item_name: item.item_name })));
    }
  }
  history.sort((a,b)=>new Date(b.date)-new Date(a.date));
  const container = document.getElementById("transactionHistory");
  container.innerHTML = "";
  if (history.length === 0) { container.innerHTML = "<p>No transactions</p>"; return; }
  const table = document.createElement("table");
  const hdr = table.createTHead().insertRow();
  ["Date","Item","Type","Qty","Reason","By"].forEach(h => hdr.insertCell().textContent = h);
  const bd = table.createTBody();
  history.slice(0,50).forEach(tx=>{
    const r = bd.insertRow();
    r.insertCell().textContent = tx.date;
    r.insertCell().textContent = tx.item_name;
    r.insertCell().textContent = tx.transaction_type;
    r.insertCell().textContent = tx.quantity;
    r.insertCell().textContent = tx.reason;
    r.insertCell().textContent = tx.recorded_by;
  });
  container.appendChild(table);
}

async function renderDashboard() {
  const summary = await apiRequest(`${apiBase}/records/summary`);
  const all = await apiRequest(`${apiBase}/records?page=1&limit=1000&sort=date&order=desc`);
  const stock = await apiRequest(`${apiBase}/stock`);
  if (!summary || !all || !stock) return;
  const cards = document.getElementById("statsCards");
  cards.innerHTML = "";
  [
    ["Today's Total", summary.today],
    ["This Week", summary.week],
    ["This Month", summary.month],
    ["Grand Total", summary.grand],
  ].forEach(([label,val]) => {
    const div = document.createElement("div"); div.className="card"; div.innerHTML=`<h3>${label}</h3><p style='font-size:1.5rem;'>${val}</p>`; cards.appendChild(div);
  });
  const last7 = [...all].slice(0,7).reverse();
  const labels7 = last7.map(r=>r.date);
  const totals7 = last7.map(r=>r.total);
  new Chart(document.getElementById("barChart"), { type: "bar", data:{ labels: labels7, datasets:[{ label:"Last 7-day Attendance", data: totals7, backgroundColor: "rgba(21,92,216,0.7)"}]}});

  const last30 = [...all].slice(0,30).reverse();
  new Chart(document.getElementById("lineChart"), { type:"line", data:{ labels:last30.map(r=>r.date), datasets:[{ label:"30-day trend", data:last30.map(r=>r.total), borderColor:"#f57c00", backgroundColor:"rgba(245,124,0,0.2)", fill:true}]}});

  document.getElementById("stockStats").innerHTML = `<div class='card'><h3>Stock Overview</h3><p>Total items: ${stock.length}</p><p>Low: ${stock.filter(i=>i.quantity<=i.minimum_quantity).length}</p><p>Critical: ${stock.filter(i=>i.quantity<=i.minimum_quantity*0.5).length}</p><p>Top 5 used items: ${stock.slice(0,5).map(i=>i.item_name).join(", ")}</p></div>`;
}

function setupReportForm() {
  document.getElementById("generateDailyReport").onclick = async () => {
    const dateVal = document.getElementById("reportDate").value;
    if (!dateVal) { showToast("Select a date", "error"); return; }
    const data = await apiRequest(`${apiBase}/reports/daily/${dateVal}`);
    renderReportPreview(data);
  };
  document.getElementById("generateRangeReport").onclick = async () => {
    const s = document.getElementById("reportStart").value;
    const e = document.getElementById("reportEnd").value;
    if (!s || !e) { showToast("Start and end dates required", "error"); return; }
    const data = await apiRequest(`${apiBase}/reports/range?start_date=${s}&end_date=${e}`);
    renderReportPreview(data);
  };
  document.getElementById("downloadPdfBtn").onclick = () => {
    const s = document.getElementById("reportStart").value;
    const e = document.getElementById("reportEnd").value;
    const url = s && e ? `${apiBase}/reports/range/pdf?start_date=${s}&end_date=${e}` : (document.getElementById("reportDate").value ? `${apiBase}/reports/daily/${document.getElementById("reportDate").value}/pdf` : null);
    if (!url) { showToast("Pick either single day or range", "error"); return; }
    window.open(url, "_blank");
  };
  document.getElementById("downloadCsvBtn").onclick = async () => {
    const s = document.getElementById("reportStart").value;
    const e = document.getElementById("reportEnd").value;
    if (!s || !e) { showToast("Range required for CSV", "error"); return; }
    const data = await apiRequest(`${apiBase}/reports/range?start_date=${s}&end_date=${e}`);
    if (!data) return;
    const attendance = data.attendance || [];
    let csv = "date,day,mw1,mw2,h1,h2,water,total,notes\n";
    attendance.forEach(r => { csv += `${r.date},${r.day},${r.main_worker_shift1},${r.main_worker_shift2},${r.helpers_shift1},${r.helpers_shift2},${r.water_man},${r.total},\"${(r.notes||"").replace(/\"/g,'""')}\"\n`; });
    const url = URL.createObjectURL(new Blob([csv], {type:"text/csv"}));
    const a = document.createElement("a"); a.href = url; a.download = `report_${s}_${e}.csv`; a.click(); URL.revokeObjectURL(url);
  };
}

function renderReportPreview(data) {
  const container = document.getElementById("reportPreview");
  if (!data) { container.innerHTML = "<p>No data</p>"; return; }
  let html = "";
  html += `<h3>Attendance (${(data.attendance||[]).length})</h3>`;
  if ((data.attendance||[]).length === 0) html += "<p>No attendance</p>";
  else {
    html += `<table><thead><tr><th>Date</th><th>Day</th><th>Total</th></tr></thead><tbody>${data.attendance.map(r => `<tr><td>${r.date}</td><td>${r.day}</td><td>${r.total}</td></tr>`).join("")}</tbody></table>`;
  }
  const low = data.low_stock || [];
  if (low.length) {
    html += `<h4>Low stock</h4><ul>${low.map(i=>`<li>${i.item_name}: ${i.quantity} ${i.unit} (min ${i.minimum_quantity})</li>`).join("")}</ul>`;
  }
  container.innerHTML = html;
}

mainTemplate();
buildTabs();
switchTab("SEARCH");
renderStockTab();
renderDashboard();
