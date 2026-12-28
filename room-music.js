/* room-music.js - music player for the voice room (Yalla Ludo style). The song plays on the phone of the person on a mic seat and goes
   to everybody in the room through the same LiveKit voice connection - nothing is uploaded to the server.
   "Local Upload" = adding songs from the phone to a library kept in this browser (IndexedDB).
   RoomMusic.mount({ room: () => liveKitRoom, seated: () => iAmOnAMicSeat, toast: fn }) */
(function(root){
  'use strict';
  var cfg = null, songs = [], tab = 'local', query = '', editing = false, loaded = false;
  var audio, ctx, srcNode, gain, dest, track = null, pubRoom = null, curId = null, mode = 'all', objUrl = null, vol = 0.8, seeking = false;
  var el = {};
  var SVG = {
    play: '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
    prev: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zM9.5 12L19 6v12z"/></svg>',
    next: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M16 6h2v12h-2zM5 18V6l9.5 6z"/></svg>',
    list: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h12M4 12h12M4 18h8"/><circle cx="19" cy="17" r="2.2" fill="currentColor"/><path d="M21 17V8l-3-1"/></svg>',
    power: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 3v8"/><path d="M6.5 6.5a8 8 0 1 0 11 0"/></svg>',
    cd: '<svg width="30" height="30" viewBox="0 0 64 64"><defs><linearGradient id="rmcd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".5" stop-color="#e8b53a"/><stop offset="1" stop-color="#9a6a10"/></linearGradient></defs><circle cx="32" cy="32" r="28" fill="#2a2a30" stroke="url(#rmcd)" stroke-width="4"/><circle cx="32" cy="32" r="18" fill="none" stroke="#555" stroke-width="1.5"/><circle cx="32" cy="32" r="9" fill="url(#rmcd)"/><circle cx="32" cy="32" r="3" fill="#2a2a30"/><path d="M44 14a24 24 0 0 1 8 14" fill="none" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/></svg>'
  };
  var MODES = { all: '\ud83d\udd01', one: '\ud83d\udd02', shuffle: '\ud83d\udd00' };

  // ---------- library kept on this phone (IndexedDB) ----------
  function db(){ return new Promise(function(res, rej){ var r = indexedDB.open('room-music', 1); r.onupgradeneeded = function(){ r.result.createObjectStore('songs', { keyPath: 'id' }); }; r.onsuccess = function(){ res(r.result); }; r.onerror = function(){ rej(r.error); }; }); }
  function tx(mode_, fn){ return db().then(function(d){ return new Promise(function(res, rej){ var t = d.transaction('songs', mode_), s = t.objectStore('songs'), out = fn(s); t.oncomplete = function(){ res(out && out.result); }; t.onerror = function(){ rej(t.error); }; }); }); }
  function loadSongs(){ return tx('readonly', function(s){ return s.getAll(); }).then(function(r){ songs = (r || []).sort(function(a, b){ return a.added - b.added; }); loaded = true; }).catch(function(){ songs = []; loaded = true; }); }
  function saveSong(rec){ return tx('readwrite', function(s){ return s.put(rec); }); }
  function removeSong(id){ return tx('readwrite', function(s){ return s.delete(id); }); }

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }
  function fmt(t){ if(!isFinite(t) || t < 0) t = 0; var m = Math.floor(t / 60), s = Math.floor(t % 60); return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  function mb(n){ return (n / 1048576).toFixed(1) + ' MB'; }
  function toast(m){ if(cfg && cfg.toast) cfg.toast(m); }

  var css = document.createElement('style');
  css.textContent =
    '#rm-fab{ display:none; position:absolute; right:12px; bottom:74px; z-index:9; width:46px; height:46px; border-radius:50%; border:0; padding:0; cursor:pointer; background:rgba(20,14,6,.82); align-items:center; justify-content:center; box-shadow:0 4px 14px rgba(0,0,0,.4); }' +
    '#rm-fab.spin svg{ animation:rmspin 3s linear infinite; } @keyframes rmspin{ to{ transform:rotate(360deg); } }' +
    '#rm-sheet{ position:fixed; left:0; right:0; bottom:0; z-index:90; transform:translateY(110%); transition:transform .25s ease; background:#1a1208; color:#f6e7bb; border-radius:22px 22px 0 0; padding:18px 20px calc(22px + env(safe-area-inset-bottom,0px)); box-shadow:0 -10px 30px rgba(0,0,0,.5); font-family:Inter,system-ui,sans-serif; }' +
    '#rm-sheet.show{ transform:none; }' +
    '.rm-top{ display:flex; align-items:center; gap:12px; } .rm-title{ flex:1; min-width:0; font-weight:800; font-size:1.05rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }' +
    '.rm-ibtn{ border:0; background:none; color:#e8b93a; padding:6px; cursor:pointer; display:flex; align-items:center; justify-content:center; }' +
    '#rm-sheet input[type=range]{ -webkit-appearance:none; appearance:none; width:100%; height:5px; border-radius:3px; background:rgba(255,255,255,.18); outline:none; margin:14px 0 4px; }' +
    '#rm-sheet input[type=range]::-webkit-slider-thumb{ -webkit-appearance:none; width:20px; height:20px; border-radius:50%; background:#e8b93a; border:3px solid #fff; }' +
    '.rm-times{ display:flex; justify-content:space-between; font-size:.8rem; opacity:.7; }' +
    '.rm-ctl{ display:flex; align-items:center; justify-content:space-between; margin:14px 4px 6px; }' +
    '.rm-ctl .rm-ibtn{ font-size:1.5rem; } .rm-big{ width:62px; height:62px; border-radius:50%; background:linear-gradient(180deg,#f3cd62,#c9971c); color:#3a2705 !important; box-shadow:0 0 0 5px rgba(232,185,58,.25); }' +
    '.rm-vol{ display:flex; align-items:center; gap:12px; margin-top:6px; } .rm-vol input{ margin:0 !important; }' +
    '#rm-lib{ position:fixed; inset:0; z-index:95; display:none; flex-direction:column; background:linear-gradient(180deg,#1f3a2c,#142419); color:#eafff3; font-family:Inter,system-ui,sans-serif; }' +
    '#rm-lib.show{ display:flex; }' +
    '.rl-head{ display:flex; align-items:center; gap:6px; padding:calc(14px + env(safe-area-inset-top,0px)) 12px 8px; }' +
    '.rl-tab{ border:0; background:none; color:#9fd9b6; font-weight:800; font-size:1.05rem; padding:8px 12px; border-bottom:3px solid transparent; cursor:pointer; } .rl-tab.on{ color:#fff; border-bottom-color:#4fdcb0; }' +
    '.rl-search{ margin:6px 14px; padding:11px 14px; border-radius:22px; border:0; background:rgba(0,0,0,.3); color:#fff; font-size:.92rem; outline:none; }' +
    '.rl-bar{ display:flex; align-items:center; justify-content:space-between; padding:6px 14px; font-weight:800; color:#4fdcb0; }' +
    '.rl-edit{ border:0; border-radius:18px; padding:8px 18px; font-weight:800; background:rgba(79,220,176,.2); color:#bff5dc; cursor:pointer; }' +
    '.rl-list{ flex:1; overflow-y:auto; padding:6px 14px 10px; -webkit-overflow-scrolling:touch; }' +
    '.rl-row{ display:flex; align-items:center; gap:10px; padding:12px; margin-bottom:10px; border-radius:12px; background:rgba(235,250,242,.94); color:#2c6b4f; cursor:pointer; }' +
    '.rl-row.cur{ background:linear-gradient(90deg,#7ee8b6,#3ccf96); color:#0d3b28; }' +
    '.rl-nm{ flex:1; min-width:0; } .rl-nm b{ display:block; font-size:1rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .rl-nm small{ opacity:.7; }' +
    '.rl-b{ border:0; border-radius:50%; width:38px; height:38px; padding:0; background:rgba(79,220,176,.3); color:#1f7a55; font-size:1.05rem; cursor:pointer; flex:none; display:flex; align-items:center; justify-content:center; }' +
    '.rl-b.del{ background:#fde3e1; color:#c0392b; } .rl-b.fav.on{ color:#e0a800; }' +
    '.rl-empty{ text-align:center; padding:50px 20px; opacity:.7; }' +
    '.rl-foot{ padding:10px 14px calc(18px + env(safe-area-inset-bottom,0px)); text-align:center; }' +
    '.rl-up{ border:0; border-radius:16px; padding:15px 56px; font-weight:900; font-size:1.15rem; color:#7a4b00; background:linear-gradient(180deg,#ffe46b,#ffb800); box-shadow:0 4px 0 #b57a00; cursor:pointer; }';
  document.head.appendChild(css);

  // ---------- audio engine ----------
  function ensureAudio(){
    if(audio) return;
    audio = new Audio(); audio.preload = 'auto';
    var AC = root.AudioContext || root.webkitAudioContext; ctx = new AC();
    srcNode = ctx.createMediaElementSource(audio);
    gain = ctx.createGain(); gain.gain.value = vol;
    dest = ctx.createMediaStreamDestination();
    srcNode.connect(gain); gain.connect(dest); gain.connect(ctx.destination);   // dest = what the room hears, destination = what I hear
    audio.addEventListener('timeupdate', function(){ if(!seeking && audio.duration){ el.seek.value = Math.round(audio.currentTime / audio.duration * 1000); } el.cur.textContent = fmt(audio.currentTime); });
    audio.addEventListener('loadedmetadata', function(){ el.dur.textContent = fmt(audio.duration); });
    audio.addEventListener('play', refresh); audio.addEventListener('pause', refresh);
    audio.addEventListener('ended', function(){ if(mode === 'one'){ audio.currentTime = 0; audio.play(); } else step(1, true); });
    audio.addEventListener('error', function(){ toast('This song could not be played'); refresh(); });
  }
  var publishing = null, failCount = 0, lastErrAt = 0, lastState = false;
  function quietToast(m){ if(Date.now() - lastErrAt > 8000){ lastErrAt = Date.now(); toast(m); } }   // an error is shown at most once every 8 seconds
  var offTimer = 0;
  function nowPlaying(){ return !!(audio && !audio.paused && curId && track); }
  function notifyState(){
    if(nowPlaying()){
      clearTimeout(offTimer);
      if(!lastState){ lastState = true; try{ if(cfg.onState) cfg.onState(true); }catch(e){} }
    } else if(lastState && !offTimer){
      offTimer = setTimeout(function(){          // "off" is only sent if it stays off (the gap between two songs is not "off")
        offTimer = 0;
        if(!nowPlaying() && lastState){ lastState = false; try{ if(cfg.onState) cfg.onState(false); }catch(e){} }
      }, 800);
    }
  }
  function ensurePublished(){                  // only ONE publish runs at a time (a second one at the same moment was refused: "same ID already published")
    if(publishing) return publishing;
    publishing = doPublish().then(function(ok){ publishing = null; return ok; }, function(){ publishing = null; return false; });
    return publishing;
  }
  async function doPublish(){
    var room = cfg.room(), LK = root.LivekitClient, ms = null;
    if(!room || !room.localParticipant || !LK){ quietToast('Voice is not connected yet. Try again in a moment.'); return false; }
    if(track && pubRoom === room) return true;
    if(track && pubRoom && pubRoom !== room){ try{ track.mediaStreamTrack && track.mediaStreamTrack.stop(); }catch(e){} track = null; pubRoom = null; }   // that connection is gone
    try{
      ms = dest.stream.getAudioTracks()[0].clone();                 // a fresh id every time
      var t = new LK.LocalAudioTrack(ms);
      track = t; pubRoom = room;                                    // remembered at once, so nothing can publish it twice
      var opts = { name: 'music', source: LK.Track.Source.ScreenShareAudio, dtx: false, red: false };
      if(LK.AudioPresets && LK.AudioPresets.music) opts.audioPreset = LK.AudioPresets.music;
      await room.localParticipant.publishTrack(t, opts);
      failCount = 0; notifyState(); return true;
    }catch(err){
      try{ if(ms) ms.stop(); }catch(e){}
      track = null; pubRoom = null; failCount++;
      quietToast('Music could not be sent to the room: ' + ((err && err.message) || 'not allowed'));
      return false;
    }
  }
  async function unpublish(){
    var t = track, r = pubRoom; track = null; pubRoom = null;
    try{ if(t && r && r.localParticipant) await r.localParticipant.unpublishTrack(t, false); }catch(e){}
    try{ if(t && t.mediaStreamTrack) t.mediaStreamTrack.stop(); }catch(e){}
    notifyState();
  }
  async function playRec(rec){
    if(!cfg.seated()){ toast('Take a mic seat first to play music.'); return; }
    ensureAudio();
    try{ if(ctx.state === 'suspended') await ctx.resume(); }catch(e){}
    if(objUrl) URL.revokeObjectURL(objUrl);
    objUrl = URL.createObjectURL(rec.blob); audio.src = objUrl; curId = rec.id;
    try{ await audio.play(); }catch(e){ toast('This song could not be played'); return; }
    failCount = 0;
    var ok = await ensurePublished();
    if(!ok){ audio.pause(); }
    refresh();
  }
  async function stopAll(){
    if(audio){ audio.pause(); audio.removeAttribute('src'); audio.load(); }
    curId = null; await unpublish(); refresh();
  }
  function listFor(t){ return songs.filter(function(s){ return t === 'local' || s.fav; }); }
  function step(dir, auto){
    var list = listFor(tab); if(!list.length) return;
    var i = list.findIndex(function(s){ return s.id === curId; });
    var n = mode === 'shuffle' ? Math.floor(Math.random() * list.length) : (i + dir + list.length) % list.length;
    if(auto && mode === 'all' && list.length === 1) n = 0;
    playRec(list[n]);
  }
  function toggle(){
    if(!audio || !curId){ var l = listFor(tab); if(l.length) playRec(l[0]); else openLib(); return; }
    if(audio.paused){ audio.play(); ensurePublished(); } else audio.pause();
  }

  // ---------- screens ----------
  function curSong(){ return songs.find(function(s){ return s.id === curId; }); }
  function refresh(){
    if(!el.sheet) return;
    var s = curSong();
    el.title.textContent = s ? s.name : 'Choose a song';
    el.play.innerHTML = (audio && !audio.paused && curId) ? SVG.pause : SVG.play;
    el.mode.textContent = MODES[mode];
    el.fab.classList.toggle('spin', !!(audio && !audio.paused && curId));
    notifyState();
    if(el.lib.classList.contains('show')) drawList();
  }
  function drawList(){
    var q = query.trim().toLowerCase(), all = listFor(tab);
    var list = all.filter(function(s){ return !q || s.name.toLowerCase().indexOf(q) >= 0; });
    el.count.textContent = 'All: ' + all.length;
    el.edit.textContent = editing ? 'Done' : 'Edit Song';
    el.list.innerHTML = list.map(function(s){
      return '<div class="rl-row' + (s.id === curId ? ' cur' : '') + '" data-id="' + esc(s.id) + '"><div class="rl-nm"><b>' + esc(s.name) + '</b><small>' + mb(s.size) + '</small></div>' +
        '<button class="rl-b fav' + (s.fav ? ' on' : '') + '" data-a="fav" title="My Playlist">' + (s.fav ? '\u2605' : '\u2606') + '</button>' +
        (editing ? '<button class="rl-b del" data-a="del" title="Remove">\u2715</button>' : '<button class="rl-b" data-a="play">' + ((s.id === curId && audio && !audio.paused) ? '\u275a\u275a' : '\u25b6') + '</button>') + '</div>';
    }).join('') || '<div class="rl-empty">' + (tab === 'fav' ? 'No songs in My Playlist yet.<br>Tap \u2606 on a song to add it.' : 'No songs yet.<br>Tap \u201cLocal Upload\u201d to add songs from your phone.') + '</div>';
    el.tabs.forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-t') === tab); });
  }
  function openSheet(){ el.sheet.classList.add('show'); refresh(); }
  function closeSheet(){ el.sheet.classList.remove('show'); }
  async function openLib(){ closeSheet(); if(!loaded) await loadSongs(); el.lib.classList.add('show'); drawList(); }
  function closeLib(){ el.lib.classList.remove('show'); }

  async function importFiles(files){
    var n = 0, skipped = 0;
    for(var i = 0; i < files.length; i++){
      var f = files[i];
      if(f.size > 80 * 1048576){ skipped++; continue; }
      if(songs.some(function(s){ return s.name === f.name.replace(/\.[^.]+$/, '') && s.size === f.size; })) continue;
      var rec = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: f.name.replace(/\.[^.]+$/, ''), size: f.size, blob: f, fav: false, added: Date.now() + i };
      try{ await saveSong(rec); songs.push(rec); n++; }catch(e){ toast('Could not save the songs on this phone (storage full?)'); break; }
    }
    drawList();
    toast(n ? n + ' song' + (n > 1 ? 's' : '') + ' added' + (skipped ? ' (' + skipped + ' too big)' : '') : (skipped ? 'Song is too big (80 MB max)' : 'Nothing new to add'));
  }

  function build(){
    var host = document.getElementById('msg-fab'); host = (host && host.parentNode) || document.body;
    var fab = document.createElement('button'); fab.id = 'rm-fab'; fab.type = 'button'; fab.title = 'Music'; fab.innerHTML = SVG.cd; host.appendChild(fab);
    var sheet = document.createElement('div'); sheet.id = 'rm-sheet';
    sheet.innerHTML = '<div class="rm-top"><div class="rm-title" id="rm-title">Choose a song</div><button class="rm-ibtn" id="rm-off" title="Stop music">' + SVG.power + '</button></div>' +
      '<input type="range" id="rm-seek" min="0" max="1000" value="0"><div class="rm-times"><span id="rm-cur">00:00</span><span id="rm-dur">00:00</span></div>' +
      '<div class="rm-ctl"><button class="rm-ibtn" id="rm-mode"></button><button class="rm-ibtn" id="rm-prev">' + SVG.prev + '</button><button class="rm-ibtn rm-big" id="rm-play"></button><button class="rm-ibtn" id="rm-next">' + SVG.next + '</button><button class="rm-ibtn" id="rm-list">' + SVG.list + '</button></div>' +
      '<div class="rm-vol"><span>\ud83d\udd08</span><input type="range" id="rm-vol" min="0" max="100"><span>\ud83d\udd0a</span></div>';
    document.body.appendChild(sheet);
    var lib = document.createElement('div'); lib.id = 'rm-lib';
    lib.innerHTML = '<div class="rl-head"><button class="rm-ibtn" id="rl-back" style="color:#9fd9b6;font-size:1.6rem">\u2190</button><button class="rl-tab on" data-t="local">Local Music</button><button class="rl-tab" data-t="fav">My Playlist</button></div>' +
      '<input class="rl-search" id="rl-q" placeholder="Search for songs"><div class="rl-bar"><span id="rl-count">All: 0</span><button class="rl-edit" id="rl-edit">Edit Song</button></div><div class="rl-list" id="rl-list"></div>' +
      '<div class="rl-foot"><button class="rl-up" id="rl-up">Local Upload</button></div>' +
      '<input type="file" id="rl-file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac" multiple style="display:none">';
    document.body.appendChild(lib);
    el = { fab: fab, sheet: sheet, lib: lib, title: sheet.querySelector('#rm-title'), seek: sheet.querySelector('#rm-seek'), cur: sheet.querySelector('#rm-cur'), dur: sheet.querySelector('#rm-dur'),
      play: sheet.querySelector('#rm-play'), mode: sheet.querySelector('#rm-mode'), list: lib.querySelector('#rl-list'), count: lib.querySelector('#rl-count'), edit: lib.querySelector('#rl-edit'), tabs: [].slice.call(lib.querySelectorAll('.rl-tab')) };
    el.sheet.querySelector('#rm-vol').value = Math.round(vol * 100);

    fab.onclick = function(){ if(!cfg.seated()){ toast('Take a mic seat first to play music.'); return; } openSheet(); };
    document.addEventListener('click', function(e){ if(el.sheet.classList.contains('show') && !e.target.closest('#rm-sheet') && !e.target.closest('#rm-fab') && !e.target.closest('#rm-lib')) closeSheet(); }, true);
    sheet.querySelector('#rm-off').onclick = function(){ stopAll(); closeSheet(); };
    el.play.onclick = toggle;
    sheet.querySelector('#rm-prev').onclick = function(){ step(-1); };
    sheet.querySelector('#rm-next').onclick = function(){ step(1); };
    sheet.querySelector('#rm-list').onclick = openLib;
    el.mode.onclick = function(){ mode = mode === 'all' ? 'one' : mode === 'one' ? 'shuffle' : 'all'; refresh(); toast(mode === 'all' ? 'Play all in a loop' : mode === 'one' ? 'Repeat this song' : 'Shuffle'); };
    el.seek.addEventListener('input', function(){ seeking = true; if(audio && audio.duration) el.cur.textContent = fmt(el.seek.value / 1000 * audio.duration); });
    el.seek.addEventListener('change', function(){ if(audio && audio.duration) audio.currentTime = el.seek.value / 1000 * audio.duration; seeking = false; });
    sheet.querySelector('#rm-vol').addEventListener('input', function(e){ vol = e.target.value / 100; if(gain) gain.gain.value = vol; });

    lib.querySelector('#rl-back').onclick = function(){ closeLib(); openSheet(); };
    el.tabs.forEach(function(b){ b.onclick = function(){ tab = b.getAttribute('data-t'); drawList(); }; });
    lib.querySelector('#rl-q').oninput = function(e){ query = e.target.value; drawList(); };
    el.edit.onclick = function(){ editing = !editing; drawList(); };
    var file = lib.querySelector('#rl-file');
    lib.querySelector('#rl-up').onclick = function(){ file.click(); };
    file.onchange = function(){ var fs = [].slice.call(file.files || []); file.value = ''; if(fs.length) importFiles(fs); };
    el.list.onclick = async function(e){
      var row = e.target.closest('.rl-row'); if(!row) return;
      var s = songs.find(function(x){ return x.id === row.getAttribute('data-id'); }); if(!s) return;
      var a = (e.target.closest('[data-a]') || {}).getAttribute ? e.target.closest('[data-a]').getAttribute('data-a') : 'play';
      if(a === 'fav'){ s.fav = !s.fav; await saveSong(s); drawList(); return; }
      if(a === 'del'){ if(s.id === curId) await stopAll(); await removeSong(s.id); songs = songs.filter(function(x){ return x.id !== s.id; }); drawList(); return; }
      if(s.id === curId && audio){ toggle(); drawList(); return; }
      await playRec(s); closeLib(); openSheet();
    };
    if(root.SwipeTabs) root.SwipeTabs.group({ root: lib, level: 2, count: 2, idx: function(){ return tab === 'fav' ? 1 : 0; }, set: function(i){ tab = i ? 'fav' : 'local'; drawList(); }, pane: function(){ return lib.querySelector('#rl-list'); } });
    // keep in step with the voice seat: no seat or a new voice connection -> stop / re-send
    setInterval(function(){
      var seated = !!cfg.seated();
      fab.style.display = seated ? 'flex' : 'none';
      if(!seated){ if(track || (audio && !audio.paused)){ stopAll(); toast('Music stopped (you left the mic seat)'); } closeSheet(); return; }
      if(audio && !audio.paused && curId && (!track || pubRoom !== cfg.room())){
        if(failCount < 3) ensurePublished(); else { audio.pause(); refresh(); }   // gives up after 3 failed tries instead of trying for ever
      }
    }, 1500);
  }
  root.RoomMusic = {
    mount: function(c){ if(el.fab) return; cfg = c; build(); loadSongs(); }
  };
})(window);
