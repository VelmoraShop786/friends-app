/* profile-page.js - the full profile page (home.html + chatroom.html): cover photo, Sent/Received gifts, Voice Room rows, Gifts line.
   Needs sql-47. If it was not run, the cover/supported room stay empty and nothing breaks.
   ProfilePage.fill({ userId, isMe, level })  - call every time a profile is opened (after the name/avatar are set) */
(function(root){
  'use strict';
  var GAME_NAMES = { ludo: 'Ludo' };   // a new game only needs its name here
  function rate(w, t){ return (t ? (w * 100 / t).toFixed(1) : '0.0') + '%'; }
  function sum(rows, k){ return rows.reduce(function(n, r){ return n + Number(r[k] || 0); }, 0); }
  function sumLine(rows){ return '<span>Total <b>' + sum(rows, 'total') + '</b></span><span>Win Rate <b>' + rate(sum(rows, 'wins'), sum(rows, 'total')) + '</b></span>'; }
  function openGames(rows){
    var body = Object.keys(GAME_NAMES).map(function(g){ var r = rows.filter(function(x){ return x.game === g; })[0] || {}, w = Number(r.wins || 0), t = Number(r.total || 0);
      return '<tr><td>' + GAME_NAMES[g] + '</td><td>' + w + '/' + t + '</td><td>' + rate(w, t) + '</td></tr>'; }).join('');
    var ov = document.createElement('div'); ov.className = 'mg-ov';
    ov.innerHTML = '<div class="mg-box"><div class="mg-head"><h3>Game Win Rate</h3><button type="button" aria-label="Close">✕</button></div><div class="mg-sum">' + sumLine(rows) + '</div><table><tr><th></th><th>Wins</th><th>Win Rate</th></tr>' + body + '</table></div>';
    ov.onclick = function(e){ if(e.target === ov || e.target.closest('.mg-head button')) ov.remove(); };
    document.body.appendChild(ov);
  }
  // Total games + win rate of one person (practice games are not counted); tap for the table
  async function gamesInto(box, uid){
    var c = sb(); if(!c || !box || !uid) return;
    box.setAttribute('data-uid', uid);
    var rows = null;
    try{ var res = await c.rpc('game_stats', { p_user: uid }); if(!res.error) rows = res.data || []; }catch(e){}
    if(box.getAttribute('data-uid') !== String(uid)) return;      // another profile was opened meanwhile
    box.innerHTML = '<div class="pp-tag"><span>Game</span></div><button type="button" class="mg-sum">' + (rows ? sumLine(rows) : '<span>Could not load</span><span>Try again</span>') + '</button>';
    box.style.display = 'block';
    box.querySelector('button').onclick = function(){ if(rows) openGames(rows); else gamesInto(box, uid); };
  }
  function sb(){ return (typeof supabaseClient !== 'undefined') ? supabaseClient : null; }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }
  var css = document.createElement('style');
  css.textContent =
    '.mg-sum{ display:flex; justify-content:space-between; width:100%; padding:8px 0; border:0; background:none; color:var(--ink,#f6e7bb); font:700 .9rem Inter,system-ui,sans-serif; } .mg-sum b{ color:#e0a91f; font-size:1.05rem; margin-left:6px; }' +
    '.mg-ov{ position:fixed; inset:0; z-index:99999; background:rgba(0,0,0,.7); display:flex; align-items:center; justify-content:center; padding:16px; }' +
    '.mg-box{ width:100%; max-width:380px; box-sizing:border-box; border-radius:16px; background:#1a1209; border:2px solid #e0b050; padding:12px 14px; color:#f6e7bb; } .mg-box .mg-sum{ color:#f6e7bb; } .mg-box .mg-sum b{ color:#ffd54a; }' +
    '.mg-head{ display:flex; justify-content:space-between; align-items:center; } .mg-head h3{ margin:0; font-size:1.05rem; color:#f6e7bb; } .mg-head button{ border:0; background:none; color:#ffd54a; font-size:1.2rem; padding:6px; }' +
    '.mg-box table{ width:100%; border-collapse:collapse; text-align:center; font-size:.9rem; } .mg-box th{ color:#c4ab78; font-size:.78rem; padding:8px 4px; border-bottom:1px solid #4b3a20; } .mg-box td{ color:#fff1cc; padding:11px 4px; border-bottom:1px solid #4b3a20; } .mg-box td:first-child{ text-align:left; font-weight:800; }' +
    '#profile-modal.pp-on .profile-modal-header{ position:absolute; top:0; left:0; right:0; z-index:5; padding:14px; }' +
    '#profile-modal.pp-on .profile-modal-header .icon-btn{ background:rgba(0,0,0,.45); color:#fff; }' +
    '#profile-modal.pp-on .profile-modal-body{ overflow-y:auto; justify-content:flex-start; padding:0 0 30px; -webkit-overflow-scrolling:touch; }' +
    '.pp-cover{ position:relative; width:100%; height:200px; flex:none; background:linear-gradient(135deg,#3a2b14,#8a6516) center/cover no-repeat; }' +
    '.pp-cover:after{ content:""; position:absolute; left:0; right:0; bottom:0; height:70px; background:linear-gradient(rgba(0,0,0,0),var(--bg,#fff)); }' +
    '.pp-cam{ position:absolute; right:12px; bottom:14px; z-index:2; width:38px; height:38px; border-radius:50%; border:0; background:rgba(0,0,0,.55); color:#fff; display:none; align-items:center; justify-content:center; padding:0; }' +
    '#profile-modal.pp-on .profile-modal-avatar{ margin-top:-52px; position:relative; z-index:2; border:3px solid var(--bg,#fff); box-sizing:border-box; }' +
    '.pp-stats{ display:none; gap:34px; justify-content:center; margin:8px 0 2px; }' +
    '.pp-stats div{ text-align:center; } .pp-stats b{ display:block; font:800 1.15rem Inter,system-ui,sans-serif; color:var(--ink,#4a3208); } .pp-stats span{ font:600 .78rem Inter,system-ui,sans-serif; color:var(--ink-soft,#8a7a50); }' +
    '.pp-sec{ display:none; width:100%; box-sizing:border-box; padding:0 16px; margin-top:16px; }' +
    '.pp-tag{ border-bottom:1px solid var(--line,#e3d3a0); margin:0 0 8px; }' +
    '.pp-tag span{ display:inline-block; padding:5px 16px 5px 12px; border-radius:8px 16px 0 0; background:linear-gradient(90deg,#c9971c,#e8b93a); color:#3a2705; font:800 .9rem Inter,system-ui,sans-serif; }' +
    '.pp-row{ display:flex; align-items:center; gap:10px; padding:8px 0; }' +
    '.pp-lab{ flex:none; width:76px; font:700 .88rem Inter,system-ui,sans-serif; color:var(--ink,#4a3208); }' +
    '.pp-row img{ width:44px; height:44px; border-radius:10px; object-fit:cover; flex:none; background:#3a2b14; }' +
    '.pp-nm{ flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font:600 .9rem Inter,system-ui,sans-serif; color:var(--ink,#4a3208); }' +
    '.pp-nm.dim{ opacity:.55; font-weight:500; } .pp-on{ flex:none; font:700 .8rem Inter,system-ui,sans-serif; color:var(--ink-soft,#8a7a50); }' +
    '.pp-go{ flex:none; width:30px; height:30px; border-radius:50%; border:0; background:rgba(201,151,28,.18); color:#b8860b; font-size:1.05rem; display:flex; align-items:center; justify-content:center; padding:0; }' +
    '.pp-pick{ position:fixed; inset:0; z-index:99999; background:rgba(0,0,0,.6); display:flex; align-items:flex-end; }' +
    '.pp-pick > div{ width:100%; max-height:75%; overflow-y:auto; background:#241a0a; color:#f6e7bb; border-radius:18px 18px 0 0; padding:14px 16px 20px; box-sizing:border-box; }' +
    '.pp-pick h4{ margin:0 0 8px; font:800 1rem Inter,system-ui,sans-serif; } .pp-pick .pp-row{ border-bottom:1px solid rgba(240,194,74,.15); cursor:pointer; } .pp-pick .pp-nm{ color:#f6e7bb; }' +
    '.pp-tick{ flex:none; width:24px; height:24px; border-radius:50%; border:2px solid #c9971c; display:flex; align-items:center; justify-content:center; color:#241a0a; font-weight:900; } .pp-tick.on{ background:#e8b93a; }' +
    '.pp-hr{ display:flex; align-items:center; gap:10px; }' +
    '.pp-more{ width:40px; height:40px; border-radius:50%; border:0; background:rgba(0,0,0,.45); color:#fff; font-size:1.4rem; font-weight:900; line-height:1; display:none; align-items:center; justify-content:center; padding:0; cursor:pointer; }' +
    '.pp-menu{ display:none; position:absolute; inset:0; z-index:9; background:rgba(0,0,0,.55); align-items:flex-end; }' +
    '.pp-menu.show{ display:flex; }' +
    '.pp-menu > div{ width:100%; box-sizing:border-box; background:#241a0a; border-radius:18px 18px 0 0; padding:14px 16px calc(22px + env(safe-area-inset-bottom,0px)); max-height:80%; overflow-y:auto; display:flex; flex-direction:column; gap:10px; }' +
    '.pp-menu .sf-actions, .pp-menu .profile-actions, .pp-menu .profile-role{ width:100%; max-width:none; margin:0; justify-content:center; }' +
    '.pp-menu .pp-close{ border:0; border-radius:12px; padding:12px; background:rgba(255,255,255,.12); color:#f6e7bb; font:700 .92rem Inter,system-ui,sans-serif; }' +
    '.pp-mk{ border:0; border-radius:16px; padding:9px 16px; font:800 .88rem Inter,system-ui,sans-serif; background:linear-gradient(180deg,#f3cd62,#c9971c); color:#3a2705; cursor:pointer; }' +
    '.pp-btns{ display:flex; gap:10px; margin-top:14px; } .pp-btns button{ flex:1; padding:12px; border:0; border-radius:12px; font:700 .92rem Inter,system-ui,sans-serif; background:rgba(255,255,255,.12); color:#f6e7bb; } .pp-btns .ok{ background:#e8b93a; color:#3a2705; }';
  document.head.appendChild(css);

  var token = 0, built = null;

  function goRoom(id){ if(typeof root.goRoom === 'function') root.goRoom(id); else location.href = 'chatroom.html?room=' + encodeURIComponent(id); }

  function build(){
    var modal = document.getElementById('profile-modal'); if(!modal) return null;
    if(built && built.modal === modal && built.cover.parentNode) return built;
    var body = modal.querySelector('.profile-modal-body'); if(!body) return null;
    modal.classList.add('pp-on');
    var cover = document.createElement('div'); cover.className = 'pp-cover';
    cover.innerHTML = '<button type="button" class="pp-cam" title="Change cover photo"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg></button>';
    body.insertBefore(cover, body.firstChild);
    var stats = document.createElement('div'); stats.className = 'pp-stats';
    var rooms = document.createElement('div'); rooms.className = 'pp-sec';
    var bio = document.getElementById('profile-modal-bio'), lvl = document.getElementById('profile-modal-level'), gifts = document.getElementById('profile-modal-gifts');
    if(!lvl){ lvl = document.createElement('div'); lvl.id = 'profile-modal-level'; lvl.style.cssText = 'display:none; width:100%; max-width:340px; margin:14px auto 0;'; body.insertBefore(lvl, gifts); }
    body.insertBefore(stats, lvl); body.insertBefore(rooms, gifts);
    var role = document.getElementById('profile-role'), idRow = body.querySelector('.id-row');
    if(role && idRow && idRow.parentNode) idRow.parentNode.insertBefore(role, bio || idRow.nextSibling);   // Owner / Admin label sits under the ID
    // the ⋮ menu: Block / Report and the admin buttons live in one sheet (the same elements, so their buttons keep working)
    var header = modal.querySelector('.profile-modal-header'), safety = document.getElementById('profile-modal-safety'), acts = document.getElementById('profile-actions');
    var more = document.createElement('button'); more.type = 'button'; more.className = 'pp-more'; more.title = 'More'; more.textContent = '⋮';
    var menu = document.createElement('div'); menu.className = 'pp-menu'; var panel = document.createElement('div'); menu.appendChild(panel); modal.appendChild(menu);
    if(header){
      var hr = document.createElement('div'); hr.className = 'pp-hr'; hr.appendChild(more);
      var at = document.getElementById('profile-mention-btn'); if(at) hr.appendChild(at);
      header.style.display = 'flex'; header.style.justifyContent = 'space-between'; header.style.alignItems = 'center'; header.appendChild(hr);
    }
    [safety, acts].forEach(function(el){ if(el) panel.appendChild(el); });
    var close = document.createElement('button'); close.type = 'button'; close.className = 'pp-close'; close.textContent = 'Close'; panel.appendChild(close);
    function hasButtons(){ return [safety, acts].some(function(el){ return el && el.style.display !== 'none' && !!el.querySelector('button'); }); }
    function sync(){ more.style.display = hasButtons() ? 'flex' : 'none'; }
    var mo = new MutationObserver(sync); [safety, acts].forEach(function(el){ if(el) mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] }); });
    more.onclick = function(){ menu.classList.add('show'); };
    close.onclick = function(){ menu.classList.remove('show'); };
    menu.onclick = function(e){ if(e.target === menu || (e.target.closest && e.target.closest('button') && e.target.closest('button') !== close && !e.target.closest('.pp-close'))) setTimeout(function(){ menu.classList.remove('show'); }, 0); };
    sync();
    var games = document.createElement('div'); games.className = 'pp-sec'; rooms.parentNode.insertBefore(games, rooms.nextSibling);
    built = { menu: menu, modal: modal, cover: cover, cam: cover.querySelector('.pp-cam'), stats: stats, rooms: rooms, lvl: lvl, games: games };
    
    return built;
  }
  function setCover(b, url){ b.cover.style.backgroundImage = url ? 'url("' + String(url).replace(/"/g, '%22') + '")' : ''; }
  function online(c, id){
    return Promise.resolve(c.from('room_presence').select('user_id', { count: 'exact', head: true }).eq('room_id', id).gt('last_seen', new Date(Date.now() - 30000).toISOString())).then(function(r){ return (r && r.count) || 0; }, function(){ return 0; });
  }
  function rowHtml(label, room, n, gear, create){
    if(!room && create) return '<div class="pp-row"><b class="pp-lab">' + label + '</b><button type="button" class="pp-mk" data-create="1">+ Create my room</button></div>';
    var pic = room && room.picture_url ? '<img src="' + esc(room.picture_url) + '" alt="">' : '<img alt="" style="visibility:hidden">';
    return '<div class="pp-row" ' + (room ? 'data-go="' + esc(room.id) + '"' : '') + '><b class="pp-lab">' + label + '</b>' + pic +
      '<span class="pp-nm' + (room ? '' : ' dim') + '">' + (room ? esc(room.name || 'Room') : (gear ? 'Tap the gear to choose' : 'Not set')) + '</span>' +
      (room ? '<span class="pp-on">● ' + n + '</span>' : '') +
      (gear ? '<button type="button" class="pp-go" data-gear="1" title="Choose a room">⚙</button>' : (room ? '<span class="pp-go">›</span>' : '')) + '</div>';
  }
  function paintRooms(b, mine, sup, isMe, mineN, supN){
    b.rooms.innerHTML = '<div class="pp-tag"><span>Voice Room</span></div>' + rowHtml('My Room', mine, mineN, false, isMe && typeof root.createRoom === 'function') + rowHtml('Supported Room', sup, supN, isMe);
    b.rooms.style.display = (mine || sup || isMe) ? 'block' : 'none';
    Array.prototype.forEach.call(b.rooms.querySelectorAll('.pp-row[data-go]'), function(r){ r.onclick = function(e){ if(e.target.closest('[data-gear]')) return; goRoom(r.getAttribute('data-go')); }; });
    var mk = b.rooms.querySelector('[data-create]'); if(mk) mk.onclick = function(e){ e.stopPropagation(); try{ root.createRoom(); }catch(err){} };
    var g = b.rooms.querySelector('[data-gear]'); if(g) g.onclick = function(e){ e.stopPropagation(); pick(b, sup && sup.id); };
  }
  async function pick(b, currentId){
    var c = sb(), me = b.me; if(!c || !me) return;
    var fr = await c.from('friend_requests').select('from_user, to_user').eq('status', 'accepted').or('from_user.eq.' + me + ',to_user.eq.' + me);
    var ids = (fr.data || []).map(function(r){ return r.from_user === me ? r.to_user : r.from_user; });
    var list = ids.length ? ((await c.from('rooms').select('id,name,picture_url').in('owner_id', ids).or('is_official.is.null,is_official.eq.false')).data || []) : [];
    var chosen = currentId || null, ov = document.createElement('div'); ov.className = 'pp-pick';
    function draw(){
      ov.innerHTML = '<div><h4>Choose a Supported Room</h4>' + (list.length ? list.map(function(r){
        return '<div class="pp-row" data-id="' + esc(r.id) + '">' + (r.picture_url ? '<img src="' + esc(r.picture_url) + '" alt="">' : '<img alt="" style="visibility:hidden">') + '<span class="pp-nm">' + esc(r.name || 'Room') + '</span><span class="pp-tick' + (chosen === r.id ? ' on' : '') + '">' + (chosen === r.id ? '✓' : '') + '</span></div>';
      }).join('') : '<div class="pp-nm dim" style="padding:14px 0">Your friends have no rooms yet.</div>') + '<div class="pp-btns"><button type="button" data-x="cancel">Cancel</button>' + (currentId ? '<button type="button" data-x="clear">Remove</button>' : '') + '<button type="button" class="ok" data-x="ok">OK</button></div></div>';
      Array.prototype.forEach.call(ov.querySelectorAll('.pp-row[data-id]'), function(r){ r.onclick = function(){ chosen = r.getAttribute('data-id'); draw(); }; });
      Array.prototype.forEach.call(ov.querySelectorAll('[data-x]'), function(x){ x.onclick = async function(){
        var a = x.getAttribute('data-x');
        if(a === 'cancel'){ ov.remove(); return; }
        var val = a === 'clear' ? null : chosen; if(a === 'ok' && !val){ ov.remove(); return; }
        var res = await c.from('profiles').update({ supported_room_id: val }).eq('id', me);
        ov.remove();
        if(res && res.error){ if(typeof root.showToast === 'function') root.showToast('Could not save. Run sql-47 first.'); return; }
        if(b.after) b.after(); else fill({ userId: me, isMe: true });
      }; });
    }
    draw(); document.body.appendChild(ov);
  }
  async function fill(o){
    var b = build(); var c = sb(); if(!b || !c || !o || !o.userId) return;
    var mine = ++token, uid = o.userId; b.menu.classList.remove('show');
    if(o.isMe) b.me = uid;
    setCover(b, null); b.stats.style.display = 'none'; b.rooms.style.display = 'none'; b.cam.style.display = o.isMe ? 'flex' : 'none';
    b.games.style.display = 'none'; gamesInto(b.games, uid);
    if(o.level && typeof Levels !== 'undefined' && Levels.showFor) Levels.showFor(b.lvl, uid);
    var pr = await c.from('profiles').select('cover_url, supported_room_id').eq('id', uid).maybeSingle();
    if(mine !== token) return;
    var p = (pr && pr.data) || {};
    setCover(b, p.cover_url);
    b.cam.onclick = function(){ changeCover(uid, function(url){ setCover(b, url); }); };
    var cnt = null;
    try{
      var tr = await c.rpc('gift_totals', { p_user: uid });
      if(tr && !tr.error && tr.data) cnt = [{ count: Number(tr.data.sent) || 0 }, { count: Number(tr.data.received) || 0 }];
    }catch(e){}
    if(!cnt){   // sql-51 not run yet: count the rows
      cnt = await Promise.all([
        c.from('gift_log').select('id', { count: 'exact', head: true }).eq('sender_id', uid),
        c.from('gift_log').select('id', { count: 'exact', head: true }).eq('receiver_id', uid)
      ]).catch(function(){ return null; });
    }
    if(mine !== token) return;
    if(cnt){ b.stats.innerHTML = '<div><b>' + ((cnt[0] && cnt[0].count) || 0) + '</b><span>Gifts sent</span></div><div><b>' + ((cnt[1] && cnt[1].count) || 0) + '</b><span>Gifts received</span></div>'; b.stats.style.display = 'flex'; }
    var mr = await c.from('rooms').select('id,name,picture_url').eq('owner_id', uid).order('is_official', { ascending: true, nullsFirst: true }).limit(1);
    var sr = p.supported_room_id ? await c.from('rooms').select('id,name,picture_url').eq('id', p.supported_room_id).maybeSingle() : null;
    if(mine !== token) return;
    var myRoom = (mr && mr.data && mr.data[0]) || null, supRoom = (sr && sr.data) || null;
    var ns = await Promise.all([myRoom ? online(c, myRoom.id) : 0, supRoom ? online(c, supRoom.id) : 0]);
    if(mine !== token) return;
    paintRooms(b, myRoom, supRoom, !!o.isMe, ns[0], ns[1]);
  }
  // the Voice Room rows (My Room / Supported Room) inside any box, e.g. on the You tab
  async function roomsInto(box, uid, isMe){
    var c = sb(); if(!c || !box || !uid) return;
    var pr = await c.from('profiles').select('supported_room_id').eq('id', uid).maybeSingle();
    var p = (pr && pr.data) || {};
    var mr = await c.from('rooms').select('id,name,picture_url').eq('owner_id', uid).order('is_official', { ascending: true, nullsFirst: true }).limit(1);
    var sr = p.supported_room_id ? await c.from('rooms').select('id,name,picture_url').eq('id', p.supported_room_id).maybeSingle() : null;
    var myRoom = (mr && mr.data && mr.data[0]) || null, supRoom = (sr && sr.data) || null;
    var ns = await Promise.all([myRoom ? online(c, myRoom.id) : 0, supRoom ? online(c, supRoom.id) : 0]);
    paintRooms({ rooms: box, me: isMe ? uid : null, after: function(){ roomsInto(box, uid, isMe); } }, myRoom, supRoom, !!isMe, ns[0], ns[1]);
  }
  function reset(){ var b = build(); if(!b) return; token++; b.menu.classList.remove('show'); setCover(b, null); b.stats.style.display = 'none'; b.rooms.style.display = 'none'; b.cam.style.display = 'none'; b.games.style.display = 'none'; b.games.removeAttribute('data-uid'); }
  // my cover photo as the top banner of the You tab
  function paintYouCover(url){
    var el = document.querySelector('.you-cover'); if(!el) return;
    if(url){ el.style.backgroundImage = 'linear-gradient(rgba(0,0,0,.35), rgba(0,0,0,.05) 45%, rgba(26,18,9,.97)), url("' + String(url).replace(/"/g, '%22') + '")'; el.style.display = 'block'; }
    else { el.style.backgroundImage = ''; el.style.display = 'none'; }
  }
  async function myCover(uid){
    var c = sb(); if(!c || !uid) return;
    try{
      var r = await c.from('profiles').select('cover_url').eq('id', uid).maybeSingle();
      paintYouCover((r && r.data && r.data.cover_url) || null);
    }catch(e){}
  }
  // pick, crop and save a new cover photo for the logged-in user
  function changeCover(uid, done){
    var c = sb(); if(!c || !uid) return;
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async function(){
      var f = inp.files && inp.files[0]; if(!f) return;
      try{
        var blob = await openImageEditor(f, IMAGE_PRESETS.cover); if(!blob) return;
        var url = await uploadImageBlob(blob, 'covers');
        var r = await c.from('profiles').update({ cover_url: url }).eq('id', uid);
        if(r && r.error) throw r.error;
        if(done) done(url);
        if(typeof root.showToast === 'function') root.showToast('Cover photo updated');
      }catch(err){ if(typeof root.showToast === 'function') root.showToast('Could not change the cover photo. Did you run sql-47?'); }
    };
    inp.click();
  }
  root.ProfilePage = { fill: fill, reset: reset, changeCover: changeCover, roomsInto: roomsInto, gamesInto: gamesInto, myCover: myCover, paintYouCover: paintYouCover };
})(window);
