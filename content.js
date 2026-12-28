chrome.storage.local.get(["enabled"], (res) => {
  if (res.enabled === false) return;

  // Inject stream patcher into page main world
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('inject.js');
  script.onload = () => script.remove();
  (document.head || document.documentElement).appendChild(script);

  const AD_SELECTORS = [
    'ins.adsbygoogle',
    '[id^="google_ads_iframe"]',
    '[id^="div-gpt-ad"]',
    '[data-ad-slot]',
    '.ytp-ad-module',
    '.ytp-ad-overlay-container',
    'ytd-ad-slot-renderer',
    'ytd-promoted-sparkles-web-renderer',
    '[aria-label="Sponsored"]'
  ];

  function purgeAds() {
    AD_SELECTORS.forEach(selector => {
      document.querySelectorAll(selector).forEach(el => el.remove());
    });

    // Click skip button if present
    const skipBtn = document.querySelector('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, [class*="skip-ad"]');
    if (skipBtn) skipBtn.click();

    // Fast-forward & mute any video ad currently playing
    const adShowing = document.querySelector('.ad-showing, .ad-interrupting');
    if (adShowing) {
      const video = document.querySelector('video');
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
  window.addEventListener('DOMContentLoaded', purgeAds);
});
