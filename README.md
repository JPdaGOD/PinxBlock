<p align="center"><img src="icon128.png" alt="PinxBlock Logo" width="110"></p>
<h1 align="center">PinxBlock</h1>
<p align="center"><strong>Manifest V3 Chrome ad blocker with network rules, DOM cleanup, element zapper, and stream patching.</strong></p>

## Features
- **Network Blocking:** Blocks 25,000+ ad and tracker domains via declarativeNetRequest.
- **Video Patching:** Strips YouTube and Twitch mid-roll ad segments and skips overlays.
- **Toolbar Badge:** Shows live blocked request counts per tab directly on the icon.
- **Element Picker:** Click Zap Element on Page to hover and remove any banner permanently.
- **Rules Drawer:** View, delete, export, or import whitelisted sites and custom rules.
- **Auto Updates:** Weekly GitHub Action refreshes rules.json automatically.

## Install
1. Download the latest ZIP from Releases (or Code -> Download ZIP) and extract it.
2. Open chrome://extensions/ and turn on Developer mode.
3. Click Load unpacked and select the extracted PinxBlock folder.

## Updating Filter Lists
Run `python update_rules.py` inside the folder and click Reload in chrome://extensions/.

## License
Code released under the MIT License. PinxBlock artwork remains all rights reserved.
