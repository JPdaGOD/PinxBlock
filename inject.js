window.canRunAds = true;
window.isAdBlockActive = false;
window.adblockEnabled = false;
(function() {
  // 1. Strip YouTube player ad placements from JSON responses
  const origParse = JSON.parse;
  JSON.parse = function(text, reviver) {
    const data = origParse.apply(this, arguments);
    if (data && typeof data === 'object') {
      if (data.adPlacements) data.adPlacements = [];
      if (data.playerAds) data.playerAds = [];
      if (data.adSlots) data.adSlots = [];
    }
    return data;
  };

  // 2. Twitch Web Worker HLS Ad-Block & Backup Stream Swapper
  if (window.location.hostname.includes('twitch.tv')) {
    const workerPatch = `
      (function() {
        const GQL_URL = 'https://' + 'gql.twitch.tv' + '/gql';
        const CLIENT_ID = 'kimne78kx3ncx6brgo4mv6wki5h1ko';
        let currentChannel = null;
        let backupStreamUrl = null;
        let lastBackupFetch = 0;

        async function fetchCleanEmbedStream(channel) {
          const now = Date.now();
          if (backupStreamUrl && (now - lastBackupFetch) < 15000) return backupStreamUrl;
          try {
            const tokenRes = await origWorkerFetch(GQL_URL, {
              method: 'POST',
              headers: { 'Client-ID': CLIENT_ID, 'Content-Type': 'application/json' },
              body: JSON.stringify({
                operationName: 'PlaybackAccessToken_Template',
                query: 'query PlaybackAccessToken_Template($login: String!, $isLive: Boolean!, $vodID: ID!, $isVod: Boolean!, $playerType: String!) { streamPlaybackAccessToken(channelName: $login, params: {platform: "web", playerBackend: "mediaplayer", playerType: $playerType}) @include(if: $isLive) { value signature } }',
                variables: { isLive: true, login: channel, isVod: false, vodID: '', playerType: 'embed' }
              })
            });
            const tokenJson = await tokenRes.json();
            const tok = tokenJson?.data?.streamPlaybackAccessToken;
            if (!tok) return null;

            const usher = 'https://' + 'usher.ttvnw.net' + '/api/channel/hls/' + channel + '.m3u8?allow_source=true&allow_audio_only=true&fast_bread=true&p=' + Math.floor(Math.random() * 999999) + '&player_backend=mediaplayer&sig=' + encodeURIComponent(tok.signature) + '&token=' + encodeURIComponent(tok.value);
            const masterRes = await origWorkerFetch(usher);
            const masterText = await masterRes.text();
            const streamLine = masterText.split('\\n').find(l => l.startsWith('https://'));
            if (streamLine) {
              backupStreamUrl = streamLine.trim();
              lastBackupFetch = now;
              return backupStreamUrl;
            }
          } catch (e) {}
          return null;
        }

        const origWorkerFetch = self.fetch;
        self.fetch = async function(...args) {
          const url = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || '';

          const usherMatch = url.match(/usher\\.ttvnw\\.net\\/api\\/channel\\/hls\\/([^.]+)\\.m3u8/);
          if (usherMatch && usherMatch[1]) {
            const ch = usherMatch[1].toLowerCase();
            if (ch !== currentChannel) {
              currentChannel = ch;
              backupStreamUrl = null;
            }
          }

          const res = await origWorkerFetch.apply(this, args);

          if (url.includes('.m3u8') && url.includes('ttvnw.net') && !url.includes('/api/channel/hls/')) {
            const text = await res.clone().text();
            if (text.includes('twitch-stitched-ad') || text.includes('stitched-ad') || text.includes('Amazon')) {
              if (currentChannel) {
                const cleanUrl = await fetchCleanEmbedStream(currentChannel);
                if (cleanUrl) {
                  try {
                    const cleanRes = await origWorkerFetch(cleanUrl);
                    const cleanText = await cleanRes.text();
                    if (cleanText && !cleanText.includes('twitch-stitched-ad')) {
                      return new Response(cleanText, { status: 200, statusText: 'OK', headers: res.headers });
                    }
                  } catch (e) {
                    backupStreamUrl = null;
                  }
                }
              }
              const stripped = text.split('\\n').filter(l => !l.includes('stitched-ad') && !l.includes('twitch-ad')).join('\\n');
              return new Response(stripped, { status: res.status, statusText: res.statusText, headers: res.headers });
            }
          }
          return res;
        };
      })();
    `;

    const OrigWorker = window.Worker;
    window.Worker = function(scriptURL, options) {
      const urlStr = scriptURL ? scriptURL.toString() : '';
      if (urlStr.startsWith('blob:')) {
        try {
          const xhr = new XMLHttpRequest();
          xhr.open('GET', urlStr, false);
          xhr.send();
          if (xhr.status === 200 && xhr.responseText.includes('ttvnw')) {
            const combined = workerPatch + '\n' + xhr.responseText;
            const newBlob = new Blob([combined], { type: 'application/javascript' });
            const newUrl = URL.createObjectURL(newBlob);
            return new OrigWorker(newUrl, options);
          }
        } catch (e) {}
      }
      return new OrigWorker(scriptURL, options);
    };
    window.Worker.prototype = OrigWorker.prototype;
  }
})();

