<p align="center"><img src="repo-promo.jpg" alt="PinxBlock Banner" width="100%"></p>
<p align="center"><img src="https://img.shields.io/badge/version-v5.1-ff2e93?style=for-the-badge" alt="Version v5.1"> <img src="https://img.shields.io/badge/manifest-v3-2b2b35?style=for-the-badge" alt="Manifest V3"> <img src="https://img.shields.io/badge/license-MIT-ff2e93?style=for-the-badge" alt="MIT License"></p>
<p align="center"><strong>Manifest V3 Chrome ad blocker with auto-syncing network rules, YouTube enforcement defuser & SponsorBlock skipper, Twitch stream patching & bonus farming, URL tracker stripping, and instant element zapping.</strong></p>

## Features
- **Auto-Syncing Network Rules:** Blocks 25,000+ ad and tracker domains and refreshes filter lists weekly in the background (or anytime via **Check for Rule Updates**).
- **YouTube Enforcement Defuser & SponsorBlock Skipper:** Removes YouTube anti-adblock popup walls automatically, resumes playback, skips baked-in creator sponsorships and intros via SponsorBlock, and strips player ads.
- **Twitch Web Worker Stream Swapper & Bonus Farmer:** Swaps stitched mid-roll ads for a clean embed stream, includes a manual **Force Backup Stream** toggle, and auto-claims Twitch Channel Points bonus chests.
- **URL Tracking Parameter Stripper:** Removes `utm_*`, `fbclid`, `gclid`, and `si` tracking parameters before pages load.
- **Anti-Adblock & Cookie Wall Defuser:** Spoofs common adblock detection variables, hides GDPR cookie consent modals, and restores page scrolling.
- **Element Picker (`Alt+Z` & Right-Click Menu):** Press `Alt+Z` or right-click any element and choose **PinxBlock: Zap This Element** to wipe it permanently.
- **15-Minute Snooze & Per-Tab Badge:** Temporarily pause protection for 15 minutes with automatic resume, view per-tab blocked counts on the toolbar badge, and export/import rules as JSON.

## Installation
1. Download the latest ZIP from **Releases** (or click **Code -> Download ZIP**) and extract it.
2. Open chrome://extensions/ and toggle **Developer mode** ON in the top-right corner.
3. Click **Load unpacked** and select the extracted PinxBlock folder.
4. Pin **PinxBlock** to your Chrome toolbar.

## Enabling in Incognito Mode
1. Go to chrome://extensions/ and click **Details** on the PinxBlock card.
2. Toggle **Allow in Incognito** ON (all rules, whitelists, and zapped elements carry over automatically).

## Changelog
- **v5.1:** Added YouTube anti-adblock enforcement wall defuser and automatic playback resume.
- **v5.0:** Added YouTube SponsorBlock skipper, Twitch Channel Points auto-collector, URL tracking stripper, right-click **Zap This Element** menu, and **Snooze 15m** timer.
- **v4.0:** Added Anti-Adblock Wall Defuser, Cookie Consent Banner Killer, `Alt+Z` hotkey, per-tab toolbar badge counter, and JSON rules export/import.
- **v3.1:** Hooked Twitch HLS Web Workers to swap stitched ad segments with a clean embed stream.
- **v3.0:** Added weekly background filter list auto-sync and **Check for Rule Updates** button.

## License
Code released under the MIT License. PinxBlock artwork remains all rights reserved.
