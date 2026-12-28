/* swipe-tabs.js - swipe left / right to change tab, everywhere the app has tabs.
   SwipeTabs.group({ root, level, accept, count, idx, set, pane })
     root   : the area where the swipe works (a swipe that starts inside it counts)
     level  : bigger = more inner. The innermost group gets the swipe first; at its first/last tab the swipe passes to the next outer group
              (e.g. last "Follow" tab of Chat -> the Social tab)
     accept : optional (touchTarget) => true/false
     count  : number of tabs        idx() : current tab number (0..count-1, -1 = none)       set(i) : show tab i
     pane   : optional () => element to animate
   Swipes that start on a text box, a slider, a row that scrolls sideways, a video, or that are mostly vertical / slow / short are ignored. */
(function(root){
  'use strict';
  var groups = [], cands = [], sx = 0, sy = 0, st = 0, armed = false;
  function prune(){ groups = groups.filter(function(g){ return g.root && g.root.isConnected; }); }
  function candidatesFor(t){
    prune();
    return groups.filter(function(g){ return g.root.contains(t) && (!g.accept || g.accept(t)); }).sort(function(a, b){ return b.level - a.level; });
  }
  function scrollsSideways(t, top){
    for(var e = t; e && e !== top.parentElement && e !== document.body; e = e.parentElement){
      var cs = getComputedStyle(e);
      if((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 4) return true;
    }
    return false;
  }
  function move(g, dir){
    var i = g.idx(); if(i < 0) return false;
    var n = typeof g.count === 'function' ? g.count() : g.count;
    var j = i + dir; if(j < 0 || j >= n) return false;
    g.set(j);
    var p = g.pane && g.pane();
    if(p && p.animate){ try{ p.animate([{ opacity: .35, transform: 'translateX(' + (dir * 28) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' }); }catch(e){} }
    return true;
  }
  // Finger-follow slide: the old tab (a copy) and the new tab move together with the finger.
  var drag = null, busy = false, mode = '', width = 0, lastX = 0, lastT = 0, speed = 0;
  function count(g){ return typeof g.count === 'function' ? g.count() : g.count; }
  function canSlide(g){ var p = g.pane && g.pane(); return !!(p && p.parentNode && p.offsetWidth); }     // every place that names its sliding part
  function place(x){
    drag.copy.style.transform = 'translateX(' + x + 'px)';
    drag.pane.style.transform = 'translateX(' + (x + drag.dir * width) + 'px)';
  }
  function begin(g, dir){
    var i = g.idx(), old = g.pane(), top = old.scrollTop, copy = old.cloneNode(true);
    var box = { l: old.offsetLeft, t: old.offsetTop, w: old.offsetWidth, h: old.offsetHeight };
    copy.querySelectorAll('video, audio, iframe, script').forEach(function(n){ n.removeAttribute('autoplay'); if(n.tagName !== 'VIDEO') n.remove(); });
    g.set(i + dir);
    var pane = g.pane() || old, holder = pane.parentNode;
    (old.isConnected ? old : pane).after(copy);
    copy.style.cssText += ';position:absolute;margin:0;box-sizing:border-box;pointer-events:none;left:' + box.l + 'px;top:' + box.t + 'px;width:' + box.w + 'px;height:' + box.h + 'px;overflow:hidden';
    copy.scrollTop = top;
    width = box.w || window.innerWidth;
    drag = { g: g, from: i, dir: dir, copy: copy, pane: pane, holder: holder, clip: holder.style.overflowX, top: top, x: 0 };
    holder.style.overflowX = 'hidden';
  }
  function finish(go){
    if(!drag) return;
    var d = drag, end = go ? -d.dir * width : 0; busy = true;
    var ease = 'transform .22s ease-out';
    d.copy.style.transition = ease; d.pane.style.transition = ease; place(end);
    setTimeout(function(){
      d.copy.remove(); d.pane.style.transition = ''; d.pane.style.transform = ''; d.holder.style.overflowX = d.clip;
      if(!go){ try{ d.g.set(d.from); var p = d.g.pane(); if(p) p.scrollTop = d.top; }catch(e){} }
      drag = null; busy = false;
    }, 240);
  }
  document.addEventListener('touchstart', function(e){
    armed = false; mode = '';
    if(busy) return;
    if(e.touches.length !== 1){ finish(false); return; }
    var t = e.target; if(!t || !t.closest) return;
    if(t.closest('input, textarea, select, [contenteditable], [data-noswipe], video, canvas, .bottom-nav')) return;
    cands = candidatesFor(t); if(!cands.length) return;
    if(scrollsSideways(t, cands[0].root)) return;
    var p = e.touches[0]; sx = lastX = p.clientX; sy = p.clientY; st = lastT = Date.now(); speed = 0; armed = true;
  }, { passive: true });
  document.addEventListener('touchmove', function(e){
    if(!armed || mode === 'jump') return;
    var p = e.touches[0], dx = p.clientX - sx, dy = p.clientY - sy, now = Date.now();
    if(!mode){
      if(Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
      if(Math.abs(dx) < Math.abs(dy) * 1.4){ armed = false; return; }       // scrolling up / down
      var dir = dx < 0 ? 1 : -1, g = null;
      for(var i = 0; i < cands.length && !g; i++){ var j = cands[i].idx(); if(j >= 0 && j + dir >= 0 && j + dir < count(cands[i])) g = cands[i]; }
      if(!g){ armed = false; return; }
      if(!canSlide(g)){ mode = 'jump'; return; }                            // other places: change on release, as before
      try{ begin(g, dir); }catch(err){ console.warn('swipe slide:', err); armed = false; return; }
      mode = 'drag';
    }
    if(e.cancelable) e.preventDefault();
    if(now > lastT){ speed = (p.clientX - lastX) / (now - lastT); lastX = p.clientX; lastT = now; }
    drag.x = drag.dir > 0 ? Math.max(-width, Math.min(0, dx)) : Math.min(width, Math.max(0, dx));
    place(drag.x);
  }, { passive: false });
  document.addEventListener('touchend', function(e){
    if(!armed) return; armed = false;
    if(mode === 'drag'){
      var far = Math.abs(drag.x) > width * 0.4, flick = Math.abs(drag.x) > 30 && -speed * drag.dir > 0.4 && Date.now() - lastT < 100;
      var back = speed * drag.dir > 0.4;                                    // flicked back: stay
      finish((far && !back) || flick); return;
    }
    var p = e.changedTouches[0], dx = p.clientX - sx, dy = p.clientY - sy;
    if(Date.now() - st > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    var dir = dx < 0 ? 1 : -1;
    for(var i = 0; i < cands.length; i++){ if(move(cands[i], dir)) return; }
  }, { passive: true });
  document.addEventListener('touchcancel', function(){ armed = false; finish(false); }, { passive: true });
  root.SwipeTabs = { group: function(g){ g.level = g.level || 0; groups.push(g); return g; } };
})(window);
