const btn = document.getElementById("toggleBtn");
const siteBtn = document.getElementById("siteBtn");
const pickerBtn = document.getElementById("pickerBtn");
const forceBackupBtn = document.getElementById("forceBackupBtn");
const customInput = document.getElementById("customInput");
const addBtn = document.getElementById("addBtn");
const manageBtn = document.getElementById("manageBtn");
const rulesDrawer = document.getElementById("rulesDrawer");
const countEl = document.getElementById("count");

let currentTabId = null;
let currentDomain = "";

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  if (tabs[0]) {
    currentTabId = tabs[0].id;
    if (tabs[0].url && tabs[0].url.startsWith("http")) {
      currentDomain = new URL(tabs[0].url).hostname;
      if (currentDomain.includes("twitch.tv") && forceBackupBtn) {
        forceBackupBtn.style.display = "block";
      }
    } else {
      siteBtn.style.display = "none";
      pickerBtn.style.display = "none";
    }
  }
  refreshState();
});

function refreshState() {
  chrome.storage.local.get(["enabled", "blockedCount", "whitelist", "customDomains", "customSelectors", "forceTwitchBackup"], (res) => {
    const isEnabled = res.enabled !== false;
    const whitelist = res.whitelist || [];
    const customDomains = res.customDomains || [];
    const customSelectors = res.customSelectors || {};

    updateUI(isEnabled);
    updateSiteUI(whitelist.includes(currentDomain));
    updateSwapUI(!!res.forceTwitchBackup && currentDomain.includes("twitch.tv"));
    countEl.textContent = (res.blockedCount || 0).toLocaleString();
    renderRulesDrawer(whitelist, customDomains, customSelectors);
  });
}

function updateSwapUI(isActive) {
  const pill = document.getElementById("swapStatus");
  const text = document.getElementById("swapText");
  if (pill) {
    pill.classList.toggle("active", isActive);
    if (text) text.textContent = "Embed Backup Stream Active";
  }
  if (forceBackupBtn) {
    forceBackupBtn.textContent = isActive ? "Backup Stream: ON" : "Force Backup Stream";
    forceBackupBtn.classList.toggle("whitelisted", isActive);
  }
}

function renderRulesDrawer(whitelist, customDomains, customSelectors) {
  let selectorEntries = [];
  for (const [host, list] of Object.entries(customSelectors)) {
    list.forEach(sel => selectorEntries.push({ host, sel }));
  }

  const totalCount = whitelist.length + customDomains.length + selectorEntries.length;
  manageBtn.textContent = `Manage Rules & Whitelist (${totalCount})`;
  const listContainer = document.getElementById("rulesListContainer") || rulesDrawer; listContainer.innerHTML = "";

  if (totalCount === 0) {
    listContainer.innerHTML = `<div class="empty-msg">No custom rules or whitelisted sites yet.</div>`;
    return;
  }

  if (whitelist.length > 0) {
    listContainer.appendChild(makeTitle("Whitelisted Sites"));
    whitelist.forEach(domain => {
      listContainer.appendChild(makeRow(domain, () => removeRule("whitelist", domain)));
    });
  }

  if (customDomains.length > 0) {
    listContainer.appendChild(makeTitle("Blocked Domains"));
    customDomains.forEach(domain => {
      listContainer.appendChild(makeRow(domain, () => removeRule("domain", domain)));
    });
  }

  if (selectorEntries.length > 0) {
    listContainer.appendChild(makeTitle("Zapped Elements"));
    selectorEntries.forEach(item => {
      const label = item.host === "*" ? item.sel : `${item.host}: ${item.sel}`;
      listContainer.appendChild(makeRow(label, () => removeRule("selector", item.sel, item.host)));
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

if (forceBackupBtn) {
  forceBackupBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "TOGGLE_FORCE_BACKUP" }, (res) => {
      updateSwapUI(res && res.active);
      if (currentTabId) chrome.tabs.reload(currentTabId);
    });
  });
}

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

const updateRulesBtn = document.getElementById("updateRulesBtn");
const updateStatus = document.getElementById("updateStatus");

chrome.storage.local.get(["lastUpdated", "liveDomains"], (res) => {
  if (updateStatus) {
    const count = (res.liveDomains || []).length;
    updateStatus.textContent = count > 0
      ? `Live rules: ${count.toLocaleString()} (Synced ${res.lastUpdated || "today"})`
      : `Filter list: ${res.lastUpdated || "Built-in (25,000 rules)"}`;
  }
});

if (updateRulesBtn) {
  updateRulesBtn.addEventListener("click", () => {
    updateRulesBtn.textContent = "Fetching latest rules...";
    updateRulesBtn.disabled = true;
    chrome.runtime.sendMessage({ type: "CHECK_RULE_UPDATES" }, (res) => {
      updateRulesBtn.disabled = false;
      updateRulesBtn.textContent = "Check for Rule Updates";
      if (res && res.ok && updateStatus) {
        updateStatus.textContent = `Updated: ${res.count.toLocaleString()} live rules (${res.date})`;
        updateStatus.style.color = "#ff69b4";
      } else if (updateStatus) {
        updateStatus.textContent = "Already up to date (using built-in rules)";
      }
    });
  });
}

const exportBtn = document.getElementById("exportRulesBtn");
const importBtn = document.getElementById("importRulesBtn");
const importInput = document.getElementById("importFileInput");

if (exportBtn) {
  exportBtn.addEventListener("click", () => {
    chrome.storage.local.get(["whitelist", "customDomains", "customSelectors"], (res) => {
      const payload = JSON.stringify({
        pinxblock_backup: "v4.0",
        whitelist: res.whitelist || [],
        customDomains: res.customDomains || [],
        customSelectors: res.customSelectors || {}
      }, null, 2);
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "pinxblock-rules-backup.json";
      a.click();
      URL.revokeObjectURL(url);
    });
  });
}

if (importBtn && importInput) {
  importBtn.addEventListener("click", () => importInput.click());
  importInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        chrome.storage.local.set({
          whitelist: Array.isArray(data.whitelist) ? data.whitelist : [],
          customDomains: Array.isArray(data.customDomains) ? data.customDomains : [],
          customSelectors: data.customSelectors && typeof data.customSelectors === "object" ? data.customSelectors : {}
        }, () => {
          refreshState();
          if (currentTabId) chrome.tabs.reload(currentTabId);
        });
      } catch (err) {}
    };
    reader.readAsText(file);
  });
}
