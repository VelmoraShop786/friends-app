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
  document.addEventListener('touchstart', function(e){
    armed = false; if(e.touches.length !== 1) return;
    var t = e.target; if(!t || !t.closest) return;
    if(t.closest('input, textarea, select, [contenteditable], [data-noswipe], video, canvas, .bottom-nav')) return;
    cands = candidatesFor(t); if(!cands.length) return;
    if(scrollsSideways(t, cands[0].root)) return;
    var p = e.touches[0]; sx = p.clientX; sy = p.clientY; st = Date.now(); armed = true;
  }, { passive: true });
  document.addEventListener('touchend', function(e){
    if(!armed) return; armed = false;
    var p = e.changedTouches[0], dx = p.clientX - sx, dy = p.clientY - sy;
    if(Date.now() - st > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    var dir = dx < 0 ? 1 : -1;
    for(var i = 0; i < cands.length; i++){ if(move(cands[i], dir)) return; }
  }, { passive: true });
  root.SwipeTabs = { group: function(g){ g.level = g.level || 0; groups.push(g); return g; } };
})(window);
