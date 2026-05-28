(function() {
  "use strict";

  var DOMAINS = {
    suppliers: { label: "Suppliers", service: "/odata/v4/master-data/Suppliers", expand: "contacts,classifications" },
    customers: { label: "Customers", service: "/odata/v4/master-data/Customers", expand: "" },
    orders: { label: "Purchase Orders", service: "/odata/v4/orders/PurchaseOrders", expand: "supplier,orderType" },
    invoices: { label: "Invoices", service: "/odata/v4/invoices/Invoices", expand: "supplier" },
    consumption: { label: "Consumption", service: "/odata/v4/consumption/ConsumptionAllocations", expand: "consumingChapterArea,consultant" },
    forecasts: { label: "Planning", service: "/odata/v4/admin/ForecastCycles", expand: "exchangeRates" },
    audit: { label: "Audit", service: "/odata/v4/admin/AuditLogs", expand: "" }
  };

  var SUGGESTIONS = {
    suppliers: ["How many suppliers?", "Show Platinum tier", "List OEM suppliers"],
    customers: ["List all customers", "How many active?"],
    orders: ["How many Active POs?", "Total PO value?", "Show Draft orders"],
    invoices: ["Pending invoices?", "Total invoiced?", "Show paid"],
    consumption: ["Total FTE?", "Who is deployed?"],
    forecasts: ["Current cycle?", "Show exchange rates"],
    audit: ["Recent changes?", "Show status changes"]
  };

  var state = { open: false, domain: null, messages: [] };

  // ================================================================
  // CREATE FLOATING UI
  // ================================================================
  function createWidget() {
    var style = document.createElement("style");
    style.textContent = `
      #esp-chat-fab { position:fixed; bottom:24px; right:24px; width:56px; height:56px; border-radius:50%; background:linear-gradient(135deg,#0a6ed1,#1a365d); border:none; cursor:pointer; box-shadow:0 4px 16px rgba(0,0,0,0.3); z-index:99999; display:flex; align-items:center; justify-content:center; transition:transform 0.2s; }
      #esp-chat-fab:hover { transform:scale(1.1); }
      #esp-chat-fab svg { width:28px; height:28px; fill:white; }
      #esp-chat-panel { position:fixed; bottom:90px; right:24px; width:380px; height:520px; background:white; border-radius:12px; box-shadow:0 8px 32px rgba(0,0,0,0.25); z-index:99998; display:none; flex-direction:column; overflow:hidden; font-family:'Segoe UI',Arial,sans-serif; }
      #esp-chat-panel.open { display:flex; }
      #esp-chat-header { background:linear-gradient(135deg,#0a6ed1,#1a365d); color:white; padding:12px 16px; display:flex; align-items:center; justify-content:space-between; }
      #esp-chat-header h4 { margin:0; font-size:14px; font-weight:600; }
      #esp-chat-close { background:none; border:none; color:white; font-size:20px; cursor:pointer; padding:0 4px; }
      #esp-chat-messages { flex:1; overflow-y:auto; padding:12px; }
      .esp-msg { margin-bottom:10px; max-width:85%; padding:8px 12px; border-radius:10px; font-size:12px; line-height:1.4; white-space:pre-wrap; }
      .esp-msg-bot { background:#f0f4f8; color:#1a202c; border-bottom-left-radius:2px; }
      .esp-msg-user { background:#0a6ed1; color:white; margin-left:auto; border-bottom-right-radius:2px; }
      #esp-chat-suggestions { padding:8px 12px; display:flex; flex-wrap:wrap; gap:6px; border-top:1px solid #e2e8f0; max-height:100px; overflow-y:auto; }
      .esp-sug-btn { background:#ebf8ff; border:1px solid #90cdf4; border-radius:14px; padding:4px 10px; font-size:11px; cursor:pointer; color:#2b6cb0; white-space:nowrap; }
      .esp-sug-btn:hover { background:#bee3f8; }
      #esp-chat-input-bar { display:flex; border-top:1px solid #e2e8f0; padding:8px; gap:6px; }
      #esp-chat-input { flex:1; border:1px solid #cbd5e0; border-radius:6px; padding:8px 10px; font-size:12px; outline:none; }
      #esp-chat-input:focus { border-color:#0a6ed1; }
      #esp-chat-send { background:#0a6ed1; border:none; border-radius:6px; color:white; padding:8px 12px; cursor:pointer; font-size:12px; }
    `;
    document.head.appendChild(style);

    // FAB button
    var fab = document.createElement("button");
    fab.id = "esp-chat-fab";
    fab.title = "ESP Assistant";
    fab.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/></svg>';
    fab.onclick = togglePanel;
    document.body.appendChild(fab);

    // Chat panel
    var panel = document.createElement("div");
    panel.id = "esp-chat-panel";
    panel.innerHTML = `
      <div id="esp-chat-header">
        <h4>💬 ESP Assistant</h4>
        <button id="esp-chat-close" onclick="document.getElementById('esp-chat-panel').classList.remove('open')">&times;</button>
      </div>
      <div id="esp-chat-messages"></div>
      <div id="esp-chat-suggestions"></div>
      <div id="esp-chat-input-bar">
        <input id="esp-chat-input" placeholder="Ask a question..." />
        <button id="esp-chat-send">Send</button>
      </div>
    `;
    document.body.appendChild(panel);

    // Events
    document.getElementById("esp-chat-send").onclick = sendMessage;
    document.getElementById("esp-chat-input").addEventListener("keypress", function(e) { if (e.key === "Enter") sendMessage(); });

    // Initial message
    addBot("Hi! I'm your ESP Assistant.\nSelect a topic to get started:");
    showDomainButtons();
  }

  function togglePanel() {
    var panel = document.getElementById("esp-chat-panel");
    panel.classList.toggle("open");
    state.open = panel.classList.contains("open");
  }

  // ================================================================
  // MESSAGES
  // ================================================================
  function addBot(text) {
    var div = document.createElement("div");
    div.className = "esp-msg esp-msg-bot";
    div.textContent = text;
    var container = document.getElementById("esp-chat-messages");
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
  }

  function addUser(text) {
    var div = document.createElement("div");
    div.className = "esp-msg esp-msg-user";
    div.textContent = text;
    var container = document.getElementById("esp-chat-messages");
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
  }

  // ================================================================
  // SUGGESTIONS
  // ================================================================
  function showDomainButtons() {
    var container = document.getElementById("esp-chat-suggestions");
    container.innerHTML = "";
    Object.keys(DOMAINS).forEach(function(key) {
      var btn = document.createElement("button");
      btn.className = "esp-sug-btn";
      btn.textContent = DOMAINS[key].label;
      btn.onclick = function() { selectDomain(key); };
      container.appendChild(btn);
    });
  }

  function showQuestions(domain) {
    var container = document.getElementById("esp-chat-suggestions");
    container.innerHTML = "";
    (SUGGESTIONS[domain] || []).forEach(function(q) {
      var btn = document.createElement("button");
      btn.className = "esp-sug-btn";
      btn.textContent = q;
      btn.onclick = function() { processQuestion(q); };
      container.appendChild(btn);
    });
    // Back button
    var back = document.createElement("button");
    back.className = "esp-sug-btn";
    back.textContent = "← Topics";
    back.style.background = "#fed7d7";
    back.style.borderColor = "#fc8181";
    back.style.color = "#c53030";
    back.onclick = function() { state.domain = null; addBot("Select a topic:"); showDomainButtons(); };
    container.appendChild(back);
  }

  function selectDomain(key) {
    state.domain = key;
    addUser(DOMAINS[key].label);
    addBot("Ask about " + DOMAINS[key].label + ":");
    showQuestions(key);
  }

  // ================================================================
  // SEND & PROCESS
  // ================================================================
  function sendMessage() {
    var input = document.getElementById("esp-chat-input");
    var text = input.value.trim();
    if (!text) return;
    input.value = "";
    processQuestion(text);
  }

  function processQuestion(question) {
    addUser(question);
    if (!state.domain) { addBot("Please select a topic first."); showDomainButtons(); return; }

    var config = DOMAINS[state.domain];
    var url = config.service + (config.expand ? "?$expand=" + config.expand : "");

    fetch(url, { headers: { "Accept": "application/json" } })
      .then(function(r) { return r.json(); })
      .then(function(d) { addBot(generateAnswer(question.toLowerCase(), d.value || [], state.domain)); })
      .catch(function() { addBot("Sorry, couldn't fetch data."); });
  }

  // ================================================================
  // ANSWER ENGINE
  // ================================================================
  function generateAnswer(q, data, domain) {
    var count = data.length;

    if (q.match(/how many|count|total number/)) {
      if (q.match(/active/)) return "Active: " + data.filter(function(r) { return r.status === "Active" || r.isActive === true; }).length + " (of " + count + ")";
      if (q.match(/pending/)) return "Pending: " + data.filter(function(r) { return r.status === "PendingApproval" || r.status === "Pending"; }).length;
      if (q.match(/draft/)) return "Draft: " + data.filter(function(r) { return r.status === "Draft"; }).length;
      return "Total: " + count + " records";
    }

    if (q.match(/total.*value|total.*amount|total.*invoiced/)) {
      var field = domain === "invoices" ? "netValue" : domain === "orders" ? "totalNetValue" : "consumedValue";
      var total = data.reduce(function(s, r) { return s + (Number(r[field]) || 0); }, 0);
      return "Total value: " + total.toLocaleString() + " EUR";
    }

    if (q.match(/total.*fte/)) {
      var fte = data.reduce(function(s, r) { return s + (Number(r.actualFte || r.plannedFte) || 0); }, 0);
      return "Total FTE: " + fte.toFixed(1);
    }

    if (q.match(/platinum/)) return formatList(data.filter(function(r) { return r.tier === "Platinum"; }));
    if (q.match(/gold/)) return formatList(data.filter(function(r) { return r.tier === "Gold"; }));
    if (q.match(/oem/)) return formatList(data.filter(function(r) { return r.isOem === true; }));
    if (q.match(/show.*active|list.*active/)) return formatList(data.filter(function(r) { return r.status === "Active"; }));
    if (q.match(/show.*draft|list.*draft/)) return formatList(data.filter(function(r) { return r.status === "Draft"; }));
    if (q.match(/show.*paid|list.*paid/)) return formatList(data.filter(function(r) { return r.status === "Paid"; }));
    if (q.match(/show.*pending|pending/)) return formatList(data.filter(function(r) { return r.status === "PendingApproval" || r.status === "Pending"; }));
    if (q.match(/current|active.*cycle/)) { var c = data.filter(function(r) { return r.isCurrent; }); return c.length ? "Current: " + c[0].code + " — " + c[0].name : "No current cycle set."; }
    if (q.match(/exchange|rate|fx/)) { var rates = []; data.forEach(function(cy) { (cy.exchangeRates || []).forEach(function(fx) { rates.push(fx.sourceCurrency_code + "/" + fx.targetCurrency_code + " = " + fx.rate); }); }); return rates.length ? "Exchange rates:\n" + rates.join("\n") : "No rates found."; }
    if (q.match(/deployed|consultant|who/)) { var c = []; data.forEach(function(a) { if (a.consultant) c.push(a.consultant.firstName + " " + a.consultant.lastName); }); return c.length ? "Deployed:\n" + c.join("\n") : "No consultants found."; }
    if (q.match(/recent|last/)) return formatList(data.slice(-5).reverse());
    if (q.match(/status.*change/)) return formatList(data.filter(function(r) { return r.action === "StatusChange"; }));

    return count + " records in " + DOMAINS[domain].label + ".\nTry: 'How many active?' or 'Total value?'";
  }

  function formatList(items) {
    if (!items || !items.length) return "No matching records.";
    var lines = items.slice(0, 8).map(function(r) {
      var parts = [];
      if (r.supplierName) parts.push(r.supplierName);
      if (r.customerName) parts.push(r.customerName);
      if (r.poNumber) parts.push(r.poNumber);
      if (r.invoiceNumber) parts.push(r.invoiceNumber);
      if (r.code) parts.push(r.code);
      if (r.supplier && r.supplier.supplierName) parts.push(r.supplier.supplierName);
      if (r.status) parts.push("[" + r.status + "]");
      if (r.action) parts.push("[" + r.action + "]");
      if (r.totalNetValue) parts.push(r.totalNetValue + " EUR");
      if (r.netValue && !r.totalNetValue) parts.push(r.netValue + " EUR");
      if (r.tier) parts.push(r.tier);
      if (r.changedBy) parts.push("by " + r.changedBy);
      return "• " + parts.join(" | ");
    });
    var result = "Found " + items.length + ":\n" + lines.join("\n");
    if (items.length > 8) result += "\n... +" + (items.length - 8) + " more";
    return result;
  }

  // ================================================================
  // INIT
  // ================================================================
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", createWidget);
  } else {
    createWidget();
  }
})();
