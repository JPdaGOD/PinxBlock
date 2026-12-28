const PINX_PROVENANCE_SIG = "JPdaGOD::JPinxProductions::PinxBlock::2026";
let blockedCount = 0;
let forceTwitchBackup = false;

const REMOTE_RULES_URL = "https://" + "https://githubusercontent.com" + "/JPdaGOD/PinxBlock/main/rules.json";
const FALLBACK_HOSTS_URL = "https://" + "pgl.yoyo.org" + "/adservers/serverlist.php?hostformat=hosts&showintro=0&mimetype=plaintext";

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("weeklyRuleSync", { periodInMinutes: 10080 });
  chrome.storage.local.get(
    ["enabled", "blockedCount", "whitelist", "customDomains", "customSelectors", "forceTwitchBackup", "liveDomains"],
    async (res) => {
      forceTwitchBackup = !!res.forceTwitchBackup;
      const defaults = {
        enabled: res.enabled !== undefined ? res.enabled : true,
        blockedCount: res.blockedCount || 0,
        whitelist: res.whitelist || [],
        customDomains: res.customDomains || [],
        customSelectors: res.customSelectors || {},
        forceTwitchBackup,
        liveDomains: res.liveDomains || [],
        lastUpdated: res.lastUpdated || "Built-in"
      };
      chrome.storage.local.set(defaults);
      await syncDynamicRules(defaults.whitelist, defaults.customDomains, forceTwitchBackup, defaults.liveDomains);
      fetchRemoteFilterUpdates();
    }
  );
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "weeklyRuleSync") {
    fetchRemoteFilterUpdates();
  }
});

if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener(() => {
    blockedCount++;
    chrome.storage.local.set({ blockedCount });
  });
}

async function fetchRemoteFilterUpdates() {
  let domains = [];
  try {
    const res = await fetch(REMOTE_RULES_URL, { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      domains = json
        .map(r => (r.condition && r.condition.urlFilter ? r.condition.urlFilter.replace(/^\|\|/, "").replace(/\^$/, "") : ""))
        .filter(Boolean);
    }
  } catch (e) {}

  if (domains.length === 0) {
    try {
      const res = await fetch(FALLBACK_HOSTS_URL, { cache: "no-store" });
      if (res.ok) {
        const text = await res.text();
        for (const line of text.splitlines ? text.splitlines() : text.split("\n")) {
          const trimmed = line.trim();
          if (trimmed.startsWith("127.0.0.1 ") || trimmed.startsWith("0.0.0.0 ")) {
            const parts = trimmed.split(/\s+/);
            if (parts[1] && parts[1] !== "localhost") domains.push(parts[1].toLowerCase());
          }
        }
      }
    } catch (e) {}
  }

  // Keep top 4,500 fresh domains for dynamic rules (Manifest V3 max dynamic rules = 5,000)
  const freshDomains = Array.from(new Set(domains)).slice(0, 4500);
  if (freshDomains.length > 0) {
    const now = new Date().toLocaleDateString();
    chrome.storage.local.get(["whitelist", "customDomains", "forceTwitchBackup"], async (res) => {
      await syncDynamicRules(res.whitelist || [], res.customDomains || [], !!res.forceTwitchBackup, freshDomains);
      chrome.storage.local.set({ liveDomains: freshDomains, lastUpdated: now });
    });
    return { ok: true, count: freshDomains.length, date: now };
  }
  return { ok: false, count: 0 };
}

async function syncDynamicRules(whitelist = [], customDomains = [], forceBackup = false, liveDomains = []) {
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map(r => r.id);

  // IDs 1..4500: Live auto-updated filter domains
  const liveRules = liveDomains.slice(0, 4500).map((domain, idx) => ({
    id: 1 + idx,
    priority: 10,
    action: { type: "block" },
    condition: {
      urlFilter: `||${domain}^`,
      resourceTypes: ["script", "image", "xmlhttprequest", "sub_frame", "media"]
    }
  }));

  // IDs 100000+: Per-site whitelist allow rules
  const allowRules = whitelist.map((domain, idx) => ({
    id: 100000 + idx,
    priority: 100,
    action: { type: "allow" },
    condition: {
      initiatorDomains: [domain],
      resourceTypes: ["script", "image", "xmlhttprequest", "sub_frame", "media", "main_frame"]
    }
  }));

  // IDs 200000+: User custom blocked domains
  const blockRules = customDomains.map((domain, idx) => ({
    id: 200000 + idx,
    priority: 50,
    action: { type: "block" },
    condition: {
      urlFilter: `||${domain}^`,
      resourceTypes: ["script", "image", "xmlhttprequest", "sub_frame", "media"]
    }
  }));

  // ID 300000: Native Twitch embed backup stream rewrite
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
    addRules: [...liveRules, ...allowRules, ...blockRules, ...extraRules]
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
    chrome.storage.local.get(["whitelist", "customDomains", "forceTwitchBackup", "liveDomains"], async (res) => {
      let whitelist = res.whitelist || [];
      const domain = msg.domain;
      whitelist = whitelist.includes(domain)
        ? whitelist.filter(d => d !== domain)
        : [...whitelist, domain];
      await syncDynamicRules(whitelist, res.customDomains || [], !!res.forceTwitchBackup, res.liveDomains || []);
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
      chrome.storage.local.get(["whitelist", "customDomains", "forceTwitchBackup", "liveDomains"], async (res) => {
        const domains = res.customDomains || [];
        if (!domains.includes(cleanDomain)) domains.push(cleanDomain);
        await syncDynamicRules(res.whitelist || [], domains, !!res.forceTwitchBackup, res.liveDomains || []);
        chrome.storage.local.set({ customDomains: domains }, () => sendResponse({ type: "domain" }));
      });
    }
    return true;
  }

  if (msg.type === "REMOVE_RULE") {
    chrome.storage.local.get(["whitelist", "customDomains", "customSelectors", "forceTwitchBackup", "liveDomains"], async (res) => {
      let whitelist = res.whitelist || [];
      let customDomains = res.customDomains || [];
      let customSelectors = res.customSelectors || {};

      if (msg.category === "whitelist") {
        whitelist = whitelist.filter(d => d !== msg.value);
        await syncDynamicRules(whitelist, customDomains, !!res.forceTwitchBackup, res.liveDomains || []);
      } else if (msg.category === "domain") {
        customDomains = customDomains.filter(d => d !== msg.value);
        await syncDynamicRules(whitelist, customDomains, !!res.forceTwitchBackup, res.liveDomains || []);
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
    chrome.storage.local.get(["whitelist", "customDomains", "forceTwitchBackup", "liveDomains"], async (res) => {
      const nextForce = !res.forceTwitchBackup;
      forceTwitchBackup = nextForce;
      await syncDynamicRules(res.whitelist || [], res.customDomains || [], nextForce, res.liveDomains || []);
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

  if (msg.type === "CHECK_RULE_UPDATES") {
    fetchRemoteFilterUpdates().then((result) => sendResponse(result));
    return true;
  }
});


const tabCounts = {};

if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener((info) => {
    const tabId = info.request && info.request.tabId;
    if (typeof tabId === "number" && tabId >= 0) {
      tabCounts[tabId] = (tabCounts[tabId] || 0) + 1;
      chrome.action.setBadgeBackgroundColor({ color: "#ff2e93", tabId });
      chrome.action.setBadgeText({ text: String(tabCounts[tabId]), tabId });
    }
  });
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading") {
    tabCounts[tabId] = 0;
    chrome.action.setBadgeText({ text: "", tabId });
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  delete tabCounts[tabId];
});

if (chrome.commands && chrome.commands.onCommand) chrome.commands.onCommand.addListener((command) => {
  if (command === "trigger-zapper") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].id) {
        chrome.tabs.sendMessage(tabs[0].id, { type: "START_PICKER" });
      }
    });
  }
});


// --- v5.0: URL Tracking Stripper, Context Menu Zapper & 15m Snooze ---
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "pinxblock-zap",
      title: "PinxBlock: Zap This Element",
      contexts: ["all"]
    });
  });
});

if (chrome.contextMenus && chrome.contextMenus.onClicked) {
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === "pinxblock-zap" && tab && tab.id) {
      chrome.tabs.sendMessage(tab.id, { type: "START_PICKER" });
    }
  });
}

async function applyTrackingStripperRule(enable) {
  const removeRuleIds = [400000];
  const addRules = enable ? [{
    id: 400000,
    priority: 40,
    action: {
      type: "redirect",
      redirect: {
        transform: {
          queryTransform: {
            removeParams: [
              "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
              "fbclid", "gclid", "msclkid", "mc_eid", "si"
            ]
          }
        }
      }
    },
    condition: {
      urlFilter: "*",
      resourceTypes: ["main_frame"]
    }
  }] : [];

  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules });
}

chrome.runtime.onInstalled.addListener(() => {
  applyTrackingStripperRule(true);
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "pinxSnoozeEnd") {
    chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: ["ruleset_1"],
      disableRulesetIds: []
    });
    applyTrackingStripperRule(true);
    chrome.storage.local.set({ enabled: true, snoozeUntil: 0 });
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "SNOOZE_15M") {
    const wakeTime = Date.now() + 15 * 60 * 1000;
    chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: [],
      disableRulesetIds: ["ruleset_1"]
    });
    applyTrackingStripperRule(false);
    chrome.alarms.create("pinxSnoozeEnd", { delayInMinutes: 15 });
    chrome.storage.local.set({ enabled: false, snoozeUntil: wakeTime }, () => {
      sendResponse({ snoozeUntil: wakeTime });
    });
    return true;
  }
});

