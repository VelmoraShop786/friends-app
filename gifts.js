/* ============================================================================
   gifts.js  -  the gift list, sending a gift, and the "Gifts" section of a profile.
   Needs sql-38-gifts.sql. If it was not run, nothing shows and nothing breaks.

   Gifts.load()                    -> Promise of the list [{ id, name, currency, price, image }]
   Gifts.byId(id)                  -> one gift (after load) or null
   Gifts.send(roomId, toUserId, giftId) -> Promise { ok, error }   (the DATABASE takes the money and decides what the receiver gets)
   Gifts.wallet()                  -> Promise { coins, diamonds } or null
   Gifts.renderProfile(host, userId) -> fills host with the gifts this person received: picture + how many times (no prices)
   Gifts.priceHtml(gift)           -> small html: icon + price
   ============================================================================ */
(function(root){
  'use strict';
  var list = null, loading = null;
  function sb(){ return (typeof supabaseClient !== 'undefined') ? supabaseClient : null; }
  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }

  var GEM  = '<svg class="gf-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9z" fill="#35b8ff"/><path d="M2 9h20M9 3l-2 6 5 12M15 3l2 6-5 12" fill="none" stroke="#0b7fc4" stroke-width="1.2" stroke-linejoin="round"/><path d="M6 3l3 6h6l3-6z" fill="#8fdcff"/></svg>';
  var COIN = '<svg class="gf-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f5b50a"/><circle cx="12" cy="12" r="7.2" fill="#ffd84d" stroke="#c98a00" stroke-width="1.4"/><path d="M12 7.6v8.8M9.6 10.2c0-1 1-1.6 2.4-1.6s2.4.6 2.4 1.5c0 2-4.8 1.1-4.8 3.2 0 .9 1 1.5 2.4 1.5s2.4-.6 2.4-1.5" fill="none" stroke="#a56d00" stroke-width="1.3" stroke-linecap="round"/></svg>';

  var css = document.createElement('style');
  css.textContent =
    '.gf-ico{ width:15px; height:15px; flex:none; }' +
    '.gf-sec{ width:100%; max-width:none; box-sizing:border-box; background:none; border:0; border-radius:0; padding:0 16px; margin:16px 0 4px; }' +
    '.gf-sec-title{ font:700 .95rem Inter,system-ui,sans-serif; color:var(--ink,#4a3208); margin:0 0 6px 2px; }' +
    '.gf-grid{ display:grid; grid-template-columns:repeat(4,1fr); gap:6px 4px; max-height:260px; overflow-y:auto; -webkit-overflow-scrolling:touch; }' +
    '.gf-it{ display:flex; flex-direction:column; align-items:center; gap:2px; padding:2px 0; }' +
    '.gf-it img{ width:52px; height:52px; object-fit:contain; }' +
    '.gf-it b{ font:800 .82rem Inter,system-ui,sans-serif; color:var(--ink,#4a3208); }';
  document.head.appendChild(css);

  function load(){
    if(list) return Promise.resolve(list);
    if(loading) return loading;
    var c = sb(); if(!c) return Promise.resolve([]);
    // "anim" / "anim_ms" exist only after sql-39: if they are missing, ask again without them so nothing breaks
    loading = Promise.resolve(c.from('gifts').select('id,name,currency,price,image,anim,anim_ms,sort').order('sort', { ascending: true })).then(function(r){
      if(r && r.error) return Promise.resolve(c.from('gifts').select('id,name,currency,price,image,sort').order('sort', { ascending: true }));
      return r;
    }).then(function(r){
      list = (r && r.data) || []; loading = null;
      setTimeout(function(){ list.forEach(function(g){ if(g.anim){ var im = new Image(); im.src = g.anim; } }); }, 6000);   // quietly warm the big animations
      return list;
    }, function(){ loading = null; return []; });
    return loading;
  }
  function byId(id){ if(!list) return null; for(var i = 0; i < list.length; i++) if(list[i].id === id) return list[i]; return null; }
  function short(n){   // 1500 -> 1.5K, 100000000 -> 100M (cut, never rounded up): the same as the wallet chips
    n = Math.floor(Number(n || 0)); if(n < 1000) return String(n);
    var u = [['T', 1e12], ['B', 1e9], ['M', 1e6], ['K', 1e3]];
    for(var i = 0; i < u.length; i++){ if(n >= u[i][1]){ var v = Math.floor(n / u[i][1] * 10) / 10; return String(v).replace(/\.0$/, '') + u[i][0]; } }
    return String(n);
  }
  function priceHtml(g){ return '<span class="gf-price">' + (g.currency === 'coins' ? COIN : GEM) + '<b>' + Number(g.price).toLocaleString('en-US') + '</b></span>'; }

  function send(roomId, toUserId, giftId){
    var c = sb(); if(!c) return Promise.resolve({ ok: false, error: 'Not connected.' });
    return Promise.resolve(c.rpc('send_gift', { p_room: String(roomId || ''), p_to: toUserId, p_gift: giftId })).then(function(r){
      if(r && r.error) return { ok: false, error: (r.error.message || 'Could not send the gift.') };
      return { ok: true, data: r && r.data };
    }, function(){ return { ok: false, error: 'Could not send the gift.' }; });
  }
  // one gift x qty to one or many people (sql-51). missing:true = sql-51 was not run yet
  function sendMulti(roomId, toIds, giftId, qty){
    var c = sb(); if(!c) return Promise.resolve({ ok: false, error: 'Not connected.' });
    return Promise.resolve(c.rpc('send_gift_multi', { p_room: String(roomId || ''), p_to: toIds, p_gift: giftId, p_qty: qty })).then(function(r){
      if(r && r.error){
        var m = r.error.message || '';
        if(/send_gift_multi/i.test(m) && /(not exist|could not find|schema cache)/i.test(m)) return { ok: false, missing: true, error: 'Run sql-51 first (gift quantity).' };
        return { ok: false, error: m || 'Could not send the gift.' };
      }
      return { ok: true, data: r && r.data };
    }, function(){ return { ok: false, error: 'Could not send the gift.' }; });
  }
  function wallet(){
    var c = sb(); if(!c) return Promise.resolve(null);
    return Promise.resolve(c.rpc('get_wallet')).then(function(r){ return (r && r.data) || null; }, function(){ return null; });
  }

  // the Gifts section of a profile: only the picture and how many times it was received (no price, no diamonds)
  var token = 0;
  function renderProfile(host, userId){
    if(!host) return;
    var mine = ++token;
    host.innerHTML = ''; host.style.display = 'none';
    var c = sb(); if(!c || !userId) return;
    Promise.all([load(), Promise.resolve(c.rpc('get_user_gifts', { p_user: userId })).then(function(r){ return (r && r.data) || []; }, function(){ return []; })]).then(function(res){
      if(mine !== token) return;
      var rows = (res[1] || []).filter(function(x){ return byId(x.gift_id); });
      if(!rows.length) return;
      host.innerHTML = '<div class="pp-tag"><span>Gifts</span></div><div class="gf-grid">' + rows.map(function(x){
        var g = byId(x.gift_id);
        return '<div class="gf-it"><img src="' + esc(g.image) + '" alt="" onerror="this.style.visibility=\'hidden\'"><b>×' + Number(x.count) + '</b></div>';
      }).join('') + '</div>';
      host.style.display = '';
    });
  }

  root.Gifts = { load: load, byId: byId, send: send, sendMulti: sendMulti, wallet: wallet, renderProfile: renderProfile, priceHtml: priceHtml, gemSvg: GEM, coinSvg: COIN, esc: esc, short: short };
})(typeof window !== 'undefined' ? window : globalThis);
