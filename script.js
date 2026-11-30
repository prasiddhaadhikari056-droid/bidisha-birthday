/* ==========================================================================
   CONFIG — Edit all names, messages, photos, and labels here
   ========================================================================== */
const CONFIG = {
  // Her name (used on the Cover and Finale screens)
  name: 'Luri',

  // Birthday message (preserves line breaks; use backticks `...` for multi-line text)
  message: `🎂❤️ **Happy Birthday, Bidisha!** ❤️🥳

Time really has its own beautiful ways of changing it's fade! Never imagined that a girl I first met at that 2nd floor would reconnect with me years later and become someone this close to my heart. 🥹❤️

Uhi chanchale swabhav ko timi, 90% tadpaune, 10% maya diye jasto garne manche lai janmadin ko dherai dherai subhakamana! 😂❤️

Jindagi ma first time kunai KT sanga bench ma baseko bhaneko sayad timi nai hau hola. 😅 And the girl who made me break my lifelong record of never eating anyone's jutho, not even my own family members'... it's youu! 😂❤️

Honestly, experiencing all these little firsts moments with you has been just AWESOME! 🫶✨

Kaile kai ekdam rare tarika le aauni voice message, NASA le receive garne signal bhanda, badi valuable lagxa.

Still that same childish, little girl! Bela bela ma ta lastai aauda garaunchhau ni! 😭😂 Tara k garnu yei baani na man pareko ho, teseile sakeko khapera basna nei thik lagxa,  ❤️

Ani timro mood swings ko ta kurai nagarum! Amaaa, maile kei garna napaaudai sabai auto-block, auto-message ekai choti activate huncha! 🤦‍♂️😂 Yeti chado mood-swing ta Omggg

But you know what? Paila ra aile timima khasai kei farak dekhdina. Timi jasto chhau, testai rahanu hai.  Your childishness, your mood swings, your chanchal nature, your little tantrums, and ra Tyo boli neiii ho k sabse mitho ta . ❤️


I may not say it every time, but you genuinely hold a special place in my life. Some people come into our lives unexpectedly and slowly become beautiful parts of our everyday stories. You're one of those people. ❤️

May your smile never fade, may all your little dreams come true, and may life give you countless reasons to be happy. Keep being the same crazy, adorable, unpredictable girl who makes ordinary moments feel special. 🌸✨

**Once again, Happy 20th Birthday, Bidisha!** 🎂🎉❤️

(Yedi aaja nei ho bhane! )😂🙈

Stay crazy, stay childish, stay beautiful, and  don't ever stop being LOVEABLE VERSION OF YOU! ❤️🫂`,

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

  // Screen 3: Photo Gallery
  galleryTitle: 'GALLARY SE KABHI HATA NA SAKE',
  gallerySubtitle: 'Tap any photo to look closer ♡',
  galleryNextLabel: 'Next',
  photos: [
    { src: './photos/photo-1.jpg', alt: 'Childhood portrait memory', thumbScale: 1.75 },
    { src: './photos/photo-2.jpg', alt: 'School days memory', thumbScale: 1.08 },
    { src: './photos/photo-3.jpg', alt: 'Cafe window memory' },
    { src: './photos/photo-4.jpg', alt: 'Sunny window pose' },
    { src: './photos/photo-5.jpg', alt: 'Balcony portrait in red' },
    { src: './photos/photo-6.jpg', alt: 'Wooden window with rose' },
  ],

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
    gallery: $('screen-gallery'),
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

    $('gallery-title').textContent = CONFIG.galleryTitle;
    $('gallery-subtitle').textContent = CONFIG.gallerySubtitle;
    $('gallery-next-btn').textContent = CONFIG.galleryNextLabel;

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
      }, 260);
    }

    nextEl.classList.remove('is-leaving');
    nextEl.classList.add('is-active');
    nextEl.setAttribute('aria-hidden', 'false');

    currentScreenKey = nextKey;

    if (nextKey === 'scratch') {
      initOrResizeScratch(false);
    } else if (nextKey === 'gallery') {
      $('gallery-stage').scrollTop = 0;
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
    const baseGrad = ctx.createLinearGradient(0, 0, width, height);
    baseGrad.addColorStop(0, '#f7d6e0');
    baseGrad.addColorStop(0.28, '#f2b5d4');
    baseGrad.addColorStop(0.54, '#fae1dd');
    baseGrad.addColorStop(0.78, '#e8c5e5');
    baseGrad.addColorStop(1, '#f4c2d7');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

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
      scratchUnder.scrollTop = 0;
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
     Screen 3: Photo Gallery & Lightbox
     ======================================================================== */
  const galleryGrid = $('gallery-grid');
  const lightbox = $('photo-lightbox');
  const lightboxImg = $('lightbox-img');
  const lightboxCounter = $('lightbox-counter');
  let activePhotoIndex = 0;

  function renderGallery() {
    galleryGrid.innerHTML = '';

    CONFIG.photos.forEach((photo, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'photo-card';
      card.setAttribute('aria-label', `View photo ${index + 1} of ${CONFIG.photos.length}`);

      const frame = document.createElement('div');
      frame.className = 'photo-frame';

      const img = document.createElement('img');
      img.className = 'photo-thumb';
      img.src = photo.src;
      img.alt = photo.alt || `Memory ${index + 1}`;
      img.loading = 'lazy';
      if (photo.thumbScale) {
        img.style.setProperty('--thumb-scale', String(photo.thumbScale));
      }

      const heartLabel = document.createElement('span');
      heartLabel.className = 'photo-card-heart';
      heartLabel.setAttribute('aria-hidden', 'true');
      heartLabel.textContent = '♡';

      frame.appendChild(img);
      card.appendChild(frame);
      card.appendChild(heartLabel);
      card.addEventListener('click', () => openLightbox(index));
      galleryGrid.appendChild(card);
    });
  }

  function updateLightboxView() {
    const total = CONFIG.photos.length;
    if (!total) return;
    activePhotoIndex = (activePhotoIndex + total) % total;
    const item = CONFIG.photos[activePhotoIndex];
    lightboxImg.src = item.src;
    lightboxImg.alt = item.alt || `Memory ${activePhotoIndex + 1}`;
    lightboxCounter.textContent = `${activePhotoIndex + 1} / ${total}`;
  }

  function openLightbox(index) {
    activePhotoIndex = index;
    updateLightboxView();
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
  }

  function closeLightbox() {
    if (!lightbox.classList.contains('is-open')) return;
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
  }

  function setupGalleryAndLightbox() {
    renderGallery();

    $('lightbox-close').addEventListener('click', closeLightbox);
    $('lightbox-prev').addEventListener('click', () => {
      activePhotoIndex -= 1;
      updateLightboxView();
    });
    $('lightbox-next').addEventListener('click', () => {
      activePhotoIndex += 1;
      updateLightboxView();
    });

    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) {
        closeLightbox();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('is-open')) return;
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowLeft') {
        activePhotoIndex -= 1;
        updateLightboxView();
      } else if (e.key === 'ArrowRight') {
        activePhotoIndex += 1;
        updateLightboxView();
      }
    });
  }

  /* ========================================================================
     Replay & Event Wiring
     ======================================================================== */
  function replayExperience() {
    clearConfetti();
    closeLightbox();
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
    }
  }

  function init() {
    applyConfigText();
    setupMusicToggle();
    setupScratchEvents();
    setupGalleryAndLightbox();

    $('cover-cta').addEventListener('click', () => goToScreen('scratch'));
    $('screen-cover').addEventListener('click', (e) => {
      if (e.target.closest('.cover-card')) {
        goToScreen('scratch');
      }
    });

    scratchNextBtn.addEventListener('click', () => goToScreen('gallery'));
    $('gallery-next-btn').addEventListener('click', () => goToScreen('finale'));
    $('replay-btn').addEventListener('click', replayExperience);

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
