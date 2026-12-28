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

  // 2. Twitch "Purple Screen" & Manual Backup Stream Swapper
  let backupPlaylistUrl = null;
  let lastChannel = null;
  let lastSwapState = false;
  let forceBackup = false;

  function notifySwapState(active, channel) {
    if (active === lastSwapState) return;
    lastSwapState = active;
    window.postMessage({
      source: 'PINXBLOCK_STREAM_STATUS',
      active: active,
      forced: forceBackup,
      channel: channel || ''
    }, '*');
  }

  function detectChannelFromUrl() {
    const parts = window.location.pathname.split('/').filter(Boolean);
    if (parts.length > 0 && !['directory', 'videos', 'settings', 'subscriptions', 'inventory', 'wallet'].includes(parts[0])) {
      return parts[0].toLowerCase();
    }
    return null;
  }

  window.addEventListener('message', async (event) => {
    if (event.source !== window || !event.data || event.data.source !== 'PINXBLOCK_FORCE_BACKUP') return;
    forceBackup = !forceBackup;
    if (!lastChannel) lastChannel = detectChannelFromUrl();

    if (forceBackup && lastChannel) {
      backupPlaylistUrl = await getBackupPlaylist(lastChannel);
      notifySwapState(true, lastChannel);
    } else {
      backupPlaylistUrl = null;
      notifySwapState(false, lastChannel);
    }
  });

  async function getBackupPlaylist(channelName) {
    try {
      const gqlRes = await origFetch('https://twitch.tv', {
        method: 'POST',
        headers: {
          'Client-ID': 'kimne78kx3ncx6brgo4mv6wki5h1ko',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          operationName: 'PlaybackAccessToken_Template',
          query: 'query PlaybackAccessToken_Template($login: String!, $isLive: Boolean!, $vodID: ID!, $isVod: Boolean!, $playerType: String!) { streamPlaybackAccessToken(channelName: $login, params: {platform: "web", playerBackend: "mediaplayer", playerType: $playerType}) @include(if: $isLive) { value signature } }',
          variables: {
            isLive: true,
            login: channelName,
            isVod: false,
            vodID: '',
            playerType: 'embed'
          }
        })
      });
      const gqlData = await gqlRes.json();
      const tokenData = gqlData?.data?.streamPlaybackAccessToken;
      if (!tokenData) return null;

      const usherUrl = `https://ttvnw.net{channelName}.m3u8?allow_source=true&allow_audio_only=true&fast_bread=true&p=${Math.floor(Math.random() * 999999)}&play_session_id=${crypto.randomUUID().replace(/-/g, '')}&player_backend=mediaplayer&sig=${encodeURIComponent(tokenData.signature)}&token=${encodeURIComponent(tokenData.value)}`;
      const masterRes = await origFetch(usherUrl);
      const masterText = await masterRes.text();
      const lines = masterText.split('\n');
      const streamUrl = lines.find(l => l.startsWith('https://'));
      return streamUrl || null;
    } catch (e) {
      return null;
    }
  }

  const origFetch = window.fetch;
  window.fetch = async function(...args) {
    const url = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || '';

    const usherMatch = url.match(/usher\.ttvnw\.net\/api\/channel\/hls\/([^.]+)\.m3u8/);
    if (usherMatch && usherMatch[1]) {
      const ch = usherMatch[1].toLowerCase();
      if (ch !== lastChannel) {
        lastChannel = ch;
        backupPlaylistUrl = null;
        forceBackup = false;
        notifySwapState(false, ch);
      }
    }

    const response = await origFetch.apply(this, args);

    if (url.includes('.m3u8') && url.includes('ttvnw.net') && !url.includes('/api/channel/hls/')) {
      const text = await response.clone().text();
      const hasAds = text.includes('stitched-ad') || text.includes('Amazon') || text.includes('ad-signifier') || text.includes('commercial');
      const shouldSwap = (hasAds || forceBackup) && (lastChannel || detectChannelFromUrl());

      if (shouldSwap) {
        const activeCh = lastChannel || detectChannelFromUrl();
        if (!backupPlaylistUrl) {
          backupPlaylistUrl = await getBackupPlaylist(activeCh);
        }
        if (backupPlaylistUrl) {
          try {
            const backupRes = await origFetch(backupPlaylistUrl);
            const backupText = await backupRes.text();
            if (backupText && !backupText.includes('stitched-ad')) {
              notifySwapState(true, activeCh);
              return new Response(backupText, {
                status: 200,
                statusText: 'OK',
                headers: response.headers
              });
            }
          } catch (e) {
            backupPlaylistUrl = null;
          }
        }

        if (hasAds) {
          notifySwapState(true, activeCh);
          const cleaned = text
            .split('\n')
            .filter(line => !line.includes('stitched-ad') && !line.includes('ad-signifier'))
            .join('\n');
          return new Response(cleaned, {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers
          });
        }
      } else if (!hasAds && !forceBackup && lastSwapState) {
        notifySwapState(false, lastChannel);
      }
    }

    return response;
  };
})();
