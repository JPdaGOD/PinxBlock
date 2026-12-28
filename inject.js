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
})();
