const btn = document.getElementById("toggleBtn");
const siteBtn = document.getElementById("siteBtn");
const pickerBtn = document.getElementById("pickerBtn");
const customInput = document.getElementById("customInput");
const addBtn = document.getElementById("addBtn");
const manageBtn = document.getElementById("manageBtn");
const rulesDrawer = document.getElementById("rulesDrawer");
const rulesList = document.getElementById("rulesList");
const exportBtn = document.getElementById("exportBtn");
const importBtn = document.getElementById("importBtn");
const importFile = document.getElementById("importFile");
const countEl = document.getElementById("count");

let currentTabId = null;
let currentDomain = "";

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  if (tabs[0]) {
    currentTabId = tabs[0].id;
    if (tabs[0].url && tabs[0].url.startsWith("http")) {
      currentDomain = new URL(tabs[0].url).hostname;
    } else {
      siteBtn.style.display = "none";
      pickerBtn.style.display = "none";
    }
  }
  refreshState();
});

function refreshState() {
  chrome.storage.local.get(["enabled", "blockedCount", "whitelist", "customDomains", "customSelectors"], (res) => {
    const isEnabled = res.enabled !== false;
    const whitelist = res.whitelist || [];
    const customDomains = res.customDomains || [];
    const customSelectors = res.customSelectors || {};

    updateUI(isEnabled);
    updateSiteUI(whitelist.includes(currentDomain));
    countEl.textContent = (res.blockedCount || 0).toLocaleString();
    renderRulesDrawer(whitelist, customDomains, customSelectors);
  });
}

function renderRulesDrawer(whitelist, customDomains, customSelectors) {
  let selectorEntries = [];
  for (const [host, list] of Object.entries(customSelectors)) {
    list.forEach(sel => selectorEntries.push({ host, sel }));
  }

  const totalCount = whitelist.length + customDomains.length + selectorEntries.length;
  manageBtn.textContent = `Manage Rules & Whitelist (${totalCount})`;
  rulesList.innerHTML = "";

  if (totalCount === 0) {
    rulesList.innerHTML = `<div class="empty-msg">No custom rules or whitelisted sites yet.</div>`;
    return;
  }

  if (whitelist.length > 0) {
    rulesList.appendChild(makeTitle("Whitelisted Sites"));
    whitelist.forEach(domain => {
      rulesList.appendChild(makeRow(domain, () => removeRule("whitelist", domain)));
    });
  }

  if (customDomains.length > 0) {
    rulesList.appendChild(makeTitle("Blocked Domains"));
    customDomains.forEach(domain => {
      rulesList.appendChild(makeRow(domain, () => removeRule("domain", domain)));
    });
  }

  if (selectorEntries.length > 0) {
    rulesList.appendChild(makeTitle("Zapped Elements"));
    selectorEntries.forEach(item => {
      const label = item.host === "*" ? item.sel : `${item.host}: ${item.sel}`;
      rulesList.appendChild(makeRow(label, () => removeRule("selector", item.sel, item.host)));
    });
  }
}

function makeTitle(text) {
  const div = document.createElement("div");
  div.className = "drawer-title";
  div.textContent = text;
  return div;
}

function makeRow(labelText, onDelete) {
  const row = document.createElement("div");
  row.className = "rule-item";

  const span = document.createElement("span");
  span.className = "rule-text";
  span.textContent = labelText;
  span.title = labelText;

  const del = document.createElement("button");
  del.className = "del-btn";
  del.textContent = "X";
  del.onclick = onDelete;

  row.appendChild(span);
  row.appendChild(del);
  return row;
}

function removeRule(category, value, host = "") {
  chrome.runtime.sendMessage({ type: "REMOVE_RULE", category, value, host }, () => {
    refreshState();
    if (currentTabId) chrome.tabs.reload(currentTabId);
  });
}

manageBtn.addEventListener("click", () => {
  rulesDrawer.classList.toggle("open");
});

exportBtn.addEventListener("click", () => {
  chrome.storage.local.get(["whitelist", "customDomains", "customSelectors"], (res) => {
    const payload = JSON.stringify({
      whitelist: res.whitelist || [],
      customDomains: res.customDomains || [],
      customSelectors: res.customSelectors || {}
    }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "pinxblock-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  });
});

importBtn.addEventListener("click", () => importFile.click());

importFile.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      chrome.runtime.sendMessage({ type: "IMPORT_RULES", data: parsed }, () => {
        refreshState();
        if (currentTabId) chrome.tabs.reload(currentTabId);
      });
    } catch (err) {}
  };
  reader.readAsText(file);
  importFile.value = "";
});

btn.addEventListener("click", () => {
  chrome.storage.local.get(["enabled"], (res) => {
    const nextState = !(res.enabled !== false);
    chrome.runtime.sendMessage({ type: "TOGGLE_STATE", enabled: nextState }, () => {
      updateUI(nextState);
      if (currentTabId) chrome.tabs.reload(currentTabId);
    });
  });
});

siteBtn.addEventListener("click", () => {
  if (!currentDomain) return;
  chrome.runtime.sendMessage({ type: "TOGGLE_SITE", domain: currentDomain }, () => {
    refreshState();
    if (currentTabId) chrome.tabs.reload(currentTabId);
  });
});

pickerBtn.addEventListener("click", () => {
  if (!currentTabId) return;
  chrome.tabs.sendMessage(currentTabId, { type: "START_PICKER" });
  window.close();
});

addBtn.addEventListener("click", () => {
  const val = customInput.value.trim();
  if (!val) return;
  chrome.runtime.sendMessage({ type: "ADD_CUSTOM_RULE", value: val, domain: currentDomain }, () => {
    customInput.value = "";
    refreshState();
    if (currentTabId) chrome.tabs.reload(currentTabId);
  });
});

function updateUI(enabled) {
  btn.textContent = enabled ? "Protection: ON" : "Protection: OFF";
  btn.className = enabled ? "" : "off";
}

function updateSiteUI(isWhitelisted) {
  siteBtn.textContent = isWhitelisted ? `Whitelisted: ${currentDomain}` : `Whitelist: ${currentDomain}`;
  siteBtn.className = isWhitelisted ? "secondary whitelisted" : "secondary";
}

function checkSwapStatus() {
  if (!currentTabId) return;
  chrome.runtime.sendMessage({ type: "GET_SWAP_STATUS", tabId: currentTabId }, (res) => {
    const pill = document.getElementById("swapStatus");
    const text = document.getElementById("swapText");
    if (pill && res && res.active) {
      pill.classList.add("active");
      text.textContent = res.channel ? `Backup Stream: ${res.channel}` : "Backup Stream Active";
    } else if (pill) {
      pill.classList.remove("active");
    }
  });
}
setTimeout(checkSwapStatus, 100);

const forceBackupBtn = document.getElementById("forceBackupBtn");
if (forceBackupBtn) {
  setTimeout(() => {
    if (currentDomain && currentDomain.includes("twitch.tv")) {
      forceBackupBtn.style.display = "block";
    }
  }, 80);

  forceBackupBtn.addEventListener("click", () => {
    if (!currentTabId) return;
    chrome.tabs.sendMessage(currentTabId, { type: "FORCE_BACKUP_STREAM" });
    setTimeout(checkSwapStatus, 400);
  });
}
