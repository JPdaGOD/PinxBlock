(function() {
  // Strip YouTube player ad placements from JSON responses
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

  // Strip Twitch HLS playlist stitched ad segments (.m3u8)
  const origFetch = window.fetch;
  window.fetch = async function(...args) {
    const url = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || '';
    const response = await origFetch.apply(this, args);

    if (url.includes('.m3u8') && url.includes('ttvnw.net')) {
      const text = await response.clone().text();
      if (text.includes('stitched-ad') || text.includes('Amazon')) {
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
    }
    return response;
  };
})();
