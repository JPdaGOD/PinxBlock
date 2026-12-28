let blockedCount = 0;

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ enabled: true, blockedCount: 0, whitelist: [] });
});

if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener(() => {
    blockedCount++;
    chrome.storage.local.set({ blockedCount });
  });
}

async function syncWhitelistRules(whitelist) {
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map(r => r.id);

  const addRules = whitelist.map((domain, index) => ({
    id: 100000 + index,
    priority: 100,
    action: { type: "allow" },
    condition: {
      initiatorDomains: [domain],
      resourceTypes: ["script", "image", "xmlhttprequest", "sub_frame", "media", "main_frame"]
    }
  }));

  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "TOGGLE_STATE") {
    const enable = msg.enabled;
    chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: enable ? ["ruleset_1"] : [],
      disableRulesetIds: enable ? [] : ["ruleset_1"]
    });
    chrome.storage.local.set({ enabled: enable });
    sendResponse({ status: "ok" });
  }

  if (msg.type === "TOGGLE_SITE") {
    chrome.storage.local.get(["whitelist"], async (res) => {
      let whitelist = res.whitelist || [];
      const domain = msg.domain;
      if (whitelist.includes(domain)) {
        whitelist = whitelist.filter(d => d !== domain);
      } else {
        whitelist.push(domain);
      }
      await syncWhitelistRules(whitelist);
      chrome.storage.local.set({ whitelist }, () => sendResponse({ whitelist }));
    });
    return true;
  }
});
