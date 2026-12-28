let blockedCount = 0;
const tabCounts = {};

chrome.runtime.onInstalled.addListener(() => {
  chrome.action.setBadgeBackgroundColor({ color: "#ff2e93" });
  chrome.action.setBadgeTextColor({ color: "#ffffff" });
  chrome.storage.local.get(["enabled", "blockedCount", "whitelist", "customDomains", "customSelectors"], (res) => {
    chrome.storage.local.set({
      enabled: res.enabled !== undefined ? res.enabled : true,
      blockedCount: res.blockedCount || 0,
      whitelist: res.whitelist || [],
      customDomains: res.customDomains || [],
      customSelectors: res.customSelectors || {}
    });
  });
});

function updateTabBadge(tabId) {
  if (!tabId || tabId < 0) return;
  const count = tabCounts[tabId] || 0;
  chrome.action.setBadgeBackgroundColor({ color: "#ff2e93", tabId });
  chrome.action.setBadgeText({ text: count > 0 ? String(count) : "", tabId });
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading") {
    tabCounts[tabId] = 0;
    updateTabBadge(tabId);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  delete tabCounts[tabId];
});

if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener((info) => {
    blockedCount++;
    chrome.storage.local.set({ blockedCount });
    const tabId = info.request && info.request.tabId;
    if (tabId && tabId > 0) {
      tabCounts[tabId] = (tabCounts[tabId] || 0) + 1;
      updateTabBadge(tabId);
    }
  });
}

async function syncDynamicRules(whitelist = [], customDomains = []) {
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map(r => r.id);

  const allowRules = whitelist.map((domain, idx) => ({
    id: 100000 + idx,
    priority: 100,
    action: { type: "allow" },
    condition: {
      initiatorDomains: [domain],
      resourceTypes: ["script", "image", "xmlhttprequest", "sub_frame", "media", "main_frame"]
    }
  }));

  const blockRules = customDomains.map((domain, idx) => ({
    id: 200000 + idx,
    priority: 50,
    action: { type: "block" },
    condition: {
      urlFilter: `||${domain}^`,
      resourceTypes: ["script", "image", "xmlhttprequest", "sub_frame", "media"]
    }
  }));

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules: [...allowRules, ...blockRules]
  });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "TOGGLE_STATE") {
    const enable = msg.enabled;
    chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: enable ? ["ruleset_1"] : [],
      disableRulesetIds: enable ? [] : ["ruleset_1"]
    });
    chrome.storage.local.set({ enabled: enable }, () => sendResponse({ status: "ok" }));
    return true;
  }

  if (msg.type === "TOGGLE_SITE") {
    chrome.storage.local.get(["whitelist", "customDomains"], async (res) => {
      let whitelist = res.whitelist || [];
      const domain = msg.domain;
      whitelist = whitelist.includes(domain)
        ? whitelist.filter(d => d !== domain)
        : [...whitelist, domain];
      await syncDynamicRules(whitelist, res.customDomains || []);
      chrome.storage.local.set({ whitelist }, () => sendResponse({ whitelist }));
    });
    return true;
  }

  if (msg.type === "ADD_CUSTOM_RULE") {
    const raw = (msg.value || "").trim();
    if (!raw) return;

    const isSelector = /^[.#\[]/.test(raw) || /[\s:>]/.test(raw);
    if (isSelector) {
      chrome.storage.local.get(["customSelectors"], (res) => {
        const all = res.customSelectors || {};
        const host = msg.domain || "*";
        const list = all[host] || [];
        if (!list.includes(raw)) list.push(raw);
        all[host] = list;
        chrome.storage.local.set({ customSelectors: all }, () => sendResponse({ type: "selector" }));
      });
    } else {
      const cleanDomain = raw.replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
      chrome.storage.local.get(["whitelist", "customDomains"], async (res) => {
        const domains = res.customDomains || [];
        if (!domains.includes(cleanDomain)) domains.push(cleanDomain);
        await syncDynamicRules(res.whitelist || [], domains);
        chrome.storage.local.set({ customDomains: domains }, () => sendResponse({ type: "domain" }));
      });
    }
    return true;
  }

  if (msg.type === "REMOVE_RULE") {
    chrome.storage.local.get(["whitelist", "customDomains", "customSelectors"], async (res) => {
      let whitelist = res.whitelist || [];
      let customDomains = res.customDomains || [];
      let customSelectors = res.customSelectors || {};

      if (msg.category === "whitelist") {
        whitelist = whitelist.filter(d => d !== msg.value);
        await syncDynamicRules(whitelist, customDomains);
      } else if (msg.category === "domain") {
        customDomains = customDomains.filter(d => d !== msg.value);
        await syncDynamicRules(whitelist, customDomains);
      } else if (msg.category === "selector") {
        const host = msg.host;
        if (customSelectors[host]) {
          customSelectors[host] = customSelectors[host].filter(s => s !== msg.value);
          if (customSelectors[host].length === 0) delete customSelectors[host];
        }
      }

      chrome.storage.local.set({ whitelist, customDomains, customSelectors }, () => {
        sendResponse({ whitelist, customDomains, customSelectors });
      });
    });
    return true;
  }

  if (msg.type === "IMPORT_RULES") {
    const data = msg.data || {};
    const whitelist = Array.isArray(data.whitelist) ? data.whitelist : [];
    const customDomains = Array.isArray(data.customDomains) ? data.customDomains : [];
    const customSelectors = (data.customSelectors && typeof data.customSelectors === "object") ? data.customSelectors : {};

    syncDynamicRules(whitelist, customDomains).then(() => {
      chrome.storage.local.set({ whitelist, customDomains, customSelectors }, () => {
        sendResponse({ status: "imported" });
      });
    });
    return true;
  }
});

const activeSwapTabs = {};

chrome.tabs.onRemoved.addListener((tabId) => {
  delete activeSwapTabs[tabId];
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "STREAM_SWAP_STATUS" && sender.tab) {
    activeSwapTabs[sender.tab.id] = {
      active: !!msg.active,
      channel: msg.channel || ""
    };
  }
  if (msg.type === "GET_SWAP_STATUS") {
    sendResponse(activeSwapTabs[msg.tabId] || { active: false, channel: "" });
    return true;
  }
});
