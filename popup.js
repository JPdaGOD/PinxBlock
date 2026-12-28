const btn = document.getElementById("toggleBtn");
const siteBtn = document.getElementById("siteBtn");
const countEl = document.getElementById("count");
let currentDomain = "";

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  if (tabs[0] && tabs[0].url && tabs[0].url.startsWith("http")) {
    currentDomain = new URL(tabs[0].url).hostname;
  } else {
    siteBtn.style.display = "none";
  }

  chrome.storage.local.get(["enabled", "blockedCount", "whitelist"], (res) => {
    const isEnabled = res.enabled !== false;
    const whitelist = res.whitelist || [];
    updateUI(isEnabled);
    updateSiteUI(whitelist.includes(currentDomain));
    countEl.textContent = (res.blockedCount || 0).toLocaleString();
  });
});

btn.addEventListener("click", () => {
  chrome.storage.local.get(["enabled"], (res) => {
    const nextState = !(res.enabled !== false);
    chrome.runtime.sendMessage({ type: "TOGGLE_STATE", enabled: nextState }, () => {
      updateUI(nextState);
      chrome.tabs.reload();
    });
  });
});

siteBtn.addEventListener("click", () => {
  if (!currentDomain) return;
  chrome.runtime.sendMessage({ type: "TOGGLE_SITE", domain: currentDomain }, (res) => {
    updateSiteUI(res.whitelist.includes(currentDomain));
    chrome.tabs.reload();
  });
});

function updateUI(enabled) {
  btn.textContent = enabled ? "Protection: ON" : "Protection: OFF";
  btn.className = enabled ? "" : "off";
}

function updateSiteUI(isWhitelisted) {
  siteBtn.textContent = isWhitelisted ? `Whitelisted: ${currentDomain}` : `Whitelist: ${currentDomain}`;
  siteBtn.className = isWhitelisted ? "site-btn whitelisted" : "site-btn";
}
