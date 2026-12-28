let pickerActive = false;

function buildUniqueSelector(el) {
  if (el.id) return `#${CSS.escape(el.id)}`;
  const parts = [];
  let curr = el;
  while (curr && curr.nodeType === 1 && curr !== document.body && parts.length < 4) {
    let part = curr.tagName.toLowerCase();
    if (curr.classList.length > 0) {
      const cls = Array.from(curr.classList).slice(0, 2).map(c => `.${CSS.escape(c)}`).join("");
      part += cls;
    }
    parts.unshift(part);
    curr = curr.parentElement;
  }
  return parts.join(" > ");
}

function startElementPicker() {
  if (pickerActive) return;
  pickerActive = true;

  const overlay = document.createElement("div");
  overlay.id = "pinxblock-picker-box";
  Object.assign(overlay.style, {
    position: "fixed",
    pointerEvents: "none",
    border: "2px solid #ff2e93",
    background: "rgba(255, 46, 147, 0.22)",
    zIndex: "2147483647",
    transition: "all 0.05s ease"
  });
  document.documentElement.appendChild(overlay);

  let targetEl = null;

  function onMove(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || el === overlay || el === document.body || el === document.documentElement) return;
    targetEl = el;
    const rect = el.getBoundingClientRect();
    overlay.style.top = `${rect.top}px`;
    overlay.style.left = `${rect.left}px`;
    overlay.style.width = `${rect.width}px`;
    overlay.style.height = `${rect.height}px`;
  }

  function cleanup() {
    pickerActive = false;
    overlay.remove();
    document.removeEventListener("mousemove", onMove, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("keydown", onKey, true);
  }

  function onClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (targetEl) {
      const selector = buildUniqueSelector(targetEl);
      targetEl.remove();
      chrome.runtime.sendMessage({
        type: "ADD_CUSTOM_RULE",
        value: selector,
        domain: window.location.hostname
      });
    }
    cleanup();
  }

  function onKey(e) {
    if (e.key === "Escape") cleanup();
  }

  document.addEventListener("mousemove", onMove, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKey, true);
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "START_PICKER") startElementPicker();
});

chrome.storage.local.get(["enabled", "whitelist", "customSelectors"], (res) => {
  if (res.enabled === false) return;
  const host = window.location.hostname;
  if ((res.whitelist || []).includes(host)) return;

  const script = document.createElement("script");
  script.src = chrome.runtime.getURL("inject.js");
  script.onload = () => script.remove();
  (document.head || document.documentElement).appendChild(script);

  const siteSelectors = (res.customSelectors && res.customSelectors[host]) || [];
  const globalSelectors = (res.customSelectors && res.customSelectors["*"]) || [];

  const AD_SELECTORS = [
    "ins.adsbygoogle",
    "[id^='google_ads_iframe']",
    "[id^='div-gpt-ad']",
    "[data-ad-slot]",
    ".ytp-ad-module",
    ".ytp-ad-overlay-container",
    "ytd-ad-slot-renderer",
    "ytd-promoted-sparkles-web-renderer",
    "[aria-label='Sponsored']",
    ...siteSelectors,
    ...globalSelectors
  ];

  function purgeAds() {
    AD_SELECTORS.forEach(selector => {
      try {
        document.querySelectorAll(selector).forEach(el => el.remove());
      } catch (e) {}
    });

    const skipBtn = document.querySelector(".ytp-ad-skip-button, .ytp-ad-skip-button-modern, [class*='skip-ad']");
    if (skipBtn) skipBtn.click();

    const adShowing = document.querySelector(".ad-showing, .ad-interrupting");
    if (adShowing) {
      const video = document.querySelector("video");
      if (video && isFinite(video.duration)) {
        video.muted = true;
        video.playbackRate = 16;
        video.currentTime = video.duration - 0.1;
      }
    }
  }

  const observer = new MutationObserver(() => purgeAds());
  if (document.documentElement) {
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
  window.addEventListener("DOMContentLoaded", purgeAds);
});

window.addEventListener("message", (event) => {
  if (event.source !== window || !event.data || event.data.source !== "PINXBLOCK_STREAM_STATUS") return;
  chrome.runtime.sendMessage({
    type: "STREAM_SWAP_STATUS",
    active: event.data.active,
    channel: event.data.channel
  });
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "FORCE_BACKUP_STREAM") {
    window.postMessage({ source: "PINXBLOCK_FORCE_BACKUP" }, "*");
  }
});

setInterval(() => {
  if (document.body && getComputedStyle(document.body).overflow === "hidden") {
    const hasModal = document.querySelector("[class*='adblock'], [id*='adblock'], [class*='cookie'], [id*='onetrust']");
    if (hasModal) {
      document.body.style.setProperty("overflow", "auto", "important");
      document.documentElement.style.setProperty("overflow", "auto", "important");
    }
  }
}, 1500);
