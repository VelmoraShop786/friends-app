/* avatar-video.js - a moving (video) profile picture, shown EVERYWHERE the profile picture is shown.
   How: when somebody picks a video, the app saves its first frame as the normal picture, named  ....-vm.jpg (mp4) or ....-vw.jpg (webm),
   and the small compressed video next to it  ....-vm.mp4 / ....-vw.webm.  This script finds every picture with such a name (<img> or background-image,
   on any page, even ones drawn later) and puts a muted looping <video> over it. Only the pictures on screen play; the rest keep the still frame.
   Add  <script src="avatar-video.js"></script>  before </body> on a page to switch it on. */
(function(){
  'use strict';
  var RE = /-v([mw])\.jpg(\?.*)?$/i, MAX_PLAYING = 14;
  var css = document.createElement('style');
  css.textContent = '.av-vid{ position:absolute; left:0; top:0; width:100%; height:100%; object-fit:cover; pointer-events:none; z-index:0; background:transparent; }';
  document.head.appendChild(css);

  function toVideo(u){ return u.replace(RE, function(a, k){ return k.toLowerCase() === 'm' ? '-vm.mp4' : '-vw.webm'; }); }
  function urlOfBg(el){ var m = /url\(["']?([^"')]+)["']?\)/.exec(el.style && el.style.backgroundImage || ''); return m ? m[1] : null; }

  var playing = new Set();
  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function(es){
    es.forEach(function(e){
      var v = e.target;
      if(e.isIntersecting && !document.hidden){
        if(!v.src){ v.src = v._src; }
        if(playing.size < MAX_PLAYING || playing.has(v)){ playing.add(v); var p = v.play(); if(p && p.catch) p.catch(function(){}); }
      } else { playing.delete(v); v.pause(); }
    });
  }, { threshold: 0.1 }) : null;
  document.addEventListener('visibilitychange', function(){ if(document.hidden) document.querySelectorAll('video.av-vid').forEach(function(v){ v.pause(); }); else rescan(); });

  function attach(host, poster, radiusFrom, before){
    if(host.querySelector(':scope > video.av-vid')) return;
    var v = document.createElement('video');
    v.className = 'av-vid'; v._src = toVideo(poster); v._poster = poster; v.poster = poster;
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
    v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
    try{ var br = getComputedStyle(radiusFrom).borderRadius; if(!parseFloat(br)) br = getComputedStyle(host).borderRadius; v.style.borderRadius = br; }catch(e){}
    try{ if(getComputedStyle(host).position === 'static') host.style.position = 'relative'; }catch(e){}
    if(before && before.parentNode === host) host.insertBefore(v, before.nextSibling); else host.insertBefore(v, host.firstChild);
    if(io) io.observe(v); else { v.src = v._src; v.play && v.play(); }
  }
  function currentPoster(host){
    var img = host.querySelector(':scope > img'); if(img && RE.test(img.getAttribute('src') || '')) return img.getAttribute('src');
    var bg = urlOfBg(host); if(bg && RE.test(bg)) return bg;
    return null;
  }
  var timer = 0;
  function scan(){
    timer = 0;
    // drop videos whose picture has changed to something else
    document.querySelectorAll('video.av-vid').forEach(function(v){
      var host = v.parentNode, cur = host && currentPoster(host);
      if(cur !== v._poster){ playing.delete(v); if(io) io.unobserve(v); v.remove(); }
    });
    document.querySelectorAll('img[src*="-vm.jpg"], img[src*="-vw.jpg"]').forEach(function(img){
      var src = img.getAttribute('src'); if(!RE.test(src || '') || !img.parentNode) return;
      attach(img.parentNode, src, img, img);
    });
    document.querySelectorAll('[style*="-vm.jpg"], [style*="-vw.jpg"]').forEach(function(el){
      var u = urlOfBg(el); if(!u || !RE.test(u)) return;
      attach(el, u, el, null);
    });
  }
  function rescan(){ if(!timer) timer = setTimeout(scan, 150); }
  new MutationObserver(rescan).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'style'] });
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', rescan); else rescan();
  window.AvatarVideo = { rescan: rescan };
})();
