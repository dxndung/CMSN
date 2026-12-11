(() => {
  'use strict';

  /* =====================================================
   *  CẤU HÌNH — chỉnh nhanh ở đây
   * ===================================================== */
  const CONFIG = {
    title: 'Happy Birthday',
    recipientName: '',               // vd: 'Lan' -> phụ đề "Gửi Lan 💖" (để trống = câu mặc định)
    maxImages: 200,                  // tối đa số ảnh sẽ dò (1.jpg ... N.jpg), dừng ngay khi thiếu ảnh
    imageExtensions: ['jpg', 'png', 'jpeg', 'webp'],   // các đuôi ảnh được thử cho mỗi số
    wishesFile: 'loichuc.txt',
    fallbackWish: 'Chúc mừng sinh nhật! 🎉',   // dùng khi không đọc được loichuc.txt
    riseSeconds: { desktop: 18, mobile: 14 },  // thời gian 1 khung bay hết màn hình (càng lớn càng chậm)
    cardsOnScreen: { desktop: 4, mobile: 3 },  // số khung hiển thị cùng lúc (xấp xỉ)
    musicVolume: 0.7
  };

  /* ===================== Tiện ích ===================== */
  const $ = (s) => document.querySelector(s);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const isMobile = () => window.innerWidth < 700;

  const stage = $('#stage');
  const intro = $('#intro');
  const startBtn = $('#startBtn');
  const musicBtn = $('#musicBtn');
  const bgm = $('#bgm');
  const noticeEl = $('#notice');

  let noticeTimer = null;
  function notice(msg, ms = 9000) {
    noticeEl.textContent = msg;
    noticeEl.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => (noticeEl.hidden = true), ms);
  }

  function setStageHeight() {
    document.documentElement.style.setProperty('--stage-h', window.innerHeight + 'px');
  }
  setStageHeight();
  window.addEventListener('resize', setStageHeight);

  /* ===================== Tiêu đề chữ nhảy ===================== */
  (function buildTitle() {
    const h = $('#heading');
    [...CONFIG.title].forEach((ch, i) => {
      const s = document.createElement('span');
      s.className = 'letter';
      s.style.setProperty('--d', (i * 0.09).toFixed(2) + 's');
      s.textContent = ch === ' ' ? '\u00A0' : ch;
      h.appendChild(s);
    });
    $('#subtitle').textContent = CONFIG.recipientName
      ? `Gửi ${CONFIG.recipientName} 💖`
      : 'Gửi bạn những lời chúc yêu thương 💖';
  })();

  /* =====================================================
   *  HIỆU ỨNG NỀN: confetti, icon bay, sao lấp lánh
   * ===================================================== */
  const fx = (() => {
    const canvas = $('#fx');
    const ctx = canvas.getContext('2d');
    const topCanvas = $('#fxTop');
    const tctx = topCanvas.getContext('2d');
    const COLORS = ['#ff8fc7', '#ff5da8', '#ffb3dc', '#ff3d9a', '#ffd0e8', '#fff0f8', '#ffd166', '#ffffff'];
    const PINKS  = ['#ff8fc7', '#ff5da8', '#ffb3dc', '#ff3d9a', '#ffd0e8', '#ff77b7'];
    const EMOJIS = ['🎂', '💖', '🎈', '💗', '🎀', '💕', '🌸', '🎉', '🎁', '💖', '🧁', '💝'];
    const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

    let W = 0, H = 0, dpr = 1, t = 0, last = 0;
    let confetti = [], emojis = [], stars = [], bokeh = [], sparks = [];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      for (const [c, x] of [[canvas, ctx], [topCanvas, tctx]]) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }

    // Vẽ hình trái tim (gốc toạ độ ở tâm, s = kích thước)
    function heartPath(c, s) {
      c.beginPath();
      c.moveTo(0, s * 0.35);
      c.bezierCurveTo(-s * 0.95, -s * 0.2, -s * 0.55, -s * 0.95, 0, -s * 0.4);
      c.bezierCurveTo(s * 0.55, -s * 0.95, s * 0.95, -s * 0.2, 0, s * 0.35);
      c.closePath();
    }

    // Ưu tiên đặt icon ở hai bên mép màn hình để không che ảnh chính
    const edgeX = () => {
      const k = Math.pow(Math.random(), 2.2);
      return (Math.random() < 0.5 ? k : 1 - k) * W;
    };

    const mkConfetti = (initial) => ({
      x: Math.random() * W,
      y: initial ? Math.random() * H : -20,
      w: rand(6, 12), h: rand(8, 16),
      heart: Math.random() < 0.3,
      vy: rand(30, 80), sway: rand(15, 45),
      ph: rand(0, 6.28), sp: rand(0.8, 2.2),
      rot: rand(0, 6.28), vr: rand(-3, 3),
      color: pick(COLORS), a: rand(0.5, 0.95)
    });

    const mkEmoji = (initial) => {
      const rise = Math.random() < 0.5;
      const size = (isMobile() ? 18 : 22) + Math.random() * (isMobile() ? 14 : 24);
      return {
        ch: pick(EMOJIS), size, rise,
        x: edgeX(),
        y: initial ? Math.random() * H : (rise ? H + size : -size),
        vy: (rise ? -1 : 1) * rand(18, 48),
        sway: rand(10, 28), ph: rand(0, 6.28), sp: rand(0.5, 1.2),
        rot: rand(-0.4, 0.4), vr: rand(-0.4, 0.4),
        a: rand(0.5, 0.85)
      };
    };

    // Trái tim lớn mờ (bokeh) trôi chậm phía sau
    const mkBokeh = (initial) => ({
      x: Math.random() * W,
      y: initial ? Math.random() * H : H + 120,
      s: rand(40, 110),
      vy: -rand(10, 28), sway: rand(10, 30),
      ph: rand(0, 6.28), sp: rand(0.2, 0.6),
      a: rand(0.07, 0.16), color: pick(PINKS)
    });

    const mkStar = () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: rand(0.8, 2.2), ph: rand(0, 6.28), sp: rand(0.8, 2.4),
      color: Math.random() < 0.6 ? '#ffe0f0' : '#ffffff'
    });

    function populate() {
      const m = isMobile();
      confetti = Array.from({ length: m ? 35 : 70 }, () => mkConfetti(true));
      emojis = Array.from({ length: m ? 10 : 18 }, () => mkEmoji(true));
      bokeh = Array.from({ length: m ? 6 : 11 }, () => mkBokeh(true));
      stars = Array.from({ length: m ? 25 : 55 }, mkStar);
    }

    /* ---------- Hạt phía trên cùng ---------- */
    const cap = () => { if (sparks.length > 900) sparks.splice(0, sparks.length - 900); };

    // Pháo giấy + tim nổ tung
    function burst(x, y, n = 100) {
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2), s = rand(120, 540);
        const heart = Math.random() < 0.4;
        sparks.push({
          type: heart ? 'heart' : 'rect', x, y,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s - 180,
          size: heart ? rand(7, 15) : rand(5, 10), h: rand(7, 14),
          rot: rand(0, 6.28), vr: rand(-9, 9),
          color: pick(COLORS), life: 0, max: rand(1.6, 3.1), g: 520, drag: 0.4
        });
      }
      cap();
    }

    // Mưa tim bay lên (dùng khi mở ảnh)
    function hearts(x, y, n = 28) {
      for (let i = 0; i < n; i++) {
        const a = rand(-Math.PI * 0.95, -Math.PI * 0.05), s = rand(80, 380);
        sparks.push({
          type: 'heart', x: x + rand(-30, 30), y,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          size: rand(8, 22), rot: rand(-0.6, 0.6), vr: rand(-1.5, 1.5),
          color: pick(PINKS), life: 0, max: rand(1.4, 2.6), g: -60, drag: 0.55
        });
      }
      cap();
    }

    // Vệt lấp lánh theo con trỏ / ngón tay
    function trail(x, y) {
      const heart = Math.random() < 0.45;
      sparks.push({
        type: heart ? 'heart' : 'star', x: x + rand(-6, 6), y: y + rand(-6, 6),
        vx: rand(-30, 30), vy: rand(-60, -15),
        size: heart ? rand(5, 10) : rand(4, 8), rot: rand(-0.5, 0.5), vr: rand(-2, 2),
        color: pick(PINKS), life: 0, max: rand(0.7, 1.3), g: 30, drag: 0.8
      });
      cap();
    }

    function star4(c, r) {
      c.beginPath();
      c.moveTo(0, -r); c.quadraticCurveTo(r * 0.18, -r * 0.18, r, 0);
      c.quadraticCurveTo(r * 0.18, r * 0.18, 0, r);
      c.quadraticCurveTo(-r * 0.18, r * 0.18, -r, 0);
      c.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r);
      c.closePath();
    }

    function frame(now) {
      const dt = Math.min((now - last) / 1000 || 0.016, 0.05);
      last = now; t += dt;
      ctx.clearRect(0, 0, W, H);
      tctx.clearRect(0, 0, W, H);

      // Trái tim lớn mờ phía sau
      for (let i = 0; i < bokeh.length; i++) {
        const b = bokeh[i];
        b.y += b.vy * dt;
        b.x += Math.sin(t * b.sp + b.ph) * b.sway * dt;
        if (b.y < -b.s * 1.5) bokeh[i] = mkBokeh(false);
        ctx.save();
        ctx.globalAlpha = b.a * (0.75 + 0.25 * Math.sin(t * 1.2 + b.ph));
        ctx.translate(b.x, b.y);
        ctx.fillStyle = b.color;
        heartPath(ctx, b.s);
        ctx.fill();
        ctx.restore();
      }

      // Sao lấp lánh
      for (const s of stars) {
        ctx.globalAlpha = 0.25 + 0.75 * Math.abs(Math.sin(t * s.sp + s.ph));
        ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
      }

      // Confetti (chữ nhật + tim) rơi nhẹ
      for (let i = 0; i < confetti.length; i++) {
        const c = confetti[i];
        c.y += c.vy * dt;
        c.x += Math.sin(t * c.sp + c.ph) * c.sway * dt;
        c.rot += c.vr * dt;
        if (c.y > H + 20) confetti[i] = mkConfetti(false);
        ctx.save();
        ctx.globalAlpha = c.a;
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        if (c.heart) {
          heartPath(ctx, c.w * 1.1);
          ctx.fill();
        } else {
          ctx.scale(1, Math.cos(t * c.sp * 2 + c.ph));
          ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        }
        ctx.restore();
      }

      // Icon 🎂💖🎈 bay lơ lửng
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < emojis.length; i++) {
        const e = emojis[i];
        e.y += e.vy * dt;
        e.x += Math.sin(t * e.sp + e.ph) * e.sway * dt;
        e.rot += e.vr * dt * 0.3;
        if (e.y < -e.size * 2 || e.y > H + e.size * 2) emojis[i] = mkEmoji(false);
        ctx.save();
        ctx.globalAlpha = e.a;
        ctx.translate(e.x, e.y);
        ctx.rotate(Math.sin(t * e.sp + e.ph) * 0.25 + e.rot * 0.2);
        ctx.font = `${e.size}px ${EMOJI_FONT}`;
        ctx.fillText(e.ch, 0, 0);
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // Hạt phía trên cùng: pháo giấy, tim, vệt lấp lánh
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life += dt;
        if (p.life > p.max) { sparks.splice(i, 1); continue; }
        p.vy += p.g * dt;
        const d = Math.pow(p.drag, dt);
        p.vx *= d;
        if (p.g > 100) p.vy *= 1; else p.vy *= d;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        const k = p.life / p.max;
        tctx.save();
        tctx.globalAlpha = clamp(1 - k * k, 0, 1);
        tctx.translate(p.x, p.y);
        tctx.rotate(p.rot);
        tctx.fillStyle = p.color;
        if (p.type === 'heart') {
          const sc = p.max < 1.5 ? 1 - k * 0.5 : 1;
          heartPath(tctx, p.size * sc);
          tctx.shadowColor = p.color; tctx.shadowBlur = 10;
          tctx.fill();
        } else if (p.type === 'star') {
          tctx.shadowColor = '#ff8fc7'; tctx.shadowBlur = 12;
          star4(tctx, p.size * (1 - k * 0.6));
          tctx.fill();
        } else {
          tctx.scale(1, Math.cos(p.life * 9 + i));
          tctx.fillRect(-p.size / 2, -p.h / 2, p.size, p.h);
        }
        tctx.restore();
      }

      requestAnimationFrame(frame);
    }

    resize(); populate();
    window.addEventListener('resize', () => { resize(); populate(); });
    requestAnimationFrame((n) => { last = n; frame(n); });

    return { burst, hearts, trail };
  })();

  /* =====================================================
   *  NẠP DỮ LIỆU: ảnh + lời chúc
   * ===================================================== */
  const probe = (url) => new Promise((res) => {
    const im = new Image();
    im.onload = () => res(true);
    im.onerror = () => res(false);
    im.src = url;
  });

  async function discoverImages() {
    const list = [];
    for (let i = 1; i <= CONFIG.maxImages; i++) {
      let found = null;
      for (const ext of CONFIG.imageExtensions) {
        const url = `${i}.${ext}`;
        if (await probe(url)) { found = url; break; }
      }
      if (!found) break;       // hết ảnh -> dừng
      list.push(found);
    }
    return list;
  }

  let wishesFailed = false;
  async function loadWishes() {
    try {
      const r = await fetch(CONFIG.wishesFile, { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const text = (await r.text()).replace(/^\uFEFF/, '');   // bỏ BOM nếu có, giải mã UTF-8
      const lines = text.split(/\r?\n/).map((s) => s.trim());
      while (lines.length && !lines[lines.length - 1]) lines.pop();
      return lines;
    } catch (err) {
      wishesFailed = true;
      return [];
    }
  }

  // Bắt đầu dò/tải ngay khi mở trang để lúc bấm "Mở Quà" là sẵn sàng
  const imagesPromise = discoverImages();
  const wishesPromise = loadWishes();

  /* =====================================================
   *  NHẠC NỀN
   * ===================================================== */
  let wantMusic = false;
  bgm.volume = CONFIG.musicVolume;

  function setMusicUI(on) {
    musicBtn.classList.toggle('playing', on);
    musicBtn.textContent = on ? '🔊' : '🔇';
  }

  async function playMusic() {
    try {
      await bgm.play();
      wantMusic = true;
      setMusicUI(true);
    } catch (err) {
      wantMusic = false;
      setMusicUI(false);
    }
  }

  bgm.addEventListener('error', () => {
    wantMusic = false;
    setMusicUI(false);
    notice('Không tìm thấy hoặc không phát được music.mp3 (hãy đặt cùng thư mục với index.html).');
  });

  musicBtn.addEventListener('click', () => {
    if (bgm.paused) playMusic();
    else { bgm.pause(); wantMusic = false; setMusicUI(false); }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) bgm.pause();
    else if (wantMusic) bgm.play().catch(() => {});
  });

  /* =====================================================
   *  KHUNG ẢNH POLAROID BAY LÊN
   * ===================================================== */
  let images = [], wishes = [];
  let cursor = 0;
  const recentLanes = [];

  function pickX(cardW) {
    const W = stage.clientWidth;
    const margin = 8;
    const lanes = clamp(Math.floor(W / (cardW * 1.05)), 2, 6);
    const laneW = (W - margin * 2) / lanes;
    let lane, tries = 0;
    do { lane = Math.floor(Math.random() * lanes); tries++; }
    while (recentLanes.includes(lane) && tries < 12);
    recentLanes.push(lane);
    while (recentLanes.length > Math.min(lanes - 1, 2)) recentLanes.shift();

    const center = margin + laneW * (lane + 0.5);
    const jitter = (Math.random() - 0.5) * Math.max(0, laneW - cardW);
    return clamp(center - cardW / 2 + jitter, margin, W - cardW - margin);
  }

  function spawnCard(delaySec = 0) {
    if (!images.length) return;
    const idx = cursor % images.length;
    cursor++;

    const dur = isMobile() ? CONFIG.riseSeconds.mobile : CONFIG.riseSeconds.desktop;

    const card = document.createElement('div');
    card.className = 'card';
    card.dataset.idx = idx;
    const sway = document.createElement('div');
    sway.className = 'sway';
    const pol = document.createElement('div');
    pol.className = 'polaroid';

    const img = new Image();
    img.className = 'photo';
    img.alt = `Ảnh kỷ niệm ${idx + 1}`;
    img.decoding = 'async';
    img.draggable = false;
    img.src = images[idx];

    const wish = document.createElement('p');
    wish.className = 'wish';
    wish.textContent = wishes.length ? wishes[idx % wishes.length] : CONFIG.fallbackWish;

    pol.append(img, wish);
    sway.appendChild(pol);
    card.appendChild(sway);

    // Đo kích thước trước khi cho chạy animation
    card.style.animation = 'none';
    stage.appendChild(card);
    const w = card.offsetWidth;
    const h = card.offsetHeight;

    card.style.setProperty('--x', pickX(w).toFixed(1) + 'px');
    card.style.setProperty('--card-h', (h + 40) + 'px');
    card.style.setProperty('--rot', rand(-7, 7).toFixed(1) + 'deg');
    card.style.setProperty('--rot2', rand(-5, 5).toFixed(1) + 'deg');
    card.style.setProperty('--dur', dur + 's');
    card.style.setProperty('--sd', (-rand(0, 5)).toFixed(2) + 's');

    card.style.animation = '';
    if (delaySec > 0) card.style.animationDelay = `-${delaySec.toFixed(2)}s, 0s`;
    void card.offsetWidth; // ép trình duyệt áp dụng lại animation

    card.addEventListener('animationend', (e) => {
      if (e.target === card && e.animationName === 'rise') card.remove();
    });
  }

  /* =====================================================
   *  XEM ẢNH PHÓNG TO (lightbox)
   * ===================================================== */
  const lb = $('#lightbox');
  const lbFrame = lb.querySelector('.lb-frame');
  const lbImg = lb.querySelector('.lb-img');
  const lbWish = lb.querySelector('.lb-wish');
  const lbCount = lb.querySelector('.lb-count');
  let lbIdx = -1;
  const lbIsOpen = () => lb.classList.contains('open');

  function wishFor(i) {
    return wishes.length ? wishes[i % wishes.length] : CONFIG.fallbackWish;
  }

  function lbRender(animate) {
    lbImg.src = images[lbIdx];
    lbImg.alt = `Ảnh kỷ niệm ${lbIdx + 1}`;
    lbWish.textContent = wishFor(lbIdx);
    lbCount.textContent = `${lbIdx + 1} / ${images.length}`;
    if (animate) {
      lbFrame.classList.remove('swap');
      void lbFrame.offsetWidth;
      lbFrame.classList.add('swap');
    }
  }

  function lbHearts() {
    const r = lbFrame.getBoundingClientRect();
    fx.hearts(r.left + r.width / 2, r.top + r.height * 0.55, isMobile() ? 22 : 36);
  }

  function lbOpen(i, from) {
    lbIdx = i;
    lbFrame.classList.remove('swap');
    lbRender(false);
    lb.classList.add('open');
    document.body.classList.add('lb-open');
    if (from) fx.burst(from.x, from.y, 70);
    setTimeout(lbHearts, 250);
  }

  function lbClose() {
    lb.classList.remove('open');
    document.body.classList.remove('lb-open');
  }

  function lbStep(d) {
    if (!images.length) return;
    lbIdx = (lbIdx + d + images.length) % images.length;
    lbRender(true);
    lbHearts();
  }

  stage.addEventListener('click', (e) => {
    const card = e.target.closest && e.target.closest('.card');
    if (!card) return;
    lbOpen(+card.dataset.idx, { x: e.clientX, y: e.clientY });
  });

  lb.querySelector('.lb-close').addEventListener('click', lbClose);
  lb.querySelector('.lb-prev').addEventListener('click', (e) => { e.stopPropagation(); lbStep(-1); });
  lb.querySelector('.lb-next').addEventListener('click', (e) => { e.stopPropagation(); lbStep(1); });
  // Bấm ra ngoài khung ảnh -> đóng
  lb.addEventListener('click', (e) => {
    if (!e.target.closest('.lb-frame, .lb-nav, .lb-close')) lbClose();
  });
  document.addEventListener('keydown', (e) => {
    if (!lbIsOpen()) return;
    if (e.key === 'Escape') lbClose();
    else if (e.key === 'ArrowLeft') lbStep(-1);
    else if (e.key === 'ArrowRight') lbStep(1);
  });
  // Vuốt trái/phải trên điện thoại
  let tx = null;
  lb.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', (e) => {
    if (tx === null) return;
    const dx = e.changedTouches[0].clientX - tx;
    tx = null;
    if (Math.abs(dx) > 55) lbStep(dx < 0 ? 1 : -1);
  }, { passive: true });

  /* ---------- Vệt lấp lánh theo con trỏ / ngón tay ---------- */
  let lastTrail = 0;
  window.addEventListener('pointermove', (e) => {
    if (!document.body.classList.contains('started')) return;
    const now = performance.now();
    if (now - lastTrail < 45) return;
    lastTrail = now;
    fx.trail(e.clientX, e.clientY);
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    if (!document.body.classList.contains('started')) return;
    for (let i = 0; i < 5; i++) fx.trail(e.clientX, e.clientY);
  }, { passive: true });

  function startSlideshow() {
    const mobile = isMobile();
    const dur = mobile ? CONFIG.riseSeconds.mobile : CONFIG.riseSeconds.desktop;
    const n = mobile ? CONFIG.cardsOnScreen.mobile : CONFIG.cardsOnScreen.desktop;
    const interval = dur / n;

    // Điền sẵn vài khung đang bay giữa màn hình để không bị trống lúc đầu
    for (let k = n - 1; k >= 1; k--) spawnCard(interval * k);
    spawnCard(0);

    setInterval(() => {
      if (document.hidden || lbIsOpen()) return;
      if (stage.children.length > n + 3) return;
      spawnCard(0);
    }, interval * 1000);
  }

  /* =====================================================
   *  NÚT "MỞ QUÀ"
   * ===================================================== */
  startBtn.addEventListener('click', async () => {
    startBtn.disabled = true;

    playMusic();                       // phải gọi ngay trong sự kiện bấm để được phép phát
    intro.classList.add('hide');
    document.body.classList.add('started');

    fx.burst(window.innerWidth / 2, window.innerHeight * 0.55, 170);
    setTimeout(() => fx.burst(window.innerWidth * 0.2, window.innerHeight * 0.4, 90), 350);
    setTimeout(() => fx.burst(window.innerWidth * 0.8, window.innerHeight * 0.4, 90), 650);

    [images, wishes] = await Promise.all([imagesPromise, wishesPromise]);

    if (!images.length) {
      notice('Không tìm thấy ảnh 1.jpg, 2.jpg, ... trong cùng thư mục với index.html.', 15000);
      return;
    }
    if (wishesFailed) {
      notice('Không đọc được loichuc.txt. Hãy mở trang qua Live Server / máy chủ cục bộ (không mở trực tiếp file HTML).', 15000);
    }

    startSlideshow();
    setInterval(() => {
      if (!document.hidden) fx.burst(rand(0.15, 0.85) * window.innerWidth, rand(0.2, 0.45) * window.innerHeight, 45);
    }, 15000);
  });
})();
