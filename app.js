/* Alyema — Manifest Your Reality */
(function () {
  'use strict';
  if (window.__LUMINARA_APP_INITIALIZED__) return;
  window.__LUMINARA_APP_INITIALIZED__ = true;

  /* ═══════ Boot splash：白底字标，加载完成后淡出 ═══════ */
  (function () {
    var el = document.getElementById('bootSplash');
    // 只有 iOS 主屏启动时会带 .on；其它环境不渲染，直接结束
    if (!el || !el.classList.contains('on')) return;
    var t0 = Date.now();
    var done = false;
    function hide() {
      if (done) return;
      done = true;
      // 至少停留 700ms，避免一闪而过；之后淡出并移除
      var wait = Math.max(0, 700 - (Date.now() - t0));
      setTimeout(function () {
        el.classList.add('is-hidden');
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 600);
      }, wait);
    }
    if (document.readyState === 'complete') hide();
    else window.addEventListener('load', hide);
    setTimeout(hide, 3000);
  })();

  /* ═══════ Mobile/Desktop desire textarea placeholder sync ═══════ */
  // 两个 textarea 按设备类显隐；输入时同步值，保证 #fsDesire 始终有最新内容。
  (function () {
    var d = document.querySelector('.fs-desire-desktop');
    var m = document.querySelector('.fs-desire-mobile');
    if (!d || !m) return;
    function sync(source, target) { target.value = source.value; }
    d.addEventListener('input', function () { sync(d, m); });
    m.addEventListener('input', function () { sync(m, d); });
  })();

/* ═══════ 手机端预设 chips 横滑：箭头点击 + 箭头随滚动位置显隐 ═══════ */
  // 桌面端该行是换行布局、无滚动，箭头恒隐藏（CSS 限定 device-mobile 才显示）。
  (function () {
    var wrap = document.querySelector('.fs-presets-wrap');
    if (!wrap) return;
    var row = wrap.querySelector('.fs-presets-row');
    var arrowL = wrap.querySelector('.fs-scroll-arrow-left');
    var arrowR = wrap.querySelector('.fs-scroll-arrow-right');
    if (!row || !arrowL || !arrowR) return;

    // 点击箭头：取当前最接近容器中心的那枚 chip 的下一枚（反向取上一枚），平滑滚到容器中间。
    // 用 getBoundingClientRect 计算（chip 的 offsetParent 是卡片而非滚动区，offsetLeft 会算错）。
    function scrollToNeighbor(dir) {
      var list = Array.prototype.slice.call(row.querySelectorAll('.fs-preset-btn'));
      if (!list.length) return;
      var rowRect = row.getBoundingClientRect();
      var centerX = rowRect.left + rowRect.width / 2;
      var idx = 0, best = Infinity;
      list.forEach(function (c, i) {
        var r = c.getBoundingClientRect();
        var dist = Math.abs(r.left + r.width / 2 - centerX);
        if (dist < best) { best = dist; idx = i; }
      });
      var target = list[Math.max(0, Math.min(list.length - 1, idx + dir))];
      var tr = target.getBoundingClientRect();
      var max = row.scrollWidth - row.clientWidth;
      var left = Math.max(0, Math.min(row.scrollLeft + (tr.left + tr.width / 2) - centerX, max));
      try { row.scrollTo({ left: left, behavior: 'smooth' }); }
      catch (e) { row.scrollLeft = left; }
    }

    // 箭头显隐：开头只显右箭头、结尾只显左箭头、中间两个都显
    function updateArrows() {
      var max = row.scrollWidth - row.clientWidth;
      var atStart = row.scrollLeft <= 2;
      var atEnd = max <= 2 || row.scrollLeft >= max - 2;
      arrowL.classList.toggle('visible', !atStart);
      arrowR.classList.toggle('visible', !atEnd);
    }

    arrowL.addEventListener('click', function () { scrollToNeighbor(-1); });
    arrowR.addEventListener('click', function () { scrollToNeighbor(1); });
    row.addEventListener('scroll', updateArrows);
    window.addEventListener('resize', updateArrows);
    updateArrows();
    // 关键：本行所在的 tab 页初始 display:none（默认激活的是 #tab-today），
    // 首测必然得到 0×0 → 误判"无内容可滑" → 双箭皆藏；切到该 tab 后若无事件重算，
    // 就会"进了 Living Reality 页没有箭头，要手滑一下才出来"。
    // ① ResizeObserver：行从 0×0 变为实际尺寸（切 tab / 旋屏）时重算
    if (typeof ResizeObserver !== 'undefined') {
      try { new ResizeObserver(updateArrows).observe(row); } catch (e) {}
    }
    // ② MutationObserver：监听 tab 页 active 类切换，双保险（老浏览器无 RO 时靠它）
    var futureSec = document.getElementById('tab-future');
    if (futureSec && typeof MutationObserver !== 'undefined') {
      try {
        new MutationObserver(updateArrows).observe(futureSec, { attributes: true, attributeFilter: ['class'] });
      } catch (e) {}
    }
    // ③ 其余兜底：Web 字体就绪改变 chip 宽度 / load / 延迟
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(updateArrows);
    }
    window.addEventListener('load', updateArrows);
    setTimeout(updateArrows, 300);
    setTimeout(updateArrows, 1000);
  })();

  /* ═══════ Starfield Canvas ═══════ */
  var canvas = document.getElementById('starfield');
  var ctx = canvas.getContext('2d');
  var stars = [], W, H;
  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  var STAR_PALETTES = {
    'luminara': ['255,220,170', '210,170,240'],
    'manifest-light': ['232,184,109', '244,166,189', '184,161,227'],
    'manifest-dark': ['255,255,255', '220,210,255', '255,230,200'],
    'prism': ['255,255,255', '255,170,190', '255,209,128', '143,195,245'],
    'ios': ['90,200,250', '0,122,255', '255,255,255']
  };
  var starPalette = STAR_PALETTES['prism'];

  for (var i = 0; i < 140; i++) {
    stars.push({
      x: Math.random() * W, y: Math.random() * H,
      r: Math.random() * 1.8 + 0.3,
      speed: Math.random() * 0.35 + 0.08,
      twinkle: Math.random() * Math.PI * 2,
      twinkleSpeed: Math.random() * 0.02 + 0.004,
      pi: i % 2
    });
  }

  function drawStars() {
    ctx.clearRect(0, 0, W, H);
    stars.forEach(function (s) {
      var hue = starPalette[s.pi % starPalette.length];
      var alpha = 0.3 + 0.7 * (Math.sin(s.twinkle) * 0.5 + 0.5);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(' + hue + ',' + alpha + ')';
      ctx.fill();
      if (s.r > 1.0) {
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 3.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(' + hue + ',' + (alpha * 0.06) + ')';
        ctx.fill();
      }
      s.y -= s.speed;
      s.twinkle += s.twinkleSpeed;
      if (s.y < -10) { s.y = H + 10; s.x = Math.random() * W; }
    });
    if (Math.random() < 0.004) {
      var sx = Math.random() * W * 0.8, sy = Math.random() * H * 0.5;
      var len = 60 + Math.random() * 50;
      var grd = ctx.createLinearGradient(sx, sy, sx + len * 1.5, sy + len);
      var sc = starPalette[0];
      grd.addColorStop(0, 'rgba(' + sc + ',0.8)');
      grd.addColorStop(1, 'rgba(' + sc + ',0)');
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.lineTo(sx + len * 1.5, sy + len);
      ctx.strokeStyle = grd; ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    requestAnimationFrame(drawStars);
  }
  drawStars();

  /* ═══════ Data Layer ═══════ */
  var KEY = 'manifest_data_v1';
  var defaults = {
    goals: [], affirmFavs: [], affirmCustom: [],
    vision: [], activeDays: [], meditationMin: 0, saved: [],
    profile: { name: '', area: '', desire: '' }
  };

  var db = load();
  function load() {
    try { var raw = localStorage.getItem(KEY); if (raw) return Object.assign({}, defaults, JSON.parse(raw)); } catch (e) {}
    return Object.assign({}, defaults);
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }

  // 历史遗留清理：同一 jobId 的视频被旧版轮询重复写入时，只保留最新的一条
  (function dedupeVideoCards() {
    if (!db || !Array.isArray(db.aiVision)) return;
    var seen = {};
    var before = db.aiVision.length;
    db.aiVision = db.aiVision.filter(function (v) {
      if (!v || !v.jobId) return true;   // 照片等无 jobId 的卡片不参与去重
      if (seen[v.jobId]) return false;
      seen[v.jobId] = true;
      return true;                       // 数组最新的在前，保留第一条
    });
    if (db.aiVision.length !== before) save();
  })();

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function markActive() {
    var t = todayStr();
    if (db.activeDays.indexOf(t) === -1) { db.activeDays.push(t); save(); syncUserContent(); }
  }
  function streak() {
    var set = {};
    db.activeDays.forEach(function (d) { set[d] = 1; });
    var n = 0, d = new Date();
    if (!set[fmt(d)]) d.setDate(d.getDate() - 1);
    while (set[fmt(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function fmt(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* ═══════ Affirmation Library ═══════ */
  var AFFIRMATIONS = {
    'Abundance': [
      'Money flows to me effortlessly from expected and unexpected sources.',
      'I am a magnet for wealth, prosperity, and abundance.',
      'I deserve to live a life of financial freedom.',
      'Abundance is my natural state of being.',
      'I am open to receive unlimited abundance from the Universe.',
      'Every dollar I spend returns to me multiplied.',
      'I attract opportunities that bring me wealth every day.',
      'My bank account grows steadily and effortlessly.',
      'I am worthy of receiving all the riches life has to offer.',
      'Prosperity flows through every area of my life.'
    ],
    'Love': [
      'I am deeply loved and cherished.',
      'My soulmate is on their way to me right now.',
      'I am worthy of a passionate, healthy, and fulfilling relationship.',
      'Love surrounds me everywhere I go.',
      'I radiate love and attract love effortlessly.',
      'I give and receive love with an open heart.',
      'My heart is open to giving and receiving pure love.',
      'I am a magnet for kind, honest, and loving people.',
      'Every day my relationship becomes deeper and more beautiful.',
      'I feel loved, safe, and fully supported.'
    ],
    'Career': [
      'My talents are seen, valued, and rewarded.',
      'The perfect opportunity is already making its way to me.',
      'I do what I love and prosper abundantly from it.',
      'Every step I take leads me to my highest purpose.',
      'I am confident, capable, and successful in all I do.',
      'Success comes to me easily and naturally every day.',
      'My work brings me joy, meaning, and great reward.',
      'I am recognized and appreciated for my unique gifts.',
      'New doors of opportunity keep opening for me.',
      'I lead with passion and succeed with ease.'
    ],
    'Wellness': [
      'Every cell in my body vibrates with energy and health.',
      'I am radiant, vibrant, and full of life force.',
      'My body heals, restores, and strengthens each day.',
      'I treat my body with love, and it loves me back.',
      'Perfect health is my birthright.',
      'I am in perfect balance — body, mind, and spirit.',
      'I am full of boundless, radiant, healthy energy.',
      'My immune system is strong, calm, and resilient.',
      'Every breath I take fills me with vitality.',
      'I nourish my body with love and watch it thrive.'
    ],
    'Growth': [
      'I trust myself completely and believe in my journey.',
      'Everything is unfolding perfectly for my highest good.',
      'I have the power to create the life of my dreams.',
      'I live in the present moment, peaceful and powerful.',
      'The Universe always has my back.',
      'I grow into the strongest, wisest version of myself.',
      'I embrace change as a path to my highest self.',
      'Every challenge is an opportunity for me to evolve.',
      'I release old patterns and step into my power.',
      'I am learning, growing, and becoming better every day.'
    ],
    'Freedom': [
      'I am free to live the life I truly desire.',
      'I release all limits and claim my freedom.',
      'Every choice I make moves me closer to liberation.',
      'I am unshackled from doubt and fear.',
      'My future is open, bright, and mine to design.',
      'I let go of what no longer serves me with ease.',
      'I give myself permission to be completely free.',
      'I break every chain that once held me back.',
      'My life is full of limitless possibilities.',
      'I choose freedom, peace, and joy in every moment.'
    ]
  };
  var QUOTES = [
    'What you focus on, you attract.',
    'Imagination is the beginning of creation.',
    'Gratitude for what you have opens the door to more.',
    'The Universe responds to your frequency, not your words.',
    'Become it first, then you shall have it.',
    'Believe it, and you will see it.',
    'Your beliefs are shaping your reality right now.'
  ];

  /* ═══════ Helpers ═══════ */
  function $(s) { return document.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
  function el(tag, cls, text) {
    var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e;
  }

  /* ═══════ Tab Navigation ═══════ */
  $$('.tab-btn').forEach(function (btn) {
    btn.addEventListener('click', function () { goTab(btn.dataset.tab); });
  });
  function goTab(id) {
    // 切模块不打断 Audio Studio 的播放：音频挂在 body 上的独立播放器里，后台继续播，
    // 锁屏/控制中心也能继续暂停。真正需要停止时由「新目标 / 换语音 / 删语音」等动作自己调用。
    // Sub-pages of Affirmations keep the "Affirm" nav item highlighted.
    var navId = (id === 'tab-affirm-fav' || id === 'tab-affirm-own') ? 'tab-affirm' : id;
    var hasNav = false;
    $$('.tab-btn').forEach(function (b) {
      var on = b.dataset.tab === navId;
      if (on) hasNav = true;
      b.classList.toggle('active', on);
    });
    if (!hasNav) {
      var more = $$('.tab-btn').filter(function (b) { return b.dataset.tab === 'tab-more'; })[0];
      if (more) more.classList.add('active');
    }
    $$('.side-link').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === navId); });
    $$('.ds-user').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === navId); });
    $$('.tab-page').forEach(function (p) { p.classList.toggle('active', p.id === id); });
    if (id === 'tab-ai-vision' && typeof setAiSubTab === 'function') setAiSubTab('home');
    if (id === 'tab-wallpaper' && typeof window.renderWpRefs === 'function') window.renderWpRefs();
    if (id === 'tab-future' && typeof loadSavedVoices === 'function') loadSavedVoices();
    window.scrollTo(0, 0);
  }
  $$('.mini-card, .focus-card, .more-card, .hq-btn').forEach(function (c) {
    c.addEventListener('click', function () { goTab(c.dataset.goto); });
  });
  $$('.side-link').forEach(function (b) {
    b.addEventListener('click', function () { goTab(b.dataset.tab); });
  });
  $$('.ds-user').forEach(function (b) {
    b.addEventListener('click', function () { goTab(b.dataset.tab); });
  });

  /* ═══════ Brand → back to landing site ═══════ */
  var brandHome = 'landing.html';
  $$('.ds-brand, .brand').forEach(function (br) {
    br.style.cursor = 'pointer';
    br.addEventListener('click', function () { window.location.href = brandHome; });
  });

  /* ═══════ Subscriptions / Pricing ═══════ */
  var currentBilling = 'yearly';
  function setBillingMode(mode) {
    currentBilling = mode === 'monthly' ? 'monthly' : 'yearly';
    var btns = $$('.plans-toggle-btn');
    btns.forEach(function (b) { b.classList.toggle('active', b.dataset.billing === mode); });
    $$('#tab-plans [data-price]').forEach(function (el) { el.hidden = el.dataset.price !== mode; });
    $$('#tab-plans [data-note]').forEach(function (el) { el.hidden = el.dataset.note !== mode; });
    $$('#tab-plans [data-credits]').forEach(function (el) { el.hidden = el.dataset.credits !== mode; });
    var saveBadge = $('#plansSave');
    if (saveBadge) saveBadge.hidden = mode !== 'yearly';
    // 授权金额随月付/年付切换，必须与卡片上的价格一致
    var renewAmt = $('#planRenewAmount');
    if (renewAmt) {
      renewAmt.textContent = mode === 'monthly'
        ? '$5.00 per month (Lite) or $9.90 per month (Pro)'
        : '$29.00 per year (Lite) or $70.00 per year (Pro)';
    }
    // 月付 / 年付切换会改变"目标周期"，按钮可用性要跟着重算
    if (typeof refreshPlanBtns === 'function') refreshPlanBtns();
  }
  $$('.plans-toggle-btn').forEach(function (b) {
    b.addEventListener('click', function () { setBillingMode(b.dataset.billing); });
  });
  /* Dodo Payments 结账：必须登录，否则 webhook 回来无法把订阅对上账号 */
  var checkoutBusy = false;

  /** 订阅按钮文案：固定为 Get Lite / Get Pro（与落地页一致，月付/年付同文案） */
  function planBtnLabel(plan) {
    return plan === 'lite' ? 'Get Lite' : 'Get Pro';
  }
  /* ── 换档规则（与后端 handleCreateCheckout 保持一致，前端只做展示层拦截）──
     同档同周期  禁止（重复购买 → 两笔订阅并存、双扣）
     月 → 年     允许（延长周期）
     年 → 月     禁止（周期倒退）
     lite → pro  允许（升级，含 lite年 → pro月：升级优先）
     pro → lite  禁止（降级；只能取消后等到期再买）
     周期未知（迁移 20261013220000 之前的订阅）一律放行：宁可放行，也不锁死真实用户 */
  var PLAN_RANK = { free: 0, lite: 1, pro: 2 };
  var PERIOD_RANK = { monthly: 0, yearly: 1 };
  function switchAllowed(nextPlan, nextPeriod) {
    var cur = (creditState && creditState.plan) || 'free';
    if (cur !== 'lite' && cur !== 'pro') return true; // 当前无生效订阅
    if (!creditState.planPeriod) return true;         // 周期未知 → 放行
    if ((PLAN_RANK[nextPlan] || 0) < (PLAN_RANK[cur] || 0)) return false;
    if (nextPlan === cur) {
      if (nextPeriod === creditState.planPeriod) return false;
      return (PERIOD_RANK[nextPeriod] || 0) > (PERIOD_RANK[creditState.planPeriod] || 0);
    }
    return true; // 升级
  }
  /** 结账前明示同意：① 条款 ② 自动续订授权，两者都必须主动勾选 */
  function planConsentOk() {
    var t = $('#planTermsCheck'), r = $('#planRenewCheck');
    return !!(t && t.checked && r && r.checked);
  }
  /* 未勾选就点订阅：勾选区域抖动 + 一行红色提示（与上传照片的拦截方式一致，
     按钮本身不置灰，保证用户点得下去、能看到反馈） */
  function planConsentWarn() {
    var wrap = $('#planConsentNote'), hint = $('#planConsentHint');
    if (wrap) {
      wrap.classList.remove('shake');
      void wrap.offsetWidth; // 重排一次，连续点击也能重新播放动画
      wrap.classList.add('shake');
    }
    if (hint) hint.classList.remove('hidden');
  }
  /** 刷新两张卡的按钮状态：只按换档规则判定（同档位换周期要放行，如月付 → 年付）。
     同意与否不在这里禁用按钮，改由点击时提示，避免按钮灰掉后用户不知道该点哪里。 */
  function refreshPlanBtns() {
    $$('#tab-plans .plan-card .plan-btn').forEach(function (b) {
      var plan = b.dataset.plan === 'lite' ? 'lite' : 'pro';
      b.disabled = !switchAllowed(plan, currentBilling);
      b.textContent = planBtnLabel(plan);
    });
  }
  /** 被点的那张卡显示「Opening checkout…」；另一张只置灰禁用，保持原文案 */
  function setPlanBtnBusy(busy, clickedBtn) {
    if (busy) {
      var target = clickedBtn || null;
      $$('#tab-plans .plan-card .plan-btn').forEach(function (b) {
        b.disabled = true;
        if (!target || b === target) b.textContent = 'Opening checkout…';
      });
    } else {
      refreshPlanBtns();
    }
  }
  /* 同意留痕：金额必须与页面展示一致（与 setBillingMode 里的文案同源） */
  var PLAN_PRICES = {
    lite: { monthly: 5, yearly: 29 },
    pro: { monthly: 9.9, yearly: 70 }
  };
  var CONSENT_VERSION = '2026-10-28';

  /* 把这次结账的明示同意写进 consent_records（append-only 审计表）。
     失败不阻断支付：Dodo 自己的结账页也留存同意记录，这里只是我方证据。
     最多等 1.5s，避免网络慢时用户点了没反应。 */
  async function logPlanConsent(period, plan) {
    try {
      var s = savedSession(), cfg = supabaseCfg();
      if (!s || !s.user || !s.user.id || !s.access_token || !cfg.url) return;
      var note = $('#planConsentNote');
      var row = {
        user_id: s.user.id,
        plan: plan,
        period: period,
        amount_usd: (PLAN_PRICES[plan] && PLAN_PRICES[plan][period]) || null,
        currency: 'USD',
        terms_version: CONSENT_VERSION,
        terms_checked: !!($('#planTermsCheck') && $('#planTermsCheck').checked),
        renew_checked: !!($('#planRenewCheck') && $('#planRenewCheck').checked),
        consent_text: note ? (note.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 900) : '',
        user_agent: (navigator.userAgent || '').slice(0, 400),
        locale: (navigator.language || '').slice(0, 20),
        page: (location.pathname || '').slice(0, 120)
      };
      await Promise.race([
        sbFetch('/rest/v1/consent_records', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
          body: JSON.stringify(row)
        }),
        new Promise(function (resolve) { setTimeout(resolve, 1500); })
      ]);
    } catch (e) { console.warn('consent log:', e); }
  }

  async function startCheckout(period, plan, btn) {
    if (checkoutBusy) return;
    if (!creditState.signedIn) {
      openLoginModal('Sign in or create an account to subscribe — your plan is tied to your account ✦');
      return;
    }
    // 结账前明示同意：条款勾选与自动续订授权必须分开且都勾上（加州 ARL 要求续订同意独立）
    if (!planConsentOk()) {
      planConsentWarn();
      return;
    }
    checkoutBusy = true;
    setPlanBtnBusy(true, btn);
    var buyPeriod = period || currentBilling;
    var buyPlan = plan === 'lite' ? 'lite' : 'pro';
    // 先落同意记录，再创建结账链接
    await logPlanConsent(buyPeriod, buyPlan);
    try {
      var res = await callUnifiedApi('create-checkout', {
        period: buyPeriod,
        plan: buyPlan
      });
      var data = await res.json().catch(function () { return {}; });
      if (data && data.checkout_url) { window.location.href = data.checkout_url; return; }
      if (data && data.error === 'auth_required') {
        openLoginModal('Please sign in again, then subscribe ✦');
        return;
      }
      // 换档被拒（后端 409）：给出人话提示，别暴露错误码
      if (res.status === 409 && data && data.error) {
        var blockedMsg =
          data.error === 'already_subscribed' ? 'You are already on this plan.'
          : data.error === 'period_downgrade_not_allowed' ? 'Switching from yearly to monthly is not available.'
          : 'Downgrades are not available while your plan is active — cancel it, then subscribe again after it ends.';
        toastCredits(blockedMsg);
        return;
      }
      toastCredits(data && data.error ? ('Checkout unavailable (' + data.error + ')') : 'Checkout is not available yet.');
    } catch (e) {
      toastCredits('Network error — please try again.');
    } finally {
      checkoutBusy = false;
      setPlanBtnBusy(false);
    }
  }
  $$('#tab-plans .plan-card .plan-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      startCheckout(currentBilling, btn.dataset.plan === 'lite' ? 'lite' : 'pro', btn);
    });
  });
  if ($('#planTermsCheck') || $('#planRenewCheck')) {
    ['#planTermsCheck', '#planRenewCheck'].forEach(function (sel) {
      if (!$(sel)) return;
      $(sel).addEventListener('change', function () {
        // 两个都勾上后收起红字提示（与上传声明的行为一致）
        if (planConsentOk() && $('#planConsentHint')) $('#planConsentHint').classList.add('hidden');
        refreshPlanBtns();
      });
    });
  }

  /* ---------- 订阅卡选中态：点卡切换高亮（featured 样式跟人走），按钮才去支付 ---------- */
  function setSelectedPlan(plan) {
    $$('#tab-plans .plan-card').forEach(function (card) {
      var sel = card.dataset.planCard === plan;
      card.classList.toggle('plan-card-featured', sel);
      var badge = card.querySelector('[data-plan-badge]');
      if (badge) badge.hidden = !sel;
      var btn = card.querySelector('.plan-btn');
      if (btn) btn.classList.toggle('plan-btn-cta', sel);
    });
  }
  setSelectedPlan('pro'); // 默认 Pro 高亮
  $$('#tab-plans .plan-card').forEach(function (card) {
    card.addEventListener('click', function (e) {
      if (e.target.closest('.plan-btn')) return; // 按钮自己负责支付，不触发选中
      setSelectedPlan(card.dataset.planCard);
    });
  });
  if ($('#gateSignIn')) $('#gateSignIn').addEventListener('click', function () {
    openLoginModal('Sign in or create an account to subscribe ✦');
  });

  /* ══════════════════════════════════════════════════════════════
     AI Credits & Pro subscription
     余额与订阅状态全部由服务端返回（/api 或 Supabase Edge Function），
     前端只负责展示、拦截与提示，绝不本地加减余额。
     ══════════════════════════════════════════════════════════════ */

  var creditState = {
    loaded: false, signedIn: false,
    balance: 0, plan: 'free', planExpiresAt: null, prices: null,
    // 当前订阅的计费周期 monthly / yearly（后端 plan_period；迁移前老订阅为 null）
    planPeriod: null,
    // 已排定「本期末取消」：Dodo 不会为这个动作发 webhook，状态由后端落库后下发
    cancelScheduled: false
  };

  /** 本地模式（未配 Supabase）用设备号作为账本主键 */
  function deviceId() {
    var k = 'luminara_device_id';
    var v = null;
    try { v = localStorage.getItem(k); } catch (e) {}
    if (!v) {
      v = uid() + uid();
      try { localStorage.setItem(k, v); } catch (e) {}
    }
    return v;
  }

  function isPro() { return String(creditState.plan || '').toLowerCase() === 'pro'; }
  /** 已付费（Lite 或 Pro）：内容类功能（收藏 / 自定义 / 壁纸下载 / Studio）的门槛 */
  function isPaid() {
    var p = String(creditState.plan || '').toLowerCase();
    return p === 'pro' || p === 'lite';
  }
  function isLite() { return String(creditState.plan || '').toLowerCase() === 'lite'; }
  function planLabel() { return isPro() ? 'Pro' : (isLite() ? 'Lite' : 'Free'); }
  function usd(n) { return '$' + Number(n || 0).toFixed(2); }

  async function creditRequest(action, payload) {
    var res = await callUnifiedApi(action, payload || {});
    var data = {};
    try { data = (await res.json()) || {}; } catch (e) { data = {}; }
    return { res: res, data: data };
  }

  async function loadCredits() {
    try {
      var out = await creditRequest('credits');
      var d = out.data || {};
      if (d.prices) creditState.prices = d.prices;
      creditState.signedIn = !!d.signedIn;
      creditState.balance = Number(d.balance) || 0;
      creditState.plan = d.plan || 'free';
      creditState.planExpiresAt = d.plan_expires_at || null;
      creditState.planPeriod = d.plan_period || null;
      creditState.cancelScheduled = !!d.cancel_scheduled;
    } catch (e) {
      creditState.signedIn = false;
    }
    creditState.loaded = true;
    renderCredits();
    renderAffirm();
    renderSwipe();
    return creditState;
  }

  function renderCredits() {
    // 顶部余额药丸
    if ($('#walletBalance')) $('#walletBalance').textContent = String(creditState.balance);
    if ($('#walletPlan')) {
      $('#walletPlan').classList.toggle('hidden', !isPaid());
      $('#walletPlan').textContent = planLabel().toUpperCase();
    }
    if ($('#walletPill')) $('#walletPill').classList.toggle('low', creditState.signedIn && !isPaid() && creditState.balance <= 0);

    // 侧栏余额入口（桌面端）
    if ($('#dsWalletBalance')) $('#dsWalletBalance').textContent = String(creditState.balance);
    if ($('#dsWalletPlan')) {
      $('#dsWalletPlan').classList.toggle('hidden', !isPaid());
      $('#dsWalletPlan').textContent = planLabel().toUpperCase();
    }
    if ($('#dsWallet')) $('#dsWallet').classList.toggle('low', creditState.signedIn && !isPaid() && creditState.balance <= 0);

    // 钱包卡
    if ($('#cwBalance')) $('#cwBalance').textContent = String(creditState.balance);
    var cwPlan = $('#cwPlan');
    if (cwPlan) {
      // 平时（付费未取消）不显示任何日期 —— 「Pro · until 2026/11/8」会被误读成"那天就结束"。
      // 只在已取消时出现完整说明：权益保留到哪天、之后变免费、不再扣钱。
      if (isPaid() && creditState.cancelScheduled) {
        var cwExp = fmtDayLong(creditState.planExpiresAt);
        cwPlan.textContent = 'Your ' + planLabel() + ' plan stays active until ' +
          (cwExp || 'the end of your current billing period') +
          '. After that, your account switches to Free and you will not be charged again.';
        cwPlan.classList.add('pro');
        cwPlan.classList.remove('hidden');
      } else if (isPaid()) {
        cwPlan.classList.add('hidden');
      } else {
        cwPlan.textContent = 'Not subscribed';
        cwPlan.classList.remove('pro');
        cwPlan.classList.remove('hidden');
      }
    }

    // 订阅状态行 / 按钮
    if ($('#planStatusLine')) {
      if (isPro()) {
        $('#planStatusLine').textContent = 'Pro is active — everything unlocked, including AI features.';
      } else if (isLite()) {
        $('#planStatusLine').textContent =
          'Lite is active — favourites, your own affirmations and wallpaper downloads. Upgrade to Pro for AI features.';
      } else {
        $('#planStatusLine').textContent = creditState.signedIn
          ? 'You are not subscribed — pick Lite or Pro below.'
          : 'Please sign in, then subscribe to unlock everything.';
      }
    }
    if ($('#gateSignIn')) $('#gateSignIn').classList.toggle('hidden', isPaid() || creditState.signedIn);
    refreshPlanBtns();

    updateCostBadges();
    renderSubscription();
  }

  function fmtDay(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    return isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
  }

  /* 订阅日期一律用「月份全拼 + 日 + 年」的固定英文格式（November 8, 2026）。
     不要依赖 toLocaleDateString()：它在不同 locale 下会输出 11/8/2026 或 8/11/2026，
     「到底是 11 月 8 日还是 8 月 11 日」的歧义会直接变成
     「我以为那天就停了 / 我以为那天才扣钱」的误解 → 拒付。全拼零歧义。 */
  var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  function fmtDayLong(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return MONTH_NAMES[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
  }

  /* ─── 订阅状态 + 取消订阅（产品在内部完成） ─────────────
     取消走我们自己的后端（action = cancel-subscription）：一键完成、不跳门户、不用收邮件。
     换卡 / 下载发票仍需 Dodo 门户，因此保留门户链接作为次级入口。
     Dodo 后台 Sales → Customer → Share invite 可拿到 business_id（形如 bus_xxx）。 */
  var DODO_PORTAL_URL = 'https://customer.dodopayments.com/login/bus_0NbJZu7wc0bWokMQNX9u0';

  function portalReady() {
    return DODO_PORTAL_URL.indexOf('REPLACE_ME') === -1;
  }

  function acctEmail() {
    try {
      var s = savedSession();
      if (s && s.user && s.user.email) return String(s.user.email);
    } catch (e) { /* session helper unavailable */ }
    return '';
  }

  function renderSubscription() {
    var box = $('#acctSubBox');
    if (!box) return;
    box.classList.toggle('hidden', !creditState.signedIn);
    if (!creditState.signedIn) return;

    var paid = isPaid();
    var label = planLabel();
    var expiry = fmtDayLong(creditState.planExpiresAt);
    var hasExpiry = paid && !!expiry;
    var cancelled = paid && !!creditState.cancelScheduled;
    var until = hasExpiry ? expiry : 'the end of your current billing period';

    if ($('#acctPlanVal')) $('#acctPlanVal').textContent = cancelled ? label + ' (cancelled)' : label;
    if ($('#acctExpiryRow')) $('#acctExpiryRow').classList.toggle('hidden', !hasExpiry);
    // 同一个日期在两种状态下含义完全相反，标签必须跟着变：
    // 未取消 = 下次自动扣费日（Renews on）；已取消 = 权益结束日（Access ends）。
    // 写成固定的「Active until」两头都会被误读，这正是之前让人看不懂的原因。
    if ($('#acctExpiryLabel')) $('#acctExpiryLabel').textContent = cancelled ? 'Access ends' : 'Renews on';
    if ($('#acctExpiryVal')) $('#acctExpiryVal').textContent = expiry;

    // 未取消：日期已经由上面「Renews on」那行讲清楚，取消入口也在按钮上，
    // 这里不需要再额外加一句说明，保持干净反而更不容易让人多想。
    var note = $('#acctSubNote');
    if (note) note.classList.add('hidden');

    // 已取消：给一份明确的成功回执 —— 说到哪天停、之后变什么、不会再扣钱。
    // 用户点完确认如果看不到「成了」，会以为没生效（重复取消 / 找银行拒付）。
    var done = $('#acctCancelDone');
    if (done) {
      if (cancelled) {
        done.textContent = '✓ Subscription cancelled — you keep ' + label + ' until ' + until +
          ', then your account switches to Free. No further charges.';
        done.classList.remove('hidden');
      } else {
        done.classList.add('hidden');
      }
    }

    // 取消在产品内一键完成；排定后不再重复显示按钮
    var showCancel = paid && !cancelled;
    var cancelBtn = $('#acctCancelSub');
    if (cancelBtn) cancelBtn.classList.toggle('hidden', !showCancel);

    // 换卡 / 下载发票仍需 Dodo 门户；地址未配置时不展示，避免跳到无效页面
    var showBill = paid && portalReady();
    var btn = $('#acctManageSub');
    if (btn) {
      btn.classList.toggle('hidden', !showBill);
      if (showBill) btn.href = DODO_PORTAL_URL;
    }

    var hint = $('#acctManageHint');
    if (hint) {
      if (showBill) {
        var em = acctEmail();
        hint.textContent = em
          ? 'Billing portal — update your card or download invoices using ' + em
          : 'Billing portal — update your card or download invoices.';
        hint.classList.remove('hidden');
      } else {
        hint.classList.add('hidden');
      }
    }

    // 申请退款入口：付费订阅才显示；点击开弹窗（展示客服邮箱 + 复制）
    var showRefund = paid;
    var refundBtn = $('#acctRefund');
    if (refundBtn) refundBtn.classList.toggle('hidden', !showRefund);
  }

  /* ─── 取消订阅：一屏确认 + 温和挽留 ─────────────
     合规红线：取消不能比注册难。因此只一屏、两个按钮都清晰可见，
     不做确认羞辱、不把「继续取消」藏成灰色小字。挽留靠给理由，不靠设障碍。 */
  function openCancelModal() {
    var m = $('#cancelSubModal');
    if (!m) return;
    var label = planLabel();
    var expiry = fmtDayLong(creditState.planExpiresAt);
    var until = (isPaid() && expiry) ? expiry : 'the end of your current billing period';

    if ($('#csIntro')) {
      // 三件事必须一次说清：保留到哪天、之后变什么、不会再扣钱。
      $('#csIntro').textContent = 'Your ' + label + ' plan stays active until ' + until +
        '. After that, your account switches to Free and you will not be charged again.';
    }
    if ($('#csRetention')) {
      $('#csRetention').textContent = 'Credits already in your account stay there.';
    }
    var msg = $('#csMsg');
    if (msg) { msg.textContent = ''; msg.classList.add('hidden'); }
    var confirm = $('#csConfirm');
    if (confirm) { confirm.disabled = false; confirm.textContent = 'Continue cancelling'; }
    m.classList.remove('hidden');
  }

  function closeCancelModal() {
    var m = $('#cancelSubModal');
    if (m) m.classList.add('hidden');
  }

  async function confirmCancelSubscription() {
    var btn = $('#csConfirm');
    var msg = $('#csMsg');
    if (btn) { btn.disabled = true; btn.textContent = 'Cancelling…'; }
    try {
      var out = await creditRequest('cancel-subscription');
      var d = out.data || {};
      if (!out.res.ok || !d.ok) {
        var err = d.error || 'cancel_failed';
        // 本迁移之前开通的订阅没存过 ID —— 退回门户路径，绝不静默失败
        // （用户以为取消了、下月照扣，是最容易引发拒付的情况）
        if (err === 'no_subscription_on_file' && portalReady()) {
          closeCancelModal();
          window.open(DODO_PORTAL_URL, '_blank', 'noopener');
          return;
        }
        if (msg) {
          msg.textContent = 'Could not cancel just now. Please try again, or use the Billing & invoices link below.';
          msg.classList.remove('hidden');
        }
        if (btn) { btn.disabled = false; btn.textContent = 'Continue cancelling'; }
        return;
      }
      creditState.cancelScheduled = true;
      if (d.plan_expires_at != null) creditState.planExpiresAt = d.plan_expires_at;
      closeCancelModal();
      renderSubscription();
      // 即时成功回执：弹窗一关就没了，必须再给一次「操作已生效」的确认
      toastCredits('Subscription cancelled ✓', 4200);
    } catch (e) {
      if (msg) {
        msg.textContent = 'Network problem — please try again.';
        msg.classList.remove('hidden');
      }
      if (btn) { btn.disabled = false; btn.textContent = 'Continue cancelling'; }
    }
  }

  /** 成本（美元）→ 积分：与后端 credits-core.js 的 pointsForCost 完全一致 */
  function ptsForCost(costUsd) {
    var c = Number(costUsd) || 0;
    if (c <= 0) return 0;
    var ps = creditState.prices || {};
    var margin = ps.margin != null ? ps.margin : 0.90;
    var unit = ps.pointValueUsd || 0.01;
    var min = ps.minPoints || 1;
    return Math.max(min, Math.ceil(c / (1 - margin) / unit));
  }

  /** 按成本表估算某动作的积分（与后端 costFor 同口径，取默认参数） */
  function estPoints(action) {
    var ps = creditState.prices || {};
    var t = ps.costTable;
    if (!t) return (ps.costs && ps.costs[action]) || 0;
    var cost = 0;
    switch (action) {
      case 'story': cost = t.story; break;
      case 'voice': cost = 0.5 * t.ttsPer1kChars; break;
      case 'vision-photo': cost = (t.visionPhoto && t.visionPhoto.medium) || 0; break;
      case 'vision-video': cost = 5 * ((t.visionVideoPerSec && t.visionVideoPerSec['480p']) || 0); break;
      case 'optimize-video-prompt': cost = t.optimizeVideoPrompt; break;
    }
    return ptsForCost(cost);
  }

  function setBadge(id, pts) {
    var el = $('#' + id);
    if (!el) return;
    var has = pts !== null && pts !== undefined && pts !== '' && pts !== 0;
    el.textContent = has ? ('✦ ' + pts) : '';
    el.classList.toggle('hidden', !has);
  }

  /** 生成按钮上的积分标价（成本驱动，与后端扣费口径一致） */
  function updateCostBadges() {
    if (!creditState.prices) return;
    setBadge('costStory', estPoints('story'));
    setBadge('costOptimize', estPoints('optimize-video-prompt'));
    setBadge('costPhoto', estPoints('vision-photo'));
    setBadge('costVideo', estPoints('vision-video'));
  }

  /* ---------- 付费墙 & 提示 ---------- */

  var paywall = $('#paywallModal');
  var _pwKind = 'pro';

  function openPaywall(kind, opts) {
    opts = opts || {};
    _pwKind = kind === 'content' ? 'lite' : 'pro'; // 记住拦截类型：内容功能推 Lite，AI 功能推 Pro
    if (!paywall) return;
    var prices = creditState.prices || {};
    var sub = prices.subscription || null;
    var lite = prices.subscriptionLite || null;

    if (kind === 'content') {
      // 内容类功能（收藏 / 自定义肯定语 / 壁纸下载 / Studio）：Lite 与 Pro 都能解锁
      if ($('#pwTitle')) $('#pwTitle').textContent = 'Unlock with Lite or Pro ✦';
      if ($('#pwIntro')) {
        $('#pwIntro').textContent = opts.feature
          ? (opts.feature + ' is included with Lite and Pro.')
          : 'Unlimited affirmations, wallpapers and downloads.';
      }
      if ($('#pwCost')) {
        // 不在付费墙弹窗展示订阅价格，价格统一在 Plans 页展示
        $('#pwCost').classList.add('hidden');
      }
    } else if (kind === 'pro') {
      // AI 能力，未订阅用户：Lite 不含 AI，只能上 Pro
      if ($('#pwTitle')) $('#pwTitle').textContent = 'Unlock with Pro ✦';
      if ($('#pwIntro')) {
        $('#pwIntro').textContent = opts.feature
          ? (opts.feature + ' is a Pro feature — AI tools are not included in Lite.')
          : 'AI journeys, AI vision and monthly credits.';
      }
      if ($('#pwCost')) {
        $('#pwCost').classList.add('hidden');
      }
    } else if (kind === 'upgrade') {
      // 已买 Lite 的用户点 AI 功能：引导升级到 Pro
      if ($('#pwTitle')) $('#pwTitle').textContent = 'Upgrade to Pro ✦';
      if ($('#pwIntro')) {
        $('#pwIntro').textContent = opts.feature
          ? (opts.feature + ' is a Pro feature — upgrade to unlock AI tools and monthly credits.')
          : 'Upgrade to Pro for AI journeys, AI vision and monthly credits.';
      }
      if ($('#pwCost')) {
        $('#pwCost').classList.add('hidden');
      }
    } else {
      if ($('#pwTitle')) $('#pwTitle').textContent = 'Not enough credits';
      if ($('#pwIntro')) $('#pwIntro').textContent = 'AI generation is billed by the model\'s real cost. You need a minimum balance to start a generation.';
      if ($('#pwCost')) {
        $('#pwCost').classList.remove('hidden');
        $('#pwCost').innerHTML = 'Minimum required: <span class="pw-req">' + (opts.required || 0) + ' ✦</span>' +
          (opts.balance != null ? ' · you have ' + opts.balance + ' ✦' : '');
      }
    }
    if ($('#pwBalance')) {
      $('#pwBalance').textContent = 'Your balance: ' + creditState.balance + ' ✦' + (isPro() ? ' · Pro active' : '');
    }
    paywall.classList.remove('hidden');
  }
  function closePaywall() { if (paywall) paywall.classList.add('hidden'); }
  if ($('#pwClose')) $('#pwClose').addEventListener('click', closePaywall);
  if ($('#pwGoPlans')) $('#pwGoPlans').addEventListener('click', function () {
    closePaywall();
    goTab('tab-plans');
    setSelectedPlan(_pwKind); // 从付费墙过来时，预选它推荐的那档
  });
  if (paywall) paywall.addEventListener('click', function (e) { if (e.target === paywall) closePaywall(); });
  if ($('#walletPill')) $('#walletPill').addEventListener('click', function () { goTab('tab-plans'); });

  // 取消订阅弹窗（产品内完成，不跳门户）
  if ($('#acctCancelSub')) $('#acctCancelSub').addEventListener('click', openCancelModal);
  if ($('#csKeep')) $('#csKeep').addEventListener('click', closeCancelModal);
  if ($('#csConfirm')) $('#csConfirm').addEventListener('click', confirmCancelSubscription);
  var cancelModal = $('#cancelSubModal');
  if (cancelModal) cancelModal.addEventListener('click', function (e) {
    if (e.target === cancelModal) closeCancelModal();
  });

  /* ─── 申请退款：弹窗展示客服邮箱 + 一键复制，由用户自行发信 ─────
     用弹窗而非 mailto：只用网页版邮箱的用户点 mailto 可能没反应。
     退款仍走人工（按 Refund Policy 的未使用部分核算），不做自助退款。 */
  var REFUND_EMAIL = 'support@alyema.com';
  function openRefundModal() {
    var m = $('#refundModal');
    if (!m) return;
    var mail = $('#refundMail');
    if (mail) mail.textContent = REFUND_EMAIL;
    var copyBtn = $('#refundCopy');
    if (copyBtn) { copyBtn.textContent = 'Copy'; copyBtn.disabled = false; }
    m.classList.remove('hidden');
  }
  function closeRefundModal() {
    var m = $('#refundModal');
    if (m) m.classList.add('hidden');
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch (e) { return false; }
  }
  function copyRefundEmail() {
    var btn = $('#refundCopy');
    var done = function () {
      if (!btn) return;
      btn.textContent = 'Copied ✓';
      setTimeout(function () { if (btn) btn.textContent = 'Copy'; }, 2000);
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(REFUND_EMAIL).then(done, function () {
          if (fallbackCopy(REFUND_EMAIL)) done(); else toastCredits('Copy failed — please select the email manually.');
        });
      } else if (fallbackCopy(REFUND_EMAIL)) {
        done();
      } else {
        toastCredits('Copy failed — please select the email manually.');
      }
    } catch (e) {
      if (fallbackCopy(REFUND_EMAIL)) done(); else toastCredits('Copy failed — please select the email manually.');
    }
  }
  if ($('#acctRefund')) $('#acctRefund').addEventListener('click', openRefundModal);
  if ($('#refundCopy')) $('#refundCopy').addEventListener('click', copyRefundEmail);
  if ($('#refundClose')) $('#refundClose').addEventListener('click', closeRefundModal);
  var refundModal = $('#refundModal');
  if (refundModal) refundModal.addEventListener('click', function (e) {
    if (e.target === refundModal) closeRefundModal();
  });

  /* ─── 邮箱验证成功提示 ───────────────────────────────────────────
     用户点邮件里的验证链接确认后，App 会（直接，或经落地页转发）拿到 #access_token 并自动登录；
     此时弹出成功提示。按需求：只有点「Close」才关闭 —— 不自动消失，点背景也不关。 */
  function showSignupDoneModal() {
    var m = $('#signupDoneModal');
    if (!m) return;
    m.classList.remove('hidden');
    var btn = $('#signupDoneClose');
    if (btn && btn.focus) { try { btn.focus(); } catch (e) {} }
  }
  function closeSignupDoneModal() {
    var m = $('#signupDoneModal');
    if (m) m.classList.add('hidden');
  }
  if ($('#signupDoneClose')) $('#signupDoneClose').addEventListener('click', closeSignupDoneModal);
  // 刻意不绑「点背景关闭」，也不做定时消失。

  /* 跨标签页：假设用户在 A 标签页注册并停在「Check your inbox…」，在 B 标签页点开验证链接。
     验证链接所在的页面会把会话写进 localStorage；这里监听 storage 事件，
     让「原来那个注册页 A」也刷新账号状态并弹出成功提示。 */
  window.addEventListener('storage', function (e) {
    if (e.key !== 'luminara_session' || !e.newValue) return;
    var s = null;
    try { s = JSON.parse(e.newValue); } catch (err) { s = null; }
    if (!s || !s.access_token) return;
    refreshAccount();
    showSignupDoneModal();
  });

  /** 需要 Pro 的功能入口（全部 AI 能力）统一走这里；Lite 用户会看到「升级 Pro」 */
  function requirePro(feature) {
    if (isPro()) return true;
    openPaywall(isLite() ? 'upgrade' : 'pro', { feature: feature });
    return false;
  }

  /** 需要付费档的功能入口：Lite 与 Pro 都能用，只有 free 被拦 */
  function requirePaid(feature) {
    if (isPaid()) return true;
    openPaywall('content', { feature: feature });
    return false;
  }

  var _creditToastTimer = null;
  var _deferredCreditTimers = [];
  function toastCredits(msg, ms) {
    var t = $('#creditToast');
    if (!t) {
      t = el('div', 'credit-toast');
      t.id = 'creditToast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(_creditToastTimer);
    _creditToastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 2600);
  }

  /* 通用轻提示：默认 4 秒自动消失，点击立即关闭；居中由 CSS 完成，任何视口变化下都保持在中间 */
  var _appToastTimer = null;
  function toastNotify(msg, ms) {
    var t = $('#appToast');
    if (!t) {
      t = el('div', 'app-toast');
      t.id = 'appToast';
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
      t.addEventListener('click', function () {
        clearTimeout(_appToastTimer);
        t.classList.remove('show');
      });
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(_appToastTimer);
    _appToastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 4000);
  }

  /** AI 调用成功：用响应里带回来的 charged / balance 更新 UI，无需再查一次 */
  function applyCreditUsage(data) {
    if (!data || !data.credits) return;
    creditState.balance = Number(data.credits.balance) || 0;
    renderCredits();
    var charged = Number(data.credits.charged) || 0;
    if (charged > 0) toastCredits('−' + charged + ' ✦ · ' + creditState.balance + ' left');
    // 语音 / 旅程是「用后按真实成本扣费」：OpenRouter 的账单要约 85 秒才入账，
    // 扣费完成后才落账，所以这里延后刷新余额，避免用户看到没扣钱的假象。
    if (data.credits.deferred) {
      [30000, 120000, 150000].forEach(function (delay, i) {
        clearTimeout(_deferredCreditTimers[i]);
        _deferredCreditTimers[i] = setTimeout(function () { loadCredits(); }, delay);
      });
    }
  }

  function creditBlocked() {
    var e = new Error('credit_blocked');
    e.__creditBlock = true;
    return e;
  }

  /** 401 / 402 统一处理：未登录 → 登录框；余额不足 → 付费墙。返回 true 表示已拦截 */
  function isCreditBlocked(res, data) {
    var err = String((data && data.error) || '');
    if (res.status === 401 || err === 'auth_required') {
      openLoginModal('Sign in to use AI generation ✦');
      return true;
    }
    if (res.status === 402 || err === 'insufficient_credits') {
      openPaywall('credits', { required: (data && data.required) || 0, balance: (data && data.balance) });
      return true;
    }
    // 403 pro_required：本地前置闸门已弹过订阅框（X-Gate: client），这里只拦截；
    // 服务端 403（本地 plan 过期未刷新、缓存不一致、直连 API）没有弹过，这里补弹一次，
    // 否则用户会「点了没反应」。
    if (res.status === 403 || err === 'pro_required') {
      var gatedLocally = false;
      try { gatedLocally = (res.headers.get('X-Gate') || '') === 'client'; } catch (e) { gatedLocally = false; }
      if (!gatedLocally) openPaywall(isLite() ? 'upgrade' : 'pro', { feature: 'AI features' });
      return true;
    }
    return false;
  }

  /* ═══════ Dashboard ═══════ */
  function renderToday() {
    var now = new Date();
    var week = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    $('#todayDate').textContent = week[now.getDay()] + ', ' + months[now.getMonth()] + ' ' + now.getDate();
    var h = now.getHours();
    var base = h < 6 ? 'The stars are still dreaming' : h < 12 ? 'A beautiful morning to create' : h < 18 ? 'The Universe is listening' : 'Reflect on today\'s magic';
    var name = db.profile && db.profile.name ? ', ' + db.profile.name : '';
    $('#greeting').textContent = base + name;
    var doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
    $('#dailyQuote').textContent = '“' + QUOTES[doy % QUOTES.length] + '”';
    $('#statStreak').textContent = streak();
    $('#statGoals').textContent = db.goals.filter(function (g) { return !g.done; }).length;
    $('#statMeditation').textContent = db.meditationMin;
  }

  /* ═══════ Goals ═══════ */
  $('#goalForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var title = $('#goalTitle').value.trim();
    if (!title) return;
    db.goals.unshift({ id: uid(), title: title, category: $('#goalCategory').value, date: $('#goalDate').value || '', done: false, createdAt: todayStr() });
    $('#goalTitle').value = ''; $('#goalDate').value = '';
    markActive(); save(); renderGoals(); renderToday(); syncUserContent();
  });

  var CAT_EMOJI = { 'abundance': '💎', 'love': '💖', 'career': '⭐', 'wellness': '🌙', 'growth': '🌱' };
  var CAT_LABEL = { 'abundance': 'Abundance', 'love': 'Love', 'career': 'Purpose', 'wellness': 'Wellness', 'growth': 'Growth' };
  function renderGoals() {
    var wrap = $('#goalList');
    wrap.innerHTML = '';
    if (!db.goals.length) { wrap.appendChild(el('div', 'empty', 'No desires yet. Plant your first seed ✦')); return; }
    db.goals.forEach(function (g) {
      var item = el('div', 'list-item' + (g.done ? ' done' : ''));
      var toggle = el('button', 'icon-btn', g.done ? '✧' : '○');
      toggle.title = g.done ? 'Manifested' : 'Mark as manifested';
      toggle.addEventListener('click', function () { g.done = !g.done; save(); renderGoals(); renderToday(); syncUserContent(); });
      var mid = el('div', 'grow');
      mid.appendChild(el('div', 'title', g.title));
      var meta = (CAT_EMOJI[g.category] || '✦') + ' ' + (CAT_LABEL[g.category] || g.category) + ' · Planted ' + g.createdAt + (g.date ? ' · By ' + g.date : '');
      mid.appendChild(el('div', 'meta', g.done ? meta + ' · ✦ Manifested' : meta));
      var del = el('button', 'icon-btn', '✕');
      del.addEventListener('click', function () { db.goals = db.goals.filter(function (x) { return x.id !== g.id; }); save(); renderGoals(); renderToday(); syncUserContent(); });
      item.appendChild(toggle); item.appendChild(mid); item.appendChild(del);
      wrap.appendChild(item);
    });
  }

  /* ═══════ Affirmations (List) ═══════ */
  var curCat = 'Abundance';
  var catsWrap = $('#affirmCats');
  Object.keys(AFFIRMATIONS).forEach(function (c) {
    var b = el('button', 'chip' + (c === curCat ? ' active' : ''), c);
    b.addEventListener('click', function () {
      curCat = c;
      $$('#affirmCats .chip').forEach(function (x) { x.classList.toggle('active', x.textContent === c); });
      renderAffirm();
    });
    catsWrap.appendChild(b);
  });
  $('#affirmAdd').addEventListener('click', function () {
    if (!requireLogin('Sign in to add your own affirmations ✦')) return;
    if (!requirePaid('Your own affirmations')) return;
    var t = $('#affirmNew').value.trim();
    if (!t) return;
    var isNew = db.affirmCustom.indexOf(t) === -1;
    if (isNew) db.affirmCustom.push(t);
    $('#affirmNew').value = '';
    save(); renderAffirm(); initSwipe();
    if (isNew) syncAffirmFav(t, true, true);
  });
  $('#affirmNew').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); $('#affirmAdd').click(); }
  });
  // Quick-access entries: open the dedicated "My Favorites" / "My Own" pages.
  if ($('#affirmQuickNav')) {
    $$('#affirmQuickNav .aq-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-target');
        if (target) goTab(target);
      });
    });
  }
  // Back buttons on the dedicated affirm pages.
  $$('.affirm-back').forEach(function (btn) {
    btn.addEventListener('click', function () { goTab(btn.getAttribute('data-back') || 'tab-affirm'); });
  });
  // 收藏 / 自建数量角标：独立于整页重渲染，先刷新角标再渲染列表，
  // 避免后续渲染中途异常时角标滞后（要刷新页面才变）。
  function updateAffirmBadges() {
    var favs = (db.affirmFavs || []).filter(function (t) { return t && t.trim(); });
    var customs = (db.affirmCustom || []).filter(function (t) { return t && t.trim(); });
    var favCountEl = $('#aqFavCount');
    if (favCountEl) favCountEl.textContent = String(favs.length);
    var ownCountEl = $('#aqOwnCount');
    if (ownCountEl) ownCountEl.textContent = String(customs.length);
  }
  // 取消收藏：本地立即移除并刷新角标/列表，然后删云端。
  // 云端失败 → 回滚并提示；云端没有对应行也会明确告知（排查用）。
  function removeAffirmFav(text) {
    var i = db.affirmFavs.indexOf(text);
    if (i === -1) return;
    db.affirmFavs = db.affirmFavs.filter(function (t) { return t !== text; });
    save(); updateAffirmBadges(); renderAffirm();
    syncAffirmFav(text, false, false).then(function (r) {
      if (!r || !r.ok) {
        if (db.affirmFavs.indexOf(text) === -1) db.affirmFavs.push(text);
        save(); updateAffirmBadges(); renderAffirm();
        toastNotify('Could not remove this favourite from the cloud — please try again.');
        return;
      }
      if (r.localOnly) {
        toastNotify('Removed locally — sign in to sync this removal to your account.');
      } else if (r.deleted === 0) {
        toastNotify('Removed locally — no matching cloud row was found.');
      }
    });
  }
  function renderAffirm() {
    updateAffirmBadges();
    var wrap = $('#affirmList');
    wrap.innerHTML = '';
    var customSection = $('#affirmCustomSection');
    customSection.innerHTML = '';
    var favSection = $('#affirmFavSection');
    if (favSection) favSection.innerHTML = '';
    // Helper: send an affirmation to the Wallpaper Studio and jump there.
    function sendToWallpaper(text) {
      if (typeof syncAffirmationText === 'function') syncAffirmationText(text, 'affirm');
      goTab('tab-wallpaper');
      window.scrollTo(0, 0);
    }
    // Helper: build a "make wallpaper" button on each affirmation row.
    function wpBtn(text) {
      var b = el('button', 'icon-btn wp-to-wallpaper', '🖼');
      b.title = 'Make wallpaper';
      b.setAttribute('aria-label', 'Make wallpaper');
      b.addEventListener('click', function (e) { e.stopPropagation(); sendToWallpaper(text); });
      return b;
    }
    // Helper: one affirmation row (text + wallpaper + extra action buttons).
    function affirmRow(text, actions) {
      var item = el('div', 'list-item');
      var mid = el('div', 'grow');
      mid.appendChild(el('div', 'title', text));
      item.appendChild(mid);
      item.appendChild(wpBtn(text));
      (actions || []).forEach(function (a) { item.appendChild(a); });
      return item;
    }
    var favs = (db.affirmFavs || []).filter(function (t) { return t && t.trim(); });
    var customs = (db.affirmCustom || []).filter(function (t) { return t && t.trim(); });

    // ── My Favorites (dedicated page) ──
    if (favSection) {
      var favList = el('div', 'list');
      if (!favs.length) {
        favList.appendChild(el('p', 'affirm-empty', 'No favorites yet — tap ✧ on any affirmation to keep it here.'));
      } else {
        favs.forEach(function (text) {
          var unfavBtn = el('button', 'icon-btn', '✕');
          unfavBtn.title = 'Remove from favorites';
          unfavBtn.setAttribute('aria-label', 'Remove from favorites');
          unfavBtn.addEventListener('click', function () { removeAffirmFav(text); });
          favList.appendChild(affirmRow(text, [unfavBtn]));
        });
      }
      favSection.appendChild(favList);
    }

    // ── My Own (dedicated page) ──
    if (customSection) {
      var ownList = el('div', 'list');
      if (!customs.length) {
        ownList.appendChild(el('p', 'affirm-empty', 'Nothing added yet — write your own affirmation on the Affirmations page.'));
      } else {
        customs.forEach(function (text) {
          var delBtn = el('button', 'icon-btn', '✕');
          delBtn.title = 'Remove';
          delBtn.addEventListener('click', function () {
            var i = db.affirmCustom.indexOf(text);
            if (i !== -1) db.affirmCustom.splice(i, 1);
            save(); renderAffirm(); initSwipe();
            syncAffirmFav(text, true, false);
          });
          ownList.appendChild(affirmRow(text, [delBtn]));
        });
      }
      customSection.appendChild(ownList);
    }

    // ── Browse: built-in affirmations for the current category ──
    // 全部可见；只有「收藏」才需要 Pro（见下方 ✦ 按钮门禁）
    var browseList = AFFIRMATIONS[curCat];
    browseList.forEach(function (text) {
      var fav = db.affirmFavs.indexOf(text) !== -1;
      var favBtn = el('button', 'icon-btn', fav ? '✦' : '✧');
      favBtn.title = fav ? 'Unfavorite' : 'Favorite';
      favBtn.addEventListener('click', function () {
        if (!requireLogin('Sign in to favorite affirmations ✦')) return;
        if (!requirePaid('Favourites')) return;
        if (db.affirmFavs.indexOf(text) !== -1) {
          removeAffirmFav(text);
          return;
        }
        db.affirmFavs.push(text);
        save(); updateAffirmBadges(); renderAffirm();
        syncAffirmFav(text, false, true);
      });
      wrap.appendChild(affirmRow(text, [favBtn]));
    });
  }

  /* ═══════ Swipe Affirmations (Stella-style) ═══════ */
  var swipeQueue = [];
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function initSwipe() {
    var pool = [];
    Object.keys(AFFIRMATIONS).forEach(function (c) { AFFIRMATIONS[c].forEach(function (t) { pool.push(t); }); });
    (db.affirmCustom || []).forEach(function (t) { pool.push(t); });
    swipeQueue = shuffle(pool);
    renderSwipe();
  }
  function renderSwipe() {
    var deck = $('#swipeDeck'); deck.innerHTML = '';
    // 免费用户也能浏览/滑动整个 deck，只在点「喜欢/收藏」时才提示订阅（见下方 #swipeSave）
    if (!swipeQueue.length) {
      deck.appendChild(el('div', 'swipe-empty', "You've collected them all ✧\nTap Reset to begin again"));
      return;
    }
    var card = el('div', 'swipe-card');
    card.innerHTML = '<div class="sc-text">' + swipeQueue[swipeQueue.length - 1] + '</div>';
    var row = el('div', 'sc-actions');
    var wallBtn = el('button', 'swipe-to-wallpaper', '🖼 Make wallpaper');
    wallBtn.type = 'button';
    wallBtn.addEventListener('click', function () {
      var text = swipeQueue[swipeQueue.length - 1];
      if (text && typeof syncAffirmationText === 'function') syncAffirmationText(text, 'affirm');
      goTab('tab-wallpaper');
      window.scrollTo(0, 0);
    });
    row.appendChild(wallBtn);
    row.appendChild(el('span', 'sc-hint', '♥ save · ✕ skip'));
    card.appendChild(row);
    deck.appendChild(card);
  }
  // 旧卡片「留影」退场：先立即渲染下一张，再把旧卡片叠回去播动画。
  // 这样动画不阻塞计数 —— 连点 3 次就真的收藏 3 张（角标 +3）。
  function swipeLeave(card, dir) {
    var deck = $('#swipeDeck');
    if (!card || !deck) return;
    deck.appendChild(card);
    // 先插入再强制重排，退场过渡才会真正播出来（插入时就带类会直接落到终态）
    void card.offsetWidth;
    card.classList.add(dir === 'save' ? 'swiped-right' : 'swiped-left');
    if (dir === 'save') card.classList.add('saved-flash');
    card.classList.add('swipe-leaving');
    setTimeout(function () {
      if (card.parentNode) card.parentNode.removeChild(card);
    }, 360);
  }
  $('#swipeSave').addEventListener('click', function () {
    if (!requireLogin('Sign in to save affirmations ♥')) return;
    if (!requirePaid('Favourites')) return;
    var text = swipeQueue[swipeQueue.length - 1];
    if (!text) return;
    var deck = $('#swipeDeck');
    var oldCard = deck ? deck.querySelector('.swipe-card') : null;

    // 1) 点击瞬间落状态 + 刷角标 + 同步云端
    if (db.affirmFavs.indexOf(text) === -1) db.affirmFavs.push(text);
    save(); updateAffirmBadges();
    syncAffirmFav(text, false, true);

    // 2) 立即前进到下一张，不等动画
    swipeQueue.pop();
    renderSwipe(); renderAffirm();

    // 3) 旧卡片退场动画（不阻塞后续点击）
    swipeLeave(oldCard, 'save');
  });
  $('#swipeSkip').addEventListener('click', function () {
    var deck = $('#swipeDeck');
    var oldCard = deck ? deck.querySelector('.swipe-card') : null;
    if (!swipeQueue.length) return;
    swipeQueue.pop();
    renderSwipe();
    swipeLeave(oldCard, 'skip');
  });
  $('#swipeReset').addEventListener('click', function () { initSwipe(); });

  /* ═══════ Vision Board (with photo) ═══════ */
  $('#visionForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var text = $('#visionText').value.trim();
    if (!text) return;
    var fileInput = $('#visionPhoto');
    var finish = function (photo) {
      db.vision.unshift({ id: uid(), emoji: $('#visionEmoji').value.trim() || '✦', text: text, photo: photo || null });
      $('#visionText').value = ''; $('#visionPhoto').value = '';
      markActive(); save(); renderVision();
    };
    if (fileInput.files && fileInput.files[0]) compressImage(fileInput.files[0], finish);
    else finish(null);
  });
  function compressImage(file, cb, customMax) {
    var reader = new FileReader();
    reader.onload = function (ev) {
      var img = new Image();
      img.onload = function () {
        var maxDim = customMax || 1280;
        var scale = Math.min(1, Math.min(maxDim / img.width, maxDim / img.height));
        var w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);

        var ratio = img.width / img.height;
        var detectedAspect = '1:1';
        if (ratio >= 1.45) detectedAspect = '16:9';
        else if (ratio >= 1.15) detectedAspect = '4:3';
        else if (ratio <= 0.65) detectedAspect = '9:16';
        else if (ratio <= 0.85) detectedAspect = '3:4';

        try { cb(c.toDataURL('image/jpeg', 0.88), detectedAspect); } catch (err) { cb(null, '1:1'); }
      };
      img.onerror = function () { cb(null, '1:1'); };
      img.src = ev.target.result;
    };
    reader.onerror = function () { cb(null, '1:1'); };
    reader.readAsDataURL(file);
  }
  function renderVision() {
    var wrap = $('#visionBoard');
    wrap.innerHTML = '';
    if (!db.vision.length) { wrap.appendChild(el('div', 'empty', 'Pin your first vision card ◈')); return; }
    db.vision.forEach(function (v) {
      var card = el('div', 'vision-card');
      card.appendChild(el('div', 've', v.emoji));
      card.appendChild(el('div', 'vt', v.text));
      if (v.photo) {
        card.classList.add('has-photo');
        card.style.backgroundImage = 'url(' + v.photo + ')';
        card.style.backgroundSize = 'cover';
        card.style.backgroundPosition = 'center';
      }
      var del = el('button', 'vdel', '✕');
      del.addEventListener('click', function () { db.vision = db.vision.filter(function (x) { return x.id !== v.id; }); save(); renderVision(); });
      card.appendChild(del);
      wrap.appendChild(card);
    });
  }

  /* ═══════ Stella Flow — Living Reality AI Voice Manifestation ═══════ */
  var fsState = {
    storyData: null,
    isPlaying: false,
    isPaused: false,
    audioCtx: null,
    sourceNode: null,
    audioBuffer: null,
    voiceGainNode: null,
    ambGainNode: null,
    ambNodes: null,
    currentUtterance: null,
    activeParagraphIdx: 0,
    paragraphs: [],
    lrKey: null,
    playingKey: null,
    highlightTimer: null,
    natureType: null,
    natureActive: false,
    natureSource: null,
    natureNodes: null,
    natureGainNode: null,
    natureLoading: false,
    generating: false,
    // 已保存的整段录音缓存：再次点大播放按钮时直接重播，不重新调用 TTS
    wholeStoryBuf: null,
    wholeStoryKey: null,
    wholeStoryVoice: null,
    pendingWholeBuf: null,
    // 后台播放：整段录音交给 <audio> 媒体元素播放，iPhone 切到别的 App / 锁屏也能继续听
    bgAudio: null,
    bgToken: 0,
    bgAudioMode: false,
    bgUnlocked: false,
    bgUnlockPending: false,
    bgUnlockTry: 0,
    bgResumeTimer: null,
    bgResumeTries: 0,
    bgResuming: false,
    // 进度条拖动 / 暂停续播位置（0~1 的整段比例）
    resumeFrac: 0,
    seekFrac: 0,
    seekDragging: false,
    bgCacheBuf: null,
    bgCacheGain: null,
    bgCacheUrl: null,
    // 逐句同步字幕：播放时只显示当前一句，随音频进度自动切换
    sync: { active: false, first: 0, last: 0, idx: -1, clock: null, timer: null },
    syncSegs: null,
    syncRanges: null,
    syncSig: null,
    syncTotalW: 1
  };

  // ── 音频引擎（全局唯一）──────────────────────────────────────────────
  // iOS Safari 上有三条规则会让「动画在播、没有声音」：
  //  ① AudioContext 必须在用户手指触摸/点击的同一瞬间创建并恢复；异步流程（生成 TTS、
  //     下载音频）结束之后再启动，会被系统挂起（suspended）→ 完全无声；
  //  ② 指定非硬件采样率（如 24000）时，iPhone 上可能上下文正常创建但输出静音；
  //     所以统一用系统默认采样率（iPhone 48000 / 桌面 44100 或 48000），
  //     需要 24000 的 PCM 在 pcmToAudioBuffer 里重采样到引擎采样率；
  //  ③ 默认网页音频会被 iPhone 侧边静音开关静音；iOS 17+ 可声明为 playback
  //     （媒体播放类），打开静音开关也能出声。
  // 方案：全局唯一 AudioContext（默认采样率）+ 每次手势解锁 + 起播前检查/恢复。
  function claimPlaybackAudioSession() {
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        navigator.audioSession.type = 'playback';
      }
    } catch (e) {}
  }
  claimPlaybackAudioSession();

  function getFsAudioContext() {
    claimPlaybackAudioSession();
    if (fsState.audioCtx && fsState.audioCtx.state !== 'closed') {
      if (fsState.audioCtx.state === 'suspended') {
        try { fsState.audioCtx.resume().catch(function () {}); } catch (e) {}
      }
      return fsState.audioCtx;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    var ctx = null;
    try { ctx = new AC(); } catch (e) { ctx = null; }
    if (!ctx) return null;
    fsState.audioCtx = ctx;
    try {
      ctx.onstatechange = function () {
        if (ctx.state === 'interrupted') { try { ctx.resume().catch(function () {}); } catch (e) {} }
      };
    } catch (e) {}
    return ctx;
  }

  // 在用户手势（点击/触摸）的同一调用栈里调用：恢复上下文并播 1 个样本静音，
  // 把 iOS 的「音频锁」打开。已解锁且在跑时不做任何事，重复调用无副作用。
  function unlockFsAudio() {
    try { unlockBgAudio(); } catch (e) {}
    var ctx = getFsAudioContext();
    if (!ctx) return null;
    try {
      var notRunning = ctx.state !== 'running';
      if (notRunning) {
        var p = ctx.resume();
        if (p && p.catch) p.catch(function () {});
      }
      if (notRunning || fsState.audioUnlocked !== ctx) {
        var silent = ctx.createBuffer(1, 1, ctx.sampleRate || 24000);
        var src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
        fsState.audioUnlocked = ctx;
      }
    } catch (e) {}
    return ctx;
  }

  // 播放前调用：确保上下文处于 running；被挂起就等 resume 完成（最多等 800ms，不卡播放）
  function ensureFsAudioRunning() {
    var ctx = getFsAudioContext();
    if (!ctx || ctx.state === 'running') return Promise.resolve(ctx);
    var p;
    try { p = ctx.resume(); } catch (e) { p = null; }
    var wait = (p && typeof p.then === 'function') ? p.catch(function () {}) : Promise.resolve();
    return Promise.race([
      wait,
      new Promise(function (resolve) { setTimeout(resolve, 800); })
    ]).then(function () { return ctx; });
  }

  // ── 后台播放（<audio> 媒体元素）────────────────────────────────────
  // Web Audio（上面的音频引擎）在 iPhone 切到别的 App / 锁屏时会被系统挂起，声音会停；
  // <audio> 媒体元素属于系统级媒体播放，可以继续在后台/锁屏播放，并能在锁屏显示标题。
  // 做法：把整段录音编码成 WAV（按当前人声音量缩放）→ blob 地址交给 <audio> 播放；
  //      播放被系统拦下（自动播放限制）时回退旧的 Web Audio 播放，功能不受影响。
  var BG_SILENT_SRC = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';

  // 创建常驻的播放媒体元素（只创建一次，后续换 src 复用它）。
  // 放进 DOM 里但移出可视区：iOS 对挂在文档里的媒体元素后台播放/锁屏控制更稳定。
  function ensureBgAudioEl() {
    if (fsState.bgAudio) return fsState.bgAudio;
    try {
      var a = new Audio();
      a.preload = 'auto';
      try {
        a.setAttribute('playsinline', '');
        a.setAttribute('webkit-playsinline', '');
        a.setAttribute('aria-hidden', 'true');
      } catch (e) {}
      try {
        a.style.position = 'fixed';
        a.style.left = '-9999px';
        a.style.top = '0';
        a.style.width = '1px';
        a.style.height = '1px';
        a.style.opacity = '0';
        a.style.pointerEvents = 'none';
        if (document.body) document.body.appendChild(a);
      } catch (e) {}
      fsState.bgAudio = a;
      return a;
    } catch (e) { return null; }
  }

  // iOS 需要「在用户手指点击的瞬间真正播放过一个媒体元素」，之后才可以程序化起播。
  // 用常驻播放元素播 1 个样本的静音 WAV 完成解锁；解锁一次后永不再碰它。
  // 注意：播放期间绝不调用这里（否则改 src 会把正在播放的声音顶掉）。
  function unlockBgAudio() {
    try {
      if (fsState.bgUnlocked || fsState.bgAudioMode || fsState.isPlaying) return;
      if (fsState.bgUnlockPending) return;
      var a = ensureBgAudioEl();
      if (!a) return;
      fsState.bgUnlockPending = true;
      var attempt = (fsState.bgUnlockTry = (fsState.bgUnlockTry || 0) + 1);
      a.src = BG_SILENT_SRC;
      var p = a.play();
      if (p && p.then) {
        p.then(function () {
          if (attempt !== fsState.bgUnlockTry) return;
          fsState.bgUnlockPending = false;
          fsState.bgUnlocked = true;
          if (!fsState.bgAudioMode && !fsState.isPlaying) {
            try { a.pause(); } catch (e) {}
          }
        }).catch(function (err) {
          if (attempt !== fsState.bgUnlockTry) return;
          fsState.bgUnlockPending = false;
          if (err && err.name === 'AbortError') {
            // 静音源被正式音源替换：说明正式播放已在手势里发起成功
            fsState.bgUnlocked = true;
            return;
          }
          fsState.bgUnlocked = false;
        });
      } else {
        fsState.bgUnlockPending = false;
        fsState.bgUnlocked = true;
      }
    } catch (e) {
      fsState.bgUnlockPending = false;
    }
  }

  // 停掉后台媒体播放（暂停/停止/切歌时调用）：先让 token 失效，避免旧事件回写 UI
  function stopBgPlayback() {
    fsState.bgToken = (fsState.bgToken || 0) + 1;
    fsState.bgAudioMode = false;
    if (fsState.bgResumeTimer) {
      clearTimeout(fsState.bgResumeTimer);
      fsState.bgResumeTimer = null;
    }
    fsState.bgResuming = false;
    fsState.bgResumeTries = 0;
    var a = fsState.bgAudio;
    if (!a) return;
    a.onended = null;
    a.onpause = null;
    try { a.pause(); } catch (e) {}
  }

  function setBgMediaSession(title, state) {
    try {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
      var ms = navigator.mediaSession;
      if (title && typeof MediaMetadata !== 'undefined') {
        ms.metadata = new MediaMetadata({
          title: String(title),
          artist: 'Audio Studio · Alyema',
          album: 'Audio Studio'
        });
      }
      if (state) ms.playbackState = state;
    } catch (e) {}
  }

  // 锁屏 / 控制中心的播放、暂停、停止按钮
  (function () {
    try {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
      var ms = navigator.mediaSession;
      try { ms.setActionHandler('play', function () { if (!fsState.isPlaying) playFsManifestation(false); }); } catch (e) {}
      try { ms.setActionHandler('pause', function () { if (fsState.isPlaying) pauseFsManifestation(); }); } catch (e) {}
      try { ms.setActionHandler('stop', function () { stopFutureAudio(); }); } catch (e) {}
    } catch (e) {}
  })();

  // 系统暂停后的自动续播：通知提示音、来电、Siri、耳机切换、切后台都会把媒体元素暂停。
  // 不马上销毁播放，而是在短时间内重试续播；所有重试都失败且在前台才真正同步成暂停。
  // 后台（hidden）被暂停时只记着「仍应播放」，等回到前台再续播。
  var BG_RESUME_DELAYS = [350, 700, 1200, 2200];
  function bgTryResumeNow(token) {
    if (token !== fsState.bgToken || !fsState.isPlaying || !fsState.bgAudioMode) return;
    var a = fsState.bgAudio;
    if (!a || a.ended || !a.paused) return;
    if (fsState.bgResuming) return;
    fsState.bgResuming = true;
    var done = function (ok) {
      fsState.bgResuming = false;
      if (token !== fsState.bgToken || !fsState.isPlaying || !fsState.bgAudioMode) return;
      if (ok && !a.paused) {
        // 稳定播一小会儿才清零重试计数，防止「刚恢复又被系统暂停」无限循环
        setTimeout(function () {
          if (token === fsState.bgToken && fsState.isPlaying && !a.paused) fsState.bgResumeTries = 0;
        }, 1500);
        return;
      }
      scheduleBgResume(token);
    };
    var p;
    try { p = a.play(); } catch (e) { done(false); return; }
    if (p && p.then) p.then(function () { done(!a.paused); }, function () { done(false); });
    else done(!a.paused);
  }
  function scheduleBgResume(token) {
    if (token !== fsState.bgToken || !fsState.isPlaying || !fsState.bgAudioMode) return;
    var a = fsState.bgAudio;
    if (!a || a.ended || !a.paused) return;
    if (document.visibilityState === 'hidden') return;
    if (fsState.bgResumeTimer || fsState.bgResuming) return;
    var tries = fsState.bgResumeTries || 0;
    if (tries >= BG_RESUME_DELAYS.length) {
      pauseFsManifestation();
      return;
    }
    fsState.bgResumeTries = tries + 1;
    fsState.bgResumeTimer = setTimeout(function () {
      fsState.bgResumeTimer = null;
      if (document.visibilityState === 'hidden') return;
      bgTryResumeNow(token);
    }, BG_RESUME_DELAYS[tries]);
  }

  // 回到前台时：若媒体播放被系统意外暂停、但状态还是播放中，自动续播
  try {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      var a = fsState.bgAudio;
      if (!a || !fsState.bgAudioMode || !fsState.isPlaying) return;
      if (a.ended) { try { if (typeof a.onended === 'function') a.onended(); } catch (e) {} return; }
      if (a.paused) {
        try { claimPlaybackAudioSession(); } catch (e) {}
        fsState.bgResumeTries = 0;
        bgTryResumeNow(fsState.bgToken);
      }
    });
  } catch (e) {}

  // iOS 17+ 音频会话状态变化：被打断结束（通知/来电/其他 App 占完音频）恢复 active 时自动续播
  try {
    if (typeof navigator !== 'undefined' && navigator.audioSession) {
      var onAudioSessionChange = function () {
        try {
          if (navigator.audioSession.state && navigator.audioSession.state !== 'active') return;
        } catch (e) { return; }
        var a = fsState.bgAudio;
        if (!a || !fsState.bgAudioMode || !fsState.isPlaying || a.ended || !a.paused) return;
        try { claimPlaybackAudioSession(); } catch (e) {}
        fsState.bgResumeTries = 0;
        bgTryResumeNow(fsState.bgToken);
      };
      if (navigator.audioSession.addEventListener) {
        navigator.audioSession.addEventListener('statechange', onAudioSessionChange);
      } else {
        var prevAsc = navigator.audioSession.onstatechange;
        navigator.audioSession.onstatechange = function () {
          try { if (typeof prevAsc === 'function') prevAsc.apply(this, arguments); } catch (e) {}
          onAudioSessionChange();
        };
      }
    }
  } catch (e) {}

  // 任意真实触摸/点击都顺手解锁一次（幂等）。捕获阶段监听，赶在按钮自己的逻辑之前执行。
  // 播放期间直接跳过：翻页、滚动、点页面任何地方都不再碰音频引擎或媒体元素，
  // 避免「解锁动作」把正在播放的声音顶掉/打断。
  (function () {
    function tryUnlock() {
      if (fsState.isPlaying || fsState.bgAudioMode) return;
      try { unlockBgAudio(); } catch (e) {}
      var ctx = fsState.audioCtx;
      if (ctx && ctx.state === 'running') return; // 已解锁且在跑：什么都不做
      unlockFsAudio();
    }
    try {
      document.addEventListener('pointerdown', tryUnlock, true);
      document.addEventListener('touchend', tryUnlock, true);
      document.addEventListener('click', tryUnlock, true);
    } catch (e) {}
  })();

  var currentAmbFreq = null;

  // 背景音提前量：先响 2 秒再进人声；渐入/渐出让出现与消失都不突兀
  var FS_AMB_PRELUDE_MS = 2000;
  var FS_AMB_FADE_IN_SEC = 1.5;
  var FS_AMB_FADE_OUT_SEC = 1.2;

  // Solfeggio & Atmospheric Frequency Synthesizer
  function startFsAmbient(freqType, fadeInSec) {
    if (!freqType || freqType === 'off') {
      // 只关闭振荡器音层，不碰自然音层（#fsNature 是独立的一层）。
      // 选自然音时频率必然是 off，若这里整层停掉，就会出现"只有人声、没有背景音"。
      stopFsTone(true);
      currentAmbFreq = null;
      startFsNature(getFsNatureType(), typeof fadeInSec === 'number' ? fadeInSec : FS_AMB_FADE_IN_SEC);
      return;
    }

    try {
      var ctx = getFsAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }

      // If already playing smoothly at this frequency, keep running
      if (fsState.ambNodes && fsState.ambGainNode && currentAmbFreq === freqType) {
        return;
      }

      // Stop previous ambient with a fade so switching sounds are cross-faded, never cut
      stopFsAmbient(false);
      currentAmbFreq = freqType;

      var masterAmbGain = ctx.createGain();
      var ambVolInput = $('#fsAmbVol');
      var ambVolVal = parseFloat(ambVolInput ? ambVolInput.value : 0.6);
      if (isNaN(ambVolVal) || ambVolVal < 0) ambVolVal = 0.6;

      var fadeDuration = typeof fadeInSec === 'number' ? fadeInSec : FS_AMB_FADE_IN_SEC;
      var targetGain = 0.165 * ambVolVal; // Audible and soothing ambient level (25% softer than 0.22)

      masterAmbGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterAmbGain.gain.linearRampToValueAtTime(targetGain, ctx.currentTime + fadeDuration);
      masterAmbGain.connect(ctx.destination);
      fsState.ambGainNode = masterAmbGain;

      var oscList = [];

      if (freqType === '528') {
        // 528Hz Miracle & Transformation (Solfeggio MI) with Theta Binaural 6Hz (528 & 534) + 264 Sub
        var f1 = 528, f2 = 534, sub = 264;
        var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator();
        var g1 = ctx.createGain(), g2 = ctx.createGain(), g3 = ctx.createGain();
        o1.type = 'sine'; o1.frequency.value = f1; g1.gain.value = 0.45;
        o2.type = 'sine'; o2.frequency.value = f2; g2.gain.value = 0.40;
        o3.type = 'sine'; o3.frequency.value = sub; g3.gain.value = 0.25;

        var filter = ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = 1200;

        o1.connect(g1); g1.connect(filter);
        o2.connect(g2); g2.connect(filter);
        o3.connect(g3); g3.connect(filter);
        filter.connect(masterAmbGain);
        o1.start(); o2.start(); o3.start();
        oscList = [o1, o2, o3];
      } else if (freqType === '432') {
        // 432Hz Natural Healing & Deep Resonance with Alpha 8Hz (432 & 440) + 216 Sub
        var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator();
        var g1 = ctx.createGain(), g2 = ctx.createGain(), g3 = ctx.createGain();
        o1.type = 'sine'; o1.frequency.value = 432; g1.gain.value = 0.50;
        o2.type = 'sine'; o2.frequency.value = 440; g2.gain.value = 0.45;
        o3.type = 'sine'; o3.frequency.value = 216; g3.gain.value = 0.30;

        var filter = ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = 1000;

        o1.connect(g1); g1.connect(filter);
        o2.connect(g2); g2.connect(filter);
        o3.connect(g3); g3.connect(filter);
        filter.connect(masterAmbGain);
        o1.start(); o2.start(); o3.start();
        oscList = [o1, o2, o3];
      } else if (freqType === '639') {
        // 639Hz Heart Chakra Connection & Harmonious Relationship
        var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator();
        var g1 = ctx.createGain(), g2 = ctx.createGain(), g3 = ctx.createGain();
        o1.type = 'sine'; o1.frequency.value = 639; g1.gain.value = 0.45;
        o2.type = 'sine'; o2.frequency.value = 645; g2.gain.value = 0.40;
        o3.type = 'sine'; o3.frequency.value = 319.5; g3.gain.value = 0.25;

        var filter = ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = 1400;

        o1.connect(g1); g1.connect(filter);
        o2.connect(g2); g2.connect(filter);
        o3.connect(g3); g3.connect(filter);
        filter.connect(masterAmbGain);
        o1.start(); o2.start(); o3.start();
        oscList = [o1, o2, o3];
      } else if (freqType === 'bowl') {
        // Zen Tibetan Singing Bowl (Harmonic Overtones + Gentle Tremolo)
        var freqs = [174, 348, 522, 696];
        var lfo = ctx.createOscillator();
        var lfoGain = ctx.createGain();
        lfo.frequency.value = 0.2; // Slow 5-second breath wave
        lfoGain.gain.value = 0.04;
        lfo.connect(lfoGain.gain);

        freqs.forEach(function (f, idx) {
          var osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = f;
          var g = ctx.createGain();
          g.gain.value = 0.3 / (idx + 1);
          osc.connect(g);
          g.connect(masterAmbGain);
          osc.start();
          oscList.push(osc);
        });
        lfo.start();
        oscList.push(lfo);
      }

      fsState.ambNodes = oscList;
    } catch (e) {
      console.warn('AudioContext ambient start error:', e);
    }
    startFsNature(getFsNatureType(), fadeInSec);
  }

  // 只停止振荡器（频率）音层，不动自然音层
  function stopFsTone(immediate) {
    currentAmbFreq = null;
    var oldNodes = fsState.ambNodes;
    var oldGain = fsState.ambGainNode;
    fsState.ambNodes = null;
    fsState.ambGainNode = null;

    if (oldGain && fsState.audioCtx) {
      try {
        var fadeSec = immediate ? 0.04 : FS_AMB_FADE_OUT_SEC;
        oldGain.gain.cancelScheduledValues(fsState.audioCtx.currentTime);
        oldGain.gain.setValueAtTime(oldGain.gain.value, fsState.audioCtx.currentTime);
        oldGain.gain.linearRampToValueAtTime(0.0001, fsState.audioCtx.currentTime + fadeSec);
      } catch (e) {}
    }

    if (oldNodes && oldNodes.length) {
      if (immediate) {
        oldNodes.forEach(function (node) {
          try { node.stop(); node.disconnect(); } catch (e) {}
        });
        if (oldGain) {
          try { oldGain.disconnect(); } catch (e) {}
        }
      } else {
        setTimeout(function () {
          oldNodes.forEach(function (node) {
            try { node.stop(); node.disconnect(); } catch (e) {}
          });
          if (oldGain) {
            try { oldGain.disconnect(); } catch (e) {}
          }
        }, FS_AMB_FADE_OUT_SEC * 1000 + 150);
      }
    }
  }

  // 停止全部环境音（频率 + 自然音）
  function stopFsAmbient(immediate) {
    stopFsTone(immediate);
    stopFsNature(immediate);
  }

  // ── Nature Sounds (real field recordings served from /audio/*.mp3) ──
  function getFsNatureType() {
    var el = $('#fsNature');
    return el ? el.value : 'off';
  }


  // 自然音用 WebAudio 播放（和频率层一致）。
  // 不能用 new Audio().play()：页面里的播放多发生在异步流程（TTS 生成后/重播加载后），
  // 浏览器自动播放策略会拦截，表现为"频率有声、自然音完全没声"。
  var natureBufferCache = {};
  // 每次启动自然音都会拿到一个新令牌；停止/切换后旧令牌失效，
  // 异步解码回来较晚的请求会被丢弃，避免留下第二个没人跟踪的循环音源。
  var natureStartToken = 0;

  // ── 合成自然音（wind / fire）──
  // 这两项改为噪声合成，不依赖音频文件下载：点击即出声。
  // ocean / rain / crickets / birds 仍用原始录音（提前预取到 natureRawCache，见 preloadNatureFiles）。
  var NATURE_SYNTH_TYPES = { wind: 1, fire: 1 };
  var NATURE_FILE_TYPES = ['ocean', 'rain', 'crickets', 'birds'];
  var natureRawCache = {};
  var natureNoiseCache = {};

  function getNatureNoise(ctx, kind) {
    var key = kind + '@' + ctx.sampleRate;
    if (natureNoiseCache[key]) return natureNoiseCache[key];
    var len = Math.floor(ctx.sampleRate * 6);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    var i, w;
    if (kind === 'white') {
      for (i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } else if (kind === 'pink') {
      var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (i = 0; i < len; i++) {
        w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    } else {
      // brown：低频更重，适合做浪体 / 火堆底噪
      var last = 0;
      for (i = 0; i < len; i++) {
        w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      }
    }
    natureNoiseCache[key] = buf;
    return buf;
  }

  function natureNoiseSource(ctx, kind) {
    var src = ctx.createBufferSource();
    src.buffer = getNatureNoise(ctx, kind);
    src.loop = true;
    return src;
  }

  // 低频振荡器直接调制某个 AudioParam（音量或截止频率），做出呼吸/阵风感
  function natureLfo(ctx, freq, amount, param) {
    var o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    var g = ctx.createGain();
    g.gain.value = amount;
    o.connect(g);
    g.connect(param);
    return o;
  }

  // 火焰的爆裂声：烘焙进一段可循环的缓冲，随机位置的短促衰减脉冲
  function getFireCrackleBuffer(ctx) {
    var key = 'fire@' + ctx.sampleRate;
    if (natureNoiseCache[key]) return natureNoiseCache[key];
    var len = Math.floor(ctx.sampleRate * 7);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    var i, k, p, amp, decay;
    for (i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.03;
    for (k = 0; k < 220; k++) {
      p = Math.floor(Math.random() * len);
      amp = 0.25 + Math.random() * 0.65;
      decay = Math.floor(ctx.sampleRate * (0.004 + Math.random() * 0.04));
      for (i = 0; i < decay && p + i < len; i++) {
        d[p + i] += (Math.random() * 2 - 1) * amp * Math.pow(1 - i / decay, 2.5);
      }
    }
    // 循环接缝做 5ms 收尾，避免接缝爆音
    var seam = Math.floor(ctx.sampleRate * 0.005);
    for (i = 0; i < seam; i++) {
      d[i] *= i / seam;
      d[len - 1 - i] *= i / seam;
    }
    natureNoiseCache[key] = buf;
    return buf;
  }

  function buildNatureSynth(ctx, type) {
    var sources = [];
    var out = ctx.createGain();
    // 各层叠加后峰值可能接近 1.0，先统一压到 0.7 留出余量，避免削波失真
    out.gain.value = 0.7;
    var f;

    if (type === 'wind') {
      var wsrc = natureNoiseSource(ctx, 'pink');
      f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 600; f.Q.value = 1.2;
      var wg = ctx.createGain(); wg.gain.value = 0.7;
      wsrc.connect(f); f.connect(wg); wg.connect(out);
      // 阵风：缓慢调制截止频率，忽远忽近
      sources.push(wsrc, natureLfo(ctx, 0.09, 420, f.frequency));
      // 一点点口哨感的窄带
      var w2 = natureNoiseSource(ctx, 'pink');
      var whis = ctx.createBiquadFilter();
      whis.type = 'bandpass'; whis.frequency.value = 900; whis.Q.value = 7;
      var whg = ctx.createGain(); whg.gain.value = 0.05;
      w2.connect(whis); whis.connect(whg); whg.connect(out);
      sources.push(w2, natureLfo(ctx, 0.052, 260, whis.frequency));
    } else if (type === 'fire') {
      var crack = ctx.createBufferSource();
      crack.buffer = getFireCrackleBuffer(ctx);
      crack.loop = true;
      f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 2800;
      var cg = ctx.createGain(); cg.gain.value = 1.0;
      crack.connect(f); f.connect(cg); cg.connect(out);
      sources.push(crack);
      var bed = natureNoiseSource(ctx, 'brown');
      var bedF = ctx.createBiquadFilter();
      bedF.type = 'lowpass'; bedF.frequency.value = 320;
      var bedG = ctx.createGain(); bedG.gain.value = 0.24;
      bed.connect(bedF); bedF.connect(bedG); bedG.connect(out);
      sources.push(bed);
    } else {
      return null;
    }

    sources.forEach(function (s) { try { s.start(); } catch (e) {} });
    return { sources: sources, output: out };
  }

  // 仍用录音的自然音：页面空闲时先下载成 ArrayBuffer，
  // 播放时只剩解码，下载等待被挪到用户点击之前。
  var naturePreloadStarted = false;
  function preloadNatureFiles() {
    if (naturePreloadStarted) return;
    naturePreloadStarted = true;
    NATURE_FILE_TYPES.forEach(function (t) {
      if (natureRawCache[t] || natureBufferCache[t]) return;
      fetch('/audio/' + t + '.mp3?v=20261015nature6')
        .then(function (r) { return r.ok ? r.arrayBuffer() : null; })
        .then(function (ab) { if (ab) natureRawCache[t] = ab; })
        .catch(function () {});
    });
  }
  if (document.readyState === 'complete') {
    setTimeout(preloadNatureFiles, 1200);
  } else {
    window.addEventListener('load', function () { setTimeout(preloadNatureFiles, 1200); });
  }
  function startFsNature(type, fadeInSec) {
    if (!type || type === 'off') { stopFsNature(false); return; }
    try {
      // Already playing this exact type -> keep running (no restart glitch)
      // 同一种正在加载中也要跳过，否则会并发解码出两个音源，停止时只停掉最后一个，
      // 剩下的会一直循环播放（表现：人声结束后背景音不停，只能刷新页面）。
      if (fsState.natureType === type && (fsState.natureSource || fsState.natureNodes || fsState.natureLoading)) return;
      // 切换时让旧的自然音渐出，与新的渐入交叠，而不是硬切
      stopFsNature(false);
      var token = ++natureStartToken;
      fsState.natureType = type;
      fsState.natureActive = true;

      var volInput = $('#fsNatureVol');
      var volVal = parseFloat(volInput ? volInput.value : 0.5);
      if (isNaN(volVal) || volVal < 0) volVal = 0.5;
      // 每种录音响度不同：rain/ocean 录制电平偏高，单独压低更温柔；其余保持
      var fsNatureGain = { rain: 0.38, ocean: 0.4, wind: 0.55, fire: 0.55, crickets: 0.6, birds: 0.6 };
      var gain = fsNatureGain[type] != null ? fsNatureGain[type] : 0.55;
      var target = gain * volVal;
      if (target < 0.0001) target = 0.0001;

      var ctx = getFsAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      var fadeSec = typeof fadeInSec === 'number' ? Math.max(0.05, fadeInSec) : FS_AMB_FADE_IN_SEC;

      function playBuffer(buf) {
        if (!buf) return;
        // 期间用户又切换/停止了，则丢弃这次结果
        if (token !== natureStartToken || fsState.natureType !== type) return;
        var src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.linearRampToValueAtTime(target, ctx.currentTime + fadeSec);
        src.connect(g);
        g.connect(ctx.destination);
        src.start();
        fsState.natureSource = src;
        fsState.natureGainNode = g;
        fsState.natureLoading = false;
      }

      var cached = natureBufferCache[type];
      if (cached) { playBuffer(cached); return; }

      // ocean / rain / wind / fire：本地噪声合成，建好即出声，没有任何网络等待
      if (NATURE_SYNTH_TYPES[type]) {
        var built = buildNatureSynth(ctx, type);
        if (!built) { fsState.natureLoading = false; return; }
        var synthGain = ctx.createGain();
        synthGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        synthGain.gain.linearRampToValueAtTime(target, ctx.currentTime + fadeSec);
        built.output.connect(synthGain);
        synthGain.connect(ctx.destination);
        fsState.natureSource = null;
        fsState.natureNodes = built.sources;
        fsState.natureGainNode = synthGain;
        fsState.natureLoading = false;
        return;
      }

      fsState.natureLoading = true;
      // 已预取过的文件直接用内存副本解码，省掉下载
      var rawCached = natureRawCache[type];
      var fetched = rawCached
        ? Promise.resolve(rawCached)
        : fetch('/audio/' + type + '.mp3?v=20261015nature6').then(function (r) { return r.arrayBuffer(); });
      fetched
        .then(function (ab) {
          if (!rawCached) { try { natureRawCache[type] = ab.slice(0); } catch (e) {} }
          return ctx.decodeAudioData(rawCached ? ab.slice(0) : ab);
        })
        .then(function (buf) {
          natureBufferCache[type] = buf;
          playBuffer(buf);
        })
        .catch(function (e) {
          if (token === natureStartToken) fsState.natureLoading = false;
          console.warn('Nature sound load error:', e);
        });
    } catch (e) {
      console.warn('Nature sound start error:', e);
    }
  }

  function stopFsNature(immediate) {
    fsState.natureActive = false;
    fsState.natureLoading = false;
    // 让所有尚未完成的解码回调失效（否则它们回来后又会启动一个没人跟踪的音源）
    natureStartToken++;
    var src = fsState.natureSource;
    var nodes = fsState.natureNodes;
    var g = fsState.natureGainNode;
    fsState.natureSource = null;
    fsState.natureNodes = null;
    fsState.natureGainNode = null;
    fsState.natureType = null;
    if (!src && !nodes && !g) return;
    var ctx = fsState.audioCtx;
    if (g && ctx) {
      try {
        var fadeSec = immediate ? 0.05 : FS_AMB_FADE_OUT_SEC;
        g.gain.cancelScheduledValues(ctx.currentTime);
        g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
        g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + fadeSec);
      } catch (e) {}
    }
    var cleanup = function () {
      try { if (src) { src.stop(); src.disconnect(); } } catch (e) {}
      if (nodes) {
        nodes.forEach(function (n) {
          try { n.stop(); } catch (e) {}
          try { n.disconnect(); } catch (e) {}
        });
      }
      try { if (g) g.disconnect(); } catch (e) {}
    };
    if (immediate) cleanup();
    else setTimeout(cleanup, FS_AMB_FADE_OUT_SEC * 1000 + 150);
  }

  // (Nature ambience: ocean/rain/wind/fire are synthesized by buildNatureSynth with zero network
  //  cost; crickets/birds are decoded from pre-fetched /audio/*.mp3 — see startFsNature above.)

  // Update Ambient & Voice Volume dynamically
  if ($('#fsAmbVol')) {
    $('#fsAmbVol').addEventListener('input', function () {
      var val = parseFloat(this.value);
      if (isNaN(val)) val = 0.5;
      if (fsState.ambGainNode && fsState.audioCtx) {
        fsState.ambGainNode.gain.cancelScheduledValues(fsState.audioCtx.currentTime);
        fsState.ambGainNode.gain.setValueAtTime(0.165 * val, fsState.audioCtx.currentTime);
      }
    });
  }

  if ($('#fsVoiceVol')) {
    $('#fsVoiceVol').addEventListener('input', function () {
      var val = parseFloat(this.value);
      if (isNaN(val)) val = 1.0;
      if (fsState.voiceGainNode && fsState.audioCtx) {
        fsState.voiceGainNode.gain.cancelScheduledValues(fsState.audioCtx.currentTime);
        fsState.voiceGainNode.gain.setValueAtTime(val, fsState.audioCtx.currentTime);
      }
    });
  }

  // Frequency selector live switch
  if ($('#fsFreq')) {
    $('#fsFreq').addEventListener('change', function () {
      if (fsState.isPlaying) {
        startFsAmbient(this.value);
      }
      var label = $('#fsAmbLabel');
      if (label) {
        var txt = this.options[this.selectedIndex].text.split('·')[0].trim();
        label.textContent = '🎵 ' + txt + ' Volume';
      }
    });
  }

  // Nature Sounds selector live switch + volume
  if ($('#fsNature')) {
    $('#fsNature').addEventListener('change', function () {
      var label = $('#fsNatureLabel');
      if (label) {
        var txt = this.options[this.selectedIndex].text.split('·')[0].trim();
        label.textContent = '🌿 ' + txt + ' Volume';
      }
      // 未播放时选自然音 = 立即试听预览；播放中切换 = 无缝接管
      startFsNature(this.value);
    });
  }
  if ($('#fsNatureVol')) {
    $('#fsNatureVol').addEventListener('input', function () {
      var val = parseFloat(this.value);
      if (isNaN(val)) val = 0.5;
      var g = fsState.natureGainNode;
      var ctx = fsState.audioCtx;
      if (g && ctx) {
        var fsNatureGain = { rain: 0.38, ocean: 0.4, wind: 0.55, fire: 0.55, crickets: 0.6, birds: 0.6 };
        var base = fsNatureGain[fsState.natureType] != null ? fsNatureGain[fsState.natureType] : 0.55;
        var target = base * val;
        if (target < 0.0001) target = 0.0001;
        try {
          g.gain.cancelScheduledValues(ctx.currentTime);
          g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
          g.gain.linearRampToValueAtTime(target, ctx.currentTime + 0.08);
        } catch (e) {}
      }
    });
  }


  // ── Merged Background Sound (mutually-exclusive single select) ──
  // Map a merged value (none / freq:* / nat:* / legacy atm:*) onto the two
  // hidden background-sound selects, then drive the exact same live behaviour
  // the original change handlers produced. Mood is now a separate control and
  // is never reset here, so changing the background sound never clobbers it.
  function normalizeAmbient(v) {
    if (!v) return 'none';
    if (v === 'none' || v === 'off') return 'none';
    if (v.indexOf(':') >= 0) return v;
    var legacy = { '528': 'freq:528', '432': 'freq:432', '639': 'freq:639', 'bowl': 'freq:bowl' };
    return legacy[v] !== undefined ? legacy[v] : ('freq:' + v);
  }

  function applyAmbient(rawVal) {
    var v = normalizeAmbient(rawVal);
    var freq = 'off', nature = 'off';
    if (v.indexOf('freq:') === 0) freq = v.slice(5);
    else if (v.indexOf('nat:') === 0) nature = v.slice(4);
    // Legacy saved values may still carry atm:* — those only affect Mood, not sound.
    else if (v.indexOf('atm:') === 0) setSelectIfExists($('#fsMood'), v.slice(4));

    setSelectIfExists($('#fsFreq'), freq);
    setSelectIfExists($('#fsNature'), nature);

    // Fire the original change handlers so live tone / nature + volume labels update.
    var fEl = $('#fsFreq'), nEl = $('#fsNature');
    if (fEl) fEl.dispatchEvent(new Event('change'));
    if (nEl) nEl.dispatchEvent(new Event('change'));

    // Show only the volume slider that matches the active layer.
    var ambItem = $('#fsMixerAmbItem'), natItem = $('#fsMixerNatureItem');
    if (ambItem) ambItem.style.display = (v.indexOf('freq:') === 0) ? '' : 'none';
    if (natItem) natItem.style.display = (v.indexOf('nat:') === 0) ? '' : 'none';
  }

  // 背景音试听/暂停按钮：原生下拉无法"再点同一个"来暂停，故用一个显式按钮控制当前所选背景音的试听。
  var ambPreviewPlaying = false;
  function setAmbPreviewState(on) {
    ambPreviewPlaying = !!on;
    var btn = $('#fsAmbBtn');
    if (!btn) return;
    btn.textContent = on ? '⏸ Stop' : '🔊 Preview';
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.classList.toggle('on', !!on);
    var sel = $('#fsAmbient');
    var v = sel ? normalizeAmbient(sel.value) : 'none';
    var playable = v.indexOf('freq:') === 0 || v.indexOf('nat:') === 0;
    btn.disabled = (!on) && (!playable);
  }
  function startAmbPreview() {
    var sel = $('#fsAmbient');
    if (!sel) return false;
    var v = normalizeAmbient(sel.value);
    if (v.indexOf('freq:') === 0) { startFsAmbient(v.slice(5), 0.4); return true; }
    if (v.indexOf('nat:') === 0) { startFsNature(v.slice(4), 0.4); return true; }
    return false;
  }
  function stopAmbPreview() { stopFsAmbient(true); setAmbPreviewState(false); }

  var ambientSel = $('#fsAmbient');
  if (ambientSel) {
    ambientSel.addEventListener('change', function () {
      var v = normalizeAmbient(this.value);
      // 选中即试听：Healing Frequency 在未播放时也立即试听；切到 Nature 由其 change 处理器接管试听；
      // 切到 None 时停止试听。
      if (v.indexOf('freq:') === 0) {
        applyAmbient(v);
        startFsAmbient(v.slice(5), 0.4);
        setAmbPreviewState(true);
      } else if (v.indexOf('nat:') === 0) {
        // Nature: don't stop before apply (would kill the nature we just started)
        stopFsTone(true);
        applyAmbient(v);
        setAmbPreviewState(true);
      } else {
        // None: stop everything
        stopFsAmbient(true);
        applyAmbient(v);
        setAmbPreviewState(false);
      }
    });
    // Initialize hidden selects + volume visibility from the default option.
    applyAmbient(ambientSel.value);
    setAmbPreviewState(false);
  }

  if ($('#fsAmbBtn')) {
    $('#fsAmbBtn').addEventListener('click', function () {
      if (ambPreviewPlaying) stopAmbPreview();
      else if (startAmbPreview()) setAmbPreviewState(true);
    });
  }

  // Quick Preset Buttons
  $$('.fs-preset-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var goal = btn.dataset.goal;
      var textarea = $('#fsDesire');
      if (textarea && goal) {
        textarea.value = goal;
        textarea.focus();
        btn.style.transform = 'scale(0.96)';
        setTimeout(function () { btn.style.transform = ''; }, 150);
      }
    });
  });

  // Decode raw 24kHz PCM from Gemini TTS
  function pcmToAudioBuffer(base64Data, sampleRate, ctx) {
    try {
      var binary = atob(base64Data);
      var len = binary.length;
      var bytes = new Uint8Array(len);
      for (var i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      var int16 = new Int16Array(bytes.buffer);
      var float32 = new Float32Array(int16.length);
      for (var j = 0; j < int16.length; j++) {
        float32[j] = int16[j] / 32768.0;
      }
      var srcRate = sampleRate || 24000;
      var outRate = (ctx && ctx.sampleRate) || srcRate;
      // 引擎采样率默认是设备默认（iPhone 48000 / 桌面 44100 或 48000）。
      // 把 TTS 的 24000 采样 PCM 线性重采样到引擎采样率，避免 iPhone 上
      // 「缓冲区采样率与硬件不一致」可能导致的无声或变调。
      if (outRate !== srcRate && float32.length) {
        var ratio = srcRate / outRate;
        var outLen = Math.max(1, Math.round(float32.length / ratio));
        var res = new Float32Array(outLen);
        for (var k = 0; k < outLen; k++) {
          var pos = k * ratio;
          var i0 = Math.floor(pos);
          var frac = pos - i0;
          var s0 = float32[i0] || 0;
          var s1 = (i0 + 1 < float32.length) ? float32[i0 + 1] : s0;
          res[k] = s0 + (s1 - s0) * frac;
        }
        float32 = res;
      }
      var audioBuf = ctx.createBuffer(1, float32.length, outRate);
      audioBuf.copyToChannel(float32, 0, 0);
      return audioBuf;
    } catch (e) {
      console.error('Failed to decode PCM audio:', e);
      return null;
    }
  }

  function pickNaturalVoice(isZh) {
    if (!('speechSynthesis' in window)) return null;
    var vs = window.speechSynthesis.getVoices();
    if (!vs.length) return null;
    if (isZh) {
      return vs.filter(function (v) { return /zh|cmn|chinese/i.test(v.lang) && /ting|xiaoxiao|meijia|sinji|google|natural/i.test(v.name); })[0] ||
             vs.filter(function (v) { return /zh[-_](cn|hk|tw)/i.test(v.lang); })[0] ||
             vs.filter(function (v) { return /^zh/i.test(v.lang); })[0] || null;
    } else {
      return vs.filter(function (v) { return /en/i.test(v.lang) && /samantha|victoria|karen|zira|natural|google US/i.test(v.name); })[0] ||
             vs.filter(function (v) { return /en[-_]US/i.test(v.lang); })[0] ||
             vs.filter(function (v) { return /^en/i.test(v.lang); })[0] || null;
    }
  }

  function updateFsPlaybackUI(playing) {
    fsState.isPlaying = playing;
    var orbIcon = $('#fsOrbIcon');
    var playBtn = $('#fsPlayBtn');
    var orbPlay = $('#fsOrbPlay');
    var stage = $('#fsPlayer');

    if (playing) {
      if (orbIcon) orbIcon.classList.add('is-pause');
      if (playBtn) playBtn.textContent = 'Pause';
      if (orbPlay) orbPlay.classList.add('playing');
      if (stage) stage.classList.add('is-playing');
      updateSeekUI(fsState.resumeFrac || 0, storyDurationSec(), true);
    } else {
      if (orbIcon) orbIcon.classList.remove('is-pause');
      if (playBtn) playBtn.textContent = 'Narrate';
      if (orbPlay) orbPlay.classList.remove('playing');
      if (stage) stage.classList.remove('is-playing');
      endStorySync();
      updateSeekUI(fsState.resumeFrac || 0, storyDurationSec(), true);
    }
    updateSvPlayingUI();
  }

  function highlightParagraph(idx) {
    fsState.activeParagraphIdx = idx;
    var pEls = $$('.fs-story-p');
    pEls.forEach(function (p, i) {
      var active = (i === idx);
      p.classList.toggle('current-reading', active);
      if (active && !(fsState.sync && fsState.sync.active)) {
        p.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  // ══════════════════════════════════════════════════════════
  // 逐句同步字幕（Karaoke focus）
  // 播放时把整篇文案收成「当前这一句」：素材按句（过长再按逗号）切分，
  // 按字符权重估算每句在整段录音中的起止时间；每 100ms 读取真实播放进度
  // （媒体元素 currentTime 或 Web Audio 时钟），只显示当前一句并带进度条。
  // 暂停/停止/播完后自动恢复整篇文案，并把最后读到的段落保持高亮。
  // ══════════════════════════════════════════════════════════
  function speechWeight(s) {
    var cjk = (s.match(/[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
    var rest = s.replace(/[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, ' ');
    var words = (rest.match(/[A-Za-z0-9]+(?:['’][A-Za-z]+)?/g) || []).length;
    return Math.max(1, cjk + words * 1.5);
  }

  function splitStorySentences(text) {
    var chars = Array.from(text), out = [], cur = '';
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i];
      cur += ch;
      var end = '。！？!?…；;'.indexOf(ch) !== -1;
      if (!end && ch === '.') {
        var prev = i > 0 ? chars[i - 1] : '';
        var nxt = i + 1 < chars.length ? chars[i + 1] : '';
        // 英文句号只在后面是空白/引号/结尾时断句；避开小数、缩写（Mr. / U.S.）
        end = !/\d/.test(prev) && (nxt === '' || /[\s"'”’)\]】]/.test(nxt));
        if (end && /[A-Za-z]/.test(prev) && /[A-Za-z]/.test(nxt)) end = false;
        if (end) {
          var wm = cur.slice(0, -1).match(/([A-Za-z]+)$/);
          var w = wm ? wm[1] : '';
          if (/^(mr|mrs|ms|dr|prof|st|sr|jr|vs|etc|eg|ie|no|fig|approx)$/i.test(w)) end = false;
          if (w.length === 1 && w === w.toUpperCase()) end = false; // 缩写字母（U.S.）
        }
      }
      if (end) {
        var tail = '。！？!?…；;”’"\'」』）)]】';
        while (i + 1 < chars.length && tail.indexOf(chars[i + 1]) !== -1) { cur += chars[++i]; }
        if (cur.trim()) out.push(cur.trim());
        cur = '';
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out.length ? out : [text];
  }

  // 字幕每段的显示宽度估算（全角字 1 单位；英文大写约 0.62、小写/数字约 0.52、空格 0.28）
  function captionUnits(s) {
    var u = 0, chars = Array.from(String(s || ''));
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i];
      if (/[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(ch)) u += 1;
      else if (/\s/.test(ch)) u += 0.28;
      else if (/[A-Z]/.test(ch)) u += 0.62;
      else u += 0.52;
    }
    return u;
  }

  // 当前播放卡片里「最多两行」能容纳多少字宽单位（不读取内联字号，避免自适应缩放后反复重分段）
  function captionCapacity() {
    var w = 0;
    try {
      var card = document.getElementById('fsStoryCard');
      if (card && card.clientWidth > 0) {
        var cs = getComputedStyle(card);
        w = card.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
        var syncBox = document.querySelector('.fs-story-sync');
        if (syncBox) {
          var ss = getComputedStyle(syncBox);
          w -= (parseFloat(ss.paddingLeft) || 0) + (parseFloat(ss.paddingRight) || 0);
        } else {
          w -= 16; // 预估同步字幕左右内边距
        }
      }
    } catch (e) {}
    if (!(w > 0)) w = 274;
    var baseFs = 18;
    try { baseFs = document.documentElement.getAttribute('data-skin') === 'soft' ? 18 : 17; } catch (e) {}
    if (!(baseFs > 0)) baseFs = 18;
    return Math.max(16, Math.floor((w / baseFs) * 2 * 0.94));
  }

  // 把一句拆成若干「最多两行」的字幕段：先按标点分小句，小句还超长再按词/字拆，合并到容量以内
  function splitLongStorySentence(sent, maxUnits) {
    var cap = maxUnits > 0 ? maxUnits : captionCapacity();
    var s = String(sent || '').trim();
    if (!s) return [];
    if (captionUnits(s) <= cap) return [s];
    var raws = s.match(/[^，,、：:；;]+[，,、：:；;]*/g) || [s];
    var pieces = [];
    raws.forEach(function (r) {
      r = r.trim();
      if (!r) return;
      if (captionUnits(r) <= cap) { pieces.push(r); return; }
      // 有空格就按词拆（英文）；整块没有空格（英文超长词 / 无标点中文）留给下面按字硬切
      if (/\s/.test(r)) r.split(/\s+/).forEach(function (t) { if (t) pieces.push(t); });
      else pieces.push(r);
    });
    var out = [], cur = '';
    function join(a, b) {
      if (!a) return b;
      if (!b) return a;
      var prev = a.slice(-1), next = b.charAt(0);
      if (/[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af，。！？、；：…）】》」』”]/.test(prev)) return a + b;
      if (/[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af（【《「『“]/.test(next)) return a + b;
      return a + ' ' + b;
    }
    pieces.forEach(function (p) {
      if (captionUnits(p) > cap) {
        // 极端长块（整个小句没有标点/空格）：按字硬切，切出的部分直接成段，不再插空格
        if (cur) { out.push(cur); cur = ''; }
        var buf = '';
        Array.from(p).forEach(function (ch) {
          if (buf && captionUnits(buf + ch) > cap) { out.push(buf); buf = ch; }
          else buf += ch;
        });
        if (buf) cur = buf;
        return;
      }
      var trial = join(cur, p);
      if (cur && captionUnits(trial) > cap) { out.push(cur); cur = p; }
      else cur = trial;
    });
    if (cur) out.push(cur);
    return out.length ? out : [s];
  }

  function buildStorySyncSegments(paragraphs) {
    var segs = [], total = 0, ranges = {};
    var capUnits = captionCapacity();
    (paragraphs || []).forEach(function (para, pIdx) {
      var text = String(para || '').trim();
      if (!text) return;
      var chunks = [];
      splitStorySentences(text).forEach(function (sent) {
        splitLongStorySentence(sent, capUnits).forEach(function (c) { if (c && c.trim()) chunks.push(c.trim()); });
      });
      if (!chunks.length) chunks = [text];
      chunks.forEach(function (c, ci) {
        var w = speechWeight(c) + (/[。！？!?…；;.]$/.test(c) ? 1.5 : 0.6);
        if (ci === chunks.length - 1) w += 2.5; // 段落之间的换气停顿
        var startW = total;
        total += w;
        segs.push({ text: c, paraIdx: pIdx, w: w, startW: startW, endW: total });
      });
    });
    segs.forEach(function (s, i) {
      if (!ranges[s.paraIdx]) ranges[s.paraIdx] = { first: i, last: i };
      else ranges[s.paraIdx].last = i;
    });
    fsState.syncRanges = ranges;
    return segs;
  }

  function ensureSyncSegments() {
    var paras = fsState.paragraphs || [];
    var sig = paras.join('\u241E') + '@' + captionCapacity();
    if (fsState.syncSig === sig && fsState.syncSegs) return fsState.syncSegs;
    fsState.syncSig = sig;
    fsState.syncSegs = buildStorySyncSegments(paras);
    fsState.syncTotalW = fsState.syncSegs.length ? fsState.syncSegs[fsState.syncSegs.length - 1].endW : 1;
    return fsState.syncSegs;
  }

  function ensureSyncDom() {
    var card = $('#fsStoryCard');
    if (!card || document.getElementById('fsStorySync')) return;
    var box = document.createElement('div');
    box.id = 'fsStorySync';
    box.className = 'fs-story-sync';
    box.setAttribute('aria-live', 'polite');
    box.innerHTML = '<div class="fs-sync-text" id="fsStorySyncText"></div>' +
      '<div class="fs-sync-meta"><span class="fs-sync-count" id="fsStorySyncCount"></span>' +
      '<span class="fs-sync-bar"><i id="fsStorySyncBar"></i></span></div>';
    card.insertBefore(box, card.firstChild);
  }

  function bgStoryClock() {
    var a = fsState.bgAudio;
    if (!a || !isFinite(a.duration) || a.duration <= 0) return null;
    return { elapsed: a.currentTime || 0, duration: a.duration };
  }

  function showSyncSegment(idx, force) {
    ensureSyncDom();
    var S = fsState.sync, segs = fsState.syncSegs;
    if (!segs || !segs.length) return;
    if (idx < 0) idx = 0;
    if (idx >= segs.length) idx = segs.length - 1;
    if (!force && idx === S.idx) return;
    S.idx = idx;
    var seg = segs[idx];
    var txtEl = document.getElementById('fsStorySyncText');
    if (txtEl && (force || txtEl.textContent !== seg.text)) {
      txtEl.textContent = seg.text;
      txtEl.style.fontSize = '';
      // 最多两行：分段后仍超长（超窄屏 / 超长单词）时略微缩小字号，直到完整放进两行
      try {
        var guard = 0;
        while (txtEl.scrollHeight > txtEl.clientHeight + 2 && guard < 12) {
          var curFs = parseFloat(getComputedStyle(txtEl).fontSize) || 18;
          if (curFs <= 14) break;
          txtEl.style.fontSize = Math.max(14, curFs - 0.5) + 'px';
          guard++;
        }
      } catch (e) {}
      txtEl.classList.remove('enter');
      void txtEl.offsetWidth;
      txtEl.classList.add('enter');
    }
    var countEl = document.getElementById('fsStorySyncCount');
    if (countEl) countEl.textContent = (idx + 1) + ' / ' + segs.length;
    var barEl = document.getElementById('fsStorySyncBar');
    if (barEl) barEl.style.width = Math.round(seg.endW / (fsState.syncTotalW || 1) * 100) + '%';
    var pEls = $$('#fsStoryBody .fs-story-p');
    pEls.forEach(function (p, i) { p.classList.toggle('current-reading', i === seg.paraIdx); });
  }

  function tickStorySync() {
    var S = fsState.sync;
    if (!S.active || !S.clock) return;
    if (fsState.seekDragging) return; // 拖动进度条期间冻结自动同步，改由 previewSyncAtFraction 预览
    var c = null;
    try { c = S.clock(); } catch (e) { c = null; }
    if (!c || !(c.duration > 0) || !(c.elapsed >= 0)) return;
    if (!fsState.seekDragging) {
      updateSeekUI(Math.max(0, Math.min(1, c.elapsed / c.duration)), c.duration, false);
    }
    var segs = fsState.syncSegs;
    if (!segs || !segs.length) return;
    var f = c.elapsed / c.duration;
    if (f < 0) f = 0;
    if (f > 1) f = 1;
    var first = Math.max(0, Math.min(S.first, segs.length - 1));
    var last = Math.max(first, Math.min(S.last, segs.length - 1));
    var wStart = segs[first].startW, wEnd = segs[last].endW;
    var target = wStart + (wEnd - wStart) * f;
    var idx = first;
    for (var i = first; i <= last; i++) {
      idx = i;
      if (target < segs[i].endW) break;
    }
    if (idx !== S.idx) showSyncSegment(idx, false);
  }

  function startStorySync(opts) {
    var segs = ensureSyncSegments();
    if (!segs || !segs.length) return;
    ensureSyncDom();
    var S = fsState.sync;
    if (S.timer) { clearInterval(S.timer); S.timer = null; }
    var first = Math.max(0, Math.min(opts.first || 0, segs.length - 1));
    var last = Math.max(first, Math.min(typeof opts.last === 'number' ? opts.last : segs.length - 1, segs.length - 1));
    S.active = true;
    S.first = first;
    S.last = last;
    S.clock = opts.clock || null;
    S.idx = -1;
    var card = $('#fsStoryCard');
    if (card) card.classList.add('sync-on');
    showSyncSegment(first, true);
    tickStorySync();
    S.timer = setInterval(tickStorySync, 100);
  }

  function startParaScopeSync(pIdx, clockFn) {
    var segs = ensureSyncSegments();
    var r = fsState.syncRanges && fsState.syncRanges[pIdx];
    if (!segs.length || !r) return;
    startStorySync({ first: r.first, last: r.last, clock: clockFn || null });
  }

  function endStorySync() {
    var S = fsState.sync;
    if (!S) return;
    if (S.timer) { clearInterval(S.timer); S.timer = null; }
    S.active = false;
    S.clock = null;
    var card = $('#fsStoryCard');
    if (card) card.classList.remove('sync-on');
  }

  // ══════════════════════════════════════════════════════════
  // 可拖动进度条：手动拉进度跳转，暂停后从当前位置继续
  // ══════════════════════════════════════════════════════════
  function formatSeekTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var total = Math.floor(sec);
    var m = Math.floor(total / 60), s = total % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function storyDurationSec() {
    if (fsState.wholeStoryBuf && fsState.wholeStoryBuf.duration > 0) return fsState.wholeStoryBuf.duration;
    var a = fsState.bgAudio;
    if (a && isFinite(a.duration) && a.duration > 0) return a.duration;
    return 0;
  }
  function setSeekVisual(frac, duration) {
    var track = $('#fsSeek');
    if (!track) return;
    if (!(frac >= 0)) frac = 0;
    if (frac > 1) frac = 1;
    fsState.seekFrac = frac;
    var pct = (frac * 100).toFixed(2) + '%';
    var fill = $('#fsSeekFill');
    if (fill) fill.style.transform = 'scaleX(' + frac.toFixed(4) + ')';
    var thumb = $('#fsSeekThumb');
    if (thumb) thumb.style.left = pct;
    if (duration > 0) {
      var curEl = $('#fsSeekCur');
      if (curEl) curEl.textContent = formatSeekTime(duration * frac);
      track.setAttribute('aria-valuenow', String(Math.round(frac * 100)));
      track.setAttribute('aria-valuetext', formatSeekTime(duration * frac) + ' / ' + formatSeekTime(duration));
    }
  }
  function updateSeekUI(frac, duration, force) {
    var wrap = $('#fsSeekWrap');
    var track = $('#fsSeek');
    if (!wrap || !track) return;
    if (!(duration > 0)) duration = storyDurationSec();
    var hasAudio = !!(fsState.wholeStoryBuf || fsState.pendingWholeBuf);
    wrap.classList.toggle('hidden', !(hasAudio && duration > 0));
    if (!(duration > 0)) return;
    var durEl = $('#fsSeekDur');
    if (durEl) durEl.textContent = formatSeekTime(duration);
    if (fsState.seekDragging && !force) return;
    setSeekVisual(frac, duration);
  }
  // 拖动时只预览当前句，不真正改音频位置（避免 iOS 频繁 seek 卡顿/拉扯）
  function previewSyncAtFraction(frac) {
    var S = fsState.sync, segs = fsState.syncSegs;
    if (!S || !S.active || !segs || !segs.length) return;
    if (!(frac >= 0)) frac = 0;
    if (frac > 1) frac = 1;
    var first = Math.max(0, Math.min(S.first, segs.length - 1));
    var last = Math.max(first, Math.min(S.last, segs.length - 1));
    var wStart = segs[first].startW, wEnd = segs[last].endW;
    var target = wStart + (wEnd - wStart) * frac;
    var idx = first;
    for (var i = first; i <= last; i++) {
      idx = i;
      if (target < segs[i].endW) break;
    }
    if (idx !== S.idx) showSyncSegment(idx, false);
  }
  function getStoryFractionNow() {
    var a = fsState.bgAudio;
    if (fsState.bgAudioMode && a && a.duration > 0 && isFinite(a.duration)) {
      return Math.max(0, Math.min(1, (a.currentTime || 0) / a.duration));
    }
    var S = fsState.sync;
    if (S && S.active && S.clock) {
      var c = null;
      try { c = S.clock(); } catch (e) { c = null; }
      if (c && c.duration > 0) return Math.max(0, Math.min(1, c.elapsed / c.duration));
    }
    return null;
  }
  function seekWholeStory(frac) {
    if (!(frac >= 0)) frac = 0;
    if (frac > 1) frac = 1;
    var dur = storyDurationSec();
    if (!fsState.isPlaying) {
      fsState.resumeFrac = frac;
      updateSeekUI(frac, dur, true);
      return;
    }
    var a = fsState.bgAudio;
    if (fsState.bgAudioMode && a && isFinite(a.duration) && a.duration > 0) {
      try { a.currentTime = Math.min(Math.max(0, a.duration - 0.08), frac * a.duration); } catch (e) {}
      fsState.resumeFrac = frac;
      tickStorySync();
      updateSeekUI(frac, dur, true);
      return;
    }
    if (fsState.wholeStoryBuf) {
      var voiceVolVal = parseFloat($('#fsVoiceVol') ? $('#fsVoiceVol').value : 1.0);
      if (isNaN(voiceVolVal) || voiceVolVal < 0) voiceVolVal = 1.0;
      var speedVal = parseFloat($('#fsSpeed') ? $('#fsSpeed').value : 0.95);
      if (isNaN(speedVal) || speedVal <= 0) speedVal = 0.95;
      fsState.resumeFrac = frac;
      playWholeStoryWebAudio(fsState.wholeStoryBuf, voiceVolVal, speedVal, frac);
      tickStorySync();
      updateSeekUI(frac, dur, true);
    }
  }

  // 进度条交互：自绘轨道 + 44px 大触控区，点哪跳哪、按住直接拖。
  // 拖动期间只更新视觉与当前句预览，松手才真正 seek 一次音频，避免频繁 seek 卡顿。
  (function () {
    var track = $('#fsSeek');
    var rail = $('#fsSeekRail');
    if (!track || !rail) return;
    var activeId = null;
    function fracFromClientX(clientX) {
      var rect = rail.getBoundingClientRect();
      if (!rect || !(rect.width > 0)) return fsState.seekFrac || 0;
      return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    }
    function preview(frac) {
      var dur = storyDurationSec();
      setSeekVisual(frac, dur);
      previewSyncAtFraction(frac);
      if (!fsState.isPlaying) fsState.resumeFrac = frac;
    }
    function start(id, clientX) {
      activeId = id;
      fsState.seekDragging = true;
      track.classList.add('dragging');
      preview(fracFromClientX(clientX));
    }
    function move(id, clientX) {
      if (!fsState.seekDragging || id !== activeId) return;
      preview(fracFromClientX(clientX));
    }
    function finish(id, clientX, cancelled) {
      if (!fsState.seekDragging || id !== activeId) return;
      activeId = null;
      fsState.seekDragging = false;
      track.classList.remove('dragging');
      try {
        if (track.hasPointerCapture && track.hasPointerCapture(id)) track.releasePointerCapture(id);
      } catch (e) {}
      if (cancelled) {
        // 被系统手势打断：恢复到实际播放位置，不跳转
        var now = getStoryFractionNow();
        if (now != null) setSeekVisual(now, storyDurationSec());
        tickStorySync();
        return;
      }
      var frac = fracFromClientX(clientX);
      if (!fsState.isPlaying) fsState.resumeFrac = frac;
      setSeekVisual(frac, storyDurationSec());
      seekWholeStory(frac);
    }
    if (window.PointerEvent) {
      track.addEventListener('pointerdown', function (e) {
        if (e.button != null && e.button !== 0) return;
        e.preventDefault();
        try { track.setPointerCapture(e.pointerId); } catch (err) {}
        start(e.pointerId, e.clientX);
      });
      track.addEventListener('pointermove', function (e) {
        if (!fsState.seekDragging) return;
        e.preventDefault();
        move(e.pointerId, e.clientX);
      });
      track.addEventListener('pointerup', function (e) { e.preventDefault(); finish(e.pointerId, e.clientX, false); });
      track.addEventListener('pointercancel', function (e) { finish(e.pointerId, e.clientX, true); });
    } else {
      // 旧内核兜底：touch 事件
      track.addEventListener('touchstart', function (e) {
        if (!e.changedTouches || !e.changedTouches.length) return;
        e.preventDefault();
        var t = e.changedTouches[0];
        start(t.identifier, t.clientX);
      }, { passive: false });
      track.addEventListener('touchmove', function (e) {
        if (!fsState.seekDragging || !e.changedTouches || !e.changedTouches.length) return;
        e.preventDefault();
        var t = e.changedTouches[0];
        move(t.identifier, t.clientX);
      }, { passive: false });
      track.addEventListener('touchend', function (e) {
        if (!e.changedTouches || !e.changedTouches.length) return;
        var t = e.changedTouches[0];
        e.preventDefault();
        finish(t.identifier, t.clientX, false);
      }, { passive: false });
      track.addEventListener('touchcancel', function (e) {
        if (!e.changedTouches || !e.changedTouches.length) return;
        var t = e.changedTouches[0];
        finish(t.identifier, t.clientX, true);
      }, { passive: false });
    }
    track.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      var dur = storyDurationSec();
      if (!(dur > 0)) return;
      var step = e.shiftKey ? 0.1 : 0.02;
      var cur = getStoryFractionNow();
      if (cur == null) cur = fsState.seekFrac || 0;
      var frac = Math.max(0, Math.min(1, cur + (e.key === 'ArrowRight' ? step : -step)));
      seekWholeStory(frac);
    });
  })();

  // Web Speech 兜底：无真实音频时钟，按字数估算朗读时长来推进逐句字幕
  function estimateSpeechDuration(text, speed) {
    var w = speechWeight(text || '') || 10;
    if (!(speed > 0)) speed = 1;
    return Math.max(1.2, (w / 4.0) / speed);
  }

  // ══════════════════════════════════════════════════════════
  // Unified API Gateway Client
  // Dispatches API requests to Supabase Edge Function (/functions/v1/xianhuaapp) or local /api
  // ══════════════════════════════════════════════════════════
  /** 软门槛：不锁导航，只在「使用时」弹可关闭的订阅框（key = 动作名） */
  // ⚠️ optimize-video-prompt（AI Director 提示词优化）必须在闸门内：
  // 它是视频生成的子步骤，漏掉它会导致 Lite 用户先白跑一次 LLM 拿到优化提示词，
  // 才在 vision-video 被拦——既浪费成本又让用户觉得"做了半天才说要钱"。
  var PRO_GATED_ACTIONS = {
    'story': 'AI affirmations',
    'journey': 'Audio Studio — AI audio journeys',
    'voice': 'AI voice narration',
    'vision-photo': 'AI Vision photos',
    'vision-video': 'AI Vision videos',
    'optimize-video-prompt': 'AI Video Director'
  };

  async function callUnifiedApi(action, payload) {
    // 未订阅 Pro：生成类动作直接弹订阅框（可关闭，关掉后可继续浏览）
    var gateLabel = PRO_GATED_ACTIONS[action];
    if (gateLabel && !isPro()) {
      // AI 能力仅 Pro 提供：Lite 用户看到「升级 Pro」，未订阅用户看到「订阅 Pro」
      openPaywall(isLite() ? 'upgrade' : 'pro', { feature: gateLabel });
      return new Response(JSON.stringify({ error: 'pro_required' }), {
        status: 403,
        // X-Gate 标记「订阅框已由本地前置闸门弹出」，下游 isCreditBlocked 不再重复弹窗
        headers: { 'Content-Type': 'application/json', 'X-Gate': 'client' }
      });
    }
    var supabaseUrl = window.SUPABASE_URL || (window.LUMINARA_CONFIG && window.LUMINARA_CONFIG.SUPABASE_URL) || localStorage.getItem('luminara_supabase_url') || 'https://bnxjwnvsmiqofbjiknwf.supabase.co';
    var anonKey = window.SUPABASE_ANON_KEY || (window.LUMINARA_CONFIG && window.LUMINARA_CONFIG.SUPABASE_ANON_KEY) || localStorage.getItem('luminara_supabase_anon_key');

    var endpoint = supabaseUrl 
      ? (supabaseUrl.replace(/\/+$/, '') + '/functions/v1/xianhuaapp')
      : '/api';

    var headers = { 'Content-Type': 'application/json' };
    if (anonKey) headers['apikey'] = anonKey;
    // 积分账本按「真实用户」记账：优先带登录后的 access_token，未登录才退回 anon key
    var session = savedSession();
    var authToken = (session && session.access_token) || anonKey;
    if (authToken) headers['Authorization'] = 'Bearer ' + authToken;
    // 本地 /api 模式（未配 Supabase 时）用设备号作为账本主键
    headers['x-device-id'] = deviceId();
    var storedOrKey = localStorage.getItem('luminara_openrouter_key');
    if (storedOrKey) {
      headers['x-openrouter-key'] = storedOrKey;
    }

    var fullPayload = Object.assign({ action: action }, payload || {});
    if (storedOrKey && !fullPayload.openrouterKey) {
      fullPayload.openrouterKey = storedOrKey;
    }

    try {
      var res = await fetch(endpoint, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(fullPayload)
      });

      // 登录态过期：静默刷新一次 token 再重试（积分接口强依赖真实用户身份）
      if (res.status === 401 && endpoint !== '/api' && session && session.refresh_token) {
        var fresh = await refreshSession();
        if (fresh && fresh.access_token) {
          headers['Authorization'] = 'Bearer ' + fresh.access_token;
          res = await fetch(endpoint, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(fullPayload)
          });
        }
      }

      if (!res.ok && endpoint !== '/api') {
        try {
          var localHeaders = { 'Content-Type': 'application/json', 'x-device-id': deviceId() };
          if (storedOrKey) localHeaders['x-openrouter-key'] = storedOrKey;
          var localRes = await fetch('/api', {
            method: 'POST',
            headers: localHeaders,
            body: JSON.stringify(fullPayload)
          });
          if (localRes.ok) return localRes;
        } catch (e) {}
      }

      // Fallback for older server endpoints if 404
      if (res.status === 404 && endpoint === '/api') {
        var legacyUrl = action === 'voice' ? '/api/manifest-voice' : '/api/manifest-story';
        return await fetch(legacyUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }
      return res;
    } catch (err) {
      // If external call failed, fallback to local /api
      if (endpoint !== '/api') {
        return await fetch('/api', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-device-id': deviceId() },
          body: JSON.stringify(Object.assign({ action: action }, payload || {}))
        });
      }
      throw err;
    }
  }

  // Play narration using Gemini Neural Voice API (/api or Supabase Edge Function)
  var pcmAudioCache = {}; // cache audio buffer per paragraph text + voice
  var pcmAudioInFlight = {}; // In-flight request deduplication lock: prevents concurrent duplicate TTS calls

  // 浏览器 decodeAudioData 会静默丢弃每段音频的尾帧（≈0.8s≈2词），导致语音结尾缺词。
  // 在段尾追加一小段静音，让真实尾词避开丢帧区。My Voices 保存的整段文件也用这批缓存，同样生效。
  function appendSilenceTail(buf, seconds) {
    try {
      if (!buf || !buf.sampleRate) return buf;
      var ctx = fsState.audioCtx;
      if (!ctx) return buf;
      var extra = Math.max(1, Math.floor(buf.sampleRate * (seconds || 0.5)));
      var out = ctx.createBuffer(buf.numberOfChannels, buf.length + extra, buf.sampleRate);
      for (var c = 0; c < buf.numberOfChannels; c++) {
        out.getChannelData(c).set(buf.getChannelData(c), 0);
      }
      return out;
    } catch (e) {
      return buf;
    }
  }

  // Voxtral TTS 3 单次合成长文本时，输出响度会随进度自然衰减（实测 30s 中性文本
  // 尾部只剩头部的 ~25%）。这里按滑动窗口 p90 幅度估计“有声力度”，把衰减段抬回
  // 到统一水平。对本来就平坦的音频增益≈1（近似幂等），对 <3s 短音频直接跳过。
  // 不改音色、不改语速，只在解码后对样本做增益插值。
  function normalizeVoiceLoudness(buf) {
    try {
      if (!buf || !buf.getChannelData || buf.length < 24000 * 3) return buf;
      var sr = buf.sampleRate || 24000;
      var chans = [];
      for (var c0 = 0; c0 < buf.numberOfChannels; c0++) chans.push(buf.getChannelData(c0));
      var data0 = chans[0];
      var win = Math.floor(sr * 2), hop = Math.floor(sr * 0.5), stride = 16;
      var centers = [], levels = [];
      for (var s = 0; s + win <= buf.length; s += hop) {
        var vals = [];
        for (var i = s; i < s + win; i += stride) {
          var a = Math.abs(data0[i]);
          if (a > 0.002) vals.push(a);
        }
        var lvl = 0;
        if (vals.length >= 16) {
          vals.sort(function (x, y) { return x - y; });
          lvl = vals[Math.floor(vals.length * 0.9)];
        }
        centers.push(s + (win >> 1));
        levels.push(lvl);
      }
      if (centers.length < 3) return buf;
      var valid = [];
      for (var v = 0; v < levels.length; v++) if (levels[v] > 0.008) valid.push(levels[v]);
      if (valid.length < 3) return buf;
      valid.sort(function (x, y) { return x - y; });
      var target = valid[Math.floor(valid.length * 0.8)];
      var gains = [];
      for (var g = 0; g < levels.length; g++) {
        gains.push(levels[g] > 0.008 ? Math.min(4.0, target / levels[g]) : 1);
      }
      for (var k = 1; k < gains.length - 1; k++) {
        gains[k] = (gains[k - 1] + 2 * gains[k] + gains[k + 1]) / 4;
        if (gains[k] < 1) gains[k] = 1;
      }
      var p = 0;
      for (var n = 0; n < buf.length; n++) {
        while (p < centers.length - 2 && n > centers[p + 1]) p++;
        var gain = gains[p];
        var c1 = centers[p], c2 = centers[p + 1];
        if (c2 > c1 && n >= c1) {
          var t = (n - c1) / (c2 - c1);
          if (t > 1) t = 1;
          gain = gains[p] + (gains[p + 1] - gains[p]) * t;
        }
        if (gain > 1) {
          for (var ch = 0; ch < chans.length; ch++) chans[ch][n] *= gain;
        }
      }
    } catch (e) {
      console.warn('normalizeVoiceLoudness failed', e);
    }
    return buf;
  }

  async function fetchParagraphAudio(text, voiceName, mood) {
    if (!text || typeof text !== 'string') return null;
    var trimmed = text.trim();
    if (!trimmed) return null;

    var key = voiceName + ':' + (mood || 'calm') + ':' + trimmed;
    if (pcmAudioCache[key]) return pcmAudioCache[key];
    if (pcmAudioInFlight[key]) {
      return await pcmAudioInFlight[key];
    }

    var fetchPromise = (async function () {
      function abToB64(buf) {
        var bytes = new Uint8Array(buf);
        var bin = '';
        var chunk = 0x8000;
        for (var i = 0; i < bytes.length; i += chunk) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
        }
        return btoa(bin);
      }
      try {
        var voicePayload = { text: trimmed, voiceName: voiceName, voiceId: voiceName, mood: mood };
        // 参考音频对应的台词文本：Fish Audio Drama 3 的 input_references 需要 audio+text 配对，
        // 才能让模型对齐发音、锚定声纹；缺 text 会对齐错位、克隆质量下降
        var REF_TRANSCRIPTS = {
          'voice_gemini': 'a warm cup of tea， feeling the deep calm certainty of your overflowing abundance settle perfectly into your chest。'
        };
        // 参考声音（Drama 3 克隆）：前端读取 public/voices/<key>.<ext> 转 base64，按扩展名自适应 MIME，随请求发后端透传 input_references
        var refMatch = (voiceName || '').match(/:ref:([A-Za-z0-9_]+)\.([A-Za-z0-9]+)$/);
        if (refMatch) {
          try {
            var rkey = refMatch[1];
            var rext = (refMatch[2] || 'wav').toLowerCase();
            var rmime = rext === 'mp3' ? 'audio/mpeg' : (rext === 'm4a' ? 'audio/mp4' : 'audio/' + rext);
            var ares = await fetch('/voices/' + rkey + '.' + rext);
            if (ares.ok) {
              var abuf = await ares.arrayBuffer();
              // 用纯 base64 + 显式 format（OpenRouter 首选形态，data: URL 反而可能不被 Fish 适配器识别）：
              // Fish Audio Drama 3 若解不出参考音频会直接忽略 input_references、退回随机默认音（表现为每次声音/性别都变）
              var refText = REF_TRANSCRIPTS[rkey] || '';
              voicePayload.inputReferences = [{ type: 'input_audio', input_audio: { data: abToB64(abuf), format: rext, text: refText } }];
            } else {
              console.warn('[fish-audio] reference voice file missing:', rkey, rext);
            }
          } catch (e) { console.warn('[fish-audio] reference voice fetch failed', e); }
        }
        var res = await callUnifiedApi('voice', voicePayload);
        var data = {};
        try { data = (await res.json()) || {}; } catch (e) { data = {}; }
        if (isCreditBlocked(res, data)) return null;
        if (!res.ok) {
          return null;
        }
        if (!data || !data.audio) return null;
        applyCreditUsage(data);

        getFsAudioContext();
        await ensureFsAudioRunning();

        var audioBuf = null;
        if (data.format === 'mp3' || data.format === 'wav' || data.provider === 'openrouter-qwen-tts' || data.provider === 'openrouter-gemini-tts' || data.provider === 'elevenlabs' || data.provider === 'openrouter-fish-audio' || data.provider === 'openrouter-kokoro') {
          var binary = atob(data.audio);
          var len = binary.length;
          var bytes = new Uint8Array(len);
          for (var i = 0; i < len; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          audioBuf = await fsState.audioCtx.decodeAudioData(bytes.buffer.slice(0));
        } else {
          audioBuf = pcmToAudioBuffer(data.audio, data.sampleRate || 24000, fsState.audioCtx);
        }

        if (audioBuf) {
          normalizeVoiceLoudness(audioBuf);
          audioBuf = appendSilenceTail(audioBuf, 0.5);
          pcmAudioCache[key] = audioBuf;
          return audioBuf;
        }
      } catch (e) {
        console.warn('Voice API fetch failed, client fallback ready:', e);
      } finally {
        delete pcmAudioInFlight[key];
      }
      return null;
    })();

    pcmAudioInFlight[key] = fetchPromise;
    return await fetchPromise;
  }

  // 整条旅程一次生成：服务端已把所有段落音频一次性做完并返回。
  // 这里直接灌进播放缓存（key 与 fetchParagraphAudio 完全一致），
  // 播放时命中缓存 → 不再发起任何 TTS 请求，也就不会再产生额外扣费。
  async function preloadJourneyAudio(data, voiceName, mood) {
    if (!data) return;
    var vName = voiceName || 'Zephyr';
    var vMood = mood || 'calm';
    getFsAudioContext();
    // 方案 C：整篇一次合成——单个 audio 字段，解码后供整篇播放/保存（不再逐段请求 TTS）
    fsState.pendingWholeBuf = null;
    if (data.audio && data.audio.audio) {
      var wa = data.audio;
      try {
        var wbuf = null;
        var wEncoded = wa.format === 'mp3' || wa.format === 'wav' ||
          (typeof wa.provider === 'string' && /tts|elevenlabs|fish|kokoro/.test(wa.provider));
        if (wEncoded) {
          var wbin = atob(wa.audio);
          var wbytes = new Uint8Array(wbin.length);
          for (var k = 0; k < wbin.length; k++) wbytes[k] = wbin.charCodeAt(k);
          wbuf = await fsState.audioCtx.decodeAudioData(wbytes.buffer.slice(0));
        } else {
          wbuf = pcmToAudioBuffer(wa.audio, wa.sampleRate || 24000, fsState.audioCtx);
        }
        if (wbuf) {
          normalizeVoiceLoudness(wbuf);
          fsState.pendingWholeBuf = appendSilenceTail(wbuf, 0.5);
          pcmAudioCache[vName + ':' + vMood + ':' + String(wa.text || '').trim()] = fsState.pendingWholeBuf;
        }
      } catch (e) {
        console.warn('Journey whole-story audio preload failed', e);
      }
      return;
    }
    if (!Array.isArray(data.audios) || !data.audios.length) return;
    for (var i = 0; i < data.audios.length; i++) {
      var a = data.audios[i];
      if (!a || !a.audio) continue;
      var key = vName + ':' + vMood + ':' + String(a.text || '').trim();
      if (pcmAudioCache[key]) continue;
      try {
        var buf = null;
        if (a.format === 'mp3' || a.format === 'wav') {
          var bin = atob(a.audio);
          var bytes = new Uint8Array(bin.length);
          for (var j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
          buf = await fsState.audioCtx.decodeAudioData(bytes.buffer.slice(0));
        } else {
          buf = pcmToAudioBuffer(a.audio, a.sampleRate || 24000, fsState.audioCtx);
        }
        if (buf) {
          normalizeVoiceLoudness(buf);
          pcmAudioCache[key] = appendSilenceTail(buf, 0.5);
        }
      } catch (e) {
        console.warn('Journey audio preload failed on paragraph ' + (i + 1), e);
      }
    }
  }

  async function playWithGeminiTTS(startIdx) {
    var paragraphs = fsState.paragraphs;
    if (!paragraphs || !paragraphs.length) return;

    var idx = (typeof startIdx === 'number' && !isNaN(startIdx)) ? startIdx : 0;
    // Ensure idx doesn't exceed paragraph range; if completed, loop back to beginning
    if (idx >= paragraphs.length || idx < 0) {
      idx = 0;
      fsState.activeParagraphIdx = 0;
    }

    var voiceSelect = $('#fsVoice');
    var selectedVoice = voiceSelect ? voiceSelect.value : 'Zephyr';
    
    // If user explicitly chose local system voice, bypass Neural TTS
    if (selectedVoice === 'local') {
      playWithWebSpeech(startIdx);
      return;
    }

    fsState.isPlaying = true;
    updateFsPlaybackUI(true);

    if (fsState.preludeTimer) {
      clearTimeout(fsState.preludeTimer);
      fsState.preludeTimer = null;
    }
    if (fsState.outroTimer) {
      clearTimeout(fsState.outroTimer);
      fsState.outroTimer = null;
    }

    // Start ambient healing frequency immediately (2s prelude before the voice)
    var freq = $('#fsFreq') ? $('#fsFreq').value : '528';
    startFsAmbient(freq, FS_AMB_FADE_IN_SEC);
    // 逐段播放也进入逐句字幕：先显示起始段的第一句，音频真正开始后由 speakParagraph 接管时钟
    startParaScopeSync(idx, null);

    var badge = $('#fsVoiceStatusBadge');
    if (badge) {
      if (idx === 0) {
        badge.textContent = fsState.hasEverPlayedStory ? '🎵 Healing frequency & guided voice ready...' : '🎵 Immersing in healing frequency (voice guidance starting soon)...';
      } else {
        badge.textContent = '⏳ Preparing the guided voice...';
      }
      badge.style.opacity = '1';
    }

    function updateBadgeActive() {
      if (!badge) return;
      if (selectedVoice.startsWith('qwen:')) {
        var qVoice = selectedVoice.replace('qwen:', '');
        var qVoiceMap = {
          'longanlingxin': 'Lingxin (Warm empathetic · gentle healing voice)',
          'longanyuanfei': 'Yuanfei (Graceful · poised & refined voice)',
          'longanlingxi': 'Lingxi (Vivid sweet · warm friendly voice)',
          'longanxiaoxin': 'Xiaoxin (Gentle soft · natural vibrant voice)',
          'longanfengyue': 'Fengyue (Natural soothing · bright healing voice)',
          'longanhuan_v3.6': 'Huanhuan (Soft natural · clear reading voice)',
          'longjielidou_v3.6': 'Jielidou (Playful vibrant · lovely sweet voice)',
          'loongeva_v3.6': 'Eva (Elegant poised · refined gentle voice)'
        };
        var qName = qVoiceMap[qVoice] || qVoice;
        badge.textContent = '💫 Qwen 3.0 TTS · ' + qName + ' narrating...';
      } else if (selectedVoice.startsWith('voxtral:')) {
        var vtVoice = selectedVoice.replace('voxtral:', '');
        var vtVoiceMap = {
          'voice_478': 'Sheila (Warm expressive · US female)',
          'voice_447': 'Margaret (Soft natural · US female)',
          'voice_3150': 'James (Confident clear · US male)',
          'voice_485': 'Rob (Friendly grounded · US male)',
          'voice_1787': 'Mary (Gentle refined · UK female)',
          'voice_1786': 'Sky (Bright lively · UK female)',
          'voice_591': 'Fred (Calm steady · UK male)',
          'voice_3147': 'Howard (Deep warm · UK male)'
        };
        badge.textContent = '🔥 Mistral Voxtral TTS 3 · ' + (vtVoiceMap[vtVoice] || vtVoice) + ' narrating...';
      } else if (selectedVoice.startsWith('openrouter:')) {
        var orVoiceName = selectedVoice.replace('openrouter:', '');
        badge.textContent = '🌟 OpenRouter Gemini 3.1 TTS · ' + orVoiceName + ' narrating...';
      } else if (selectedVoice === 'Zephyr') {
        badge.textContent = '✨ Zephyr · ethereal crystal-clear voice (AI neural native) narrating...';
      } else if (selectedVoice === 'Kore') {
        badge.textContent = '💚 Kore · gentle soothing voice (AI neural native) narrating...';
      } else if (selectedVoice === 'Aoede') {
        badge.textContent = '🎵 Aoede · lyrical expressive voice (AI neural native) narrating...';
      } else if (selectedVoice === 'Puck') {
        badge.textContent = '🌿 Puck · warm serene male voice (AI neural native) narrating...';
      } else if (selectedVoice === 'Charon') {
        badge.textContent = '🌌 Charon · deep magnetic male voice (AI neural native) narrating...';
      } else if (selectedVoice === 'Fenrir') {
        badge.textContent = '⚡ Fenrir · confident empowering male voice (AI neural native) narrating...';
      } else if (selectedVoice.startsWith('af_') || selectedVoice.startsWith('bf_')) {
        badge.textContent = '🎙️ Native female voice narrating...';
      } else if (selectedVoice.startsWith('zf_') || selectedVoice.indexOf('kokoro') !== -1) {
        badge.textContent = '🎀 Soft Mandarin voice (Kokoro 82M) narrating...';
      } else if (selectedVoice.indexOf('fish-audio') !== -1) {
        var faLabel = selectedVoice.replace('fish-audio:', '').replace('fish-audio/', '');
        badge.textContent = '🐟 Fish Audio · ' + faLabel + ' narrating...';
      } else if (selectedVoice.length >= 15) {
        badge.textContent = '🌟 Custom lifelike voice narrating...';
      } else {
        badge.textContent = '✨ AI neural multimodal narration...';
      }
      badge.style.opacity = '1';
    }

    async function speakParagraph(pIdx) {
      if (pIdx >= paragraphs.length || !fsState.isPlaying) {
        // Voice ended: keep ambient playing for 3 more seconds before stopping
        if (badge) badge.textContent = '✨ Guidance complete · resting in the healing afterglow (3s)...';
        fsState.outroTimer = setTimeout(function () {
          if (!fsState.isPlaying) return;
          stopFsAmbient(false);
          updateFsPlaybackUI(false);
          if (badge) badge.textContent = '✨ Narration complete';
        }, 3000);
        return;
      }

      highlightParagraph(pIdx);
      var text = paragraphs[pIdx];
      var mood = $('#fsMood') ? $('#fsMood').value : 'calm';

      // Pipeline strictly the single next paragraph while current one is speaking
      if (pIdx + 1 < paragraphs.length) {
        fetchParagraphAudio(paragraphs[pIdx + 1], selectedVoice, mood).catch(function () {});
      }

      var audioBuf = null;
      try {
        audioBuf = await fetchParagraphAudio(text, selectedVoice, mood);
      } catch (err) {
        console.warn('Paragraph audio fetch caught error:', err);
      }

      if (!fsState.isPlaying) return;

      if (!audioBuf) {
        // Fallback to Web Speech if network fails or model busy
        if (badge) badge.textContent = '📱 Switched to smart natural voice';
        playWithWebSpeech(pIdx);
        return;
      }

      getFsAudioContext();
      await ensureFsAudioRunning();

      var source = fsState.audioCtx.createBufferSource();
      source.buffer = audioBuf;

      // Master Voice Gain
      var voiceGain = fsState.audioCtx.createGain();
      var voiceVolVal = parseFloat($('#fsVoiceVol') ? $('#fsVoiceVol').value : 1.0);
      if (isNaN(voiceVolVal) || voiceVolVal < 0) voiceVolVal = 1.0;
      voiceGain.gain.setValueAtTime(voiceVolVal, fsState.audioCtx.currentTime);
      fsState.voiceGainNode = voiceGain;

      var speedVal = parseFloat($('#fsSpeed') ? $('#fsSpeed').value : 0.95);
      source.playbackRate.value = speedVal;

      source.connect(voiceGain);
      voiceGain.connect(fsState.audioCtx.destination);

      fsState.currentAudioSource = source;

      // Ensure ambient is running
      startFsAmbient(freq, FS_AMB_FADE_IN_SEC);
      updateBadgeActive();

      source.onended = function () {
        if (!fsState.isPlaying) return;

        // 如果已经是最后一段，人声结束，背景音再延续播放 3 秒后优雅归寂
        if (pIdx + 1 >= paragraphs.length) {
          fsState.activeParagraphIdx = 0; // 【核心修复】立刻重置回第0段，保证再次点击播放时必定从头诵读人声
          if (badge) badge.textContent = '✨ Guidance complete · resting in the healing afterglow (3s)...';
          fsState.outroTimer = setTimeout(function () {
            if (!fsState.isPlaying) return;
            stopFsAmbient(false);
            updateFsPlaybackUI(false);
            fsState.activeParagraphIdx = 0;
            if (badge) badge.textContent = '✨ Narration complete (click to replay)';
          }, 3000);
          return;
        }

        fsState.activeParagraphIdx = pIdx + 1;

        // 段落之间呼吸式自然衔接
        setTimeout(function () {
          if (fsState.isPlaying) speakParagraph(pIdx + 1);
        }, 500);
      };

      var paraStartAt = fsState.audioCtx.currentTime;
      startParaScopeSync(pIdx, function () {
        return { elapsed: Math.max(0, (fsState.audioCtx.currentTime - paraStartAt) * speedVal), duration: audioBuf.duration };
      });

      source.start(0);
    }

    // Prefetch paragraph 0 immediately
    var moodInit = $('#fsMood') ? $('#fsMood').value : 'calm';
    fetchParagraphAudio(paragraphs[idx], selectedVoice, moodInit).catch(function () {});

    if (idx === 0) {
      // 背景音先响 2 秒，再进人声（首次与重播一致）
      var preludeDelay = FS_AMB_PRELUDE_MS;
      fsState.hasEverPlayedStory = true;
      fsState.preludeTimer = setTimeout(function () {
        if (fsState.isPlaying) {
          speakParagraph(0);
        }
      }, preludeDelay);
    } else {
      speakParagraph(idx);
    }
  }

  // Play narration using Web Speech synthesis with gentle cadence (Fallback)
  function playWithWebSpeech(startIdx) {
    if (!('speechSynthesis' in window)) {
      alert('Your browser doesn\'t support speech synthesis, but you can calmly read the manifestation story above.');
      return;
    }

    window.speechSynthesis.cancel();
    var idx = startIdx || 0;
    var paragraphs = fsState.paragraphs;
    if (!paragraphs || !paragraphs.length) return;

    if (fsState.preludeTimer) {
      clearTimeout(fsState.preludeTimer);
      fsState.preludeTimer = null;
    }
    if (fsState.outroTimer) {
      clearTimeout(fsState.outroTimer);
      fsState.outroTimer = null;
    }

    fsState.isPlaying = true;
    updateFsPlaybackUI(true);

    var freq = $('#fsFreq') ? $('#fsFreq').value : '528';
    startFsAmbient(freq, FS_AMB_FADE_IN_SEC);

    var badge = $('#fsVoiceStatusBadge');
    if (badge) {
      if (idx === 0) {
        badge.textContent = '🎵 Immersing in healing frequency (voice guidance in 2s)...';
      } else {
        badge.textContent = '📱 Natural voice guidance...';
      }
      badge.style.opacity = '1';
    }

    var speed = parseFloat($('#fsSpeed') ? $('#fsSpeed').value : 0.95);
    var isZh = /[\u4e00-\u9fa5]/.test(paragraphs.join(' '));
    var voice = pickNaturalVoice(isZh);

    function speakNext() {
      if (idx >= paragraphs.length || !fsState.isPlaying) {
        if (badge) badge.textContent = '✨ Guidance complete · resting in the healing afterglow (3s)...';
        fsState.outroTimer = setTimeout(function () {
          if (!fsState.isPlaying) return;
          stopFsAmbient(false);
          updateFsPlaybackUI(false);
          if (badge) badge.textContent = '✨ Narration complete';
        }, 3000);
        return;
      }

      highlightParagraph(idx);
      // 本地系统语音没有音频时钟：按字数估算朗读时长推进逐句字幕
      var wsStart = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      var wsEst = estimateSpeechDuration(paragraphs[idx], speed);
      startParaScopeSync(idx, function () {
        var now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        return { elapsed: Math.max(0, (now - wsStart) / 1000), duration: wsEst };
      });
      var text = paragraphs[idx];
      var u = new SpeechSynthesisUtterance(text);
      u.rate = speed;
      u.pitch = 0.96; // Warm & grounded pitch
      if (voice) u.voice = voice;

      u.onstart = function () {
        if (badge) badge.textContent = '📱 Natural voice narration...';
      };

      u.onend = function () {
        idx++;
        if (idx >= paragraphs.length) {
          fsState.activeParagraphIdx = 0; // 重置归零
          if (badge) badge.textContent = '✨ Guidance complete · resting in the healing afterglow (3s)...';
          fsState.outroTimer = setTimeout(function () {
            if (!fsState.isPlaying) return;
            stopFsAmbient(false);
            updateFsPlaybackUI(false);
            fsState.activeParagraphIdx = 0;
            if (badge) badge.textContent = '✨ Narration complete (click to replay)';
          }, 3000);
          return;
        }
        fsState.activeParagraphIdx = idx;
        // Gentle breath pause between paragraphs
        setTimeout(function () {
          if (fsState.isPlaying) speakNext();
        }, 600);
      };

      u.onerror = function () {
        idx++;
        if (fsState.isPlaying) speakNext();
      };

      fsState.currentUtterance = u;
      window.speechSynthesis.speak(u);
    }

    if (idx === 0) {
      var delayMs = FS_AMB_PRELUDE_MS;
      fsState.hasEverPlayedStory = true;
      fsState.preludeTimer = setTimeout(function () {
        if (fsState.isPlaying) {
          speakNext();
        }
      }, delayMs);
    } else {
      speakNext();
    }
  }

  // Start / Resume Playback
  function playFsManifestation(fromBeginning) {
    if (!fsState.storyData) return;
    if (fromBeginning) fsState.resumeFrac = 0;

    // 在用户点击的同一瞬间解锁音频引擎（iOS 必须），避免后续异步起播被挂起
    unlockFsAudio();

    // 已保存的整段录音：再点大播放按钮时直接重播这份音频，
    // 不再用当前选中的 TTS 模型按段落重新生成（避免重复扣费）。
    var curVoice = $('#fsVoice') ? $('#fsVoice').value : '';
    var wholeKey = fsState.wholeStoryKey || fsState.lrKey;
    if (fsState.wholeStoryBuf && wholeKey && fsState.activeParagraphIdx === 0 && fsState.wholeStoryVoice === curVoice) {
      if (fsState.audioCtx && fsState.audioCtx.state === 'suspended') {
        fsState.audioCtx.resume().catch(function () {});
      }
      playWholeStory(fsState.wholeStoryBuf, wholeKey);
      return;
    }

    // Per-paragraph TTS playback is not tied to a saved voice entry
    fsState.playingKey = null;

    var totalParagraphs = (fsState.paragraphs && fsState.paragraphs.length) || 1;
    // 如果显式要求从头开始，或者已播完所有段落，必定归零重头开始
    if (fromBeginning || fsState.activeParagraphIdx >= totalParagraphs || fsState.activeParagraphIdx < 0) {
      fsState.activeParagraphIdx = 0;
    }

    if (fsState.audioCtx && fsState.audioCtx.state === 'suspended') {
      fsState.audioCtx.resume();
    }

    if (window.speechSynthesis && window.speechSynthesis.paused && !fromBeginning) {
      window.speechSynthesis.resume();
      var freq = $('#fsFreq') ? $('#fsFreq').value : '528';
      startFsAmbient(freq, 0.8);
      updateFsPlaybackUI(true);
      return;
    }

    playWithGeminiTTS(fsState.activeParagraphIdx);
  }

  function pauseFsManifestation() {
    var wasBg = fsState.bgAudioMode;
    if (fsState.wholeStoryBuf || fsState.bgAudioMode) {
      var fracNow = getStoryFractionNow();
      if (fracNow != null) fsState.resumeFrac = fracNow;
    }
    fsState.isPlaying = false;
    stopBgPlayback();
    if (wasBg) setBgMediaSession('', 'paused');
    if (fsState.preludeTimer) {
      clearTimeout(fsState.preludeTimer);
      fsState.preludeTimer = null;
    }
    if (fsState.outroTimer) {
      clearTimeout(fsState.outroTimer);
      fsState.outroTimer = null;
    }
    if (fsState.currentAudioSource) {
      try { fsState.currentAudioSource.onended = null; fsState.currentAudioSource.stop(); } catch (e) {}
      fsState.currentAudioSource = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.pause();
    }
    // 暂停时背景音也做渐出，不要硬切
    stopFsAmbient(false);
    updateFsPlaybackUI(false);
  }

  function stopFutureAudio() {
    var wasBg = fsState.bgAudioMode;
    fsState.isPlaying = false;
    fsState.activeParagraphIdx = 0;
    fsState.resumeFrac = 0;
    fsState.seekDragging = false;
    stopBgPlayback();
    if (wasBg) setBgMediaSession('', 'none');
    if (fsState.preludeTimer) {
      clearTimeout(fsState.preludeTimer);
      fsState.preludeTimer = null;
    }
    if (fsState.outroTimer) {
      clearTimeout(fsState.outroTimer);
      fsState.outroTimer = null;
    }
    if (fsState.currentAudioSource) {
      try { fsState.currentAudioSource.onended = null; fsState.currentAudioSource.stop(); } catch (e) {}
      fsState.currentAudioSource = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    stopFsAmbient(true);
    updateFsPlaybackUI(false);
  }

  // Render Story into UI
  function renderFsStoryUI(data) {
    fsState.storyData = data;
    $('#fsSceneTitle').textContent = data.title || '✨ Realm of Present Reality';
    $('#fsAffirmBadge').textContent = data.affirmation || 'I am fully resting in abundance and peace';
    $('#fsAnchorDesc').textContent = data.sensoryAnchor || 'Gently rest your hand on your heart, feel its warm steady beat, and smile at yourself.';

    var rawStory = data.story || '';
    // journey 一次生成时，段落由服务端切好并与之逐段音频一一对应，直接沿用
    var paragraphs = (data.paragraphs && data.paragraphs.length)
      ? data.paragraphs.slice()
      : rawStory.split(/\n+/).map(function (p) { return p.trim(); }).filter(Boolean);
    if (!paragraphs.length) paragraphs = [rawStory];
    fsState.paragraphs = paragraphs;

    var storyBody = $('#fsStoryBody');
    storyBody.innerHTML = '';
    paragraphs.forEach(function (pText, i) {
      var pEl = document.createElement('p');
      pEl.className = 'fs-story-p';
      pEl.textContent = pText;
      pEl.addEventListener('click', function () {
        // 整篇一次合成模式：无法定位到某段，点击任意段落 = 从头重播（兼容旧逐段模式）
        if (fsState.pendingWholeBuf || fsState.wholeStoryBuf) {
          fsState.activeParagraphIdx = 0;
          playFsManifestation(true);
        } else {
          fsState.activeParagraphIdx = i;
          playFsManifestation(false);
        }
      });
      storyBody.appendChild(pEl);
    });

    $('#fsLoading').classList.add('hidden');
    resetFsGenProgress();
    $('#fsPlayer').classList.remove('hidden');
    fsState.generating = false;
    setFsGenerateBusy(false);
    setFsControlsEnabled(true);

    // Auto-scroll into view smoothly
    $('#fsPlayer').scrollIntoView({ behavior: 'smooth', block: 'start' });

    // Whole-story voice cache (Living Reality): if a single file already exists in Supabase
    // Storage for this desire+voice+mood (i.e. a voice the user saved before), play it
    // directly (no per-paragraph TTS calls => saves generation cost).
    var voiceSelect = $('#fsVoice') ? $('#fsVoice').value : 'Zephyr';
    var moodC = $('#fsMood') ? $('#fsMood').value : 'calm';
    var fsKey = lrHash((data.title || '') + '|' + (data.story || '') + '|' + voiceSelect + '|' + moodC);
    fsState.lrKey = fsKey;
    updateSaveButtonState();

    // Usage log: record the generation only. The audio WAV is stored in Supabase Storage
    // exclusively when the user saves the voice to My Voices.
    recordStoryGeneration();

    fetchVoiceSession(fsKey, getFsAudioCtx()).then(function (r) {
      // 优先用 Storage 里已保存的整篇（不重复扣费），否则用本次生成的整篇 buffer
      var wholeBuf = (r && r.buf) || fsState.pendingWholeBuf;
      if (wholeBuf && fsState.paragraphs && fsState.paragraphs.length) {
        playWholeStory(wholeBuf, fsKey);
      } else {
        playFsManifestation(true);
      }
    }).catch(function () {
      if (fsState.pendingWholeBuf && fsState.paragraphs && fsState.paragraphs.length) {
        playWholeStory(fsState.pendingWholeBuf, fsKey);
      } else {
        playFsManifestation(true);
      }
    });
  }

  // Play a single recorded whole-story audio buffer (from cache), then upload-can
  function playWholeStory(buf, fsKey, startFracArg) {
    unlockFsAudio();
    var freq = $('#fsFreq') ? $('#fsFreq').value : '528';
    var startFrac = (typeof startFracArg === 'number') ? startFracArg : (fsState.resumeFrac || 0);
    if (!(startFrac >= 0) || startFrac >= 1) startFrac = 0;
    // 记住这份整段录音，供后续大播放按钮直接重播
    fsState.wholeStoryBuf = buf || null;
    fsState.wholeStoryKey = fsKey || null;
    fsState.wholeStoryVoice = $('#fsVoice') ? $('#fsVoice').value : '';
    // 顺手存进本机缓存：以后在这台手机上播放这支语音无需再下载
    cacheWholeStoryBuffer(buf, fsKey || fsState.lrKey);
    // 同一时间只留一个音源：先停掉上一轮（含后台媒体元素），避免叠音/旧定时器回写 UI
    stopBgPlayback();
    if (fsState.currentAudioSource) {
      try { fsState.currentAudioSource.stop(); } catch (e) {}
      fsState.currentAudioSource = null;
    }
    if (fsState.outroTimer) { clearTimeout(fsState.outroTimer); fsState.outroTimer = null; }
    startFsAmbient(freq, FS_AMB_FADE_IN_SEC);
    fsState.isPlaying = true;
    fsState.playingKey = fsKey || null;
    fsState.resumeFrac = startFrac;
    fsState.seekDragging = false;
    updateFsPlaybackUI(true);
    updateSeekUI(startFrac, storyDurationSec(), true);
    // 进入逐句同步模式：播放期间只显示当前一句，随音频进度自动切换
    var allSegs = ensureSyncSegments();
    if (allSegs.length) {
      startStorySync({ first: 0, last: allSegs.length - 1, clock: bgStoryClock });
    }

    getFsAudioCtx();

    var voiceVolVal = parseFloat($('#fsVoiceVol') ? $('#fsVoiceVol').value : 1.0);
    if (isNaN(voiceVolVal) || voiceVolVal < 0) voiceVolVal = 1.0;
    var speedVal = parseFloat($('#fsSpeed') ? $('#fsSpeed').value : 0.95);
    if (isNaN(speedVal) || speedVal <= 0) speedVal = 0.95;

    // 首选：<audio> 媒体元素播放整段录音 → iPhone 切到别的 App / 锁屏后也能继续听
    if (playWholeStoryBg(buf, voiceVolVal, speedVal, startFrac)) return;
    // 兜底：沿用原来的 Web Audio 播放（前台可听；后台会被 iOS 挂起）
    playWholeStoryWebAudio(buf, voiceVolVal, speedVal, startFrac);
  }

  // 把整段录音编码成 WAV blob，交给 <audio> 播放。
  // 返回 true 表示已发起媒体播放；若被自动播放策略拦下，promise 会回退 Web Audio。
  function playWholeStoryBg(buf, voiceVolVal, speedVal, startFrac) {
    try {
      if (typeof Audio === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL || typeof Blob === 'undefined') return false;
      claimPlaybackAudioSession();
      var a = ensureBgAudioEl();
      if (!a) return false;
      a.preload = 'auto';
      try { a.setAttribute('playsinline', ''); } catch (e) {}
      if (fsState.bgResumeTimer) {
        clearTimeout(fsState.bgResumeTimer);
        fsState.bgResumeTimer = null;
      }
      fsState.bgResuming = false;
      fsState.bgResumeTries = 0;
      var startFracSafe = (typeof startFrac === 'number' && startFrac > 0 && startFrac < 1) ? startFrac : 0;
      // 作废进行中的静音解锁尝试：接下来换正式音源
      fsState.bgUnlockTry = (fsState.bgUnlockTry || 0) + 1;
      fsState.bgUnlockPending = false;

      // 同一份缓冲 + 同一音量 → 复用上次的 blob 地址；音量/内容变了才重新编码
      var url;
      if (fsState.bgCacheBuf === buf && fsState.bgCacheGain === voiceVolVal && fsState.bgCacheUrl) {
        url = fsState.bgCacheUrl;
      } else {
        var blob = audioBufferToWav(buf, voiceVolVal);
        url = URL.createObjectURL(blob);
        var oldUrl = fsState.bgCacheUrl;
        fsState.bgCacheBuf = buf;
        fsState.bgCacheGain = voiceVolVal;
        fsState.bgCacheUrl = url;
        if (oldUrl) {
          setTimeout(function () { try { URL.revokeObjectURL(oldUrl); } catch (e) {} }, 15000);
        }
      }

      var token = (fsState.bgToken = (fsState.bgToken || 0) + 1);
      fsState.bgAudioMode = true;
      try { a.pause(); } catch (e) {}
      a.src = url;
      try { a.playbackRate = speedVal; } catch (e) {}
      try { a.preservesPitch = true; a.mozPreservesPitch = true; a.webkitPreservesPitch = true; } catch (e) {}

      // 从暂停位置续播 / 指定位置起播：等音频元数据就绪后把播放头拨到目标位置
      if (startFracSafe > 0) {
        var posApplied = false;
        var applyStartPos = function () {
          if (posApplied || token !== fsState.bgToken) return;
          try {
            var dur = a.duration;
            if (isFinite(dur) && dur > 0) {
              a.currentTime = Math.min(Math.max(0, dur - 0.08), startFracSafe * dur);
              posApplied = true;
            }
          } catch (e) {}
        };
        var onMetaForSeek = function () {
          a.removeEventListener('loadedmetadata', onMetaForSeek);
          applyStartPos();
        };
        a.addEventListener('loadedmetadata', onMetaForSeek);
        setTimeout(function () {
          a.removeEventListener('loadedmetadata', onMetaForSeek);
          applyStartPos();
        }, 700);
      }

      a.onended = function () {
        if (token !== fsState.bgToken) return;
        if (!fsState.isPlaying) return;
        fsState.bgAudioMode = false;
        fsState.isPlaying = false;
        fsState.resumeFrac = 0;
        fsState.activeParagraphIdx = 0;
        updateSvPlayingUI();
        setBgMediaSession('', 'none');
        var badge = $('#fsVoiceStatusBadge');
        if (badge) badge.textContent = '✨ Guidance complete · resting in the healing afterglow (3s)...';
        fsState.outroTimer = setTimeout(function () {
          stopFsAmbient(false);
          updateFsPlaybackUI(false);
          if (badge) badge.textContent = '✨ Narration complete (click to replay)';
        }, 3000);
      };
      // 系统打断（通知提示音/来电/Siri/耳机切换/切后台）会触发 pause：
      // 用户自己点暂停/锁屏暂停都走 stopBgPlayback（已先解绑 onpause），
      // 所以这里能进来的都是被系统暂停 → 尝试自动续播，几次都不行才同步成暂停。
      a.onpause = function () {
        if (token !== fsState.bgToken) return;
        if (!fsState.isPlaying) return;
        if (a.ended) return;
        scheduleBgResume(token);
      };

      setBgMediaSession((fsState.storyData && fsState.storyData.title) || 'Guided Voice', 'playing');
      var p = a.play();
      if (p && p.then) {
        p.then(function () {
          if (token === fsState.bgToken) fsState.bgUnlocked = true;
        }).catch(function () {
          if (token !== fsState.bgToken) return;
          // 自动播放被拦（多发生在生成结束后的自动起播）：回退 Web Audio，保证前台有声音
          fsState.bgAudioMode = false;
          setBgMediaSession('', 'none');
          playWholeStoryWebAudio(buf, voiceVolVal, speedVal, startFracSafe);
        });
      }
      return true;
    } catch (e) {
      console.warn('background audio failed, fallback Web Audio:', e);
      fsState.bgAudioMode = false;
      return false;
    }
  }

  // 原有的 Web Audio 播放（前台播放 / 后台媒体播放被拦时的兜底）
  // startFrac：0~1 起播位置（暂停续播 / 拖动进度条跳转）
  function playWholeStoryWebAudio(buf, voiceVolVal, speedVal, startFrac) {
    var ctx = getFsAudioCtx();
    if (!ctx) return;
    if (fsState.currentAudioSource) {
      try { fsState.currentAudioSource.onended = null; fsState.currentAudioSource.stop(); } catch (e) {}
      fsState.currentAudioSource = null;
    }
    var startFracSafe = (typeof startFrac === 'number' && startFrac > 0 && startFrac < 1) ? startFrac : 0;
    var offsetSec = 0;
    if (startFracSafe > 0 && buf && buf.duration > 0) {
      offsetSec = Math.min(Math.max(0, buf.duration - 0.08), startFracSafe * buf.duration);
    }
    var source = ctx.createBufferSource();
    source.buffer = buf;
    var voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(voiceVolVal, ctx.currentTime);
    fsState.voiceGainNode = voiceGain;
    source.playbackRate.value = speedVal;
    source.connect(voiceGain);
    voiceGain.connect(ctx.destination);

    fsState.currentAudioSource = source;
    // 背景音已在上面统一启动过，这里不要再启动一次：
    // 重复启动自然音会并发解码出两个音源，停止时只能停掉最后一个，剩下的会一直循环。

    source.onended = function () {
      if (!fsState.isPlaying) return;
      fsState.isPlaying = false;
      fsState.resumeFrac = 0;
      fsState.activeParagraphIdx = 0;
      updateSvPlayingUI();
      var badge = $('#fsVoiceStatusBadge');
      if (badge) badge.textContent = '✨ Guidance complete · resting in the healing afterglow (3s)...';
      fsState.outroTimer = setTimeout(function () {
        stopFsAmbient(false);
        updateFsPlaybackUI(false);
        if (badge) badge.textContent = '✨ Narration complete (click to replay)';
      }, 3000);
    };
    // 从中间续播/跳转时不再等 2 秒环境音前奏，直接开口
    var preludeSec = offsetSec > 0 ? 0 : (FS_AMB_PRELUDE_MS / 1000);
    var startAt = ctx.currentTime + preludeSec;
    source.start(startAt, offsetSec);
    // 逐句字幕时钟：按 Web Audio 播放头换算已播时长（受倍速影响）
    var waClock = function () {
      return { elapsed: Math.min(buf.duration, offsetSec + Math.max(0, (ctx.currentTime - startAt) * speedVal)), duration: buf.duration };
    };
    if (fsState.sync.active) {
      fsState.sync.clock = waClock;
    } else {
      var segs = ensureSyncSegments();
      if (segs.length) startStorySync({ first: 0, last: segs.length - 1, clock: waClock });
    }
  }

  // 空输入轻提示：按钮平时保持可点，只有点击时才拦截，并在按钮旁弹出提示（3 秒自动消失，点击可关闭）
  var inputNudgeTimer = null;
  function hideInputNudge() {
    clearTimeout(inputNudgeTimer);
    inputNudgeTimer = null;
    var n = $('#inputNudge');
    if (n) n.classList.add('hidden');
  }
  function showInputNudge(anchor, text) {
    var n = $('#inputNudge');
    if (!n || !anchor) return;
    var label = $('#inputNudgeText');
    if (label) label.textContent = text;
    n.classList.remove('hidden');
    n.style.visibility = 'hidden';
    var r = anchor.getBoundingClientRect();
    var w = n.offsetWidth;
    var h = n.offsetHeight;
    var left = r.left + r.width / 2 - w / 2;
    var top = r.top - h - 10;
    if (top < 10) top = r.bottom + 10;
    left = Math.max(10, Math.min(left, (window.innerWidth || 0) - w - 10));
    n.style.left = Math.round(left) + 'px';
    n.style.top = Math.round(top) + 'px';
    n.style.visibility = '';
    clearTimeout(inputNudgeTimer);
    inputNudgeTimer = setTimeout(hideInputNudge, 3000);
  }
  if ($('#inputNudge')) {
    $('#inputNudge').addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      hideInputNudge();
    });
    window.addEventListener('resize', hideInputNudge);
  }

  // Form Submit: Call Gemini API /api/manifest-story
  if ($('#fsForm')) {
    $('#fsForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      // Gate: browsing is free, but generating voice requires an account
      if (!requireLogin('Sign in to generate your Audio Studio guided voice ✨')) return;
      // 登录已确认，再校验输入：空输入时按钮点不亮，只在按钮旁弹轻提示
      var desire = $('#fsDesire').value.trim();
      if (!desire) {
        showInputNudge($('#fsGenerateBtn'), '✨ Please enter your goal or desire first, then press Generate.');
        $('#fsDesire').focus({ preventScroll: true });
        return;
      }

      // 生成中：按钮置灰不可点，防止重复提交、重复扣费
      if (fsState.generating) return;
      fsState.generating = true;
      setFsGenerateBusy(true);

      stopFutureAudio();
      // 新一次生成：作废上一段整段录音缓存，避免重播时放出旧音频
      fsState.wholeStoryBuf = null;
      fsState.wholeStoryKey = null;
      fsState.wholeStoryVoice = null;
      fsState.pendingWholeBuf = null;

      $('#fsPlayer').classList.add('hidden');
      $('#fsLoading').classList.remove('hidden');
      setFsControlsEnabled(false);
      startFsGenProgress();
      $('#fsLoading').scrollIntoView({ behavior: 'smooth', block: 'center' });

      var mood = $('#fsMood') ? $('#fsMood').value : 'calm';
      var name = (db.profile && db.profile.name) || '';
      var hasChinese = /[\u4e00-\u9fa5]/.test(desire);
      var detectedLanguage = hasChinese ? 'Chinese' : 'English';
      // 旅程一次生成：剧本 LLM + 全部段落 TTS 在同一个请求里完成，成本合并成一次扣费
      var journeyVoice = $('#fsVoice') ? $('#fsVoice').value : 'Zephyr';
      // 生成字数（中文按字 / 英文按词），默认 100，范围 25–500
      var journeyLength = $('#fsLength') ? Number($('#fsLength').value) : 100;

      try {
        var res = await callUnifiedApi('journey', {
          desire: desire,
          name: name,
          mood: mood,
          language: detectedLanguage,
          voiceName: journeyVoice,
          length: journeyLength,
          opId: uid()
        });

        var data = {};
        try { data = (await res.json()) || {}; } catch (e) { data = {}; }

        // 未登录 / 积分不足：拦截并给出对应入口，不再走本地兜底文案
        if (isCreditBlocked(res, data)) {
          $('#fsLoading').classList.add('hidden');
          resetFsGenProgress();
          setFsControlsEnabled(false);
          // 回到表单：解除生成中态，允许用户充值后重新生成
          fsState.generating = false;
          setFsGenerateBusy(false);
          return;
        }

        if (!res.ok || (data && data.error)) {
          throw new Error((data && data.error) || ('Server returned ' + res.status));
        }

        applyCreditUsage(data);
        // 服务端已返回全部音频：进度直接推到 92%，解码预载完再补到 100%
        stopFsGenProgress();
        setFsGenProgress(92, 'Preparing playback…');
        // 先把整段音频灌进缓存再渲染，避免渲染后立刻自动播放时缓存未就绪、又去单独调 TTS
        await preloadJourneyAudio(data, journeyVoice, mood);
        finishFsGenProgress();
        // 让 100% 短暂停留，用户能看到完成状态
        await new Promise(function (r) { setTimeout(r, 350); });
        renderFsStoryUI(data);
      } catch (err) {
        console.warn('API error, using client fallback:', err);
        resetFsGenProgress();
        fsState.generating = false;
        setFsGenerateBusy(false);
        // Instant graceful client-side fallback
        var isZh = /[\u4e00-\u9fa5]/.test(desire);
        var fallbackData = isZh ? {
          title: '心愿已成 · ' + desire.slice(0, 12),
          affirmation: '此时此刻，我已然沉浸在【' + desire + '】的真实之中，内心笃定而丰盈。',
          story: '深深吸气，感受温暖清透的气息充盈胸膛，肩膀自然沉落，身心归于宁静。\n\n抬起眼眸，“' + desire + '”已在眼前真实展开，空气中流动着从容与丰盛的质感。\n\n轻轻将手覆在心口，感受温热有力的心跳与深深的感恩——你已如愿以偿。',
          sensoryAnchor: '轻轻把右手放在心口，感受平稳温热的心跳，对自己微笑。',
          frequency: '528Hz',
          mood: mood
        } : {
          title: 'Reality Realized · ' + desire.slice(0, 15),
          affirmation: 'I am fully living in the reality of ' + desire + ', with peace and ease.',
          story: 'Take a gentle, slow breath in. Feel calm warmth filling your chest as all tension melts away into quiet stillness.\n\nLook around you. "' + desire + '" is already here, unfolding in your everyday reality with natural grace and abundance.\n\nPlace your hand gently over your heart. Feel its steady, grateful pulse and know that you have arrived.',
          sensoryAnchor: 'Place your hand over your heart, feel its steady warmth, and smile.',
          frequency: '528Hz',
          mood: mood
        };
        renderFsStoryUI(fallbackData);
      }
    });
  }

  // Play / Pause Click Handlers
  // Enable/disable the action buttons until a guided voice exists
  function setFsGenerateBusy(busy) {
    var btn = $('#fsGenerateBtn');
    if (!btn) return;
    btn.disabled = !!busy;
    btn.setAttribute('aria-busy', busy ? 'true' : 'false');
  }

  // ── 生成进度：journey 是一次请求，没有真实进度回调，
  //    这里按已用时间平滑逼近上限（90%），拿到结果后再补到 100%。 ──
  var fsGenProg = { timer: null, value: 0, t0: 0 };
  function setFsGenProgress(pct, stageText) {
    var p = Math.max(0, Math.min(100, pct));
    var fill = $('#fsLoadingFill');
    var pctEl = $('#fsLoadingPct');
    var stage = $('#fsLoadingStage');
    if (fill) fill.style.width = p + '%';
    if (pctEl) pctEl.textContent = Math.round(p) + '%';
    if (stage && stageText) stage.textContent = stageText;
  }
  function stopFsGenProgress() {
    if (fsGenProg.timer) { clearInterval(fsGenProg.timer); fsGenProg.timer = null; }
  }
  function resetFsGenProgress() {
    stopFsGenProgress();
    fsGenProg.value = 0;
    setFsGenProgress(0, 'Composing your scene…');
  }
  function finishFsGenProgress() {
    stopFsGenProgress();
    fsGenProg.value = 100;
    setFsGenProgress(100, 'Ready ✨ Opening your journey…');
  }
  function startFsGenProgress() {
    stopFsGenProgress();
    fsGenProg.t0 = Date.now();
    fsGenProg.value = 4;
    setFsGenProgress(4, 'Composing your scene…');
    fsGenProg.timer = setInterval(function () {
      var sec = (Date.now() - fsGenProg.t0) / 1000;
      var cap = sec < 4 ? 38 : sec < 10 ? 60 : sec < 20 ? 80 : 90;
      fsGenProg.value = Math.min(cap, fsGenProg.value + Math.max(0.5, (cap - fsGenProg.value) * 0.07));
      var stage = sec < 3 ? 'Composing your scene…'
        : sec < 8 ? 'Writing your guided journey…'
        : sec < 15 ? 'Recording the narration…'
        : sec < 24 ? 'Adding ambient atmosphere…'
        : 'Almost there — final touches…';
      setFsGenProgress(fsGenProg.value, stage);
    }, 250);
  }
  function setFsControlsEnabled(on) {
    ['fsPlayBtn', 'fsSaveVoice', 'fsNewDesire'].forEach(function (id) {
      var b = $('#' + id);
      if (b) b.disabled = !on;
    });
    if (on) updateSaveButtonState();
  }
  if ($('#fsPlayBtn')) {
    $('#fsPlayBtn').addEventListener('click', function () {
      if (fsState.isPlaying) pauseFsManifestation();
      else playFsManifestation(false);
    });
  }

  if ($('#fsOrbPlay')) {
    $('#fsOrbPlay').addEventListener('click', function () {
      if (fsState.isPlaying) pauseFsManifestation();
      else playFsManifestation(false);
    });
  }

  // Return to Form
  if ($('#fsNewDesire')) {
    $('#fsNewDesire').addEventListener('click', function () {
      stopFutureAudio();
      $('#fsPlayer').classList.add('hidden');
      setFsControlsEnabled(false);
      $('#fsDesire').focus();
      $('#fsForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  // Voice Audition Laboratory (调试选拔实验室)
  // 生成字数滑块：实时更新右侧数值显示
  if ($('#fsLength')) {
    $('#fsLength').addEventListener('input', function () {
      if ($('#fsLengthVal')) $('#fsLengthVal').textContent = $('#fsLength').value;
    });
  }

  if ($('#fsVoice')) {
    $('#fsVoice').addEventListener('change', function () {
      var val = $('#fsVoice').value;
      fsState.activeParagraphIdx = 0;
      // If currently playing, smoothly transition to new voice from beginning
      if (fsState.isPlaying) {
        pauseFsManifestation();
        setTimeout(function () {
          playFsManifestation(true);
        }, 150);
      }
    });
  }





  /* ═══════ Cosmic Meditation ═══════ */
  var medState = { min: 5, left: 300, timer: null, breathTimer: null, running: false };
  $$('.dur-chip').forEach(function (c) {
    c.addEventListener('click', function () {
      if (medState.running) return;
      medState.min = parseInt(c.dataset.min, 10);
      medState.left = medState.min * 60;
      $$('.dur-chip').forEach(function (x) { x.classList.toggle('active', x === c); });
      renderMedTime();
    });
  });
  function renderMedTime() {
    var m = Math.floor(medState.left / 60), s = medState.left % 60;
    $('#medTimer').textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }
  function breathLoop() {
    var circle = $('#breathCircle'), txt = $('#breathText');
    var phases = [
      { label: 'Breathe in', cls: 'inhale', dur: 4000 },
      { label: 'Hold', cls: 'inhale', dur: 4000 },
      { label: 'Release', cls: 'exhale', dur: 6000 }
    ];
    var i = 0;
    function next() {
      if (!medState.running) return;
      var p = phases[i % phases.length];
      txt.textContent = p.label;
      circle.className = 'breath-circle ' + p.cls;
      medState.breathTimer = setTimeout(next, p.dur);
      i++;
    }
    next();
  }
  $('#medStart').addEventListener('click', function () {
    if (medState.running) { stopMed(false); return; }
    medState.running = true;
    medState.left = medState.min * 60;
    $('#medStart').textContent = 'End Journey ✦';
    renderMedTime();
    breathLoop();
    medState.timer = setInterval(function () {
      medState.left--;
      renderMedTime();
      if (medState.left <= 0) stopMed(true);
    }, 1000);
  });
  function stopMed(completed) {
    clearInterval(medState.timer);
    clearTimeout(medState.breathTimer);
    medState.running = false;
    var doneMin = completed ? medState.min : Math.round((medState.min * 60 - medState.left) / 60);
    if (doneMin > 0) { db.meditationMin += doneMin; markActive(); save(); }
    medState.left = medState.min * 60;
    $('#medStart').textContent = 'Begin Journey ✦';
    $('#breathText').textContent = completed ? '✦ Complete' : 'Ready';
    $('#breathCircle').className = 'breath-circle';
    renderMedTime(); renderToday();
    if (completed) setTimeout(function () { $('#breathText').textContent = 'Ready'; }, 3000);
  }

  /* ═══════ Onboarding Quiz ═══════ */
  var qStep = 1;
  function setQuizStep(n) {
    qStep = n;
    $$('.quiz-step').forEach(function (s) { s.classList.toggle('hidden', parseInt(s.dataset.step, 10) !== n); });
    $$('.qdot').forEach(function (d, i) { d.classList.toggle('active', i === n - 1); });
  }
  function showQuiz() { $('#quizModal').classList.remove('hidden'); setQuizStep(1); }
  function maybeShowQuiz() { if (!db.profile || !db.profile.name) { if (!db.quizSkipped) showQuiz(); } }
  $('#qSkip').addEventListener('click', function () {
    db.quizSkipped = true; save();
    $('#quizModal').classList.add('hidden');
  });
  $$('.q-next').forEach(function (b) {
    b.addEventListener('click', function () { setQuizStep(Math.min(3, qStep + 1)); });
  });
  $$('#qCats .chip').forEach(function (c) {
    c.addEventListener('click', function () {
      $$('#qCats .chip').forEach(function (x) { x.classList.remove('active'); });
      c.classList.add('active');
      db.profile = db.profile || {}; db.profile.area = c.dataset.cat;
    });
  });
  $('#qFinish').addEventListener('click', function () {
    db.profile = db.profile || {};
    db.profile.name = $('#qName').value.trim();
    db.profile.desire = $('#qDesire').value.trim();
    save();
    $('#quizModal').classList.add('hidden');
    renderProfile();
    renderToday();
    persistProfile();
  });

  /* ═══════ My Profile ═══════ */
  // Lightweight Supabase client (auth + row gateway) via fetch — no external dep.
  var ACCT_KEY = 'luminara_profile_v1';
  function supabaseCfg() {
    return {
      url: (window.SUPABASE_URL || (window.LUMINARA_CONFIG && window.LUMINARA_CONFIG.SUPABASE_URL) || localStorage.getItem('luminara_supabase_url') || '').replace(/\/+$/, ''),
      key: window.SUPABASE_ANON_KEY || (window.LUMINARA_CONFIG && window.LUMINARA_CONFIG.SUPABASE_ANON_KEY) || localStorage.getItem('luminara_supabase_anon_key') || ''
    };
  }
  function savedSession() {
    try { var raw = localStorage.getItem('luminara_session'); if (raw) { var s = JSON.parse(raw); if (s && s.access_token) return s; } } catch (e) {}
    return null;
  }
  // Silent token refresh: exchange refresh_token for a fresh access_token.
  // Rotation is enabled on this project, so the response carries a NEW refresh_token
  // which must be persisted — setSession stores the whole response.
  var _refreshInFlight = null;
  async function refreshSession() {
    var s = savedSession(), cfg = supabaseCfg();
    if (!s || !s.refresh_token || !cfg.url || !cfg.key) return null;
    if (_refreshInFlight) return await _refreshInFlight;
    _refreshInFlight = (async function () {
      try {
        var res = await fetch(cfg.url + '/auth/v1/token?grant_type=refresh_token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': cfg.key },
          body: JSON.stringify({ refresh_token: s.refresh_token })
        });
        if (!res.ok) { setSession(null); refreshAccount(); return null; }
        var d = await res.json();
        if (!d || !d.access_token) { setSession(null); refreshAccount(); return null; }
        setSession(d);
        return d;
      } catch (e) { return null; }
      finally { _refreshInFlight = null; }
    })();
    return await _refreshInFlight;
  }
  // Supabase request that transparently refreshes an expired token once and retries.
  async function sbFetch(path, options) {
    var cfg = supabaseCfg(), s = savedSession(), opts = options || {};
    if (!cfg.url) return new Response('', { status: 500 });
    function withAuth(token) {
      var h = Object.assign({}, opts.headers || {});
      if (cfg.key) h['apikey'] = cfg.key;
      if (token) h['Authorization'] = 'Bearer ' + token;
      return Object.assign({}, opts, { headers: h });
    }
    var res = await fetch(cfg.url + path, withAuth(s && s.access_token));
    if (res.status === 401) {
      var fresh = await refreshSession();
      if (fresh && fresh.access_token) res = await fetch(cfg.url + path, withAuth(fresh.access_token));
    }
    return res;
  }

  /* ═══════ Sign-in gate (browse freely, login only when using a feature) ═══════ */
  var loginModal = $('#loginModal');
  function lmMsg(str) {
    var m = $('#lmMsg');
    if (m) { m.textContent = str || ''; m.classList.toggle('hidden', !str); }
  }
  function openLoginModal(intro) {
    if (!loginModal) return;
    if (intro && $('#lmIntro')) $('#lmIntro').textContent = intro;
    // 每次打开都要求重新勾选年龄确认，避免"默认已同意"
    var ageBox = $('#lmAge16');
    if (ageBox) ageBox.checked = false;
    lmMsg('');
    loginModal.classList.remove('hidden');
  }
  function closeLoginModal() {
    if (!loginModal) return;
    loginModal.classList.add('hidden');
    lmMsg('');
  }
  function requireLogin(intro) {
    if (savedSession()) return true;
    openLoginModal(intro);
    return false;
  }
  if ($('#lmClose')) $('#lmClose').addEventListener('click', closeLoginModal);
  if (loginModal) loginModal.addEventListener('click', function (e) { if (e.target === loginModal) closeLoginModal(); });

  /* ═══════ 年龄门槛（16+）：注册必勾选；Google 登录 / 老账号首次进入补确认一次 ═══════ */
  // 依据：欧盟默认 16 岁、美国 COPPA 13 岁 → 统一取 16+ 可同时满足两边。
  // 同意结果写入 auth 用户元数据（age_ok / age_ok_at / terms_version），可作为留痕。
  var AGE_TERMS_VERSION = '2026-10-26';
  function ageGatePassed(s) {
    var meta = (s && s.user && s.user.user_metadata) || null;
    return !!(meta && meta.age_ok === true);
  }
  function agMsg(str) {
    var m = $('#agMsg');
    if (m) { m.textContent = str || ''; m.classList.toggle('hidden', !str); }
  }
  function showAgeGate() {
    var m = $('#ageGateModal');
    if (!m) return;
    var box = $('#agCheck');
    if (box) box.checked = false;
    agMsg('');
    m.classList.remove('hidden');
  }
  function hideAgeGate() {
    var m = $('#ageGateModal');
    if (m) m.classList.add('hidden');
  }
  // 把确认结果写回账号元数据；失败时保留弹窗，避免"看起来同意了但没记录"
  async function persistAgeConsent() {
    var s = savedSession(), cfg = supabaseCfg();
    if (!s || !cfg.url || !cfg.key || !s.access_token) return false;
    try {
      var res = await fetch(cfg.url + '/auth/v1/user', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'apikey': cfg.key, 'Authorization': 'Bearer ' + s.access_token },
        body: JSON.stringify({ data: { age_ok: true, age_ok_at: new Date().toISOString(), terms_version: AGE_TERMS_VERSION } })
      });
      if (!res.ok) return false;
      var u = await res.json();
      s.user = u;
      setSession(s);
      return true;
    } catch (e) { console.warn('age consent:', e); return false; }
  }
  function enforceAgeGate(s) {
    if (s && !ageGatePassed(s)) showAgeGate();
  }
  if ($('#agConfirm')) $('#agConfirm').addEventListener('click', async function () {
    var box = $('#agCheck'), btn = $('#agConfirm');
    if (!box || !box.checked) { agMsg('Please confirm you are 16 or older to continue.'); return; }
    btn.disabled = true;
    btn.textContent = 'Saving…';
    var ok = await persistAgeConsent();
    btn.disabled = false;
    btn.textContent = 'Continue';
    if (!ok) { agMsg('Could not save. Check your connection and try again.'); return; }
    hideAgeGate();
    toastNotify('Welcome ✦');
  });
  if ($('#agSignout')) $('#agSignout').addEventListener('click', function () {
    setSession(null);
    refreshAccount();
    hideAgeGate();
    toastNotify('Signed out');
  });
  var lmTogglePw = $('#lmTogglePw');
  if (lmTogglePw) lmTogglePw.addEventListener('click', function () {
    var pw = $('#lmPassword');
    if (!pw) return;
    var showing = pw.type === 'text';
    pw.type = showing ? 'password' : 'text';
    lmTogglePw.textContent = showing ? '👁' : '🙈';
    lmTogglePw.setAttribute('aria-pressed', showing ? 'false' : 'true');
    pw.focus();
  });
  if ($('#lmSignup')) $('#lmSignup').addEventListener('click', async function () {
    var email = ($('#lmEmail').value || '').trim();
    var pass = $('#lmPassword').value || '';
    var name = ($('#lmName') && $('#lmName').value || '').trim() || (db.profile && db.profile.name) || '';
    if (!email || pass.length < 8) { lmMsg('Enter a valid email and a password of at least 8 characters.'); return; }
    if (!$('#lmAge16') || !$('#lmAge16').checked) { lmMsg('Please confirm you are 16 or older to create an account.'); return; }
    if (name) { db.profile = db.profile || {}; db.profile.name = name; save(); renderProfile(); }
    lmMsg('Creating account…');
    try {
      var d = await requestToken('/auth/v1/signup', { email: email, password: pass, data: { name: name, age_ok: true, age_ok_at: new Date().toISOString(), terms_version: AGE_TERMS_VERSION } });
      if (d.user && d.user.identities && d.user.identities.length === 0) { lmMsg('This email is already registered. Please log in instead.'); return; }
      if (d.session && d.session.access_token) { setSession(d.session); await loadProfile(d.session); await seedProfile(d.session); }
      if (d.access_token) { closeLoginModal(); toastNotify('Signed in ✓'); }
      else { lmMsg('Check your inbox to confirm your email, then log in.'); }
      refreshAccount();
    } catch (e) { lmMsg(e.message); }
  });
  if ($('#lmLogin')) $('#lmLogin').addEventListener('click', async function () {
    var email = ($('#lmEmail').value || '').trim();
    var pass = $('#lmPassword').value || '';
    if (!email || !pass) { lmMsg('Enter your email and password.'); return; }
    lmMsg('Signing in…');
    try {
      var d = await requestToken('/auth/v1/token?grant_type=password', { email: email, password: pass });
      if (!d.access_token) throw new Error('Login failed, or email not confirmed yet.');
      setSession(d); await loadProfile(d); await seedProfile(d);
      closeLoginModal();
      toastNotify('Signed in ✓');
      refreshAccount();
      enforceAgeGate(d);
    } catch (e) { lmMsg(e.message); }
  });

  // Google 一键登录：走 Supabase 的 OAuth 授权端点（implicit flow），整页跳转到 Google，
  // 回来后 token 从 URL hash 带回来，由页面底部的 handleOAuthRedirect() 接收。
  // 同一个邮箱若之前已用密码注册过，Supabase 会关联到同一账号（需在后台开启自动关联），
  // 因此积分、订阅都不会丢。
  function signInWithGoogle() {
    var cfg = supabaseCfg();
    if (!cfg.url || !cfg.key) { lmMsg('Supabase is not configured yet.'); return; }
    // 去掉 hash / query，既避免把旧 token 回传，也方便后台把回调地址加进白名单
    var redirect = location.origin + location.pathname;
    location.href = cfg.url + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(redirect);
  }
  if ($('#lmGoogle')) $('#lmGoogle').addEventListener('click', function () {
    lmMsg('Redirecting to Google…');
    signInWithGoogle();
  });
  if ($('#acctGoogle')) $('#acctGoogle').addEventListener('click', function () {
    acctMsg('Redirecting to Google…');
    signInWithGoogle();
  });

  /* ═══════ Voice Storage (Supabase Storage) ═══════ */
  var LR_BUCKET = 'lrv-audio';
  function lrHash(str) {
    if (!str) return 'empty';
    var h = 5381, i, c;
    for (i = 0; i < str.length; i++) { c = str.charCodeAt(i); h = ((h << 5) + h) ^ c; }
    return (h >>> 0).toString(36);
  }
  // Concatenate decoded AudioBuffers into a single decoded buffer ready to encode
  function concatBuffers(list) {
    if (!list || !list.length) return null;
    var totalLen = 0, ch = list[0].numberOfChannels, sr = list[0].sampleRate, i, j;
    for (i = 0; i < list.length; i++) totalLen += list[i].length;
    var out = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(ch, totalLen, sr);
    var dest = out.createBuffer(ch, totalLen, sr);
    var t = 0;
    for (i = 0; i < list.length; i++) {
      var b = list[i];
      for (j = 0; j < ch; j++) {
        var srcData = b.getChannelData(j);
        var dstData = dest.getChannelData(j);
        for (var k = 0; k < srcData.length; k++) dstData[t + k] = srcData[k];
      }
      t += b.length;
    }
    return dest;
  }
  // Encode an AudioBuffer to a 16-bit PCM WAV Blob
  // gain（可选，默认 1）：编码时把样本按倍数缩放，用于后台播放时把人声音量滑杆的值烘进音频，
  // 上传/本机缓存不传它，输出与以前完全一致。
  function audioBufferToWav(buf, gain) {
    var g = (typeof gain === 'number' && isFinite(gain)) ? Math.max(0, Math.min(1.5, gain)) : 1;
    var ch = buf.numberOfChannels, srcSr = buf.sampleRate, srcLen = buf.length;
    // 音频引擎已改用设备默认采样率（48k/44.1k），上传/本机缓存前压回 24000Hz：
    // 文件体积与下载耗时保持和以前一致（3 分钟约 8.6MB），也兼容旧播放端。
    var sr = srcSr > 24000 ? 24000 : srcSr;
    var len = (sr === srcSr) ? srcLen : Math.max(1, Math.round(srcLen * sr / srcSr));
    var numSamples = len * ch, buffer = new ArrayBuffer(44 + numSamples * 2), view = new DataView(buffer);
    function writeString(offset, str) {
      for (var i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    }
    writeString(0, 'RIFF'); view.setUint32(4, 36 + numSamples * 2, true); writeString(8, 'WAVE');
    writeString(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
    view.setUint16(22, ch, true); view.setUint32(24, sr, true);
    view.setUint32(28, sr * ch * 2, true); view.setUint16(32, ch * 2, true); view.setUint16(34, 16, true);
    writeString(36, 'data'); view.setUint32(40, numSamples * 2, true);
    var offset = 44;
    for (var i = 0; i < ch; i++) {
      var data = buf.getChannelData(i);
      if (sr === srcSr) {
        for (var j = 0; j < len; j++) {
          var s = data[j] * g;
          s = Math.max(-1, Math.min(1, s));
          view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
          offset += 2;
        }
      } else {
        var ratio = srcSr / sr;
        for (var k = 0; k < len; k++) {
          var a = Math.floor(k * ratio), b = Math.min(srcLen, Math.floor((k + 1) * ratio));
          if (b <= a) b = a + 1;
          var sum = 0, cnt = 0;
          for (var q = a; q < b && q < srcLen; q++) { sum += data[q]; cnt++; }
          var s2 = cnt ? sum / cnt : 0;
          s2 = Math.max(-1, Math.min(1, s2 * g));
          view.setInt16(offset, s2 < 0 ? s2 * 0x8000 : s2 * 0x7FFF, true);
          offset += 2;
        }
      }
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }
  // Upload the concatenated whole-story WAV to {userId}/{key}.wav.
  // Storage is written ONLY when the user explicitly saves the voice (My Voices).
  // onProgress(text)：回报「编码中 / 上传百分比」，让保存过程有可见进度。
  async function uploadVoiceSession(childrenBufs, key, onProgress) {
    var session = savedSession(), cfg = supabaseCfg();
    if (!session || !cfg.url || !cfg.key) return false;
    try {
      var merged = concatBuffers(childrenBufs);
      if (!merged) return false;
      if (onProgress) onProgress('Encoding audio…');
      var wav = audioBufferToWav(merged);
      var uid_ = (session.user && session.user.id) || 'anon';
      var path = uid_ + '/' + key + '.wav';
      var url = cfg.url + '/storage/v1/object/' + LR_BUCKET + '/' + path;

      // fetch 无法回报上传进度，这里用 XHR 的 upload.onprogress
      function send(token) {
        return new Promise(function (resolve) {
          var xhr = new XMLHttpRequest();
          xhr.open('POST', url, true);
          xhr.setRequestHeader('apikey', cfg.key);
          if (token) xhr.setRequestHeader('Authorization', 'Bearer ' + token);
          xhr.setRequestHeader('x-upsert', 'true');
          xhr.setRequestHeader('Content-Type', 'audio/wav');
          xhr.upload.onprogress = function (e) {
            if (onProgress && e.lengthComputable && e.total) {
              onProgress('Uploading audio… ' + Math.round((e.loaded / e.total) * 100) + '%');
            }
          };
          xhr.onload = function () { resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status }); };
          xhr.onerror = function () { resolve({ ok: false, status: 0 }); };
          xhr.send(wav);
        });
      }

      var r = await send(session.access_token);
      if (!r.ok && r.status === 401) {
        var fresh = await refreshSession();
        if (fresh && fresh.access_token) r = await send(fresh.access_token);
      }
      // 上传成功：顺手把这支语音存进本机缓存，之后在本机播放不用再下载
      if (r.ok) {
        try {
          if (wav && wav.arrayBuffer) wav.arrayBuffer().then(function (ab) { audioCachePut(key, ab); }).catch(function () {});
        } catch (e) {}
      }
      return r.ok;
    } catch (e) { console.warn('uploadVoiceSession:', e); return false; }
  }
  // 复用同一个 AudioContext：此前每次播放都 new 一个，播放多次会达到浏览器上限（约 6 个）
  // 之后新上下文创建失败 → 点了没反应，只能刷新页面。
  // 现在统一走 getFsAudioContext()（带采样率回退 + 手势解锁 + 挂起恢复）。
  function getFsAudioCtx() {
    return getFsAudioContext();
  }
  // ── 本机音频缓存（IndexedDB）────────────────────────────────────────
  // 语音一旦在这台手机上「保存」或「播放过」，WAV 原件就存在本机；
  // 之后再点播放都从本机直接读（秒开、不耗流量），不再依赖网络下载。
  // 这样即使切去别的 App、iOS 把网页的网络请求暂停，也不影响再次播放。
  var AUDIO_IDB_NAME = 'alyema_audio_cache', AUDIO_IDB_STORE = 'audio';
  var audioIdbPromise = null;
  function openAudioIDB() {
    if (audioIdbPromise) return audioIdbPromise;
    audioIdbPromise = new Promise(function (resolve) {
      try {
        if (!window.indexedDB) { resolve(null); return; }
        var req = indexedDB.open(AUDIO_IDB_NAME, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(AUDIO_IDB_STORE)) db.createObjectStore(AUDIO_IDB_STORE);
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return audioIdbPromise;
  }
  function audioCacheGet(key) {
    return openAudioIDB().then(function (db) {
      if (!db || !key) return null;
      return new Promise(function (resolve) {
        try {
          var req = db.transaction(AUDIO_IDB_STORE, 'readonly').objectStore(AUDIO_IDB_STORE).get(key);
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    }).catch(function () { return null; });
  }
  function audioCachePut(key, arrayBuffer) {
    if (!key || !arrayBuffer) return Promise.resolve(false);
    return openAudioIDB().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(AUDIO_IDB_STORE, 'readwrite');
          tx.objectStore(AUDIO_IDB_STORE).put(arrayBuffer, key);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
          tx.onabort = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    }).catch(function () { return false; });
  }
  function audioCacheDel(key) {
    if (!key) return Promise.resolve();
    return openAudioIDB().then(function (db) {
      if (!db) return;
      try { db.transaction(AUDIO_IDB_STORE, 'readwrite').objectStore(AUDIO_IDB_STORE).delete(key); } catch (e) {}
    }).catch(function () {});
  }
  // 把整篇音频直接写入本机缓存（已有则跳过）：以后在这台手机上重播无需下载
  function cacheWholeStoryBuffer(buf, key) {
    if (!buf || !key) return;
    try {
      audioCacheGet(key).then(function (hit) {
        if (hit) return;
        try {
          var wav = audioBufferToWav(buf);
          if (wav && wav.arrayBuffer) {
            wav.arrayBuffer().then(function (ab) { audioCachePut(key, ab); }).catch(function () {});
          }
        } catch (e) {}
      }).catch(function () {});
    } catch (e) {}
  }
  // 切到别的 App 时网页会被挂起：等回到前台再继续网络请求
  function waitAppVisible() {
    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') return Promise.resolve();
    return new Promise(function (resolve) {
      function check() {
        if (document.visibilityState !== 'hidden') {
          document.removeEventListener('visibilitychange', check);
          document.removeEventListener('pageshow', check);
          resolve();
        }
      }
      document.addEventListener('visibilitychange', check);
      document.addEventListener('pageshow', check);
    });
  }

  // 断点续传下载 Storage 里的 WAV：
  // 每次请求「从已下载的字节数到文件末尾」（HTTP Range）。iOS 切后台会暂停网页的网络请求，
  // 这里会主动中断当前请求并记住已下载进度；回到网页后自动从断点继续，不用从头再下。
  // hooks.onProgress(received, total)：进度（total 未知时等于 received）。
  async function fetchStorageWavResumable(path, hooks) {
    var cfg = supabaseCfg(), s = savedSession();
    var url = cfg.url + '/storage/v1/object/' + LR_BUCKET + '/' + path;
    var loaded = 0, total = 0, parts = [];
    var token = s && s.access_token;
    var failures = 0;
    for (;;) {
      await waitAppVisible();
      var startLoaded = loaded;
      var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      var abortedByHide = false;
      function onVis() {
        if (document.visibilityState === 'hidden' && ctrl) {
          abortedByHide = true;
          try { ctrl.abort(); } catch (e) {}
        }
      }
      document.addEventListener('visibilitychange', onVis);
      try {
        var headers = { 'apikey': cfg.key };
        if (token) headers['Authorization'] = 'Bearer ' + token;
        if (loaded > 0) headers['Range'] = 'bytes=' + loaded + '-';
        var opts = { headers: headers };
        if (ctrl) opts.signal = ctrl.signal;
        var res = await fetch(url, opts);
        if (res.status === 401) {
          var fresh = await refreshSession();
          if (fresh && fresh.access_token) { token = fresh.access_token; continue; }
          return { ok: false, status: 401, buf: null };
        }
        if (res.status === 416) break; // 已到文件末尾
        if (res.status !== 200 && res.status !== 206) return { ok: false, status: res.status, buf: null };
        if (loaded > 0 && res.status === 200) { loaded = 0; total = 0; parts = []; } // 服务器忽略 Range：从头重下
        if (!total) {
          if (res.status === 206) {
            var cr = res.headers.get('content-range');
            var m = cr && /\/(\d+)\s*$/.exec(cr);
            if (m) total = parseInt(m[1], 10);
          } else {
            total = Number(res.headers.get('content-length')) || 0;
          }
        }
        if (res.body && res.body.getReader) {
          var reader = res.body.getReader();
          for (;;) {
            var step = await reader.read();
            if (step.done) break;
            parts.push(step.value);
            loaded += step.value.length;
            if (hooks && hooks.onProgress) { try { hooks.onProgress(loaded, total || loaded); } catch (e) {} }
          }
        } else {
          var chunk = new Uint8Array(await res.arrayBuffer());
          parts.push(chunk);
          loaded += chunk.length;
          if (hooks && hooks.onProgress) { try { hooks.onProgress(loaded, total || loaded); } catch (e) {} }
        }
        // 流没到文件末尾就被断开（total 已知但没收全）：带着进度继续请求剩余部分
        if (total && loaded < total) {
          failures = loaded > startLoaded ? 0 : failures + 1;
          if (failures >= 4) return { ok: false, status: 0, networkError: true, buf: null };
          continue;
        }
        break;
      } catch (e) {
        if (abortedByHide || (e && e.name === 'AbortError' && document.visibilityState === 'hidden')) {
          // 因切后台被主动中断：进度已保留，回到前台后从断点继续
          failures = loaded > startLoaded ? 0 : failures;
          continue;
        }
        failures++;
        if (failures >= 4) return { ok: false, status: 0, networkError: true, buf: null };
        await new Promise(function (r) { setTimeout(r, 500 * failures); });
      } finally {
        document.removeEventListener('visibilitychange', onVis);
      }
    }
    var out = new Uint8Array(loaded), off = 0;
    for (var i = 0; i < parts.length; i++) { out.set(parts[i], off); off += parts[i].length; }
    return { ok: true, status: 200, buf: out.buffer };
  }

  // 边下载边回报进度（onProgress(received, total)），让首次播放有可见的状态提示。
  // 浏览器不支持流式读取时退回一次性读取，行为不变。
  async function readBodyWithProgress(res, onProgress) {
    var total = Number(res.headers.get('content-length')) || 0;
    if (!res.body || !res.body.getReader) return { buf: await res.arrayBuffer(), total: total };
    var reader = res.body.getReader(), chunks = [], received = 0;
    for (;;) {
      var step = await reader.read();
      if (step.done) break;
      chunks.push(step.value);
      received += step.value.length;
      if (onProgress) { try { onProgress(received, total); } catch (e) {} }
    }
    var out = new Uint8Array(received), off = 0;
    for (var i = 0; i < chunks.length; i++) { out.set(chunks[i], off); off += chunks[i].length; }
    return { buf: out.buffer, total: total };
  }

  // Download a cached full-story WAV and decode to AudioBuffer.
  // 返回 { buf, status, networkError, decodeError }，让调用方能区分「没这个文件」和「网络/解码失败」。
  // hooks.onProgress(received, total) 下载进度；hooks.onDecode() 下载完成、开始解码。
  // 顺序：① 先查本机缓存（命中则零网络、秒开）；② 没命中才走断点续传下载，下完写入本机缓存。
  async function fetchVoiceSession(key, audioCtx, hooks) {
    hooks = hooks || {};
    var session = savedSession(), cfg = supabaseCfg();
    if (!session || !cfg.url || !cfg.key) return { buf: null, status: 0 };
    var uid_ = (session.user && session.user.id) || 'anon';
    var path = uid_ + '/' + key + '.wav';
    var ctx = audioCtx || getFsAudioCtx();
    function decodeToBuf(ab) {
      if (!ctx) return Promise.resolve(null);
      return Promise.resolve(ctx.decodeAudioData(ab)).then(function (buf) {
        normalizeVoiceLoudness(buf);
        return buf;
      });
    }
    // ① 本机缓存
    try {
      var cached = await audioCacheGet(key);
      if (cached) {
        if (hooks.onDecode) { try { hooks.onDecode(); } catch (e) {} }
        try {
          var cbuf = await decodeToBuf(cached.slice ? cached.slice(0) : cached);
          if (cbuf) return { buf: cbuf, status: 200, fromCache: true };
        } catch (ce) {
          console.warn('local audio cache decode failed, refetching:', ce);
          audioCacheDel(key);
        }
      }
    } catch (e) {}
    // ② 网络（断点续传）
    try {
      var dl = await fetchStorageWavResumable(path, hooks);
      if (!dl.ok) return { buf: null, status: dl.status || 0, networkError: !!dl.networkError };
      var ab = dl.buf;
      if (hooks.onDecode) { try { hooks.onDecode(); } catch (e) {} }
      if (!ctx) return { buf: null, status: 200, decodeError: true };
      try {
        // 先缓存一份拷贝，再解码（decodeAudioData 会把传入的 buffer detach 掉）
        audioCachePut(key, ab.slice(0));
        var buf = await decodeToBuf(ab);
        return { buf: buf, status: 200 };
      } catch (de) {
        console.warn('fetchVoiceSession decode failed:', de);
        audioCacheDel(key); // 坏文件不留在本机缓存里
        return { buf: null, status: 200, decodeError: true };
      }
    } catch (e) { console.warn('fetchVoiceSession:', e); return { buf: null, status: 0, networkError: true }; }
  }

  /* ═══════ My Voices：把语音重命名为「下载 / download」→ 把这段语音的 WAV 下载到本地 ═══════ */
  var SV_DOWNLOAD_WORD = /^(下载|下載|download)$/i;

  async function downloadSavedVoice(row) {
    var session = savedSession();
    if (!session || !session.user || !row.storage_key) { svToast('Sign in to download this voice.'); return; }
    svToast('Preparing download…', 60000);
    try {
      var res = await sbFetch('/storage/v1/object/' + LR_BUCKET + '/' + session.user.id + '/' + row.storage_key + '.wav', {});
      if (!res.ok) {
        svToast(res.status === 404 ? 'This voice has no saved audio in storage.' : 'Download failed (' + res.status + ').');
        return;
      }
      var blob = await res.blob();
      var name = String(row.title || 'voice').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'voice';
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name + '.wav';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      svToast('Downloaded: ' + name + '.wav');
    } catch (e) {
      console.warn('downloadSavedVoice:', e);
      svToast('Download failed. Please try again.');
    }
  }

  function setSession(s) { try { if (s) localStorage.setItem('luminara_session', JSON.stringify(s)); else localStorage.removeItem('luminara_session'); } catch (e) {} }

  // Record a generation in listening_sessions. No audio is written to Storage here —
  // the WAV is uploaded only when the user explicitly saves the voice (My Voices).
  async function recordStoryGeneration() {
    var s = savedSession(), cfg = supabaseCfg();
    if (!s || !cfg.url || !cfg.key || !(s.user && s.user.id)) return;
    try {
      await sbFetch('/rest/v1/listening_sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: s.user.id,
          scenario: (fsState.storyData && fsState.storyData.title) || '',
          voice: $('#fsVoice') ? $('#fsVoice').value : '',
          frequency: $('#fsFreq') ? $('#fsFreq').value : '',
          duration_sec: 0
        })
      });
    } catch (e) { console.warn('recordStoryGeneration:', e); }
  }

  /* ═══════ My Voices — saved guided voices library ═══════ */
  var SV_TABLE = 'saved_voices';
  var svRows = [];
  var svMsgTimer = null;
  // 已解码音频缓存：同一条语音第二次点击直接播放，不再下载 + 解码
  var svBufCache = {}, svBufOrder = [], SV_BUF_MAX = 4;
  var svBusyKey = null; // 正在加载的那一条（按钮显示 …）
  var svBusyText = ''; // 正在加载那一条旁边的状态文案（下载进度等）
  // 只更新当前加载行里的状态文案，不整表重渲染（避免闪烁、也不受列表高度影响）
  function setSvBusyText(str) {
    svBusyText = str || '';
    var box = $('#svList');
    var line = box && box.querySelector('.sv-item[data-busy="1"] .sv-load');
    if (line) line.textContent = str || '';
  }
  function svCacheBuf(key, buf) {
    if (!key || !buf) return;
    svBufCache[key] = buf;
    var i = svBufOrder.indexOf(key);
    if (i !== -1) svBufOrder.splice(i, 1);
    svBufOrder.push(key);
    while (svBufOrder.length > SV_BUF_MAX) {
      var old = svBufOrder.shift();
      if (old !== key) delete svBufCache[old];
    }
  }

  // holdMs = 0 → 不自动消失（用于下载进度这类持续状态，结束时再主动清空）
  function svToast(str, holdMs) {
    var m = $('#svMsg');
    if (!m) return;
    m.textContent = str || '';
    m.classList.toggle('hidden', !str);
    if (svMsgTimer) { clearTimeout(svMsgTimer); svMsgTimer = null; }
    if (str && holdMs !== 0) svMsgTimer = setTimeout(function () { m.classList.add('hidden'); }, holdMs || 3200);
  }

  function setSelectIfExists(sel, val) {
    if (!sel || !val) return;
    var has = Array.prototype.some.call(sel.options, function (o) { return o.value === val; });
    if (has) sel.value = val;
  }

  // Make sure the whole-story WAV exists in Storage, synthesising any missing paragraph
  // onProgress(text)：保存过程中的阶段 / 进度文案
  async function ensureStoryAudioUploaded(onProgress) {
    var paragraphs = fsState.paragraphs || [];
    if (!paragraphs.length || !fsState.lrKey) return false;
    // 方案 C：整篇一次合成已有单个 buffer，直接上传；
    // 避免 fetchParagraphAudio 逐段重新 TTS（多扣费 + 音色又会不一致）
    var wholeBuf = fsState.wholeStoryBuf || fsState.pendingWholeBuf;
    if (wholeBuf) {
      if (onProgress) onProgress('Preparing audio…');
      return await uploadVoiceSession([wholeBuf], fsState.lrKey, onProgress);
    }
    var voiceKey = $('#fsVoice') ? $('#fsVoice').value : 'Zephyr';
    var mood = $('#fsMood') ? $('#fsMood').value : 'calm';
    var done = 0;
    if (onProgress) onProgress('Preparing audio… 0/' + paragraphs.length);
    var buffers = await Promise.all(paragraphs.map(function (t) {
      return fetchParagraphAudio(t, voiceKey, mood).then(function (b) {
        done++;
        if (onProgress) onProgress('Preparing audio… ' + done + '/' + paragraphs.length);
        return b;
      });
    }));
    for (var i = 0; i < buffers.length; i++) { if (!buffers[i]) return false; }
    return await uploadVoiceSession(buffers, fsState.lrKey, onProgress);
  }

  // 保存语音的状态条：progress=琥珀、ok=绿、err=红；传空字符串即隐藏
  function setSaveStatus(text, kind) {
    var el = $('#fsSaveStatus');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('hidden', !text);
    el.classList.toggle('ok', kind === 'ok');
    el.classList.toggle('err', kind === 'err');
  }

  // 当前这条语音是否已经存进 My Voices（按 storage_key 判定）
  function isCurrentVoiceSaved() {
    if (!fsState.lrKey) return false;
    for (var i = 0; i < svRows.length; i++) {
      if (svRows[i] && svRows[i].storage_key === fsState.lrKey) return true;
    }
    return false;
  }

  // 已保存 → 按钮固定显示 "✓ Saved" 且不可再点，避免重复保存
  function updateSaveButtonState() {
    var btn = $('#fsSaveVoice');
    if (!btn || !fsState.storyData || !fsState.lrKey) return;
    if (isCurrentVoiceSaved()) {
      btn.disabled = true;
      btn.textContent = '✓ Saved';
      btn.title = 'This voice is already saved in My Voices';
    } else {
      btn.disabled = false;
      btn.textContent = '💾 Save Voice';
      btn.title = 'Save this guided voice to My Voices';
    }
  }

  async function saveCurrentVoice() {
    if (!requireLogin('Sign in to save this guided voice to My Voices ✨')) return;
    if (!fsState.storyData || !fsState.lrKey) { svToast('Generate a guided voice first.'); return; }
    if (isCurrentVoiceSaved()) {
      setSaveStatus('✓ Already saved in My Voices', 'ok');
      svToast('This voice is already saved in My Voices', 3000);
      updateSaveButtonState();
      return;
    }
    var s0 = savedSession();
    if (!(s0 && s0.user && s0.user.id)) { svToast('Please sign in again to save.'); return; }
    var btn = $('#fsSaveVoice');
    var label = (btn && btn.textContent && btn.textContent.indexOf('✓') === -1) ? btn.textContent : '💾 Save Voice';
    if (btn) { btn.disabled = true; btn.textContent = '💾 Saving…'; }
    setSaveStatus('Saving to My Voices… 0%');
    var saved = false;
    try {
      var ok = await ensureStoryAudioUploaded(function (text) { setSaveStatus(text); });
      if (!ok) {
        setSaveStatus('Could not save the audio. Please play it once, then try again.', 'err');
        svToast('Could not save the audio. Please play it once, then try again.');
        return;
      }
      setSaveStatus('Saving to My Voices… 100%');
      var sd = fsState.storyData || {};
      var row = {
        user_id: s0.user.id,
        title: sd.title || 'Untitled',
        story: sd.story || '',
        affirmation: sd.affirmation || '',
        sensory_anchor: sd.sensoryAnchor || '',
        voice: $('#fsVoice') ? $('#fsVoice').value : '',
        mood: $('#fsMood') ? $('#fsMood').value : '',
        frequency: $('#fsFreq') ? $('#fsFreq').value : '',
        storage_key: fsState.lrKey,
        duration_sec: 0
      };
      var res = await sbFetch('/rest/v1/' + SV_TABLE + '?on_conflict=user_id,storage_key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Prefer': 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(row)
      });
      if (!res.ok) {
        var failMsg = 'Save failed (' + res.status + '). Please try again.';
        setSaveStatus(failMsg, 'err');
        svToast(failMsg);
        return;
      }
      saved = true;
      setSaveStatus('✓ Saved to My Voices', 'ok');
      svToast('Saved to My Voices ✓', 3000);
      await loadSavedVoices();
    } finally {
      if (btn) {
        if (saved) {
          btn.disabled = true;
          btn.textContent = '✓ Saved';
          btn.title = 'This voice is already saved in My Voices';
        } else {
          btn.disabled = false;
          btn.textContent = label || '💾 Save Voice';
        }
      }
      // 成功提示保留 3 秒；失败提示保留 5 秒，方便看清原因
      setTimeout(function () {
        var el = $('#fsSaveStatus');
        if (!el) return;
        if (saved || el.classList.contains('err')) setSaveStatus('');
      }, saved ? 3000 : 5000);
      if (!saved) {
        var st = $('#fsSaveStatus');
        if (st && !st.classList.contains('err')) setSaveStatus('Save failed. Please try again.', 'err');
      }
    }
  }

  async function loadSavedVoices() {
    var s = savedSession(), cfg = supabaseCfg();
    if (!s || !cfg.url || !cfg.key || !(s.user && s.user.id)) { svRows = []; renderSavedVoices(); updateSaveButtonState(); return; }
    try {
      var res = await sbFetch('/rest/v1/' + SV_TABLE + '?user_id=eq.' + encodeURIComponent(s.user.id) + '&select=*&order=created_at.desc', {});
      svRows = res.ok ? (await res.json()) : [];
    } catch (e) { svRows = []; }
    renderSavedVoices();
    updateSaveButtonState();
  }

  // Whether a given saved voice is the one currently playing
  function isSvPlaying(key) {
    return !!(fsState.isPlaying && key && fsState.playingKey === key);
  }

  // Reflect playback state on the ▶ / ⏸ buttons in the My Voices list
  function updateSvPlayingUI() {
    var listEl = $('#svList');
    if (!listEl) return;
    listEl.querySelectorAll('.sv-item').forEach(function (item) {
      var btn = item.querySelector('.sv-play');
      if (!btn) return;
      var on = isSvPlaying(item.getAttribute('data-key'));
      btn.textContent = on ? '⏸' : '▶';
      btn.title = on ? 'Stop' : 'Play this voice';
      btn.classList.toggle('sv-playing', on);
    });
  }

  // 排序：收藏（♥）优先，其次按创建时间倒序
  function sortSavedVoices() {
    svRows.sort(function (a, b) {
      var fa = a.favorited ? 1 : 0, fb = b.favorited ? 1 : 0;
      if (fa !== fb) return fb - fa;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
  }

  // 把保存音频卡片里存的原始 voice value 翻译成声音选择框（#fsVoice）里的友好名，
  // 保证「保存音频」下方标记的声音名与声音选择框完全一致（含 emoji + 描述）。
  var _voiceLabelMap = null;
  function voiceFriendlyLabel(val) {
    if (!val) return '';
    if (_voiceLabelMap === null) {
      _voiceLabelMap = {};
      var sel = document.getElementById('fsVoice');
      if (sel) {
        Array.prototype.forEach.call(sel.options, function (o) {
          if (o && o.value) _voiceLabelMap[o.value] = o.textContent.trim();
        });
      }
    }
    return _voiceLabelMap[val] || val;
  }

  function renderSavedVoices() {
    var listEl = $('#svList');
    if (!listEl) return;
    // My Voices 永远展开显示，避免被误收起后看不到已保存的语音
    listEl.style.display = '';
    sortSavedVoices();
    listEl.innerHTML = '';
    if (!savedSession()) { listEl.appendChild(el('p', 'sv-empty', 'Sign in to keep your guided voices here.')); return; }
    if (!svRows.length) { listEl.appendChild(el('p', 'sv-empty', 'No saved voices yet. Generate one, then tap "💾 Save Voice".')); return; }
    svRows.forEach(function (row) {
      var faved = !!row.favorited;
      var item = el('div', 'sv-item' + (faved ? ' sv-faved' : ''), '');
      item.setAttribute('data-key', row.storage_key || '');
      var info = el('div', 'sv-info', '');
      var titleEl = el('p', 'sv-title', row.title || 'Untitled');
      titleEl.title = 'Double-click to rename · type “下载” or “download” to save the audio';
      // 双击标题就地重命名
      titleEl.addEventListener('dblclick', function () { startRenameVoice(row, titleEl); });
      if (faved) {
        var star = document.createElement('span');
        star.className = 'sv-star';
        star.textContent = '♥';
        titleEl.insertBefore(star, titleEl.firstChild);
      }
      info.appendChild(titleEl);
      var meta = [];
      if (row.voice) meta.push(voiceFriendlyLabel(row.voice));
      if (row.created_at) {
        var d = new Date(row.created_at);
        if (!isNaN(d.getTime())) meta.push(d.toLocaleDateString());
      }
      info.appendChild(el('p', 'sv-meta', meta.concat(['AI voice']).join(' · ')));
      var acts = el('div', 'sv-acts', '');
      var favBtn = el('button', 'sv-btn sv-fav' + (faved ? ' sv-faved' : ''), faved ? '♥' : '♡');
      favBtn.type = 'button';
      favBtn.title = faved ? 'Remove from favorites' : 'Add to favorites';
      favBtn.addEventListener('click', function () { toggleFavoriteVoice(row); });
      var playing = isSvPlaying(row.storage_key);
      var busy = !!(svBusyKey && svBusyKey === row.storage_key);
      if (busy) item.setAttribute('data-busy', '1');
      var playBtn = el('button', 'sv-btn sv-play' + (playing ? ' sv-playing' : ''), '');
      playBtn.type = 'button';
      playBtn.disabled = busy;
      playBtn.title = busy ? 'Loading…' : (playing ? 'Stop' : 'Play this voice');
      if (busy) {
        // 加载中：三个点做波浪起伏，让「系统在工作」这件事一眼看得出
        playBtn.classList.add('sv-loading');
        [0, 1, 2].forEach(function (i) {
          var dot = el('i', 'sv-dot', '');
          dot.style.animationDelay = (i * 0.16) + 's';
          playBtn.appendChild(dot);
        });
      } else {
        playBtn.textContent = playing ? '⏸' : '▶';
      }
      playBtn.addEventListener('click', function () {
        if (busy) return;
        if (isSvPlaying(row.storage_key)) stopFutureAudio();
        else openAmbiencePicker(row);
      });
      // 加载状态就显示在这条语音自己旁边（不受列表长短影响，用户一定看得见）
      if (busy) info.appendChild(el('p', 'sv-load', svBusyText || 'Loading…'));
      var delBtn = el('button', 'sv-btn sv-del', '🗑');
      delBtn.type = 'button'; delBtn.title = 'Delete';
      delBtn.addEventListener('click', function () { deleteSavedVoice(row); });
      acts.appendChild(favBtn); acts.appendChild(playBtn); acts.appendChild(delBtn);
      item.appendChild(info); item.appendChild(acts);
      listEl.appendChild(item);
    });
  }

  // 切换「收藏」：乐观更新本地顺序并即时重渲染，失败则回滚并提示
  async function toggleFavoriteVoice(row) {
    var s = savedSession();
    if (!s || !(s.user && s.user.id)) return;
    var prev = !!row.favorited;
    var next = !prev;
    row.favorited = next;
    renderSavedVoices();
    try {
      var res = await sbFetch('/rest/v1/' + SV_TABLE + '?id=eq.' + encodeURIComponent(row.id) + '&user_id=eq.' + encodeURIComponent(s.user.id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify({ favorited: next })
      });
      if (!res.ok) {
        row.favorited = prev;
        renderSavedVoices();
        svToast('Could not update favorite (' + res.status + ').');
        return;
      }
      svToast(next ? 'Added to favorites ♥' : 'Removed from favorites');
    } catch (e) {
      row.favorited = prev;
      renderSavedVoices();
      svToast('Could not update favorite.');
    }
  }

  // 点击标题就地编辑：Enter/失焦保存，Esc 取消；留空视为取消
  function startRenameVoice(row, titleEl) {
    if (titleEl.getAttribute('data-editing') === '1') return;
    titleEl.setAttribute('data-editing', '1');
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'sv-title-input';
    input.maxLength = 80;
    input.value = row.title || '';
    titleEl.replaceWith(input);
    input.focus();
    input.select();
    var settled = false;
    function restore() { titleEl.removeAttribute('data-editing'); if (input.parentNode) input.replaceWith(titleEl); }
    function commit() {
      if (settled) return;
      settled = true;
      var next = input.value.trim();
      restore();
      if (!next) return;                                  // 留空：保持原标题
      // 输入「下载 / 下載 / download」：不改标题，直接把这段语音的 WAV 下载到本地
      if (SV_DOWNLOAD_WORD.test(next)) { downloadSavedVoice(row); return; }
      if (next === (row.title || '')) return;             // 未改动：保持原标题
      renameSavedVoice(row, next);
    }
    function cancel() { if (settled) return; settled = true; restore(); }
    var enterWhileComposing = false;
    input.addEventListener('keydown', function (e) {
      // 中文/日文输入法合成期间的回车只是确认候选词，不能当作提交；
      // Safari 在合成结束前 input.value 里还是空串，此时提交会静默退出编辑态。
      if (e.isComposing || e.keyCode === 229) {
        if (e.key === 'Enter') enterWhileComposing = true;
        return;
      }
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
      else if (e.key === 'Escape') { e.preventDefault(); cancel(); }
    });
    input.addEventListener('compositionend', function () {
      // 合成期间按过回车且输入内容正是下载触发词：合成一结束就执行下载，不必再按一次回车
      var typed = input.value.trim();
      if (enterWhileComposing && SV_DOWNLOAD_WORD.test(typed)) {
        enterWhileComposing = false;
        setTimeout(commit, 0);
      }
    });
    input.addEventListener('blur', commit);
  }

  // 保存新标题：乐观更新列表，失败回滚；正在播放器里显示的同步更新标题
  async function renameSavedVoice(row, nextTitle) {
    var s = savedSession();
    if (!s || !(s.user && s.user.id)) return;
    var prev = row.title || '';
    row.title = nextTitle;
    renderSavedVoices();
    if (fsState.lrKey && row.storage_key && fsState.lrKey === row.storage_key) {
      if (fsState.storyData) fsState.storyData.title = nextTitle;
      var sceneTitle = $('#fsSceneTitle');
      if (sceneTitle) sceneTitle.textContent = nextTitle;
    }
    try {
      var res = await sbFetch('/rest/v1/' + SV_TABLE + '?id=eq.' + encodeURIComponent(row.id) + '&user_id=eq.' + encodeURIComponent(s.user.id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify({ title: nextTitle })
      });
      if (!res.ok) {
        row.title = prev;
        renderSavedVoices();
        svToast('Could not rename (' + res.status + ').');
        return;
      }
      svToast('Title updated ✓');
    } catch (e) {
      row.title = prev;
      renderSavedVoices();
      svToast('Could not rename.');
    }
  }

  // Load a saved voice into the player (story text + audio) without regenerating anything
  function showSavedVoiceInPlayer(row) {
    // 切换了要播放的语音：先清掉上一段整段录音缓存（随后由 playWholeStory 重新写入）
    fsState.wholeStoryBuf = null;
    fsState.wholeStoryKey = null;
    fsState.wholeStoryVoice = null;
    fsState.storyData = {
      title: row.title || '',
      story: row.story || '',
      affirmation: row.affirmation || '',
      sensoryAnchor: row.sensory_anchor || ''
    };
    var paragraphs = (row.story || '').split(/\n+/).map(function (p) { return p.trim(); }).filter(Boolean);
    if (!paragraphs.length) paragraphs = [row.story || ''];
    fsState.paragraphs = paragraphs;
    fsState.lrKey = row.storage_key;
    fsState.activeParagraphIdx = 0;

    if ($('#fsSceneTitle')) $('#fsSceneTitle').textContent = row.title || '✨ Realm of Present Reality';
    if ($('#fsAffirmBadge')) $('#fsAffirmBadge').textContent = row.affirmation || '';
    if ($('#fsAnchorDesc')) $('#fsAnchorDesc').textContent = row.sensory_anchor || 'Gently rest your hand on your heart and breathe.';
    setSelectIfExists($('#fsVoice'), row.voice);
    setSelectIfExists($('#fsMood'), row.mood);

    var body = $('#fsStoryBody');
    if (body) {
      body.innerHTML = '';
      paragraphs.forEach(function (pText, i) {
        var pEl = document.createElement('p');
        pEl.className = 'fs-story-p';
        pEl.textContent = pText;
        pEl.addEventListener('click', function () { fsState.activeParagraphIdx = i; playFsManifestation(false); });
        body.appendChild(pEl);
      });
    }
    if ($('#fsLoading')) $('#fsLoading').classList.add('hidden');
    if ($('#fsPlayer')) {
      $('#fsPlayer').classList.remove('hidden');
      setFsControlsEnabled(true);
      $('#fsPlayer').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // 重播前选择背景音：选项与生成表单的 #fsFreq 一致，默认沿用该语音记住的值
  var svAmbRow = null;
  function openAmbiencePicker(row) {
    if (!requireLogin('Sign in to play your saved voices ✨')) return;
    var modal = $('#svAmbModal'), listEl = $('#svAmbList'), ambSel = $('#fsAmbient');
    if (!modal || !listEl || !ambSel) { openSavedVoice(row, row.frequency || ''); return; }
    svAmbRow = row;
    var intro = $('#svAmbIntro');
    if (intro) intro.textContent = '"' + (row.title || 'Untitled') + '" — we will remember this background sound for this voice.';
    var current = normalizeAmbient(row.frequency || ambSel.value || 'freq:528');
    listEl.innerHTML = '';
    Array.prototype.forEach.call(ambSel.options, function (opt) {
      if (!opt.value) return; // skip optgroup labels (no value)
      var btn = el('button', 'sv-amb-opt', opt.textContent);
      btn.type = 'button';
      btn.setAttribute('data-value', opt.value);
      if (opt.value === current) btn.classList.add('selected');
      btn.addEventListener('click', function () {
        $$('#svAmbList .sv-amb-opt').forEach(function (b) { b.classList.remove('selected'); });
        btn.classList.add('selected');
      });
      listEl.appendChild(btn);
    });
    modal.classList.remove('hidden');
  }

  function closeAmbiencePicker() {
    svAmbRow = null;
    var modal = $('#svAmbModal');
    if (modal) modal.classList.add('hidden');
  }

  // 把选定的背景音写回该语音（列缺失或失败都不影响本次播放）
  async function saveVoiceFrequency(row, freq) {
    if (!row || (row.frequency || '') === freq) return;
    var prev = row.frequency || '';
    row.frequency = freq;
    var s = savedSession();
    if (!s || !(s.user && s.user.id)) return;
    try {
      var res = await sbFetch('/rest/v1/' + SV_TABLE + '?id=eq.' + encodeURIComponent(row.id) + '&user_id=eq.' + encodeURIComponent(s.user.id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify({ frequency: freq })
      });
      if (!res.ok) { row.frequency = prev; console.warn('save voice frequency failed:', res.status); }
    } catch (e) { row.frequency = prev; }
  }

  if ($('#svAmbPlay')) {
    $('#svAmbPlay').addEventListener('click', async function () {
      var row = svAmbRow;
      if (!row) { closeAmbiencePicker(); return; }
      var sel = $('#svAmbList .sv-amb-opt.selected');
      var freq = sel ? sel.getAttribute('data-value') : (row.frequency || '528');
      closeAmbiencePicker();
      await saveVoiceFrequency(row, freq);
      openSavedVoice(row, freq);
    });
  }
  if ($('#svAmbCancel')) $('#svAmbCancel').addEventListener('click', closeAmbiencePicker);

  async function openSavedVoice(row, freqOverride) {
    if (!requireLogin('Sign in to play your saved voices ✨')) return;
    unlockFsAudio(); // 点击播放的同一瞬间解锁（下载音频是异步的，之后系统不再放行起播）
    var key = row.storage_key;
    if (!key) { svToast('This voice has no audio key. Please save it again.'); return; }
    if (svBusyKey) { svToast('Still loading the previous voice…'); return; }
    // 命中缓存 → 直接播；否则下载 + 解码，期间按钮显示 … 并禁用
    var buf = svBufCache[key];
    if (!buf) {
      svBusyKey = key;
      svBusyText = 'Downloading audio… · first play only';
      renderSavedVoices();
      var lastPct = -1;
      try {
        var r = await fetchVoiceSession(key, getFsAudioCtx(), {
          onProgress: function (received, total) {
            if (!total) return;
            var pct = Math.min(99, Math.round(received / total * 100));
            if (pct === lastPct) return;
            lastPct = pct;
            setSvBusyText('Downloading audio… ' + pct + '% · first play only');
          },
          onDecode: function () { setSvBusyText('Preparing playback… · first play only'); }
        });
        buf = r && r.buf;
        if (!buf) {
          svBusyText = '';
          if (r && r.status === 404) svToast('This voice has no saved audio in storage. Please generate and save it again.');
          else if (r && r.decodeError) svToast('This audio file could not be decoded. Please save the voice again.');
          else svToast('Could not load this voice (network error). Please try again.');
          return;
        }
        svCacheBuf(key, buf);
      } finally {
        svBusyKey = null;
        svBusyText = '';
        renderSavedVoices();
      }
    }
    stopFutureAudio();
    showSavedVoiceInPlayer(row);
    // playWholeStory 从 #fsFreq 读取环境音：先同步合并选择器，再由其桥接写回隐藏 select
    var amb = normalizeAmbient(freqOverride || row.frequency || 'freq:528');
    setSelectIfExists($('#fsAmbient'), amb);
    applyAmbient(amb);
    playWholeStory(buf, row.storage_key);
    svToast('');
  }

  async function deleteSavedVoice(row) {
    var s = savedSession();
    if (!s || !(s.user && s.user.id)) return;
    if (!confirm('Delete "' + (row.title || 'this voice') + '"?\n\nThis permanently removes the saved voice and its audio file.')) return;
    try {
      if (isSvPlaying(row.storage_key)) stopFutureAudio();
      // Remove the audio file from Storage ({userId}/{storage_key}.wav)
      if (row.storage_key) {
        try {
          var delRes = await sbFetch('/storage/v1/object/' + LR_BUCKET + '/' + s.user.id + '/' + row.storage_key + '.wav', { method: 'DELETE' });
          if (!delRes.ok && delRes.status !== 404) console.warn('delete stored audio failed:', delRes.status);
        } catch (e) { console.warn('delete stored audio:', e); }
      }
      var res = await sbFetch('/rest/v1/' + SV_TABLE + '?id=eq.' + encodeURIComponent(row.id) + '&user_id=eq.' + encodeURIComponent(s.user.id), { method: 'DELETE' });
      if (!res.ok) { svToast('Delete failed (' + res.status + ').'); return; }
      svRows = svRows.filter(function (r) { return String(r.id) !== String(row.id); });
      // 删掉内存缓存，避免已删除的语音仍能秒播
      if (row.storage_key) {
        delete svBufCache[row.storage_key];
        var ci = svBufOrder.indexOf(row.storage_key);
        if (ci !== -1) svBufOrder.splice(ci, 1);
        audioCacheDel(row.storage_key); // 同时删掉本机缓存
      }
      renderSavedVoices();
      svToast('Deleted from My Voices');
      // Append a "deleted" event to the usage log; the original generation record stays untouched.
      try {
        await sbFetch('/rest/v1/listening_sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: s.user.id,
            scenario: row.title || '',
            voice: row.voice || '',
            frequency: '',
            duration_sec: row.duration_sec || 0,
            action: 'delete'
          })
        });
      } catch (e) { console.warn('recordVoiceDeletion:', e); }
    } catch (e) { svToast('Delete failed.'); }
  }

  if ($('#fsSaveVoice')) $('#fsSaveVoice').addEventListener('click', saveCurrentVoice);
  // My Voices 列表保持常显（不再提供收起开关）：进入页面就能看到下面所有已保存语音

  // Write a record row to any of the user's existing tables (best-effort).
  // Tables: affirm_favs, affirm_custom, wallpapers, visions. Empty-ops when signed out.
  // 返回 Response（失败返回 null），调用方可以据此提示，避免写入静默失败。
  async function pushRow(table, body, method) {
    var s = savedSession(), cfg = supabaseCfg();
    if (!s || !cfg.url || !cfg.key) return null;
    var user_id = (s.user && s.user.id) || null;
    if (!user_id) return null;
    try {
      var payload = Object.assign({}, body, { user_id: user_id });
      var res = await sbFetch('/rest/v1/' + table, {
        method: method || 'POST',
        headers: { 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify(payload)
      });
      if (!res || !res.ok) console.warn('pushRow(' + table + ') failed:', res && res.status);
      return res;
    } catch (e) { console.warn('pushRow(' + table + '):', e); return null; }
  }

  // Affirm favorites point to existing table affirm_favs (insert) / affirm_custom (custom).
  // 返回 { ok, localOnly, deleted, inserted }：
  //   ok=false → 请求失败（收藏时只提示，不丢本地；删除时调用方回滚）；
  //   localOnly → 未登录只写了本地；
  //   deleted = 云端实际删掉的行数（0 表示云端没有匹配行，通常是账号/文本不一致）。
  // 去重并去掉空串（云端历史重复行 → 只留一个）
  function uniqTexts(list) {
    var seen = {}, out = [];
    (list || []).forEach(function (t) {
      var v = (t || '').trim();
      if (!v || seen[v]) return;
      seen[v] = 1;
      out.push(v);
    });
    return out;
  }
  // 批量补传（一次请求写多行，避免 60 条收藏打 60 个 INSERT）
  async function bulkPushFavs(table, texts) {
    var s = savedSession(), cfg = supabaseCfg();
    if (!s || !cfg.url || !cfg.key || !(s.user && s.user.id) || !(texts || []).length) return null;
    try {
      var rows = texts.map(function (t) { return { user_id: s.user.id, text: t }; });
      var res = await sbFetch('/rest/v1/' + table, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify(rows)
      });
      if (!res || !res.ok) console.warn('bulkPushFavs(' + table + ') failed:', res && res.status);
      return res;
    } catch (e) { console.warn('bulkPushFavs(' + table + '):', e); return null; }
  }
  var _favSyncToastAt = 0;
  function favSyncFailToast() {
    var now = Date.now();
    if (now - _favSyncToastAt < 4000) return;
    _favSyncToastAt = now;
    toastNotify('Saved on this device — cloud sync failed, it will retry next time you open the app.');
  }
  async function syncAffirmFav(text, isCustom, favorited) {
    if (!text) return { ok: true, localOnly: true, deleted: 0 };
    var s = savedSession(), cfg = supabaseCfg();
    if (!s || !cfg.url || !cfg.key) return { ok: true, localOnly: true, deleted: 0 };
    var user_id = (s.user && s.user.id) || null;
    if (!user_id) return { ok: true, localOnly: true, deleted: 0 };
    var table = isCustom ? 'affirm_custom' : 'affirm_favs';
    var filter = '/rest/v1/' + table + '?user_id=eq.' + encodeURIComponent(user_id) + '&text=eq.' + encodeURIComponent(text);
    try {
      if (favorited) {
        // 先删同文本旧行再插入：不用改库结构也能保证「一个文本只留一行」，
        // 避免历史重复收藏把表撑成几十上百条。
        try { await sbFetch(filter, { method: 'DELETE' }); } catch (e) {}
        var ins = await pushRow(table, { text: text });
        if (!ins || !ins.ok) {
          console.warn('syncAffirmFav insert failed:', ins && ins.status);
          favSyncFailToast();
          return { ok: false, localOnly: false, deleted: 0, inserted: false };
        }
        return { ok: true, localOnly: false, deleted: 0, inserted: true };
      }
      var res = await sbFetch(filter, {
        method: 'DELETE',
        headers: { 'Prefer': 'return=representation' }
      });
      if (!res || !res.ok) {
        console.warn('syncAffirmFav delete failed:', res && res.status);
        return { ok: false, localOnly: false, deleted: -1, inserted: false };
      }
      var rows = [];
      try { rows = await res.json(); } catch (e) { rows = []; }
      var n = Array.isArray(rows) ? rows.length : -1;
      console.info('[affirm] cloud delete "' + text + '" → rows:', n, 'status:', res.status);
      return { ok: true, localOnly: false, deleted: n, inserted: false };
    } catch (e) { console.warn('syncAffirmFav:', e); return { ok: false, localOnly: false, deleted: -1, inserted: false }; }
  }

  // AI Vision uses existing table visions.
  // 只写轻量生成记录（类型/提示词/状态/参数/时间），不把图片、视频内容（base64）存进表，
  // 否则 visions 表会随每次生成膨胀到几 MB~十几 MB。画廊显示仍走本地缓存，不依赖此表。
  async function logVision(v) {
    var body = {
      kind: v.kind || '',
      prompt: v.prompt || '',
      status: 'completed',
      image_url: '',
      video_url: '',
      aspect_ratio: v.aspect || '',
      duration: v.duration || 0
    };
    await pushRow('visions', body);
  }

  /* ═══════ 账号内容云同步 ═══════
     把本地「目标 / 活跃天数」镜像到账号云表（goals / active_days），
     退出登录清空本地后，重新登录即可回填。
     （肯定语收藏走既有表 affirm_favs / affirm_custom；愿景板、收藏内容不做云同步。）
     策略：整表替换（先删本人全部行，再按当前本地内容插入）。集合规模小，逻辑简单。
     登录时：云端该表非空 → 覆盖本地；为空 → 保持本地并把本地推上去（覆盖新账号/首次登录场景）。 */
  async function replaceTable(table, uidv, rows) {
    var cfg = supabaseCfg();
    if (!cfg.url || !cfg.key) return;
    try {
      await sbFetch('/rest/v1/' + table + '?user_id=eq.' + encodeURIComponent(uidv), { method: 'DELETE' });
      if (rows && rows.length) {
        await sbFetch('/rest/v1/' + table, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
          body: JSON.stringify(rows.map(function (r) { return Object.assign({ user_id: uidv }, r); }))
        });
      }
    } catch (e) { console.warn('replaceTable(' + table + '):', e); }
  }

  function contentSnapshot() {
    return {
      goals: (db.goals || []).map(function (g) {
        return { title: g.title || '', details: g.category || '', target_date: g.date || null, status: g.done ? 'done' : 'active' };
      }),
      active_days: (db.activeDays || []).map(function (d) { return { day: d }; })
    };
  }

  // 内容变更后合并上传（900ms 防抖，避免连续操作打出一串请求）
  var _syncTimer = null;
  function syncUserContent() {
    var s = savedSession(), cfg = supabaseCfg();
    if (!s || !cfg.url || !cfg.key || !(s.user && s.user.id)) return;
    var uidv = s.user.id;
    if (_syncTimer) clearTimeout(_syncTimer);
    _syncTimer = setTimeout(function () {
      _syncTimer = null;
      var snap = contentSnapshot();
      replaceTable('goals', uidv, snap.goals);
      replaceTable('active_days', uidv, snap.active_days);
    }, 900);
  }

  async function fetchTable(table, uidv, select) {
    var cfg = supabaseCfg();
    if (!cfg.url || !cfg.key) return null;
    try {
      var res = await sbFetch('/rest/v1/' + table + '?user_id=eq.' + encodeURIComponent(uidv) + '&select=' + (select || '*'));
      return res.ok ? (await res.json()) : null;
    } catch (e) { return null; }
  }

  // 登录后回填：云端有数据才覆盖本地；全为空则把本地推上去
  async function loadUserContent(session) {
    var cfg = supabaseCfg();
    var uidv = session && session.user && session.user.id;
    if (!cfg.url || !uidv) return;
    var changed = false;

    var g = await fetchTable('goals', uidv, 'title,details,target_date,status,created_at');
    if (g && g.length) {
      db.goals = g.map(function (r) {
        return { id: uid(), title: r.title || '', category: r.details || '', date: r.target_date || '', done: r.status === 'done', createdAt: (r.created_at || '').slice(0, 10) || todayStr() };
      });
      changed = true;
    }

    var a = await fetchTable('active_days', uidv, 'day');
    if (a && a.length) { db.activeDays = a.map(function (r) { return r.day; }); changed = true; }

    var af = await fetchTable('affirm_favs', uidv, 'text');
    if (af && af.length) {
      // 去重：表里历史重复行（同一文本多次收藏）只保留一个
      db.affirmFavs = uniqTexts(af.map(function (r) { return r.text; }));
      changed = true;
    }
    var ac = await fetchTable('affirm_custom', uidv, 'text');
    if (ac && ac.length) {
      db.affirmCustom = uniqTexts(ac.map(function (r) { return r.text; }));
      changed = true;
    }
    // 补传：本地有、云端缺的收藏/自建肯定语（修复此前静默写入失败、或离线新增）
    var cloudFav = {}, cloudOwn = {};
    (af || []).forEach(function (r) { if (r && r.text) cloudFav[r.text] = 1; });
    (ac || []).forEach(function (r) { if (r && r.text) cloudOwn[r.text] = 1; });
    var missFav = (db.affirmFavs || []).filter(function (t) { return t && !cloudFav[t]; });
    var missOwn = (db.affirmCustom || []).filter(function (t) { return t && !cloudOwn[t]; });
    if (missFav.length) bulkPushFavs('affirm_favs', missFav);
    if (missOwn.length) bulkPushFavs('affirm_custom', missOwn);

    if (changed) {
      save();
      renderGoals(); renderAffirm(); renderToday();
    }
    // 云端为空（新账号/首次登录）→ 把本地现有内容推上去
    syncUserContent();
  }

  function acctMsg(str) { var m = $('#acctMsg'); if (m) { m.textContent = str || ''; m.classList.toggle('hidden', !str); } }

  // Sign up / Log in
  async function requestToken(path, body) {
    var cfg = supabaseCfg();
    if (!cfg.url || !cfg.key) throw new Error('Supabase is not configured yet.');
    var res = await fetch(cfg.url + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': cfg.key },
      body: JSON.stringify(body)
    });
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error(data.error_description || data.msg || data.message || 'Request failed');
    return data;
  }
  var acctTogglePw = $('#acctTogglePw');
  if (acctTogglePw) acctTogglePw.addEventListener('click', function () {
    var pw = $('#acctPassword');
    if (!pw) return;
    var showing = pw.type === 'text';
    pw.type = showing ? 'password' : 'text';
    acctTogglePw.textContent = showing ? '👁' : '🙈';
    acctTogglePw.setAttribute('aria-pressed', showing ? 'false' : 'true');
    pw.focus();
  });
  if ($('#acctSignup')) $('#acctSignup').addEventListener('click', async function () {
    var email = ($('#acctEmail').value || '').trim();
    var pass = $('#acctPassword').value || '';
    if (!email || pass.length < 8) { acctMsg('Enter a valid email and a password of at least 8 characters.'); return; }
    if (!$('#acctAge16') || !$('#acctAge16').checked) { acctMsg('Please confirm you are 16 or older to create an account.'); return; }
    acctMsg('Creating account…');
    try {
      var d = await requestToken('/auth/v1/signup', { email: email, password: pass, data: { name: (db.profile && db.profile.name) || '', age_ok: true, age_ok_at: new Date().toISOString(), terms_version: AGE_TERMS_VERSION } });
      if (d.user && d.user.identities && d.user.identities.length === 0) {
        acctMsg('This email is already registered. Please log in instead.');
        return;
      }
      if (d.session && d.session.access_token) { setSession(d.session); await loadProfile(d.session); await seedProfile(d.session); }
      acctMsg(d.access_token ? '' : 'Check your inbox to confirm your email, then log in.');
      if (d.access_token) toastNotify('Signed in ✓');
      refreshAccount();
    } catch (e) { acctMsg(e.message); }
  });
  if ($('#acctLogin')) $('#acctLogin').addEventListener('click', async function () {
    var email = ($('#acctEmail').value || '').trim();
    var pass = $('#acctPassword').value || '';
    if (!email || !pass) { acctMsg('Enter your email and password.'); return; }
    acctMsg('Signing in…');
    try {
      var d = await requestToken('/auth/v1/token?grant_type=password', { email: email, password: pass });
      if (!d.access_token) throw new Error('Login failed, or email not confirmed yet.');
      setSession(d); await loadProfile(d); await seedProfile(d);
      toastNotify('Signed in ✓');
      refreshAccount();
      enforceAgeGate(d);
    } catch (e) { acctMsg(e.message); }
  });
  if ($('#acctLogout')) $('#acctLogout').addEventListener('click', async function () {
    var s = savedSession();
    try {
      var cfg = supabaseCfg();
      if (s && cfg.url) await fetch(cfg.url + '/auth/v1/logout', { method: 'POST', headers: { 'apikey': cfg.key, 'Authorization': 'Bearer ' + s.access_token } });
    } catch (e) {}
    // 退出登录 = 回到全新访客状态。只清「本账号相关的本地缓存」：
    // 会话 + 本地业务数据（资料 / 目标 / 肯定语 / 愿景 / 收藏 / 生成记录 / 活跃与冥想统计）+ 自定义 Key。
    // 设备级设置（主题 / 壁纸布局 / 设备号 / Supabase 配置）保持不变。
    // 清完整页刷新，所有区域从空白状态重建，彻底避免任何一处残留上一位账号的信息。
    setSession(null);
    try {
      localStorage.removeItem('manifest_data_v1');
      localStorage.removeItem('luminara_openrouter_key');
    } catch (e) {}
    location.reload();
  });

  /* ═══════ 数据导出（GDPR Art.20 可携带权 / CCPA）═══════ */
  // 导出本人全部数据：本地存档 + 云端各表，一次性下载为 JSON。
  // 云端查询走 RLS，只能取到本人的行；未登录时只导出本地部分。
  function downloadJsonFile(obj, filename) {
    try {
      var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    } catch (e) { console.warn('export download:', e); }
  }
  async function exportMyData() {
    var btn = $('#acctExport');
    if (btn) { btn.disabled = true; btn.textContent = 'Preparing…'; }
    var s = savedSession();
    var out = {
      service: 'Alyema',
      exported_at: new Date().toISOString(),
      account: (s && s.user) ? { id: s.user.id, email: s.user.email, created_at: s.user.created_at } : null,
      local: {},
      cloud: {}
    };
    ['manifest_data_v1', 'luminara_profile_v1'].forEach(function (k) {
      try {
        var raw = localStorage.getItem(k);
        if (raw) out.local[k] = JSON.parse(raw);
      } catch (e) {}
    });
    if (s && s.user && s.user.id) {
      var tables = {
        saved_voices: 'user_id', affirm_favs: 'user_id', affirm_custom: 'user_id', goals: 'user_id',
        active_days: 'user_id', listening_sessions: 'user_id', profiles: 'id'
      };
      for (var t in tables) {
        try {
          var res = await sbFetch('/rest/v1/' + t + '?' + tables[t] + '=eq.' + encodeURIComponent(s.user.id) + '&select=*');
          out.cloud[t] = res.ok ? await res.json() : { error: 'HTTP ' + res.status };
        } catch (e) { out.cloud[t] = { error: 'request failed' }; }
      }
    }
    var d = new Date();
    var stamp = '' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    downloadJsonFile(out, 'alyema-data-' + stamp + '.json');
    if (btn) { btn.disabled = false; btn.textContent = 'Export my data'; }
    toastNotify('Your data has been downloaded', 3500);
  }
  if ($('#acctExport')) $('#acctExport').addEventListener('click', exportMyData);

  /* ═══════ 删除账号（自助，GDPR Art.17 / CCPA）═══════ */
  // 走边缘函数 delete-account：删 Storage 音频 + 业务表本人行 + auth 用户。
  // 财务流水 credit_ledger 按隐私政策保留 24 个月（只含金额，不含内容）。
  function delAcctMsg(str) {
    var m = $('#delAcctMsg');
    if (m) { m.textContent = str || ''; m.classList.toggle('hidden', !str); }
  }
  function closeDeleteAcct() {
    var m = $('#deleteAcctModal');
    if (m) m.classList.add('hidden');
    var inp = $('#delAcctInput');
    if (inp) inp.value = '';
    delAcctMsg('');
  }
  if ($('#acctDelete')) $('#acctDelete').addEventListener('click', function () {
    if (!savedSession()) return;
    var inp = $('#delAcctInput');
    if (inp) inp.value = '';
    delAcctMsg('');
    var m = $('#deleteAcctModal');
    if (m) m.classList.remove('hidden');
    if (inp) setTimeout(function () { inp.focus(); }, 50);
  });
  if ($('#delAcctCancel')) $('#delAcctCancel').addEventListener('click', closeDeleteAcct);
  var delAcctModal = $('#deleteAcctModal');
  if (delAcctModal) delAcctModal.addEventListener('click', function (e) { if (e.target === delAcctModal) closeDeleteAcct(); });
  if ($('#delAcctConfirm')) $('#delAcctConfirm').addEventListener('click', async function () {
    var btn = $('#delAcctConfirm'), inp = $('#delAcctInput');
    if (!inp || inp.value.trim().toUpperCase() !== 'DELETE') {
      delAcctMsg('Type DELETE exactly to confirm.');
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Deleting…';
    var ok = false;
    try {
      var out = await creditRequest('delete-account');
      ok = !!(out.res && out.res.ok && out.data && out.data.ok);
      if (!ok) console.warn('delete-account failed:', out.res && out.res.status, out.data);
    } catch (e) { console.warn('delete-account:', e); }
    btn.disabled = false;
    btn.textContent = 'Delete forever';
    if (!ok) {
      delAcctMsg('Could not delete just now. Please try again, or email support@alyema.com and we will delete it within 30 days.');
      return;
    }
    closeDeleteAcct();
    setSession(null);
    try {
      localStorage.removeItem('manifest_data_v1');
      localStorage.removeItem('luminara_profile_v1');
      localStorage.removeItem('luminara_openrouter_key');
    } catch (e) {}
    toastNotify('Your account has been deleted', 4000);
    setTimeout(function () { location.reload(); }, 1200);
  });

  // Ensure a profiles row exists for the current user (upsert).
  // Only non-empty fields are sent: with merge-duplicates a partial payload touches
  // just those columns, so a blank local profile can never wipe a saved name.
  async function seedProfile(session) {
    var cfg = supabaseCfg();
    if (!cfg.url || !cfg.key || !session) return;
    var uid = session.user && session.user.id;
    if (!uid) return;
    var p = db.profile || {};
    var body = { id: uid }, hasValue = false;
    ['name', 'area', 'desire'].forEach(function (k) {
      var v = (p[k] || '').trim();
      if (v) { body[k] = v; hasValue = true; }
    });
    if (!hasValue) return;
    await sbFetch('/rest/v1/profiles?on_conflict=id', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify(body)
    });
  }

  // Save name/area/desire: write local always, upsert to Supabase when signed in
  async function persistProfile() {
    var s = savedSession();
    if (s && supabaseCfg().url && supabaseCfg().key) {
      try {
        await seedProfile(s);
      } catch (e) {}
    }
  }

  // Pull the saved profile back from Supabase and merge it into local state.
  // Without this the name only ever lived in this browser's localStorage and
  // reverted to the "Your Name" placeholder on a new device or after a cache clear.
  async function loadProfile(session) {
    var cfg = supabaseCfg();
    var uid = session && session.user && session.user.id;
    if (!cfg.url || !uid) return;
    try {
      var res = await sbFetch('/rest/v1/profiles?id=eq.' + encodeURIComponent(uid) + '&select=name,area,desire');
      if (!res.ok) return;
      var rows = await res.json();
      var row = rows && rows[0];
      if (!row) return;
      db.profile = db.profile || {};
      // A value saved on the account wins; blank columns never overwrite local edits.
      ['name', 'area', 'desire'].forEach(function (k) {
        var v = (row[k] || '').trim();
        if (v) db.profile[k] = v;
      });
      save();
      renderProfile();
      renderToday();
    } catch (e) { console.warn('loadProfile:', e); }
  }

  function refreshAccount() {
    var s = savedSession();
    if (s) loadProfile(s);
    if (s) loadUserContent(s);
    if ($('#acctSignedIn')) $('#acctSignedIn').classList.toggle('hidden', !s);
    if ($('#acctSignedOut')) $('#acctSignedOut').classList.toggle('hidden', !!s);
    if (s && $('#acctEmailLabel')) {
      $('#acctEmailLabel').textContent = s.user && s.user.email ? s.user.email : 'Signed in';
    }
    if ($('#acctLoading')) $('#acctLoading').classList.add('hidden');
    if (typeof loadSavedVoices === 'function') loadSavedVoices();
    // 登录态变化会影响账本归属（用户 token vs 设备号），重新拉一次余额
    loadCredits();
  }

  function renderProfile() {
    var p = db.profile && db.profile !== null ? db.profile : defaults.profile;
    var alpha = (p.name || '').trim();
    if ($('#pfName')) $('#pfName').value = alpha;
    if ($('#pfDesire')) $('#pfDesire').value = (p.desire || '').trim();
    if ($('#profileName')) $('#profileName').textContent = alpha || 'Your Name';
    if ($('#profileArea')) {
      if (p.area) $('#profileArea').textContent = p.area + ' · Primary focus';
      else $('#profileArea').textContent = 'Tap edit below to personalize';
    }
    if ($('#profileMono')) $('#profileMono').textContent = alpha ? alpha.charAt(0).toUpperCase() : '✦';
    if ($('#dsUserName')) $('#dsUserName').textContent = alpha || 'Your Name';
    if ($('#dsUserMono')) $('#dsUserMono').textContent = alpha ? alpha.charAt(0).toUpperCase() : '✦';
    if ($('#dsUserSub')) $('#dsUserSub').textContent = p.area ? (p.area + ' · View profile') : 'View profile';
    if ($('#pfCats')) {
      $$('#pfCats .chip').forEach(function (c) { c.classList.toggle('active', c.dataset.cat === p.area); });
    }
  }
  $$('#pfCats .chip').forEach(function (c) {
    c.addEventListener('click', function () {
      $$('#pfCats .chip').forEach(function (x) { x.classList.remove('active'); });
      c.classList.add('active');
      db.profile = db.profile || {}; db.profile.area = c.dataset.cat;
      save(); renderProfile(); persistProfile();
    });
  });
  if ($('#pfSave')) $('#pfSave').addEventListener('click', function () {
    db.profile = db.profile || {};
    db.profile.name = $('#pfName').value.trim();
    db.profile.desire = $('#pfDesire').value.trim();
    save(); renderProfile(); renderToday();
    persistProfile();
    var ok = $('#pfSaved');
    if (ok) { ok.classList.remove('hidden'); setTimeout(function () { ok.classList.add('hidden'); }, 1600); }
  });
  var _profileFromTab = null;
  if ($('#profileBtn')) $('#profileBtn').addEventListener('click', function () {
    var cur = null;
    $$('.tab-page').forEach(function (p) { if (p.classList.contains('active')) cur = p.id; });
    if (cur === 'tab-profile') {
      goTab(_profileFromTab || 'tab-future');
      _profileFromTab = null;
    } else {
      _profileFromTab = cur || 'tab-future';
      goTab('tab-profile');
    }
  });
  /* ═══════ Google OAuth 回调（implicit flow：token 放在 URL hash 里带回来）═══════ */
  async function handleOAuthRedirect() {
    var h = location.hash || '';
    if (h.indexOf('access_token=') === -1 && h.indexOf('error') === -1) return false;
    var p = {};
    h.replace(/^#/, '').split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      if (i < 0) return;
      p[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
    });
    // 立刻清掉地址栏里的 token：既避免刷新时重复消费，也避免被复制外泄
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    if (p.error) {
      openLoginModal('Google sign-in was cancelled or failed. Please try again ✦');
      lmMsg(p.error_description || p.error);
      return true;
    }
    if (!p.access_token) return false;
    var session = {
      access_token: p.access_token,
      refresh_token: p.refresh_token || null,
      expires_in: p.expires_in || null,
      expires_at: p.expires_at || null,
      token_type: p.token_type || 'bearer',
      user: null
    };
    setSession(session);
    // 拿一次用户信息：loadProfile / 账号页邮箱都依赖 session.user.id
    try {
      var res = await sbFetch('/auth/v1/user');
      if (res.ok) { session.user = await res.json(); setSession(session); }
    } catch (e) { console.warn('oauth user:', e); }
    try { await loadProfile(session); await seedProfile(session); } catch (e) {}
    closeLoginModal();
    // Google 登录不带注册时的元数据 → 缺 age_ok 时补一次年龄确认
    enforceAgeGate(session);
    // type=signup = 这是「邮箱验证链接」回调：给一个需手动点 Close 才消失的成功提示
    if (p.type === 'signup') { showSignupDoneModal(); } else { toastNotify('Signed in ✓'); }
    return true;
  }

  renderProfile();
  handleOAuthRedirect().then(function () {
    if ($('#acctSignedIn') || $('#acctSignedOut') || $('#acctLoading')) refreshAccount();
  });

  // 已登录的老账号（本次上线前注册的）：缺 16+ 确认时，进来先补一次，不做就无法继续使用
  (async function () {
    try {
      var s = savedSession();
      if (!s || !s.access_token) return;
      if (!s.user) {
        // 老会话可能没缓存 user，取一次再判断；取不到就跳过，避免误挡正常浏览
        var res = await sbFetch('/auth/v1/user');
        if (res.ok) { s.user = await res.json(); setSession(s); }
      }
      enforceAgeGate(s);
    } catch (e) { console.warn('age gate boot:', e); }
  })();

  /* ═══════ 主题：固定 Prism White（2026-10-19 用户要求删除切换器，暂固定单一主题） ═══════ */
  document.documentElement.setAttribute('data-theme', 'prism');
  try { localStorage.removeItem('luminara_theme_v1'); } catch (e) {}

  /* ═══════ AI Vision (OpenRouter: GPT Image 2 & MiniMax H3 Max) ═══════ */
  var aiKeys = db.aiKeys || {};
  var aiPhotoRefs = [], aiPhotoAspect = '1:1';
  var AI_PHOTO_MAX = 5;
  var aiPhotoAspectSel = '3:4', aiVideoAspectSel = '3:4';
  var aiVideoRefB64 = null;
  var currentAiSubTab = 'home';
  var currentGalleryFilter = 'all';

  function aiHasKeys() {
    return !!(aiKeys.openrouterKey || aiKeys.key);
  }
  function aiStatus(msg, type) {
    var pEl = $('#aiPhotoStatus');
    var vEl = $('#aiVideoStatus');
    var gEl = $('#aiStatus');
    [pEl, vEl, gEl].forEach(function (el) {
      if (!el) return;
      el.textContent = msg || '';
      el.className = 'ai-status-banner' + (type ? ' ' + type : '');
    });
  }
  function aiKeyStateTxt() {
    return aiHasKeys() ? 'Custom Key' : 'Supabase Cloud Key (Active)';
  }
  function updateKeyStateLabels() {
    var txt = aiKeyStateTxt();
    document.querySelectorAll('.ai-key-state-label, #aiKeyState').forEach(function (el) {
      el.textContent = txt;
    });
  }

  /* Sub-tab Switching: Photo Studio vs Video Studio */
  function updateUseRecentPhotoBtn() {
    var btn = $('#aiBtnUseRecentPhoto');
    if (!btn) return;
    var lastPhoto = (db.aiVision || []).filter(function (v) { return v.kind === 'photo'; })[0];
    if (lastPhoto && lastPhoto.url && !aiVideoRefB64) {
      btn.classList.remove('hidden');
    } else {
      btn.classList.add('hidden');
    }
  }

  /* 视频生成暂时下线（敬请期待）：前后端逻辑全部保留，只把入口文案与生成动作拦住。
     恢复时把 VIDEO_COMING_SOON 改成 false，并同步打开边缘函数的 VIDEO_GENERATION_ENABLED。 */
  var VIDEO_COMING_SOON = true;
  (function applyVideoComingSoon() {
    if (!VIDEO_COMING_SOON) return;
    var card = $('#aiCardVideo');
    if (card) {
      var tag = card.querySelector('.ai-mode-tag');
      if (tag) tag.textContent = 'Coming Soon';
    }
    var btn = $('#aiBtnVideo');
    if (btn) {
      var title = btn.querySelector('.ai-btn-title');
      if (title) title.textContent = '🎬 Motion Video · Coming Soon';
      var sub = btn.querySelector('.ai-btn-sub');
      if (sub) sub.textContent = 'Not available yet — we are still polishing it';
    }
    var cancel = $('#aiBtnVideoCancel');
    if (cancel) cancel.classList.add('hidden');
  })();

  function setAiSubTab(tab) {
    if (tab !== 'home' && tab !== 'photo' && tab !== 'video') tab = 'home';
    currentAiSubTab = tab;
    if (db) {
      db.aiVisionSubTab = tab;
      save();
    }

    var homeEl = $('#aiModeHome');
    var panelPhoto = $('#aiPanelPhoto');
    var panelVideo = $('#aiPanelVideo');

    if (homeEl) homeEl.classList.toggle('hidden', tab !== 'home');
    if (panelPhoto) panelPhoto.classList.toggle('active', tab === 'photo');
    if (panelVideo) panelVideo.classList.toggle('active', tab === 'video');

    // Context synchronization: if destination prompt is blank, copy over from other studio
    var photoPrompt = $('#aiPhotoPrompt');
    var videoPrompt = $('#aiVideoPrompt');
    if (tab === 'video' && videoPrompt && !videoPrompt.value.trim() && photoPrompt && photoPrompt.value.trim()) {
      videoPrompt.value = photoPrompt.value.trim();
      videoPrompt.dispatchEvent(new Event('input'));
    } else if (tab === 'photo' && photoPrompt && !photoPrompt.value.trim() && videoPrompt && videoPrompt.value.trim()) {
      photoPrompt.value = videoPrompt.value.trim();
      photoPrompt.dispatchEvent(new Event('input'));
    }

    updateUseRecentPhotoBtn();
  }

  var aiModeCards = document.querySelectorAll('.ai-mode-card');
  aiModeCards.forEach(function (c) {
    c.addEventListener('click', function () { setAiSubTab(c.dataset.subtab); });
  });
  var aiBackBtns = document.querySelectorAll('.ai-back-btn');
  aiBackBtns.forEach(function (b) {
    b.addEventListener('click', function () { setAiSubTab('home'); });
  });

  // Character counter for legacy Prompt
  var legacyPromptEl = $('#aiPrompt');
  if (legacyPromptEl) {
    legacyPromptEl.addEventListener('input', function () {
      var len = (this.value || '').length;
      var counter = $('#aiCharCount');
      if (counter) counter.textContent = len + ' / 800';
    });
  }

  // Inspiration Pills
  var inspirePills = document.querySelectorAll('.ai-inspire-pill');
  if (inspirePills && inspirePills.length) {
    inspirePills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        var text = this.getAttribute('data-prompt') || '';
        var target = this.getAttribute('data-target');
        var targetEl = null;
        if (target === 'photo') {
          targetEl = $('#aiPhotoPrompt');
        } else if (target === 'video') {
          targetEl = $('#aiVideoPrompt');
        } else {
          targetEl = (currentAiSubTab === 'video') ? $('#aiVideoPrompt') : $('#aiPhotoPrompt');
        }
        if (!targetEl) targetEl = $('#aiPhotoPrompt') || $('#aiVideoPrompt') || $('#aiPrompt');

        if (targetEl) {
          targetEl.value = text;
          targetEl.dispatchEvent(new Event('input'));
          targetEl.focus();
        }
      });
    });
  }

  // Interactive AI Video Prompt Director: enrich & clarify user intent
  var aiBtnOptimize = $('#aiBtnOptimizePrompt');
  if (aiBtnOptimize) {
    aiBtnOptimize.addEventListener('click', function () {
      var targetInput = $('#aiVideoPrompt') || $('#aiPrompt');
      var text = (targetInput && targetInput.value || '').trim();
      if (!text) {
        aiStatus('Please enter your motion scene prompt or keywords first. The AI Director will expand it into cinematic shot directions.', 'error');
        if (targetInput) targetInput.focus();
        return;
      }

      var origBtnHtml = aiBtnOptimize.innerHTML;
      aiBtnOptimize.disabled = true;
      aiBtnOptimize.innerHTML = '<span>⏳ Director Composing…</span>';
      aiStatus('🎬 Calling AI Director to develop cinematic shot directions…', 'running');

      var userKey = aiKeys.openrouterKey || aiKeys.key || '';
      var srcInput = aiVideoRefB64 || (aiPhotoRefs[0] && aiPhotoRefs[0].b64);
      if (!srcInput) {
        var lastPhoto = (db.aiVision || []).filter(function (v) { return v.kind === 'photo'; })[0];
        if (lastPhoto && lastPhoto.url && lastPhoto.url.startsWith('data:')) {
          srcInput = lastPhoto.url;
        }
      }

      var optPayload = {
        prompt: text,
        quality_mode: currentCameraQuality,
        camera_quality: (IPHONE_TEXTURE_PROMPTS[currentCameraQuality] || {}).badge,
        image: srcInput || undefined
      };
      if (userKey) optPayload.openrouterKey = userKey;

      callUnifiedApi('optimize-video-prompt', optPayload)
        .then(function (res) {
          return res.json().then(function (data) {
            if (isCreditBlocked(res, data)) throw creditBlocked();
            if (!res.ok || (data && data.error)) {
              throw new Error((data && data.error) || ('Director service error (' + res.status + ')'));
            }
            applyCreditUsage(data);
            return data;
          });
        })
        .then(function (data) {
          aiBtnOptimize.disabled = false;
          aiBtnOptimize.innerHTML = origBtnHtml;
          updateCostBadges();
          if (data && data.success && data.optimizedPrompt) {
            if (targetInput) {
              targetInput.value = data.optimizedPrompt;
              targetInput.dispatchEvent(new Event('input'));
              targetInput.focus();
              targetInput.classList.add('ai-prompt-highlight');
              setTimeout(function () { targetInput.classList.remove('ai-prompt-highlight'); }, 2000);
            }
            var modelUsed = data.model || 'AI Director';
            aiStatus('✨ Cinematic shot directions composed by ' + modelUsed + '! Ready to generate or refine.', 'success');
          } else {
            var errMsg = (data && (data.error || data.message)) ? (data.error || data.message) : 'Unable to polish prompt; original prompt kept.';
            aiStatus('Director note: ' + errMsg, 'error');
          }
        })
        .catch(function (err) {
          aiBtnOptimize.disabled = false;
          aiBtnOptimize.innerHTML = origBtnHtml;
          updateCostBadges();
          if (err && err.__creditBlock) return;
          console.warn('[Prompt Optimizer] Error:', err);
          aiStatus('Director note: ' + err.message + ' (System will still auto-optimize upon generation)', 'error');
        });
    });
  }

  // Reference Photos: Photo Studio Upload & Dropzone (multiple, 1–5 required)
  var photoDropEl = $('#aiPhotoDrop') || $('#aiDrop');
  var photoFileInput = $('#aiPhotoFile') || $('#aiPhoto');
  function renderPhotoThumbs() {
    var box = $('#aiPhotoPrevBox') || $('#aiPrevBox');
    if (!box) return;
    box.innerHTML = '';
    aiPhotoRefs.forEach(function (ref, i) {
      var t = document.createElement('div');
      t.className = 'ai-thumb';
      var img = document.createElement('img');
      img.src = ref.b64;
      var x = document.createElement('button');
      x.type = 'button'; x.className = 'ai-thumb-x'; x.textContent = '×';
      x.addEventListener('click', function () {
        aiPhotoRefs.splice(i, 1);
        if (aiPhotoRefs.length) aiPhotoAspect = aiPhotoRefs[0].aspect;
        renderPhotoThumbs();
      });
      t.appendChild(img); t.appendChild(x);
      box.appendChild(t);
    });
    box.classList.toggle('hidden', aiPhotoRefs.length === 0);
    var clr = $('#aiPhotoPrevClear') || $('#aiPrevClear');
    if (clr) clr.classList.toggle('hidden', aiPhotoRefs.length === 0);
  }
  /* 上传声明：照片必须是本人、16+、非他人私密影像。
     这是条款层的限制（阻断「我不知道」抗辩），不是技术识别——未勾选就不收文件。
     未勾选时：勾选框抖动 + 显示小提示，让用户立刻知道要勾哪里。 */
  var ATTEST_UI = {
    photo: { sel: '#aiPhotoAttest', wrap: '#aiPhotoAttestWrap', hint: '#aiPhotoAttestHint' },
    video: { sel: '#aiVideoAttest', wrap: '#aiVideoAttestWrap', hint: '#aiVideoAttestHint' }
  };
  function photoAttestOk(kind) {
    var ui = ATTEST_UI[kind] || {};
    var c = $(ui.sel), hint = $(ui.hint), ok = !!(c && c.checked);
    if (ok) { if (hint) hint.classList.add('hidden'); return true; }
    var wrap = $(ui.wrap);
    if (wrap) {
      wrap.classList.remove('shake');
      void wrap.offsetWidth; // 重排一次，保证连续点击也能重新播放动画
      wrap.classList.add('shake');
    }
    if (hint) hint.classList.remove('hidden');
    aiStatus('Please tick “This photo is of me” to continue.', 'error');
    return false;
  }
  ['photo', 'video'].forEach(function (kind) {
    var c = $(ATTEST_UI[kind].sel);
    if (c) c.addEventListener('change', function () {
      if (c.checked && $(ATTEST_UI[kind].hint)) $(ATTEST_UI[kind].hint).classList.add('hidden');
    });
  });
  if (photoDropEl && photoFileInput) {
    photoDropEl.addEventListener('click', function () {
      if (!photoAttestOk('photo')) return; // 未勾选直接拦在打开文件选择器之前
      photoFileInput.click();
    });
    photoDropEl.addEventListener('dragover', function (e) {
      e.preventDefault();
      photoDropEl.style.borderColor = 'var(--accent)';
    });
    photoDropEl.addEventListener('dragleave', function () {
      photoDropEl.style.borderColor = '';
    });
    function handlePhotoFiles(files) {
      var list = Array.prototype.slice.call(files || []);
      if (!list.length) return;
      if (!photoAttestOk('photo')) { if (photoFileInput) photoFileInput.value = ''; return; }
      var remaining = AI_PHOTO_MAX - aiPhotoRefs.length;
      if (remaining <= 0) { aiStatus('You can attach at most ' + AI_PHOTO_MAX + ' reference photos.', 'error'); return; }
      list.filter(function (fl) { return fl.type.indexOf('image/') === 0; }).forEach(function (fl) {
        if (aiPhotoRefs.length < AI_PHOTO_MAX) processAiPhotoRef(fl);
      });
      if (list.length > remaining) aiStatus('Only the first ' + AI_PHOTO_MAX + ' reference photos were kept.', 'error');
      if (photoFileInput) photoFileInput.value = '';
      renderPhotoThumbs();
    }
    photoDropEl.addEventListener('drop', function (e) {
      e.preventDefault();
      photoDropEl.style.borderColor = '';
      if (e.dataTransfer) handlePhotoFiles(e.dataTransfer.files);
    });
    photoFileInput.addEventListener('change', function () {
      handlePhotoFiles(this.files);
    });
  }

  function processAiPhotoRef(f) {
    compressImage(f, function (data, detectedAspect) {
      if (!data) {
        aiStatus('Unable to read photo. Please select another image file.', 'error');
        return;
      }
      if (aiPhotoRefs.length >= AI_PHOTO_MAX) return;
      aiPhotoRefs.push({ b64: data, aspect: detectedAspect || '1:1' });
      aiPhotoAspect = aiPhotoRefs[0].aspect;
      renderPhotoThumbs();
      aiStatus('Reference attached (' + aiPhotoRefs.length + '/' + AI_PHOTO_MAX + '). Likeness will be preserved.', 'success');
    });
  }

  var photoPrevClear = $('#aiPhotoPrevClear') || $('#aiPrevClear');
  if (photoPrevClear) {
    photoPrevClear.addEventListener('click', function () {
      aiPhotoRefs = [];
      aiPhotoAspect = '1:1';
      if (photoFileInput) photoFileInput.value = '';
      renderPhotoThumbs();
      aiStatus('');
    });
  }

  // Reference Photos: Video Studio First-Frame Anchor Upload & Dropzone
  var videoDropEl = $('#aiVideoDrop');
  var videoFileInput = $('#aiVideoPhotoFile');
  if (videoDropEl && videoFileInput) {
    videoDropEl.addEventListener('click', function () {
      if (!photoAttestOk('video')) return;
      videoFileInput.click();
    });
    videoDropEl.addEventListener('dragover', function (e) {
      e.preventDefault();
      videoDropEl.style.borderColor = 'var(--accent)';
    });
    videoDropEl.addEventListener('dragleave', function () {
      videoDropEl.style.borderColor = '';
    });
    videoDropEl.addEventListener('drop', function (e) {
      e.preventDefault();
      videoDropEl.style.borderColor = '';
      var dt = e.dataTransfer;
      var f = dt && dt.files && dt.files[0];
      if (f && f.type.indexOf('image/') === 0) {
        if (!photoAttestOk('video')) return;
        processAiVideoAnchor(f);
      }
    });
    videoFileInput.addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      if (!photoAttestOk('video')) { this.value = ''; return; }
      processAiVideoAnchor(f);
    });
  }

  function processAiVideoAnchor(f) {
    compressImage(f, function (data) {
      if (!data) {
        aiStatus('Unable to read image file.', 'error');
        return;
      }
      aiVideoRefB64 = data;
      var prevImg = $('#aiVideoPrevImg');
      var prevBox = $('#aiVideoPrevBox');
      if (prevImg) prevImg.src = data;
      if (prevBox) prevBox.classList.remove('hidden');
      updateUseRecentPhotoBtn();
      aiStatus('First-frame portrait attached. Motion and likeness will be preserved from this anchor.', 'success');
    });
  }

  var videoPrevClear = $('#aiVideoPrevClear');
  if (videoPrevClear) {
    videoPrevClear.addEventListener('click', function () {
      aiVideoRefB64 = null;
      var prevBox = $('#aiVideoPrevBox');
      if (prevBox) prevBox.classList.add('hidden');
      if (videoFileInput) videoFileInput.value = '';
      updateUseRecentPhotoBtn();
      aiStatus('');
    });
  }

  // Use recent generated photo as video anchor
  if ($('#aiBtnUseRecentPhoto')) {
    $('#aiBtnUseRecentPhoto').addEventListener('click', function () {
      var lastPhoto = (db.aiVision || []).filter(function (v) { return v.kind === 'photo'; })[0];
      if (lastPhoto && lastPhoto.url) {
        aiVideoRefB64 = lastPhoto.url;
        var prevImg = $('#aiVideoPrevImg');
        var prevBox = $('#aiVideoPrevBox');
        if (prevImg) prevImg.src = lastPhoto.url;
        if (prevBox) prevBox.classList.remove('hidden');
        updateUseRecentPhotoBtn();
        aiStatus('✦ Set latest generated portrait as first-frame anchor!', 'success');
      }
    });
  }

  // Key Configuration Drawers & Handlers
  function toggleKeyDrawer(drawerId, inputId) {
    var box = $(drawerId);
    if (!box) return;
    box.classList.toggle('hidden');
    if (!box.classList.contains('hidden')) {
      var input = $(inputId);
      if (input) input.value = aiKeys.openrouterKey || aiKeys.key || '';
    }
  }

  function saveCustomKey(inputId, drawerId) {
    var input = $(inputId);
    var val = input ? input.value.trim() : '';
    aiKeys.openrouterKey = val;
    aiKeys.key = val;
    db.aiKeys = aiKeys;
    save();
    updateKeyStateLabels();
    aiStatus(val ? 'OpenRouter API Key saved successfully.' : 'Custom key cleared. Default system key will be used.', 'success');
    var box = $(drawerId);
    if (box) box.classList.add('hidden');
  }

  if ($('#aiKeyTogglePhoto')) {
    $('#aiKeyTogglePhoto').addEventListener('click', function () { toggleKeyDrawer('#aiKeyBoxPhoto', '#aiKeyPhoto'); });
  }
  if ($('#aiKeySavePhoto')) {
    $('#aiKeySavePhoto').addEventListener('click', function () { saveCustomKey('#aiKeyPhoto', '#aiKeyBoxPhoto'); });
  }
  if ($('#aiKeyToggleVideo')) {
    $('#aiKeyToggleVideo').addEventListener('click', function () { toggleKeyDrawer('#aiKeyBoxVideo', '#aiKeyVideo'); });
  }
  if ($('#aiKeySaveVideo')) {
    $('#aiKeySaveVideo').addEventListener('click', function () { saveCustomKey('#aiKeyVideo', '#aiKeyBoxVideo'); });
  }
  if ($('#aiKeyToggle')) {
    $('#aiKeyToggle').addEventListener('click', function () { toggleKeyDrawer('#aiKeyBox', '#aiKey'); });
  }
  if ($('#aiKeySave')) {
    $('#aiKeySave').addEventListener('click', function () { saveCustomKey('#aiKey', '#aiKeyBox'); });
  }

  // ═══════════════ Camera Aesthetic & Quality Selector (iPhone Textures) ═══════════════
  var currentCameraQuality = (db && db.cameraQuality) ? db.cameraQuality : 'iphone7'; // Default to Texture

  var IPHONE_TEXTURE_PROMPTS = {
    iphonex: {
      key: 'iphonex',
      label: 'Documentary',
      badge: 'iPhone X',
      qualityParam: 'low',
      hint: 'Documentary (Native Camera · ~$0.006)',
      modifier: ', shot on Apple iPhone X camera, 28mm f/1.8 lens, authentic everyday smartphone snapshot, candid casual photography, natural true-to-life Apple color science, warm flattering skin tones, authentic skin micro-textures, zero artificial beauty smoothing, realistic dynamic range, subtle organic sensor grain in shadows, gentle natural lens flare, candid raw camera roll photo',
      videoModifier: 'Shot on Apple iPhone X rear camera, 4K 30fps handheld smartphone video, authentic iPhone X video recording aesthetic, 28mm f/1.8 lens with optical image stabilization, natural handheld micro-camera movement and subtle breathing, authentic smartphone auto-exposure adjustment, realistic motion blur, true-to-life Apple color science, warm natural skin tones without plastic AI smoothing, authentic skin pores and texture, candid smartphone vlog footage, unedited camera roll realism, natural ambient lighting, zero CGI or cartoonish gloss'
    },
    iphone16pro: {
      key: 'iphone16pro',
      label: 'HD',
      badge: 'iPhone 16 Pro',
      qualityParam: 'low',
      hint: 'HD (Low ~$0.006)',
      modifier: ', shot on iPhone 16 Pro Max 48MP camera, 24mm f/1.78 lens, Apple Photonic Engine processing, Smart HDR 5, ultra-clean sharp focus, crisp optical clarity, natural skin micro-textures, true-to-life modern Apple color science, balanced highlights, clean shadows, premium commercial smartphone photography, high resolution candid portrait',
      videoModifier: 'Shot on iPhone 16 Pro Max 4K 60fps HDR video, Apple Action Mode stabilization, crisp optical clarity, Photonic Engine true-to-life color rendering, subtle handheld movement, natural skin detail, premium smartphone footage'
    },
    iphone7: {
      key: 'iphone7',
      label: 'Texture',
      badge: 'iPhone 7',
      qualityParam: 'low',
      hint: 'Texture (Low ~$0.006)',
      modifier: ', shot on Apple iPhone 7 back camera, 28mm f/1.8 lens, authentic everyday snapshot, candid casual photography, subtle sensor noise, soft digital grain, natural slightly warm Apple color science, realistic raw dynamic range, unedited camera roll photo, slight motion blur, casual authentic lighting, no oversaturation, no artificial HDR halo, nostalgic mobile photography aesthetic',
      videoModifier: 'Shot on Apple iPhone 7 1080p video, 28mm lens, authentic early smartphone video look, subtle digital grain, warm nostalgic Apple color tones, casual handheld movement, raw snapshot video'
    }
  };

  function buildAdaptivePrompt(userPrompt, styleKey, hasImage) {
    var raw = (userPrompt || '').trim();
    var pLower = raw.toLowerCase();
    var isIphone7 = styleKey === 'iphone7';
    var isIphoneX = styleKey === 'iphonex';

    // 1. Conflict Check: Focal Length & Lens (焦段与景别)
    var hasCustomFocal = /(\b\d+mm\b|\btelephoto\b|\bmacro\b|\bclose-up\b|\bultra-wide\b|\bfisheye\b|\bwide-angle\b|\bzoom\b|长焦|微距|特写|大特写|超广角|鱼眼|\d+毫米|\d+mm)/i.test(pLower);

    // 2. Conflict Check: Color Temperature / Style (色温与色彩风格)
    var hasCoolTone = /(\b(cool|cold|blue|ice|frost|cyan|neon|cyberpunk)\b|冷调|冷色|偏冷|蓝调|赛博朋克|霓虹)/i.test(pLower);
    var hasMonochrome = /(\b(black and white|b&w|monochrome|grayscale|noir)\b|黑白|单色|灰度)/i.test(pLower);
    var hasWarmTone = /(\b(warm|golden hour|sunset|amber)\b|暖色|暖调|黄昏|金黄|夕阳)/i.test(pLower);

    // 3. Conflict Check: Texture / Grain (颗粒感与清晰度)
    var hasExplicitClean = /(\b(crystal clear|clean|no noise|no grain|sharp|ultra sharp)\b|高清|高画质|无噪点|无颗粒|极致清晰)/i.test(pLower);
    var hasExplicitGrain = /(\b(film grain|vintage|retro|grainy|lo-fi|polaroid)\b|胶片|噪点|颗粒|复古|老照片|拍立得)/i.test(pLower);

    // 4. Conflict Check: Camera Gear override (相机品牌)
    var hasCustomCamera = /(\b(sony|canon|nikon|fuji|fujifilm|leica|hasselblad|dslr)\b|佳能|索尼|尼康|富士|徕卡|哈苏|单反)/i.test(pLower);

    var parts = [];

    // Camera Body
    if (!hasCustomCamera) {
      if (isIphoneX) {
        parts.push('shot on Apple iPhone X camera');
      } else if (isIphone7) {
        parts.push('shot on Apple iPhone 7 back camera');
      } else {
        parts.push('shot on iPhone 16 Pro Max 48MP camera');
      }
    }

    // Focal length / Lens (only if user hasn't specified custom focal/lens)
    if (!hasCustomFocal) {
      parts.push((isIphoneX || isIphone7) ? '28mm f/1.8 lens' : '24mm f/1.78 lens');
    }

    // Color Science & Lighting
    if (hasMonochrome) {
      parts.push('fine-art monochrome black-and-white tonal depth, rich deep blacks, refined contrast');
    } else if (hasCoolTone) {
      parts.push('accurate Apple true-tone white balance rendering cool highlights, natural color fidelity');
    } else if (hasWarmTone) {
      parts.push('natural warm Apple color science, warm ambient illumination, no oversaturation');
    } else {
      if (isIphoneX) {
        parts.push('authentic Apple iPhone X color science, warm natural flattering skin tones, no plastic AI smoothing, subtle organic sensor grain, candid everyday smartphone photo');
      } else if (isIphone7) {
        parts.push('natural slightly warm Apple color science, casual authentic lighting, no oversaturation');
      } else {
        parts.push('Apple Photonic Engine processing, Smart HDR 5, true-to-life modern Apple color science, balanced highlights, clean shadows');
      }
    }

    // Texture, grain & sharpness
    if (isIphoneX) {
      parts.push('warm natural skin tones, authentic skin micro-textures, zero artificial beauty smoothing, candid real camera roll photo');
    } else if (isIphone7) {
      if (hasExplicitClean) {
        parts.push('authentic casual snapshot, unedited camera roll photo');
      } else {
        parts.push('authentic everyday snapshot, candid casual photography, subtle sensor noise, soft digital grain, realistic raw dynamic range, unedited camera roll photo, slight natural motion blur');
      }
    } else {
      if (hasExplicitGrain) {
        parts.push('natural skin micro-textures, true-to-life depth');
      } else {
        parts.push('ultra-clean sharp focus, crisp optical clarity, natural skin micro-textures');
      }
    }

    if (hasImage) {
      // Image-to-Image editing mode:
      // Focus strictly on the user request, preserving the original scene, identity, pose, and context.
      // DO NOT inject camera hardware, lens mm, or selfie keywords which hijack the scene.
      return 'In the reference image, make this modification: ' + raw + '. Keep the exact same person, face, facial features, hair, body, pose, and background environment intact, only modifying what is requested.';
    }

    // If no reference photo, add standard portrait closing
    if (isIphoneX) {
      parts.push('natural handheld mobile photography, authentic camera roll snapshot');
    } else if (isIphone7) {
      parts.push('nostalgic mobile photography aesthetic');
    } else {
      parts.push('premium commercial smartphone photography, high resolution candid portrait');
    }

    return raw + ', ' + parts.join(', ');
  }

  function expandIntentIfShort(raw, hasImage) {
    if (!raw) return '';
    var text = raw.trim();
    // If it's already a detailed English prompt (over 55 chars of Latin words), return as-is
    if (text.length > 55 && /^[a-zA-Z0-9\s,.'"-]+$/.test(text)) {
      return text;
    }

    // Check common high-level intent patterns and translate into concrete visual scenes
    if (/旅行|旅游|度假|去玩|散心|travel|vacation|holiday|trip/i.test(text)) {
      return 'on a luxury scenic vacation, leisurely walking along a sunlit Mediterranean coastal promenade overlooking turquoise ocean waters, gentle sea breeze swaying her dark hair, holding a refreshing iced drink, confident serene smile, vibrant travel holiday atmosphere';
    }
    if (/台上|演讲|发言|发布会|讲座|keynote|speech|stage/i.test(text)) {
      return 'giving a confident inspiring presentation on a modern illuminated amphitheater stage, poised posture, warm auditorium lighting, confident natural gestures, charismatic presence';
    }
    if (/咖啡|下午茶|街角|餐厅|cafe|coffee/i.test(text)) {
      return 'sitting at a charming sun-drenched outdoor Parisian café terrace, holding warm espresso cup, looking up with a radiant serene smile, chic casual attire, soft streetscape depth';
    }
    if (/沙滩|海边|海滩|海岸|beach|ocean|seaside/i.test(text)) {
      return 'walking barefoot on a warm golden sandy beach at sunset, gentle ocean waves lapping the shore, soft warm breeze, joyful serene expression, golden hour glow';
    }
    if (/开豪车|开车|豪车|跑车|驾驶|drive|luxury car/i.test(text)) {
      return 'sitting in the driver seat of a sleek luxury modern sports car, hands on the leather steering wheel, glancing towards the window with calm confident smile, city lights reflected';
    }
    if (/财富自由|成功|暴富|赚钱|富豪|rich|wealth|luxury|boss/i.test(text)) {
      return 'standing in a luxury penthouse overlooking the metropolitan city skyline at dusk, elegant modern attire, confident composed expression, warm architectural interior lighting';
    }
    if (/冥想|静心|瑜伽|沉思|meditation|zen|peace/i.test(text)) {
      return 'relaxing peacefully in a minimalist sunlit sanctuary surrounded by lush green foliage, tranquil serene breathing, soft dawn ambient glow';
    }

    // Default intent expansion if it's a short command like "让她..."
    var stripped = text.replace(/^(让[她他它你我]|请让[她他它你我]|帮[她他它你我]|安排[她他它你我])/g, '').trim();
    if (stripped) {
      return 'engaging in ' + stripped + ', smooth natural body movement, relaxed confident posture, authentic cinematic atmosphere';
    }
    return text;
  }

  function buildAdaptiveVideoPrompt(userPrompt, styleKey, hasImage) {
    var raw = (userPrompt || '').trim();
    var style = IPHONE_TEXTURE_PROMPTS[styleKey] || IPHONE_TEXTURE_PROMPTS.iphonex;
    var videoMod = style.videoModifier || IPHONE_TEXTURE_PROMPTS.iphonex.videoModifier;
    var intentEnriched = expandIntentIfShort(raw, hasImage);
    var audioNoDialogue = 'lips naturally relaxed or gentle closed smile, no singing, no spoken dialogue, no lip-sync, ambient environmental soundscape only';

    if (hasImage) {
      // Image-to-Video: With reference portrait anchored to the first frame
      return 'Starting seamlessly from the reference portrait in the first frame, the exact same person naturally: ' + intentEnriched + '. ' + videoMod + '. Seamless character and facial consistency with reference image, natural eye blinks and subtle breathing, smooth organic motion, ' + audioNoDialogue + '.';
    } else {
      // Text-to-Video:
      return intentEnriched + '. ' + videoMod + ', natural realistic character motion and lifelike presence, ' + audioNoDialogue + '.';
    }
  }

  function setCameraQuality(key) {
    if (!IPHONE_TEXTURE_PROMPTS[key]) return;
    currentCameraQuality = key;
    if (db) {
      db.cameraQuality = key;
      save();
    }
    var info = IPHONE_TEXTURE_PROMPTS[key];
    document.querySelectorAll('.ai-quality-card').forEach(function (card) {
      var q = card.getAttribute('data-quality');
      var isActive = q === key;
      card.classList.toggle('active', isActive);
      card.setAttribute('aria-checked', isActive ? 'true' : 'false');
    });

    var photoHint = $('#aiPhotoQualityHint');
    if (photoHint) photoHint.textContent = info.hint;
    var videoHint = $('#aiVideoQualityHint');
    if (videoHint) videoHint.textContent = info.label;
    var legacyHint = $('#aiQualitySelectedHint');
    if (legacyHint) legacyHint.textContent = info.hint;
  }

  document.querySelectorAll('.ai-quality-card').forEach(function (card) {
    card.addEventListener('click', function () {
      var q = this.getAttribute('data-quality');
      if (q) setCameraQuality(q);
    });
  });
  setCameraQuality(currentCameraQuality);

  // Aspect Ratio selectors (Photo & Video), default 3:4
  [['#aiPanelPhoto .ai-aspect-btn', function (v) { aiPhotoAspectSel = v; }],
   ['#aiPanelVideo .ai-aspect-btn', function (v) { aiVideoAspectSel = v; }]
  ].forEach(function (pair) {
    var selector = pair[0], setter = pair[1];
    var btns = Array.prototype.slice.call(document.querySelectorAll(selector));
    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        btns.forEach(function (b) {
          b.classList.remove('active');
          b.setAttribute('aria-checked', 'false');
        });
        this.classList.add('active');
        this.setAttribute('aria-checked', 'true');
        setter(this.getAttribute('data-aspect'));
      });
    });
  });

  // Helper to translate raw technical errors/safety blocks into human-readable guidance
  function formatFriendlyAiError(rawErr, kind) {
    var str = String(rawErr || '');
    var lower = str.toLowerCase();

    // 1. Sensitive/Safety/Moderation Policy Violations
    if (lower.indexOf('sensitive') !== -1 || lower.indexOf('safety') !== -1 || lower.indexOf('moderation') !== -1 || lower.indexOf('nsfw') !== -1 || lower.indexOf('content policy') !== -1 || lower.indexOf('blocked') !== -1) {
      if (kind === 'video') {
        return 'Content Filter: This video prompt was blocked by the content safety policy. The wording may read as suggestive or sensitive. Try a natural, non-suggestive scene description instead, e.g. "beach vacation fashion, natural light, cinematic", and avoid wording that describes body exposure or revealing attire.';
      }
      return 'Content Filter: This portrait prompt was blocked by the content safety policy. Avoid words that describe physical attraction, body exposure, or revealing attire (e.g. sexy, bikini, nude, revealing). Try neutral styling instead, e.g. "fashion portrait, beach vacation aesthetic, natural light".';
    }

    // 2. Face / Portrait detection or aspect ratio issues
    if (lower.indexOf('face') !== -1 || lower.indexOf('portrait') !== -1 || lower.indexOf('detect') !== -1) {
      return 'Portrait Analysis Notice: Could not detect a clear frontal face in the uploaded image. Please upload a well-lit, unobstructed selfie.';
    }

    // 3. Balance or Quota exhaustion
    if (lower.indexOf('credits') !== -1 || lower.indexOf('quota') !== -1 || lower.indexOf('balance') !== -1 || lower.indexOf('402') !== -1 || lower.indexOf('insufficient') !== -1) {
      return 'Account Balance Notice: OpenRouter API account has insufficient credits. Please top up or enter your custom key in Key Configuration above.';
    }

    // 4. Rate limits or Concurrent jobs
    if (lower.indexOf('rate limit') !== -1 || lower.indexOf('429') !== -1 || lower.indexOf('too many requests') !== -1 || lower.indexOf('concurrency') !== -1) {
      return 'Service Busy: Rate limit or queue concurrency reached. Please wait 30–60 seconds before trying again.';
    }

    // 5. Invalid duration/resolution parameters
    if (lower.indexOf('duration') !== -1 || lower.indexOf('resolution') !== -1 || lower.indexOf('invalid parameter') !== -1) {
      return 'Parameters Notice: 5s, 6s, 10s durations and 480p/768p resolutions supported. System calibrated automatically.';
    }

    // 6. Network or timeout
    if (lower.indexOf('timeout') !== -1 || lower.indexOf('longer than expected') !== -1) {
      return 'Rendering Notice: Cloud GPU is queueing during peak hours (renders take 1–2 mins). Please wait a moment.';
    }

    return (kind === 'video' ? 'Video generation note: ' : 'Portrait generation note: ') + str;
  }

  // Toggle Guidance Card
  var guidanceToggle = $('#aiGuidanceToggle');
  var guidanceBody = $('#aiGuidanceBody');
  var guidanceBtn = $('#aiGuidanceToggleBtn');
  if (guidanceToggle && guidanceBody) {
    guidanceToggle.addEventListener('click', function () {
      var isHidden = guidanceBody.classList.toggle('hidden');
      if (guidanceBtn) guidanceBtn.textContent = isHidden ? 'View Guidelines ▾' : 'Hide Guidelines ▴';
    });
  }

  /* Video Quality & Duration Selector (MiniMax H3 Max) */
  var currentVideoDuration = (db && db.videoDuration && db.videoDuration >= 5 && db.videoDuration <= 10) ? db.videoDuration : 5;
  var currentVideoResolution = '480p'; // 分辨率已固定为 480p，不再提供 UI 选择

  var VIDEO_PRICING = {
    '480p': {
      rate: 0.05,
      label: '480p Eco Smooth',
      hintPrefix: '480p Smooth',
      costs: { 5: '$0.25', 6: '$0.30', 10: '$0.50' }
    },
    '768p': {
      rate: 0.08,
      label: '768p Cinema HD',
      hintPrefix: '768p Cinema HD',
      costs: { 5: '$0.40', 6: '$0.48', 10: '$0.80' }
    }
  };

  function updateVideoPricingUI() {
    var p = VIDEO_PRICING[currentVideoResolution] || VIDEO_PRICING['480p'];

    var btn480 = $('#aiRes480p'), btn768 = $('#aiRes768p') || $('#aiRes720p');
    if (btn480 && btn768) {
      var is480 = currentVideoResolution === '480p';
      btn480.classList.toggle('active', is480);
      btn480.style.borderColor = is480 ? '#10b981' : 'var(--border)';
      btn480.style.background = is480 ? 'rgba(16,185,129,0.12)' : 'var(--surface-2)';
      btn480.style.color = is480 ? '#10b981' : 'var(--text-muted)';

      btn768.classList.toggle('active', !is480);
      btn768.style.borderColor = !is480 ? '#8b5cf6' : 'var(--border)';
      btn768.style.background = !is480 ? 'rgba(139,92,246,0.12)' : 'var(--surface-2)';
      btn768.style.color = !is480 ? '#8b5cf6' : 'var(--text-muted)';
    }

    var slider = $('#aiDurationSlider');
    if (slider) slider.value = currentVideoDuration;
    var durVal = $('#aiDurSliderValue');
    if (durVal) durVal.textContent = currentVideoDuration + 's';

    var btnVideoSub = $('#aiBtnVideo .ai-btn-sub');
    if (btnVideoSub) {
      btnVideoSub.textContent = currentVideoDuration + 's · ' + currentVideoResolution;
    }
    updateCostBadges();
  }

  function setVideoResolution(res) {
    if (res === '720p') res = '768p';
    if (res !== '480p' && res !== '768p') res = '480p';
    currentVideoResolution = res;
    if (db) {
      db.videoResolution = res;
      save();
    }
    updateVideoPricingUI();
  }

  function setVideoDuration(sec) {
    sec = Math.min(10, Math.max(5, parseInt(sec, 10) || 5));
    currentVideoDuration = sec;
    if (db) {
      db.videoDuration = sec;
      save();
    }
    updateVideoPricingUI();
  }

  if ($('#aiRes480p')) {
    $('#aiRes480p').addEventListener('click', function () { setVideoResolution('480p'); });
  }
  if ($('#aiRes768p')) {
    $('#aiRes768p').addEventListener('click', function () { setVideoResolution('768p'); });
  } else if ($('#aiRes720p')) {
    $('#aiRes720p').addEventListener('click', function () { setVideoResolution('768p'); });
  }

  var durationSlider = $('#aiDurationSlider');
  if (durationSlider) {
    durationSlider.addEventListener('input', function () {
      setVideoDuration(parseInt(durationSlider.value, 10));
    });
  }

  setVideoResolution(currentVideoResolution);
  setVideoDuration(currentVideoDuration);

  function fmtSec(s) {
    var m = Math.floor(s / 60), r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function pollVideoJob(jobId, customKey, statusEl, done) {
    var tries = 0;
    var start = Date.now();
    var finished = false;   // 保证 done 只回调一次（否则同一视频会被重复写入画廊）
    var inFlight = false;   // 上一轮探测还没返回时跳过本轮，避免请求堆积后同时命中 completed
    var timer;

    function finish(err, url) {
      if (finished) return;
      finished = true;
      clearInterval(timer);
      done(err, url);
    }
    // 用户中途关闭：停止轮询、不再回调 done（正在返回的那一轮结果会被 finished 丢弃）
    function cancel() {
      if (finished) return;
      finished = true;
      clearInterval(timer);
    }

    timer = setInterval(function () {
      if (finished || inFlight) return;
      inFlight = true;
      tries++;
      var secs = Math.round((Date.now() - start) / 1000);

      callUnifiedApi('vision-video-status', {
        jobId: jobId,
        openrouterKey: customKey || undefined
      })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        inFlight = false;
        if (finished) return;
        if (data.error && !data.status) {
          finish(data.error, null);
          return;
        }
        var st = data.status || 'processing';
        if (st === 'completed' || st === 'succeed') {
          var finalUrl = data.url;
          if (!finalUrl || finalUrl.startsWith('https://openrouter.ai/')) {
            var query = customKey ? ('?key=' + encodeURIComponent(customKey)) : '';
            finalUrl = '/api/ai/vision/video/content/' + encodeURIComponent(jobId) + query;
          }
          finish(null, finalUrl);
        } else if (st === 'failed') {
          finish(data.error || 'Video generation encountered an error. Please try again.', null);
        } else {
          aiStatus('Rendering cinematic video… ' + fmtSec(secs) + ' (' + st + ')', 'running');
          if (tries >= 120) { // 10 minutes timeout
            finish('Video rendering is taking longer than expected. Please check back shortly.', null);
          }
        }
      })
      .catch(function (err) {
        inFlight = false;
        if (tries >= 120) {
          finish(err.message || 'Network connection issue', null);
        }
      });
    }, 5000);

    return { cancel: cancel };
  }

  // 生成中状态：仅生成期间禁用按钮，防止重复提交；空输入改为点击时拦截并弹出提示
  var aiGenerating = false;
  var videoPollCtrl = null; // 当前视频轮询的取消句柄（中途关闭用）
  function syncAiGenerateBusy() {
    var btnPhoto = $('#aiBtnPhoto');
    var btnVideo = $('#aiBtnVideo');
    if (btnPhoto) btnPhoto.disabled = aiGenerating;
    if (btnVideo) btnVideo.disabled = aiGenerating;
  }
  function setVideoCancelVisible(on) {
    var b = $('#aiBtnVideoCancel');
    if (b) b.classList.toggle('hidden', !on);
  }
  // 中途关闭视频生成：停止轮询与等待，释放按钮，不再写入画廊
  if ($('#aiBtnVideoCancel')) {
    $('#aiBtnVideoCancel').addEventListener('click', function () {
      var ctrl = videoPollCtrl;
      videoPollCtrl = null;
      if (ctrl) ctrl.cancel();
      aiGenerating = false;
      syncAiGenerateBusy();
      setVideoCancelVisible(false);
      aiStatus('Video generation stopped. You can start a new one whenever you are ready.', 'success');
    });
  }

  function aiGenerate(kind) {
    // 视频生成暂时下线：前端入口直接给「敬请期待」提示，不发起任何请求、不扣积分
    if (kind === 'video' && VIDEO_COMING_SOON) {
      showInputNudge($('#aiBtnVideo'), '🎬 Motion video is coming soon — we are still polishing it.');
      return;
    }
    // Gate: generating photos/videos requires an account (browsing the studio is free)
    if (!requireLogin('Sign in to generate your AI Vision ✨')) return;
    var prompt = '';
    if (kind === 'photo') {
      var pInput = $('#aiPhotoPrompt') || $('#aiPrompt');
      prompt = (pInput && pInput.value || '').trim();
      if (!prompt) {
        showInputNudge($('#aiBtnPhoto'), '✨ Please describe your portrait first, then press Generate.');
        if (pInput) pInput.focus({ preventScroll: true });
        return;
      }
    } else {
      var vInput = $('#aiVideoPrompt') || $('#aiPrompt');
      prompt = (vInput && vInput.value || '').trim();
      if (!prompt) {
        showInputNudge($('#aiBtnVideo'), '✨ Please describe your motion scene first, then press Generate.');
        if (vInput) vInput.focus({ preventScroll: true });
        return;
      }
      // 视频生成必须先从参考照片起步：没有第一帧锚点就直接拦下，不再退化成纯文本生视频
      if (!aiVideoRefB64) {
        showInputNudge($('#aiBtnVideo'), '✨ Please upload your reference photo first — the video starts from it.');
        var drop = $('#aiVideoDrop');
        if (drop) {
          drop.classList.remove('shake');
          void drop.offsetWidth;
          drop.classList.add('shake');
        }
        return;
      }
    }

    var userKey = aiKeys.openrouterKey || aiKeys.key || '';
    aiGenerating = true;
    syncAiGenerateBusy();

    if (kind === 'photo') {
      if (!aiPhotoRefs.length) {
        aiGenerating = false; syncAiGenerateBusy();
        showInputNudge($('#aiBtnPhoto'), '✨ Please add at least 1 reference photo (up to 5) first, then press Generate.');
        return;
      }
      var cameraInfo = IPHONE_TEXTURE_PROMPTS[currentCameraQuality] || IPHONE_TEXTURE_PROMPTS.iphone16pro;
      var hasRefImage = Boolean(aiPhotoRefs.length);
      var enhancedPrompt = buildAdaptivePrompt(prompt, currentCameraQuality, hasRefImage);

      aiStatus('✦ Rendering portrait (' + cameraInfo.label + ')… (~15s)', 'running');
      var photoPayload = {
        prompt: enhancedPrompt,
        raw_prompt: prompt,
        quality: cameraInfo.qualityParam,
        quality_mode: currentCameraQuality,
        images: aiPhotoRefs.map(function (r) { return r.b64; }),
        aspect_ratio: aiPhotoAspectSel || '3:4',
        opId: uid()   // 幂等键：同一笔生成的重复提交不会重复扣费
      };
      if (userKey) photoPayload.openrouterKey = userKey;

      callUnifiedApi('vision-photo', photoPayload)
      .then(function (res) {
        return res.json().then(function (data) {
          if (isCreditBlocked(res, data)) throw creditBlocked();
          if (!res.ok || data.error) throw new Error(data.error || ('Request failed (' + res.status + ')'));
          applyCreditUsage(data);
          return data;
        });
      })
      .then(function (data) {
        aiGenerating = false;
        syncAiGenerateBusy();

        if (!data.url) throw new Error('No image URL returned from generator');

        db.aiVision = db.aiVision || [];
        db.aiVision.unshift({
          id: uid(),
          kind: 'photo',
          model: 'black-forest-labs/flux-3-image-klein',
          ts: Date.now(),
          prompt: prompt,
          cameraQuality: cameraInfo.badge,
          qualityMode: currentCameraQuality,
          url: data.url
        });
        save();
        logVision({ kind: 'photo', prompt: prompt, aspect: photoPayload.aspect_ratio || '3:4' });
        aiStatus('Photos aren\'t saved — please download and save them now.', 'success');
        updateUseRecentPhotoBtn();
        renderAiResults();
      })
      .catch(function (err) {
        aiGenerating = false;
        syncAiGenerateBusy();

        if (err && err.__creditBlock) return;
        var errMsg = err.message || '';
        aiStatus(formatFriendlyAiError(errMsg, 'photo'), 'error');
      });
    } else {
      // kind === 'video'
      var dur = currentVideoDuration || 5;
      var res = currentVideoResolution || '480p';
      var cameraInfo = IPHONE_TEXTURE_PROMPTS[currentCameraQuality] || IPHONE_TEXTURE_PROMPTS.iphonex;
      // 前面已强制要求参考照片，这里直接作为首帧锚点
      var srcInput = aiVideoRefB64;
      var hasRefImage = true;

      function dispatchVideoJob(finalPromptToSend, directorUsed) {
        var directorTag = directorUsed ? (' · Polished by ' + directorUsed) : '';
        aiStatus('Rendering cinematic video (' + dur + 's · ' + cameraInfo.badge + directorTag + ')… Initializing frames (~1-2m)', 'running');

        var videoPayload = {
          prompt: finalPromptToSend,
          raw_prompt: prompt,
          quality_mode: currentCameraQuality,
          camera_quality: cameraInfo.badge,
          image: srcInput || undefined,
          duration: dur,
          resolution: res,
          aspect_ratio: aiVideoAspectSel || '3:4'
        };
        if (userKey) videoPayload.openrouterKey = userKey;

        callUnifiedApi('vision-video', videoPayload)
        .then(function (res) {
          return res.json().then(function (data) {
            if (isCreditBlocked(res, data)) throw creditBlocked();
            if (!res.ok || data.error) throw new Error(data.error || ('Submission failed (' + res.status + ')'));
            applyCreditUsage(data);
            return data;
          });
        })
        .then(function (data) {
          var jobId = data.jobId;
          if (!jobId) throw new Error('No video job ID returned from service');

          var finalTag = data.directorModel ? (' · Polished by ' + data.directorModel) : directorTag;
          aiStatus('Rendering cinematic video (' + dur + 's · ' + cameraInfo.badge + finalTag + ')… Initializing frames (~1-2m)', 'running');
          // 轮询期间显示「中断」按钮：用户可以中途关闭，不再等结果
          videoPollCtrl = pollVideoJob(jobId, userKey, $('#aiVideoStatus'), function (pollErr, videoUrl) {
            videoPollCtrl = null;
            setVideoCancelVisible(false);
            aiGenerating = false;
            syncAiGenerateBusy();

            if (pollErr) {
              aiStatus(formatFriendlyAiError(pollErr, 'video'), 'error');
              return;
            }

            db.aiVision = db.aiVision || [];
            // 同一个 jobId 只保留一张卡片：重复回调 / 重新同步时更新原卡片，不再新增
            var dupVideo = db.aiVision.filter(function (x) { return x.jobId === jobId; })[0];
            if (dupVideo) {
              dupVideo.url = videoUrl;
              dupVideo.ts = Date.now();
            } else {
              db.aiVision.unshift({
                id: uid(),
                kind: 'video',
                model: 'minimax/hailuo-3-max',
                duration: dur,
                jobId: jobId,
                cameraQuality: cameraInfo.badge,
                qualityMode: currentCameraQuality,
                ts: Date.now(),
                prompt: prompt,
                rawPrompt: data.rawPrompt || prompt,
                optimizedPrompt: data.optimizedPrompt || null,
                directorModel: data.directorModel || directorUsed || null,
                url: videoUrl
              });
            }
            save();
            logVision({ kind: 'video', prompt: prompt, duration: dur, aspect: videoPayload.aspect_ratio || '3:4' });
            aiStatus('Videos aren\'t saved — please download and save them now.', 'success');
            renderAiResults();
          });
          setVideoCancelVisible(true);
        })
        .catch(function (err) {
          aiGenerating = false;
          syncAiGenerateBusy();

          if (err && err.__creditBlock) return;
          var errMsg = err.message || '';
          aiStatus(formatFriendlyAiError(errMsg, 'video'), 'error');
        });
      }

      var isDetailedEnglish = (prompt.length > 70 && /^[a-zA-Z0-9\s,.'"-]+$/.test(prompt.trim()));
      if (isDetailedEnglish) {
        var directPrompt = buildAdaptiveVideoPrompt(prompt, currentCameraQuality, hasRefImage);
        dispatchVideoJob(directPrompt, null);
      } else {
        aiStatus('🎬 AI Director is developing cinematic shot directions for "' + prompt.slice(0, 20) + '"…', 'running');
        var optPayload = {
          prompt: prompt,
          quality_mode: currentCameraQuality,
          camera_quality: cameraInfo.badge,
          image: srcInput || undefined
        };
        if (userKey) optPayload.openrouterKey = userKey;

        callUnifiedApi('optimize-video-prompt', optPayload)
          .then(function (res) {
            return res.json().then(function (data) { return { res: res, data: data }; });
          })
          .then(function (out) {
            // 未登录 / 积分不足：停在这里，不要继续提交视频任务
            if (isCreditBlocked(out.res, out.data)) {
              aiGenerating = false;
              syncAiGenerateBusy();
              return;
            }
            var data = out.data;
            applyCreditUsage(data);
            var promptToUse = prompt;
            var dirUsed = null;
            if (data && data.success && data.optimizedPrompt) {
              promptToUse = data.optimizedPrompt;
              dirUsed = data.model || 'AI Director';
              var promptEl = $('#aiVideoPrompt') || $('#aiPrompt');
              if (promptEl) {
                promptEl.value = promptToUse;
                promptEl.dispatchEvent(new Event('input'));
                promptEl.classList.add('ai-prompt-highlight');
                setTimeout(function () { promptEl.classList.remove('ai-prompt-highlight'); }, 2000);
              }
            }
            var enhancedPrompt = buildAdaptiveVideoPrompt(promptToUse, currentCameraQuality, hasRefImage);
            dispatchVideoJob(enhancedPrompt, dirUsed);
          })
          .catch(function (optErr) {
            console.warn('[AI Director auto-expand] Using adaptive intent rules:', optErr);
            var enhancedPrompt = buildAdaptiveVideoPrompt(prompt, currentCameraQuality, hasRefImage);
            dispatchVideoJob(enhancedPrompt, 'Adaptive Rule Engine');
          });
      }
    }
  }

  if ($('#aiBtnPhoto')) $('#aiBtnPhoto').addEventListener('click', function () { aiGenerate('photo'); });
  if ($('#aiBtnVideo')) $('#aiBtnVideo').addEventListener('click', function () { aiGenerate('video'); });

  // Gallery Filter Chips
  function setGalleryFilter(filter) {
    currentGalleryFilter = filter;
    var fAll = $('#aiFilterAll');
    var fPhoto = $('#aiFilterPhoto');
    var fVideo = $('#aiFilterVideo');
    if (fAll) fAll.classList.toggle('active', filter === 'all');
    if (fPhoto) fPhoto.classList.toggle('active', filter === 'photo');
    if (fVideo) fVideo.classList.toggle('active', filter === 'video');
    renderAiResults();
  }

  if ($('#aiFilterAll')) $('#aiFilterAll').addEventListener('click', function () { setGalleryFilter('all'); });
  if ($('#aiFilterPhoto')) $('#aiFilterPhoto').addEventListener('click', function () { setGalleryFilter('photo'); });
  if ($('#aiFilterVideo')) $('#aiFilterVideo').addEventListener('click', function () { setGalleryFilter('video'); });

  function renderAiResults() {
    var wrap = $('#aiResults');
    if (!wrap) return;
    wrap.innerHTML = '';

    var allItems = db.aiVision || [];
    var items = allItems;
    if (currentGalleryFilter === 'photo') {
      items = allItems.filter(function (v) { return v.kind === 'photo'; });
    } else if (currentGalleryFilter === 'video') {
      items = allItems.filter(function (v) { return v.kind === 'video'; });
    }

    var countEl = $('#aiGalleryCount');
    if (countEl) {
      countEl.textContent = items.length === 1 ? '1 creation' : items.length + ' creations';
    }

    if (!items.length) {
      var emptyBox = el('div', 'ai-empty-box');
      var glyphIcon = currentGalleryFilter === 'video' ? '🎬' : (currentGalleryFilter === 'photo' ? '📸' : '🪞');
      var emptyTitle = currentGalleryFilter === 'video' ? 'No Motion Videos Yet' : (currentGalleryFilter === 'photo' ? 'No Portrait Photos Yet' : 'No Creations Yet');
      var emptySub = currentGalleryFilter === 'video'
        ? 'Switch to the Video Studio on the left to generate your first cinematic motion video.'
        : (currentGalleryFilter === 'photo'
          ? 'Switch to the Photo Studio on the left to create realistic portraits with native camera quality.'
          : 'Select either Photo Studio or Video Studio on the left to start creating your visions.');

      var glyph = el('div', 'ai-empty-glyph', glyphIcon);
      var title = el('div', 'ai-empty-title', emptyTitle);
      var desc = el('div', 'ai-empty-desc', emptySub);
      emptyBox.appendChild(glyph);
      emptyBox.appendChild(title);
      emptyBox.appendChild(desc);
      wrap.appendChild(emptyBox);
      return;
    }

    items.forEach(function (v) {
      var card = el('div', 'ai-card');

      var badgeTxt = '';
      var badgeClass = '';
      if (v.kind === 'video') {
        var videoModelLabel = '▶ Motion Video';
        badgeTxt = videoModelLabel + (v.duration ? (' (' + v.duration + 's)') : '');
        badgeClass = 'video';
      } else if (v.source === 'free') {
        badgeTxt = '◈ Instant Draft';
        badgeClass = 'free';
      }

      var mediaContainer = el('div', 'ai-card-media');
      if (badgeTxt) {
        var badge = el('span', 'ai-type-pill ' + badgeClass, badgeTxt);
        mediaContainer.appendChild(badge);
      }
      // AI 生成标识：每张成品右上角常驻角标（EU AI Act Art.50）
      mediaContainer.appendChild(el('span', 'ai-type-pill ai-gen', 'AI'));

      if (v.kind === 'photo') {
        var img = document.createElement('img');
        img.src = v.url;
        img.alt = v.prompt || 'Manifested vision';
        img.loading = 'lazy';
        img.addEventListener('click', function () {
          window.open(v.url, '_blank');
        });
        mediaContainer.appendChild(img);
      } else {
        var vid = document.createElement('video');
        vid.src = v.url;
        vid.controls = true;
        vid.playsInline = true;
        vid.preload = 'metadata';

        // Auto-recovery if video fails to load
        vid.addEventListener('error', function () {
          console.warn('[Video Player] Video failed to load:', v.url);
          if (v.jobId && !vid.dataset.recovering) {
            vid.dataset.recovering = 'true';
            var userKey = aiKeys.openrouterKey || aiKeys.key || '';
            callUnifiedApi('vision-video-status', { jobId: v.jobId, openrouterKey: userKey || undefined })
              .then(function (r) { return r.json(); })
              .then(function (d) {
                if (d.url && d.url !== v.url) {
                  v.url = d.url;
                  save();
                  vid.src = d.url;
                  vid.load();
                }
              }).catch(function () {});
          }
        });

        mediaContainer.appendChild(vid);
      }
      card.appendChild(mediaContainer);

      var body = el('div', 'ai-card-body');
      var p = el('p', 'ai-card-prompt', '“' + v.prompt + '”');
      body.appendChild(p);

      if (v.directorModel) {
        var directorBox = el('div', 'ai-director-meta', '🎬 AI Director: ' + v.directorModel);
        if (v.optimizedPrompt) {
          directorBox.title = 'AI Director Shot Directions:\n' + v.optimizedPrompt;
        }
        body.appendChild(directorBox);
      }

      var when = new Date(v.ts).toLocaleString([], {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      });
      var meta = el('div', 'ai-card-meta', when);
      body.appendChild(meta);

      var actions = el('div', 'ai-card-actions');

      if (v.kind === 'video' && v.jobId) {
        var syncBtn = el('button', 'ai-action-dl', '🔄 Re-sync');
        syncBtn.type = 'button';
        syncBtn.title = 'Re-fetch video from server or OpenRouter';
        syncBtn.addEventListener('click', function () {
          syncBtn.disabled = true;
          syncBtn.textContent = 'Syncing…';
          var userKey = aiKeys.openrouterKey || aiKeys.key || '';
          callUnifiedApi('vision-video-status', { jobId: v.jobId, openrouterKey: userKey || undefined })
            .then(function (r) { return r.json(); })
            .then(function (d) {
              if (d.url) {
                v.url = d.url;
                save();
                renderAiResults();
              } else {
                alert('Video sync status: ' + (d.status || d.error || 'Still processing or link expired'));
                syncBtn.disabled = false;
                syncBtn.textContent = '🔄 Re-sync';
              }
            })
            .catch(function (err) {
              alert('Sync error: ' + err.message);
              syncBtn.disabled = false;
              syncBtn.textContent = '🔄 Re-sync';
            });
        });
        actions.appendChild(syncBtn);
      }

      var dl = el('a', 'ai-action-dl', '📥 Download ' + (v.kind === 'photo' ? 'Photo' : 'Video'));
      dl.href = v.url;
      dl.setAttribute('download', 'vision-' + v.id + (v.kind === 'photo' ? '.jpg' : '.mp4'));
      dl.addEventListener('click', function (e) {
        if (v.url.startsWith('data:')) return;
        e.preventDefault();
        fetch(v.url)
          .then(function (r) { return r.blob(); })
          .then(function (b) {
            var a = document.createElement('a');
            a.href = URL.createObjectURL(b);
            a.download = 'vision-' + v.id + (v.kind === 'photo' ? '.jpg' : '.mp4');
            document.body.appendChild(a);
            a.click();
            setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
          })
          .catch(function () {
            window.open(v.url, '_blank');
          });
      });
      actions.appendChild(dl);

      var delBtn = el('button', 'ai-action-del', '🗑️ Delete');
      delBtn.type = 'button';
      delBtn.addEventListener('click', function () {
        db.aiVision = (db.aiVision || []).filter(function (item) { return item.id !== v.id; });
        save();
        updateUseRecentPhotoBtn();
        renderAiResults();
      });
      actions.appendChild(delBtn);

      body.appendChild(actions);
      card.appendChild(body);
      wrap.appendChild(card);
    });
  }

  // Initial UI setups
  setAiSubTab(currentAiSubTab);
  setCameraQuality(currentCameraQuality);
  setVideoResolution(currentVideoResolution);
  setVideoDuration(currentVideoDuration);
  updateUseRecentPhotoBtn();
  renderAiResults();

  /* ═══════ Affirmation Wallpaper ═══════ */
  var WP_QUOTES = [
    'I am becoming who I am meant to be',
    'Everything I desire is already on its way',
    'I am worthy of my wildest dreams',
    'Abundance flows to me with ease',
    'I trust the timing of my life',
    'Today I choose peace and clarity',
    'I am aligned with the universe',
    'My energy attracts my desires',
    'I release what no longer serves me',
    'Every breath renews my power',
    'I am grateful for this beautiful life',
    'I am enough, exactly as I am',
    'Magic happens when I believe',
    'I radiate confidence and love',
    'My future self is proud of me',
    'I open my heart to endless possibilities'
  ];

  var isDesktopPlatform = document.documentElement.classList.contains('device-desktop') || (window.innerWidth > 768);

  var wpState = {
    preset: 0,
    ratio: isDesktopPlatform ? 'desktop' : 'phone',
    pos: 'center',
    tone: 'light',
    size: 48,
    photo: null,
    textNX: 0.5,
    textNY: 0.5,
    photoScale: 1.0,
    photoOffsetX: 0,
    photoOffsetY: 0,
    activeLayer: 'text', // 'text' | 'photo'
    _dragging: false,
    _dragTarget: null,
    _activeHandle: null,
    _box: null
  };

  var WP_RATIOS = {
    phone: { w: 1080, h: 1920 },
    desktop: { w: 1920, h: 1080 }
  };

  function wpBlob(c, x, y, r, col) {
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  // Deterministic PRNG for stable star seeds across repaints
  function wpRand(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function wpStars(c, w, h, n, opts) {
    opts = opts || {};
    for (var i = 0; i < n; i++) {
      var rx = wpRand(i * 3 + 1), ry = wpRand(i * 3 + 2), rb = wpRand(i * 3 + 3);
      var x = rx * w, y = ry * h, rad = rb * 1.7 + 0.5, a = rb * 0.55 + 0.28;
      if (opts.dim) a *= 0.6;
      c.fillStyle = 'rgba(255,255,255,' + a + ')';
      c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fill();
      if (opts.spark && rad > 1.7) {
        c.save(); c.globalAlpha = a * 0.85;
        c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = Math.max(1, rad * 0.45);
        var s = rad * 4.5;
        c.beginPath(); c.moveTo(x - s, y); c.lineTo(x + s, y); c.moveTo(x, y - s); c.lineTo(x, y + s); c.stroke();
        c.restore();
      }
    }
  }
  function wpVignette(c, w, h, amt) {
    var g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.22, w / 2, h / 2, Math.max(w, h) * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + amt + ')');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  var WP_NATURE_PRESETS = [
    {
      id: 'waterfall',
      name: 'Hidden Forest Waterfall',
      src: 'assets/nature/waterfall.jpg?v=20261029natureB',
      desktopSrc: 'assets/nature/desktop_waterfall.jpg?v=20261029natureB',
      vignette: 0.16
    },
    {
      id: 'forest',
      name: 'Misty Pine Forest',
      src: 'assets/nature/forest.jpg?v=20261029natureB',
      desktopSrc: 'assets/nature/desktop_forest.jpg?v=20261029natureB',
      vignette: 0.16
    },
    {
      id: 'tropical_island',
      name: 'Tropical Island Sanctuary',
      src: 'assets/nature/tropical_island.jpg?v=20261029natureB',
      desktopSrc: 'assets/nature/desktop_tropical_island.jpg?v=20261029natureB',
      vignette: 0.14
    },
    {
      id: 'bamboo_grove',
      name: 'Zen Bamboo Grove',
      src: 'assets/nature/bamboo_grove.jpg?v=20261029natureB',
      desktopSrc: 'assets/nature/desktop_bamboo_grove.jpg?v=20261029natureB',
      vignette: 0.15
    },
    {
      id: 'mountain_sunrise',
      name: 'Golden Desert Dunes',
      src: 'assets/nature/mountain_sunrise.jpg?v=20261029natureB',
      desktopSrc: 'assets/nature/desktop_mountain_sunrise.jpg?v=20261029natureB',
      vignette: 0.15
    },
    {
      id: 'alpine_lake',
      name: 'Alpine Lake Mirror',
      src: 'assets/nature/alpine_lake.jpg?v=20261029natureB',
      desktopSrc: 'assets/nature/desktop_alpine_lake.jpg?v=20261029natureB',
      vignette: 0.14
    }
  ];

  var wpPresetImgCache = {};
  var wpPresetImgCallbacks = {};

  function getPresetImage(presetIndex, ratioKey, callback) {
    if (typeof ratioKey === 'function') {
      callback = ratioKey;
      ratioKey = wpState.ratio;
    }
    ratioKey = ratioKey || wpState.ratio || 'phone';
    var preset = WP_NATURE_PRESETS[presetIndex];
    if (!preset) return null;
    var isDesk = ratioKey === 'desktop';
    var cacheKey = preset.id + (isDesk ? '_desktop' : '_phone');

    if (wpPresetImgCache[cacheKey] && wpPresetImgCache[cacheKey].complete && wpPresetImgCache[cacheKey].naturalWidth > 0) {
      if (callback) callback(wpPresetImgCache[cacheKey]);
      return wpPresetImgCache[cacheKey];
    }

    if (!wpPresetImgCallbacks[cacheKey]) {
      wpPresetImgCallbacks[cacheKey] = [];
    }
    if (callback) {
      wpPresetImgCallbacks[cacheKey].push(callback);
    }

    if (wpPresetImgCache[cacheKey]) {
      return wpPresetImgCache[cacheKey];
    }

    var primarySrc = (isDesk && preset.desktopSrc) ? preset.desktopSrc : preset.src;

    var img = new Image();
    img.crossOrigin = 'anonymous';
    wpPresetImgCache[cacheKey] = img;

    img.onload = function () {
      var cbs = wpPresetImgCallbacks[cacheKey] || [];
      wpPresetImgCallbacks[cacheKey] = [];
      cbs.forEach(function (cb) {
        try { cb(img); } catch (e) {}
      });
      if (wpState.preset === presetIndex && !wpState.photo) {
        renderWallpaper();
      }
    };
    img.onerror = function () {
      console.warn('Failed to load preset wallpaper image:', primarySrc);
    };
    img.src = primarySrc;
    return img;
  }

  // Preload all healing nature images for both phone (9:16) and desktop (16:9)
  WP_NATURE_PRESETS.forEach(function (p, i) {
    getPresetImage(i, 'phone');
    getPresetImage(i, 'desktop');
  });

  function updateWpBarUploadState() {
    var label = $('#wpBarUploadLabel');
    var ico = $('#wpBarUploadIco');
    var btn = $('#wpBarUploadBtn');
    if (!label || !btn) return;
    if (wpState.photo) {
      label.textContent = 'Re-upload';
      if (ico) ico.textContent = '🔄';
      btn.title = 'Re-upload custom photo';
    } else {
      label.textContent = 'Upload Photo';
      if (ico) ico.textContent = '📤';
      btn.title = 'Upload custom photo';
    }
  }

  function updateWpRatioUI() {
    $$('.wp-ratio').forEach(function (x) {
      x.classList.toggle('active', x.dataset.ratio === wpState.ratio);
    });
    var wrap = $('#wpBgs');
    if (wrap) {
      wrap.dataset.ratio = wpState.ratio;
      $$('.wp-bg').forEach(function (btn) {
        var idx = +btn.dataset.preset;
        var p = WP_NATURE_PRESETS[idx];
        if (p) {
          var img = btn.querySelector('img');
          if (img) {
            var isDesk = wpState.ratio === 'desktop';
            img.src = (isDesk && p.desktopSrc) ? p.desktopSrc : p.src;
          }
        }
      });
    }
  }

  function renderWpPresets() {
    var wrap = $('#wpBgs'); if (!wrap) return;
    wrap.dataset.ratio = wpState.ratio;
    wrap.innerHTML = '';
    var isDesk = wpState.ratio === 'desktop';
    WP_NATURE_PRESETS.forEach(function (p, i) {
      var btn = document.createElement('button');
      btn.className = 'wp-bg' + (wpState.preset === i && !wpState.photo ? ' active' : '');
      btn.type = 'button';
      btn.dataset.preset = i;
      btn.title = p.name;

      var primarySrc = (isDesk && p.desktopSrc) ? p.desktopSrc : p.src;

      var img = document.createElement('img');
      img.src = primarySrc;
      img.alt = '';
      btn.appendChild(img);

      btn.addEventListener('click', function () {
        wpState.preset = i;
        wpState.photo = null;
        wpState.photoOffsetX = 0;
        wpState.photoOffsetY = 0;
        wpState.photoScale = 1.0;
        $('#wpPrevBox').classList.add('hidden');
        $('#wpPhoto').value = '';
        updateWpPhotoControls();
        updateWpBarUploadState();
        $$('.wp-bg').forEach(function (b) { b.classList.toggle('active', +b.dataset.preset === i); });
        renderWallpaper();
      });
      wrap.appendChild(btn);
    });
  }

  function setActiveLayer(layer) {
    wpState.activeLayer = layer;
    var hint = $('#wpGestureHint');
    if (hint) {
      if (layer === 'photo') {
        hint.textContent = '🖼 Background active: Drag to pan · Scroll wheel or pinch to zoom';
      } else {
        hint.textContent = '✦ Text active: Drag text to place · Drag handles to resize · Drag background to pan';
      }
    }
    renderWallpaper();
  }

  function loadWpHighResPhoto(file, cb) {
    var reader = new FileReader();
    reader.onload = function (ev) {
      var img = new Image();
      img.onload = function () {
        var maxDim = 2560;
        var w = img.naturalWidth || img.width;
        var h = img.naturalHeight || img.height;
        if (w <= maxDim && h <= maxDim) {
          cb(ev.target.result);
          return;
        }
        var scale = Math.min(maxDim / w, maxDim / h);
        var targetW = Math.round(w * scale);
        var targetH = Math.round(h * scale);
        var c = document.createElement('canvas');
        c.width = targetW; c.height = targetH;
        var ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, targetW, targetH);
        try {
          cb(c.toDataURL('image/jpeg', 0.92));
        } catch (err) {
          cb(ev.target.result);
        }
      };
      img.onerror = function () { cb(null); };
      img.src = ev.target.result;
    };
    reader.onerror = function () { cb(null); };
    reader.readAsDataURL(file);
  }

  function applyWpUploadedPhoto(data) {
    if (!data) return;
    wpState.photo = data;
    wpState.photoScale = 1.0;
    wpState.photoOffsetX = 0;
    wpState.photoOffsetY = 0;
    $('#wpPrevImg').src = data;
    $('#wpPrevBox').classList.remove('hidden');
    $('#wpPhotoControls').classList.remove('hidden');
    $('#wpResetPhotoBtn').classList.remove('hidden');
    $$('.wp-bg').forEach(function (b) { b.classList.remove('active'); });
    updateWpPhotoControls();
    updateWpBarUploadState();
    setActiveLayer('photo');
    renderWallpaper();
    saveWpSettings();
  }

  var wpDropEl = $('#wpDrop');
  if (wpDropEl) {
    wpDropEl.addEventListener('click', function () { if (!requirePaid('Wallpaper photo upload')) return; $('#wpPhoto').click(); });
    wpDropEl.addEventListener('dragover', function (e) {
      e.preventDefault();
      wpDropEl.classList.add('dragover');
    });
    wpDropEl.addEventListener('dragleave', function () {
      wpDropEl.classList.remove('dragover');
    });
    wpDropEl.addEventListener('drop', function (e) {
      e.preventDefault();
      wpDropEl.classList.remove('dragover');
      if (!requirePaid('Wallpaper photo upload')) return;
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      loadWpHighResPhoto(f, applyWpUploadedPhoto);
    });
  }

  $('#wpPhoto').addEventListener('change', function () {
    if (!requirePaid('Wallpaper photo upload')) return;
    var f = this.files && this.files[0];
    if (!f) return;
    loadWpHighResPhoto(f, applyWpUploadedPhoto);
  });

  $('#wpPrevClear').addEventListener('click', function () {
    wpState.photo = null;
    wpState.photoScale = 1.0;
    wpState.photoOffsetX = 0;
    wpState.photoOffsetY = 0;
    $('#wpPrevBox').classList.add('hidden');
    $('#wpPhoto').value = '';
    $('#wpPhotoControls').classList.add('hidden');
    $('#wpResetPhotoBtn').classList.add('hidden');
    updateWpBarUploadState();
    setActiveLayer('text');
    renderWpPresets();
    renderWallpaper();
    saveWpSettings();
  });

  $('#wpShuffle').addEventListener('click', function () {
    $('#wpText').value = WP_QUOTES[Math.floor(Math.random() * WP_QUOTES.length)];
    renderWallpaper();
  });
  $('#wpText').addEventListener('input', renderWallpaper);

  $$('.wp-ratio').forEach(function (b) {
    b.addEventListener('click', function () {
      wpState.ratio = b.dataset.ratio;
      updateWpRatioUI();
      renderWallpaper();
      saveWpSettings();
    });
  });

  $$('.wp-pos').forEach(function (b) {
    b.addEventListener('click', function () {
      wpState.pos = b.dataset.pos;
      $$('.wp-pos').forEach(function (x) { x.classList.toggle('active', x === b); });
      if (b.dataset.pos === 'top') { wpState.textNX = 0.5; wpState.textNY = 0.18; }
      else if (b.dataset.pos === 'bottom') { wpState.textNX = 0.5; wpState.textNY = 0.72; }
      else { wpState.textNX = 0.5; wpState.textNY = 0.5; }
      renderWallpaper();
      saveWpSettings();
    });
  });

  $$('.wp-tone').forEach(function (b) {
    b.addEventListener('click', function () {
      wpState.tone = b.dataset.tone;
      $$('.wp-tone').forEach(function (x) { x.classList.toggle('active', x === b); });
      renderWallpaper();
      saveWpSettings();
    });
  });

  function updateWpSizeControls() {
    var sz = Math.round(wpState.size);
    var input = $('#wpSize'); if (input) input.value = sz;
    var badge = $('#wpSizeVal'); if (badge) badge.textContent = sz + 'px';
  }

  function updateWpPhotoControls() {
    var pct = Math.round(wpState.photoScale * 100);
    var input = $('#wpPhotoZoom'); if (input) input.value = pct;
    var badge = $('#wpPhotoZoomVal'); if (badge) badge.textContent = pct + '%';
  }

  $('#wpSize').addEventListener('input', function () {
    wpState.size = +this.value;
    updateWpSizeControls();
    renderWallpaper();
    saveWpSettings();
  });

  if ($('#wpSizeMinus')) {
    $('#wpSizeMinus').addEventListener('click', function () {
      wpState.size = Math.max(20, wpState.size - 4);
      updateWpSizeControls();
      renderWallpaper();
      saveWpSettings();
    });
  }
  if ($('#wpSizePlus')) {
    $('#wpSizePlus').addEventListener('click', function () {
      wpState.size = Math.min(100, wpState.size + 4);
      updateWpSizeControls();
      renderWallpaper();
      saveWpSettings();
    });
  }

  if ($('#wpPhotoZoom')) {
    $('#wpPhotoZoom').addEventListener('input', function () {
      wpState.photoScale = (+this.value) / 100;
      updateWpPhotoControls();
      renderWallpaper();
      saveWpSettings();
    });
  }
  if ($('#wpZoomMinus')) {
    $('#wpZoomMinus').addEventListener('click', function () {
      wpState.photoScale = Math.max(0.3, wpState.photoScale - 0.1);
      updateWpPhotoControls();
      renderWallpaper();
      saveWpSettings();
    });
  }
  if ($('#wpZoomPlus')) {
    $('#wpZoomPlus').addEventListener('click', function () {
      wpState.photoScale = Math.min(3.5, wpState.photoScale + 0.1);
      updateWpPhotoControls();
      renderWallpaper();
      saveWpSettings();
    });
  }

  if ($('#wpFitPhoto')) {
    $('#wpFitPhoto').addEventListener('click', function () {
      var img = null;
      if (wpState.photo) {
        img = wpImgCache;
      } else {
        var preset = WP_NATURE_PRESETS[wpState.preset] || WP_NATURE_PRESETS[0];
        var isDesk = wpState.ratio === 'desktop';
        img = wpPresetImgCache[preset.id + (isDesk ? '_desktop' : '_phone')];
      }
      if (!img) return;
      var ratio = WP_RATIOS[wpState.ratio];
      var imgW = img.naturalWidth || img.width || 1;
      var imgH = img.naturalHeight || img.height || 1;
      var ir = imgW / imgH, cr = ratio.w / ratio.h;
      var fitScale = (ir > cr) ? (cr / ir) : (ir / cr);
      wpState.photoScale = Math.max(0.3, Math.min(1.0, fitScale));
      wpState.photoOffsetX = 0;
      wpState.photoOffsetY = 0;
      updateWpPhotoControls();
      renderWallpaper();
      saveWpSettings();
    });
  }
  if ($('#wpFillPhoto')) {
    $('#wpFillPhoto').addEventListener('click', function () {
      wpState.photoScale = 1.0;
      wpState.photoOffsetX = 0;
      wpState.photoOffsetY = 0;
      updateWpPhotoControls();
      renderWallpaper();
      saveWpSettings();
    });
  }
  function resetPhotoTransform() {
    wpState.photoScale = 1.0;
    wpState.photoOffsetX = 0;
    wpState.photoOffsetY = 0;
    updateWpPhotoControls();
    renderWallpaper();
    saveWpSettings();
  }
  if ($('#wpResetPhoto')) $('#wpResetPhoto').addEventListener('click', resetPhotoTransform);
  if ($('#wpResetPhotoBtn')) $('#wpResetPhotoBtn').addEventListener('click', resetPhotoTransform);

  /* ---- Persistence ---- */
  function saveWpSettings() {
    try {
      localStorage.setItem('luminara_wp_settings', JSON.stringify({
        textNX: wpState.textNX,
        textNY: wpState.textNY,
        size: wpState.size,
        photoScale: wpState.photoScale,
        photoOffsetX: wpState.photoOffsetX,
        photoOffsetY: wpState.photoOffsetY,
        ratio: wpState.ratio,
        tone: wpState.tone
      }));
    } catch (e) {}
  }
  (function () {
    try {
      var s = JSON.parse(localStorage.getItem('luminara_wp_settings') || 'null');
      if (s) {
        if (typeof s.textNX === 'number') wpState.textNX = s.textNX;
        if (typeof s.textNY === 'number') wpState.textNY = s.textNY;
        if (typeof s.size === 'number') wpState.size = s.size;
        if (typeof s.photoScale === 'number') wpState.photoScale = s.photoScale;
        if (typeof s.photoOffsetX === 'number') wpState.photoOffsetX = s.photoOffsetX;
        if (typeof s.photoOffsetY === 'number') wpState.photoOffsetY = s.photoOffsetY;
        if (s.ratio && WP_RATIOS[s.ratio]) wpState.ratio = s.ratio;
        if (s.tone) wpState.tone = s.tone;
      }
    } catch (e) {}
  })();

  /* ---- Interactive Canvas (Direct Mouse & Touch Gestures) ---- */
  var wpCanvas = $('#wpCanvas');
  var wpCanvasWrap = $('#wpCanvasWrap');
  /* ---- Real-Time Live Affirmation Text Editor & Canvas Input Bar ---- */
  function updateQuoteCharCounts() {
    var ta = $('#wpText');
    var live = $('#wpLiveInput');
    var val = (live && live.value !== undefined) ? live.value : (ta ? ta.value : '');
    var len = val.length;
    var max = (live && live.maxLength) || (ta && ta.maxLength) || 140;
    
    var counter = $('#wpQuoteCharCount');
    if (counter) counter.textContent = len + ' / ' + max;
    
    var liveBadge = $('#wpLiveCharCount');
    if (liveBadge) liveBadge.textContent = len + '/' + max;
  }

  function autoResizeWpText() {
    var ta = $('#wpText');
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.max(90, Math.min(220, ta.scrollHeight)) + 'px';
  }

  function autoResizeLiveInput(isFocused) {
    var live = $('#wpLiveInput');
    if (!live) return;
    var focused = (typeof isFocused === 'boolean') ? isFocused : (document.activeElement === live);
    if (!focused) {
      live.classList.remove('expanded');
      live.style.height = '28px';
    } else {
      live.classList.add('expanded');
      live.style.height = 'auto';
      var scrollH = live.scrollHeight;
      var newHeight = Math.max(28, Math.min(180, scrollH));
      live.style.height = newHeight + 'px';
    }
  }

  function syncAffirmationText(val, source) {
    if (!requirePaid('Wallpaper editing')) return;   // 免费用户不能编辑文字，弹 Lite/Pro 提示
    var ta = $('#wpText');
    var live = $('#wpLiveInput');
    
    if (source !== 'text' && ta && ta.value !== val) {
      ta.value = val;
      autoResizeWpText();
    }
    if (source !== 'live' && live && live.value !== val) {
      live.value = val;
    }
    if (source === 'live' || document.activeElement === live) {
      autoResizeLiveInput(true);
    } else {
      autoResizeLiveInput(false);
    }
    updateQuoteCharCounts();
    renderWallpaper();
    saveWpSettings();
  }

  function openQuoteEditor() {
    setActiveLayer('text');
    var live = $('#wpLiveInput');
    if (live) {
      live.focus();
      autoResizeLiveInput(true);
      try { live.select(); } catch (e) {}
    } else {
      switchToWpTab('quote');
      var ta = $('#wpText');
      if (ta) ta.focus();
    }
  }

  if ($('#wpText')) {
    var wpTextEl = $('#wpText');
    wpTextEl.addEventListener('beforeinput', function (e) {
      if (!requirePaid('Wallpaper editing')) { e.preventDefault(); }
    });
    wpTextEl.addEventListener('input', function () {
      syncAffirmationText(this.value, 'text');
    });
  }

  if ($('#wpLiveInput')) {
    var wpLiveEl = $('#wpLiveInput');
    wpLiveEl.addEventListener('beforeinput', function (e) {
      if (!requirePaid('Wallpaper editing')) { e.preventDefault(); }
    });
    wpLiveEl.addEventListener('input', function () {
      syncAffirmationText(this.value, 'live');
    });
    $('#wpLiveInput').addEventListener('focus', function () {
      setActiveLayer('text');
      document.body.classList.add('wp-typing');
      autoResizeLiveInput(true);
      if (window.innerWidth <= 768) {
        setTimeout(function () {
          var dock = $('#wpLiveDock');
          if (dock) {
            dock.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }, 150);
      }
    });
    $('#wpLiveInput').addEventListener('blur', function () {
      document.body.classList.remove('wp-typing');
      autoResizeLiveInput(false);
    });
    $('#wpLiveInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.blur();
      }
    });
  }

  if ($('#wpShuffle')) {
    $('#wpShuffle').addEventListener('click', function () {
      var q = WP_QUOTES[Math.floor(Math.random() * WP_QUOTES.length)];
      syncAffirmationText(q);
    });
  }

  if ($('#wpLiveShuffleBtn')) {
    $('#wpLiveShuffleBtn').addEventListener('click', function () {
      var q = WP_QUOTES[Math.floor(Math.random() * WP_QUOTES.length)];
      syncAffirmationText(q);
      var live = $('#wpLiveInput');
      if (live) {
        live.focus();
        autoResizeLiveInput(true);
      }
    });
  }

  if ($('#wpClearText')) {
    $('#wpClearText').addEventListener('click', function () {
      syncAffirmationText('');
      var ta = $('#wpText');
      if (ta) ta.focus();
    });
  }

  if ($('#wpLiveClearBtn')) {
    $('#wpLiveClearBtn').addEventListener('click', function () {
      syncAffirmationText('');
      var live = $('#wpLiveInput');
      if (live) {
        live.focus();
        autoResizeLiveInput(true);
      }
    });
  }

  if ($('#wpLiveDoneBtn')) {
    $('#wpLiveDoneBtn').addEventListener('click', function () {
      var live = $('#wpLiveInput');
      if (live && !live.value.trim()) {
        syncAffirmationText(WP_QUOTES[0]);
      }
      if (live) {
        live.blur();
        autoResizeLiveInput(false);
      }
      var ta = $('#wpText');
      if (ta) ta.blur();
      setMobileWallpaperSelected(false);
    });
  }

  $$('.wp-sug-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var quote = btn.dataset.quote || btn.textContent.replace(/^.+?\s/, '');
      syncAffirmationText(quote);
    });
  });

  $$('.wp-live-sug-chip').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var quote = btn.dataset.quote || btn.textContent.replace(/^.+?\s/, '');
      syncAffirmationText(quote);
    });
  });

  /* ---- Affirmation Inspiration Categories (collapsible) + My Saved ---- */
  function selectRefAffirmation(text) {
    syncAffirmationText(text);
    // Bring focus back to the live editor so the change is visible / editable.
    var live = $('#wpLiveInput');
    if (live) {
      live.focus();
      autoResizeLiveInput(true);
      try { live.select(); } catch (e) {}
    }
  }
  var INSPO_META = {
    'Abundance': { ico: '🌟', label: 'Abundance & Joy' },
    'Love':       { ico: '💖', label: 'Pure Love' },
    'Career':     { ico: '🔥', label: 'Success & Confidence' },
    'Wellness':   { ico: '🌿', label: 'Vitality & Peace' },
    'Growth':     { ico: '✨', label: 'Becoming Myself' },
    '♥ Saved':    { ico: '💗', label: 'My Saved' }
  };
  // Order of the 6 featured chips (Freedom → replaced by user's saved affirmations)
  var WP_CHIP_KEYS = ['♥ Saved', 'Abundance', 'Love', 'Career', 'Wellness', 'Growth'];
  function renderWpRefs() {
    var inspoBox = $('#wpInspoList');
    if (!inspoBox) return;

    // Favorite affirmations (from Affirm tab: favorited + custom)
    var favs = (db.affirmFavs || []).filter(function (t) { return t && t.trim(); })
      .concat((db.affirmCustom || []).filter(function (t) { return t && t.trim(); }));
    favs = favs.filter(function (t, i) { return favs.indexOf(t) === i; });

    // Inspiration Categories — compact chips each with a small fold control
    if (inspoBox) {
      inspoBox.innerHTML = '';
      var foldBox = $('#wpInspoFold');
      function renderFold(cat) {
        if (!foldBox) return;
        foldBox.innerHTML = '';
        var meta = INSPO_META[cat] || { ico: '✦', label: cat };
        var hd = el('div', 'wp-inspo-fold-hd');
        hd.textContent = meta.ico + ' ' + meta.label;
        foldBox.appendChild(hd);
        var isSaved = (cat === '♥ Saved');
        var list = isSaved ? favs : (AFFIRMATIONS[cat] || []);
        if (list.length === 0) {
          var empty = el('p', 'wp-ref-empty', 'Nothing saved yet.');
          foldBox.appendChild(empty);
        } else {
          list.forEach(function (t) {
            var item = el('button', 'wp-ref-item');
            item.type = 'button';
            var label = el('span', 'wp-ref-text', t);
            var use = el('span', 'wp-ref-use', 'Use');
            item.appendChild(label);
            item.appendChild(use);
            item.addEventListener('click', function () { selectRefAffirmation(t); });
            foldBox.appendChild(item);
          });
        }
        foldBox.classList.remove('hidden');
        activeFold = cat;
      }
      var activeFold = null;
      WP_CHIP_KEYS.forEach(function (cat) {
        var meta = INSPO_META[cat] || { ico: '✦', label: cat };
        var group = el('span', 'wp-inspo-chip-group');
        var chip = el('button', 'wp-sug-btn wp-inspo-chip');
        chip.type = 'button';
        chip.textContent = meta.ico + ' ' + meta.label;
        // clicking the label opens its affirmations (or the saved list)
        // for featured categories, clicking inserts the category's first affirmation
        chip.addEventListener('click', function () {
          if (cat === '♥ Saved') {
            renderFold(cat);
            return;
          }
          var first = AFFIRMATIONS[cat][0];
          if (first) selectRefAffirmation(first);
        });
        var foldBtn = el('button', 'wp-inspo-foldbtn');
        foldBtn.type = 'button';
        foldBtn.textContent = '▾';
        foldBtn.title = 'View ' + meta.label + ' affirmations';
        foldBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          if (activeFold === cat) {
            if (foldBox) { foldBox.innerHTML = ''; foldBox.classList.add('hidden'); }
            activeFold = null;
            return;
          }
          renderFold(cat);
        });
        group.appendChild(chip);
        group.appendChild(foldBtn);
        inspoBox.appendChild(group);
      });
    }
  }
  renderWpRefs();
  window.renderWpRefs = renderWpRefs;

  if ($('#wpGestureHint')) {
    $('#wpGestureHint').style.cursor = 'pointer';
    $('#wpGestureHint').addEventListener('click', function () {
      if (wpState.activeLayer === 'text') {
        openQuoteEditor();
      }
    });
  }

  /* ---- Long-Press & Selection Mode for Mobile & Desktop ---- */
  wpState.isMobileSelected = false;
  var wpLongPressTimer = null;
  var wpTouchDownData = null;
  var lastCanvasTapTime = 0;
  var lastCanvasTapPos = { x: 0, y: 0 };

  function isMobileTouchMode() {
    return (('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (window.innerWidth <= 768));
  }

  function setMobileWallpaperSelected(selected) {
    wpState.isMobileSelected = !!selected;
    if (wpCanvas) wpCanvas.classList.toggle('is-selected', wpState.isMobileSelected);
    if (wpCanvasWrap) wpCanvasWrap.classList.toggle('is-selected', wpState.isMobileSelected);
    renderWallpaper();
  }

  // Double-click / Double-tap support as an additional quick toggle
  wpCanvas.addEventListener('dblclick', function (e) {
    setMobileWallpaperSelected(!wpState.isMobileSelected);
  });

  // Tap outside canvas or scroll outside to deselect on mobile and return to normal
  function handleOutsideCanvasDismiss(e) {
    if (wpState.isMobileSelected && isMobileTouchMode() && !wpState._dragging) {
      if (wpCanvas && !wpCanvas.contains(e.target) && !e.target.closest('.wp-studio-bar') && !e.target.closest('.wp-tab-panel') && !e.target.closest('.wp-live-dock')) {
        setMobileWallpaperSelected(false);
      }
    }
  }

  document.addEventListener('pointerdown', handleOutsideCanvasDismiss, true);
  document.addEventListener('touchstart', handleOutsideCanvasDismiss, { passive: true, capture: true });

  window.addEventListener('scroll', function () {
    if (wpState.isMobileSelected && isMobileTouchMode() && !wpState._dragging) {
      setMobileWallpaperSelected(false);
    }
  }, { passive: true });

  function wpCanvasPoint(clientX, clientY) {
    var ratio = WP_RATIOS[wpState.ratio];
    var rect = wpCanvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * ratio.w,
      y: ((clientY - rect.top) / rect.height) * ratio.h
    };
  }

  var WP_SNAP = 0.035;
  function wpSnap(v) {
    var targets = [1 / 3, 0.5, 2 / 3];
    for (var i = 0; i < targets.length; i++) {
      if (Math.abs(v - targets[i]) < WP_SNAP) return targets[i];
    }
    return null;
  }

  function wpHitTest(p) {
    if (wpState._box) {
      var b = wpState._box;
      var handleHitR = Math.max(52, b.px * 0.8);
      var corners = [
        { id: 'tl', x: b.x, y: b.y },
        { id: 'tr', x: b.x + b.w, y: b.y },
        { id: 'br', x: b.x + b.w, y: b.y + b.h },
        { id: 'bl', x: b.x, y: b.y + b.h }
      ];
      for (var i = 0; i < corners.length; i++) {
        var c = corners[i];
        if (Math.hypot(p.x - c.x, p.y - c.y) <= handleHitR) {
          return { target: 'text-handle', handle: c.id, box: b };
        }
      }
      var padX = Math.max(35, b.px * 0.45);
      var padY = Math.max(35, b.px * 0.45);
      if (p.x >= b.x - padX && p.x <= b.x + b.w + padX && p.y >= b.y - padY && p.y <= b.y + b.h + padY) {
        return { target: 'text', box: b };
      }
    }
    return { target: 'photo' };
  }

  // Update canvas hover cursor
  wpCanvas.addEventListener('pointermove', function (e) {
    if (!wpState._dragging && wpActivePointers.size === 0) {
      var p = wpCanvasPoint(e.clientX, e.clientY);
      var hit = wpHitTest(p);
      if (hit.target === 'text-handle') {
        wpCanvas.style.cursor = (hit.handle === 'tl' || hit.handle === 'br') ? 'nwse-resize' : 'nesw-resize';
      } else if (hit.target === 'text') {
        wpCanvas.style.cursor = 'move';
      } else {
        wpCanvas.style.cursor = 'grab';
      }
    }
  });

  // Pointer tracking & multi-touch pinch state
  var wpActivePointers = new Map();
  var wpDragStartData = null;
  var wpPinchStart = null;

  function initDragForPoint(clientX, clientY, pointerId, explicitTarget) {
    if (!requirePaid('Wallpaper editing')) return;   // 免费用户不能移动照片/文字
    var p = wpCanvasPoint(clientX, clientY);
    var ratio = WP_RATIOS[wpState.ratio];
    var hit = wpHitTest(p);
    var target = explicitTarget || hit.target;

    wpState._dragging = true;
    wpState._dragTarget = target;
    wpState._activeHandle = hit.handle || null;

    if (target === 'text-handle') {
      wpCanvas.classList.add('resizing');
      wpDragStartData = {
        initP: p,
        initSize: wpState.size,
        cx: hit.box ? hit.box.cx : wpState.textNX * ratio.w,
        cy: hit.box ? hit.box.cy : wpState.textNY * ratio.h,
        initDist: hit.box ? Math.hypot(p.x - hit.box.cx, p.y - hit.box.cy) || 1 : 1
      };
      setActiveLayer('text');
    } else if (target === 'text') {
      wpCanvas.classList.add('dragging');
      wpDragStartData = {
        offX: p.x - wpState.textNX * ratio.w,
        offY: p.y - wpState.textNY * ratio.h
      };
      setActiveLayer('text');
    } else {
      wpCanvas.classList.add('dragging');
      wpDragStartData = {
        startP: p,
        startOffX: wpState.photoOffsetX,
        startOffY: wpState.photoOffsetY,
        rw: ratio.w,
        rh: ratio.h
      };
      setActiveLayer('photo');
    }

    if (pointerId && wpCanvas.setPointerCapture) {
      try { wpCanvas.setPointerCapture(pointerId); } catch (_) {}
    }
    renderWallpaper();
  }

  wpCanvas.addEventListener('pointerdown', function (e) {
    var isTouch = e.pointerType === 'touch' || isMobileTouchMode();

    if (wpLongPressTimer) {
      clearTimeout(wpLongPressTimer);
      wpLongPressTimer = null;
    }

    wpActivePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Multi-touch pinch zoom
    if (wpActivePointers.size === 2) {
      if (wpLongPressTimer) {
        clearTimeout(wpLongPressTimer);
        wpLongPressTimer = null;
      }
      var pts = Array.from(wpActivePointers.values());
      var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      var midX = (pts[0].x + pts[1].x) / 2;
      var midY = (pts[0].y + pts[1].y) / 2;
      var midP = wpCanvasPoint(midX, midY);
      var hitMid = wpHitTest(midP);

      // Determine pinch target layer:
      // If user specifically has text layer active and pinched on text box, scale text.
      // Otherwise (selected background, long-pressed wallpaper, or pinching wallpaper), scale wallpaper background!
      var targetLayer = 'photo';
      if (wpState.activeLayer === 'text' && (hitMid.target === 'text' || hitMid.target === 'text-handle')) {
        targetLayer = 'text';
      } else if (wpState.activeLayer === 'photo' || hitMid.target === 'photo') {
        targetLayer = 'photo';
      }

      wpPinchStart = {
        dist: dist || 1,
        initSize: wpState.size,
        initPhotoScale: wpState.photoScale || 1.0,
        layer: targetLayer
      };
      e.preventDefault();
      return;
    }

    var p = wpCanvasPoint(e.clientX, e.clientY);
    var hit = wpHitTest(p);

    wpTouchDownData = {
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      time: Date.now(),
      target: hit.target,
      handle: hit.handle || null,
      moved: false,
      isTouch: isTouch
    };

    // On mobile touch: detect Long-Press (长按 320ms) to select & start moving
    if (isTouch) {
      // Check for double tap as quick toggle
      var now = Date.now();
      var timeDiff = now - lastCanvasTapTime;
      var tapDist = Math.hypot(e.clientX - lastCanvasTapPos.x, e.clientY - lastCanvasTapPos.y);

      if (timeDiff > 0 && timeDiff < 380 && tapDist < 40) {
        lastCanvasTapTime = 0;
        setMobileWallpaperSelected(!wpState.isMobileSelected);
        if (wpState.isMobileSelected) {
          if (hit.target === 'text' || hit.target === 'text-handle') {
            setActiveLayer('text');
          } else {
            setActiveLayer('photo');
          }
        }
        if (navigator.vibrate) {
          try { navigator.vibrate(30); } catch (_) {}
        }
        e.preventDefault();
        return;
      }
      lastCanvasTapTime = now;
      lastCanvasTapPos = { x: e.clientX, y: e.clientY };

      // If not yet in selected edit mode: start Long Press timer
      if (!wpState.isMobileSelected) {
        wpLongPressTimer = setTimeout(function () {
          wpLongPressTimer = null;
          if (!wpTouchDownData || wpTouchDownData.moved) return;

          // Long press success!
          if (navigator.vibrate) {
            try { navigator.vibrate(40); } catch (_) {}
          }
          setMobileWallpaperSelected(true);
          initDragForPoint(wpTouchDownData.startX, wpTouchDownData.startY, wpTouchDownData.pointerId, wpTouchDownData.target);
        }, 320);
        return;
      }
    }

    // If already in selected edit mode OR on desktop mouse:
    initDragForPoint(e.clientX, e.clientY, e.pointerId, hit.target);
    e.preventDefault();
  });

  wpCanvas.addEventListener('pointermove', function (e) {
    if (!wpActivePointers.has(e.pointerId)) return;
    wpActivePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (wpTouchDownData) {
      var distMove = Math.hypot(e.clientX - wpTouchDownData.startX, e.clientY - wpTouchDownData.startY);
      if (distMove > 8) {
        wpTouchDownData.moved = true;
        if (wpLongPressTimer) {
          clearTimeout(wpLongPressTimer);
          wpLongPressTimer = null;
        }
      }
    }

    // Handle 2-finger pinch
    if (wpActivePointers.size === 2 && wpPinchStart) {
      var pts = Array.from(wpActivePointers.values());
      var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      var pinchFactor = dist / wpPinchStart.dist;

      if (wpPinchStart.layer === 'photo') {
        wpState.photoScale = Math.max(0.3, Math.min(3.5, wpPinchStart.initPhotoScale * pinchFactor));
        updateWpPhotoControls();
      } else {
        wpState.size = Math.round(Math.max(20, Math.min(100, wpPinchStart.initSize * pinchFactor)));
        updateWpSizeControls();
      }
      renderWallpaper();
      return;
    }

    if (!wpState._dragging || !wpDragStartData) return;
    e.preventDefault();

    var p = wpCanvasPoint(e.clientX, e.clientY);
    var ratio = WP_RATIOS[wpState.ratio];

    if (wpState._dragTarget === 'text-handle') {
      var currDist = Math.hypot(p.x - wpDragStartData.cx, p.y - wpDragStartData.cy);
      var factor = currDist / wpDragStartData.initDist;
      wpState.size = Math.round(Math.max(20, Math.min(100, wpDragStartData.initSize * factor)));
      updateWpSizeControls();
      renderWallpaper();
    } else if (wpState._dragTarget === 'text') {
      var nx = (p.x - wpDragStartData.offX) / ratio.w;
      var ny = (p.y - wpDragStartData.offY) / ratio.h;
      var sx = wpSnap(nx), sy = wpSnap(ny);
      if (sx !== null) nx = sx;
      if (sy !== null) ny = sy;
      wpState.textNX = Math.max(0.04, Math.min(0.96, nx));
      wpState.textNY = Math.max(0.04, Math.min(0.96, ny));
      renderWallpaper();
    } else if (wpState._dragTarget === 'photo') {
      var dx = (p.x - wpDragStartData.startP.x) / wpDragStartData.rw;
      var dy = (p.y - wpDragStartData.startP.y) / wpDragStartData.rh;
      wpState.photoOffsetX = Math.max(-1.5, Math.min(1.5, wpDragStartData.startOffX + dx));
      wpState.photoOffsetY = Math.max(-1.5, Math.min(1.5, wpDragStartData.startOffY + dy));
      renderWallpaper();
    }
  });

  function wpEndPointer(e) {
    if (wpLongPressTimer) {
      clearTimeout(wpLongPressTimer);
      wpLongPressTimer = null;
    }
    wpTouchDownData = null;

    wpActivePointers.delete(e.pointerId);
    if (wpActivePointers.size === 0) {
      wpState._dragging = false;
      wpState._dragTarget = null;
      wpState._activeHandle = null;
      wpDragStartData = null;
      wpPinchStart = null;
      wpCanvas.classList.remove('dragging', 'resizing');
      renderWallpaper();
      saveWpSettings();
    }
  }

  wpCanvas.addEventListener('pointerup', wpEndPointer);
  wpCanvas.addEventListener('pointercancel', wpEndPointer);
  wpCanvas.addEventListener('pointerleave', function (e) {
    if (wpActivePointers.size === 0) wpEndPointer(e);
  });

  // Mouse wheel zoom on canvas (when Ctrl/Cmd/Alt modifier is held, otherwise smooth column scrolling)
  wpCanvas.addEventListener('wheel', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      e.preventDefault();
      var delta = e.deltaY < 0 ? 1 : -1;
      var p = wpCanvasPoint(e.clientX, e.clientY);
      var hit = wpHitTest(p);

      if (hit.target === 'photo' || wpState.activeLayer === 'photo') {
        var factor = delta > 0 ? 1.08 : 0.92;
        wpState.photoScale = Math.max(0.3, Math.min(3.5, wpState.photoScale * factor));
        updateWpPhotoControls();
        setActiveLayer('photo');
      } else {
        wpState.size = Math.max(20, Math.min(100, wpState.size + delta * 2));
        updateWpSizeControls();
        setActiveLayer('text');
      }
      renderWallpaper();
      saveWpSettings();
    }
  }, { passive: false });

  $('#wpResetPos').addEventListener('click', function () {
    wpState.textNX = 0.5; wpState.textNY = 0.5;
    renderWallpaper(); saveWpSettings();
  });

  /* ---- Scaled Cover Rendering for Uploaded Image ---- */
  function drawCoverScaled(c, img, w, h, scale, offX, offY) {
    var ir = img.width / img.height, cr = w / h;
    var baseW, baseH;
    if (ir > cr) {
      baseH = h;
      baseW = baseH * ir;
    } else {
      baseW = w;
      baseH = baseW / ir;
    }
    var drawW = baseW * (scale || 1.0);
    var drawH = baseH * (scale || 1.0);
    var drawX = (w - drawW) / 2 + ((offX || 0) * w);
    var drawY = (h - drawH) / 2 + ((offY || 0) * h);

    c.save();
    c.fillStyle = '#000000';
    c.fillRect(0, 0, w, h);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.drawImage(img, drawX, drawY, drawW, drawH);
    c.restore();
  }

  /* ---- Render Text & Interactive Overlays ---- */
  function drawWpText(c, ratio, forExport) {
    var text = $('#wpText').value.trim();
    var w = ratio.w, h = ratio.h;
    if (!wpState.photo) {
      var scrim = c.createLinearGradient(0, 0, 0, h);
      scrim.addColorStop(0, 'rgba(0,0,0,0.10)');
      scrim.addColorStop(0.5, 'rgba(0,0,0,0.24)');
      scrim.addColorStop(1, 'rgba(0,0,0,0.10)');
      c.fillStyle = scrim; c.fillRect(0, 0, w, h);
    }

    if (!text) { wpState._box = null; return; }

    var px = Math.round(wpState.size * (w / 1080));
    c.font = '600 ' + px + 'px "Cinzel", "Georgia", serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    var maxW = w * 0.82;
    var words = text.split(/\s+/), lines = [], cur = '';
    words.forEach(function (wd) {
      var t = cur ? cur + ' ' + wd : wd;
      if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = wd; }
      else cur = t;
    });
    if (cur) lines.push(cur);

    var maxLineWidth = 0;
    lines.forEach(function (ln) {
      var mw = c.measureText(ln).width;
      if (mw > maxLineWidth) maxLineWidth = mw;
    });
    if (maxLineWidth === 0) maxLineWidth = maxW * 0.6;

    var lh = px * 1.35, total = lines.length * lh;
    var cx = wpState.textNX * w, cy = wpState.textNY * h;
    var y0 = cy - total / 2;
    var fill = wpState.tone === 'light' ? '#ffffff' : '#241a3a';

    lines.forEach(function (ln, i) {
      var y = y0 + i * lh + lh / 2;
      if (wpState.tone === 'light') {
        c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = px * 0.12; c.strokeText(ln, cx, y);
      }
      c.fillStyle = fill;
      c.shadowColor = wpState.tone === 'light' ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.25)';
      c.shadowBlur = px * 0.25;
      c.fillText(ln, cx, y);
      c.shadowBlur = 0;
    });

    var pad = px * 0.35;
    wpState._box = {
      x: cx - maxLineWidth / 2 - pad,
      y: y0 - pad,
      w: maxLineWidth + pad * 2,
      h: total + pad * 2,
      cx: cx,
      cy: cy,
      px: px
    };

    if (!forExport) {
      var isTouchMobile = isMobileTouchMode();
      var isSelectedForEdit = !isTouchMobile || wpState.isMobileSelected;

      if (wpState._dragging) {
        wpDrawGuides(c, ratio);
      }
      if (isSelectedForEdit && (wpState.activeLayer === 'text' || wpState._dragging)) {
        c.save();
        c.strokeStyle = 'rgba(255,255,255,0.92)';
        c.lineWidth = Math.max(3, px * 0.05);
        c.setLineDash([px * 0.24, px * 0.18]);
        c.strokeRect(wpState._box.x, wpState._box.y, wpState._box.w, wpState._box.h);
        c.setLineDash([]);

        // 4 corner handles
        var handleR = Math.max(16, px * 0.28);
        var corners = [
          [wpState._box.x, wpState._box.y],
          [wpState._box.x + wpState._box.w, wpState._box.y],
          [wpState._box.x + wpState._box.w, wpState._box.y + wpState._box.h],
          [wpState._box.x, wpState._box.y + wpState._box.h]
        ];
        corners.forEach(function (pt) {
          c.fillStyle = '#ffffff';
          c.strokeStyle = '#9a63d2';
          c.lineWidth = Math.max(3, px * 0.06);
          c.beginPath();
          c.arc(pt[0], pt[1], handleR, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        });
        c.restore();
      }
    }
  }

  function wpDrawGuides(c, ratio) {
    var w = ratio.w, h = ratio.h;
    var xs = [1 / 3, 0.5, 2 / 3], ys = [1 / 3, 0.5, 2 / 3];
    function line(x1, y1, x2, y2, active) {
      c.setLineDash([]);
      c.lineWidth = active ? Math.max(4, w * 0.003) : Math.max(2.5, w * 0.0018);
      c.strokeStyle = 'rgba(0,0,0,0.32)'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.strokeStyle = active ? 'rgba(130,240,180,0.98)' : 'rgba(255,255,255,0.55)';
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    }
    xs.forEach(function (gx) { line(gx * w, 0, gx * w, h, Math.abs(wpState.textNX - gx) < 0.002); });
    ys.forEach(function (gy) { line(0, gy * h, w, gy * h, Math.abs(wpState.textNY - gy) < 0.002); });
    c.setLineDash([]);
  }

  var wpImgCache = null, wpImgSrc = null;
  function paintWallpaperToCanvas(cnv, forExport) {
    if (!cnv) return;
    var ratio = WP_RATIOS[wpState.ratio];
    cnv.width = ratio.w; cnv.height = ratio.h;
    cnv.style.aspectRatio = ratio.w + ' / ' + ratio.h;
    var c = cnv.getContext('2d');

    function paint() {
      if (wpState.photo) {
        if (wpImgCache) {
          drawCoverScaled(c, wpImgCache, ratio.w, ratio.h, wpState.photoScale, wpState.photoOffsetX, wpState.photoOffsetY);
        }
        drawWpText(c, ratio, !!forExport);
      } else {
        var preset = WP_NATURE_PRESETS[wpState.preset] || WP_NATURE_PRESETS[0];
        var isDesk = wpState.ratio === 'desktop';
        var cacheKey = preset.id + (isDesk ? '_desktop' : '_phone');
        var cached = wpPresetImgCache[cacheKey];
        if (cached && cached.complete && cached.naturalWidth > 0) {
          drawCoverScaled(c, cached, ratio.w, ratio.h, wpState.photoScale, wpState.photoOffsetX, wpState.photoOffsetY);
          if (preset.vignette) {
            wpVignette(c, ratio.w, ratio.h, preset.vignette);
          }
          drawWpText(c, ratio, !!forExport);
        } else {
          // Draw instant peaceful nature gradient background so canvas is never black
          c.clearRect(0, 0, ratio.w, ratio.h);
          var grad = c.createLinearGradient(0, 0, ratio.w, ratio.h);
          grad.addColorStop(0, '#1a3323');
          grad.addColorStop(0.5, '#2b5239');
          grad.addColorStop(1, '#112117');
          c.fillStyle = grad;
          c.fillRect(0, 0, ratio.w, ratio.h);
          drawWpText(c, ratio, !!forExport);

          getPresetImage(wpState.preset, wpState.ratio, function (loadedImg) {
            if (loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0) {
              c.clearRect(0, 0, ratio.w, ratio.h);
              drawCoverScaled(c, loadedImg, ratio.w, ratio.h, wpState.photoScale, wpState.photoOffsetX, wpState.photoOffsetY);
              if (preset.vignette) {
                wpVignette(c, ratio.w, ratio.h, preset.vignette);
              }
              drawWpText(c, ratio, !!forExport);
            }
          });
        }
      }
    }

    if (wpState.photo) {
      if (wpImgCache && wpImgSrc === wpState.photo) {
        paint();
      } else {
        var img = new Image();
        img.onload = function () {
          wpImgCache = img;
          wpImgSrc = wpState.photo;
          paint();
        };
        img.src = wpState.photo;
      }
    } else {
      paint();
    }
  }

  function renderWallpaper(forExport) {
    var cnv = $('#wpCanvas');
    if (cnv) {
      paintWallpaperToCanvas(cnv, forExport);
    }
    var fsModal = $('#wpFullscreenModal');
    if (fsModal && !fsModal.classList.contains('hidden')) {
      var fsCnv = $('#wpFsCanvas');
      if (fsCnv) {
        paintWallpaperToCanvas(fsCnv, true);
      }
    }
  }

  function triggerWallpaperExport() {
    // Gate: exporting/saving a wallpaper requires an account
    if (!requireLogin('Sign in to save & download your wallpaper ✨')) return;
    // Gate: unlimited wallpaper downloads are a Pro benefit
    if (!requirePaid('Wallpaper downloads')) return;
    // 1. Render clean canvas without UI selection boxes or handles
    renderWallpaper(true);
    var cnv = $('#wpCanvas');
    if (!cnv) return;

    var fileName = 'luminara-affirmation-' + (wpState.ratio || '9:16') + '.png';
    var dataUrl = cnv.toDataURL('image/png');

    // 2. Restore interactive editing state
    renderWallpaper(false);

    // 3. Immediately & directly trigger download in background
    var a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      a.remove();
    }, 800);

    // 4. Best-effort usage record (existing table wallpapers)
    var wpTextVal = ($('#wpText') && $('#wpText').value || '').trim();
    pushRow('wallpapers', { prompt: wpTextVal, style: wpState.tone || '', image_url: '' });
  }

  var wpExportBtn = $('#wpExport');
  if (wpExportBtn) {
    wpExportBtn.addEventListener('click', triggerWallpaperExport);
  }
  var wpTopExportBtn = $('#wpTopExportBtn');
  if (wpTopExportBtn) {
    wpTopExportBtn.addEventListener('click', triggerWallpaperExport);
  }

  /* ═══════ Full-Screen Immersive Wallpaper Preview ═══════ */
  var wpFullscreenModal = $('#wpFullscreenModal');
  var wpFsFrame = $('#wpFsFrame');
  var wpFsCanvas = $('#wpFsCanvas');
  var wpFsMockOverlay = $('#wpFsMockOverlay');
  var wpFsIdleTimer = null;

  function resetFsIdleTimer(duration) {
    if (!wpFullscreenModal || wpFullscreenModal.classList.contains('hidden')) return;
    wpFullscreenModal.classList.remove('idle');
    clearTimeout(wpFsIdleTimer);
    var timeout = typeof duration === 'number' ? duration : 2000;
    wpFsIdleTimer = setTimeout(function () {
      if (wpFullscreenModal && !wpFullscreenModal.classList.contains('hidden')) {
        wpFullscreenModal.classList.add('idle');
      }
    }, timeout);
  }

  function updateFullscreenPreviewUI() {
    if (!wpFullscreenModal || wpFullscreenModal.classList.contains('hidden')) return;

    var isDesk = wpState.ratio === 'desktop';
    if (wpFsFrame) {
      wpFsFrame.setAttribute('data-ratio', isDesk ? 'desktop' : 'phone');
    }
    
    var ratioLabel = $('#wpFsRatioLabel');
    if (ratioLabel) {
      ratioLabel.textContent = isDesk ? '16:9 Desktop (Full Display)' : '9:16 Phone (Lock Screen)';
    }

    var ratioIco = $('#wpFsRatioIco');
    var ratioTxt = $('#wpFsRatioTxt');
    if (ratioIco && ratioTxt) {
      ratioIco.textContent = isDesk ? '📱' : '💻';
      ratioTxt.textContent = isDesk ? 'Phone (9:16)' : 'Desktop (16:9)';
    }

    // Update real time for realistic lock screen mockup
    var now = new Date();
    var hrs = String(now.getHours()).padStart(2, '0');
    var mins = String(now.getMinutes()).padStart(2, '0');
    var timeStr = hrs + ':' + mins;
    var mockTime = $('#wpFsMockTime');
    var mockBigTime = $('#wpFsMockBigTime');
    if (mockTime) mockTime.textContent = timeStr;
    if (mockBigTime) mockBigTime.textContent = timeStr;

    var mockDate = $('#wpFsMockDate');
    if (mockDate) {
      var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      mockDate.textContent = days[now.getDay()] + ', ' + months[now.getMonth()] + ' ' + now.getDate();
    }

    if (wpFsCanvas) {
      paintWallpaperToCanvas(wpFsCanvas, true);
    }
  }

  function requestNativeFullscreen() {
    var el = document.documentElement;
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(function () {});
    } else if (el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen().catch(function () {});
    } else if (el.mozRequestFullScreen) {
      el.mozRequestFullScreen().catch(function () {});
    } else if (el.msRequestFullscreen) {
      el.msRequestFullscreen().catch(function () {});
    }
  }

  function exitNativeFullscreen() {
    var isFs = !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
    if (isFs) {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(function () {});
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen().catch(function () {});
      } else if (document.mozCancelFullScreen) {
        document.mozCancelFullScreen().catch(function () {});
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen().catch(function () {});
      }
    }
  }

  function openWallpaperFullscreen() {
    if (!wpFullscreenModal) return;
    wpFullscreenModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    updateFullscreenPreviewUI();
    resetFsIdleTimer();
    
    // Automatically trigger native browser fullscreen by default on both desktop & mobile
    requestNativeFullscreen();
    updateBrowserFsBtnState();
  }

  function closeWallpaperFullscreen() {
    if (!wpFullscreenModal) return;
    wpFullscreenModal.classList.add('hidden');
    document.body.style.overflow = '';
    clearTimeout(wpFsIdleTimer);
    exitNativeFullscreen();
    updateBrowserFsBtnState();
  }

  var wasIdleOnTouch = false;
  var lastTouchTime = 0;

  if (wpFullscreenModal) {
    wpFullscreenModal.addEventListener('mousemove', function () {
      resetFsIdleTimer(2000);
    });

    wpFullscreenModal.addEventListener('touchstart', function () {
      wasIdleOnTouch = wpFullscreenModal.classList.contains('idle');
      lastTouchTime = Date.now();
      resetFsIdleTimer(2000);
    }, { passive: true });

    wpFullscreenModal.addEventListener('touchmove', function () {
      resetFsIdleTimer(2000);
    }, { passive: true });

    wpFullscreenModal.addEventListener('click', function (e) {
      var isRecentTouch = (Date.now() - lastTouchTime) < 500;
      var isStageOrBackdrop = (
        e.target === wpFsCanvas ||
        e.target === wpFsFrame ||
        e.target === wpFullscreenModal ||
        (e.target.classList && (e.target.classList.contains('wp-fs-backdrop') || e.target.classList.contains('wp-fs-stage')))
      );

      if (isStageOrBackdrop) {
        if (isRecentTouch) {
          // Triggered by mobile tap
          if (wasIdleOnTouch) {
            // It was hidden before tap, now woken up -> KEEP it visible for 2s!
            resetFsIdleTimer(2000);
          } else {
            // It was already visible before tap -> clicking empty background dismisses it
            clearTimeout(wpFsIdleTimer);
            wpFullscreenModal.classList.add('idle');
          }
        } else {
          // Desktop mouse click
          if (wpFullscreenModal.classList.contains('idle')) {
            resetFsIdleTimer(2000);
          } else {
            clearTimeout(wpFsIdleTimer);
            wpFullscreenModal.classList.add('idle');
          }
        }
      } else {
        // Clicked on toolbar buttons or other controls
        resetFsIdleTimer(2000);
      }
      wasIdleOnTouch = false;
    });
  }

  /* Canvas In-Box Fullscreen Button Hover / Touch 3-second Timer */
  var wpCanvasWrap = $('#wpCanvasWrap');
  var wpCanvasExpandBtn = $('#wpCanvasExpandBtn');
  var wpCanvasBtnTimer = null;

  function positionCanvasExpandBtn() {
    if (!wpCanvasExpandBtn || !wpCanvas) return;
    var canvasRect = wpCanvas.getBoundingClientRect();
    var wrapRect = wpCanvasWrap ? wpCanvasWrap.getBoundingClientRect() : canvasRect;
    if (canvasRect.width > 0 && canvasRect.height > 0) {
      var offsetRight = Math.max(8, wrapRect.right - canvasRect.right + 10);
      var offsetTop = Math.max(8, canvasRect.top - wrapRect.top + 10);
      wpCanvasExpandBtn.style.right = offsetRight + 'px';
      wpCanvasExpandBtn.style.top = offsetTop + 'px';
    }
  }

  function showCanvasExpandBtn() {
    if (!wpCanvasExpandBtn) return;
    positionCanvasExpandBtn();
    wpCanvasExpandBtn.classList.add('visible');
    clearTimeout(wpCanvasBtnTimer);
    wpCanvasBtnTimer = setTimeout(function () {
      if (wpCanvasExpandBtn && !wpCanvasExpandBtn.matches(':hover')) {
        wpCanvasExpandBtn.classList.remove('visible');
      }
    }, 3000);
  }

  function hideCanvasExpandBtn() {
    clearTimeout(wpCanvasBtnTimer);
    if (wpCanvasExpandBtn && !wpCanvasExpandBtn.matches(':hover')) {
      wpCanvasExpandBtn.classList.remove('visible');
    }
  }

  if (wpCanvasWrap) {
    wpCanvasWrap.addEventListener('mouseenter', showCanvasExpandBtn);
    wpCanvasWrap.addEventListener('mousemove', showCanvasExpandBtn);
    wpCanvasWrap.addEventListener('touchstart', showCanvasExpandBtn, { passive: true });
    wpCanvasWrap.addEventListener('touchmove', showCanvasExpandBtn, { passive: true });
    wpCanvasWrap.addEventListener('mouseleave', function () {
      hideCanvasExpandBtn();
    });
  }

  if (wpCanvasExpandBtn) {
    wpCanvasExpandBtn.addEventListener('mouseenter', function () {
      clearTimeout(wpCanvasBtnTimer);
      wpCanvasExpandBtn.classList.add('visible');
    });
    wpCanvasExpandBtn.addEventListener('mouseleave', function () {
      showCanvasExpandBtn();
    });
    wpCanvasExpandBtn.addEventListener('click', function () {
      if (!requirePaid('Wallpaper Studio')) return;
      openWallpaperFullscreen();
    });
  }

  var wpFsCloseBtn = $('#wpFsCloseBtn');
  if (wpFsCloseBtn) {
    wpFsCloseBtn.addEventListener('click', closeWallpaperFullscreen);
  }

  var wpFsBackdrop = $('#wpFsBackdrop');
  if (wpFsBackdrop) {
    wpFsBackdrop.addEventListener('click', closeWallpaperFullscreen);
  }

  var wpFsBrowserFsBtn = $('#wpFsBrowserFsBtn');
  if (wpFsBrowserFsBtn) {
    wpFsBrowserFsBtn.addEventListener('click', function () {
      var isFs = !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
      if (!isFs) {
        requestNativeFullscreen();
      } else {
        exitNativeFullscreen();
      }
      resetFsIdleTimer(2000);
    });
  }

  function updateBrowserFsBtnState() {
    var isFs = !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
    var ico = $('#wpFsBrowserFsIco');
    var txt = $('#wpFsBrowserFsTxt');
    var btn = $('#wpFsBrowserFsBtn');
    if (ico) ico.textContent = isFs ? '🗗' : '⛶';
    if (txt) txt.textContent = isFs ? 'Exit Screen' : 'Fullscreen';
    if (btn) btn.classList.toggle('active', isFs);
  }

  ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange'].forEach(function (evt) {
    document.addEventListener(evt, updateBrowserFsBtnState);
  });

  var wpFsExportBtn = $('#wpFsExportBtn');
  if (wpFsExportBtn) {
    wpFsExportBtn.addEventListener('click', function () {
      triggerWallpaperExport();
    });
  }

  var wpFsShuffleBtn = $('#wpFsShuffleBtn');
  if (wpFsShuffleBtn) {
    wpFsShuffleBtn.addEventListener('click', function () {
      var quote = WP_QUOTES[Math.floor(Math.random() * WP_QUOTES.length)];
      syncAffirmationText(quote, 'fs');
      updateFullscreenPreviewUI();
      resetFsIdleTimer();
    });
  }

  var wpFsRatioBtn = $('#wpFsRatioBtn');
  if (wpFsRatioBtn) {
    wpFsRatioBtn.addEventListener('click', function () {
      wpState.ratio = wpState.ratio === 'desktop' ? 'phone' : 'desktop';
      updateWpRatioUI();
      renderWpPresets();
      renderWallpaper();
      updateFullscreenPreviewUI();
      saveWpSettings();
      resetFsIdleTimer();
    });
  }

  var wpFsToggleClockBtn = $('#wpFsToggleClockBtn');
  if (wpFsToggleClockBtn) {
    wpFsToggleClockBtn.addEventListener('click', function () {
      if (wpFsMockOverlay) {
        var isHidden = wpFsMockOverlay.classList.contains('hidden');
        wpFsMockOverlay.classList.toggle('hidden', !isHidden);
        wpFsToggleClockBtn.classList.toggle('active', isHidden);
      }
      resetFsIdleTimer();
    });
  }

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && wpFullscreenModal && !wpFullscreenModal.classList.contains('hidden')) {
      closeWallpaperFullscreen();
    }
  });

  window.addEventListener('resize', function () {
    if (wpFullscreenModal && !wpFullscreenModal.classList.contains('hidden')) {
      updateFullscreenPreviewUI();
    }
  });

  /* Studio Tab Switcher (Mobile) */
  function switchToWpTab(tabName) {
    $$('.wp-studio-tab').forEach(function (t) { t.classList.toggle('active', t.dataset.wptab === tabName); });
    var panelMap = {
      bg: '#wpPanelBg',
      quote: '#wpPanelQuote',
      style: '#wpPanelStyle'
    };
    $$('.wp-tab-panel').forEach(function (p) { p.classList.remove('active'); });
    var activePanel = $(panelMap[tabName]);
    if (activePanel) activePanel.classList.add('active');
  }

  $$('.wp-studio-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      switchToWpTab(this.dataset.wptab);
    });
  });

  /* In-Canvas Floating Buttons: Direct Upload & Presets Jump */
  function handleDirectPhotoUpload() {
    var fileInput = $('#wpPhoto');
    if (fileInput) fileInput.click();
  }

  function jumpToPresets() {
    switchToWpTab('bg');
    var targetSection = $('#wpPresetsSection');
    if (targetSection) {
      targetSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      targetSection.classList.add('wp-highlight-pulse');
      setTimeout(function () { targetSection.classList.remove('wp-highlight-pulse'); }, 1400);
    }
  }

  /* Editor Top Bar Quick Action Buttons */
  var wpBarUploadBtn = $('#wpBarUploadBtn');
  if (wpBarUploadBtn) {
    wpBarUploadBtn.addEventListener('click', handleDirectPhotoUpload);
  }

  var wpBarPresetBtn = $('#wpBarPresetBtn');
  if (wpBarPresetBtn) {
    wpBarPresetBtn.addEventListener('click', jumpToPresets);
  }

  renderWpPresets();
  updateWpRatioUI();
  updateWpBarUploadState();
  if ($('#wpText')) $('#wpText').value = WP_QUOTES[0];
  if ($('#wpLiveInput')) $('#wpLiveInput').value = WP_QUOTES[0];
  updateQuoteCharCounts();
  autoResizeLiveInput(false);
  updateWpSizeControls();
  updateWpPhotoControls();
  renderWallpaper();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { renderWallpaper(); });

  /* ═══════ AI Avatar Speaker ═══════ */
  var AV_PRESETS = [
    { ico: '👩', name: 'Warm Woman', prompt: 'portrait of a warm, friendly woman in her 30s with soft brown hair and kind brown eyes, gentle smile, soft studio light' },
    { ico: '👨', name: 'Kind Man', prompt: 'portrait of a kind, wise man in his 40s with short dark hair and a gentle smile, warm lighting' },
    { ico: '🧑', name: 'Peaceful Guide', prompt: 'portrait of a calm, serene person with a peaceful expression, soft natural light' },
    { ico: '👵', name: 'Elder Sage', prompt: 'portrait of a wise elderly woman with silver hair and sparkling eyes, sage energy, soft light' },
    { ico: '🧕', name: 'Cosmic Muse', prompt: 'portrait of a mystical woman with flowing hair and luminous eyes, ethereal glow' },
    { ico: '🧔', name: 'Strong Mentor', prompt: 'portrait of a confident mentor with a reassuring smile, cinematic light' }
  ];
  var AV_BASE = 'https://image.pollinations.ai/prompt/';
  var avStateImg = db.avatarImg || null;

  function avPollUrl(prompt) {
    return AV_BASE + encodeURIComponent(prompt + ', photorealistic portrait, upper body') + '?width=512&height=512&nologo=true&seed=' + Math.floor(Math.random() * 100000);
  }
  function renderAvPresets() {
    var wrap = $('#avPresets'); wrap.innerHTML = '';
    AV_PRESETS.forEach(function (p, i) {
      var b = document.createElement('button');
      b.className = 'av-preset'; b.type = 'button'; b.dataset.i = i;
      b.innerHTML = '<span class="ap-ico">' + p.ico + '</span>' + p.name;
      b.addEventListener('click', function () {
        $('#avPrompt').value = p.prompt;
        $$('.av-preset').forEach(function (x) { x.classList.toggle('active', x === b); });
      });
      wrap.appendChild(b);
    });
  }
  function setAvImg(src, label) {
    avStateImg = src;
    db.avatarImg = src; save();
    $('#avImg').src = src;
    $('#avState').textContent = label || 'Your avatar is ready ✨ Press ▶ Speak It';
  }
  $('#avGen').addEventListener('click', function () {
    var p = $('#avPrompt').value.trim();
    if (!p) { $('#avState').textContent = 'Pick a preset or describe your avatar first ✍️'; return; }
    $('#avState').textContent = 'Creating your avatar… (free AI, ~10 s)';
    setAvImg(avPollUrl(p), 'Your avatar is ready ✨ Press ▶ Speak It');
  });
  $('#avUsePhoto').addEventListener('click', function () { $('#avPhoto').click(); });
  $('#avPhoto').addEventListener('change', function () {
    var f = this.files && this.files[0];
    if (!f) return;
    compressImage(f, function (data) {
      if (!data) return;
      setAvImg(data, 'Using your photo — press ▶ Speak It');
    });
  });

  var avVoices = [];
  function fillVoices() {
    if (!window.speechSynthesis) return;
    avVoices = window.speechSynthesis.getVoices().filter(function (v) { return /^en/i.test(v.lang); });
    var sel = $('#avVoice'); sel.innerHTML = '';
    if (!avVoices.length) {
      var d = document.createElement('option'); d.value = -1; d.textContent = 'Default voice'; sel.appendChild(d); return;
    }
    avVoices.forEach(function (v, i) {
      var o = document.createElement('option'); o.value = i; o.textContent = v.name.replace(/Microsoft |Google |Natural /g, '');
      sel.appendChild(o);
    });
  }
  if (window.speechSynthesis) {
    fillVoices();
    window.speechSynthesis.onvoiceschanged = fillVoices;
  }
  function avStopTalk() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    $('#avFace').classList.remove('talking');
    $('#avState').textContent = 'Stopped. Press ▶ Speak It to hear it again.';
  }
  $('#avStop').addEventListener('click', avStopTalk);
  $('#avSpeak').addEventListener('click', function () {
    if (!window.speechSynthesis) { $('#avState').textContent = 'Speech is not supported on this device.'; return; }
    var text = $('#avText').value.trim();
    if (!text) { $('#avState').textContent = 'Write an affirmation to speak first ✍️'; return; }
    if (!avStateImg) { $('#avState').textContent = 'Generate your avatar first — see step 1 ✨'; return; }
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    var vi = $('#avVoice').value;
    if (avVoices[vi]) u.voice = avVoices[vi];
    u.rate = 0.95; u.pitch = 1.0;
    u.onstart = function () { $('#avFace').classList.add('talking'); $('#avState').textContent = 'Speaking… your guide is with you ✨'; };
    u.onend = function () { $('#avFace').classList.remove('talking'); $('#avState').textContent = 'Done. That affirmation is now yours. ✨'; };
    u.onerror = function () { $('#avFace').classList.remove('talking'); };
    window.speechSynthesis.speak(u);
  });
  $('#avShuffle').addEventListener('click', function () {
    $('#avText').value = WP_QUOTES[Math.floor(Math.random() * WP_QUOTES.length)];
  });

  renderAvPresets();
  if (avStateImg) { $('#avImg').src = avStateImg; $('#avState').textContent = 'Your avatar is ready ✨ Press ▶ Speak It'; }
  $('#avText').value = WP_QUOTES[0];

  /* ═══════ Saved Inspiration (collect from any app) ═══════ */
  function renderSaved() {
    var wrap = $('#savedList');
    wrap.innerHTML = '';
    if (!db.saved || !db.saved.length) {
      wrap.appendChild(el('div', 'empty', 'Nothing saved yet — share or paste something inspiring ✨'));
      return;
    }
    db.saved.forEach(function (s) {
      var item = el('div', 'list-item');
      var mid = el('div', 'grow');
      if (s.title) mid.appendChild(el('div', 'title', s.title));
      var isLink = s.link || /^https?:\/\//i.test(s.text);
      if (isLink) {
        var a = document.createElement('a');
        a.className = 'saved-link';
        a.href = s.link || s.text;
        a.target = '_blank'; a.rel = 'noopener';
        a.textContent = s.link || s.text;
        mid.appendChild(a);
      } else {
        mid.appendChild(el('div', 'title', s.text));
      }
      var when = new Date(s.ts).toLocaleDateString();
      mid.appendChild(el('div', 'meta', (s.from === 'share' ? '🔗 Shared' : '🔖 Saved') + ' · ' + when));
      var delBtn = el('button', 'icon-btn', '✕');
      delBtn.title = 'Remove';
      delBtn.addEventListener('click', function () {
        db.saved = db.saved.filter(function (x) { return x.id !== s.id; });
        save(); renderSaved();
      });
      item.appendChild(mid); item.appendChild(delBtn);
      wrap.appendChild(item);
    });
  }
  function addSaved(text, title, from) {
    text = (text || '').trim();
    if (!text) return;
    db.saved = db.saved || [];
    db.saved.unshift({
      id: uid(),
      text: text,
      title: (title || '').trim(),
      link: /^https?:\/\//i.test(text) ? text : '',
      ts: Date.now(),
      from: from || 'paste'
    });
    save(); renderSaved();
  }
  $('#savedAdd').addEventListener('click', function () {
    var text = $('#savedInput').value.trim();
    if (!text) { $('#savedInput').focus(); return; }
    addSaved(text, $('#savedTitle').value);
    $('#savedInput').value = ''; $('#savedTitle').value = '';
  });
  $('#savedInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#savedAdd').click(); }
  });
  function handleShared() {
    try {
      var q = new URLSearchParams(location.search);
      var text = (q.get('text') || '').trim();
      var title = (q.get('title') || '').trim();
      var url = (q.get('url') || '').trim();
      var content = text || url || '';
      if (!content) return;
      addSaved(content, title, 'share');
      goTab('tab-saved');
    } catch (e) {}
  }
  renderSaved();
  handleShared();

  /* ═══════ Manifest Song (Web Audio, zero cost) ═══════ */
  var SONG_STYLES = {
    calm:      { bpm: 72, wave: 'sine',     vol: 0.30, chords: [['C3','G3','E4'],['A2','E3','C4'],['F2','C3','A3'],['G2','D3','B3']] },
    uplifting: { bpm: 98, wave: 'triangle', vol: 0.26, chords: [['C3','E3','G3'],['G2','B2','D3'],['A2','C3','E3'],['F2','A2','C3']] },
    dreamy:    { bpm: 62, wave: 'sine',     vol: 0.28, chords: [['A2','E3','C4'],['F2','C3','A3'],['C3','G3','E4'],['G2','D3','B3']] }
  };
  var SONG_THEMES = {
    abundance: { ico: '💎', obj: 'abundance', img: 'golden light', affirms: ['I am worthy of every gift', 'Abundance pours into my days'] },
    love:      { ico: '💖', obj: 'love', img: 'a warm glow', affirms: ['I am ready to receive love', 'My heart is soft and open'] },
    career:    { ico: '⭐', obj: 'purpose', img: 'a rising sun', affirms: ['My work is my joy', 'I walk the path of my purpose'] },
    wellness:  { ico: '🌿', obj: 'health', img: 'morning air', affirms: ['My body is my temple', 'I feel light and whole'] },
    dream:     { ico: '🌟', obj: 'the life I dream of', img: 'a quiet shore', affirms: ['I am becoming who I am', 'My dream is already true'] }
  };
  var songStyle = 'calm';
  var songLines = [];
  function songTheme(input) {
    var t = (input || '').toLowerCase();
    if (/(money|wealth|rich|abundan|financ|prosper)/.test(t)) return 'abundance';
    if (/(love|lover|partner|marry|soulmate|heart)/.test(t)) return 'love';
    if (/(job|career|business|work|success|promot|studio)/.test(t)) return 'career';
    if (/(health|heal|strong|energ|fit|well|body)/.test(t)) return 'wellness';
    return 'dream';
  }
  function buildLyrics(input, theme) {
    var th = SONG_THEMES[theme];
    var dream = (input || 'the life I dream of').replace(/\s+/g, ' ').trim();
    if (dream.length > 46) dream = dream.slice(0, 46).trim() + '…';
    return [
      'Verse 1',
      'I dream of ' + dream,
      'A future already mine',
      'Every morning calls it closer',
      'Light is tracing every line',
      'Chorus',
      'And I feel it now, ' + th.obj,
      'Rising in my chest',
      'I am becoming ' + dream,
      'With every golden breath',
      'Verse 2',
      th.affirms[0],
      'I breathe it in, I let it grow',
      th.affirms[1],
      'The universe already knows',
      'Chorus',
      'And I feel it now, ' + th.obj,
      'Rising in my chest',
      'I am becoming ' + dream,
      'With every golden breath',
      'Bridge',
      'I hold this truth like a flame',
      'A sky of ' + th.img + ' opens wide',
      'It was always mine to claim'
    ];
  }
  function renderSongLines() {
    var wrap = $('#songLyrics');
    wrap.innerHTML = '';
    songLines.forEach(function (line) {
      if (line.section) wrap.appendChild(el('div', 'sl-section', line.section));
      else wrap.appendChild(el('p', 'sl-line', line.text));
    });
    $('#songPlay').classList.remove('hidden');
    $('#songStop').classList.add('hidden');
  }
  function noteFreq(n) {
    var semis = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
    var m = n.match(/^([A-G]#?)(\d)$/);
    if (!m) return 440;
    var midi = (parseInt(m[2], 10) + 1) * 12 + semis[m[1]];
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  function playTone(ctx, t0, freq, dur, wave, vol) {
    var o = ctx.createOscillator(); o.type = wave; o.frequency.value = freq;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.12);
    g.gain.setValueAtTime(vol, t0 + dur * 0.7);
    g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  var songCtx = null, songTimer = null;
  function playSong() {
    if (!songLines.length) return;
    stopSong();
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('no-audio');
      var ctx = songCtx = new AC();
      var st = SONG_STYLES[songStyle] || SONG_STYLES.calm;
      var beat = 60 / st.bpm;
      var lineDur = beat * 8;
      var startT = ctx.currentTime + 0.15;
      var li = 0;
      songLines.forEach(function (line) {
        if (line.section) return;
        var ch = st.chords[li % st.chords.length];
        var t0 = startT + li * lineDur;
        ch.forEach(function (n) { playTone(ctx, t0, noteFreq(n), lineDur * 1.1, st.wave, st.vol); });
        playTone(ctx, t0, noteFreq(ch[0]) / 2, lineDur, 'sine', st.vol * 0.7);
        for (var b = 0; b < 4; b++) {
          playTone(ctx, t0 + b * beat * 2, noteFreq(ch[b % ch.length]) * 2, beat * 1.6, st.wave, st.vol * 0.5);
        }
        (function (idx) {
          setTimeout(function () {
            $$('#songLyrics .sl-line').forEach(function (p, j) { p.classList.toggle('active', j === idx); });
            var cur = document.querySelector('#songLyrics .sl-line.active');
            if (cur && cur.scrollIntoView) cur.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, (startT - ctx.currentTime) * 1000 + idx * lineDur * 1000);
        })(li);
        li++;
      });
      var total = (startT - ctx.currentTime) * 1000 + songLines.filter(function (l) { return !l.section; }).length * lineDur * 1000;
      songTimer = setTimeout(function () {
        $$('#songLyrics .sl-line').forEach(function (p) { p.classList.remove('active'); });
        $('#songPlay').classList.remove('hidden'); $('#songStop').classList.add('hidden');
      }, total + 1500);
      $('#songPlay').classList.add('hidden'); $('#songStop').classList.remove('hidden');
    } catch (e) {
      $('#songLyrics').appendChild(el('div', 'meta', 'Playback needs audio support — try a desktop browser.'));
    }
  }
  function stopSong() {
    if (songTimer) { clearTimeout(songTimer); songTimer = null; }
    if (songCtx) { try { songCtx.close(); } catch (e) {} songCtx = null; }
    $$('#songLyrics .sl-line').forEach(function (p) { p.classList.remove('active'); });
    $('#songPlay').classList.remove('hidden'); $('#songStop').classList.add('hidden');
  }
  $('#songGen').addEventListener('click', function () {
    var input = $('#songInput').value.trim();
    if (!input) { $('#songInput').focus(); return; }
    var raw = buildLyrics(input, songTheme(input));
    songLines = raw.map(function (s) { return /^(Verse|Chorus|Bridge)/.test(s) ? { section: s } : { text: s }; });
    stopSong();
    renderSongLines();
  });
  $('#songInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#songGen').click(); }
  });
  $('#songPlay').addEventListener('click', playSong);
  $('#songStop').addEventListener('click', stopSong);
  $$('#songStyles .chip').forEach(function (c) {
    c.addEventListener('click', function () {
      songStyle = c.dataset.style;
      $$('#songStyles .chip').forEach(function (x) { x.classList.toggle('active', x === c); });
    });
  });

  /* ═══════ PWA ═══════ */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      if (reg) reg.update();
    }).catch(function () {});
  }
  /* ═══════ PWA: unified install / add-to-home-screen ═══════ */
  var deferredPrompt = null;
  var isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function isStandalone() {
    return window.matchMedia && window.matchMedia('(display-mode: standalone)').matches ||
      (navigator.standalone === true);
  }
  function refreshInstallBtn() {
    if (isStandalone()) { $('#installBtn').classList.add('hidden'); return; }
    $('#installBtn').classList.remove('hidden');
  }
  function showInstallGuide() {
    var guide = $('#imGuide');
    if (!guide) return;
    var steps = isIOS ? [
      'Tap the <b>Share</b> button <span aria-hidden="true">⤴️</span> in Safari',
      'Scroll down and tap <b>Add to Home Screen</b>',
      'Tap <b>Add</b> — Alyema opens like an app ✨'
    ] : [
      'Tap the browser <b>menu</b> <span aria-hidden="true">⋮</span> (top-right)',
      'Choose <b>Add to Home screen</b> / <b>Install app</b>',
      'Confirm — Alyema opens like an app ✨'
    ];
    guide.innerHTML = steps.map(function (t, i) {
      return '<div class="ig-step"><span class="ig-num">' + (i + 1) + '</span><span>' + t + '</span></div>';
    }).join('');
    var m = $('#installModal');
    if (m) m.classList.remove('hidden');
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferredPrompt = e;
    refreshInstallBtn();
  });
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    $('#installBtn').classList.add('hidden');
  });
  $('#installBtn').addEventListener('click', function () {
    if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; $('#installBtn').classList.add('hidden'); return; }
    showInstallGuide();
  });
  $('#imClose').addEventListener('click', function () { $('#installModal').classList.add('hidden'); });
  refreshInstallBtn();

  /* ═══════ Init ═══════ */
  renderToday(); renderGoals(); renderAffirm(); renderVision(); renderMedTime();
  loadSavedVoices();
  initSwipe();
  loadCredits();
  maybeShowQuiz();
  // 从落地页「Get started」进来（index.html?subscribe=1）时直接落到订阅页
  if (/[?&]subscribe=1\b/.test(location.search)) {
    setTimeout(function () { goTab('tab-plans'); }, 400);
  }
})();

/* ---- Contact us：点击整块自动复制邮箱 + 提示（贴正上方，3 秒） ---- */
(function () {
  var SUPPORT_EMAIL = 'support@alyema.com';
  var toast = null, toastTimer = null;
  function showCopyToast(line) {
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'copy-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = 'Email copied ✓';
    // 贴在被点击的 Contact us 正上方
    var r = line.getBoundingClientRect();
    toast.style.left = (r.left + r.width / 2) + 'px';
    toast.style.top = r.top + 'px';
    void toast.offsetWidth; // 重排，确保过渡可重播
    toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 3000);
  }
  function legacyCopy(line) {
    var ta = document.createElement('textarea');
    ta.value = SUPPORT_EMAIL;
    ta.style.position = 'fixed'; ta.style.top = '-9999px'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); showCopyToast(line); } catch (e) {}
    document.body.removeChild(ta);
  }
  function copyText(line) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(SUPPORT_EMAIL).then(function () { showCopyToast(line); }, function () { legacyCopy(line); });
    } else { legacyCopy(line); }
  }
  document.addEventListener('click', function (ev) {
    var start = ev.target;
    var line = start && start.closest ? start.closest('.support-line') : null;
    if (!line) return;
    if (!line.querySelector('.support-line-email')) return;
    if (ev.preventDefault) ev.preventDefault();
    if (ev.stopPropagation) ev.stopPropagation();
    copyText(line);
  });
})();

/* ---- Report abuse：锚定在链接旁的小弹窗（不遮罩页面）；点外部 / Close / Esc 关闭 ---- */
(function () {
  var link = document.getElementById('reportAbuseLink');
  var box = document.getElementById('reportAbuseBox');
  var btn = document.getElementById('reportAbuseCopy');
  var close = document.getElementById('reportAbuseClose');
  var ok = document.getElementById('reportAbuseCopied');
  if (!link || !box || !btn) return;
  var EMAIL = 'support@alyema.com';

  function isOpen() { return !box.classList.contains('hidden'); }

  // 需要先显示才能量到尺寸，再决定放上方还是下方
  function place() {
    var r = link.getBoundingClientRect();
    var w = box.offsetWidth;
    var h = box.offsetHeight;
    var pad = 12;
    var left = r.left + r.width / 2 - w / 2;
    left = Math.max(pad, Math.min(left, window.innerWidth - w - pad));
    var top = r.bottom + 8;
    if (top + h > window.innerHeight - pad) top = r.top - h - 8;
    top = Math.max(pad, Math.min(top, window.innerHeight - h - pad));
    box.style.left = Math.round(left) + 'px';
    box.style.top = Math.round(top) + 'px';
  }

  function setOpen(open) {
    if (open) {
      box.classList.remove('hidden');
      place();
    } else {
      box.classList.add('hidden');
      if (ok) ok.classList.add('hidden');
    }
    link.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  link.addEventListener('click', function (e) {
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();
    setOpen(!isOpen());
  });
  // 点弹窗内部不关；点页面其它任何地方关闭
  document.addEventListener('click', function (e) {
    if (!isOpen()) return;
    if (box.contains(e.target) || link.contains(e.target)) return;
    setOpen(false);
  });
  if (close) close.addEventListener('click', function () { setOpen(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen()) setOpen(false);
  });
  // 页面滚动或缩放时跟随锚点
  window.addEventListener('scroll', function () { if (isOpen()) place(); }, { passive: true });
  window.addEventListener('resize', function () { if (isOpen()) place(); });

  function flash() {
    if (!ok) return;
    ok.classList.remove('hidden');
    setTimeout(function () { ok.classList.add('hidden'); }, 2000);
  }
  function legacyCopy() {
    var ta = document.createElement('textarea');
    ta.value = EMAIL;
    ta.style.position = 'fixed'; ta.style.top = '-9999px'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); flash(); } catch (e) {}
    document.body.removeChild(ta);
  }
  btn.addEventListener('click', function () {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(EMAIL).then(flash, legacyCopy);
    } else { legacyCopy(); }
  });
})();

/* ══════════════════════════════════════════════════════════════
   界面皮肤切换（独立模块）
   - 默认：柔光星梦（data-skin="soft"）；可随时切回经典彩虹（data-skin="classic"）
   - 只改 <html data-skin> 与 localStorage，不动任何业务数据/播放/登录逻辑
   - 移除皮肤：删除 index.html 中 skinBoot / skinSoftStyles / skinSwitchStyles 与本段即可
   ══════════════════════════════════════════════════════════════ */
(function initSkinSwitcher() {
  var KEY = 'alyema_skin_v1';
  var root = document.documentElement;
  var LABELS = { soft: 'Soft Aurora', classic: 'Classic Prism' };
  var SHEET_HTML =
    '<div class="sk-head">' +
      '<div class="sk-title">Appearance</div>' +
      '<div class="sk-sub">Switch anytime · pick your favourite</div>' +
    '</div>' +
    '<button type="button" class="sk-opt" data-skin-opt="soft" role="radio" aria-checked="false">' +
      '<span class="sk-swatch soft" aria-hidden="true"></span>' +
      '<span class="sk-info"><span class="sk-name">Soft Aurora <span class="sk-tag">NEW</span></span>' +
      '<span class="sk-desc">Creamy lilac &amp; blush pastel</span></span>' +
      '<span class="sk-check" aria-hidden="true">✓</span>' +
    '</button>' +
    '<button type="button" class="sk-opt" data-skin-opt="classic" role="radio" aria-checked="false">' +
      '<span class="sk-swatch classic" aria-hidden="true"></span>' +
      '<span class="sk-info"><span class="sk-name">Classic Prism</span>' +
      '<span class="sk-desc">Original rainbow interface</span></span>' +
      '<span class="sk-check" aria-hidden="true">✓</span>' +
    '</button>';

  function normalize(v) { return v === 'classic' ? 'classic' : 'soft'; }
  function current() { return normalize(root.getAttribute('data-skin')); }

  function syncUI(skin) {
    var fab = document.getElementById('skinFab');
    if (fab) {
      var lbl = fab.querySelector('.sk-label');
      if (lbl) lbl.textContent = LABELS[skin];
      fab.setAttribute('aria-label', 'Switch appearance — current: ' + LABELS[skin]);
    }
    var opts = document.querySelectorAll('#skinSheet .sk-opt');
    for (var i = 0; i < opts.length; i++) {
      var on = opts[i].getAttribute('data-skin-opt') === skin;
      opts[i].classList.toggle('active', on);
      opts[i].setAttribute('aria-checked', on ? 'true' : 'false');
    }
  }

  function applySkin(value, persist) {
    var skin = normalize(value);
    root.setAttribute('data-skin', skin);
    if (persist) { try { localStorage.setItem(KEY, skin); } catch (e) {} }
    try {
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', skin === 'soft' ? '#fbf7ff' : '#120022');
    } catch (e) {}
    syncUI(skin);
    return skin;
  }

  function setOpen(open) {
    var fab = document.getElementById('skinFab');
    var sheet = document.getElementById('skinSheet');
    if (!fab || !sheet) return;
    sheet.classList.toggle('open', !!open);
    fab.classList.toggle('open', !!open);
    fab.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function mount() {
    if (document.getElementById('skinFab')) return;
    var fab = document.createElement('button');
    fab.id = 'skinFab';
    fab.type = 'button';
    fab.setAttribute('aria-haspopup', 'dialog');
    fab.setAttribute('aria-expanded', 'false');
    fab.innerHTML = '<span class="sk-dot" aria-hidden="true"></span><span class="sk-label"></span><span class="sk-arrow" aria-hidden="true">▴</span>';
    fab.setAttribute('title', 'Switch appearance');
    // 手机端放进页头（圆形小按钮，不与正文/底部栏重叠）；桌面端用样式固定到右下角
    var host = document.querySelector('.header-actions') || document.body;
    host.insertBefore(fab, host.firstChild);

    var sheet = document.createElement('div');
    sheet.id = 'skinSheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', 'Appearance');
    sheet.innerHTML = SHEET_HTML;
    document.body.appendChild(sheet);

    // 初始状态（若无 localStorage 且页面尚未标记，则默认柔光）
    applySkin(current(), false);

    fab.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(!sheet.classList.contains('open'));
    });
    sheet.addEventListener('click', function (e) {
      e.stopPropagation();
      var t = e.target;
      var opt = t && t.closest ? t.closest('.sk-opt') : null;
      if (!opt) return;
      applySkin(opt.getAttribute('data-skin-opt'), true);
      setTimeout(function () { setOpen(false); }, 140);
    });
    document.addEventListener('click', function () { setOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
  }

  // 供验收测试读取当前皮肤（不影响业务）
  window.AlyemaSkin = {
    get: current,
    set: function (v) { return applySkin(v, true); },
    open: function () { setOpen(true); },
    close: function () { setOpen(false); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
