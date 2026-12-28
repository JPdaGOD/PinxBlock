<p align="center">
  <img src="icon128.png" alt="PinxBlock Logo" width="110">
</p>

<h1 align="center">PinxBlock</h1>

<p align="center">
  <strong>Zero-bloat Manifest V3 Chrome ad blocker with network filtering, live DOM cleanup, and video stream ad patching.</strong>
</p>

---

## Features
- **Engine-Level Network Blocking:** Stops connections to 25,000+ ad servers, trackers, and telemetry domains via `declarativeNetRequest` before any data downloads.
- **Live Cosmetic & DOM Filtering:** Injects CSS at `document_start` and runs a live `MutationObserver` to collapse empty ad containers and dynamically injected banners.
- **Stream & Video Ad Patching:** Strips mid-roll ad segments and player ad placements on YouTube and Twitch while auto-skipping or fast-forwarding video overlays.
- **Toolbar Control & Live Counter:** Includes an instant ON/OFF toggle and real-time blocked request counter in the Chrome toolbar popup.

---

## Installation (Chrome / Edge / Brave)
1. Click **Code** -> **Download ZIP** on this repository (or grab the latest ZIP from **Releases**) and extract the folder to a permanent location on your PC.
2. Open Chrome and navigate to `chrome://extensions/`.
3. Toggle **Developer mode** ON in the top-right corner.
4. Click **Load unpacked** in the top-left and select the extracted `PinxBlock` folder.
5. Click the **Extensions (puzzle) icon** in your Chrome toolbar and pin **PinxBlock**.

---

## Updating Filter Lists (Optional)
To pull the latest ad/tracker domains into `rules.json`, run the included Python script inside the folder and click **Reload** on the extension card in `chrome://extensions/`:

```bash
python update_rules.py
```

---

## License
Code released under the [MIT License](LICENSE). The PinxBlock logo and artwork remain all rights reserved.
