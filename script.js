/* ==========================================================================
   CONFIG — Edit all names, messages, labels, and gameplay numbers here
   ========================================================================== */
const CONFIG = {
  // Her name (used on the Cover and Finale screens)
  name: 'Luri',

  // Birthday message (preserves line breaks; use backticks `...` for multi-line text)
  message: `[YOUR MESSAGE]`,

  // Mini-game goal
  targetScore: 15,

  // Scratch threshold (0.55 = 55% scratched triggers auto-clear)
  scratchThreshold: 0.55,

  // Screen 1: Cover
  coverTitle: 'Something for you, {name}…',
  coverHint: 'scratch to reveal',

  // Screen 2: Scratch card
  scratchHeading: 'A little note for you',
  scratchSurfaceHint: 'Scratch here ✨',
  scratchInstruction: 'Rub with your finger or mouse',
  scratchNextLabel: 'Next',

  // Screen 3: Mini-game
  gameTitle: 'Catch the hearts',
  gameHowToPlay: 'Drag, move, or use ← → keys to catch hearts. Golden hearts = +3!',

  // Screen 4: Finale
  finaleTitle: 'Happy Birthday, {name}',
  finaleClosing: 'You caught my heart a long time ago.',
  replayLabel: 'Replay',
};

(() => {
  'use strict';

  /* ========================================================================
     Helpers & DOM References
     ======================================================================== */
  const $ = (id) => document.getElementById(id);
  const formatName = (template) => template.replace(/\{name\}/g, CONFIG.name);
  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
  const rand = (min, max) => Math.random() * (max - min) + min;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  const screens = {
    cover: $('screen-cover'),
    scratch: $('screen-scratch'),
    game: $('screen-game'),
    finale: $('screen-finale'),
  };

  let currentScreenKey = 'cover';

  /* Populate static text from CONFIG */
  function applyConfigText() {
    $('cover-title').textContent = formatName(CONFIG.coverTitle);
    $('cover-hint-text').textContent = CONFIG.coverHint;

    $('scratch-heading').textContent = CONFIG.scratchHeading;
    $('birthday-message').textContent = CONFIG.message;
    $('scratch-instruction').textContent = CONFIG.scratchInstruction;
    $('scratch-next-btn').textContent = CONFIG.scratchNextLabel;

    $('game-title').textContent = CONFIG.gameTitle;
    $('target-score-value').textContent = String(CONFIG.targetScore);
    $('game-howto').textContent = CONFIG.gameHowToPlay;

    $('finale-title').textContent = formatName(CONFIG.finaleTitle);
    $('finale-closing').textContent = CONFIG.finaleClosing;
    $('replay-btn').textContent = CONFIG.replayLabel;
  }

  /* ========================================================================
     Screen Navigation (smooth fade/slide)
     ======================================================================== */
  function goToScreen(nextKey) {
    if (nextKey === currentScreenKey) return;
    const prevEl = screens[currentScreenKey];
    const nextEl = screens[nextKey];
    if (!nextEl) return;

    if (prevEl) {
      prevEl.classList.remove('is-active');
      prevEl.classList.add('is-leaving');
      prevEl.setAttribute('aria-hidden', 'true');
      window.setTimeout(() => {
        prevEl.classList.remove('is-leaving');
      }, 700);
    }

    nextEl.classList.remove('is-leaving');
    nextEl.classList.add('is-active');
    nextEl.setAttribute('aria-hidden', 'false');

    const leavingKey = currentScreenKey;
    currentScreenKey = nextKey;

    if (leavingKey === 'game') {
      stopGameLoop();
    }

    if (nextKey === 'scratch') {
      initOrResizeScratch(false);
    } else if (nextKey === 'game') {
      startGame();
    } else if (nextKey === 'finale') {
      launchFinaleConfetti();
    }
  }

  /* ========================================================================
     Optional Background Music (muted by default, fails silently if missing)
     ======================================================================== */
  function setupMusicToggle() {
    const audio = $('bg-music');
    const toggleBtn = $('music-toggle');
    const labelEl = toggleBtn.querySelector('.music-label');
    let isPlaying = false;
    let musicUnavailable = false;

    const setUI = (playing) => {
      isPlaying = playing;
      toggleBtn.setAttribute('aria-pressed', String(playing));
      labelEl.textContent = playing ? 'On' : 'Off';
    };

    audio.addEventListener('error', () => {
      musicUnavailable = true;
      setUI(false);
    });

    toggleBtn.addEventListener('click', async () => {
      if (isPlaying) {
        audio.pause();
        setUI(false);
        return;
      }

      if (musicUnavailable) {
        return;
      }

      try {
        audio.volume = 0.45;
        await audio.play();
        setUI(true);
      } catch {
        // Fails silently if ./music.mp3 does not exist or playback is blocked
        setUI(false);
      }
    });
  }

  /* ========================================================================
     Haptic Feedback (graceful fallback when unsupported)
     ======================================================================== */
  function triggerHaptic(isGolden) {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    try {
      navigator.vibrate(isGolden ? [20, 28, 32] : 16);
    } catch {
      // Ignore if blocked by browser policy
    }
  }

  /* ========================================================================
     Shared Canvas Shape Helpers
     ======================================================================== */
  function drawHeartPath(ctx, x, y, size) {
    const topCurveHeight = size * 0.3;
    ctx.beginPath();
    ctx.moveTo(x, y + topCurveHeight);
    ctx.bezierCurveTo(x, y, x - size / 2, y, x - size / 2, y + topCurveHeight);
    ctx.bezierCurveTo(
      x - size / 2,
      y + (size + topCurveHeight) / 2,
      x,
      y + (size + topCurveHeight) / 1.15,
      x,
      y + size
    );
    ctx.bezierCurveTo(
      x,
      y + (size + topCurveHeight) / 1.15,
      x + size / 2,
      y + (size + topCurveHeight) / 2,
      x + size / 2,
      y + topCurveHeight
    );
    ctx.bezierCurveTo(x + size / 2, y, x, y, x, y + topCurveHeight);
    ctx.closePath();
  }

  function resizeDprCanvas(canvas, width, height) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, dpr, width, height };
  }

  /* ========================================================================
     Ambient Floating Pastel Hearts & Sparkles (#bg-canvas)
     ======================================================================== */
  const bgCanvas = $('bg-canvas');
  let bgCtx = null;
  let bgWidth = window.innerWidth;
  let bgHeight = window.innerHeight;
  let bgParticles = [];
  let bgRafId = null;
  let bgLastTime = 0;

  function createBgParticles() {
    const count = Math.min(22, Math.max(12, Math.floor((bgWidth * bgHeight) / 36000)));
    bgParticles = Array.from({ length: count }, (_, i) => ({
      x: rand(0, bgWidth),
      y: rand(0, bgHeight),
      size: rand(10, 22),
      speedY: rand(10, 24),
      swayAmp: rand(8, 22),
      swaySpeed: rand(0.5, 1.3),
      phase: rand(0, Math.PI * 2),
      alpha: rand(0.14, 0.34),
      kind: i % 3 === 0 ? 'sparkle' : 'heart',
      color: ['#ffb3c6', '#ffd6e0', '#e5d4ff', '#ffd6ba'][i % 4],
    }));
  }

  function resizeBgCanvas() {
    const sized = resizeDprCanvas(bgCanvas, window.innerWidth, window.innerHeight);
    bgCtx = sized.ctx;
    bgWidth = sized.width;
    bgHeight = sized.height;
    if (bgParticles.length === 0) {
      createBgParticles();
    }
    if (prefersReducedMotion()) {
      drawBgFrame(0);
    }
  }

  function drawBgFrame(elapsedSec) {
    if (!bgCtx) return;
    bgCtx.clearRect(0, 0, bgWidth, bgHeight);

    for (const p of bgParticles) {
      const sway = Math.sin(elapsedSec * p.swaySpeed + p.phase) * p.swayAmp;
      const px = p.x + sway;
      const py = p.y;

      bgCtx.save();
      bgCtx.globalAlpha = p.alpha;
      bgCtx.fillStyle = p.color;

      if (p.kind === 'heart') {
        drawHeartPath(bgCtx, px, py - p.size * 0.5, p.size);
        bgCtx.fill();
      } else {
        const r = p.size * 0.36;
        bgCtx.translate(px, py);
        bgCtx.beginPath();
        bgCtx.moveTo(0, -r);
        bgCtx.quadraticCurveTo(0, 0, r, 0);
        bgCtx.quadraticCurveTo(0, 0, 0, r);
        bgCtx.quadraticCurveTo(0, 0, -r, 0);
        bgCtx.quadraticCurveTo(0, 0, 0, -r);
        bgCtx.fill();
      }
      bgCtx.restore();
    }
  }

  function tickBg(timestamp) {
    if (!bgLastTime) bgLastTime = timestamp;
    const dt = Math.min(0.05, (timestamp - bgLastTime) / 1000);
    bgLastTime = timestamp;

    if (!prefersReducedMotion()) {
      for (const p of bgParticles) {
        p.y -= p.speedY * dt;
        if (p.y < -30) {
          p.y = bgHeight + 30;
          p.x = rand(0, bgWidth);
        }
      }
      drawBgFrame(timestamp / 1000);
      bgRafId = window.requestAnimationFrame(tickBg);
    } else {
      drawBgFrame(0);
      bgRafId = null;
    }
  }

  function startBgAnimation() {
    if (bgRafId) window.cancelAnimationFrame(bgRafId);
    bgLastTime = 0;
    bgRafId = window.requestAnimationFrame(tickBg);
  }

  /* ========================================================================
     Custom Canvas Confetti Engine (#confetti-canvas)
     ======================================================================== */
  const confettiCanvas = $('confetti-canvas');
  let confettiCtx = null;
  let confettiW = window.innerWidth;
  let confettiH = window.innerHeight;
  let confettiPieces = [];
  let confettiRafId = null;
  let confettiLastTime = 0;
  let finaleWaveTimer = null;

  const CONFETTI_COLORS = [
    '#ff8fab',
    '#ffb3c6',
    '#ffd166',
    '#cdb4db',
    '#bde0fe',
    '#ffcad4',
    '#ffe5b4',
  ];

  function resizeConfettiCanvas() {
    const sized = resizeDprCanvas(confettiCanvas, window.innerWidth, window.innerHeight);
    confettiCtx = sized.ctx;
    confettiW = sized.width;
    confettiH = sized.height;
  }

  function spawnConfettiBurst({
    count = 60,
    originX = confettiW * 0.5,
    originY = confettiH * 0.45,
    spread = Math.PI * 1.4,
    baseAngle = -Math.PI / 2,
    speedMin = 220,
    speedMax = 620,
  } = {}) {
    if (prefersReducedMotion()) return;

    for (let i = 0; i < count; i++) {
      const angle = baseAngle + rand(-spread / 2, spread / 2);
      const speed = rand(speedMin, speedMax);
      confettiPieces.push({
        x: originX + rand(-24, 24),
        y: originY + rand(-18, 18),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: rand(420, 620),
        drag: rand(0.985, 0.994),
        size: rand(6, 12),
        rotation: rand(0, Math.PI * 2),
        rotSpeed: rand(-8, 8),
        wobblePhase: rand(0, Math.PI * 2),
        wobbleSpeed: rand(5, 11),
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        shape: i % 5 === 0 ? 'heart' : i % 3 === 0 ? 'circle' : 'ribbon',
        alpha: 1,
        life: 0,
        maxLife: rand(2.2, 3.6),
      });
    }

    if (!confettiRafId) {
      confettiLastTime = 0;
      confettiRafId = window.requestAnimationFrame(tickConfetti);
    }
  }

  function tickConfetti(timestamp) {
    if (!confettiLastTime) confettiLastTime = timestamp;
    const dt = Math.min(0.05, (timestamp - confettiLastTime) / 1000);
    confettiLastTime = timestamp;

    if (!confettiCtx) return;
    confettiCtx.clearRect(0, 0, confettiW, confettiH);

    for (let i = confettiPieces.length - 1; i >= 0; i--) {
      const p = confettiPieces[i];
      p.life += dt;
      if (p.life >= p.maxLife || p.y > confettiH + 40) {
        confettiPieces.splice(i, 1);
        continue;
      }

      const dragFactor = Math.pow(p.drag, dt * 60);
      p.vx *= dragFactor;
      p.vy = p.vy * dragFactor + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.rotSpeed * dt;
      p.wobblePhase += p.wobbleSpeed * dt;

      const fadeStart = p.maxLife * 0.65;
      p.alpha = p.life > fadeStart ? clamp(1 - (p.life - fadeStart) / (p.maxLife - fadeStart), 0, 1) : 1;

      confettiCtx.save();
      confettiCtx.globalAlpha = p.alpha;
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate(p.rotation);
      confettiCtx.scale(1, Math.cos(p.wobblePhase));
      confettiCtx.fillStyle = p.color;

      if (p.shape === 'heart') {
        drawHeartPath(confettiCtx, 0, -p.size * 0.5, p.size);
        confettiCtx.fill();
      } else if (p.shape === 'circle') {
        confettiCtx.beginPath();
        confettiCtx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
        confettiCtx.fill();
      } else {
        confettiCtx.fillRect(-p.size * 0.5, -p.size * 0.28, p.size, p.size * 0.56);
      }
      confettiCtx.restore();
    }

    if (confettiPieces.length > 0) {
      confettiRafId = window.requestAnimationFrame(tickConfetti);
    } else {
      confettiRafId = null;
      confettiCtx.clearRect(0, 0, confettiW, confettiH);
    }
  }

  function clearConfetti() {
    if (finaleWaveTimer) {
      window.clearTimeout(finaleWaveTimer);
      finaleWaveTimer = null;
    }
    confettiPieces = [];
    if (confettiRafId) {
      window.cancelAnimationFrame(confettiRafId);
      confettiRafId = null;
    }
    if (confettiCtx) {
      confettiCtx.clearRect(0, 0, confettiW, confettiH);
    }
  }

  function launchFinaleConfetti() {
    clearConfetti();
    if (prefersReducedMotion()) return;

    // Main center burst + side cannons
    spawnConfettiBurst({
      count: 95,
      originX: confettiW * 0.5,
      originY: confettiH * 0.42,
      spread: Math.PI * 1.6,
      speedMin: 240,
      speedMax: 720,
    });
    spawnConfettiBurst({
      count: 45,
      originX: confettiW * 0.14,
      originY: confettiH * 0.72,
      baseAngle: -Math.PI * 0.36,
      spread: 0.7,
      speedMin: 420,
      speedMax: 780,
    });
    spawnConfettiBurst({
      count: 45,
      originX: confettiW * 0.86,
      originY: confettiH * 0.72,
      baseAngle: -Math.PI * 0.64,
      spread: 0.7,
      speedMin: 420,
      speedMax: 780,
    });

    // Second gentle celebratory wave
    finaleWaveTimer = window.setTimeout(() => {
      if (currentScreenKey !== 'finale') return;
      spawnConfettiBurst({
        count: 75,
        originX: confettiW * 0.5,
        originY: confettiH * 0.25,
        baseAngle: Math.PI * 0.5,
        spread: Math.PI * 1.3,
        speedMin: 120,
        speedMax: 420,
      });
    }, 650);
  }

  /* ========================================================================
     Screen 2: Scratch Card (#scratch-canvas)
     ======================================================================== */
  const scratchWrap = $('scratch-card-wrap');
  const scratchUnder = $('scratch-card-under');
  const scratchCanvas = $('scratch-canvas');
  const scratchInstruction = $('scratch-instruction');
  const scratchNextBtn = $('scratch-next-btn');

  const scratchState = {
    ctx: null,
    width: 0,
    height: 0,
    dpr: 1,
    isDrawing: false,
    activePointerId: null,
    lastX: 0,
    lastY: 0,
    lastCheckTime: 0,
    cleared: false,
    initialized: false,
  };

  function paintMetallicSurface(ctx, width, height) {
    // Base pastel rose-gold / champagne shimmer gradient
    const baseGrad = ctx.createLinearGradient(0, 0, width, height);
    baseGrad.addColorStop(0, '#f7d6e0');
    baseGrad.addColorStop(0.28, '#f2b5d4');
    baseGrad.addColorStop(0.54, '#fae1dd');
    baseGrad.addColorStop(0.78, '#e8c5e5');
    baseGrad.addColorStop(1, '#f4c2d7');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    // Diagonal metallic sheen bands
    ctx.save();
    for (let i = -height; i < width + height; i += 34) {
      const bandGrad = ctx.createLinearGradient(i, 0, i + 26, height);
      bandGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      bandGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.28)');
      bandGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = bandGrad;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 18, 0);
      ctx.lineTo(i + 18 - height * 0.45, height);
      ctx.lineTo(i - height * 0.45, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Fine glitter speckles (deterministic pattern so resize stays consistent)
    ctx.save();
    for (let i = 0; i < 110; i++) {
      const gx = ((i * 73 + 19) % 1000) / 1000 * width;
      const gy = ((i * 137 + 43) % 1000) / 1000 * height;
      const r = (i % 3) * 0.55 + 0.7;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.75)' : 'rgba(255, 232, 185, 0.65)';
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Subtle border inset & prompt label
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, width - 20, height - 20);

    ctx.fillStyle = 'rgba(110, 66, 86, 0.78)';
    ctx.font = '700 18px Nunito, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(CONFIG.scratchSurfaceHint, width / 2, height / 2);
    ctx.restore();
  }

  function initOrResizeScratch(forceReset) {
    const width = scratchWrap.clientWidth;
    const height = scratchWrap.clientHeight;
    if (!width || !height) return;

    // Preserve partial scratches across viewport resizes
    let snapshot = null;
    if (!forceReset && scratchState.initialized && !scratchState.cleared && scratchCanvas.width > 0) {
      snapshot = document.createElement('canvas');
      snapshot.width = scratchCanvas.width;
      snapshot.height = scratchCanvas.height;
      snapshot.getContext('2d').drawImage(scratchCanvas, 0, 0);
    }

    const sized = resizeDprCanvas(scratchCanvas, width, height);
    scratchState.ctx = sized.ctx;
    scratchState.dpr = sized.dpr;
    scratchState.width = width;
    scratchState.height = height;

    if (forceReset || !scratchState.initialized) {
      scratchState.cleared = false;
      scratchState.isDrawing = false;
      scratchState.activePointerId = null;
      scratchCanvas.classList.remove('is-cleared');
      scratchInstruction.classList.remove('is-hidden');
      scratchNextBtn.classList.add('is-hidden');
      scratchNextBtn.classList.remove('is-visible');

      scratchState.ctx.globalCompositeOperation = 'source-over';
      paintMetallicSurface(scratchState.ctx, width, height);
      scratchState.initialized = true;
    } else if (snapshot && !scratchState.cleared) {
      scratchState.ctx.globalCompositeOperation = 'source-over';
      scratchState.ctx.clearRect(0, 0, width, height);
      scratchState.ctx.drawImage(snapshot, 0, 0, width, height);
    }

    // Reveal the underlying message container only after the metallic canvas is painted
    scratchUnder.classList.add('is-ready');
  }

  function getScratchPoint(event) {
    const rect = scratchCanvas.getBoundingClientRect();
    const scaleX = rect.width ? scratchState.width / rect.width : 1;
    const scaleY = rect.height ? scratchState.height / rect.height : 1;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function scratchAt(x, y, fromX, fromY) {
    const ctx = scratchState.ctx;
    if (!ctx || scratchState.cleared) return;

    const brushRadius = clamp(Math.min(scratchState.width, scratchState.height) * 0.085, 20, 30);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000';
    ctx.fillStyle = '#000';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushRadius * 2;

    if (fromX !== undefined && fromY !== undefined) {
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.lineTo(x, y);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(x, y, brushRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function measureScratchedFraction() {
    const { width, height } = scratchCanvas;
    if (!width || !height || !scratchState.ctx) return 0;

    const imgData = scratchState.ctx.getImageData(0, 0, width, height).data;
    // Sample every 4th pixel for fast mobile performance
    const step = 16;
    let total = 0;
    let cleared = 0;
    for (let i = 3; i < imgData.length; i += step) {
      total++;
      if (imgData[i] < 128) cleared++;
    }
    return total > 0 ? cleared / total : 0;
  }

  function checkScratchCompletion(force = false) {
    if (scratchState.cleared) return;
    const now = performance.now();
    if (!force && now - scratchState.lastCheckTime < 90) return;
    scratchState.lastCheckTime = now;

    if (measureScratchedFraction() >= CONFIG.scratchThreshold) {
      scratchState.cleared = true;
      scratchState.isDrawing = false;
      scratchCanvas.classList.add('is-cleared');
      scratchInstruction.classList.add('is-hidden');
      scratchNextBtn.classList.remove('is-hidden');
      scratchNextBtn.classList.add('is-visible');

      const rect = scratchWrap.getBoundingClientRect();
      spawnConfettiBurst({
        count: 55,
        originX: rect.left + rect.width / 2,
        originY: rect.top + rect.height / 2,
        spread: Math.PI * 1.5,
        speedMin: 180,
        speedMax: 480,
      });
    }
  }

  function setupScratchEvents() {
    scratchCanvas.addEventListener('pointerdown', (e) => {
      if (scratchState.cleared) return;
      e.preventDefault();
      scratchState.isDrawing = true;
      scratchState.activePointerId = e.pointerId;
      try {
        scratchCanvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
      const pt = getScratchPoint(e);
      scratchState.lastX = pt.x;
      scratchState.lastY = pt.y;
      scratchAt(pt.x, pt.y);
      checkScratchCompletion(false);
    });

    scratchCanvas.addEventListener('pointermove', (e) => {
      if (!scratchState.isDrawing || scratchState.cleared) return;
      if (scratchState.activePointerId !== null && e.pointerId !== scratchState.activePointerId) return;
      e.preventDefault();
      const pt = getScratchPoint(e);
      scratchAt(pt.x, pt.y, scratchState.lastX, scratchState.lastY);
      scratchState.lastX = pt.x;
      scratchState.lastY = pt.y;
      checkScratchCompletion(false);
    });

    const endScratch = (e) => {
      if (!scratchState.isDrawing) return;
      if (scratchState.activePointerId !== null && e.pointerId !== scratchState.activePointerId) return;
      scratchState.isDrawing = false;
      scratchState.activePointerId = null;
      checkScratchCompletion(true);
    };

    scratchCanvas.addEventListener('pointerup', endScratch);
    scratchCanvas.addEventListener('pointercancel', endScratch);
  }

  /* ========================================================================
     Screen 3: Mini-Game "Catch the hearts" (#game-canvas)
     ======================================================================== */
  const gameStage = $('game-stage');
  const gameCanvas = $('game-canvas');
  const scoreValueEl = $('score-value');
  const scoreProgressEl = $('score-progress');

  const gameState = {
    ctx: null,
    width: 0,
    height: 0,
    score: 0,
    won: false,
    rafId: null,
    lastTime: 0,
    spawnTimer: 0,
    basketX: 0,
    targetBasketX: null,
    basketWidth: 88,
    basketHeight: 42,
    basketBounce: 0,
    keys: { left: false, right: false },
    pointerDragging: false,
    hearts: [],
    popups: [],
    sparkles: [],
  };

  function resizeGameCanvas() {
    const width = gameStage.clientWidth;
    const height = gameStage.clientHeight;
    if (!width || !height) return;

    const prevWidth = gameState.width || width;
    const sized = resizeDprCanvas(gameCanvas, width, height);
    gameState.ctx = sized.ctx;
    gameState.width = width;
    gameState.height = height;
    gameState.basketWidth = clamp(width * 0.22, 74, 102);

    if (gameState.basketX === 0) {
      gameState.basketX = width / 2;
    } else {
      gameState.basketX = clamp((gameState.basketX / prevWidth) * width, gameState.basketWidth / 2, width - gameState.basketWidth / 2);
    }
  }

  function updateScoreUI() {
    scoreValueEl.textContent = String(gameState.score);
    const pct = clamp((gameState.score / CONFIG.targetScore) * 100, 0, 100);
    scoreProgressEl.style.width = `${pct}%`;
  }

  function spawnFallingHeart() {
    const progress = gameState.score / CONFIG.targetScore;
    const isGolden = Math.random() < 0.14;
    const size = isGolden ? rand(26, 30) : rand(24, 32);
    const margin = size * 0.8 + 12;
    const baseSpeed = lerp(135, 250, progress);

    gameState.hearts.push({
      x: rand(margin, Math.max(margin + 1, gameState.width - margin)),
      y: -size,
      size,
      vy: isGolden ? baseSpeed * 1.18 : rand(baseSpeed * 0.88, baseSpeed * 1.12),
      swayAmp: rand(8, 22),
      swayFreq: rand(1.4, 2.8),
      phase: rand(0, Math.PI * 2),
      isGolden,
      points: isGolden ? 3 : 1,
      color: isGolden
        ? '#ffd166'
        : ['#ff7aa2', '#ff9ebb', '#fb6f92', '#d7a9e3'][Math.floor(Math.random() * 4)],
    });
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function spawnCatchEffects(x, y, isGolden, points) {
    gameState.popups.push({
      x,
      y: y - 10,
      text: `+${points}${isGolden ? ' ✨' : ''}`,
      color: isGolden ? '#d98a00' : '#e84a76',
      life: 0,
      maxLife: 0.75,
    });

    const particleCount = isGolden ? 12 : 7;
    for (let i = 0; i < particleCount; i++) {
      const angle = (Math.PI * 2 * i) / particleCount + rand(-0.2, 0.2);
      const speed = rand(50, isGolden ? 170 : 120);
      gameState.sparkles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        radius: rand(2.5, 4.5),
        color: isGolden ? '#ffd166' : '#ff8fab',
        life: 0,
        maxLife: 0.5,
      });
    }
  }

  function drawBasket(ctx, x, y, width, height, bounceOffset) {
    const drawY = y + bounceOffset;
    const halfW = width / 2;

    ctx.save();

    // Soft shadow under basket
    ctx.fillStyle = 'rgba(180, 105, 135, 0.16)';
    ctx.beginPath();
    ctx.ellipse(x, y + height + 5, halfW * 0.78, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Basket body (rounded trapezoid)
    const bodyGrad = ctx.createLinearGradient(x - halfW, drawY, x + halfW, drawY + height);
    bodyGrad.addColorStop(0, '#ffd6ba');
    bodyGrad.addColorStop(0.5, '#f4b89a');
    bodyGrad.addColorStop(1, '#e89f82');

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(x - halfW + 4, drawY + 8);
    ctx.lineTo(x + halfW - 4, drawY + 8);
    ctx.quadraticCurveTo(x + halfW - 8, drawY + height, x + halfW * 0.62, drawY + height);
    ctx.lineTo(x - halfW * 0.62, drawY + height);
    ctx.quadraticCurveTo(x - halfW + 8, drawY + height, x - halfW + 4, drawY + 8);
    ctx.closePath();
    ctx.fill();

    // Subtle woven texture lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.5;
    for (let row = 1; row <= 2; row++) {
      const ry = drawY + 8 + (height - 10) * (row / 3);
      const inset = row * 5 + 4;
      ctx.beginPath();
      ctx.moveTo(x - halfW + inset, ry);
      ctx.lineTo(x + halfW - inset, ry);
      ctx.stroke();
    }

    // Pastel pink rim
    const rimGrad = ctx.createLinearGradient(x - halfW, drawY, x + halfW, drawY + 12);
    rimGrad.addColorStop(0, '#ff9ebb');
    rimGrad.addColorStop(1, '#ff7aa2');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x - halfW - 3, drawY, width + 6, 12, 6);
    } else {
      ctx.rect(x - halfW - 3, drawY, width + 6, 12);
    }
    ctx.fill();

    // Cute heart badge on front
    ctx.fillStyle = '#fff5f8';
    drawHeartPath(ctx, x, drawY + height * 0.44, 13);
    ctx.fill();

    ctx.restore();
  }

  function drawFallingHeart(ctx, heart, timeSec) {
    const drawX = clamp(
      heart.x + Math.sin(timeSec * heart.swayFreq + heart.phase) * heart.swayAmp,
      heart.size * 0.6,
      gameState.width - heart.size * 0.6
    );
    heart.renderX = drawX;

    ctx.save();
    if (heart.isGolden) {
      ctx.shadowColor = 'rgba(255, 209, 102, 0.75)';
      ctx.shadowBlur = 14;
    } else {
      ctx.shadowColor = 'rgba(255, 143, 171, 0.35)';
      ctx.shadowBlur = 8;
    }

    ctx.fillStyle = heart.color;
    drawHeartPath(ctx, drawX, heart.y, heart.size);
    ctx.fill();

    // Glossy highlight dot
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(drawX - heart.size * 0.18, heart.y + heart.size * 0.28, heart.size * 0.11, heart.size * 0.07, -0.5, 0, Math.PI * 2);
    ctx.fill();

    if (heart.isGolden) {
      const pulse = 1 + Math.sin(timeSec * 6) * 0.12;
      ctx.fillStyle = '#fff9db';
      ctx.beginPath();
      ctx.arc(drawX + heart.size * 0.32, heart.y + heart.size * 0.12, 2.6 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function tickGame(timestamp) {
    if (currentScreenKey !== 'game') {
      gameState.rafId = null;
      return;
    }

    if (!gameState.lastTime) gameState.lastTime = timestamp;
    const dt = Math.min(0.05, (timestamp - gameState.lastTime) / 1000);
    gameState.lastTime = timestamp;

    const ctx = gameState.ctx;
    const { width, height, basketWidth, basketHeight } = gameState;
    if (!ctx || !width || !height) {
      gameState.rafId = window.requestAnimationFrame(tickGame);
      return;
    }

    const halfBasket = basketWidth / 2 + 4;
    const keyboardSpeed = Math.max(380, width * 0.85);

    if (gameState.keys.left && !gameState.keys.right) {
      gameState.targetBasketX = null;
      gameState.basketX -= keyboardSpeed * dt;
    } else if (gameState.keys.right && !gameState.keys.left) {
      gameState.targetBasketX = null;
      gameState.basketX += keyboardSpeed * dt;
    } else if (gameState.targetBasketX !== null) {
      // Smoothly follow pointer while staying snappy
      const followRate = prefersReducedMotion() ? 1 : clamp(dt * 24, 0, 1);
      gameState.basketX = lerp(gameState.basketX, gameState.targetBasketX, followRate);
    }

    gameState.basketX = clamp(gameState.basketX, halfBasket, width - halfBasket);
    const basketY = height - basketHeight - 18;

    // Decay basket bounce
    if (gameState.basketBounce > 0) {
      gameState.basketBounce = Math.max(0, gameState.basketBounce - dt * 28);
    }

    // Spawn hearts at increasing tempo until target score is reached
    if (!gameState.won) {
      const progress = gameState.score / CONFIG.targetScore;
      const spawnInterval = lerp(0.88, 0.48, progress);
      gameState.spawnTimer += dt;
      if (gameState.spawnTimer >= spawnInterval) {
        gameState.spawnTimer = 0;
        spawnFallingHeart();
      }
    }

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    const timeSec = timestamp / 1000;

    // Update & draw falling hearts
    for (let i = gameState.hearts.length - 1; i >= 0; i--) {
      const h = gameState.hearts[i];
      h.y += h.vy * dt;

      drawFallingHeart(ctx, h, timeSec);

      const heartCenterX = h.renderX ?? h.x;
      const heartBottomY = h.y + h.size * 0.82;
      const catchTop = basketY - 4;
      const catchBottom = basketY + basketHeight * 0.72;
      const catchHalfW = basketWidth * 0.56;

      if (
        !gameState.won &&
        heartBottomY >= catchTop &&
        h.y <= catchBottom &&
        Math.abs(heartCenterX - gameState.basketX) <= catchHalfW
      ) {
        gameState.hearts.splice(i, 1);
        gameState.score = Math.min(CONFIG.targetScore, gameState.score + h.points);
        gameState.basketBounce = 6;
        updateScoreUI();
        spawnCatchEffects(heartCenterX, basketY, h.isGolden, h.points);
        triggerHaptic(h.isGolden);

        if (gameState.score >= CONFIG.targetScore && !gameState.won) {
          gameState.won = true;
          window.setTimeout(() => {
            if (currentScreenKey === 'game') {
              goToScreen('finale');
            }
          }, 480);
        }
        continue;
      }

      // Missed heart: no penalty, just remove once off-screen
      if (h.y > height + 40) {
        gameState.hearts.splice(i, 1);
      }
    }

    // Draw basket
    drawBasket(ctx, gameState.basketX, basketY, basketWidth, basketHeight, gameState.basketBounce);

    // Update & draw catch sparkles
    for (let i = gameState.sparkles.length - 1; i >= 0; i--) {
      const s = gameState.sparkles[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        gameState.sparkles.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 240 * dt;
      const alpha = 1 - s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Update & draw floating +1 / +3 popups
    for (let i = gameState.popups.length - 1; i >= 0; i--) {
      const pop = gameState.popups[i];
      pop.life += dt;
      if (pop.life >= pop.maxLife) {
        gameState.popups.splice(i, 1);
        continue;
      }
      pop.y -= 42 * dt;
      const alpha = 1 - pop.life / pop.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pop.color;
      ctx.font = '800 18px Nunito, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    gameState.rafId = window.requestAnimationFrame(tickGame);
  }

  function startGame() {
    stopGameLoop();
    resizeGameCanvas();
    gameState.score = 0;
    gameState.won = false;
    gameState.hearts = [];
    gameState.popups = [];
    gameState.sparkles = [];
    gameState.spawnTimer = 0.45;
    gameState.basketBounce = 0;
    gameState.basketX = gameState.width / 2;
    gameState.targetBasketX = null;
    updateScoreUI();

    // Spawn one welcoming heart right away
    spawnFallingHeart();
    gameState.lastTime = 0;
    gameState.rafId = window.requestAnimationFrame(tickGame);
  }

  function stopGameLoop() {
    if (gameState.rafId) {
      window.cancelAnimationFrame(gameState.rafId);
      gameState.rafId = null;
    }
    gameState.keys.left = false;
    gameState.keys.right = false;
    gameState.pointerDragging = false;
  }

  function setupGameControls() {
    const updatePointerX = (e) => {
      const rect = gameCanvas.getBoundingClientRect();
      if (!rect.width) return;
      gameState.targetBasketX = ((e.clientX - rect.left) / rect.width) * gameState.width;
    };

    gameCanvas.addEventListener('pointerdown', (e) => {
      if (currentScreenKey !== 'game') return;
      e.preventDefault();
      gameState.pointerDragging = true;
      try {
        gameCanvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if unsupported
      }
      updatePointerX(e);
    });

    gameCanvas.addEventListener('pointermove', (e) => {
      if (currentScreenKey !== 'game') return;
      // Touch/pen requires drag; mouse also responds smoothly when hovering over playfield
      if (gameState.pointerDragging || e.pointerType === 'mouse') {
        if (gameState.pointerDragging) e.preventDefault();
        updatePointerX(e);
      }
    });

    const stopPointerDrag = () => {
      gameState.pointerDragging = false;
    };

    gameCanvas.addEventListener('pointerup', stopPointerDrag);
    gameCanvas.addEventListener('pointercancel', stopPointerDrag);

    window.addEventListener('keydown', (e) => {
      if (currentScreenKey !== 'game') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        gameState.keys.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        gameState.keys.right = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        gameState.keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        gameState.keys.right = false;
      }
    });
  }

  /* ========================================================================
     Replay & Event Wiring
     ======================================================================== */
  function replayExperience() {
    clearConfetti();
    stopGameLoop();
    scratchState.initialized = false;
    scratchState.cleared = false;
    scratchCanvas.classList.remove('is-cleared');
    scratchUnder.classList.remove('is-ready');
    scratchInstruction.classList.remove('is-hidden');
    scratchNextBtn.classList.add('is-hidden');
    scratchNextBtn.classList.remove('is-visible');
    goToScreen('cover');
  }

  function handleResize() {
    resizeBgCanvas();
    resizeConfettiCanvas();
    if (currentScreenKey === 'scratch') {
      initOrResizeScratch(false);
    } else if (currentScreenKey === 'game') {
      resizeGameCanvas();
    }
  }

  function init() {
    applyConfigText();
    setupMusicToggle();
    setupScratchEvents();
    setupGameControls();

    // Cover screen CTA advances to Scratch Card
    $('cover-cta').addEventListener('click', () => goToScreen('scratch'));
    $('screen-cover').addEventListener('click', (e) => {
      if (e.target.closest('.cover-card')) {
        goToScreen('scratch');
      }
    });

    // Scratch screen Next button advances to Mini-game
    scratchNextBtn.addEventListener('click', () => goToScreen('game'));

    // Finale Replay button resets to Cover
    $('replay-btn').addEventListener('click', replayExperience);

    // Initial canvas setup & listeners
    resizeBgCanvas();
    resizeConfettiCanvas();
    startBgAnimation();

    window.addEventListener('resize', handleResize);
    reducedMotionQuery.addEventListener('change', () => {
      startBgAnimation();
    });
  }

  init();
})();
