const btn = document.getElementById("toggleBtn");
const countEl = document.getElementById("count");

chrome.storage.local.get(["enabled", "blockedCount"], (res) => {
  const isEnabled = res.enabled !== false;
  updateUI(isEnabled);
  countEl.textContent = (res.blockedCount || 0).toLocaleString();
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

function updateUI(enabled) {
  btn.textContent = enabled ? "Protection: ON" : "Protection: OFF";
  btn.className = enabled ? "" : "off";
}
