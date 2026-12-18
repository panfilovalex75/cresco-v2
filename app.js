(() => {
  'use strict';

  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* =====================================================================
   * 1. PURE WEB AUDIO TACTILE SOUND ENGINE (OFF BY DEFAULT)
   * ===================================================================== */
  const SoundFX = (() => {
    let ctx = null;
    let enabled = false;

    function ensureCtx() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function tone(freq, dur, type = 'sine', gainVal = 0.045, slideTo = null) {
      if (!enabled) return;
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    return {
      isEnabled: () => enabled,
      toggle() {
        enabled = !enabled;
        if (enabled) {
          ensureCtx();
          tone(520, 0.09, 'sine', 0.04, 780);
        }
        return enabled;
      },
      click() { tone(620, 0.055, 'triangle', 0.032, 460); },
      tick() { tone(840, 0.03, 'sine', 0.022, 680); },
      sceneSwitch() {
        tone(380, 0.14, 'sine', 0.04, 580);
        setTimeout(() => tone(580, 0.12, 'triangle', 0.028, 720), 45);
      },
      error() {
        tone(190, 0.12, 'triangle', 0.05, 130);
        setTimeout(() => tone(155, 0.14, 'triangle', 0.045, 110), 85);
      },
      success() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          setTimeout(() => tone(f, 0.22, 'sine', 0.038), idx * 65);
        });
      },
      sweep() {
        tone(300, 0.28, 'sine', 0.035, 920);
      }
    };
  })();

  const soundToggleBtn = document.getElementById('soundToggle');
  if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
      const on = SoundFX.toggle();
      soundToggleBtn.setAttribute('aria-pressed', String(on));
      const lbl = soundToggleBtn.querySelector('.sound-label');
      if (lbl) lbl.textContent = on ? 'Звук: Вкл' : 'Звук: Выкл';
    });
  }

  /* =====================================================================
   * 2. SPRING PHYSICS HELPERS (DAMPED HARMONIC OSCILLATOR)
   * ===================================================================== */
  function springBounceElement(el) {
    if (!el || REDUCED_MOTION) return;
    let x = 1.26;
    let v = 0;
    const k = 260;
    const c = 18;
    let last = performance.now();
    if (el.__springRaf) cancelAnimationFrame(el.__springRaf);

    function step(now) {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      for (let i = 0; i < 4; i++) {
        const h = dt / 4;
        const a = -k * (x - 1) - c * v;
        v += a * h;
        x += v * h;
      }
      el.style.transform = `scale(${x.toFixed(4)})`;
      if (Math.abs(x - 1) > 0.002 || Math.abs(v) > 0.002) {
        el.__springRaf = requestAnimationFrame(step);
      } else {
        el.style.transform = '';
      }
    }
    el.__springRaf = requestAnimationFrame(step);
  }

  function springShakeElement(el) {
    if (!el || REDUCED_MOTION) return;
    let x = 14;
    let v = 0;
    const k = 680;
    const c = 22;
    let last = performance.now();
    if (el.__shakeRaf) cancelAnimationFrame(el.__shakeRaf);

    function step(now) {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      for (let i = 0; i < 4; i++) {
        const h = dt / 4;
        const a = -k * x - c * v;
        v += a * h;
        x += v * h;
      }
      el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
      if (Math.abs(x) > 0.15 || Math.abs(v) > 0.15) {
        el.__shakeRaf = requestAnimationFrame(step);
      } else {
        el.style.transform = '';
      }
    }
    el.__shakeRaf = requestAnimationFrame(step);
  }

  /* =====================================================================
   * 3. HEADER SCROLL & MOBILE MENU
   * ===================================================================== */
  const header = document.getElementById('siteHeader');
  const heroEl = document.getElementById('hero');
  const burgerBtn = document.getElementById('burgerBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');

  function syncHeaderTheme() {
    if (!header || !heroEl) return;
    const scrolled = window.scrollY > 40;
    const isLightScene = heroEl.dataset.scene === 'cleaning';
    header.classList.toggle('is-scrolled', scrolled);
    header.classList.toggle('is-light', !scrolled && isLightScene);
  }

  window.addEventListener('scroll', syncHeaderTheme, { passive: true });
  syncHeaderTheme();

  if (burgerBtn && mobileDrawer) {
    const closeDrawer = () => {
      mobileDrawer.classList.remove('open');
      mobileDrawer.setAttribute('aria-hidden', 'true');
      burgerBtn.setAttribute('aria-expanded', 'false');
    };
    burgerBtn.addEventListener('click', () => {
      const open = !mobileDrawer.classList.contains('open');
      mobileDrawer.classList.toggle('open', open);
      mobileDrawer.setAttribute('aria-hidden', String(!open));
      burgerBtn.setAttribute('aria-expanded', String(open));
      SoundFX.click();
    });
    mobileDrawer.querySelectorAll('a').forEach(a => a.addEventListener('click', closeDrawer));
  }

  /* =====================================================================
   * 4. HERO 4-SCENE INTERACTIVE CANVAS ENGINE
   * ===================================================================== */
  const SCENES = {
    warehouse: {
      kicker: 'Приоритет №1 · Складской аутсорсинг',
      title: 'Складской персонал по договору и табелю',
      lead: 'Погрузка и разгрузка фур, фасовка, упаковка и комплектация заказов. Сотрудники выходят в опрятной рабочей форме со старшим бригады, а учёт идёт по подписанному табелю.',
      sceneTag: '3D-сетка стеллажей',
      hint: 'Проведите по фону',
      imgWebp: 'assets/img/loading-960.webp',
      imgJpg: 'assets/img/loading-960.jpg',
      imgAlt: 'Складской персонал CRESCO на погрузке и разгрузке',
      caption: 'Старший бригады принимает задачу на рампе, расставляет людей и ведёт табель.',
      bullets: [
        'Ручная погрузка и разгрузка фур, контейнеров, вагонов',
        'Фасовка сыпучих, штучных и пищевых товаров (есть медкнижки)',
        'Упаковка, маркировка, подготовка поставок для маркетплейсов'
      ],
      defaultWork: 'Погрузка и разгрузка'
    },
    cleaning: {
      kicker: 'Приоритет №2 · Промышленный и складской клининг',
      title: 'Чистые склады, цеха и офисы без остановки отгрузок',
      lead: 'Регулярная и генеральная уборка помещений, поломоечные машины и ночные смены. Можно вести одним договором вместе со складским персоналом.',
      sceneTag: 'Матовое стекло · блик',
      hint: 'Проведите — протрите блик',
      imgWebp: 'assets/img/cleaning-960.webp',
      imgJpg: 'assets/img/cleaning-960.jpg',
      imgAlt: 'Клининг складского помещения CRESCO',
      caption: 'Контроль качества по чек-листу и фотоотчёт после каждого выезда.',
      bullets: [
        'Ежедневная и генеральная уборка складов, цехов и рамп',
        'Поломоечные машины для больших логистических площадей',
        'Офисы, бытовки, столовые и санузлы — по удобному графику'
      ],
      defaultWork: 'Генеральная уборка склада'
    },
    snow: {
      kicker: 'Приоритет №3 · Зимнее содержание территории',
      title: 'Оперативная уборка снега с рамп, парковок и кровель',
      lead: 'Выводим бригады разово после снегопада или закрепляем на весь зимний сезон. Расчищаем подъезды, посыпаем реагентами, грузим и вывозим снег.',
      sceneTag: 'Живой снегопад',
      hint: 'Проведите — расчистите снег',
      imgWebp: 'assets/img/snow-960.webp',
      imgJpg: 'assets/img/snow-960.jpg',
      imgAlt: 'Уборка снега на территории и парковках',
      caption: 'Свободные рампы и безопасные подъезды для фур даже в сильный снегопад.',
      bullets: [
        'Ручная расчистка территории, рамп, парковок и входных групп',
        'Очистка кровель от снега и наледи с соблюдением техники безопасности',
        'Посыпка противогололёдными материалами, погрузка и вывоз'
      ],
      defaultWork: 'Уборка территории и рамп'
    },
    landscape: {
      kicker: 'Приоритет №3 · Сезонное благоустройство',
      title: 'Ландшафтный дизайн и уход за территорией объекта',
      lead: 'Держим территорию в порядке весь тёплый сезон: покос и стрижка газонов, уход за посадками, озеленение входных групп и сезонная уборка.',
      sceneTag: 'Линии рельефа и света',
      hint: 'Проведите по рельефу',
      imgWebp: 'assets/img/landscape-960.webp',
      imgJpg: 'assets/img/landscape-960.jpg',
      imgAlt: 'Ландшафтный дизайн и благоустройство территории',
      caption: 'Аккуратная входная группа и ухоженная территория по сезонному графику.',
      bullets: [
        'Покос травы, стрижка газонов и уход за кустарниками',
        'Озеленение входных групп, клумбы и декоративные посадки',
        'Сезонная уборка листвы и поддержание порядка на объекте'
      ],
      defaultWork: 'Озеленение и уход за газонами'
    }
  };

  let activeScene = 'warehouse';
  const heroCanvas = document.getElementById('heroCanvas');
  let triggerHeroSnowSweep = () => {};

  if (heroCanvas && heroEl) {
    const ctx = heroCanvas.getContext('2d');
    let W = 1, H = 1, dpr = 1;
    let isVisible = true;
    let rafId = 0;
    let t = 0;

    const pointer = { x: 0.65, y: 0.45, px: -999, py: -999, vx: 0, vy: 0, active: false };
    const cleanTrails = [];

    // Warehouse pallet carriers
    const carriers = Array.from({ length: 14 }, (_, i) => ({
      lane: i % 5,
      pos: (i * 0.23) % 1,
      speed: 0.045 + (i % 4) * 0.015,
      dir: i % 2 === 0 ? 1 : -1,
      color: i % 3 === 0 ? '#f2a900' : '#10a59b'
    }));

    // Hero Snowflakes
    const flakes = Array.from({ length: 150 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.2 + Math.random() * 3.1,
      vy: 0.04 + Math.random() * 0.09,
      vx: (Math.random() - 0.5) * 0.025,
      ox: 0,
      oy: 0,
      alpha: 0.35 + Math.random() * 0.6
    }));
    let snowSweepPower = 0;

    triggerHeroSnowSweep = () => {
      snowSweepPower = 1;
    };

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = heroEl.getBoundingClientRect();
      W = Math.max(1, Math.floor(rect.width));
      H = Math.max(1, Math.floor(rect.height));
      heroCanvas.width = Math.floor(W * dpr);
      heroCanvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (REDUCED_MOTION) renderFrame(0.016);
    }

    function onPointer(clientX, clientY) {
      const rect = heroEl.getBoundingClientRect();
      const nx = clientX - rect.left;
      const ny = clientY - rect.top;
      pointer.vx = nx - (pointer.px < -500 ? nx : pointer.px);
      pointer.vy = ny - (pointer.py < -500 ? ny : pointer.py);
      pointer.px = nx;
      pointer.py = ny;
      pointer.x = clamp(nx / W, 0, 1);
      pointer.y = clamp(ny / H, 0, 1);
      pointer.active = true;

      if (activeScene === 'cleaning') {
        cleanTrails.push({ x: nx, y: ny, r: 54, life: 1 });
        if (cleanTrails.length > 26) cleanTrails.shift();
      }
    }

    heroEl.addEventListener('pointermove', (e) => onPointer(e.clientX, e.clientY), { passive: true });
    heroEl.addEventListener('pointerdown', (e) => onPointer(e.clientX, e.clientY), { passive: true });
    heroEl.addEventListener('pointerleave', () => { pointer.active = false; pointer.px = -999; pointer.py = -999; });

    function drawWarehouse(dt) {
      ctx.clearRect(0, 0, W, H);
      const tiltX = (pointer.x - 0.5) * 44;
      const tiltY = (pointer.y - 0.5) * 26;
      const cx = W * 0.56 + tiltX;
      const cy = H * 0.56 + tiltY;

      // Isometric 3D rack grid projection
      const cols = 8;
      const rows = 5;
      const tileW = Math.max(66, Math.min(115, W / 11));
      const tileH = tileW * 0.52;

      function iso(gx, gy, gz = 0) {
        return {
          x: cx + (gx - gy) * tileW * 0.65,
          y: cy + (gx + gy) * tileH * 0.55 - gz * 28
        };
      }

      // Floor grid lines
      ctx.lineWidth = 1;
      for (let gx = -3; gx <= cols - 3; gx++) {
        const a = iso(gx, -2, 0);
        const b = iso(gx, rows - 1, 0);
        ctx.strokeStyle = 'rgba(130, 185, 235, 0.13)';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      for (let gy = -2; gy <= rows - 1; gy++) {
        const a = iso(-3, gy, 0);
        const b = iso(cols - 3, gy, 0);
        ctx.strokeStyle = 'rgba(130, 185, 235, 0.13)';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // 3D wireframe storage racks along lanes
      for (let gy = -1; gy <= 3; gy += 2) {
        for (let gx = -2; gx <= 4; gx += 2) {
          const p0 = iso(gx, gy, 0);
          const p1 = iso(gx + 1.2, gy, 0);
          const p2 = iso(gx + 1.2, gy + 0.6, 0);
          const p3 = iso(gx, gy + 0.6, 0);
          const hLevels = 2;
          for (let lv = 1; lv <= hLevels; lv++) {
            const q0 = iso(gx, gy, lv);
            const q1 = iso(gx + 1.2, gy, lv);
            const q2 = iso(gx + 1.2, gy + 0.6, lv);
            const q3 = iso(gx, gy + 0.6, lv);

            // Distance glow to pointer
            const dist = Math.hypot(q1.x - pointer.px, q1.y - pointer.py);
            const glow = pointer.active ? clamp(1 - dist / 240, 0, 1) : 0;

            ctx.strokeStyle = glow > 0.15
              ? `rgba(242, 169, 0, ${(0.22 + glow * 0.55).toFixed(2)})`
              : 'rgba(16, 165, 155, 0.24)';
            ctx.lineWidth = 1 + glow * 0.9;
            ctx.beginPath();
            ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y); ctx.lineTo(q3.x, q3.y); ctx.closePath();
            ctx.stroke();

            if (lv === hLevels) {
              ctx.strokeStyle = 'rgba(130, 185, 235, 0.16)';
              [[p0, q0], [p1, q1], [p2, q2], [p3, q3]].forEach(([bot, top]) => {
                ctx.beginPath(); ctx.moveTo(bot.x, bot.y); ctx.lineTo(top.x, top.y); ctx.stroke();
              });
            }
          }
        }
      }

      // Moving pallet carriers on lanes
      carriers.forEach((c) => {
        if (!REDUCED_MOTION) {
          c.pos = (c.pos + c.speed * dt * c.dir + 1) % 1;
        }
        const gx = -3 + c.pos * 8;
        const gy = -1.7 + c.lane * 1.15;
        const pt = iso(gx, gy, 0.18);
        const tail = iso(gx - c.dir * 0.55, gy, 0.18);

        const grad = ctx.createLinearGradient(tail.x, tail.y, pt.x, pt.y);
        grad.addColorStop(0, 'rgba(242, 169, 0, 0)');
        grad.addColorStop(1, c.color);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();

        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.6, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    function drawCleaning(dt) {
      ctx.clearRect(0, 0, W, H);
      // Soft light-caustic sheen waves on bright frosted atmosphere
      for (let i = 0; i < 3; i++) {
        const bx = W * (0.25 + i * 0.28) + Math.sin(t * 0.45 + i * 1.7) * 65 + (pointer.x - 0.5) * 30;
        const by = H * (0.3 + i * 0.2) + Math.cos(t * 0.35 + i * 1.3) * 45;
        const rad = Math.max(W, H) * 0.34;
        const g = ctx.createRadialGradient(bx, by, 10, bx, by, rad);
        g.addColorStop(0, i === 1 ? 'rgba(16, 165, 155, 0.18)' : 'rgba(255, 255, 255, 0.62)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      // Subtle glass grid lines
      ctx.strokeStyle = 'rgba(16, 40, 72, 0.05)';
      ctx.lineWidth = 1;
      const step = 72;
      for (let x = 0; x < W; x += step) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }

      // Interactive gleam trails from pointer wipe
      for (let i = cleanTrails.length - 1; i >= 0; i--) {
        const tr = cleanTrails[i];
        tr.life -= dt * 0.65;
        if (tr.life <= 0) { cleanTrails.splice(i, 1); continue; }
        const g = ctx.createRadialGradient(tr.x, tr.y, 4, tr.x, tr.y, tr.r * (1.3 - tr.life * 0.3));
        g.addColorStop(0, `rgba(255, 255, 255, ${(tr.life * 0.75).toFixed(2)})`);
        g.addColorStop(0.55, `rgba(16, 165, 155, ${(tr.life * 0.22).toFixed(2)})`);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.r * 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawSnow(dt) {
      ctx.clearRect(0, 0, W, H);
      if (snowSweepPower > 0.01) snowSweepPower *= Math.pow(0.08, dt);
      else snowSweepPower = 0;

      flakes.forEach((f) => {
        if (!REDUCED_MOTION) {
          f.y += f.vy * dt;
          f.x += (f.vx + Math.sin(t + f.r) * 0.012 + snowSweepPower * 1.8) * dt;
          f.ox *= Math.pow(0.18, dt);
          f.oy *= Math.pow(0.18, dt);
        }

        const fx = f.x * W + f.ox;
        const fy = f.y * H + f.oy;

        // Pointer snow-clearing repulsion
        if (pointer.active) {
          const dx = fx - pointer.px;
          const dy = fy - pointer.py;
          const dist = Math.hypot(dx, dy);
          if (dist < 130 && dist > 1) {
            const push = (1 - dist / 130) * 18;
            f.ox += (dx / dist) * push;
            f.oy += (dy / dist) * push;
          }
        }

        if (f.y > 1.05) { f.y = -0.04; f.x = Math.random(); f.ox = 0; f.oy = 0; }
        if (f.x > 1.1) f.x = -0.05;
        if (f.x < -0.1) f.x = 1.05;

        ctx.fillStyle = `rgba(232, 245, 255, ${f.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    function drawLandscape() {
      ctx.clearRect(0, 0, W, H);
      const lines = 12;
      const pyOffset = (pointer.y - 0.5) * 40;
      const pxShift = (pointer.x - 0.5) * 1.4;

      for (let i = 0; i < lines; i++) {
        const baseY = H * (0.22 + (i / lines) * 0.72) + pyOffset * (i / lines);
        ctx.beginPath();
        for (let x = 0; x <= W + 24; x += 24) {
          const nx = x / W;
          const wave =
            Math.sin(nx * 4.2 + t * 0.55 + i * 0.55 + pxShift) * 26 +
            Math.cos(nx * 2.1 - t * 0.35 + i * 0.3) * 16;
          const y = baseY + wave;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const alpha = 0.08 + (i / lines) * 0.24;
        ctx.strokeStyle = i % 3 === 0
          ? `rgba(242, 169, 0, ${(alpha * 0.8).toFixed(2)})`
          : `rgba(94, 234, 212, ${alpha.toFixed(2)})`;
        ctx.lineWidth = i % 4 === 0 ? 1.8 : 1.1;
        ctx.stroke();
      }
    }

    function renderFrame(dt) {
      t += dt;
      if (activeScene === 'warehouse') drawWarehouse(dt);
      else if (activeScene === 'cleaning') drawCleaning(dt);
      else if (activeScene === 'snow') drawSnow(dt);
      else drawLandscape();
    }

    let lastTime = performance.now();
    function loop(now) {
      if (!isVisible) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      renderFrame(dt);
      if (!REDUCED_MOTION) rafId = requestAnimationFrame(loop);
    }

    const io = new IntersectionObserver((entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
      if (isVisible) {
        lastTime = performance.now();
        if (!REDUCED_MOTION) rafId = requestAnimationFrame(loop);
        else renderFrame(0.016);
      } else {
        cancelAnimationFrame(rafId);
      }
    }, { threshold: 0.05 });

    window.addEventListener('resize', resize, { passive: true });
    resize();
    io.observe(heroEl);
  }

  /* =====================================================================
   * 5. HERO SCENE SWITCHER
   * ===================================================================== */
  const sceneTabs = Array.from(document.querySelectorAll('.scene-tab'));
  const heroKicker = document.getElementById('heroKicker');
  const heroTitle = document.getElementById('heroTitle');
  const heroLead = document.getElementById('heroLead');
  const panelSceneTag = document.getElementById('panelSceneTag');
  const panelHint = document.getElementById('panelHint');
  const panelImgWebp = document.getElementById('panelImgWebp');
  const panelImg = document.getElementById('panelImg');
  const panelCaption = document.getElementById('panelCaption');
  const panelList = document.getElementById('panelList');
  const panelQuickPick = document.getElementById('panelQuickPick');

  function setHeroScene(sceneKey, silent = false) {
    const data = SCENES[sceneKey];
    if (!data || !heroEl) return;
    activeScene = sceneKey;
    heroEl.dataset.scene = sceneKey;
    syncHeaderTheme();

    sceneTabs.forEach((btn) => {
      const active = btn.dataset.scene === sceneKey;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (heroKicker) heroKicker.textContent = data.kicker;
    if (heroTitle) heroTitle.textContent = data.title;
    if (heroLead) heroLead.textContent = data.lead;
    if (panelSceneTag) panelSceneTag.textContent = data.sceneTag;
    if (panelHint) panelHint.textContent = data.hint;
    if (panelImgWebp) panelImgWebp.srcset = data.imgWebp;
    if (panelImg) {
      panelImg.src = data.imgJpg;
      panelImg.alt = data.imgAlt;
    }
    if (panelCaption) panelCaption.textContent = data.caption;
    if (panelList) {
      panelList.innerHTML = data.bullets.map((b) => `<li>${b}</li>`).join('');
    }

    if (!silent) {
      SoundFX.sceneSwitch();
      if (window.gsap && !REDUCED_MOTION) {
        window.gsap.fromTo([heroTitle, heroLead, '.hero-glass-panel'],
          { y: 10, opacity: 0.72 },
          { y: 0, opacity: 1, duration: 0.42, ease: 'power3.out', stagger: 0.04 }
        );
      }
    }
  }

  sceneTabs.forEach((btn) => {
    btn.addEventListener('click', () => setHeroScene(btn.dataset.scene));
  });

  if (panelQuickPick) {
    panelQuickPick.addEventListener('click', () => {
      selectConfiguratorDirection(activeScene, SCENES[activeScene].defaultWork);
      document.getElementById('configurator')?.scrollIntoView({ behavior: 'smooth' });
      SoundFX.click();
    });
  }

  /* =====================================================================
   * 6. MINI INTERACTIVE CANVASES (CLEANING WIPE, SNOW CARD, LANDSCAPE CARD)
   * ===================================================================== */
  // 6a. Frosted Glass Wipe-to-Clean Canvas
  const cleaningStage = document.getElementById('cleaningStage');
  const frostCanvas = document.getElementById('cleaningFrostCanvas');
  const resetFrostBtn = document.getElementById('resetFrostBtn');

  if (cleaningStage && frostCanvas) {
    const fctx = frostCanvas.getContext('2d');
    let fw = 1, fh = 1, fdpr = 1;

    function fillFrost() {
      fctx.globalCompositeOperation = 'source-over';
      fctx.clearRect(0, 0, fw, fh);
      const grad = fctx.createLinearGradient(0, 0, fw, fh);
      grad.addColorStop(0, 'rgba(225, 241, 244, 0.62)');
      grad.addColorStop(0.5, 'rgba(242, 249, 250, 0.54)');
      grad.addColorStop(1, 'rgba(205, 232, 236, 0.62)');
      fctx.fillStyle = grad;
      fctx.fillRect(0, 0, fw, fh);

      // Subtle frosted droplets
      fctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      for (let i = 0; i < 42; i++) {
        fctx.beginPath();
        fctx.arc((i * 73) % fw, (i * 41) % fh, 2 + (i % 4), 0, Math.PI * 2);
        fctx.fill();
      }
    }

    function resizeFrost() {
      fdpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = cleaningStage.getBoundingClientRect();
      fw = Math.max(1, Math.floor(rect.width));
      fh = Math.max(1, Math.floor(rect.height));
      frostCanvas.width = Math.floor(fw * fdpr);
      frostCanvas.height = Math.floor(fh * fdpr);
      fctx.setTransform(fdpr, 0, 0, fdpr, 0, 0);
      fillFrost();
    }

    function wipeAt(clientX, clientY) {
      const rect = cleaningStage.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      fctx.globalCompositeOperation = 'destination-out';
      const g = fctx.createRadialGradient(x, y, 8, x, y, 52);
      g.addColorStop(0, 'rgba(0,0,0,0.92)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      fctx.fillStyle = g;
      fctx.beginPath();
      fctx.arc(x, y, 52, 0, Math.PI * 2);
      fctx.fill();
    }

    cleaningStage.addEventListener('pointermove', (e) => wipeAt(e.clientX, e.clientY), { passive: true });
    cleaningStage.addEventListener('pointerdown', (e) => { wipeAt(e.clientX, e.clientY); SoundFX.tick(); }, { passive: true });
    if (resetFrostBtn) resetFrostBtn.addEventListener('click', () => { fillFrost(); SoundFX.click(); });
    window.addEventListener('resize', resizeFrost, { passive: true });
    resizeFrost();
  }

  // 6b. Mini Snow Card Canvas (IntersectionObserver managed)
  const snowCard = document.getElementById('snowCard');
  const snowCardCanvas = document.getElementById('snowCardCanvas');
  if (snowCard && snowCardCanvas) {
    const sctx = snowCardCanvas.getContext('2d');
    let sw = 1, sh = 1, sdpr = 1, sVis = false, sRaf = 0;
    const sp = { x: -999, y: -999, active: false };
    const sFlakes = Array.from({ length: 65 }, () => ({
      x: Math.random(), y: Math.random(), r: 1.2 + Math.random() * 2.4, vy: 0.09 + Math.random() * 0.12, ox: 0, oy: 0
    }));

    function resizeSnowCard() {
      sdpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = snowCard.getBoundingClientRect();
      sw = Math.max(1, Math.floor(r.width));
      sh = Math.max(1, Math.floor(r.height));
      snowCardCanvas.width = Math.floor(sw * sdpr);
      snowCardCanvas.height = Math.floor(sh * sdpr);
      sctx.setTransform(sdpr, 0, 0, sdpr, 0, 0);
    }

    snowCard.addEventListener('pointermove', (e) => {
      const r = snowCard.getBoundingClientRect();
      sp.x = e.clientX - r.left; sp.y = e.clientY - r.top; sp.active = true;
    }, { passive: true });
    snowCard.addEventListener('pointerleave', () => { sp.active = false; });

    let slast = performance.now();
    function snowLoop(now) {
      if (!sVis) return;
      const dt = Math.min(0.05, (now - slast) / 1000);
      slast = now;
      sctx.clearRect(0, 0, sw, sh);
      sFlakes.forEach((f) => {
        if (!REDUCED_MOTION) {
          f.y += f.vy * dt;
          f.ox *= Math.pow(0.15, dt);
          f.oy *= Math.pow(0.15, dt);
        }
        const fx = f.x * sw + f.ox;
        const fy = f.y * sh + f.oy;
        if (sp.active) {
          const dx = fx - sp.x, dy = fy - sp.y, d = Math.hypot(dx, dy);
          if (d < 85 && d > 1) { f.ox += (dx / d) * 14; f.oy += (dy / d) * 14; }
        }
        if (f.y > 1.05) { f.y = -0.05; f.x = Math.random(); f.ox = 0; f.oy = 0; }
        sctx.fillStyle = 'rgba(235, 246, 255, 0.78)';
        sctx.beginPath(); sctx.arc(fx, fy, f.r, 0, Math.PI * 2); sctx.fill();
      });
      if (!REDUCED_MOTION) sRaf = requestAnimationFrame(snowLoop);
    }

    const sio = new IntersectionObserver((es) => {
      sVis = es[0]?.isIntersecting ?? false;
      if (sVis) { slast = performance.now(); snowLoop(slast); }
      else cancelAnimationFrame(sRaf);
    }, { threshold: 0.05 });
    window.addEventListener('resize', resizeSnowCard, { passive: true });
    resizeSnowCard();
    sio.observe(snowCard);
  }

  // 6c. Mini Landscape Relief Canvas (IntersectionObserver managed)
  const landCard = document.getElementById('landscapeCard');
  const landCanvas = document.getElementById('landscapeCardCanvas');
  if (landCard && landCanvas) {
    const lctx = landCanvas.getContext('2d');
    let lw = 1, lh = 1, ldpr = 1, lVis = false, lRaf = 0, lt = 0;
    const lp = { x: 0.5, y: 0.5 };

    function resizeLand() {
      ldpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = landCard.getBoundingClientRect();
      lw = Math.max(1, Math.floor(r.width));
      lh = Math.max(1, Math.floor(r.height));
      landCanvas.width = Math.floor(lw * ldpr);
      landCanvas.height = Math.floor(lh * ldpr);
      lctx.setTransform(ldpr, 0, 0, ldpr, 0, 0);
    }

    landCard.addEventListener('pointermove', (e) => {
      const r = landCard.getBoundingClientRect();
      lp.x = clamp((e.clientX - r.left) / lw, 0, 1);
      lp.y = clamp((e.clientY - r.top) / lh, 0, 1);
    }, { passive: true });

    let llast = performance.now();
    function landLoop(now) {
      if (!lVis) return;
      const dt = Math.min(0.05, (now - llast) / 1000);
      llast = now;
      lt += dt;
      lctx.clearRect(0, 0, lw, lh);
      for (let i = 0; i < 6; i++) {
        const y0 = lh * (0.14 + i * 0.085) + (lp.y - 0.5) * 18;
        lctx.beginPath();
        for (let x = 0; x <= lw + 20; x += 20) {
          const y = y0 + Math.sin((x / lw) * 4.5 + lt * 0.7 + i * 0.7 + lp.x * 2) * 12;
          if (x === 0) lctx.moveTo(x, y); else lctx.lineTo(x, y);
        }
        lctx.strokeStyle = `rgba(94, 234, 212, ${(0.14 + i * 0.04).toFixed(2)})`;
        lctx.lineWidth = 1.3;
        lctx.stroke();
      }
      if (!REDUCED_MOTION) lRaf = requestAnimationFrame(landLoop);
    }

    const lio = new IntersectionObserver((es) => {
      lVis = es[0]?.isIntersecting ?? false;
      if (lVis) { llast = performance.now(); landLoop(llast); }
      else cancelAnimationFrame(lRaf);
    }, { threshold: 0.05 });
    window.addEventListener('resize', resizeLand, { passive: true });
    resizeLand();
    lio.observe(landCard);
  }

  /* =====================================================================
   * 7. SPRING BRIGADE CONFIGURATOR (STRICTLY ZERO PRICES)
   * ===================================================================== */
  const DIR_META = {
    warehouse: {
      label: 'Склад',
      code: 'СКЛАД',
      works: ['Погрузка и разгрузка', 'Фасовка', 'Упаковка и комплектация', 'Складской персонал']
    },
    cleaning: {
      label: 'Клининг',
      code: 'КЛИНИНГ',
      works: ['Генеральная уборка склада', 'Ежедневная уборка цеха', 'Поломоечные работы', 'Уборка офисов и бытовок']
    },
    snow: {
      label: 'Уборка снега',
      code: 'СНЕГ',
      works: ['Уборка территории и рамп', 'Очистка кровель от наледи', 'Посыпка реагентами', 'Погрузка и вывоз снега']
    },
    landscape: {
      label: 'Ландшафтный дизайн',
      code: 'ЛАНДШАФТ',
      works: ['Озеленение и уход за газонами', 'Покос травы и стрижка', 'Уход за посадками', 'Сезонная уборка территории']
    }
  };

  const cfgState = {
    dir: 'warehouse',
    work: 'Погрузка и разгрузка',
    count: 6,
    shift: 'Дневная смена',
    vat: 'Договор с НДС'
  };

  const cfgDirGroup = document.getElementById('cfgDirGroup');
  const cfgDirCode = document.getElementById('cfgDirCode');
  const cfgWorkGroup = document.getElementById('cfgWorkGroup');
  const cfgShiftGroup = document.getElementById('cfgShiftGroup');
  const cfgVatGroup = document.getElementById('cfgVatGroup');
  const headcountDisplay = document.getElementById('headcountDisplay');
  const headcountUnit = document.getElementById('headcountUnit');
  const headcountRange = document.getElementById('headcountRange');
  const workerDots = document.getElementById('workerDots');
  const cfgLeadHint = document.getElementById('cfgLeadHint');
  const stepMinus = document.getElementById('stepMinus');
  const stepPlus = document.getElementById('stepPlus');

  const sumDir = document.getElementById('sumDir');
  const sumWork = document.getElementById('sumWork');
  const sumComposition = document.getElementById('sumComposition');
  const sumShift = document.getElementById('sumShift');
  const sumDocs = document.getElementById('sumDocs');

  function pluralPeople(n) {
    const mod10 = n % 10, mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return 'человек';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'человека';
    return 'человек';
  }

  function renderWorkPills() {
    if (!cfgWorkGroup) return;
    const works = DIR_META[cfgState.dir].works;
    if (!works.includes(cfgState.work)) cfgState.work = works[0];
    cfgWorkGroup.innerHTML = works.map((w) =>
      `<button type="button" class="seg-pill ${w === cfgState.work ? 'is-active' : ''}" data-work="${w}">${w}</button>`
    ).join('');
    cfgWorkGroup.querySelectorAll('.seg-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        cfgState.work = btn.dataset.work;
        cfgWorkGroup.querySelectorAll('.seg-pill').forEach((b) => b.classList.toggle('is-active', b === btn));
        updateSummary();
        SoundFX.click();
      });
    });
  }

  function updateSummary(bounce = false) {
    const n = cfgState.count;
    const hasLead = n >= 4;
    const workers = hasLead ? n - 1 : n;
    const compText = hasLead
      ? `${workers} исполн. + 1 старший (${n} чел.)`
      : `${n} ${pluralPeople(n)} (координатор на связи)`;

    if (cfgDirCode) cfgDirCode.textContent = DIR_META[cfgState.dir].code;
    if (headcountDisplay) headcountDisplay.textContent = String(n);
    if (headcountUnit) headcountUnit.textContent = pluralPeople(n);
    if (headcountRange) headcountRange.value = String(n);
    if (cfgLeadHint) cfgLeadHint.textContent = hasLead ? 'Старший бригады включён' : 'Координатор на связи';

    if (workerDots) {
      const dots = [];
      for (let i = 0; i < n; i++) {
        const isLead = hasLead && i === 0;
        dots.push(`<span class="worker-dot ${isLead ? 'is-lead' : ''}"></span>`);
      }
      workerDots.innerHTML = dots.join('');
    }

    if (sumDir) sumDir.textContent = DIR_META[cfgState.dir].label;
    if (sumWork) sumWork.textContent = cfgState.work;
    if (sumComposition) sumComposition.textContent = compText;
    if (sumShift) sumShift.textContent = cfgState.shift;
    if (sumDocs) sumDocs.textContent = `Табель, акт · ${cfgState.vat}`;

    if (bounce && headcountDisplay) springBounceElement(headcountDisplay);
  }

  function selectConfiguratorDirection(dirKey, workTitle) {
    if (!DIR_META[dirKey]) return;
    cfgState.dir = dirKey;
    if (workTitle && DIR_META[dirKey].works.includes(workTitle)) {
      cfgState.work = workTitle;
    } else {
      cfgState.work = DIR_META[dirKey].works[0];
    }
    cfgDirGroup?.querySelectorAll('.seg-pill').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.dir === dirKey);
    });
    renderWorkPills();
    updateSummary(true);
  }

  cfgDirGroup?.querySelectorAll('.seg-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectConfiguratorDirection(btn.dataset.dir);
      SoundFX.click();
    });
  });

  cfgShiftGroup?.querySelectorAll('.seg-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      cfgState.shift = btn.dataset.shift;
      cfgShiftGroup.querySelectorAll('.seg-pill').forEach((b) => b.classList.toggle('is-active', b === btn));
      updateSummary();
      SoundFX.click();
    });
  });

  cfgVatGroup?.querySelectorAll('.seg-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      cfgState.vat = btn.dataset.vat;
      cfgVatGroup.querySelectorAll('.seg-pill').forEach((b) => b.classList.toggle('is-active', b === btn));
      updateSummary();
      SoundFX.click();
    });
  });

  function setHeadcount(val) {
    const next = clamp(parseInt(val, 10) || 1, 1, 40);
    if (next !== cfgState.count) {
      cfgState.count = next;
      updateSummary(true);
      SoundFX.tick();
    }
  }

  stepMinus?.addEventListener('click', () => setHeadcount(cfgState.count - 1));
  stepPlus?.addEventListener('click', () => setHeadcount(cfgState.count + 1));
  headcountRange?.addEventListener('input', (e) => setHeadcount(e.target.value));

  // Service card quick pick buttons
  document.querySelectorAll('.pick-work-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectConfiguratorDirection(btn.dataset.dir, btn.dataset.work);
      document.getElementById('configurator')?.scrollIntoView({ behavior: 'smooth' });
      SoundFX.click();
    });
  });

  renderWorkPills();
  updateSummary(false);

  /* =====================================================================
   * 8. PARTICLE BURST ENGINE FOR FORM SUBMIT (STATE 3)
   * ===================================================================== */
  const confettiCanvas = document.getElementById('confettiCanvas');
  function burstParticles(originEl, mode = 'brand') {
    if (!confettiCanvas || REDUCED_MOTION) return;
    const ctx = confettiCanvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth, H = window.innerHeight;
    confettiCanvas.width = Math.floor(W * dpr);
    confettiCanvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const rect = originEl ? originEl.getBoundingClientRect() : { left: W / 2, top: H / 2, width: 0, height: 0 };
    const ox = rect.left + rect.width / 2;
    const oy = rect.top + rect.height / 2;
    const palette = mode === 'snow'
      ? ['#ffffff', '#bae6fd', '#7dd3fc', '#e0f2fe']
      : ['#f2a900', '#10a59b', '#102848', '#ffffff', '#5eead4'];

    const parts = Array.from({ length: 48 }, () => {
      const ang = Math.random() * Math.PI * 2;
      const spd = 160 + Math.random() * 340;
      return {
        x: ox, y: oy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 140,
        size: 4 + Math.random() * 5,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 1,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10
      };
    });

    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, W, H);
      let alive = 0;
      parts.forEach((p) => {
        p.life -= dt * 1.15;
        if (p.life <= 0) return;
        alive++;
        p.vy += 520 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = clamp(p.life, 0, 1);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      });
      if (alive > 0) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, W, H);
    }
    requestAnimationFrame(frame);
  }

  /* =====================================================================
   * 9. 3-STATE LEAD FORM (IDLE -> SPRING ERROR SHAKE -> PARTICLES + CONFIRM)
   * ===================================================================== */
  const summaryCard = document.getElementById('summaryCard');
  const leadForm = document.getElementById('leadForm');
  const leadPhone = document.getElementById('leadPhone');
  const leadName = document.getElementById('leadName');
  const leadComment = document.getElementById('leadComment');
  const phoneField = document.getElementById('phoneField');
  const leadSubmitBtn = document.getElementById('leadSubmitBtn');
  const successDetails = document.getElementById('successDetails');
  const successSpecBox = document.getElementById('successSpecBox');
  const waConfirmLink = document.getElementById('waConfirmLink');
  const resetFormBtn = document.getElementById('resetFormBtn');

  function formatRuPhone(raw) {
    let digits = raw.replace(/\D/g, '');
    if (digits.startsWith('8') && digits.length > 1) digits = '7' + digits.slice(1);
    if (digits.startsWith('9')) digits = '7' + digits;
    if (!digits) return '';
    if (!digits.startsWith('7')) digits = '7' + digits;
    digits = digits.slice(0, 11);
    const p = digits.slice(1);
    let out = '+7';
    if (p.length > 0) out += ' (' + p.slice(0, 3);
    if (p.length >= 3) out += ') ' + p.slice(3, 6);
    if (p.length >= 6) out += '-' + p.slice(6, 8);
    if (p.length >= 8) out += '-' + p.slice(8, 10);
    return out;
  }

  leadPhone?.addEventListener('input', (e) => {
    const formatted = formatRuPhone(e.target.value);
    e.target.value = formatted;
    phoneField?.classList.remove('is-error');
  });

  leadForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const digits = (leadPhone?.value || '').replace(/\D/g, '');
    const valid = digits.length >= 10;

    if (!valid) {
      // State 2: Error shake
      phoneField?.classList.add('is-error');
      springShakeElement(phoneField);
      springShakeElement(leadSubmitBtn);
      leadPhone?.focus();
      SoundFX.error();
      return;
    }

    // State 3: Particles + Snow Sweep + Confirmation
    phoneField?.classList.remove('is-error');
    const dirLabel = DIR_META[cfgState.dir].label;
    const specLine = `${dirLabel} · ${cfgState.work} · ${cfgState.count} ${pluralPeople(cfgState.count)} · ${cfgState.shift} · ${cfgState.vat}`;
    const nameVal = (leadName?.value || '').trim();
    const commentVal = (leadComment?.value || '').trim();

    if (successDetails) {
      successDetails.textContent = `${nameVal ? nameVal + ', свяжемся с вами' : 'Свяжемся с вами'} в ближайшее рабочее время по номеру ${leadPhone.value} и подготовим индивидуальный расчёт.`;
    }
    if (successSpecBox) {
      successSpecBox.textContent = `Состав заявки: ${specLine}${commentVal ? ' · Комментарий: ' + commentVal : ''}`;
    }
    if (waConfirmLink) {
      const waMsg = `Здравствуйте! Заявка с сайта CRESCO:\n${specLine}\nТелефон: ${leadPhone.value}${nameVal ? '\nИмя: ' + nameVal : ''}${commentVal ? '\nЗадача: ' + commentVal : ''}`;
      waConfirmLink.href = `https://wa.me/79035192025?text=${encodeURIComponent(waMsg)}`;
    }

    burstParticles(leadSubmitBtn, cfgState.dir === 'snow' ? 'snow' : 'brand');
    if (cfgState.dir === 'snow' || activeScene === 'snow') {
      triggerHeroSnowSweep();
      SoundFX.sweep();
    }
    SoundFX.success();
    summaryCard?.classList.add('is-submitted');
  });

  resetFormBtn?.addEventListener('click', () => {
    summaryCard?.classList.remove('is-submitted');
    SoundFX.click();
  });

  /* =====================================================================
   * 10. BEFORE / AFTER SPRING SLIDER (MASS-SPRING-DAMPER)
   * ===================================================================== */
  function initBeforeAfter(stageEl) {
    if (!stageEl) return;
    let p = 50, raf = 0, dragging = false;
    const tags = stageEl.querySelectorAll('.ba-tag');
    const presets = document.querySelector(`.ba-presets[data-for="${stageEl.id}"]`);

    function setPos(val) {
      p = clamp(val, 0, 100);
      stageEl.style.setProperty('--p', p.toFixed(2) + '%');
      if (tags[0]) tags[0].style.opacity = p < 14 ? '0' : '1';
      if (tags[1]) tags[1].style.opacity = p > 86 ? '0' : '1';
    }

    function syncPresets() {
      if (!presets) return;
      presets.querySelectorAll('button').forEach((b) => {
        b.classList.toggle('on', Math.abs(Number(b.dataset.to) - p) < 4);
      });
    }

    function springTo(target) {
      cancelAnimationFrame(raf);
      if (REDUCED_MOTION) { setPos(target); syncPresets(); return; }
      let v = 0, x = p, k = 175, c = 19, last = performance.now();
      function step(now) {
        const dt = Math.min(0.032, (now - last) / 1000);
        last = now;
        for (let i = 0; i < 4; i++) {
          const h = dt / 4;
          const a = -k * (x - target) - c * v;
          v += a * h;
          x += v * h;
        }
        setPos(x);
        if (Math.abs(x - target) > 0.08 || Math.abs(v) > 0.08) raf = requestAnimationFrame(step);
        else { setPos(target); syncPresets(); }
      }
      raf = requestAnimationFrame(step);
    }

    function fromEvt(e) {
      const r = stageEl.getBoundingClientRect();
      return ((e.clientX - r.left) / r.width) * 100;
    }

    stageEl.addEventListener('pointerdown', (e) => {
      dragging = true;
      cancelAnimationFrame(raf);
      try { stageEl.setPointerCapture(e.pointerId); } catch (_) {}
      setPos(fromEvt(e));
      SoundFX.tick();
      e.preventDefault();
    });
    stageEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      setPos(fromEvt(e));
    });
    const endDrag = () => { if (!dragging) return; dragging = false; syncPresets(); };
    stageEl.addEventListener('pointerup', endDrag);
    stageEl.addEventListener('pointercancel', endDrag);

    presets?.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        springTo(Number(btn.dataset.to));
        SoundFX.click();
      });
    });

    setPos(50);
  }

  initBeforeAfter(document.getElementById('baPacking'));
  initBeforeAfter(document.getElementById('baCleaning'));

  /* =====================================================================
   * 11. OPTIONAL GSAP SCROLL CHOREOGRAPHY (GRACEFUL FALLBACK)
   * ===================================================================== */
  window.addEventListener('load', () => {
    if (!window.gsap || !window.ScrollTrigger || REDUCED_MOTION) return;
    window.gsap.registerPlugin(window.ScrollTrigger);
    document.querySelectorAll('[data-reveal]').forEach((el) => {
      window.gsap.from(el, {
        y: 22,
        opacity: 0,
        duration: 0.6,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: el,
          start: 'top 88%',
          once: true
        }
      });
    });
  });
})();
