let blockedCount = 0;

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ enabled: true, blockedCount: 0 });
});

if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener(() => {
    blockedCount++;
    chrome.storage.local.set({ blockedCount });
  });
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
});
