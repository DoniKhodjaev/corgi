/* Electron renderer glue: engine <-> main process IPC. */
(function () {
  'use strict';

  var canvas = document.getElementById('stage');
  var engine = new CorgiEngine({
    canvas: canvas,
    width: window.innerWidth,
    height: window.innerHeight
  });

  window.addEventListener('resize', function () {
    engine.resize(window.innerWidth, window.innerHeight);
  });

  // ---- sprites: local files (data: URLs over IPC) -> CDN -> procedural ----
  // The manifest comes from a plain <script> tag (assets/manifest.js): fetch()
  // does not work on file:// pages, script tags do.
  var manifest = window.CORGI_MANIFEST || { sprites: {} };

  function collectLocalSprites() {
    if (!window.corgiAPI || !window.corgiAPI.getSprite) return Promise.resolve(null);
    var names = CorgiEngine.POSE_NAMES;
    return Promise.all(names.map(function (n) {
      return window.corgiAPI.getSprite(n).catch(function () { return null; });
    })).then(function (urls) {
      var map = {};
      var any = false;
      for (var i = 0; i < names.length; i++) {
        if (urls[i]) { map[names[i]] = urls[i]; any = true; }
      }
      return any ? map : null;
    });
  }

  collectLocalSprites()
    .then(function (localMap) {
      return engine.loadSprites(manifest, localMap || '../assets/sprites/');
    })
    .then(function (source) {
      console.log('[corgi] sprites source:', source);
    })
    .catch(function () {
      engine.useFallbackSprites();
    });

  // ---- cursor from the main process (works while click-through) ----
  var lastInteractive = false;
  if (window.corgiAPI) {
    window.corgiAPI.onCursor(function (p) {
      // The poll reports global cursor coords; ignore positions outside this
      // window (other monitors) so the corgi does not chase ghosts.
      var inside = p.x >= -40 && p.y >= -40 &&
                   p.x <= window.innerWidth + 40 && p.y <= window.innerHeight + 40;
      engine.setCursor(inside ? p.x : null, inside ? p.y : null);

      // Keep the window interactive during an active press/drag so mouseup
      // always reaches us, even if the cursor slips off the corgi.
      var over = engine.grabbed || !!engine._press || (inside && engine.isInteractiveAt(p.x, p.y));
      if (over !== lastInteractive) {
        lastInteractive = over;
        window.corgiAPI.setInteractive(over);
      }
    });
    window.corgiAPI.onCommand(function (cmd) {
      engine.command(cmd);
    });
  }

  // ---- direct mouse events (only arrive while window is interactive) ----
  canvas.addEventListener('mousedown', function (e) {
    if (e.button === 0) engine.pointerDown(e.clientX, e.clientY);
    if (e.button === 2) engine.command('bark');
  });
  canvas.addEventListener('mousemove', function (e) {
    engine.pointerMove(e.clientX, e.clientY);
  });
  window.addEventListener('mouseup', function () {
    engine.pointerUp();
  });
  window.addEventListener('blur', function () {
    engine.cancelPointer();
  });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // ---- tray icon: draw a small corgi head, hand PNG to the main process ----
  function makeTrayIcon() {
    var c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    var g = c.getContext('2d');
    g.fillStyle = '#e8944a';
    g.beginPath(); g.ellipse(16, 19, 12, 11, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(4, 12); g.lineTo(8, 1); g.lineTo(14, 9); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(28, 12); g.lineTo(24, 1); g.lineTo(18, 9); g.closePath(); g.fill();
    g.fillStyle = '#f7ead9';
    g.beginPath(); g.ellipse(16, 24, 7, 6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#503524';
    g.beginPath(); g.arc(11, 17, 2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(21, 17, 2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(16, 22, 2.6, 2, 0, 0, Math.PI * 2); g.fill();
    return c.toDataURL('image/png');
  }
  if (window.corgiAPI) {
    window.corgiAPI.sendTrayIcon(makeTrayIcon());
  }

  // ---- main loop ----
  var last = performance.now();
  function frame(now) {
    var dt = (now - last) / 1000;
    last = now;
    engine.tick(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // test hook
  window.__corgi = engine;
})();
