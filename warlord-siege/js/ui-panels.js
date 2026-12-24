/* 界面渲染与交互：武将、充值、攻城、弹窗与事件 */
  function viewGeneralDetail(id) {
    const g = D.GENERAL_MAP[id];
    if (!g) return;
    const st = Game.state.generals[id];
    const owned = !!(st && st.owned);
    const info = Game.tierOf(g);
    const max = Game.isMaxStar(g);
    const cost = Game.starUpCost(g);
    const gs = Game.generalStats(g);
    const nextBt = (st ? st.breakthroughs : 0) + 1;
    const nextGs = max ? gs : Game.generalStats(g, nextBt);
    const capHp = Math.floor(Game.troopStats('archer').maxHp * 0.5);
    const lvText = owned ? `等级 <b>Lv.${gs.level}</b> · ` : '';
    const matLine = !owned
      ? `<div style="margin-top:10px;font-size:12px;color:#a83a32">尚未招募 · 可在「寻找武将」中获取</div>`
      : `<div style="margin-top:10px;font-size:12px">${max ? '已达最高星级' : `升星还需同名武将 <b style="color:#a83a32">${cost}</b> 个<span style="color:#9a7a54">（不含本体）</span>`} · 当前余 <b>${st.copies}</b> 个</div>`;
    openModal({
      title: g.name + ' · ' + generalStarsLabel(g),
      body: `<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
        <div style="width:140px;height:168px;flex:none;border:1px solid rgba(120,86,44,.3);border-radius:6px;overflow:hidden;background:linear-gradient(160deg,rgba(255,250,235,.8),rgba(233,214,173,.5))">${avatarSVG(g)}</div>
        <div style="flex:1;min-width:220px">
          <div style="font-family:var(--serif);font-size:20px;letter-spacing:2px;color:${info.color}">${esc(g.name)} <span style="font-size:11px;color:#8a6a46;font-family:var(--sans)">${esc(g.title || '')}</span></div>
          <div style="margin-top:4px;font-size:12px">${g.rarity === 'gold' ? '金色名将' : g.rarity === 'purple' ? '紫色武将' : '蓝色武将'} · ${lvText}${info.tierName}${info.stars}★ · 技能等级 ${Game.skillLevel(g)}</div>
          <div style="margin-top:8px;font-size:12px;display:flex;gap:14px;flex-wrap:wrap">
            <span>攻击 <b style="color:#a83a32">${gs.atk}</b>${max ? '' : ` <span style="color:#9a7a54">→ ${nextGs.atk}</span>`}</span>
            <span>生命 <b style="color:#3f6b4c">${gs.maxHp}</b>${max ? '' : ` <span style="color:#9a7a54">→ ${nextGs.maxHp}</span>`}</span>
            <span>技能 <b>Lv.${gs.skillLv}</b></span>
          </div>
          <div style="margin-top:10px;font-size:12px">被动：<b style="color:#3f6b4c">${generalPassiveText(g)}</b></div>
          ${g.activeType ? `<div style="margin-top:5px;font-size:12px">主动：<b style="color:#a83a32">${D.ACTIVE_INFO[g.activeType].name}</b> — ${generalActiveText(g)}</div>
            <div style="margin-top:3px;font-size:10px;color:#9a7a54">释放时造成大范围伤害，单目标伤害上限为弓箭手最大生命的一半（当前 ${capHp}）。</div>` : '<div style="margin-top:5px;font-size:12px;color:#8a6a46">无主动技能</div>'}
          <div style="margin-top:10px;font-size:11px;color:#7a5a3a">${esc(g.note || '')}</div>
          ${matLine}
        </div>
      </div>`,
      footer: `<button class="btn btn-ghost" data-act="close-modal">关闭</button>
        <button class="btn btn-gold" data-act="detail-starup" data-id="${g.id}" ${owned && !max && Game.canStarUp(g) ? '' : 'disabled'}>${!owned ? '未招募' : max ? '已满星' : '突破升星'}</button>`
    });
  }

  /* ================= 武将库 ================= */
  function generalEntryAvatar() {
    const owned = Game.getOwnedGenerals();
    let best = null;
    const order = { orange: 0, red: 1, gold: 2, purple: 3, blue: 4 };
    owned.forEach(g => {
      const info = Game.tierOf(g);
      const score = (5 - order[info.tier]) * 10 + info.stars + (g.rarity === 'gold' ? 100 : 0);
      if (!best || score > best.score) best = { g: g, score: score };
    });
    return best ? best.g : null;
  }

  function updateGeneralEntry() {
    const face = $('#ga-face');
    const dot = $('#ga-dot');
    if (!face || !dot) return;
    const g = generalEntryAvatar();
    if (g) {
      const wrap = document.createElement('div');
      wrap.innerHTML = avatarSVG(g);
      face.innerHTML = '';
      if (wrap.firstElementChild) face.appendChild(wrap.firstElementChild);
      face.classList.add('has-avatar');
    } else {
      face.textContent = '将';
      face.classList.remove('has-avatar');
    }
    const canAny = Game.getOwnedGenerals().some(x => Game.canStarUp(x));
    dot.hidden = !canAny;
  }

  function renderRoster() {
    const ownedIds = new Set(Game.getOwnedGenerals().map(g => g.id));
    const list = Game.getOwnedGenerals();
    const filters = [['all', '全部'], ['gold', '金色'], ['purple', '紫色'], ['blue', '蓝色']];
    const filtered = rosterFilter === 'all' ? list : list.filter(g => g.rarity === rosterFilter);
    const cards = filtered.map(g => {
      const st = Game.state.generals[g.id];
      const info = Game.tierOf(g);
      const used = Game.state.lineup.includes(g.id);
      const can = Game.canStarUp(g);
      return `<div class="general-card ${used ? 'selected' : ''}">
        <div class="gc-avatar rarity-${g.rarity}" data-act="view-general" data-id="${g.id}" style="cursor:pointer">
          <span class="gc-rarity" style="background:${info.color}">${info.tierName}将</span>
          ${used ? '<span class="gc-lineup-flag">上阵中</span>' : ''}
          ${avatarSVG(g)}
        </div>
        <div class="gc-body">
          <div class="gc-name" data-act="view-general" data-id="${g.id}" style="cursor:pointer">${esc(g.name)}<span class="title">${esc(g.title || '')}</span></div>
          <div class="gc-stars" style="color:${info.color}">${info.tierName}${info.stars}★ <span style="color:#8a6a46;font-size:9px">技Lv.${Game.skillLevel(g)}</span></div>
          <div class="gc-level">Lv.${st.level || 1}${can ? ' · <span style="color:#a83a32">可升星</span>' : ''}</div>
          <div class="gc-passive">${generalPassiveText(g)}</div>
          ${g.activeType ? `<div class="gc-active">主动：${D.ACTIVE_INFO[g.activeType].name}</div>` : ''}
        </div>
      </div>`;
    }).join('');

    const html = `<div class="roster-toolbar">
      ${filters.map(f => `<button class="chip ${rosterFilter === f[0] ? 'active' : ''}" data-act="roster-filter" data-filter="${f[0]}">${f[1]}</button>`).join('')}
      <span style="flex:1"></span>
      <span style="font-size:11px;color:#8a6a46">已招募 ${ownedIds.size} / ${D.GENERALS.length} 名武将</span>
    </div>
    <div class="tip-line" style="margin:-4px 0 12px">点击任意武将查看详情与升星；重复获得的同名武将会自动累积为升星材料，不会额外占位。</div>
    ${cards ? `<div class="general-grid">${cards}</div>` : `<div class="empty-state">该分类下暂无武将<br>前往 <b>寻找武将</b> 招募</div>`}
    <div class="tip-line">升星规则：每次突破所需同名武将比上一次多 1 个（第 1 次另需 1 个，不含本体）。每次突破提升技能等级、攻击力、最大生命与被动加成，金将可依次突破至红将、橙将。上阵武将的被动可叠加，主动技释放时额外造成大范围伤害。</div>`;

    if (!screenEl || currentScreen !== 'roster') {
      setScreen('roster', '我的武将', '图鉴 · 突破 · 上阵加成', headYuanbao(), html);
    } else {
      screenEl.querySelector('.screen-body').innerHTML = html;
    }
  }

  /* ================= 充值 ================= */
  function renderRecharge() {
    const s = Game.state;
    const tabs = [['yuanbao', '元宝充值'], ['card', '永久卡'], ['history', '充值记录']];
    let content = '';
    if (rechargeTab === 'yuanbao') {
      content = `<div class="balance-bar"><span>当前元宝</span><b>${s.yuanbao.toLocaleString()}</b><span style="color:#8a6a46;font-size:10px">1 元 = 10 元宝 · 首充双倍 · 后续多送 50%</span></div>
        <div class="recharge-grid">${D.RECHARGE_PACKAGES.map(p => {
          const a = Game.packageAmount(p);
          return `<div class="pkg-card ${a.first ? 'first' : ''}">
            ${a.first ? '<span class="pkg-tag">首充双倍</span>' : ''}
            <div class="pkg-price">¥ <b>${p.price}</b><small> 元</small></div>
            <div class="pkg-yuan"><b>${a.base.toLocaleString()}</b><span>基础元宝</span></div>
            <div class="pkg-bonus">${a.first ? `首充赠 ${a.bonus.toLocaleString()} · 共 ${a.total.toLocaleString()}` : `加赠 50% ${a.bonus.toLocaleString()} · 共 ${a.total.toLocaleString()}`}</div>
            <div class="pkg-note">${a.first ? `本档首次充值：${p.base} + ${a.bonus} = ${a.total} 元宝` : `非首充：${p.base} + ${a.bonus} = ${a.total} 元宝`}</div>
            <button class="btn ${a.first ? 'btn-gold' : ''} btn-block" data-act="buy-pkg" data-id="${p.id}">${a.first ? '首充双倍' : '立即充值'} · 得 ${a.total.toLocaleString()} 元宝</button>
          </div>`;
        }).join('')}</div>
        <div class="tip-line">充值比例为 1 元 = 10 元宝。每个档位首次充值获得双倍元宝，之后的每次充值额外赠送 50% 元宝。本游戏为演示项目，点击后模拟支付到账。</div>`;
    } else if (rechargeTab === 'card') {
      if (s.permanentCard) {
        content = `<div class="card-owned">永久卡已激活 · 特权永久生效</div>
          <div class="card-hero">
            <div class="card-emblem">${cardEmblemSVG()}</div>
            <div class="card-hero-info">
              <h3>山河永久卡</h3>
              <div class="card-price">已拥有 · <b>198</b> 元</div>
              <div class="benefit-list">
                <div class="benefit"><span class="num">1</span><span>自动训练士兵、自动升级士兵（不超过主城等级）</span></div>
                <div class="benefit"><span class="num">2</span><span>每天可免费十连抽武将一次</span></div>
                <div class="benefit"><span class="num">3</span><span>训练士兵时间缩短 25%</span></div>
                <div class="benefit"><span class="num">4</span><span>训练、升级士兵的元宝花费永久 8 折</span></div>
              </div>
            </div>
          </div>`;
      } else {
        content = `<div class="card-hero">
          <div class="card-emblem">${cardEmblemSVG()}</div>
          <div class="card-hero-info">
            <h3>山河永久卡</h3>
            <div class="card-price">仅需 <b>198</b> 元 · 一次购买，永久生效</div>
            <div class="benefit-list">
              <div class="benefit"><span class="num">1</span><span>自动训练士兵、自动升级士兵（不超过主城等级）</span></div>
              <div class="benefit"><span class="num">2</span><span>每天可免费十连抽武将一次</span></div>
              <div class="benefit"><span class="num">3</span><span>训练士兵时间缩短 25%</span></div>
              <div class="benefit"><span class="num">4</span><span>训练、升级士兵的元宝花费永久 8 折</span></div>
            </div>
            <button class="btn btn-gold btn-block" data-act="buy-card" style="margin-top:16px;min-height:42px;letter-spacing:3px">立即购买永久卡 · ¥198</button>
            <div style="margin-top:8px;font-size:10px;color:rgba(247,229,184,.5)">演示项目，点击后模拟支付成功</div>
          </div>
        </div>
        <div class="tip-line">永久卡权益在购买后立即生效，并写入存档。每日免费十连在每天 0 点刷新。</div>`;
      }
    } else {
      const logs = s.recharge.log || [];
      content = `<div class="balance-bar"><span>累计充值</span><b>¥ ${s.recharge.total.toLocaleString()}</b><span style="color:#8a6a46;font-size:10px">共 ${logs.length} 笔记录</span></div>
        ${logs.length ? `<div class="history-list">${logs.map(l => `<div class="history-row">
          <span>${esc(l.name)}${l.first ? ' · 首充' : ''}</span>
          <span class="time">${new Date(l.time).toLocaleString('zh-CN', { hour12: false })}</span>
          <b>+${l.yuanbao} 元宝</b>
        </div>`).join('')}</div>` : `<div class="empty-state">暂无充值记录<br>充值后将在此显示明细</div>`}`;
    }

    const html = `<div class="tabs">${tabs.map(t => `<button class="tab ${rechargeTab === t[0] ? 'active' : ''}" data-act="recharge-tab" data-tab="${t[0]}">${t[1]}</button>`).join('')}</div>${content}`;
    if (!screenEl || currentScreen !== 'recharge') {
      setScreen('recharge', '充 值', '元宝 · 永久卡', headYuanbao(), html);
    } else {
      screenEl.querySelector('.screen-body').innerHTML = html;
    }
  }

  function buyPackage(pkgId) {
    const pkg = D.RECHARGE_PACKAGES.find(p => p.id === pkgId);
    if (!pkg) return;
    const a = Game.packageAmount(pkg);
    openModal({
      title: '确认充值',
      body: `<div style="text-align:center;padding:8px 0 4px">
        <div style="font-family:var(--serif);font-size:22px;letter-spacing:2px">${pkg.price} 元档</div>
        <div style="font-size:12px;color:#7a5a3a;margin-top:8px">${a.first ? '首充双倍：' : '额外赠送 50%：'}${a.base} + ${a.bonus} = <b style="color:#9a6a12;font-size:16px">${a.total}</b> 元宝</div>
        <div style="font-size:10px;color:#9a7a54;margin-top:8px">演示环境，不会产生真实扣款</div>
      </div>`,
      footer: `<button class="btn btn-ghost" data-act="close-modal">取消</button><button class="btn btn-gold" data-act="confirm-buy-pkg" data-id="${pkg.id}">模拟支付 ¥${pkg.price}</button>`
    });
  }

  function showInsufficient(cost, reasonText) {
    openModal({
      title: '元宝不足',
      body: `<div class="insufficient">
        <div class="big-coin"></div>
        <h3>元宝不足</h3>
        <p>${reasonText ? esc(reasonText) + '需要 ' : ''}<span class="need">${cost} 元宝</span>，当前仅有 ${Game.state.yuanbao} 元宝。</p>
        <p style="font-size:11px;color:#9a7a54;margin-top:6px">充值后即可继续招募良将、立即完成训练。</p>
        <div class="modal-foot">
          <button class="btn btn-ghost" data-act="close-modal">再想想</button>
          <button class="btn btn-gold" data-act="go-recharge">前往充值</button>
        </div>
      </div>`,
      footer: ''
    });
  }

  /* ================= 攻城 / 战斗 ================= */
  const STAGE_COUNT = 50;
  const BATTLE_CAPS = { infantry: 10, cavalry: 8, archer: 10, catapult: 4 };

  function enemyPreview(stage) {
    return {
      infantry: Math.min(10, 3 + Math.floor((stage - 1) / 2)),
      cavalry: Math.min(8, 1 + Math.floor((stage - 1) / 3)),
      archer: Math.min(10, 2 + Math.floor((stage - 1) / 4)),
      catapult: Math.min(4, Math.floor((stage + 2) / 5)),
      generals: stage >= 25 ? 3 : stage >= 10 ? 2 : 1,
      genBt: Math.min(6, Math.floor(stage / 10)),
      level: Math.min(100, 1 + Math.floor((stage - 1) * 1.5))
    };
  }

  function battleReadiness() {
    const s = Game.state;
    const generals = s.lineup.filter(id => id && D.GENERAL_MAP[id]).length;
    let troops = 0;
    D.TROOP_LIST.forEach(def => { troops += Math.min(s.troops[def.id].count, BATTLE_CAPS[def.id]); });
    return { generals, troops, ok: generals > 0 && troops > 0 };
  }

  function renderSiege() {
    const s = Game.state;
    const unlocked = Math.min(STAGE_COUNT, s.siege.cleared + 1);
    if (selectedStage == null) selectedStage = Math.min(STAGE_COUNT, Math.max(1, s.siege.stage));
    if (selectedStage > unlocked) selectedStage = unlocked;
    selectedStage = Math.max(1, Math.min(STAGE_COUNT, selectedStage));
    const stage = selectedStage;
    const nodes = Array.from({ length: STAGE_COUNT }, (_, i) => {
      const n = i + 1;
      const done = n <= s.siege.cleared;
      const locked = n > unlocked;
      return `<button class="stage-node ${done ? 'done' : ''} ${n === stage ? 'current' : ''} ${locked ? 'locked' : ''} ${n % 10 === 0 ? 'boss' : ''}"
        data-act="siege-select" data-stage="${n}" ${locked ? 'disabled' : ''}>
        <b>${done ? '✓' : n}</b><span>${done ? '已攻克' : n === unlocked ? '可出征' : '未解锁'}</span>
      </button>`;
    }).join('');

    const ep = enemyPreview(stage);
    const req = stage >= 10 ? Math.min(6, Math.max(1, Math.floor(stage / 10))) : 0;
    const promoted = req ? Game.promotedGeneralCount(req) : 0;
    const pressure = req > 0 && promoted < 3;
    const reward = Battle.rewardFor(stage, stage > s.siege.cleared);
    const ready = battleReadiness();
    const lineup = s.lineup.filter(Boolean).map(id => D.GENERAL_MAP[id] ? D.GENERAL_MAP[id].name : '');
    const diff = stage % 10 === 0 ? '极难 · 守城威压' : stage % 5 === 0 ? '困难 · 重兵把守' : stage <= 4 ? '轻松' : stage <= 9 ? '普通' : '进阶';
    const diffClass = stage % 10 === 0 ? 'hard' : stage % 5 === 0 ? 'warn' : '';

    const html = `<div class="siege-hero">
        <h3>出征攻城</h3>
        <p>武将列于阵前，步兵、骑兵、弓箭手、投石机依次列阵。按 1~2 发号施令，按 Q/E/F 释放上阵武将主动技，攻破敌阵即可掠夺金币。</p>
        <div class="siege-hero-stats">
          <span>当前进度 <b>第 ${Math.min(STAGE_COUNT, s.siege.stage)} 关</b></span>
          <span>已攻克 <b>${s.siege.cleared} / ${STAGE_COUNT}</b></span>
          <span>金币 <b>${s.gold.toLocaleString()}</b></span>
          <span>上阵武将 <b>${lineup.length}/3</b></span>
        </div>
      </div>

      <div class="section-label" style="margin-top:16px">关卡路线 <small>每 5 关难度跃升 · 每 10 关守城威压 · 共 50 关</small></div>
      <div class="stage-path stage-path-30">${nodes}</div>

      <div class="stage-detail">
        <div class="stage-detail-head">
          <div>
            <div class="stage-kicker">第 ${stage} 关${stage % 10 === 0 ? ' · 守城战' : ''}</div>
            <div class="stage-name">${stage <= 4 ? '边陲小城' : stage <= 9 ? '铁壁关隘' : stage % 10 === 0 ? '王城雄关' : '重镇要塞'}</div>
          </div>
          <span class="diff-badge ${diffClass}">${diff}</span>
          <span class="stage-reward">首通 <b>${reward}</b> 金币 · 通关 <b>${Battle.yuanbaoFor(stage)}</b> 元宝</span>
        </div>

        <div class="stage-columns">
          <div class="stage-info-block">
            <h4>敌方阵容</h4>
            <div class="stage-enemy-line">金将 × ${ep.generals}（${ep.genBt} 次突破）</div>
            <div class="comp-row">
              <span>步兵 <b>${ep.infantry}</b></span><span>骑兵 <b>${ep.cavalry}</b></span>
              <span>弓箭手 <b>${ep.archer}</b></span><span>投石机 <b>${ep.catapult}</b></span>
            </div>
            <div class="stage-tip">敌军强度随关卡提升；第 ${stage} 关敌军等级约 Lv.${ep.level}。</div>
          </div>
          <div class="stage-info-block">
            <h4>我方出征</h4>
            <div class="stage-enemy-line">${lineup.length ? lineup.join(' / ') : '尚未上阵武将'}</div>
            <div class="comp-row">${D.TROOP_LIST.map(t => `<span>${t.name} <b>${Math.min(s.troops[t.id].count, BATTLE_CAPS[t.id])}</b></span>`).join('')}</div>
            <div class="stage-tip">上阵上限：步兵 10 / 骑兵 8 / 弓箭手 10 / 投石机 4。</div>
          </div>
        </div>

        ${pressure ? `<div class="pressure-warn">
          <b>守城威压</b>：本关敌将获得强化。需要至少 3 名突破 ${req} 次及以上的上阵武将压制，当前 ${promoted}/3。
          建议先升星武将，或提升兵种等级。
        </div>` : ''}
        ${stage % 10 === 0 && req ? `<div class="pressure-note">第 ${stage} 关为守城战：敌方 ${ep.generals} 名金将均 ${ep.genBt} 次突破，建议 3 名武将至少突破 ${req} 次。</div>` : ''}

        <div class="stage-actions">
          <div class="stage-ready ${ready.ok ? 'ok' : 'bad'}">
            ${ready.ok ? `可出战：武将 ${ready.generals} 名 · 士兵 ${ready.troops} 名` : ready.generals === 0 ? '缺少上阵武将：请先到主城上阵，或去抽卡招募。' : '没有可出战士兵：请先到主城训练兵种。'}
          </div>
          <button class="btn btn-gold btn-lg" data-act="start-battle" data-stage="${stage}" ${ready.ok ? '' : 'disabled'}>出 征</button>
          ${ready.generals === 0 ? `<button class="btn btn-ghost" data-act="go-summon">去抽卡</button>` : ''}
          ${ready.troops === 0 ? `<button class="btn btn-ghost" data-act="go-city">去练兵</button>` : ''}
        </div>
      </div>`;

    if (!screenEl || currentScreen !== 'siege') {
      setScreen('siege', '攻 城', '出征 · 关卡 · 掠夺', headYuanbao(), html);
    } else {
      screenEl.querySelector('.screen-body').innerHTML = html;
    }
  }

  function battleBody(stage) {
    const skills = [0, 1, 2].map(i => `<button class="battle-btn skill" data-act="battle-skill" data-slot="${i}" disabled>
      <span class="bk">${['Q', 'E', 'F'][i]}</span><span class="bl">空位</span></button>`).join('');
    return `<div class="battle-shell">
      <div class="battle-top">
        <div class="battle-side ally"><span>我军</span><div class="battle-hp ally"><i id="battle-ally-hp"></i></div><b id="battle-ally-count">0</b></div>
        <div class="battle-timer" id="battle-timer">03:00</div>
        <div class="battle-side enemy"><b id="battle-enemy-count">0</b><div class="battle-hp enemy"><i id="battle-enemy-hp"></i></div><span>敌军</span></div>
      </div>
      <div class="battle-canvas-wrap">
        <canvas id="battle-canvas" width="1200" height="560"></canvas>
        <div class="battle-log" id="battle-log"><div>战斗开始：步兵会自动推进，按 1~2 下达兵种指令，Q/E/F 释放武将主动技</div></div>
      </div>
      <div class="battle-commandbar">
        <div class="cmd-group">
          <button class="battle-btn" data-act="battle-command" data-key="1"><span class="bk">1</span><span class="bl">步兵举盾</span></button>
          <button class="battle-btn" data-act="battle-command" data-key="2"><span class="bk">2</span><span class="bl">骑兵冲锋</span></button>
        </div>
        <div class="skill-group">${skills}</div>
      </div>
    </div>`;
  }

  function startBattle(stage) {
    const s = Game.state;
    if (stage > Math.min(STAGE_COUNT, s.siege.cleared + 1)) { toast('请先攻克上一关', 'warn'); return; }
    const ready = battleReadiness();
    if (!ready.ok) {
      openModal({
        title: '无法出征',
        body: `<div style="text-align:center;padding:8px 0">
          <div style="font-family:var(--serif);font-size:20px;color:#a83a32;letter-spacing:2px">兵马未动，粮草先行</div>
          <p style="font-size:12px;color:#7a5a3a;line-height:1.8;margin-top:8px">
            ${ready.generals === 0 ? '还没有上阵武将，武将列于阵前，是全军的主心骨。' : ''}
            ${ready.troops === 0 ? '还没有可出战士兵，请先到主城训练步兵、骑兵、弓箭手或投石机。' : ''}
          </p>
        </div>`,
        footer: `<button class="btn btn-ghost" data-act="close-modal">关闭</button>
          <button class="btn" data-act="go-city">去主城</button>
          <button class="btn btn-gold" data-act="go-summon">去抽卡</button>`
      });
      return;
    }
    battleLogs = [];
    battleRewardInfo = null;
    selectedStage = stage;
    setScreen('battle', `第 ${stage} 关 · 攻城战`, stage % 10 === 0 ? '守城战 · 敌军获得威压' : '两军对垒 · 实时指挥', `<div class="head-stat">敌军 <b>${enemyPreview(stage).generals}</b> 名金将</div>`, battleBody(stage));
    screenEl.querySelector('.screen-body').style.padding = '0';
    const canvas = document.getElementById('battle-canvas');
    if (canvas) {
      Battle.start(canvas, stage, {
        onSnapshot: updateBattleHUD,
        onLog: pushBattleLog,
        onEnd: handleBattleEnd
      });
    }
  }

  function pushBattleLog(msg) {
    if (!msg) return;
    battleLogs.push(msg);
    if (battleLogs.length > 3) battleLogs.shift();
    if (currentScreen !== 'battle' || !screenEl) return;
    const box = screenEl.querySelector('#battle-log');
    if (box) box.innerHTML = battleLogs.map((m, i) => `<div class="${i === battleLogs.length - 1 ? 'latest' : ''}">${esc(m)}</div>`).join('');
  }

  function updateBattleHUD(snap) {
    battleSnapshot = snap;
    if (currentScreen !== 'battle' || !screenEl) return;
    const q = sel => screenEl.querySelector(sel);
    const allyHp = q('#battle-ally-hp'); if (allyHp) allyHp.style.width = Math.round(snap.allyHp * 100) + '%';
    const enemyHp = q('#battle-enemy-hp'); if (enemyHp) enemyHp.style.width = Math.round(snap.enemyHp * 100) + '%';
    const ac = q('#battle-ally-count'); if (ac) ac.textContent = snap.allyAlive;
    const ec = q('#battle-enemy-count'); if (ec) ec.textContent = snap.enemyAlive;
    const left = Math.max(0, 180 - snap.time);
    const mm = String(Math.floor(left / 60)).padStart(2, '0');
    const ss = String(Math.floor(left % 60)).padStart(2, '0');
    const timer = q('#battle-timer'); if (timer) timer.textContent = mm + ':' + ss;
    const head = screenEl.querySelector('.screen-head .head-stat');
    if (head) head.innerHTML = `剩余时间 <b>${mm}:${ss}</b>`;

    const btn = key => q(`[data-act="battle-command"][data-key="${key}"]`);
    const b2 = btn(1);
    if (b2) {
      const cd = snap.commands.shieldCd;
      b2.innerHTML = `<span class="bk">1</span><span class="bl">${snap.commands.shield ? '步兵卸盾' : '步兵举盾'}</span>${cd > 0 ? `<span class="bc">${Math.ceil(cd)}s</span>` : ''}`;
      b2.classList.toggle('active', snap.commands.shield);
      b2.classList.toggle('cooling', cd > 0);
      b2.disabled = cd > 0;
    }
    const b3 = btn(2);
    if (b3) {
      const cd = snap.commands.cavCd;
      b3.innerHTML = `<span class="bk">2</span><span class="bl">骑兵冲锋</span>${cd > 0 ? `<span class="bc">${Math.ceil(cd)}s</span>` : ''}`;
      b3.classList.toggle('cooling', cd > 0);
      b3.disabled = cd > 0;
    }
    snap.skills.forEach((sk, i) => {
      const b = q(`[data-act="battle-skill"][data-slot="${i}"]`);
      if (!b) return;
      const key = ['Q', 'E', 'F'][i];
      if (!sk.name) {
        b.innerHTML = `<span class="bk">${key}</span><span class="bl">空位</span>`;
        b.disabled = true; b.classList.remove('ready'); return;
      }
      const activeName = sk.activeType ? D.ACTIVE_INFO[sk.activeType].name : '无主动技';
      b.innerHTML = `<span class="bk">${key}</span><span class="bl">${esc(sk.name)} · ${activeName}</span><span class="bs">${!sk.alive ? '阵亡' : sk.cd > 0 ? Math.ceil(sk.cd) + 's' : '就绪'}</span>`;
      b.disabled = !sk.ready;
      b.classList.toggle('ready', sk.ready);
    });
  }

  function handleBattleEnd(res) {
    const s = Game.state;
    const first = res.stage > s.siege.cleared;
    let reward = 0, yuanbao = 0;
    if (res.win) {
      reward = Battle.rewardFor(res.stage, first);
      yuanbao = Battle.yuanbaoFor(res.stage);
      s.gold += reward;
      s.yuanbao += yuanbao;
      s.siege.cleared = Math.max(s.siege.cleared, res.stage);
      s.siege.stage = Math.min(STAGE_COUNT, Math.max(s.siege.stage, res.stage + 1));
      selectedStage = Math.min(STAGE_COUNT, res.stage + 1);
      Game.save();
      updateHUD();
    }
    battleRewardInfo = { first, reward, yuanbao };
    setTimeout(() => showBattleResult(res), 520);
  }

  function showBattleResult(res) {
    const info = battleRewardInfo || { reward: 0, yuanbao: 0, first: false };
    if (res.win) {
      const next = res.stage < STAGE_COUNT && res.stage >= Game.state.siege.cleared ? res.stage + 1 : 0;
      openModal({
        title: '攻城大捷',
        body: `<div class="battle-result win">
          <div class="br-seal">捷</div>
          <div class="br-title">第 ${res.stage} 关 · 大捷</div>
          <div class="br-gold">金币 +${info.reward.toLocaleString()}${info.first ? ' <span>（首通双倍）</span>' : ''}</div>
          <div class="br-yuan">元宝 +${(info.yuanbao || 0).toLocaleString()}${res.stage % 5 === 0 ? ' <span>（每 5 关额外 +500）</span>' : ''}</div>
          <div class="br-sub">我军剩余 ${res.allyAlive} 支 · 敌军剩余 ${res.enemyAlive} 支 · 用时 ${Math.floor(res.time)} 秒</div>
          <div class="br-tip">金币可用于升级主城，解锁更高的兵种等级。</div>
        </div>`,
        footer: `<button class="btn btn-ghost" data-act="battle-back-siege">返回关卡</button>
          ${next ? `<button class="btn btn-gold" data-act="battle-next-stage" data-stage="${next}">继续下一关</button>` : ''}`
      });
    } else {
      openModal({
        title: '攻城失败',
        body: `<div class="battle-result lose">
          <div class="br-seal lose">败</div>
          <div class="br-title">第 ${res.stage} 关 · 败北</div>
          <div class="br-big">我 要 变 强</div>
          <div class="br-sub">敌将凶悍，仅靠现有兵力难以破城。</div>
          <div class="br-tip">建议先去寻找武将，抽卡并升星。${res.requiredBt ? `本关需要至少 3 名突破 ${res.requiredBt} 次及以上的上阵武将压制守城威压。` : '给主力武将升星，可提升攻击、生命与主动技能等级。'}</div>
          ${res.pressure ? `<div class="br-warn">守城威压未破除：当前突破武将不足 3 名，敌军获得额外强化。</div>` : ''}
        </div>`,
        footer: `<button class="btn btn-ghost" data-act="battle-back-siege">返回关卡</button>
          <button class="btn btn-gold" data-act="battle-to-summon">去抽卡 · 变强</button>`
      });
    }
  }

  function openDrill() {
    const s = Game.state;
    const total = D.TROOP_LIST.reduce((a, t) => a + s.troops[t.id].count, 0);
    const lineup = s.lineup.filter(Boolean);
    openModal({
      title: '演武场 · 军情总览',
      body: `<div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:10px">
        <div class="head-stat">总兵力 <b>${total}</b></div>
        <div class="head-stat">上阵武将 <b>${lineup.length}/3</b></div>
        <div class="head-stat">主城 <b>Lv.${s.cityLevel}</b></div>
        <div class="head-stat">已招募 <b>${Game.getOwnedGenerals().length}</b> 将</div>
      </div>
      <div>${D.TROOP_LIST.map(t => {
        const ts = Game.troopStats(t.id);
        return `<div style="display:flex;align-items:center;gap:10px;padding:8px;border-bottom:1px dashed rgba(120,86,44,.2)">
          <div style="width:34px;height:34px">${troopSVG(t.id)}</div>
          <div style="flex:1"><b>${t.name}</b> Lv.${ts.level} · ${ts.count} 人</div>
          <div style="font-size:11px;color:#7a5a3a">攻 ${ts.atk} / 防 ${ts.def} / 命 ${ts.maxHp} / 速 ${ts.speed}</div>
        </div>`;
      }).join('')}</div>
      <div class="tip-line">兵种之间无友军伤害。骑兵可冲刺，弓箭手后排输出，投石机射程最远并造成范围伤害。</div>`,
      footer: `<button class="btn btn-ghost" data-act="close-modal">关闭</button>`
    });
  }

  /* ================= 弹窗 ================= */
  function openModal(opts) {
    const layer = $('#modal-layer');
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal-card" style="${opts.width ? 'width:' + opts.width : ''}">
      <div class="modal-head"><h3>${esc(opts.title || '')}</h3><div class="spacer"></div><button class="modal-close" data-act="close-modal">×</button></div>
      <div class="modal-body">${opts.body || ''}</div>
      ${opts.footer ? `<div class="modal-foot">${opts.footer}</div>` : ''}
    </div>`;
    layer.appendChild(mask);
    requestAnimationFrame(() => mask.classList.add('open'));
    return mask;
  }
  function closeModal() {
    if (goldCloseResolver) {
      const done = goldCloseResolver;
      goldCloseResolver = null;
      done();
    }
    const layer = $('#modal-layer');
    const masks = layer.querySelectorAll('.modal-mask');
    if (!masks.length) return;
    const mask = masks[masks.length - 1];
    mask.classList.remove('open');
    setTimeout(() => mask.remove(), 200);
  }
  function closeAllModals() {
    if (goldCloseResolver) {
      const done = goldCloseResolver;
      goldCloseResolver = null;
      done();
    }
    $('#modal-layer').innerHTML = '';
  }

  function openSaveModal() {
    const s = Game.state;
    openModal({
      title: '存档管理',
      body: `<div style="line-height:2;font-size:12px">
        <div>存档位置：浏览器本地存储（localStorage JSON）</div>
        <div>当前金币：<b>${s.gold.toLocaleString()}</b> · 元宝：<b>${s.yuanbao.toLocaleString()}</b> · 永久卡：<b>${s.permanentCard ? '已拥有' : '未拥有'}</b></div>
        <div>主城：Lv.${s.cityLevel} · 武将：${Game.getOwnedGenerals().length} 名 · 保底剩余：${s.pity} 抽</div>
        <div>最近保存：${new Date(s.updatedAt).toLocaleString('zh-CN', { hour12: false })}</div>
        <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-gold btn-sm" data-act="save-export">导出 JSON 存档</button>
          <button class="btn btn-sm" data-act="save-import-trigger">导入 JSON 存档</button>
          <button class="btn btn-red btn-sm" data-act="save-reset">重置存档</button>
        </div>
        <input type="file" id="save-file-input" accept=".json,application/json" hidden>
        <div style="margin-top:10px;font-size:10px;color:#9a7a54">重置会清空金币、元宝、武将、兵种、主城与保底进度，请先导出备份。导入成功后立即覆盖当前存档。</div>
      </div>`,
      footer: `<button class="btn btn-ghost" data-act="close-modal">关闭</button>`
    });
  }

  function openHelpModal() {
    openModal({
      title: '玩法说明',
      body: `<h4>主城</h4>
        <ul>
          <li>上阵最多 3 名武将，武将被动可叠加，为对应兵种提供加成。</li>
          <li>4 个兵种：步兵、骑兵、弓箭手、攻城投石机，攻防速各不相同。</li>
          <li>训练：步兵 1 分钟 4 个、骑兵 5 分钟 2 个、弓箭手 2 分钟 2 个、投石机 10 分钟 1 个。</li>
          <li>升级：步兵 10 分钟、骑兵 30 分钟、弓箭手 20 分钟、投石机 60 分钟，每级时长小幅增加。</li>
          <li>训练/升级完成后需手动点击“训练结束 / 升级结束”；永久卡自动领取并自动排队。</li>
          <li>元宝立即完成：每分钟 10 元宝（不足一分钟按一分钟），永久卡训练与升级 8 折。</li>
          <li>主城共 10 级，每 5 关解锁 1 级。升级消耗金币，耗时为当前等级小时数，可用元宝立即升级。</li>
          <li>兵种等级上限 = 主城等级 × 10；主城每升 1 级，全体已拥有武将等级 +1。</li>
        </ul>
        <h4>招募</h4>
        <ul>
          <li>单抽 300 元宝，十连 3000 元宝，首次十连免费。</li>
          <li>概率：蓝 70% · 紫 28% · 金 2%，每 50 抽必出金。</li>
          <li>抽到金色后保底计数重置为 50。永久卡每日免费十连一次。</li>
          <li>重复武将转为升星材料，每次突破所需数量递增。</li>
        </ul>
        <h4>攻城战斗</h4>
        <ul>
          <li>武将列于阵前，步兵、骑兵、弓箭手、投石机依次在后。每场上限：步兵 10、骑兵 8、弓箭手 10、投石机 4。</li>
          <li>步兵开场自动推进；按 1 切换举盾（移速 -30%，受到伤害减少 30%，冷却 3 秒）；按 2 骑兵冲锋，冲撞沿途敌军并造成高额伤害，被任意敌军阻挡后停止冲锋（10 秒冷却，冲入敌阵后可反向）。弓箭手与投石机自动攻击最近目标，射程内无目标时会自行前移。</li>
          <li>弓箭手射程约四分之一屏，乱射只会攻击最前排的步兵与武将；投石机射程约半屏，可切换目标。目标超出射程时远程单位会自动前移。</li>
          <li>Q/E/F 释放上阵三格武将的主动技，鼓舞效果对对应兵种全体生效；主动技额外造成大范围伤害，单目标伤害不超过弓箭手最大生命的一半。</li>
          <li>每 5 关难度跃升；第 10/20/30/40/50 关有守城威压，需要至少 3 名达到对应突破次数的上阵武将压制，否则敌军大幅强化。</li>
          <li>战斗胜利获得金币，并额外获得 200 元宝；每 5 关额外奖励 500 元宝。</li>
          <li>战败会提示“我要变强”，可直接前往抽卡与升星。首通金币双倍，重复挑战获得基础金币。</li>
        </ul>
        <h4>永久卡</h4>
        <ul><li>自动训练/升级、每日免费十连、训练时间 -25%、训练与升级元宝 8 折。</li></ul>
        <h4>存档</h4>
        <ul><li>自动保存到浏览器本地，可通过右上角“存档”导出或导入 JSON 文件。</li></ul>`,
      footer: `<button class="btn btn-gold" data-act="close-modal">明白了</button>`
    });
  }

  /* ================= 引导 ================= */
  function showTutorial() {
    if (Game.state.flags.tutorialDone || Game.state.flags.hasPulled || Game.state.flags.firstFreeTen) return;
    $('#tutorial').hidden = false;
  }
  function hideTutorial() {
    $('#tutorial').hidden = true;
    if (!Game.state.flags.tutorialDone) {
      Game.state.flags.tutorialDone = true;
      Game.save();
    }
  }

  /* ================= 事件 ================= */
  function bindEvents() {
    document.addEventListener('click', e => {
      const actEl = e.target.closest('[data-act]');
      if (!actEl) return;
      const act = actEl.dataset.act;
      const troop = actEl.dataset.troop;
      const id = actEl.dataset.id;
      switch (act) {
        case 'close-screen':
          if (currentScreen === 'battle' && Battle.isRunning()) {
            openModal({
              title: '撤退',
              body: `<div style="text-align:center;padding:8px 0">
                <div style="font-family:var(--serif);font-size:20px;color:#a83a32;letter-spacing:2px">确定撤军？</div>
                <div style="font-size:12px;color:#7a5a3a;margin-top:8px">撤退将放弃本场战斗，不获得金币与关卡进度。</div>
              </div>`,
              footer: `<button class="btn btn-ghost" data-act="close-modal">继续战斗</button><button class="btn btn-red" data-act="battle-quit">确认撤退</button>`
            });
          } else closeScreen();
          break;
        case 'close-modal': closeModal(); break;
        case 'city-upgrade': {
          const r = Game.startCityUpgrade();
          if (!r.ok) toast(r.reason, 'warn');
          else toast('主城开始升级', 'good');
          break;
        }
        case 'city-claim': {
          const r = Game.claimCityUpgrade();
          if (!r.ok) toast(r.reason, 'warn');
          else { toast('主城升至 Lv.' + r.level + (r.generalsLeveled ? ' · 全体武将等级 +1' : ''), 'good'); renderCity(true); }
          break;
        }
        case 'city-instant': {
          const r = Game.instantCityUpgrade();
          if (!r.ok) { if (r.reason === 'yuanbao') showInsufficient(r.cost, '立即完成主城升级'); else toast(r.reason, 'warn'); }
          else toast('已花费 ' + r.cost + ' 元宝，主城升级完成', 'good');
          break;
        }
        case 'select-slot': openLineupSelect(Number(actEl.dataset.slot)); break;
        case 'remove-lineup': {
          e.stopPropagation();
          Game.removeLineup(id);
          closeModal();
          toast('武将已下阵');
          break;
        }
        case 'pick-general': {
          const slot = Number(actEl.dataset.slot);
          Game.setLineupSlot(slot, id);
          closeModal();
          const g = D.GENERAL_MAP[id];
          toast(g.name + ' 已上阵');
          break;
        }
        case 'train': {
          const r = Game.startTroopAction(troop, 'train');
          if (!r.ok) toast(r.reason, 'warn'); else toast('开始训练' + D.TROOPS[troop].name, 'good');
          break;
        }
        case 'upgrade': {
          const r = Game.startTroopAction(troop, 'upgrade');
          if (!r.ok) toast(r.reason, 'warn'); else toast('开始升级' + D.TROOPS[troop].name, 'good');
          break;
        }
        case 'instant-troop': {
          const r = Game.instantTroopTask(troop);
          if (!r.ok) { if (r.reason === 'yuanbao') showInsufficient(r.cost, '立即完成' + D.TROOPS[troop].name); else toast(r.reason, 'warn'); }
          else toast('已花费 ' + r.cost + ' 元宝', 'good');
          break;
        }
        case 'claim-troop': {
          const r = Game.claimTroopTask(troop);
          if (!r.ok) toast(r.reason, 'warn'); else toast(D.TROOPS[troop].name + ' 已结算', 'good');
          break;
        }
        case 'open-upgrade-panel': openUpgradePanel(); break;
        case 'open-roster':
          if (currentScreen === 'summon') { renderRoster(); } else { renderRoster(); }
          break;
        case 'roster-filter': rosterFilter = actEl.dataset.filter; renderRoster(); break;
        case 'view-general': viewGeneralDetail(id); break;
        case 'detail-starup':
        case 'roster-starup': {
          const g = D.GENERAL_MAP[id];
          const r = Game.starUp(g);
          if (!r.ok) toast(r.reason, 'warn');
          else {
            toast(g.name + ' 突破成功 · ' + r.info.tierName + r.info.stars + '★', 'good');
            closeModal();
            if (currentScreen === 'roster') renderRoster();
            if (currentScreen === 'summon') { /* keep results */ }
            renderCityLive();
          }
          break;
        }
        case 'pull-one': doPull(1); break;
        case 'pull-ten': doPull(10); break;
        case 'reveal-card': {
          const idx = Number(actEl.dataset.resultIndex);
          if (lastReveal && !lastReveal.done && !lastReveal.revealed.has(idx)) {
            revealCard(idx, revealToken, true);
          }
          break;
        }
        case 'reveal-all': revealAllCards(); break;
        case 'recharge-tab': rechargeTab = actEl.dataset.tab; renderRecharge(); break;
        case 'buy-pkg': buyPackage(id); break;
        case 'confirm-buy-pkg': {
          const r = Game.recharge(id);
          closeModal();
          if (r.ok) {
            toast('充值成功，获得 ' + r.amount.total + ' 元宝', 'good');
            renderRecharge();
            updateHUD();
          }
          break;
        }
        case 'buy-card': {
          openModal({
            title: '确认购买永久卡',
            body: `<div style="text-align:center;padding:6px 0">
              <div style="font-family:var(--serif);font-size:22px;color:#a83a32;letter-spacing:3px">山河永久卡</div>
              <div style="margin-top:8px;font-size:13px">价格：<b>¥198</b> · 一次购买永久生效</div>
              <div style="margin-top:8px;font-size:11px;color:#7a5a3a">自动练兵 / 每日免费十连 / 训练时间 -25% / 元宝花费 8 折</div>
              <div style="margin-top:8px;font-size:10px;color:#9a7a54">演示环境，不会产生真实扣款</div>
            </div>`,
            footer: `<button class="btn btn-ghost" data-act="close-modal">取消</button><button class="btn btn-gold" data-act="confirm-buy-card">模拟支付 ¥198</button>`
          });
          break;
        }
        case 'confirm-buy-card': {
          const r = Game.buyPermanentCard();
          closeModal();
          if (r.ok) { toast('永久卡已激活，特权立即生效', 'good'); renderRecharge(); updateHUD(); }
          else toast(r.reason, 'warn');
          break;
        }
        case 'go-recharge':
          closeAllModals();
          rechargeTab = 'yuanbao';
          renderRecharge();
          break;
        case 'siege-select': {
          const n = Number(actEl.dataset.stage);
          const unlocked = Math.min(STAGE_COUNT, Game.state.siege.cleared + 1);
          if (n > unlocked) { toast('请先攻克上一关', 'warn'); break; }
          selectedStage = n;
          renderSiege();
          break;
        }
        case 'start-battle':
          startBattle(Number(actEl.dataset.stage));
          break;
        case 'battle-command': {
          const r = Battle.command(Number(actEl.dataset.key));
          if (r && !r.ok) pushBattleLog(r.msg);
          break;
        }
        case 'battle-skill': {
          const r = Battle.useSkill(Number(actEl.dataset.slot));
          if (r && !r.ok) { pushBattleLog(r.msg); toast(r.msg, 'warn'); }
          break;
        }
        case 'battle-quit':
          Battle.stop();
          closeAllModals();
          closeScreen();
          renderSiege();
          break;
        case 'battle-back-siege':
          closeAllModals();
          closeScreen();
          renderSiege();
          break;
        case 'battle-next-stage': {
          const n = Number(actEl.dataset.stage);
          closeAllModals();
          startBattle(n);
          break;
        }
        case 'battle-to-summon':
          closeAllModals();
          closeScreen();
          renderSummon();
          break;
        case 'go-city':
          closeAllModals();
          closeScreen();
          renderCity(false);
          break;
        case 'go-summon':
          closeAllModals();
          closeScreen();
          renderSummon();
          break;
        case 'save-export':
          SaveSystem.exportFile(Game.state);
          toast('存档已导出为 JSON 文件', 'good');
          break;
        case 'save-import-trigger': {
          const input = $('#save-file-input');
          if (input) input.click();
          break;
        }
        case 'save-reset': {
          openModal({
            title: '重置存档',
            body: `<div style="text-align:center;padding:8px">确定要清空当前存档吗？<br><span style="color:#a83a32;font-size:11px">金币、元宝、武将、兵种、主城、保底进度将全部重置，且不可恢复。</span></div>`,
            footer: `<button class="btn btn-ghost" data-act="close-modal">取消</button><button class="btn btn-red" data-act="confirm-reset">确认重置</button>`
          });
          break;
        }
        case 'confirm-reset': {
          Game.state = SaveSystem.reset();
          SaveSystem.save(Game.state);
          Game.refreshAll();
          closeAllModals();
          closeScreen();
          updateHUD();
          lastPullResults = null;
          lastReveal = null;
          renderCity(false);
          toast('存档已重置', 'good');
          break;
        }
        case 'recharge-from-toast': break;
        default: break;
      }
    });

    document.addEventListener('keydown', e => {
      if (currentScreen !== 'battle' || !Battle.isRunning() || e.repeat) return;
      const k = String(e.key).toLowerCase();
      if (/^[1-2]$/.test(k)) {
        e.preventDefault();
        const r = Battle.command(Number(k));
        if (r && !r.ok) pushBattleLog(r.msg);
      } else if (k === 'q' || k === 'e' || k === 'f') {
        e.preventDefault();
        const slot = k === 'q' ? 0 : k === 'e' ? 1 : 2;
        const r = Battle.useSkill(slot);
        if (r && !r.ok) { pushBattleLog(r.msg); toast(r.msg, 'warn'); }
      }
    });

    document.addEventListener('change', e => {
      if (e.target && e.target.id === 'save-file-input') {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        SaveSystem.importFile(file).then(state => {
          Game.state = state;
          SaveSystem.save(state);
          Game.refreshAll();
          closeAllModals();
          closeScreen();
          lastPullResults = null;
          lastReveal = null;
          lastCitySig = '';
          updateHUD();
          renderCity(false);
          toast('存档导入成功', 'good');
        }).catch(err => toast('导入失败：' + err.message, 'warn'));
        e.target.value = '';
      }
    });

    $('#btn-save').addEventListener('click', openSaveModal);
    $('#btn-help').addEventListener('click', openHelpModal);
    $('#btn-generals').addEventListener('click', () => renderRoster());

    document.querySelectorAll('.building').forEach(b => {
      b.addEventListener('click', () => {
        const action = b.dataset.action;
        hideTutorial();
        if (action === 'city') renderCity(false);
        else if (action === 'summon') renderSummon();
        else if (action === 'recharge') { rechargeTab = 'yuanbao'; renderRecharge(); }
        else if (action === 'siege') renderSiege();
        else if (action === 'drill') openDrill();
      });
    });

    $('#tutorial-go').addEventListener('click', () => { hideTutorial(); renderSummon(); });
    $('#tutorial-skip').addEventListener('click', hideTutorial);

    window.addEventListener('resize', () => { paintScenery(performance.now()); });
  }

  /* ================= 初始化 / 刷新 ================= */
  function tick() {
    if (currentScreen === 'city') renderCityLive();
    if (currentScreen === 'summon') updateSummonLive();
    if (currentScreen === 'recharge') {
      const b = screenEl && screenEl.querySelector('.balance-bar b');
      if (b && rechargeTab === 'yuanbao') b.textContent = Game.state.yuanbao.toLocaleString();
    }
  }

  function refreshOpen() {
    if (!currentScreen) return;
    if (currentScreen === 'city') renderCity(true);
    else if (currentScreen === 'roster') renderRoster();
    else if (currentScreen === 'recharge') renderRecharge();
    else if (currentScreen === 'summon') updateSummonLive();
    else if (currentScreen === 'siege') renderSiege();
  }

  function debugOpen(name) {
    if (name === 'city') renderCity(false);
    else if (name === 'summon') renderSummon();
    else if (name === 'recharge') { rechargeTab = 'yuanbao'; renderRecharge(); }
    else if (name === 'siege') renderSiege();
    else if (name === 'roster') renderRoster();
  }

  function init() {
    bindEvents();
    updateHUD();
    paintScenery(performance.now());
    cancelAnimationFrame(sceneryRaf);
    sceneryRaf = requestAnimationFrame(animateScenery);
    setInterval(() => {
      const changed = Game.autoTick();
      tick();
    }, 500);
    Game.on('change', () => { updateHUD(); refreshOpen(); });
    showTutorial();
  }

  window.UI = { init, toast, updateHUD, showInsufficient, tick, openModal, closeModal, paintScenery, debugOpen };
