/* 界面渲染与交互：常量、状态、图形、主城、招募 */
'use strict';

  const D = GameData;
  const C = D.CONFIG;
  const $ = sel => document.querySelector(sel);

  let avatarSeq = 0;
  let currentScreen = null;
  let screenEl = null;
  let rosterFilter = 'all';
  let rechargeTab = 'yuanbao';
  let lastPullResults = null;
  let lastReveal = null;
  let revealToken = 0;
  let goldCloseResolver = null;
  let lastCitySig = '';
  let selectedStage = null;
  let battleLogs = [];
  let battleSnapshot = null;
  let battleRewardInfo = null;
  let lastCompletedNotice = {};
  let sceneryRaf = 0;

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  }
  function pct(v) { return Math.round(v * 100) + '%'; }
  function statName(s) { return ({ atk: '攻击', def: '防御', speed: '移速' })[s] || s; }
  function troopName(id) { return D.TROOPS[id] ? D.TROOPS[id].name : ''; }

  /* ================= 头像 ================= */
  const SKIN = ['#e9bd92', '#dcab7e', '#f2cba4', '#d09a6c'];
  const RARITY_BG = { gold: '#f3c85c', purple: '#b184e0', blue: '#76aee8' };

  function weaponSVG(type, h) {
    const metal = '#d9dde2', dark = '#5a5f66', wood = '#8a5a30', gold = '#e3b23c';
    switch (type) {
      case 'spear':
        return `<g><path d="M78 12 L72 118" stroke="${wood}" stroke-width="3.4" stroke-linecap="round"/>
          <path d="M78 12 l6 18 l-7 6 l-4 -12z" fill="${metal}" stroke="${dark}" stroke-width="1.2"/>
          <path d="M74 30 l-7 6" stroke="#c03a2f" stroke-width="3"/></g>`;
      case 'blade':
        return `<g><path d="M80 18 L74 112" stroke="${wood}" stroke-width="3"/>
          <path d="M80 16 q18 18 6 34 q-4 8 -10 10 q4 -18 -4 -44z" fill="${metal}" stroke="${dark}" stroke-width="1.4"/>
          <path d="M82 50 q6 4 2 12" fill="none" stroke="${gold}" stroke-width="2"/></g>`;
      case 'halberd':
        return `<g><path d="M80 8 L72 118" stroke="${wood}" stroke-width="3.4"/>
          <path d="M80 8 l5 18 l-6 6 l-4 -12z" fill="${metal}" stroke="${dark}" stroke-width="1.2"/>
          <path d="M80 30 q16 4 8 18 q-2 6 -8 8 q4 -12 0 -26z" fill="${metal}" stroke="${dark}" stroke-width="1.2"/>
          <path d="M74 36 l-7 4" stroke="#c03a2f" stroke-width="2.6"/></g>`;
      case 'axe':
        return `<g><path d="M78 16 L72 116" stroke="${wood}" stroke-width="3.4"/>
          <path d="M77 22 q20 -6 22 12 q-10 8 -24 4z" fill="${metal}" stroke="${dark}" stroke-width="1.4"/>
          <path d="M84 26 l-6 14" stroke="${dark}" stroke-width="1"/></g>`;
      case 'hammer':
        return `<g><path d="M78 18 L72 116" stroke="${wood}" stroke-width="3.4"/>
          <rect x="59" y="12" width="38" height="20" rx="4" fill="${metal}" stroke="${dark}" stroke-width="1.6"/>
          <rect x="68" y="2" width="20" height="12" rx="3" fill="${dark}"/></g>`;
      case 'bow':
        return `<g><path d="M82 18 q-22 32 0 64" fill="none" stroke="${wood}" stroke-width="3.4"/>
          <path d="M82 18 L82 82" stroke="#e8dcc0" stroke-width="1.4"/>
          <path d="M82 22 l14 -6 M82 78 l14 6" stroke="#c03a2f" stroke-width="2"/></g>`;
      case 'fan':
        return `<g><path d="M72 62 L86 30" stroke="${wood}" stroke-width="3.4"/>
          <path d="M86 30 a22 22 0 0 1 12 32 z" fill="#f4e6c4" stroke="${dark}" stroke-width="1.4"/>
          <path d="M86 30 l6 16 M88 36 l10 12 M84 42 l14 8" stroke="#a83a32" stroke-width="1"/></g>`;
      default:
        return '';
    }
  }

  function helmetSVG(type, main, accent, h) {
    switch (type) {
      case 0:
        return `<path d="M28 48 q0 -28 22 -28 q22 0 22 28 l-6 4 h-32z" fill="${main}" stroke="#3a2a1a" stroke-width="1.6"/>
          <rect x="47" y="44" width="6" height="18" fill="${main}" stroke="#3a2a1a" stroke-width="1"/>
          <path d="M50 20 q-10 -8 0 -14 q10 6 0 14" fill="#c03a2f"/>`;
      case 1:
        return `<path d="M28 48 q0 -30 22 -30 q22 0 22 30 l-5 3 h-34z" fill="${main}" stroke="#3a2a1a" stroke-width="1.6"/>
          <path d="M28 44 q-16 -10 -4 -22 q10 6 8 20zM72 44 q16 -10 4 -22 q-10 6 -8 20z" fill="${accent}" stroke="#3a2a1a" stroke-width="1.3"/>
          <path d="M50 18 q-4 -18 4 -18 q8 8 2 18" fill="#c03a2f"/>`;
      case 2:
        return `<path d="M28 46 q0 -27 22 -27 q22 0 22 27 l-4 4 h-36z" fill="${main}" stroke="#3a2a1a" stroke-width="1.6"/>
          <path d="M28 46 q22 6 44 0" fill="none" stroke="${accent}" stroke-width="3"/>
          <path d="M50 20 q10 -10 14 0 q-6 6 -14 4" fill="${accent}"/>`;
      case 3:
        return `<path d="M34 45 q0 -16 16 -16 q16 0 16 16z" fill="${main}" stroke="#3a2a1a" stroke-width="1.4"/>
          <rect x="42" y="18" width="16" height="12" rx="2" fill="${accent}" stroke="#3a2a1a" stroke-width="1.2"/>
          <path d="M50 18 v-10" stroke="#c03a2f" stroke-width="3"/>`;
      case 4:
        return `<path d="M27 47 q1 -30 23 -30 q22 0 23 30 l-6 3 h-34z" fill="${main}" stroke="#3a2a1a" stroke-width="1.6"/>
          <path d="M28 50 l-2 20 l10 -2 v-18z M72 50 l2 20 l-10 -2 v-18z" fill="${main}" stroke="#3a2a1a" stroke-width="1.2"/>
          <path d="M41 34 h18" stroke="#3a2a1a" stroke-width="2"/>
          <path d="M50 16 q6 -14 0 -16 q-8 6 0 16" fill="#c03a2f"/>`;
      default:
        return `<path d="M30 44 q0 -24 20 -24 q20 0 20 24z" fill="${main}" stroke="#3a2a1a" stroke-width="1.4"/>
          <rect x="40" y="6" width="20" height="16" rx="3" fill="${main}" stroke="#3a2a1a" stroke-width="1.3"/>
          <path d="M44 12 h12 M44 17 h12" stroke="${accent}" stroke-width="1.4"/>`;
    }
  }

  function beardSVG(type) {
    switch (type) {
      case 1: return `<path d="M40 66 q10 12 20 0 q-4 8 -10 8 q-6 0 -10 -8z" fill="#3a2c22"/>`;
      case 2: return `<path d="M40 62 q0 26 10 30 q10 -4 10 -30 q-5 6 -10 6 q-5 0 -10 -6z" fill="#3a2c22"/>`;
      case 3: return `<path d="M37 58 q-3 24 6 30 q7 3 14 0 q9 -6 6 -30 q-6 10 -13 10 q-7 0 -13 -10z" fill="#4a3628"/>
        <path d="M42 58 q8 5 16 0" stroke="#4a3628" stroke-width="4"/>`;
      case 4: return `<path d="M39 58 q11 6 22 0" stroke="#3a2c22" stroke-width="4" stroke-linecap="round"/>`;
      default: return '';
    }
  }

  function avatarSVG(g, opts) {
    opts = opts || {};
    const h = hashStr(g.id + g.name);
    const rarityColor = RARITY_BG[g.rarity] || '#d9a441';
    const skin = SKIN[h % SKIN.length];
    const hair = ['#2b2118', '#3c2b1d', '#4a3524'][h % 3];
    const armorMain = g.rarity === 'gold' ? ['#b8892c', '#9e3428', '#3f5d6e', '#7a3f7d'][h % 4]
      : g.rarity === 'purple' ? ['#6d4b8e', '#4a4f7a', '#7a4b68'][h % 3]
        : ['#3f6785', '#4f6e5a', '#5a5f78'][h % 3];
    const accent = g.rarity === 'gold' ? ['#f6d06a', '#e9a04a', '#9fd0d8'][h % 3]
      : g.rarity === 'purple' ? '#d6b6f2' : '#b7d5f2';
    const helmet = ['fan', 'bow'].includes(g.weapon) ? 5 : (h % 5);
    const beard = g.weapon === 'fan' ? (h % 2 === 0 ? 4 : 1) : (h % 5);
    const uid = 'av' + (++avatarSeq);
    const fierce = h % 2 === 0;
    const eyeY = 52;
    return `<svg class="avatar-svg" viewBox="0 0 100 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <radialGradient id="${uid}bg" cx="50%" cy="34%" r="68%">
          <stop offset="0%" stop-color="${rarityColor}" stop-opacity=".55"/>
          <stop offset="62%" stop-color="${rarityColor}" stop-opacity=".12"/>
          <stop offset="100%" stop-color="${rarityColor}" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${uid}arm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${armorMain}"/>
          <stop offset="100%" stop-color="#2b2118"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="100" height="120" fill="url(#${uid}bg)"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="${rarityColor}" stroke-opacity=".28" stroke-width="1.2"/>
      <path d="M8 96 q18 -10 34 -2 M62 92 q16 -8 30 -2" stroke="${rarityColor}" stroke-opacity=".25" stroke-width="2" fill="none"/>
      ${weaponSVG(g.weapon, h)}
      <path d="M22 118 q0 -26 28 -30 q28 4 28 30z" fill="url(#${uid}arm)" stroke="#2b2118" stroke-width="1.6"/>
      <path d="M30 94 q20 10 40 0 l6 14 q-26 10 -52 0z" fill="${armorMain}" opacity=".9" stroke="#2b2118" stroke-width="1.2"/>
      <path d="M46 78 h8 v12 h-8z" fill="${skin}"/>
      <ellipse cx="50" cy="52" rx="19" ry="23" fill="${skin}" stroke="#8a6040" stroke-width="1.1"/>
      <path d="M31 50 q0 -20 19 -20 q19 0 19 20 q-8 -8 -19 -8 q-11 0 -19 8z" fill="${hair}"/>
      <ellipse cx="39" cy="${eyeY}" rx="2.6" ry="1.6" fill="#241a12"/>
      <ellipse cx="61" cy="${eyeY}" rx="2.6" ry="1.6" fill="#241a12"/>
      <path d="M34 ${eyeY - 6} q6 ${fierce ? -4 : 2} 12 0" stroke="#241a12" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M54 ${eyeY - 6} q6 ${fierce ? -4 : 2} 12 0" stroke="#241a12" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M50 54 l-3 8 h6z" fill="#c99a72" opacity=".8"/>
      <path d="M44 68 q6 4 12 0" stroke="#7a3a30" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      ${beardSVG(beard)}
      ${helmetSVG(helmet, armorMain, accent, h)}
      <path d="M28 96 q-5 8 -4 18 M72 96 q5 8 4 18" stroke="${accent}" stroke-width="2" opacity=".65"/>
    </svg>`;
  }

  /* ================= 兵种图标 ================= */
  function troopSVG(id) {
    switch (id) {
      case 'infantry':
        return `<svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="30" fill="#8d9aa8" opacity=".14"/>
          <path d="M14 22 q0 -8 8 -8 h8 q8 0 8 8 v10 q0 6 -8 6 h-8 q-8 0 -8 -6z" fill="#c9a06a" stroke="#4a3a28" stroke-width="2"/>
          <path d="M18 22 q0 -4 5 -4 h6 q5 0 5 4 v4 H18z" fill="#8d9aa8" stroke="#4a3a28" stroke-width="1.6"/>
          <path d="M36 12 v42" stroke="#7d5a2e" stroke-width="3.4"/>
          <path d="M36 12 l6 10 l-6 4 l-5 -8z" fill="#d9dde2" stroke="#5a5f66" stroke-width="1.4"/>
          <path d="M22 42 h26 v14 H22z" fill="#5b6d7d" stroke="#3a4652" stroke-width="2"/>
          <path d="M22 46 h26 M22 51 h26" stroke="#8496a6" stroke-width="1.4"/>
          <path d="M26 38 q10 -6 20 0" stroke="#c03a2f" stroke-width="2.4" fill="none"/>
        </svg>`;
      case 'cavalry':
        return `<svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="30" fill="#a9714b" opacity=".14"/>
          <path d="M14 46 q4 -16 16 -18 l4 -8 q8 -4 12 4 l6 2 q4 8 -4 10 l-6 4 q-2 12 -10 12 h-16 q-4 0 -2 -6z" fill="#8a5a3c" stroke="#4a3220" stroke-width="2"/>
          <path d="M30 20 q6 -10 14 -4 l2 6 q-8 -2 -16 -2z" fill="#a9714b" stroke="#4a3220" stroke-width="1.5"/>
          <circle cx="44" cy="20" r="2" fill="#241a12"/>
          <path d="M18 46 v10 M26 46 v10 M44 42 v14 M52 42 v14" stroke="#4a3220" stroke-width="3" stroke-linecap="round"/>
          <path d="M20 22 q8 -8 16 -2 l-2 8 h-10z" fill="#c9a06a" stroke="#4a3220" stroke-width="1.5"/>
          <path d="M28 28 q4 10 12 10" stroke="#c03a2f" stroke-width="2.4" fill="none"/>
          <path d="M48 8 L60 36" stroke="#7d5a2e" stroke-width="2.4"/>
          <path d="M48 8 l4 8 l-5 2z" fill="#d9dde2" stroke="#5a5f66" stroke-width="1"/>
        </svg>`;
      case 'archer':
        return `<svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="30" fill="#4f7f5f" opacity=".16"/>
          <path d="M12 40 q8 -10 8 -22 h10 q0 14 -8 22z" fill="#4f7f5f" stroke="#2f4a37" stroke-width="1.6"/>
          <circle cx="25" cy="18" r="7" fill="#e9bd92" stroke="#8a6040" stroke-width="1.4"/>
          <path d="M18 17 q0 -8 7 -8 q7 0 7 8z" fill="#3a2c22"/>
          <path d="M40 10 q16 20 0 44" fill="none" stroke="#8a5a30" stroke-width="3"/>
          <path d="M40 10 L40 54" stroke="#efe2bd" stroke-width="1.4"/>
          <path d="M40 12 l9 -3 M40 52 l9 3" stroke="#c03a2f" stroke-width="2"/>
          <path d="M30 34 h22" stroke="#e8d5a6" stroke-width="1.6"/>
          <path d="M52 34 l-5 -3 v6z" fill="#d9dde2"/>
          <path d="M24 30 q8 8 8 20" stroke="#4f7f5f" stroke-width="3" fill="none"/>
        </svg>`;
      case 'catapult':
        return `<svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="30" fill="#7a6448" opacity=".16"/>
          <rect x="10" y="40" width="42" height="8" rx="2" fill="#8a5a30" stroke="#4a3220" stroke-width="1.6"/>
          <circle cx="18" cy="50" r="6" fill="none" stroke="#5a3c22" stroke-width="3"/>
          <circle cx="46" cy="50" r="6" fill="none" stroke="#5a3c22" stroke-width="3"/>
          <path d="M18 40 L36 16 L40 40" fill="none" stroke="#6b4a2f" stroke-width="4" stroke-linejoin="round"/>
          <path d="M36 16 L58 8" stroke="#7d5a2e" stroke-width="3"/>
          <path d="M58 8 l-3 -6 l-6 8z" fill="#c03a2f"/>
          <circle cx="55" cy="12" r="5" fill="#7d7d7d" stroke="#4a4a4a" stroke-width="1.4"/>
          <path d="M10 44 h10 v8 h-10z" fill="#b98b57" stroke="#4a3220" stroke-width="1.2"/>
        </svg>`;
      default:
        return '';
    }
  }

  function cityEmblemSVG() {
    return `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M6 58 V28 h10 V20 h8 v8 h6 v-14 h10 v14 h6 v-8 h8 v8 h10 v30z" fill="#c9a06a" stroke="#5b3c25" stroke-width="2.5"/>
      <path d="M26 58 V42 a6 6 0 0 1 12 0 v16z" fill="#3a2618"/>
      <path d="M32 8 v6" stroke="#7d5a2e" stroke-width="2"/><path d="M32 8 h12 l-4 4 4 4 H32z" fill="#c03a2f"/>
      <path d="M6 58 h52" stroke="#5b3c25" stroke-width="2.5"/>
    </svg>`;
  }

  function cardEmblemSVG() {
    return `<svg viewBox="0 0 120 140" aria-hidden="true">
      <defs><linearGradient id="ceg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffe08a"/><stop offset="45%" stop-color="#d9a441"/><stop offset="100%" stop-color="#8a5a16"/>
      </linearGradient></defs>
      <path d="M60 6 L108 26 V70 Q108 112 60 134 Q12 112 12 70 V26z" fill="url(#ceg)" stroke="#6b460e" stroke-width="3"/>
      <path d="M60 16 L98 32 V69 Q98 104 60 123 Q22 104 22 69 V32z" fill="none" stroke="#fff0b8" stroke-opacity=".55" stroke-width="2"/>
      <text x="60" y="86" text-anchor="middle" font-family="serif" font-size="42" font-weight="bold" fill="#5a3408">永</text>
      <path d="M34 48 h52 M34 100 h52" stroke="#fff0b8" stroke-opacity=".4" stroke-width="1.5"/>
    </svg>`;
  }

  function starsHTML(g, compact) {
    const info = Game.tierOf(g);
    const color = info.color;
    let stars = '';
    for (let i = 0; i < info.stars; i++) stars += '★';
    return `<span style="color:${color}">${stars}</span>${compact ? '' : ''}`;
  }

  function generalPassiveText(g) {
    return `${troopName(g.troop)} ${statName(g.stat)} +${pct(Game.passiveValue(g))}`;
  }
  function generalActiveText(g) {
    if (!g.activeType) return '';
    if (g.activeType === 'undying') return `${troopName(g.troop)} 阵亡后继续战斗 6 秒`;
    return `${troopName(g.troop)} ${statName(g.activeType)} +${pct(Game.activeValue(g))}`;
  }
  function generalStarsLabel(g) {
    const info = Game.tierOf(g);
    return `${info.tierName}${info.stars}★`;
  }

  /* ================= HUD ================= */
  function updateHUD() {
    const s = Game.state;
    if (typeof updateGeneralEntry === 'function') updateGeneralEntry();
    $('#hud-gold').textContent = s.gold.toLocaleString();
    $('#hud-yuanbao').textContent = s.yuanbao.toLocaleString();
    $('#hud-city').textContent = s.cityLevel;
    $('#hud-pity').textContent = s.pity;
    $('#hud-pass').hidden = !s.permanentCard;
  }

  function toast(msg, type) {
    const wrap = $('#toast-wrap');
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 1900);
    while (wrap.children.length > 4) wrap.firstChild.remove();
  }

  /* ================= 场景绘制 ================= */
  function paintScenery(ts) {
    const canvas = $('#scenery');
    if (!canvas) return;
    const map = $('#map');
    const W = map.clientWidth, H = map.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.7);
    sky.addColorStop(0, '#bcd7d2');
    sky.addColorStop(0.42, '#dbe4cf');
    sky.addColorStop(0.75, '#f2e3bf');
    sky.addColorStop(1, '#efdcb4');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    const haze = ctx.createRadialGradient(W * 0.6, H * 0.13, 10, W * 0.6, H * 0.13, W * 0.5);
    haze.addColorStop(0, 'rgba(255,238,176,.45)');
    haze.addColorStop(1, 'rgba(255,238,176,0)');
    ctx.fillStyle = haze; ctx.fillRect(0, 0, W, H);

    function ridge(baseY, amp, color, seed, step, alpha) {
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += step) {
        const y = baseY
          + Math.sin(x * 0.0016 + seed) * amp
          + Math.sin(x * 0.0043 + seed * 2.3) * amp * 0.42
          + Math.sin(x * 0.011 + seed * 4.1) * amp * 0.16;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H); ctx.closePath();
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      ctx.fillStyle = color; ctx.fill();
      ctx.globalAlpha = 1;
    }
    ridge(H * 0.44, H * 0.075, '#9db9b4', 1.2, 18, 0.55);
    ridge(H * 0.50, H * 0.085, '#7d9f96', 3.4, 16, 0.7);
    ridge(H * 0.575, H * 0.07, '#5f867b', 5.6, 14, 0.82);

    function pines(baseY, seed, count, size) {
      let s = seed;
      const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
      for (let i = 0; i < count; i++) {
        const x = rnd() * W;
        const y = baseY + (rnd() - 0.5) * H * 0.06;
        const sc = size * (0.7 + rnd() * 0.7);
        ctx.fillStyle = 'rgba(46,73,55,' + (0.35 + rnd() * 0.35) + ')';
        ctx.beginPath();
        ctx.moveTo(x, y - sc * 2.4);
        ctx.lineTo(x - sc, y);
        ctx.lineTo(x + sc, y);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x, y - sc * 1.5);
        ctx.lineTo(x - sc * 1.25, y + sc * 0.7);
        ctx.lineTo(x + sc * 1.25, y + sc * 0.7);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(60,44,28,.5)';
        ctx.fillRect(x - 1.2, y + sc * 0.6, 2.4, sc * 0.6);
      }
    }
    pines(H * 0.585, 7, 46, H * 0.028);

    const waterY = H * 0.70;
    ctx.beginPath();
    ctx.moveTo(0, waterY);
    ctx.bezierCurveTo(W * 0.22, waterY - H * 0.05, W * 0.35, waterY + H * 0.04, W * 0.52, waterY - H * 0.01);
    ctx.bezierCurveTo(W * 0.7, waterY - H * 0.06, W * 0.86, waterY + H * 0.035, W, waterY - H * 0.015);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
    const wg = ctx.createLinearGradient(0, waterY - H * 0.05, 0, H);
    wg.addColorStop(0, '#a9c7bb');
    wg.addColorStop(0.25, '#7fa9a2');
    wg.addColorStop(1, '#4e7a78');
    ctx.fillStyle = wg; ctx.fill();

    ctx.save();
    ctx.globalAlpha = 0.35;
    const t = (ts || 0) * 0.001;
    for (let i = 0; i < 16; i++) {
      const yy = waterY + H * 0.02 + i * (H * 0.018);
      ctx.beginPath();
      for (let x = 0; x <= W; x += 16) {
        const y = yy + Math.sin(x * 0.012 + t * 1.3 + i) * 2.2;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = i % 2 ? 'rgba(230,245,236,.55)' : 'rgba(230,245,236,.28)';
      ctx.lineWidth = i % 2 ? 1.2 : 0.8;
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(226,240,228,.4)';
    for (let i = 0; i < 8; i++) {
      const x = ((i * 313 + t * 9) % (W + 200)) - 100;
      const y = waterY + H * 0.035 + (i % 5) * H * 0.032;
      ctx.beginPath(); ctx.ellipse(x, y, 20 + (i % 3) * 6, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    }

    const bankY = H * 0.735;
    ctx.beginPath();
    ctx.moveTo(0, bankY);
    ctx.bezierCurveTo(W * 0.3, bankY - H * 0.02, W * 0.55, bankY + H * 0.02, W, bankY - H * 0.005);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
    const bg = ctx.createLinearGradient(0, bankY, 0, H);
    bg.addColorStop(0, 'rgba(159,178,132,.55)');
    bg.addColorStop(1, 'rgba(104,126,90,.1)');
    ctx.fillStyle = bg; ctx.fill();

    const boatX = ((t * 12) % (W + 240)) - 120;
    const boatY = waterY + H * 0.09;
    ctx.save();
    ctx.translate(boatX, boatY);
    ctx.fillStyle = 'rgba(45,35,22,.8)';
    ctx.beginPath(); ctx.moveTo(-26, 0); ctx.quadraticCurveTo(0, 9, 26, 0); ctx.lineTo(20, 5); ctx.quadraticCurveTo(0, 12, -20, 5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(45,35,22,.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -18); ctx.stroke();
    ctx.fillStyle = 'rgba(168,58,50,.75)';
    ctx.beginPath(); ctx.moveTo(2, -17); ctx.lineTo(20, -12); ctx.lineTo(2, -6); ctx.closePath(); ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(58,80,52,.55)'; ctx.lineWidth = 1.4;
    let s2 = 11;
    const rnd2 = () => { s2 = (s2 * 9301 + 49297) % 233280; return s2 / 233280; };
    for (let i = 0; i < 56; i++) {
      const x = rnd2() * W;
      const y = H * (0.79 + rnd2() * 0.18);
      const hh = 8 + rnd2() * 16;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 3, y - hh * 0.6, x - 5 - rnd2() * 3, y - hh); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 3, y - hh * 0.7, x + 4 + rnd2() * 3, y - hh * 1.1); ctx.stroke();
    }

    const vign = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62);
    vign.addColorStop(0, 'rgba(20,15,8,0)');
    vign.addColorStop(1, 'rgba(20,15,8,.3)');
    ctx.fillStyle = vign; ctx.fillRect(0, 0, W, H);
  }

  function animateScenery(ts) {
    paintScenery(ts);
    sceneryRaf = requestAnimationFrame(animateScenery);
  }

  /* ================= 界面骨架 ================= */
  function setScreen(name, title, subtitle, headExtra, bodyHTML) {
    if (name !== 'summon') revealToken++;
    const layer = $('#screen-layer');
    layer.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'screen';
    el.dataset.screen = name;
    el.innerHTML = `<div class="screen-panel">
      <div class="screen-head">
        <button class="back-btn" data-act="close-screen" title="返回">←</button>
        <div class="screen-title">${esc(title)}${subtitle ? `<small>${esc(subtitle)}</small>` : ''}</div>
        <div class="spacer"></div>
        ${headExtra || ''}
      </div>
      <div class="screen-body">${bodyHTML}</div>
    </div>`;
    layer.appendChild(el);
    screenEl = el;
    currentScreen = name;
    void el.offsetWidth;
    el.classList.add('open');
    el.style.opacity = '1';
    return el;
  }

  function closeScreen() {
    revealToken++;
    if (typeof Battle !== 'undefined' && Battle.isRunning()) Battle.stop();
    if (!screenEl) return;
    screenEl.classList.remove('open');
    screenEl.style.opacity = '0';
    const el = screenEl;
    screenEl = null; currentScreen = null;
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 240);
  }

  function bodyScrollTop() {
    const b = screenEl && screenEl.querySelector('.screen-body');
    return b ? b.scrollTop : 0;
  }
  function restoreScroll(top) {
    const b = screenEl && screenEl.querySelector('.screen-body');
    if (b) b.scrollTop = top;
  }

  function headYuanbao() {
    return `<div class="head-stat">元宝 <b>${Game.state.yuanbao.toLocaleString()}</b></div>`;
  }

  /* ================= 主城 ================= */
  function cityTaskSig() {
    const s = Game.state;
    const parts = [s.cityLevel, s.cityTask ? (s.cityTask.endAt + ':' + Game.isTaskDone(s.cityTask)) : '-'];
    D.TROOP_LIST.forEach(t => {
      const task = s.troops[t.id].task;
      parts.push(t.id + ':' + s.troops[t.id].count + ':' + s.troops[t.id].level + ':' + (task ? task.type + task.endAt + ':' + Game.isTaskDone(task) : '-'));
    });
    s.lineup.forEach(id => parts.push(id || '-'));
    return parts.join('|');
  }

  function renderCity(keepScroll) {
    const scroll = keepScroll ? bodyScrollTop() : 0;
    const s = Game.state;
    const max = C.cityMaxLevel;
    const cost = Game.cityGoldCost();
    let upgradeArea;
    if (s.cityLevel >= max) {
      upgradeArea = `<div class="city-task-info"><b>主城已满级</b><br>天下归心，霸业已成</div>`;
    } else if (s.cityTask) {
      const done = Game.isTaskDone(s.cityTask);
      const left = Game.remaining(s.cityTask);
      const taskCost = Game.instantCost(s.cityTask, false);
      upgradeArea = `<div class="city-task-info">
          <div>主城升级中 → Lv.${s.cityLevel + 1}</div>
          <div id="city-task-left" data-end="${s.cityTask.endAt}">${done ? '升级完成' : '剩余 ' + Game.formatDuration(left)}</div>
          <div style="display:flex;gap:6px;justify-content:flex-end;margin-top:4px">
            ${done
              ? `<button class="btn btn-green btn-sm" data-act="city-claim">升级结束</button>`
              : `<button class="btn btn-gold btn-sm" data-act="city-instant">立即完成 · ${taskCost}元宝</button>`}
          </div>
        </div>`;
    } else if (!Game.cityUnlockMet()) {
      upgradeArea = `<div class="city-task-info">
          <div>需先攻克第 <b style="color:#a83a32">${Game.cityRequiredCleared()}</b> 关</div>
          <div>当前已攻克 ${s.siege.cleared} 关</div>
        </div>
        <button class="btn" disabled>主城升级未解锁</button>`;
    } else {
      upgradeArea = `<div class="city-task-info">
          <div>升级需 <b style="color:#9a6a12">${cost.toLocaleString()}</b> 金币</div>
          <div>耗时 ${Game.formatDurationShort(Game.cityUpgradeMs())} · 全体武将 +1 级</div>
        </div>
        <button class="btn btn-gold" data-act="city-upgrade">升级主城</button>`;
    }

    const cityProgress = s.cityTask && s.cityLevel < max ? (() => {
      const total = s.cityTask.endAt - s.cityTask.startAt;
      const p = total <= 0 ? 100 : Math.min(100, Math.max(0, (1 - Game.remaining(s.cityTask) / total) * 100));
      return `<div style="margin-top:10px">
        <div class="task-label"><span>主城升级进度</span><span id="city-task-pct">${Math.floor(p)}%</span></div>
        <div class="progress" data-city-progress><i style="width:${p}%"></i></div>
      </div>`;
    })() : '';

    const slots = [0, 1, 2].map(i => {
      const id = s.lineup[i];
      if (id && D.GENERAL_MAP[id]) {
        const g = D.GENERAL_MAP[id];
        return `<div class="slot filled" data-act="select-slot" data-slot="${i}">
          <button class="slot-remove" data-act="remove-lineup" data-id="${g.id}" title="下阵">×</button>
          <div class="slot-inner">
            <div class="slot-avatar">${avatarSVG(g)}</div>
            <div class="slot-info">
              <div class="name" style="color:${Game.tierOf(g).color}">${esc(g.name)}</div>
              <div class="stars">${generalStarsLabel(g)}</div>
              <div class="mini-tag">${troopName(g.troop)} · ${statName(g.stat)}+${pct(Game.passiveValue(g))}</div>
            </div>
          </div>
        </div>`;
      }
      return `<div class="slot" data-act="select-slot" data-slot="${i}">
        <div class="slot-empty"><span class="plus">+</span>点击选择武将</div>
      </div>`;
    }).join('');

    const bonus = Game.getBonuses();
    const bonusItems = D.TROOP_LIST.map(t => {
      const b = bonus[t.id];
      const bits = [];
      if (b.atk > 0) bits.push('攻+' + pct(b.atk));
      if (b.def > 0) bits.push('防+' + pct(b.def));
      if (b.speed > 0) bits.push('速+' + pct(b.speed));
      if (b.undying > 0) bits.push('死后战斗6秒');
      if (!bits.length) return '';
      return `<span class="bonus-item active">${t.name} ${bits.join(' ')}</span>`;
    }).filter(Boolean).join('');
    const bonusStrip = `<div class="bonus-strip">${bonusItems || '<span class="bonus-empty">暂无武将加成 — 上阵武将可为对应兵种提供攻击、防御、移速或死战增益</span>'}</div>`;

    const troopCards = D.TROOP_LIST.map(def => {
      const t = s.troops[def.id];
      const stats = Game.troopStats(def.id);
      const task = t.task;
      let taskHTML = '';
      if (task) {
        const done = Game.isTaskDone(task);
        const left = Game.remaining(task);
        const total = task.endAt - task.startAt;
        const p = total <= 0 ? 100 : Math.min(100, Math.max(0, (1 - left / total) * 100));
        const taskName = task.type === 'train' ? '训练' : '升级';
        const instantCost = Game.instantCost(task, true);
        taskHTML = `<div class="tc-task">
          <div class="task-label"><span>${taskName}中${task.type === 'train' ? ' +' + (task.amount || def.trainAmount) : ' → Lv.' + task.level}</span><span data-troop-left="${def.id}">${done ? '已完成' : Game.formatDuration(left)}</span></div>
          <div class="progress ${done ? 'done' : ''}" data-troop-progress="${def.id}"><i style="width:${p}%"></i></div>
          ${done ? `<div class="task-ready">${taskName}结束，请手动领取${s.permanentCard ? '（永久卡将自动领取）' : ''}</div>` : ''}
          <div class="tc-actions">
            ${done
              ? `<button class="btn btn-green btn-sm" data-act="claim-troop" data-troop="${def.id}">${taskName}结束</button>`
              : `<button class="btn btn-gold btn-sm" data-act="instant-troop" data-troop="${def.id}">立即完成 · ${instantCost}元宝</button>`}
          </div>
        </div>`;
      } else {
        const trainCost = 0;
        const upgradeMs = Game.troopUpgradeMs(def.id);
        const canUp = Game.canUpgrade(def.id);
        taskHTML = `<div class="tc-task">
          <div class="tc-actions">
            <button class="btn btn-sm" data-act="train" data-troop="${def.id}">训练 +${def.trainAmount}</button>
            <button class="btn btn-gold btn-sm" data-act="upgrade" data-troop="${def.id}" ${canUp ? '' : 'disabled'}>升级</button>
          </div>
          <div class="tc-hint">训练 ${Game.formatDurationShort(Game.troopTrainMs(def.id))} · 升级 ${Game.formatDurationShort(upgradeMs)}${t.level >= Game.troopLevelCap() ? ' · 已满级' : ''}</div>
        </div>`;
      }
      return `<div class="troop-card">
        <div class="tc-head">
          <div class="troop-icon">${troopSVG(def.id)}</div>
          <div class="tc-title"><div class="t-name">${def.name}</div><div class="t-lv">Lv.${t.level} / 上限 Lv.${Game.troopLevelCap()}</div></div>
          <div class="tc-count"><b>${t.count}</b><small>兵力</small></div>
        </div>
        <div class="tc-stats">
          <span>攻 <i>${stats.atk}</i></span><span>防 <i>${stats.def}</i></span><span>命 <i>${stats.maxHp}</i></span><span>速 <i>${stats.speed}</i></span>
        </div>
        <div class="tc-feature">${def.feature}<br><span style="color:#a83a32">${def.skill}</span></div>
        ${taskHTML}
      </div>`;
    }).join('');

    const html = `<div class="city-layout">
      <div class="city-banner">
        <div class="city-emblem">${cityEmblemSVG()}</div>
        <div>
          <h3>主城 Lv.${s.cityLevel} <span style="font-size:11px;font-family:var(--sans);color:#8a6a46">兵种等级上限 Lv.${Game.troopLevelCap()}</span></h3>
          <p>金币 ${s.gold.toLocaleString()} · 每 5 关解锁 1 级主城 · 每级主城提升兵种上限 10 级并令全体武将 +1 级${s.permanentCard ? ' · 永久卡自动练兵中' : ''}</p>
        </div>
        <div class="city-up">${upgradeArea}</div>
      </div>
      ${cityProgress}
      <div class="section-label">武将上阵 <small>最多 3 名 · 同类加成可叠加</small></div>
      <div class="lineup-slots">${slots}</div>
      ${bonusStrip}
      <div class="section-label">兵种练兵 <small>训练期间不可升级 · 等级不能超过主城等级</small></div>
      <div class="troop-grid">${troopCards}</div>
      <button class="btn btn-gold btn-block" data-act="open-upgrade-panel" style="min-height:42px;letter-spacing:3px">升级兵种 · 步兵 / 骑兵 / 弓箭手 / 投石机</button>
      <div class="tip-line">训练完成与升级完成后需要点击“训练结束 / 升级结束”领取；永久卡可自动领取并自动排队训练与升级。元宝立即完成：每分钟 10 元宝（不足一分钟按一分钟计），永久卡训练与升级花费 8 折。</div>
    </div>`;

    if (!screenEl || currentScreen !== 'city') {
      setScreen('city', '主 城', '练兵 · 点将 · 治军', headYuanbao(), html);
    } else {
      screenEl.querySelector('.screen-body').innerHTML = html;
      screenEl.querySelector('.screen-head .head-stat').innerHTML = `元宝 <b>${s.yuanbao.toLocaleString()}</b>`;
      restoreScroll(scroll);
    }
    lastCitySig = cityTaskSig();
  }

  function renderCityLive() {
    if (currentScreen !== 'city' || !screenEl) return;
    const s = Game.state;
    const sig = cityTaskSig();
    if (sig !== lastCitySig) { renderCity(true); return; }
    const body = screenEl.querySelector('.screen-body');
    if (!body) return;
    D.TROOP_LIST.forEach(def => {
      const t = s.troops[def.id];
      if (!t.task) return;
      const left = Game.remaining(t.task);
      const total = t.task.endAt - t.task.startAt;
      const p = total <= 0 ? 100 : Math.min(100, Math.max(0, (1 - left / total) * 100));
      const lab = body.querySelector(`[data-troop-left="${def.id}"]`);
      if (lab) lab.textContent = left <= 0 ? '已完成' : Game.formatDuration(left);
      const bar = body.querySelector(`[data-troop-progress="${def.id}"] i`);
      if (bar) bar.style.width = p + '%';
    });
    if (s.cityTask) {
      const left = Game.remaining(s.cityTask);
      const total = s.cityTask.endAt - s.cityTask.startAt;
      const p = total <= 0 ? 100 : Math.min(100, Math.max(0, (1 - left / total) * 100));
      const lab = body.querySelector('#city-task-left');
      if (lab && left > 0) lab.textContent = '剩余 ' + Game.formatDuration(left);
      const pctEl = body.querySelector('#city-task-pct');
      if (pctEl) pctEl.textContent = Math.floor(p) + '%';
      const bar = body.querySelector('[data-city-progress] i');
      if (bar) bar.style.width = p + '%';
    }
  }

  function openUpgradePanel() {
    const rows = D.TROOP_LIST.map(def => {
      const t = Game.state.troops[def.id];
      const can = Game.canUpgrade(def.id);
      const cap = t.level >= Game.troopLevelCap();
      return `<div style="display:flex;align-items:center;gap:10px;padding:9px 10px;border:1px solid rgba(120,86,44,.22);border-radius:5px;margin-bottom:7px;background:rgba(255,250,235,.4)">
        <div style="width:38px;height:38px;flex:none">${troopSVG(def.id)}</div>
        <div style="flex:1">
          <div style="font-family:var(--serif);font-size:14px">${def.name} <span style="font-family:var(--sans);font-size:10px;color:#8a6a46">Lv.${t.level} / ${Game.troopLevelCap()}</span></div>
          <div style="font-size:10px;color:#8a6a46">升级耗时 ${Game.formatDurationShort(Game.troopUpgradeMs(def.id))} · 需已拥有士兵</div>
        </div>
        <button class="btn btn-sm ${can ? 'btn-gold' : ''}" data-act="upgrade" data-troop="${def.id}" ${can ? '' : 'disabled'}>
          ${cap ? '已满级' : (t.task ? '忙碌中' : t.count <= 0 ? '无兵力' : '升级')}
        </button>
      </div>`;
    }).join('');
    openModal({
      title: '升级兵种',
      body: `<div style="font-size:11px;color:#8a6a46;margin-bottom:10px">兵种等级上限 = 主城等级 × 10。升级期间不能训练，训练期间不能升级。</div>${rows}`,
      footer: `<button class="btn btn-ghost" data-act="close-modal">关闭</button>`
    });
  }

  function openLineupSelect(slot) {
    const owned = Game.getOwnedGenerals();
    if (!owned.length) {
      toast('还没有武将，先去寻找武将招募吧', 'warn');
      return;
    }
    const cards = owned.map(g => {
      const st = Game.state.generals[g.id];
      const used = Game.state.lineup.includes(g.id);
      const info = Game.tierOf(g);
      return `<div class="general-card ${used ? 'selected' : ''}" data-act="pick-general" data-id="${g.id}" data-slot="${slot}">
        <div class="gc-avatar rarity-${g.rarity}">
          <span class="gc-rarity" style="background:${info.color}">${info.tierName}将</span>
          ${used ? '<span class="gc-lineup-flag">已上阵</span>' : `<span class="gc-copies">余 ${st.copies}</span>`}
          ${avatarSVG(g)}
        </div>
        <div class="gc-body">
          <div class="gc-name">${esc(g.name)}<span class="title">${esc(g.title || '')}</span></div>
          <div class="gc-stars" style="color:${info.color}">${info.tierName}${info.stars}★</div>
          <div class="gc-passive">${generalPassiveText(g)}</div>
          ${g.activeType ? `<div class="gc-active">主动：${D.ACTIVE_INFO[g.activeType].name}</div>` : ''}
        </div>
      </div>`;
    }).join('');
    openModal({
      title: `选择第 ${slot + 1} 位上阵武将`,
      body: `<div class="general-grid">${cards}</div>`,
      footer: `<button class="btn btn-ghost" data-act="close-modal">取消</button>`
    });
  }

  /* ================= 抽卡 ================= */
  function summonHeadExtra() {
    return `<div class="head-stat">保底剩余 <b>${Game.state.pity}</b> 抽</div><button class="btn btn-ghost btn-sm" data-act="open-roster">武将升星</button>`;
  }

  function renderSummon() {
    const s = Game.state;
    const firstFree = Game.firstTenFreeAvailable();
    const dailyFree = Game.dailyFreePullAvailable();
    const tenFree = firstFree || dailyFree;
    const oneFreeLabel = '';
    const html = `<div class="draw-top">
      <div class="pity-box">
        <div class="pity-icon">★</div>
        <div class="pity-main">
          <div class="p-title">名将招募 · 五十抽必得金将</div>
          <div class="p-num">距离保底还有 <b id="draw-pity">${s.pity}</b> 抽${tenFree ? `<span class="free-note" style="margin-left:8px">${firstFree ? '首次十连免费' : '永久卡每日免费十连已就绪'}</span>` : ''}</div>
          <div class="rate-list">
            <span>金色 2%</span><span>紫色 28%</span><span>蓝色 70%</span><span>50 抽内必出金</span>
          </div>
        </div>
      </div>
      <div class="draw-banner">
        <h3>招 贤 纳 士</h3>
        <p>金色名将拥有主动技能，可为单个兵种带来质变。<br>重复武将可用于升星突破，加成随突破次数提升。</p>
      </div>
    </div>

    <div class="draw-actions">
      <button class="btn btn-ghost ${oneFreeLabel}" data-act="pull-one">抽取一次<small>300 元宝</small></button>
      <button class="btn btn-gold ${tenFree ? 'btn-free' : ''}" data-act="pull-ten">
        ${tenFree ? (firstFree ? '首次十连 · 免费' : '每日免费十连') : '抽取十次'}
        <small>${tenFree ? '立刻招募 10 名武将' : '3000 元宝'}</small>
      </button>
    </div>

    <div class="draw-links">
      <span class="tip">重复武将自动转为升星材料 · 升星可提升技能等级与被动加成</span>
      <button class="btn btn-gold btn-sm" data-act="open-roster">进入武将升星 / 图鉴</button>
    </div>

    <div id="draw-result-area">
      ${lastPullResults ? buildResultsHTML(lastPullResults) : `<div class="empty-state">还没有招募记录<br><b>首次十连免费</b>，快去点将台招贤纳士吧</div>`}
    </div>

    <div class="draw-foot">
      <span>金色武将：20 名历史名将，拥有主动技能</span>
      <span class="spacer"></span>
      <span>概率公示：蓝 70% · 紫 28% · 金 2%</span>
    </div>
    <div class="tip-line">保底规则：每 50 抽必出 1 名金色武将（抽到金色后保底计数重置为 50）。永久卡每天可免费十连一次，每日 0 点刷新。重复武将自动转化为升星材料。</div>`;

    if (!screenEl || currentScreen !== 'summon') {
      setScreen('summon', '寻找武将', '招募 · 翻牌 · 升星', summonHeadExtra(), html);
    } else {
      screenEl.querySelector('.screen-body').innerHTML = html;
      screenEl.querySelector('.screen-head .head-stat').innerHTML = `保底剩余 <b>${s.pity}</b> 抽`;
      screenEl.querySelector('.screen-head').querySelectorAll('.head-stat')[0].innerHTML = `保底剩余 <b>${s.pity}</b> 抽`;
    }
  }

  function buildResultsHTML(results) {
    const revealedSet = lastReveal ? lastReveal.revealed : null;
    const cards = results.map((r, i) => {
      const g = r.general;
      const info = Game.tierOf(g);
      const revealed = !revealedSet || revealedSet.has(i);
      const sparks = g.rarity === 'gold' ? Array.from({ length: 16 }, (_, k) => {
        const ang = (k / 16) * Math.PI * 2;
        const rad = 74 + (k * 37) % 42;
        return `<i style="--tx:${Math.round(Math.cos(ang) * rad)}px;--ty:${Math.round(Math.sin(ang) * rad)}px;--d:${(k % 8) * 55}ms"></i>`;
      }).join('') : '';
      return `<div class="result-card ${g.rarity} ${revealed ? 'flipped' : ''}" data-result-index="${i}" data-act="${revealed ? 'view-general' : 'reveal-card'}" data-id="${g.id}" style="animation-delay:${i * 14}ms">
        ${g.rarity === 'gold' ? `<div class="gold-gather">${sparks}</div>` : ''}
        <div class="card-inner">
          <div class="card-back">
            <div class="cb-mark">将</div>
            <div class="cb-sub">${revealed ? '已翻开' : '点击翻开'}</div>
          </div>
          <div class="card-front">
            ${r.isNew ? '<span class="r-new">NEW</span>' : ''}
            <div class="r-avatar rarity-${g.rarity}">${avatarSVG(g)}</div>
            <div class="r-info">
              <div class="r-name"><span>${esc(g.name)}</span><span class="r-tag" style="color:${info.color}">${info.tierName}${info.stars}★</span></div>
              <div style="font-size:9px;color:#8a6a46;margin-top:2px">${r.isNew ? '新武将' : '重复 +1 · 余 ' + r.copies}</div>
            </div>
          </div>
        </div>
      </div>`;
    }).join('');
    const total = results.length;
    const done = !lastReveal || lastReveal.done || (revealedSet && revealedSet.size >= total);
    const bar = done
      ? `<div class="reveal-bar" id="reveal-bar"><span class="reveal-done">已全部翻开 · 点击武将卡查看详情</span></div>`
      : `<div class="reveal-bar" id="reveal-bar">
          <button class="btn btn-gold btn-sm" data-act="reveal-all">全部翻开</button>
          <span id="reveal-progress">已翻开 ${revealedSet ? revealedSet.size : 0}/${total} · 点击单张卡牌也可翻开</span>
        </div>`;
    return `<div class="draw-results">${cards}</div>${bar}`;
  }

  function updateRevealBar() {
    if (currentScreen !== 'summon' || !screenEl || !lastReveal) return;
    const bar = screenEl.querySelector('#reveal-bar');
    if (!bar) return;
    const total = lastPullResults ? lastPullResults.length : 0;
    const n = lastReveal.revealed.size;
    if (lastReveal.done || n >= total) {
      bar.innerHTML = `<span class="reveal-done">已全部翻开 · 点击武将卡查看详情</span>`;
      return;
    }
    bar.innerHTML = `<button class="btn btn-gold btn-sm" data-act="reveal-all">全部翻开</button>
      <span id="reveal-progress">已翻开 ${n}/${total} · 点击单张卡牌也可翻开</span>`;
  }

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  function isRevealValid(token) {
    return token === revealToken && currentScreen === 'summon' && !!lastReveal && lastReveal.token === token;
  }

  function markCardFlipped(el, i, g) {
    el.classList.remove('gold-charging');
    el.classList.add('flipped');
    el.dataset.act = 'view-general';
    if (lastReveal) {
      lastReveal.revealed.add(i);
      if (lastPullResults && lastReveal.revealed.size >= lastPullResults.length) lastReveal.done = true;
    }
    updateRevealBar();
  }

  function showGoldCloseup(r) {
    return new Promise(resolve => {
      goldCloseResolver = resolve;
      const g = r.general;
      const info = Game.tierOf(g);
      const mask = openModal({
        title: '金色名将 · 现世',
        body: `<div class="gold-closeup">
          <div class="gold-rays"></div>
          <div class="gold-close-avatar">${avatarSVG(g)}</div>
          <div class="gold-close-name">${esc(g.name)}</div>
          <div class="gold-close-sub">${esc(g.title || '')} · ${info.tierName}${info.stars}★ · 技能 Lv.${Game.skillLevel(g)}</div>
          <div class="gold-close-tags">
            <span>${generalPassiveText(g)}</span>
            ${g.activeType ? `<span>主动 · ${D.ACTIVE_INFO[g.activeType].name}</span>` : ''}
          </div>
        </div>`,
        footer: `<button class="btn btn-gold btn-block" data-act="close-modal">收下这位名将</button>`
      });
      mask.addEventListener('click', ev => { if (ev.target === mask) closeModal(); });
    });
  }

  async function revealCard(i, token, manual) {
    if (!isRevealValid(token)) return;
    if (goldCloseResolver) return;
    const el = screenEl && screenEl.querySelector(`[data-result-index="${i}"]`);
    if (!el || el.classList.contains('flipped') || el.dataset.revealing === '1') return;
    const r = lastPullResults[i];
    if (!r) return;
    el.dataset.revealing = '1';
    const isGold = r.general.rarity === 'gold';
    if (isGold) {
      el.classList.add('gold-charging');
      const prog = screenEl.querySelector('#reveal-progress');
      if (prog) prog.textContent = '金色名将正在现世…';
      await sleep(2000);
      if (!isRevealValid(token)) { el.classList.remove('gold-charging'); el.dataset.revealing = ''; return; }
      el.classList.remove('gold-charging');
    }
    if (!isRevealValid(token)) { el.dataset.revealing = ''; return; }
    markCardFlipped(el, i, r.general);
    await sleep(isGold ? 680 : 420);
    el.dataset.revealing = '';
    if (!isRevealValid(token)) return;
    if (isGold) {
      toast('金色名将降临：' + r.general.name, 'good');
      await showGoldCloseup(r);
    }
  }

  async function startRevealSequence(token) {
    await sleep(260);
    if (!isRevealValid(token)) return;
    const total = lastPullResults ? lastPullResults.length : 0;
    for (let i = 0; i < total; i++) {
      if (!isRevealValid(token)) return;
      if (lastReveal.revealed.has(i)) continue;
      await revealCard(i, token, false);
      if (!isRevealValid(token)) return;
    }
    if (lastReveal) { lastReveal.done = true; updateRevealBar(); }
  }

  function revealAllCards() {
    if (!lastReveal || !lastPullResults) return;
    revealToken++;
    lastReveal.done = true;
    lastPullResults.forEach((r, i) => lastReveal.revealed.add(i));
    if (screenEl) {
      screenEl.querySelectorAll('.result-card').forEach(el => {
        el.classList.remove('gold-charging');
        el.classList.add('flipped');
        el.dataset.act = 'view-general';
        el.dataset.revealing = '';
      });
    }
    updateRevealBar();
  }

  function updateSummonLive() {
    if (currentScreen !== 'summon' || !screenEl) return;
    const p = screenEl.querySelector('#draw-pity');
    if (p) p.textContent = Game.state.pity;
    const head = screenEl.querySelector('.screen-head .head-stat');
    if (head) head.innerHTML = `保底剩余 <b>${Game.state.pity}</b> 抽`;
  }

  function doPull(n) {
    const before = Game.state.pity;
    const res = Game.pull(n);
    if (!res.ok && res.reason === 'yuanbao') {
      showInsufficient(res.cost, n === 10 ? '十连招募' : '招募武将');
      return;
    }
    if (!res.ok) { toast(res.reason || '招募失败', 'warn'); return; }
    lastPullResults = res.results;
    lastReveal = { revealed: new Set(), done: false, token: ++revealToken };
    hideTutorial();
    renderSummon();
    if (res.free) toast(res.freeType === 'first' ? '首次十连免费，良将已至！' : '永久卡每日免费十连已使用', 'good');
    const pity = screenEl && screenEl.querySelector('#draw-pity');
    if (pity) pity.textContent = Game.state.pity;
    lastCitySig = '';
    startRevealSequence(lastReveal.token);
  }

