"use strict";
  var ULT_DEFS = {
    p_std:      { name: '午时已到', cd: 20, desc: '锁定最多20个怪，1.5s后秒杀；Boss受30%最大生命伤害' },
    p_auto:     { name: '倾泻',     cd: 14, desc: '4s自动瞄准疯狂射击，射速×3' },
    p_long:     { name: '散裂弹',   cd: 14, desc: '命中后分裂20发子弹攻击周围敌人' },
    s_double:   { name: '破门冲击', cd: 14, desc: '前方锥形冲击波，高伤并强击退' },
    s_auto:     { name: '弹幕风暴', cd: 14, desc: '1.5s全向360°持续喷散' },
    s_dragon:   { name: '流星火雨', cd: 20, desc: '5个目标流星火雨，2倍伤害并留下6s火海' },
    m_std:      { name: '过载',     cd: 20, desc: '5s无限弹/不升温/射速×2.5，受伤+20%' },
    m_dual:     { name: '双子风暴', cd: 20, desc: '8s双管同时开火，移速+20%' },
    m_ricochet: { name: '弹幕台球', cd: 20, desc: '弹射20次，每次伤害+10%，同一目标最多2次' },
    r_bolt:     { name: '策反',     cd: 20, desc: '最多10个敌人变为友军10s，到时自爆；Boss受20%最大生命伤害' },
    r_laser:    { name: '轨道激光', cd: 24, desc: '3s可转向贯穿激光（加粗5倍）' },
    r_rocket:   { name: '地毯轰炸', cd: 26, desc: '8个目标空袭爆炸，自身免疫自伤' }
  };

  var skillBanner = null;
  function showSkillBanner(name){
    skillBanner = { text: name, t: 1.7, max: 1.7 };
  }

  function ultAliveEnemies(){
    var a = [];
    for (var i = 0; i < enemies.length; i++){
      var e = enemies[i];
      if (!e.dead && !e.ally) a.push(e);
    }
    return a;
  }
  function ultTargets(n, excludeBoss){
    var pool = ultAliveEnemies();
    if (excludeBoss){
      var t = [];
      for (var i = 0; i < pool.length; i++) if (!pool[i].boss) t.push(pool[i]);
      pool = t;
    }
    var out = [];
    while (out.length < n && pool.length){
      var k = rnd(pool.length);
      out.push(pool.splice(k, 1)[0]);
    }
    return out;
  }
  function ultTargetsByHp(n){
    var pool = ultAliveEnemies();
    pool.sort(function(a, b){ return b.hp - a.hp; });
    return pool.slice(0, n);
  }
  function ultNearestEnemy(x, y, skip){
    var best = null, bd = 1e9;
    for (var i = 0; i < enemies.length; i++){
      var e = enemies[i];
      if (e.dead || e.ally || e === skip) continue;
      var d = dist(x, y, e.px, e.py - 18);
      if (d < bd){ bd = d; best = e; }
    }
    return best;
  }
  function ultNearestEnemyAngle(x, y){
    var e = ultNearestEnemy(x, y, null);
    if (!e) return aimAngle(false);
    return angTo(x, y, e.px, e.py - 18);
  }
  function prismTargetBonus(){ return rlv('prism'); }
  function prismDurBonus(){ return [0, 0.5, 0.8, 1.2][rlv('prism')]; }

  function angDiff(a, b){
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  }

  function tryUltimate(){
    if (!running || gameOver || !player) return;
    var slot = player.idx;
    if ((player.wlv[slot] || 1) < 5) return;
    if ((player.ultCd[slot] || 0) > 0){
      addText(player.px, player.py - 72, '技能冷却中', '#8ec5ff', 1.0, 18, true);
      return;
    }
    var id = player.slots[slot];
    var wp = WEAPONS[id];
    var def = ULT_DEFS[id];
    if (!def) return;
    player.ultCd[slot] = def.cd;
    showSkillBanner(def.name);
    player.ultData = null;
    addText(player.px, player.py - 84, def.name + '！', '#ffe08a', 1.6, 22);
    shake = Math.max(shake, 6);
    if (id === 'p_std'){
      player.ultData = { kind: 'noon', t: 1.5, targets: ultTargetsByHp(20 + prismTargetBonus()) };
    } else if (id === 'p_auto'){
      player.sprayT = 4 + prismDurBonus(); player.nextFire = 0; player.reloadT = 0;
    } else if (id === 'p_long'){
      player.ultScatterPending = true; player.nextFire = 0; fire(true);
      player.ultScatterPending = false;
    } else if (id === 's_double'){
      var base = aimAngle(false);
      var dmg = wp.dmg * dmgMul() * 8;
      for (var i = 0; i < enemies.length; i++){
        var e = enemies[i];
        if (e.dead || e.ally) continue;
        var a = angTo(player.px, player.py - 24, e.px, e.py - 18);
        if (dist(player.px, player.py - 24, e.px, e.py - 18) < 560 && angDiff(a, base) < 0.55){
          hitEnemy(e, dmg, a, false, true);
          e.kx += Math.cos(a) * 460;
          e.ky += Math.sin(a) * 460;
        }
      }
      for (var k = 1; k <= 4; k++){
        addEffect({ type: 'explosion', x: player.px + Math.cos(base) * k * 110, y: player.py - 24 + Math.sin(base) * k * 110, r: 80, life: 0.4, max: 0.4 });
      }
      shake = Math.max(shake, 18);
    } else if (id === 's_auto'){
      player.stormT = 1.5 + prismDurBonus(); player.nextFire = 0; player.reloadT = 0;
    } else if (id === 's_dragon'){
      player.ultData = { kind: 'meteor', t: 0.8, targets: ultTargets(5 + prismTargetBonus(), true) };
    } else if (id === 'm_std'){
      player.overloadT = 5 + prismDurBonus(); player.heatLock = 0;
    } else if (id === 'm_dual'){
      player.twinT = 8 + prismDurBonus();
    } else if (id === 'm_ricochet'){
      player.ultChainPending = true; player.nextFire = 0; fire(true);
      player.ultChainPending = false;
    } else if (id === 'r_bolt'){
      for (var bi = 0; bi < enemies.length; bi++){
        var be = enemies[bi];
        if (!be.dead && !be.ally && be.boss){
          addFx(be.px, be.py - 18, '#ff8bd6', 24);
          hitEnemy(be, be.maxHp * 0.2, 0, false, true, true);
        }
      }
      var raw = ultTargets(10 + prismTargetBonus(), true), list = [];
      for (var q = 0; q < raw.length; q++) if (!raw[q].elite && !raw[q].boss) list.push(raw[q]);
      for (var j = 0; j < list.length; j++){
        var al = list[j];
        al.ally = true;
        al.maxHp = Math.round(player.maxHp * 2);
        al.hp = al.maxHp;
        al.r = Math.round(al.r * 1.3);
        al.speed = 394;
        al.invT = 0;
        al.shootT = 0.4 + Math.random() * 0.4;
        al.markStacks = 0;
        al.allyT = 10;
        addFx(al.px, al.py - 18, '#ffe08a', 16);
      }
      var cr = roomAtTile(Math.floor(player.px / TILE), Math.floor(player.py / TILE));
      if (cr >= 0) checkRoomClear(cr);
    } else if (id === 'r_laser'){
      player.laserUltT = 3 + prismDurBonus(); player.laserUltMax = player.laserUltT; player.laserUltTick = 0; player.laserLock = 0;
    } else if (id === 'r_rocket'){
      player.ultData = { kind: 'carpet', t: 0.8, targets: ultTargets(8 + prismTargetBonus(), true) };
    }
    syncHud();
  }

  function updateUltimates(dt){
    if (!player) return;
    if (skillBanner){ skillBanner.t -= dt; if (skillBanner.t <= 0) skillBanner = null; }
    for (var i = 0; i < player.ultCd.length; i++) if (player.ultCd[i] > 0) player.ultCd[i] = Math.max(0, player.ultCd[i] - dt);
    if (player.overloadT > 0) player.overloadT = Math.max(0, player.overloadT - dt);
    if (player.twinT > 0) player.twinT = Math.max(0, player.twinT - dt);
    if (player.sprayT > 0){ player.sprayT = Math.max(0, player.sprayT - dt); fire(true); }
    if (player.stormT > 0){ player.stormT = Math.max(0, player.stormT - dt); fire(true); }
    if (player.laserUltT > 0){
      player.laserUltT = Math.max(0, player.laserUltT - dt);
      player.laserUltTick -= dt;
      if (player.laserUltTick <= 0){
        player.laserUltTick = 0.09;
        var a = aimAngle(false);
        var ramp = (1 + 0.25 * Math.min(2, Math.floor(player.laserUltMax - player.laserUltT))) / 1.5;
        fireLaser(WEAPONS.r_laser, a, player.px + Math.cos(a) * 18, player.py - 24 + Math.sin(a) * 18, 5, ramp);
      }
    }
    // 友军 AI
    for (var ai = 0; ai < enemies.length; ai++){
      var ae = enemies[ai];
      if (ae.dead || !ae.ally) continue;
      updateAlly(ae, dt);
    }
    var ud = player.ultData;
    if (!ud) return;
    ud.t -= dt;
    if (ud.t > 0) return;
    if (ud.kind === 'noon'){
      for (var n = 0; n < ud.targets.length; n++){
        var te = ud.targets[n];
        if (te && !te.dead){
          addFx(te.px, te.py - 18, '#ffe066', 20);
          if (te.boss) hitEnemy(te, te.maxHp * 0.3, 0, false, true, true);
          else hitEnemy(te, te.hp + te.maxHp * 3 + 9999, 0, false, true, true);
        }
      }
      shake = Math.max(shake, 14);
    } else if (ud.kind === 'meteor'){
      for (var mi = 0; mi < ud.targets.length; mi++){
        var mt = ud.targets[mi];
        if (!mt || mt.dead) continue;
        explodeAt(mt.px, mt.py - 18, 105, WEAPONS.s_dragon.dmg * 2 * dmgMul(), 0);
        addEffect({ type: 'fire', x: mt.px, y: mt.py, r: 72, life: 6, max: 6, tick: 0, dps: 8 });
      }
      shake = Math.max(shake, 12);
    } else if (ud.kind === 'carpet'){
      for (var ci = 0; ci < ud.targets.length; ci++){
        var ct = ud.targets[ci];
        if (!ct || ct.dead) continue;
        explodeAt(ct.px, ct.py - 18, WEAPONS.r_rocket.blast, WEAPONS.r_rocket.rocket * 2, 0);
      }
      shake = Math.max(shake, 16);
    }
    player.ultData = null;
  }

  function updateAlly(e, dt){
    if (e.invT > 0) e.invT = Math.max(0, e.invT - dt);
    if (e.allyT > 0){
      e.allyT -= dt;
      if (e.allyT <= 0){
        e.ally = false; e.allyT = 0; e.dead = true;
        addFx(e.px, e.py - 18, '#e8be55', 18);
        addText(e.px, e.py - 42, '策反结束', '#e8be55', 0.9);
        checkRoomClear(e.room);
        checkFloorClear();
        syncHud();
        return;
      }
    }
    e.shootT -= dt;
    var tgt = null, bd = 1e9;
    for (var i = 0; i < enemies.length; i++){
      var o = enemies[i];
      if (o.dead || o.ally) continue;
      var d = dist(e.px, e.py - 18, o.px, o.py - 18);
      if (d < bd){ bd = d; tgt = o; }
    }
    if (!tgt) return;
    if (bd > 120){
      var a = angTo(e.px, e.py - 18, tgt.px, tgt.py - 18);
      moveWithWalls(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt, e.r);
    }
    if (e.shootT <= 0){
      var wp = WEAPONS[player.slots[player.idx]] || WEAPONS.p_std;
      var slot = player.idx;
      var lvm = 1 + (wp.cls === '手枪' || wp.cls === '冲锋枪' ? 0.30 : 0.15) * ((player.wlv[slot] || 1) - 1);
      e.shootT = Math.max(0.16, wp.rate || 0.4) * 2 * (0.92 + Math.random() * 0.16);
      var aa = angTo(e.px, e.py - 18, tgt.px, tgt.py - 18);
      bullets.push({ x: e.px + Math.cos(aa) * 16, y: e.py - 18 + Math.sin(aa) * 16,
        vx: Math.cos(aa) * 960, vy: Math.sin(aa) * 960, dmg: wp.dmg * dmgMul() * lvm,
        life: 1.4, maxLife: 1.4, color: '#ffe08a', size: 5, pierce: 1, foe: false, allyShot: true, hit: [] });
    }
  }

  function damageAlly(a, dmg){
    if (a.invT > 0) return;
    a.invT = 0.45;
    var real = dmg * 0.7;
    a.hp -= real;
    a.hitT = 0.12;
    addText(a.px, a.py - 42, '-' + Math.round(real), '#ff8b9a', 0.6);
    if (a.hp <= 0){
      a.dead = true;
      addFx(a.px, a.py - 18, '#e8be55', 18);
      checkRoomClear(a.room);
      checkFloorClear();
      syncHud();
    }
  }

  function pickThreat(e){
    var bestX = player.px, bestY = player.py - 24, bestObj = null;
    var bd = dist(e.px, e.py - 18, player.px, player.py - 24);
    for (var i = 0; i < enemies.length; i++){
      var o = enemies[i];
      if (o.dead || !o.ally) continue;
      var d = dist(e.px, e.py - 18, o.px, o.py - 18);
      if (d < bd){ bd = d; bestX = o.px; bestY = o.py - 18; bestObj = o; }
    }
    return { x: bestX, y: bestY, ally: bestObj };
  }

  function drawSkillBanner(){
    if (!skillBanner) return;
    var b = skillBanner;
    var p = 1 - b.t / b.max;
    var alpha = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : Math.min(1, p / 0.10);
    var scale;
    if (p < 0.16) scale = 0.55 + (p / 0.16) * 0.62;
    else if (p < 0.26) scale = 1.17 - ((p - 0.16) / 0.10) * 0.17;
    else scale = 1;
    var cy = H / 2 - 46;
    ctx.save();
    ctx.translate(W / 2, cy);
    // 背后放射速度线
    ctx.globalAlpha = alpha * 0.6;
    ctx.lineCap = 'round';
    for (var i = 0; i < 28; i++){
      var a = i * Math.PI * 2 / 28 + time * 0.5;
      var r0 = 120 + (i % 3) * 16;
      var r1 = r0 + 90 + Math.sin(time * 9 + i) * 30;
      ctx.strokeStyle = (i % 2 ? 'rgba(255,80,90,.55)' : 'rgba(255,220,120,.45)');
      ctx.lineWidth = 3 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    // 中心红色冲击光
    ctx.globalAlpha = alpha * 0.35;
    var rg = ctx.createRadialGradient(0, 0, 10, 0, 0, 320);
    rg.addColorStop(0, 'rgba(255,245,200,.9)');
    rg.addColorStop(0.4, 'rgba(255,90,70,.35)');
    rg.addColorStop(1, 'rgba(140,0,20,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(0, 0, 320, 0, Math.PI * 2); ctx.fill();

    ctx.globalAlpha = alpha;
    ctx.rotate(-0.075);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 上方小字
    ctx.font = 'bold 22px "Impact", "Arial Black", "Microsoft YaHei", sans-serif';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#120a18'; ctx.lineWidth = 7;
    ctx.strokeText('— 必 杀 技 —', 0, -68);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillText('— 必 杀 技 —', 0, -68);

    // 主标题
    ctx.font = 'bold 92px "Impact", "Arial Black", "Microsoft YaHei", sans-serif';
    var tw = ctx.measureText(b.text).width;
    if (tw > W * 0.80){ var fit = (W * 0.80) / tw; ctx.scale(fit, fit); }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0a0612'; ctx.lineWidth = 20;
    ctx.strokeText(b.text, 0, 0);
    ctx.strokeStyle = '#8a1020'; ctx.lineWidth = 13;
    ctx.strokeText(b.text, 0, 0);
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 5;
    ctx.strokeText(b.text, 0, 0);
    var tg = ctx.createLinearGradient(0, -48, 0, 48);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.5, '#fff3c0');
    tg.addColorStop(1, '#ffb43a');
    ctx.fillStyle = tg;
    ctx.fillText(b.text, 0, 0);

    // 两道斜切高光
    ctx.globalAlpha = alpha * 0.5;
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.save();
    ctx.transform(1, 0, -0.35, 1, 0, 0);
    ctx.fillRect(-tw / 2 - 20, -14, tw + 40, 4);
    ctx.fillRect(-tw / 2 - 20, 10, tw + 40, 3);
    ctx.restore();

    ctx.restore();
  }

  function drawUltimates(){
    var ud = player && player.ultData;
    if (!ud || ud.kind !== 'noon') return;
    var prog = 1 - Math.max(0, ud.t) / 1.5;
    for (var i = 0; i < ud.targets.length; i++){
      var e = ud.targets[i];
      if (!e || e.dead) continue;
      var x = Math.round(e.px - camX), y = Math.round(e.py - camY - 24);
      var s = 34 - prog * 22;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 3);
      ctx.strokeStyle = 'rgba(255,80,90,' + (0.55 + 0.35 * prog) + ')';
      ctx.lineWidth = 2.5;
      for (var k = 0; k < 4; k++){
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(s, -s * 0.35); ctx.lineTo(s, -s); ctx.lineTo(s * 0.35, -s);
        ctx.stroke();
      }
      ctx.rotate(-time * 3);
      ctx.strokeStyle = 'rgba(255,230,160,.9)';
      ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }
