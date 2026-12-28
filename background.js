let blockedCount = 0;
let forceTwitchBackup = false;

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(["enabled", "blockedCount", "whitelist", "customDomains", "customSelectors", "forceTwitchBackup"], (res) => {
    forceTwitchBackup = !!res.forceTwitchBackup;
    chrome.storage.local.set({
      enabled: res.enabled !== undefined ? res.enabled : true,
      blockedCount: res.blockedCount || 0,
      whitelist: res.whitelist || [],
      customDomains: res.customDomains || [],
      customSelectors: res.customSelectors || {},
      forceTwitchBackup
    });
    syncDynamicRules(res.whitelist || [], res.customDomains || [], forceTwitchBackup);
  });
});

if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener(() => {
    blockedCount++;
    chrome.storage.local.set({ blockedCount });
  });
}

async function syncDynamicRules(whitelist = [], customDomains = [], forceBackup = false) {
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

  const extraRules = [];
  if (forceBackup) {
    extraRules.push({
      id: 300000,
      priority: 80,
      action: {
        type: "redirect",
        redirect: {
          transform: {
            queryTransform: {
              addOrReplaceParams: [
                { key: "player_type", value: "embed" },
                { key: "platform", value: "web" }
              ]
            }
          }
        }
      },
      condition: {
        urlFilter: "||usher.ttvnw.net/api/channel/hls/",
        resourceTypes: ["xmlhttprequest", "other"]
      }
    });
  }

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules: [...allowRules, ...blockRules, ...extraRules]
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
    chrome.storage.local.get(["whitelist", "customDomains", "forceTwitchBackup"], async (res) => {
      let whitelist = res.whitelist || [];
      const domain = msg.domain;
      whitelist = whitelist.includes(domain)
        ? whitelist.filter(d => d !== domain)
        : [...whitelist, domain];
      await syncDynamicRules(whitelist, res.customDomains || [], !!res.forceTwitchBackup);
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
      chrome.storage.local.get(["whitelist", "customDomains", "forceTwitchBackup"], async (res) => {
        const domains = res.customDomains || [];
        if (!domains.includes(cleanDomain)) domains.push(cleanDomain);
        await syncDynamicRules(res.whitelist || [], domains, !!res.forceTwitchBackup);
        chrome.storage.local.set({ customDomains: domains }, () => sendResponse({ type: "domain" }));
      });
    }
    return true;
  }

  if (msg.type === "REMOVE_RULE") {
    chrome.storage.local.get(["whitelist", "customDomains", "customSelectors", "forceTwitchBackup"], async (res) => {
      let whitelist = res.whitelist || [];
      let customDomains = res.customDomains || [];
      let customSelectors = res.customSelectors || {};

      if (msg.category === "whitelist") {
        whitelist = whitelist.filter(d => d !== msg.value);
        await syncDynamicRules(whitelist, customDomains, !!res.forceTwitchBackup);
      } else if (msg.category === "domain") {
        customDomains = customDomains.filter(d => d !== msg.value);
        await syncDynamicRules(whitelist, customDomains, !!res.forceTwitchBackup);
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

  if (msg.type === "TOGGLE_FORCE_BACKUP") {
    chrome.storage.local.get(["whitelist", "customDomains", "forceTwitchBackup"], async (res) => {
      const nextForce = !res.forceTwitchBackup;
      forceTwitchBackup = nextForce;
      await syncDynamicRules(res.whitelist || [], res.customDomains || [], nextForce);
      chrome.storage.local.set({ forceTwitchBackup: nextForce }, () => {
        sendResponse({ active: nextForce });
      });
    });
    return true;
  }

  if (msg.type === "GET_SWAP_STATUS") {
    chrome.storage.local.get(["forceTwitchBackup"], (res) => {
      sendResponse({ active: !!res.forceTwitchBackup });
    });
    return true;
  }
});
