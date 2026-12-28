<p align="center"><img src="icon128.png" alt="PinxBlock Logo" width="110"></p>
<h1 align="center">PinxBlock</h1>
<p align="center"><img src="https://shields.io" alt="Version v3.1"> <img src="https://shields.io" alt="Manifest V3"> <img src="https://shields.io" alt="MIT License"></p>
<p align="center"><strong>Manifest V3 Chrome ad blocker with auto-syncing network rules, DOM cleanup, element zapper, and Twitch/YouTube stream patching.</strong></p>

## Features
- **Auto-Syncing Network Rules:** Blocks 25,000+ ad and tracker domains and automatically refreshes filter lists weekly in the background (or anytime via **Check for Rule Updates**).
- **Twitch Web Worker Stream Swapper:** Intercepts HLS playlists inside Twitch playback workers to strip stitched ad segments and swap in a clean embed stream, complete with a live popup status indicator and manual **Force Backup Stream** toggle.
- **YouTube Ad Patching:** Strips player ad placements and skips video overlays automatically.
- **Toolbar Badge & Controls:** Shows live blocked counts on the toolbar icon, global ON/OFF toggle, and per-site whitelisting.
- **Element Picker:** Click **Zap Element on Page** to hover and remove any banner or popup permanently.
- **Rules & Whitelist Drawer:** View and delete whitelisted sites, blocked domains, and zapped elements directly from the popup.

## Installation
1. Download the latest ZIP from **Releases** (or click **Code -> Download ZIP**) and extract it.
2. Open chrome://extensions/ and toggle **Developer mode** ON in the top-right corner.
3. Click **Load unpacked** and select the extracted PinxBlock folder.
4. Pin **PinxBlock** to your Chrome toolbar.

## Enabling in Incognito Mode
1. Go to chrome://extensions/ and click **Details** on the PinxBlock card.
2. Toggle **Allow in Incognito** ON (all rules, whitelists, and zapped elements carry over automatically).

## Changelog
- **v3.1:** Hooked Twitch HLS Web Workers to swap stitched ad segments with a clean embed stream.
- **v3.0:** Added weekly background filter list auto-sync, **Check for Rule Updates** button, and embedded provenance signature.
- **v2.7:** Added live Twitch Backup Stream status pill and manual **Force Backup Stream** button in popup.
- **v2.4:** Added live pink toolbar badge counter.
- **v2.3:** Added interactive Element Picker (**Zap Element on Page**) and **Manage Rules & Whitelist** drawer.

## License
Code released under the MIT License. PinxBlock artwork remains all rights reserved.
