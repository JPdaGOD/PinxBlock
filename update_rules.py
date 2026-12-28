import json
import urllib.request

LIST_URLS = [
    "https://githubusercontent.com",
    "https://yoyo.org"
]

FALLBACK_DOMAINS = [
    "doubleclick.net", "googlesyndication.com", "googleadservices.com",
    "adnxs.com", "amazon-adsystem.com", "taboola.com", "outbrain.com",
    "criteo.com", "pubmatic.com", "rubiconproject.com", "openx.net",
    "scorecardresearch.com", "moatads.com", "casalemedia.com", "adroll.com",
    "media.net", "revcontent.com", "mgid.com", "zedo.com", "bidswitch.net"
]

domains = set(FALLBACK_DOMAINS)
headers = {"User-Agent": "Mozilla/5.0"}

for url in LIST_URLS:
    try:
        print(f"Downloading {url}...")
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=15) as resp:
            for line in resp.read().decode("utf-8", errors="ignore").splitlines():
                line = line.strip()
                if line.startswith(("0.0.0.0 ", "127.0.0.1 ")):
                    parts = line.split()
                    if len(parts) >= 2 and parts[1] not in ("localhost", "0.0.0.0", "127.0.0.1"):
                        domains.add(parts[1].lower())
    except Exception as e:
        print(f"Skipped {url}: {e}")

rules = []
for idx, domain in enumerate(sorted(domains)[:25000], start=1):
    rules.append({
        "id": idx,
        "priority": 1,
        "action": {"type": "block"},
        "condition": {
            "urlFilter": f"||{domain}^",
            "resourceTypes": ["script", "image", "xmlhttprequest", "sub_frame", "media"]
        }
    })

with open("rules.json", "w", encoding="utf-8") as f:
    json.dump(rules, f, indent=2)

print(f"Success! Generated rules.json with {len(rules)} active blocking rules.")
