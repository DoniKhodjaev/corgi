/*
 * Desktop Corgi — shared behavior/render engine.
 * Runs both in the Electron renderer (transparent overlay window)
 * and in a plain browser page (demo/index.html).
 *
 * Sprites are AI-generated with Higgsfield (Nano Banana Pro + background
 * remover). The engine loads them from local files first, then from the
 * CDN URLs in assets/manifest.json, and finally falls back to simple
 * procedurally drawn frames so the pet always works.
 */
(function (global) {
  'use strict';

  var POSE_NAMES = ['idle', 'walk1', 'walk2', 'run1', 'run2', 'sit', 'sleep', 'bark'];

  // Display height (px) per pose; frames are scaled preserving aspect ratio.
  var TARGET_H = {
    idle: 110, walk1: 110, walk2: 110,
    run1: 100, run2: 104,
    sit: 118, sleep: 78, bark: 112
  };

  var NOTE_TEXTS = [
    'воф!', 'гав :3', 'корги — лучший', 'покорми меня',
    'ещё 5 минут сна', 'это моя территория', 'хвостик!',
    'кинь мячик', 'я слежу за курсором', 'обними корги'
  ];

  // ------------------------------------------------------------------
  // Sprite loading
  // ------------------------------------------------------------------

  function loadImage(src, useCors) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      if (useCors) img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('image load failed: ' + src)); };
      img.src = src;
    });
  }

  // Crop transparent margins. Returns a canvas, or null if pixel data is
  // unreadable (cross-origin taint) — caller then uses the frame as-is.
  function trimToCanvas(img) {
    try {
      var w = img.naturalWidth || img.width;
      var h = img.naturalHeight || img.height;
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      var g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      var data = g.getImageData(0, 0, w, h).data;
      var minX = w, minY = h, maxX = -1, maxY = -1;
      for (var y = 0; y < h; y++) {
        for (var x = 0; x < w; x++) {
          if (data[(y * w + x) * 4 + 3] > 8) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < 0) return null; // fully transparent
      var tw = maxX - minX + 1, th = maxY - minY + 1;
      var out = document.createElement('canvas');
      out.width = tw; out.height = th;
      out.getContext('2d').drawImage(img, minX, minY, tw, th, 0, 0, tw, th);
      return out;
    } catch (e) {
      return null; // tainted canvas — keep untrimmed image
    }
  }

  // ------------------------------------------------------------------
  // Procedural fallback frames (used when no sprite can be loaded)
  // ------------------------------------------------------------------

  function drawFallbackPose(name) {
    var W = 260, H = 240;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d');
    var orange = '#e8944a', cream = '#f7ead9', line = '#6b4a2f';

    var lying = name === 'sleep';
    var sitting = name === 'sit';
    var bodyY = lying ? 178 : 130;
    var bodyH = lying ? 52 : 74;
    var bodyW = lying ? 190 : 150;
    var bodyX = W / 2 - bodyW / 2;

    function rr(x, y, w, h, r) {
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    }

    g.lineWidth = 5;
    g.strokeStyle = line;

    // legs
    if (!lying) {
      var legPairs = {
        idle:  [[-46, 0], [-18, 0], [18, 0], [46, 0]],
        walk1: [[-50, -6], [-14, 0], [14, 0], [50, -6]],
        walk2: [[-42, 0], [-22, -6], [22, -6], [42, 0]],
        run1:  [[-62, -10], [-40, -4], [40, -4], [62, -10]],
        run2:  [[-20, -14], [-6, -16], [6, -16], [20, -14]],
        sit:   [[-30, 0], [30, 0]],
        bark:  [[-46, 0], [-18, 0], [18, 0], [46, 0]]
      };
      var legs = legPairs[name] || legPairs.idle;
      g.fillStyle = cream;
      for (var i = 0; i < legs.length; i++) {
        var lx = W / 2 + legs[i][0], ly = 236 + legs[i][1];
        rr(lx - 9, ly - 44, 18, 44, 8);
        g.fill(); g.stroke();
      }
    }

    // body
    g.fillStyle = orange;
    if (sitting) {
      g.beginPath();
      g.ellipse(W / 2, 190, 70, 52, 0, 0, Math.PI * 2);
      g.fill(); g.stroke();
    } else {
      rr(bodyX, bodyY, bodyW, bodyH, 34);
      g.fill(); g.stroke();
    }
    // chest patch
    g.fillStyle = cream;
    g.beginPath();
    g.ellipse(W / 2 + (lying ? 60 : 46), bodyY + bodyH - 12, 34, 22, 0, 0, Math.PI * 2);
    g.fill();

    // tail
    g.fillStyle = orange;
    g.beginPath();
    g.ellipse(bodyX - 4, bodyY + 14, 18, 14, -0.6, 0, Math.PI * 2);
    g.fill(); g.stroke();

    // head
    var hx = W / 2 + (lying ? 74 : 62);
    var hy = lying ? 168 : (sitting ? 108 : 96);
    if (name === 'bark') hy -= 10;
    g.fillStyle = orange;
    g.beginPath();
    g.ellipse(hx, hy, 44, 38, 0, 0, Math.PI * 2);
    g.fill(); g.stroke();
    // ears
    g.beginPath();
    g.moveTo(hx - 34, hy - 22); g.lineTo(hx - 44, hy - 62); g.lineTo(hx - 6, hy - 34);
    g.closePath(); g.fill(); g.stroke();
    g.beginPath();
    g.moveTo(hx + 4, hy - 34); g.lineTo(hx + 26, hy - 66); g.lineTo(hx + 38, hy - 24);
    g.closePath(); g.fill(); g.stroke();
    // muzzle
    g.fillStyle = cream;
    g.beginPath();
    g.ellipse(hx + 16, hy + 12, 22, 16, 0, 0, Math.PI * 2);
    g.fill();
    // nose + eye
    g.fillStyle = line;
    g.beginPath(); g.ellipse(hx + 32, hy + 6, 6, 5, 0, 0, Math.PI * 2); g.fill();
    if (lying) {
      g.beginPath(); g.moveTo(hx - 4, hy - 4); g.quadraticCurveTo(hx + 2, hy, hx + 8, hy - 4);
      g.stroke();
    } else {
      g.beginPath(); g.ellipse(hx + 2, hy - 8, 5, 6, 0, 0, Math.PI * 2); g.fill();
    }
    // open mouth when barking
    if (name === 'bark') {
      g.fillStyle = '#a0452b';
      g.beginPath(); g.ellipse(hx + 24, hy + 20, 10, 8, 0.3, 0, Math.PI * 2); g.fill();
    }
    return c;
  }

  // ------------------------------------------------------------------
  // Tiny synthesized sounds (no audio assets needed)
  // ------------------------------------------------------------------

  function Sfx() {
    this.ctx = null;
    this.muted = false;
  }
  Sfx.prototype._ac = function () {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        var AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    } catch (e) { return null; }
  };
  Sfx.prototype.bark = function () {
    var ac = this._ac(); if (!ac) return;
    var t = ac.currentTime;
    for (var i = 0; i < 2; i++) {
      var o = ac.createOscillator();
      var gN = ac.createGain();
      var f = ac.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 900;
      o.type = 'sawtooth';
      var t0 = t + i * 0.16;
      o.frequency.setValueAtTime(520, t0);
      o.frequency.exponentialRampToValueAtTime(140, t0 + 0.11);
      gN.gain.setValueAtTime(0.0001, t0);
      gN.gain.exponentialRampToValueAtTime(0.5, t0 + 0.015);
      gN.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
      o.connect(f); f.connect(gN); gN.connect(ac.destination);
      o.start(t0); o.stop(t0 + 0.15);
    }
  };
  Sfx.prototype.whine = function () {
    var ac = this._ac(); if (!ac) return;
    var t = ac.currentTime;
    var o = ac.createOscillator(), gN = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(600, t);
    o.frequency.linearRampToValueAtTime(900, t + 0.18);
    o.frequency.linearRampToValueAtTime(700, t + 0.35);
    gN.gain.setValueAtTime(0.0001, t);
    gN.gain.exponentialRampToValueAtTime(0.18, t + 0.05);
    gN.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(gN); gN.connect(ac.destination);
    o.start(t); o.stop(t + 0.42);
  };
  Sfx.prototype.pop = function () {
    var ac = this._ac(); if (!ac) return;
    var t = ac.currentTime;
    var o = ac.createOscillator(), gN = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(300, t);
    o.frequency.exponentialRampToValueAtTime(750, t + 0.07);
    gN.gain.setValueAtTime(0.25, t);
    gN.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(gN); gN.connect(ac.destination);
    o.start(t); o.stop(t + 0.1);
  };

  // ------------------------------------------------------------------
  // Engine
  // ------------------------------------------------------------------

  function CorgiEngine(opts) {
    opts = opts || {};
    this.canvas = opts.canvas;
    this.ctx = this.canvas.getContext('2d');
    this.dpr = Math.max(1, global.devicePixelRatio || 1);
    this.W = 0; this.H = 0;
    this.frames = {};          // pose -> canvas/img
    this.spritesSource = 'none'; // 'local' | 'remote' | 'fallback'
    this.ready = false;        // no interaction/drawing until sprites resolve
    this.sfx = new Sfx();

    // corgi state
    this.x = 200; this.y = 300;   // feet anchor
    this.facing = 1;              // 1 = right, -1 = left
    this.state = 'idle';
    this.statePhase = 0;
    this.stateT = 0;              // seconds in current state
    this.stateDur = 1.5;
    this.animT = 0;
    this.target = null;           // {x, y}
    this.cursor = null;           // {x, y} | null
    this.chaseCooldown = 8;
    this.grabbed = false;
    this.grabDX = 0; this.grabDY = 0;
    this.vy = 0;
    this.squash = 0;              // landing squash timer
    this.carriedNote = null;
    this.muddy = 0;               // seconds of paw prints left
    this.stepAcc = 0;
    this.stepSide = 1;

    // world objects
    this.notes = [];
    this.paws = [];
    this.particles = [];

    // pointer tracking (for pet vs drag)
    this._press = null;

    this.resize(opts.width || 800, opts.height || 600);
    this.x = this.W * 0.3;
    this.y = this.H * 0.75;
    this._pickNextState();
  }

  CorgiEngine.prototype.resize = function (w, h) {
    this.dpr = Math.max(1, global.devicePixelRatio || 1);
    this.W = w; this.H = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.x = Math.min(Math.max(this.x, 60), this.W - 60);
    this.y = Math.min(Math.max(this.y, 120), this.H - 12);
  };

  // manifest: {sprites: {name: url}}.
  // localSources: either a base path string ('assets/sprites/') or a map
  // {name: src} — e.g. data: URLs handed over IPC by the Electron main
  // process (data: URLs never taint the canvas, so trimming always works).
  CorgiEngine.prototype.loadSprites = function (manifest, localSources) {
    var self = this;
    var sources = [];
    var chain = POSE_NAMES.map(function (name) {
      var url = manifest && manifest.sprites ? manifest.sprites[name] : null;
      var local = null;
      if (typeof localSources === 'string') local = localSources + name + '.png';
      else if (localSources && localSources[name]) local = localSources[name];

      var attempts = [];
      if (local) attempts.push({ src: local, cors: false, kind: 'local' });
      if (url) attempts.push({ src: url, cors: true, kind: 'remote' });
      if (url) attempts.push({ src: url, cors: false, kind: 'remote' });

      function tryNext(i) {
        if (i >= attempts.length) return Promise.reject(new Error('no source for ' + name));
        return loadImage(attempts[i].src, attempts[i].cors).then(function (img) {
          sources.push(attempts[i].kind);
          return img;
        }, function () { return tryNext(i + 1); });
      }

      return tryNext(0).then(function (img) {
        var trimmed = trimToCanvas(img) || img;
        self.frames[name] = trimmed;
      }, function () {
        sources.push('fallback');
        self.frames[name] = drawFallbackPose(name);
      });
    });
    return Promise.all(chain).then(function () {
      if (sources.indexOf('local') >= 0) self.spritesSource = 'local';
      else if (sources.indexOf('remote') >= 0) self.spritesSource = 'remote';
      else self.spritesSource = 'fallback';
      self.ready = true;
      return self.spritesSource;
    });
  };

  CorgiEngine.prototype.useFallbackSprites = function () {
    for (var i = 0; i < POSE_NAMES.length; i++) {
      this.frames[POSE_NAMES[i]] = drawFallbackPose(POSE_NAMES[i]);
    }
    this.spritesSource = 'fallback';
    this.ready = true;
  };

  CorgiEngine.prototype.setCursor = function (x, y) {
    this.cursor = (x == null) ? null : { x: x, y: y };
  };

  // ---------------- state machine ----------------

  CorgiEngine.prototype._pickNextState = function () {
    var r = Math.random();
    if (this.cursor && this.chaseCooldown <= 0 && r < 0.14) return this._enter('chase');
    if (r < 0.14) return this._enter('idle');
    if (r < 0.55) return this._enter('walk');
    if (r < 0.67) return this._enter('sit');
    if (r < 0.77) return this._enter('bark');
    if (r < 0.83 && this.notes.length < 6) return this._enter('note');
    if (r < 0.95) return this._enter('run');
    return this._enter('sleep');
  };

  CorgiEngine.prototype._enter = function (state) {
    if (state !== 'note') this.carriedNote = null;
    this.state = state;
    this.stateT = 0;
    this.statePhase = 0;
    this.animT = 0;
    switch (state) {
      case 'idle':
        this.stateDur = 1 + Math.random() * 3;
        break;
      case 'walk':
        this.target = this._randomPoint();
        this.stateDur = 30;
        break;
      case 'run':
        this.target = this._randomPoint();
        this.stateDur = 20;
        break;
      case 'chase':
        this.stateDur = 12;
        break;
      case 'sit':
        this.stateDur = 3 + Math.random() * 5;
        break;
      case 'sleep':
        this.stateDur = 8 + Math.random() * 14;
        break;
      case 'bark':
        this.stateDur = 1.1;
        this._barked = 0;
        break;
      case 'note':
        // phase 0: run offscreen; 1: wait; 2: come back with note; 3: drop
        this.target = { x: this.x < this.W / 2 ? -140 : this.W + 140, y: this.y };
        this.stateDur = 40;
        break;
      case 'fall':
        this.vy = 0;
        this.stateDur = 5;
        break;
    }
  };

  CorgiEngine.prototype._randomPoint = function () {
    return {
      x: 70 + Math.random() * Math.max(80, this.W - 140),
      y: Math.min(this.H - 16, 140 + Math.random() * Math.max(60, this.H - 160))
    };
  };

  CorgiEngine.prototype._moveTowards = function (tx, ty, speed, dt) {
    var dx = tx - this.x, dy = ty - this.y;
    var d = Math.hypot(dx, dy);
    if (d < 4) return true;
    var step = Math.min(d, speed * dt);
    this.x += (dx / d) * step;
    this.y += (dy / d) * step;
    if (Math.abs(dx) > 3) this.facing = dx >= 0 ? 1 : -1;
    // paw prints
    this.stepAcc += step;
    if (this.muddy > 0 && this.stepAcc > 30) {
      this.stepAcc = 0;
      this.stepSide *= -1;
      this.paws.push({ x: this.x + this.stepSide * 10, y: this.y - 2, t: 6, angle: Math.atan2(dy, dx) });
    }
    return false;
  };

  CorgiEngine.prototype.tick = function (dt) {
    if (!this.ready) {
      this.ctx.clearRect(0, 0, this.W, this.H);
      return;
    }
    dt = Math.min(dt, 0.1);
    this.stateT += dt;
    this.animT += dt;
    this.chaseCooldown -= dt;
    if (this.muddy > 0) this.muddy -= dt;
    if (this.squash > 0) this.squash -= dt;

    if (this.grabbed || this._press) {
      // held (or about to be held) by the mouse — freeze behavior so the
      // corgi cannot walk out from under a pressed button
    } else {
      switch (this.state) {
        case 'idle':
        case 'sit':
          if (this.stateT > this.stateDur) {
            if (this.state === 'sit' && Math.random() < 0.3) this._enter('sleep');
            else this._pickNextState();
          }
          break;
        case 'sleep':
          if (Math.random() < dt * 0.7) {
            this.particles.push({ kind: 'z', x: this.x + this.facing * 30, y: this.y - this._frameH('sleep') - 6, t: 2.4 });
          }
          // wake up if the cursor pokes the corgi
          if (this.cursor && this._dist(this.cursor.x, this.cursor.y) < 70 && this.stateT > 1.5) {
            this._enter('bark');
          } else if (this.stateT > this.stateDur) {
            this._enter('idle');
          }
          break;
        case 'walk':
          if (this._moveTowards(this.target.x, this.target.y, 85, dt) || this.stateT > this.stateDur) {
            this._pickNextState();
          }
          break;
        case 'run':
          if (this._moveTowards(this.target.x, this.target.y, 240, dt) || this.stateT > this.stateDur) {
            this._pickNextState();
          }
          break;
        case 'chase':
          if (!this.cursor) { this._pickNextState(); break; }
          if (this._moveTowards(this.cursor.x, this.cursor.y + 8, 250, dt)) {
            this.chaseCooldown = 15 + Math.random() * 20;
            this._enter('bark');
          } else if (this.stateT > this.stateDur) {
            this.chaseCooldown = 12;
            this._pickNextState();
          }
          break;
        case 'bark':
          if (this._barked === 0 && this.animT > 0.05) { this.sfx.bark(); this._barked = 1; }
          if (this.stateT > this.stateDur) this._pickNextState();
          break;
        case 'note':
          if (this.statePhase === 0) {
            if (this._moveTowards(this.target.x, this.target.y, 240, dt)) {
              this.statePhase = 1;
              this._noteWait = 0.9 + Math.random() * 0.8;
            }
          } else if (this.statePhase === 1) {
            this._noteWait -= dt;
            if (this._noteWait <= 0) {
              this.carriedNote = { text: NOTE_TEXTS[Math.floor(Math.random() * NOTE_TEXTS.length)] };
              this.muddy = 7;
              this.target = this._randomPoint();
              this.statePhase = 2;
            }
          } else if (this.statePhase === 2) {
            if (this._moveTowards(this.target.x, this.target.y, 120, dt)) {
              var h = this._frameH('walk1');
              this.notes.push({
                x: this.x + this.facing * 40,
                y: this.y - h * 0.4,
                text: this.carriedNote.text,
                angle: (Math.random() - 0.5) * 0.5,
                t: 0
              });
              if (this.notes.length > 6) this.notes.shift();
              this.carriedNote = null;
              this.sfx.pop();
              this._enter('bark');
            }
          }
          if (this.stateT > this.stateDur) { this.carriedNote = null; this._pickNextState(); }
          break;
        case 'fall':
          this.vy += 1900 * dt;
          this.y += this.vy * dt;
          if (this.y >= this._groundY) {
            this.y = this._groundY;
            this.squash = 0.16;
            this.muddy = Math.max(this.muddy, 2);
            this._enter('idle');
          }
          break;
        default:
          this._pickNextState();
      }
    }

    // decay world objects
    for (var i = this.paws.length - 1; i >= 0; i--) {
      this.paws[i].t -= dt;
      if (this.paws[i].t <= 0) this.paws.splice(i, 1);
    }
    for (var j = this.particles.length - 1; j >= 0; j--) {
      var p = this.particles[j];
      p.t -= dt;
      p.y -= dt * 26;
      if (p.t <= 0) this.particles.splice(j, 1);
    }

    this._draw();
  };

  // ---------------- interaction ----------------

  CorgiEngine.prototype._dist = function (px, py) {
    var b = this.bbox();
    var cx = Math.max(b.x, Math.min(px, b.x + b.w));
    var cy = Math.max(b.y, Math.min(py, b.y + b.h));
    return Math.hypot(px - cx, py - cy);
  };

  CorgiEngine.prototype.bbox = function () {
    var name = this._currentFrameName();
    var f = this.frames[name];
    if (!f) return { x: this.x - 40, y: this.y - 90, w: 80, h: 90 };
    var h = TARGET_H[name] || 110;
    var w = f.width * (h / f.height);
    return { x: this.x - w / 2, y: this.y - h, w: w, h: h };
  };

  CorgiEngine.prototype.isOver = function (px, py, pad) {
    pad = pad == null ? 10 : pad;
    var b = this.bbox();
    return px >= b.x - pad && px <= b.x + b.w + pad && py >= b.y - pad && py <= b.y + b.h + pad;
  };

  CorgiEngine.prototype.noteAt = function (px, py) {
    for (var i = this.notes.length - 1; i >= 0; i--) {
      var n = this.notes[i];
      if (Math.abs(px - n.x) < 70 && Math.abs(py - n.y) < 50) return i;
    }
    return -1;
  };

  CorgiEngine.prototype.isInteractiveAt = function (px, py) {
    if (!this.ready) return false;
    return this.isOver(px, py) || this.noteAt(px, py) >= 0;
  };

  CorgiEngine.prototype.pointerDown = function (px, py) {
    if (!this.ready) return false;
    var ni = this.noteAt(px, py);
    if (this.isOver(px, py)) {
      this._press = { x: px, y: py, moved: false };
      return true;
    }
    if (ni >= 0) {
      var n = this.notes.splice(ni, 1)[0];
      this.sfx.pop();
      for (var i = 0; i < 6; i++) {
        this.particles.push({ kind: 'poof', x: n.x + (Math.random() - 0.5) * 60, y: n.y + (Math.random() - 0.5) * 40, t: 0.6 });
      }
      return true;
    }
    return false;
  };

  CorgiEngine.prototype.pointerMove = function (px, py) {
    if (this._press && !this.grabbed) {
      if (Math.hypot(px - this._press.x, py - this._press.y) > 8) {
        this.grabbed = true;
        this.grabDX = this.x - px;
        this.grabDY = this.y - py;
        this._groundY = Math.min(this.H - 14, Math.max(this.y, 140));
        this.sfx.whine();
      }
    }
    if (this.grabbed) {
      this.x = px + this.grabDX;
      this.y = py + this.grabDY;
      this.facing = 1;
    }
  };

  CorgiEngine.prototype.pointerUp = function () {
    if (this.grabbed) {
      this.grabbed = false;
      this._groundY = Math.min(this.H - 14, Math.max(this.y + 120, 150));
      this._enter('fall');
    } else if (this._press) {
      this.pet();
    }
    this._press = null;
  };

  // Abort any press/drag without side effects (window blur, hover lost).
  CorgiEngine.prototype.cancelPointer = function () {
    if (this.grabbed) {
      this.grabbed = false;
      this._groundY = Math.min(this.H - 14, Math.max(this.y + 120, 150));
      this._enter('fall');
    }
    this._press = null;
  };

  CorgiEngine.prototype.pet = function () {
    for (var i = 0; i < 5; i++) {
      this.particles.push({
        kind: 'heart',
        x: this.x + (Math.random() - 0.5) * 70,
        y: this.y - this._frameH(this._currentFrameName()) - 4 - Math.random() * 20,
        t: 1.4 + Math.random() * 0.5
      });
    }
    this.sfx.whine();
    if (this.state === 'sleep') this._enter('idle');
    else if (this.state !== 'bark') this._enter('bark');
  };

  CorgiEngine.prototype.command = function (cmd) {
    switch (cmd) {
      case 'note': if (!this.grabbed) this._enter('note'); break;
      case 'sleep': if (!this.grabbed) this._enter('sleep'); break;
      case 'bark': if (!this.grabbed) this._enter('bark'); break;
      case 'come':
        if (this.cursor && !this.grabbed) { this.chaseCooldown = 0; this._enter('chase'); }
        break;
      case 'mute': this.sfx.muted = !this.sfx.muted; break;
    }
  };

  // ---------------- drawing ----------------

  CorgiEngine.prototype._currentFrameName = function () {
    if (this.grabbed) return 'sit';
    switch (this.state) {
      case 'walk':
        return (Math.floor(this.animT / 0.15) % 2) ? 'walk2' : 'walk1';
      case 'run':
      case 'chase':
        return (Math.floor(this.animT / 0.11) % 2) ? 'run2' : 'run1';
      case 'note':
        if (this.statePhase === 1) return 'idle';
        return this.statePhase === 2
          ? ((Math.floor(this.animT / 0.15) % 2) ? 'walk2' : 'walk1')
          : ((Math.floor(this.animT / 0.11) % 2) ? 'run2' : 'run1');
      case 'sit': return 'sit';
      case 'sleep': return 'sleep';
      case 'bark':
        return (Math.floor(this.animT / 0.22) % 2) ? 'idle' : 'bark';
      case 'fall': return 'run2';
      default: return 'idle';
    }
  };

  CorgiEngine.prototype._frameH = function (name) {
    return TARGET_H[name] || 110;
  };

  CorgiEngine.prototype._draw = function () {
    var g = this.ctx;
    g.clearRect(0, 0, this.W, this.H);

    // paw prints
    for (var i = 0; i < this.paws.length; i++) {
      var paw = this.paws[i];
      var a = Math.min(1, paw.t / 6) * 0.28;
      g.save();
      g.translate(paw.x, paw.y);
      g.rotate(paw.angle + Math.PI / 2);
      g.fillStyle = 'rgba(90,60,35,' + a.toFixed(3) + ')';
      g.beginPath(); g.ellipse(0, 0, 5, 7, 0, 0, Math.PI * 2); g.fill();
      for (var k = -1; k <= 1; k++) {
        g.beginPath(); g.ellipse(k * 5, -9, 2.4, 3.2, 0, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }

    // notes
    for (var n = 0; n < this.notes.length; n++) this._drawNote(this.notes[n]);

    this._drawCorgi();

    // particles
    g.textAlign = 'center';
    for (var p = 0; p < this.particles.length; p++) {
      var pt = this.particles[p];
      var alpha = Math.max(0, Math.min(1, pt.t));
      if (pt.kind === 'heart') {
        g.font = '20px sans-serif';
        g.globalAlpha = alpha;
        g.fillStyle = '#e35d7c';
        g.fillText('❤', pt.x, pt.y);
      } else if (pt.kind === 'z') {
        g.font = 'bold 18px sans-serif';
        g.globalAlpha = alpha * 0.8;
        g.fillStyle = '#7a8bbf';
        g.fillText('z', pt.x + Math.sin(pt.t * 4) * 6, pt.y);
      } else if (pt.kind === 'poof') {
        g.globalAlpha = alpha * 0.5;
        g.fillStyle = '#cccccc';
        g.beginPath(); g.arc(pt.x, pt.y, 8 * (1.4 - alpha), 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
  };

  CorgiEngine.prototype._drawNote = function (note) {
    var g = this.ctx;
    g.save();
    g.translate(note.x, note.y);
    g.rotate(note.angle);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(-62, -40, 128, 86);
    g.fillStyle = '#fdf8e3';
    g.strokeStyle = '#d8ceae';
    g.lineWidth = 2;
    g.fillRect(-64, -44, 128, 86);
    g.strokeRect(-64, -44, 128, 86);
    g.fillStyle = '#4a4a55';
    g.font = '15px "Comic Sans MS", "Segoe Print", cursive, sans-serif';
    g.textAlign = 'center';
    g.fillText(note.text, 0, -8, 118);
    g.font = '13px sans-serif';
    g.fillText('🐾', 0, 24);
    g.restore();
  };

  CorgiEngine.prototype._drawCorgi = function () {
    var g = this.ctx;
    var name = this._currentFrameName();
    var f = this.frames[name];
    if (!f) return;
    var h = this._frameH(name);
    var w = f.width * (h / f.height);

    var bob = 0;
    if (name === 'walk1' || name === 'walk2') bob = Math.abs(Math.sin(this.animT * 14)) * 3;
    if (name === 'run1' || name === 'run2') bob = Math.abs(Math.sin(this.animT * 20)) * 5;
    if (this.state === 'idle') bob = Math.sin(this.animT * 2.2) * 1.5;
    if (this.state === 'sleep') bob = Math.sin(this.animT * 1.4) * 1.2;

    // shadow
    if (this.state !== 'fall' && !this.grabbed) {
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.beginPath();
      g.ellipse(this.x, this.y - 2, w * 0.36, 8, 0, 0, Math.PI * 2);
      g.fill();
    }

    g.save();
    g.translate(this.x, this.y - bob);
    var sy = 1;
    if (this.squash > 0) sy = 0.82 + 0.18 * (1 - this.squash / 0.16);
    g.scale(this.facing, sy);
    if (this.grabbed) g.rotate(0.08 * Math.sin(this.animT * 3));
    g.drawImage(f, -w / 2, -h, w, h);
    g.restore();

    // carried note
    if (this.carriedNote && this.statePhase === 2) {
      g.save();
      g.translate(this.x + this.facing * w * 0.34, this.y - h * 0.52);
      g.rotate(this.facing * 0.25 + Math.sin(this.animT * 10) * 0.06);
      g.fillStyle = '#fdf8e3';
      g.strokeStyle = '#d8ceae';
      g.fillRect(-26, -18, 52, 36);
      g.strokeRect(-26, -18, 52, 36);
      g.restore();
    }
  };

  global.CorgiEngine = CorgiEngine;
  global.CorgiEngine.POSE_NAMES = POSE_NAMES;
})(typeof window !== 'undefined' ? window : this);
