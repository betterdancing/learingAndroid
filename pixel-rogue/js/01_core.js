"use strict";
  var FW = 72, FH = 72;
  var TILE = 48, MW = 112, MH = 84, W = 960, H = 640;
  var MAXFLOOR = 8;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  var SHEET = new Image();
  var sheetReady = false;

  var map, rooms, enemies, bullets, items, fx, texts, stairs, effects;
  var player = null;
  var camX = 0, camY = 0;
  var floorNo = 1, gold = 0, time = 0, last = 0, shake = 0;
  var combo = 0, comboT = 0, hitstop = 0, floorCleared = false;
  var doorBlocked = null, portalOpen = false, bossRoomIndex = -1, shopRoomIndex = -1;
  var explored = null, minimapOpen = false, pendingReplace = null, choosingWeapon = false;
  var running = false, gameOver = false, won = false;
  var keys = {};
  var mouse = { x: W / 2, y: H / 2, down: false };

  function rnd(n){ return Math.floor(Math.random() * n); }
  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t){ return a + (b - a) * t; }
  function dist(ax, ay, bx, by){ var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
  function angTo(ax, ay, bx, by){ return Math.atan2(by - ay, bx - ax); }

  function h2(x, y){
    var n = ((x * 374761393) + (y * 668265263)) & 0x7fffffff;
    n = ((n ^ (n >> 13)) * 1274126177) & 0x7fffffff;
    return (((n ^ (n >> 16)) & 0xffff) / 65535);
  }

  // ---------------- 地图 ----------------
  function solidAt(tx, ty){
    if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return true;
    if (doorBlocked && doorBlocked[ty] && doorBlocked[ty][tx]) return true;
    return map[ty][tx] !== 1;
  }
  function circleWall(x, y, r){
    var x0 = Math.floor((x - r) / TILE), x1 = Math.floor((x + r) / TILE);
    var y0 = Math.floor((y - r) / TILE), y1 = Math.floor((y + r) / TILE);
    for (var ty = y0; ty <= y1; ty++){
      for (var tx = x0; tx <= x1; tx++){
        if (!solidAt(tx, ty)) continue;
        var cx = clamp(x, tx * TILE, tx * TILE + TILE);
        var cy = clamp(y, ty * TILE, ty * TILE + TILE);
        var dx = x - cx, dy = y - cy;
        if (dx * dx + dy * dy < r * r) return true;
      }
    }
    return false;
  }

  function carveRoom(r){
    for (var yy = r.y; yy < r.y + r.h; yy++)
      for (var xx = r.x; xx < r.x + r.w; xx++) map[yy][xx] = 1;
  }
  function carveH(x1, x2, y){
    var a = Math.min(x1, x2), b = Math.max(x1, x2);
    for (var x = a; x <= b; x++)
      for (var d = -1; d <= 1; d++) if (y + d >= 0 && y + d < MH && x >= 0 && x < MW) map[y + d][x] = 1;
  }
  function carveV(y1, y2, x){
    var a = Math.min(y1, y2), b = Math.max(y1, y2);
    for (var y = a; y <= b; y++)
      for (var d = -1; d <= 1; d++) if (x + d >= 0 && x + d < MW && y >= 0 && y < MH) map[y][x + d] = 1;
  }
  function connect(a, b){
    if (rnd(2)){
      carveH(a.cx, b.cx, a.cy);
      carveV(a.cy, b.cy, b.cx);
    } else {
      carveV(a.cy, b.cy, a.cx);
      carveH(a.cx, b.cx, b.cy);
    }
  }

  function genLevel(){
    map = [];
    for (var y = 0; y < MH; y++){
      var row = [];
      for (var x = 0; x < MW; x++) row.push(0);
      map.push(row);
    }

    rooms = [];
    for (var i = 0; i < 260 && rooms.length < 10; i++){
      var w = 18 + rnd(8), h = 14 + rnd(7);
      var rx = 2 + rnd(MW - w - 4), ry = 2 + rnd(MH - h - 4);
      var ok = true;
      for (var j = 0; j < rooms.length; j++){
        var o = rooms[j];
        if (rx < o.x + o.w + 3 && rx + w + 3 > o.x && ry < o.y + o.h + 3 && ry + h + 3 > o.y){ ok = false; break; }
      }
      if (!ok) continue;
      var room = { x: rx, y: ry, w: w, h: h, cx: rx + (w >> 1), cy: ry + (h >> 1) };
      rooms.push(room);
      carveRoom(room);
      if (rooms.length > 1) connect(rooms[rooms.length - 2], room);
    }
    if (rooms.length < 2){
      var f = { x: 3, y: 3, w: 14, h: 10, cx: 10, cy: 8 };
      rooms = [f];
      carveRoom(f);
    }
    // 额外环路，避免只有一条走廊
    for (var k = 1; k < rooms.length; k++){
      if (Math.random() < 0.45 && k + 1 < rooms.length) connect(rooms[k], rooms[rnd(rooms.length)]);
    }

    var lastRoom = rooms[rooms.length - 1];
    stairs = { x: lastRoom.cx * TILE + TILE / 2, y: lastRoom.cy * TILE + TILE / 2 };

    var first = rooms[0];
    player.px = first.cx * TILE + TILE / 2;
    player.py = first.cy * TILE + TILE / 2;
    player.dir = 'down';
    player.invT = 0;
    player.attackAnim = 0;
    player.nextFire = 0;
    player.kx = 0; player.ky = 0;

    enemies = [];
    bullets = [];
    portalOpen = false;
    for (var ri0 = 0; ri0 < rooms.length; ri0++){
      var rm = rooms[ri0];
      rm.cleared = false; rm.entered = false; rm.locked = false;
      rm.enemyTotal = 0; rm.isShop = false; rm.doors = [];
    }
    rooms[0].entered = true;
    rooms[0].cleared = true;

    shopRoomIndex = rooms.length >= 3 ? 1 + rnd(rooms.length - 2) : -1;
    if (shopRoomIndex >= 0){ rooms[shopRoomIndex].isShop = true; rooms[shopRoomIndex].cleared = true; }

    var spawnIdx = [];
    for (var si = 1; si < rooms.length; si++) if (si !== shopRoomIndex) spawnIdx.push(si);
    if (!spawnIdx.length) spawnIdx.push(rooms.length - 1);

    var count = Math.min(300, Math.floor(140 + floorNo * 26));
    for (var n = 0; n < count; n++){
      var idx = spawnIdx[rnd(spawnIdx.length)];
      var rr = rooms[idx];
      var ex = (rr.x + 1 + rnd(Math.max(1, rr.w - 2))) * TILE + TILE / 2;
      var ey = (rr.y + 1 + rnd(Math.max(1, rr.h - 2))) * TILE + TILE / 2;
      spawnEnemy(pickEnemyType(), ex, ey, false, idx);
      rr.enemyTotal++;
    }

    // 每层至少一只精英怪
    var eliteCount = 1 + (floorNo >= 5 && Math.random() < 0.5 ? 1 : 0);
    for (var ei = 0; ei < eliteCount; ei++){
      var eidx = spawnIdx[rnd(spawnIdx.length)];
      var er = rooms[eidx];
      var exx = (er.x + 2 + rnd(Math.max(1, er.w - 4))) * TILE + TILE / 2;
      var eyy = (er.y + 2 + rnd(Math.max(1, er.h - 4))) * TILE + TILE / 2;
      var etype = floorNo >= 4 ? ['brute', 'skel', 'mage', 'bat'][rnd(4)] : (floorNo >= 3 ? ['slime', 'bat', 'skel', 'mage'][rnd(4)] : (floorNo >= 2 ? ['slime', 'bat', 'skel'][rnd(3)] : ['slime', 'bat'][rnd(2)]));
      spawnEnemy(etype, exx, eyy, true, eidx);
      er.enemyTotal++;
    }

    // Boss 房 = 最后一间，击杀后开启传送门
    bossRoomIndex = rooms.length - 1;
    var br = rooms[bossRoomIndex];
    spawnEnemy('boss', br.cx * TILE + TILE / 2, (br.cy - 2) * TILE + TILE / 2, false, bossRoomIndex);
    br.enemyTotal++;

    items = [];
    for (var ri = 0; ri < rooms.length; ri++){
      if (ri === shopRoomIndex) continue;
      var q = rooms[ri];
      var cn = 2 + rnd(3);
      for (var c = 0; c < cn; c++){
        items.push({
          x: (q.x + 1 + rnd(Math.max(1, q.w - 2))) * TILE + TILE / 2,
          y: (q.y + 1 + rnd(Math.max(1, q.h - 2))) * TILE + TILE / 2,
          type: 'coin', seed: Math.random() * 10, bob: Math.random() * 6
        });
      }
      if (Math.random() < 0.30){
        items.push({
          x: (q.x + 1 + rnd(Math.max(1, q.w - 2))) * TILE + TILE / 2,
          y: (q.y + 1 + rnd(Math.max(1, q.h - 2))) * TILE + TILE / 2,
          type: 'potion', seed: Math.random() * 10, bob: Math.random() * 6
        });
      }
    }

    if (shopRoomIndex >= 0){
      var sr = rooms[shopRoomIndex];
      var shopDefs = [
        { kind: 'heal', price: 20 },
        { kind: 'weapon', price: 40, gun: WEAPON_KEYS[rnd(WEAPON_KEYS.length)] },
        { kind: 'upgrade', price: 55 },
        { kind: 'relic', price: 100 }
      ];
      for (var sj = 0; sj < shopDefs.length; sj++){
        var sd = shopDefs[sj];
        items.push({
          type: 'shop', x: (sr.cx - 3 + sj * 2) * TILE + TILE / 2,
          y: sr.cy * TILE + TILE / 2, price: sd.price,
          payload: sd, seed: Math.random() * 10, bob: Math.random() * 6
        });
      }
    }

    buildRoomDoors();

    fx = [];
    effects = [];
    texts = [];
    shake = 0;
    floorCleared = false;
    explored = [];
    for (var ey2 = 0; ey2 < MH; ey2++){
      var erow = [];
      for (var ex2 = 0; ex2 < MW; ex2++) erow.push(false);
      explored.push(erow);
    }
    for (var ry2 = rooms[0].y; ry2 < rooms[0].y + rooms[0].h; ry2++)
      for (var rx2 = rooms[0].x; rx2 < rooms[0].x + rooms[0].w; rx2++) explored[ry2][rx2] = true;
    markExplored();
    camX = clamp(player.px - W / 2, 0, MW * TILE - W);
    camY = clamp(player.py - H / 2, 0, MH * TILE - H);
  }

  function pickEnemyType(){
    var roll = Math.random(), type = 'slime';
    if (floorNo >= 4 && roll < 0.15) type = 'brute';
    else if (floorNo >= 2 && roll < 0.52) type = 'bat';
    else if (floorNo >= 3 && roll < 0.76) type = 'skel';
    else if (floorNo >= 3 && roll < 0.90) type = 'mage';
    return type;
  }

  function buildRoomDoors(){
    doorBlocked = [];
    for (var y = 0; y < MH; y++){
      var row = [];
      for (var x = 0; x < MW; x++) row.push(false);
      doorBlocked.push(row);
    }
    for (var i = 0; i < rooms.length; i++){
      var r = rooms[i];
      r.doors = [];
      for (var x = r.x; x < r.x + r.w; x++){
        addDoorTile(r, x, r.y, 0, -1);
        addDoorTile(r, x, r.y + r.h - 1, 0, 1);
      }
      for (var y2 = r.y; y2 < r.y + r.h; y2++){
        addDoorTile(r, r.x, y2, -1, 0);
        addDoorTile(r, r.x + r.w - 1, y2, 1, 0);
      }
    }
  }
  function addDoorTile(r, x, y, dx, dy){
    if (x < 0 || y < 0 || x >= MW || y >= MH || r.isShop) return;
    if (map[y][x] !== 1) return;
    var ox = x + dx, oy = y + dy;
    if (ox >= r.x && ox < r.x + r.w && oy >= r.y && oy < r.y + r.h) return;
    if (ox < 0 || oy < 0 || ox >= MW || oy >= MH || map[oy][ox] !== 1) return;
    for (var i = 0; i < r.doors.length; i++) if (r.doors[i].x === x && r.doors[i].y === y) return;
    r.doors.push({ x: x, y: y });
  }
  function lockRoom(idx){
    var r = rooms[idx];
    if (!r || r.locked) return;
    r.locked = true;
    r.waveT = 4.5;
    r.waves = 0;
    var nearD = 1e9, ndx = 0, ndy = 0;
    for (var n = 0; n < r.doors.length; n++){
      var dtx = r.doors[n].x * TILE + TILE / 2;
      var dty = r.doors[n].y * TILE + TILE / 2;
      var dd = dist(player.px, player.py, dtx, dty);
      if (dd < nearD){ nearD = dd; ndx = dtx; ndy = dty; }
    }
    if (nearD < 78){
      var rcx = (r.x + r.w / 2) * TILE, rcy = (r.y + r.h / 2) * TILE;
      var pa = angTo(ndx, ndy, rcx, rcy);
      var push = 82 - nearD;
      player.px += Math.cos(pa) * push;
      player.py += Math.sin(pa) * push;
    }
    for (var i = 0; i < r.doors.length; i++) doorBlocked[r.doors[i].y][r.doors[i].x] = true;
    shake = Math.max(shake, 5);
    addText(player.px, player.py - 76, '房门封锁！', '#ff8b9a', 1.1);
  }
  function unlockRoom(idx){
    var r = rooms[idx];
    if (!r) return;
    r.locked = false;
    for (var i = 0; i < r.doors.length; i++) doorBlocked[r.doors[i].y][r.doors[i].x] = false;
  }
  function roomHasAlive(idx){
    for (var i = 0; i < enemies.length; i++) if (enemies[i].room === idx && !enemies[i].dead) return true;
    return false;
  }
  function markExplored(){
    if (!explored || !player) return;
    var cx = Math.floor(player.px / TILE), cy = Math.floor(player.py / TILE);
    var rad = 7;
    for (var dy = -rad; dy <= rad; dy++){
      for (var dx = -rad; dx <= rad; dx++){
        if (dx * dx + dy * dy > rad * rad) continue;
        var tx = cx + dx, ty = cy + dy;
        if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) continue;
        if (map[ty][tx] === 1) explored[ty][tx] = true;
      }
    }
  }
  function enterRoom(idx){
    var r = rooms[idx];
    if (!r || r.entered) return;
    r.entered = true;
    if (explored){
      for (var ry = r.y; ry < r.y + r.h; ry++)
        for (var rx = r.x; rx < r.x + r.w; rx++) explored[ry][rx] = true;
    }
    if (r.isShop){ addText(player.px, player.py - 74, '商店：靠近按 E 购买', '#e8be55', 1.6); return; }
    if (roomHasAlive(idx)) lockRoom(idx);
    else r.cleared = true;
  }
  function roomAtTile(tx, ty){
    for (var i = 0; i < rooms.length; i++){
      var r = rooms[i];
      if (tx > r.x && tx < r.x + r.w - 1 && ty > r.y && ty < r.y + r.h - 1) return i;
    }
    return -1;
  }
  function roomDropPos(r){
    for (var t = 0; t < 24; t++){
      var tx = r.x + 1 + rnd(Math.max(1, r.w - 2));
      var ty = r.y + 1 + rnd(Math.max(1, r.h - 2));
      var x = tx * TILE + TILE / 2, y = ty * TILE + TILE / 2;
      if (dist(x, y, player.px, player.py) > 80) return { x: x, y: y };
    }
    return { x: (r.x + r.w / 2) * TILE + TILE / 2, y: (r.y + r.h / 2) * TILE + TILE / 2 };
  }
  function checkRoomClear(idx){
    if (idx < 0 || !rooms[idx] || rooms[idx].cleared) return;
    if (roomHasAlive(idx)) return;
    var r = rooms[idx];
    r.cleared = true;
    unlockRoom(idx);
    var g = gainGold(8 + floorNo * 2);
    player.hp = Math.min(player.maxHp, player.hp + 5);
    addText(player.px, player.py - 82, '房间清空 +' + g + ' 金币', '#e8be55', 1.4);
    var dpos = roomDropPos(r);
    items.push({ x: dpos.x, y: dpos.y, type: 'weapon', gun: WEAPON_KEYS[rnd(WEAPON_KEYS.length)], seed: Math.random() * 10, bob: Math.random() * 6 });
    if (Math.random() < 0.30){
      var dpos2 = roomDropPos(r);
      items.push({ x: dpos2.x, y: dpos2.y, type: 'weapon', gun: WEAPON_KEYS[rnd(WEAPON_KEYS.length)], seed: Math.random() * 10, bob: Math.random() * 6 });
    }
    if (Math.random() < 0.40){
      var dpos3 = roomDropPos(r);
      items.push({ x: dpos3.x, y: dpos3.y, type: 'potion', seed: Math.random() * 10, bob: Math.random() * 6 });
    }
    addText(player.px, player.py - 62, '武器已掉落', '#9fe8ff', 1.4);
    if (idx === bossRoomIndex){
      portalOpen = true;
      addText(player.px, player.py - 42, '传送门开启！', '#8ec5ff', 1.8);
    }
    syncHud();
  }

  function spawnEnemy(type, x, y, elite, roomIdx){
    var base = {
      slime:  { hp: 16, speed: 58,  dmg: 9,  r: 16 },
      bat:    { hp: 9,  speed: 132, dmg: 7,  r: 14 },
      skel:   { hp: 21, speed: 72,  dmg: 10, r: 15 },
      mage:   { hp: 18, speed: 62,  dmg: 8,  r: 15 },
      brute:  { hp: 66, speed: 46,  dmg: 16, r: 24 },
      boss:   { hp: 520, speed: 50, dmg: 24, r: 34 }
    }[type];
    var isBoss = type === 'boss';
    var mul = 1 + (floorNo - 1) * (isBoss ? 0.40 : 0.28);
    var hp = Math.round(base.hp * mul);
    var dmg = Math.round(base.dmg * (1 + (floorNo - 1) * (isBoss ? 0.10 : 0.12)));
    var r = base.r, spd = base.speed;
    if (spd < 120) spd = spd + Math.round(spd * 0.75);
    if (elite){
      hp = Math.round(hp * 4.2);
      dmg = Math.round(dmg * 1.35);
      r = Math.round(r * 1.3);
      spd = Math.round(spd * 0.95);
    }
    enemies.push({
      type: type, px: x, py: y, r: r, elite: !!elite, boss: isBoss, room: roomIdx,
      hp: hp, maxHp: hp, speed: spd, dmg: dmg,
      hitT: 0, shootT: 0.8 + Math.random(), seed: Math.random() * 10,
      kx: 0, ky: 0, dead: false, slowT: 0, slowMul: 1,
      burnT: 0, burnDps: 0, burnTick: 0,
      poisonStacks: 0, poisonT: 0, poisonTick: 0
    });
  }

  function spawnReinforcements(idx, n){
    var r = rooms[idx];
    if (!r || !r.entered || r.cleared) return;
    for (var s = 0; s < n; s++){
      var x = 0, y = 0, ok = false;
      for (var t = 0; t < 20; t++){
        var tx = r.x + 1 + rnd(Math.max(1, r.w - 2));
        var ty = r.y + 1 + rnd(Math.max(1, r.h - 2));
        x = tx * TILE + TILE / 2;
        y = ty * TILE + TILE / 2;
        if (dist(x, y, player.px, player.py) > 150 && !circleWall(x, y, 16)){ ok = true; break; }
      }
      if (!ok) continue;
      spawnEnemy(pickEnemyType(), x, y, false, idx);
      r.enemyTotal++;
      addFx(x, y - 16, '#ff6b6b', 10);
    }
  }

  // ---------------- 武器 ----------------
  var WEAPONS = {
    p_std:      { name: '老伙计',   cls: '手枪', dmg: 22, rate: 0.22, speed: 900,  spread: 0.030, pellets: 1, color: '#ffe08a', size: 5, life: 1.0, pierce: 0, shake: 3, critBonus: 0.12, desc: '制式点射·暴击率+12%' },
    p_revolver: { name: '审判',     cls: '手枪', dmg: 52, rate: 0.45, speed: 1000, spread: 0.020, pellets: 1, color: '#ffd27a', size: 6, life: 1.1, pierce: 0, shake: 6, mag: 6, reload: 1.15, lastCrit: true, desc: '6发弹巢·最后一发暴击×2' },
    p_auto:     { name: '打字机',   cls: '手枪', dmg: 10, rate: 0.075,speed: 880,  spread: 0.090, pellets: 1, color: '#bfe6ff', size: 4, life: 0.8, pierce: 0, shake: 1.5, mag: 20, reload: 1.3, desc: '全自动·20发弹匣' },
    p_long:     { name: '一寸长一寸强', cls: '手枪', dmg: 14, rate: 0.75, speed: 480, spread: 0.010, pellets: 1, color: '#c9b3ff', size: 7, life: 4.6, pierce: 1, shake: 4, longRange: 4.0, desc: '飞得越远伤害越高·射程超狙击' },

    s_double:   { name: '轰门者',   cls: '霰弹', dmg: 17, rate: 0.50, speed: 760,  spread: 0.28, pellets: 8, color: '#ff9a5e', size: 4, life: 0.50, pierce: 0, shake: 8, mag: 2, reload: 1.05, closeBonus: 0.8, knock: 260, desc: '双管爆发·贴脸增伤·强力击退' },
    s_auto:     { name: '扫街',     cls: '霰弹', dmg: 8,  rate: 0.30, speed: 720,  spread: 0.42, pellets: 8, color: '#ffb45e', size: 3.5, life: 0.45, pierce: 0, shake: 4, mag: 8, reload: 1.5, closeBonus: 0.5, knock: 80, desc: '自动连喷·8发弹匣' },
    s_dragon:   { name: '烧烤架',   cls: '霰弹', dmg: 9,  rate: 0.70, speed: 680,  spread: 0.32, pellets: 7, color: '#ff5a2a', size: 4, life: 0.55, pierce: 0, shake: 6, burn: 6, firePool: true, desc: '火焰弹丸·点燃敌人和地面' },
    s_gravity:  { name: '吸尘器',   cls: '霰弹', dmg: 5,  rate: 0.90, speed: 600,  spread: 0.30, pellets: 3, color: '#c78fe8', size: 5, life: 0.55, pierce: 0, shake: 4, gravity: true, desc: '发射黑洞吸附敌人·伤害极低' },

    m_std:      { name: '蜂鸣',     cls: '冲锋枪', dmg: 11, rate: 0.070, speed: 920, spread: 0.090, pellets: 1, color: '#9fe8ff', size: 4, life: 0.8, pierce: 0, shake: 1.5, heat: true, desc: '连射升温·最高+42%射速' },
    m_dual:     { name: '双胞胎',   cls: '冲锋枪', dmg: 10, rate: 0.085, speed: 900, spread: 0.140, pellets: 1, color: '#7de0d0', size: 4, life: 0.8, pierce: 0, shake: 1.5, dual: true, desc: '左右交替开火·开火时移速+10%' },
    m_poison:   { name: '瘟疫',     cls: '冲锋枪', dmg: 7,  rate: 0.090, speed: 880, spread: 0.100, pellets: 1, color: '#8ee39c', size: 4, life: 0.8, pierce: 0, shake: 1.5, poison: 1, desc: '叠加毒素·满层爆开毒雾' },
    m_ricochet: { name: '台球杆',   cls: '冲锋枪', dmg: 12, rate: 0.110, speed: 900, spread: 0.050, pellets: 1, color: '#ffd86b', size: 4, life: 1.6, pierce: 0, shake: 2, ricochet: 2, desc: '子弹墙壁反弹2次·每次反弹伤害+25%' },

    r_bolt:     { name: '点名',     cls: '步枪', dmg: 75, rate: 0.90, speed: 1500, spread: 0.005, pellets: 1, color: '#ff8bd6', size: 7, life: 1.3, pierce: 3, shake: 7, fullBonus: 0.5, knock: 100, desc: '穿透3·满血目标+50%伤害' },
    r_dmr:      { name: '连点',     cls: '步枪', dmg: 28, rate: 0.40, speed: 1200, spread: 0.020, pellets: 1, color: '#8ea7d8', size: 5, life: 1.0, pierce: 1, shake: 4, burst: 2, desc: '双连发点射·穿透1' },
    r_laser:    { name: '铅笔',     cls: '步枪', dmg: 45, rate: 0.45, speed: 0,    spread: 0,     pellets: 1, color: '#7ff5ff', size: 4, life: 0.2, pierce: 99, shake: 4, laser: true, laserShots: 5, overheat: 1.8, desc: '即时光束·穿透全部·连续射击会过热' },
    r_rocket:   { name: '拆迁办',   cls: '步枪', dmg: 55, rate: 1.05, speed: 480,  spread: 0.020, pellets: 1, color: '#ff6b4a', size: 9, life: 2.4, pierce: 0, shake: 9, rocket: 75, blast: 115, selfDamage: 0.35, desc: '火箭爆炸·大范围伤害·小心自伤' }
  };
  var WEAPON_KEYS = ['p_std','p_revolver','p_auto','p_long','s_double','s_auto','s_dragon','s_gravity','m_std','m_dual','m_poison','m_ricochet','r_bolt','r_dmr','r_laser','r_rocket'];

  // ---------------- 遗物 ----------------
  var RELICS = {
    power:   { name: '力量护符', color: '#ff7b6b', d1: '伤害 +12%',        d2: '伤害 +25%' },
    boots:   { name: '疾风之靴', color: '#8ee39c', d1: '移速 +8%',         d2: '移速 +16%' },
    trigger: { name: '急速扳机', color: '#9fe8ff', d1: '射速 +10%',        d2: '射速 +22%' },
    gem:     { name: '生命宝石', color: '#ff9fae', d1: '生命上限 +20',     d2: '生命上限 +45' },
    fang:    { name: '吸血獠牙', color: '#c8405a', d1: '击杀回复 4 生命',  d2: '击杀回复 9 生命' },
    scope:   { name: '鹰眼瞄具', color: '#ffe08a', d1: '暴击率 +8%',       d2: '暴击率 +16%' },
    core:    { name: '暴击核心', color: '#ff8bd6', d1: '暴击伤害 +40%',    d2: '暴击伤害 +90%' },
    ap:      { name: '穿甲弹头', color: '#c9d2e0', d1: '子弹穿透 +1',      d2: '子弹穿透 +2' },
    split:   { name: '散射模块', color: '#ffb45e', d1: '额外弹丸 +1',      d2: '额外弹丸 +2' },
    vel:     { name: '加速弹头', color: '#6fa8ff', d1: '弹速 +18%',        d2: '弹速 +35%' },
    magnet:  { name: '磁力线圈', color: '#7de0d0', d1: '拾取范围 +40',     d2: '拾取范围 +80' },
    coin:    { name: '金币口袋', color: '#e8c04a', d1: '金币获取 +30%',    d2: '金币获取 +70%' },
    guard:   { name: '护心镜',   color: '#b9c6e0', d1: '受到伤害 -10%',    d2: '受到伤害 -20%' },
    thorns:  { name: '荆棘铠甲', color: '#a06b4a', d1: '受击反伤 10',      d2: '受击反伤 25' },
    big:     { name: '巨型弹头', color: '#ffcf66', d1: '子弹体积 +30%',    d2: '子弹体积 +60%' },
    frost:   { name: '冰霜弹头', color: '#8ec5ff', d1: '命中减速 20%',     d2: '命中减速 35%' },
    boom:    { name: '爆裂弹头', color: '#ff9a5e', d1: '击杀爆炸 15 伤害', d2: '击杀爆炸 35 伤害' },
    dodge:   { name: '闪避披风', color: '#b0a0e8', d1: '闪避率 +8%',       d2: '闪避率 +16%' },
    leech:   { name: '嗜血符文', color: '#e05f75', d1: '命中吸血 1',       d2: '命中吸血 2' },
    shield:  { name: '护盾核心', color: '#6fd8ff', d1: '每 9 秒获得护盾',  d2: '每 5 秒获得护盾' }
  };
  var RELIC_KEYS = ['power','boots','trigger','gem','fang','scope','core','ap','split','vel','magnet','coin','guard','thorns','big','frost','boom','dodge','leech','shield'];
  var RV = {
    power: [0, 0.12, 0.25], boots: [0, 0.08, 0.16], trigger: [0, 0.10, 0.22],
    gem: [0, 20, 45], fang: [0, 4, 9], scope: [0, 0.08, 0.16], core: [0, 0.40, 0.90],
    ap: [0, 1, 2], split: [0, 1, 2], vel: [0, 0.18, 0.35], magnet: [0, 40, 80],
    coin: [0, 0.30, 0.70], guard: [0, 0.10, 0.20], thorns: [0, 10, 25], big: [0, 0.30, 0.60],
    frost: [0, 0.20, 0.35], boom: [0, 15, 35], dodge: [0, 0.08, 0.16], leech: [0, 1, 2],
    shield: [0, 9, 5]
  };
  function rlv(id){ return (player && player.relics[id]) || 0; }
  function rv(id){ return RV[id][rlv(id)]; }
  function dmgMul(){ return 1 + rv('power'); }
  function recalcMaxHp(){
    var base = 120 + rv('gem');
    var diff = base - player.maxHp;
    player.maxHp = base;
    if (diff > 0) player.hp += diff;
    else player.hp = Math.min(player.hp, player.maxHp);
  }
  function gainGold(n){
    var add = Math.round(n * (1 + rv('coin')) * (1 + Math.min(combo, 30) * 0.03));
    gold += add;
    syncHud();
    return add;
  }
  function syncRelics(){
    var bar = document.getElementById('relicBar');
    if (!bar || !player) return;
    var html = '', count = 0;
    for (var i = 0; i < RELIC_KEYS.length; i++){
      var id = RELIC_KEYS[i], lv = rlv(id);
      if (!lv) continue;
      count++;
      var r = RELICS[id];
      html += '<span class="rl' + (lv >= 2 ? ' max' : '') + '"><i style="background:' + r.color + '"></i>' +
        r.name + ' <b>Lv' + lv + '</b></span>';
    }
    bar.innerHTML = count ? html : '<span>遗物：暂无（击败金色精英怪获取）</span>';
    var rt = document.getElementById('relicTxt');
    if (rt) rt.textContent = count;
    syncRelicIcons();
  }

  function weaponIconSVG(id){
    var c = WEAPONS[id].color;
    var cls = WEAPONS[id].cls;
    var s = 'stroke="#120c18" stroke-width="1.4" stroke-linejoin="round"';
    if (cls === '手枪'){
      return '<svg viewBox="0 0 32 24"><path d="M3 8h16v5h-5l2 8H9l-2-8H3z" fill="' + c + '" ' + s + '/><rect x="18" y="9" width="11" height="3.5" fill="#5d6b8c" ' + s + '/><rect x="9" y="13" width="4" height="3" fill="#2a2440"/></svg>';
    }
    if (cls === '霰弹'){
      return '<svg viewBox="0 0 32 24"><path d="M1 8h10v8H6l-3 5H1z" fill="#5a4128" ' + s + '/><rect x="9" y="7.5" width="21" height="3.5" fill="' + c + '" ' + s + '/><rect x="9" y="12" width="21" height="3.5" fill="' + c + '" ' + s + '/><rect x="15" y="16" width="10" height="3" fill="#2a2440" ' + s + '/></svg>';
    }
    if (cls === '冲锋枪'){
      return '<svg viewBox="0 0 32 24"><path d="M4 6h18v7H4z" fill="' + c + '" ' + s + '/><rect x="21" y="8" width="9" height="3" fill="#5d6b8c" ' + s + '/><path d="M9 13h6l-2 8H8z" fill="#2a2440" ' + s + '/><rect x="2" y="8" width="3" height="4" fill="#2a2440"/></svg>';
    }
    return '<svg viewBox="0 0 32 24"><path d="M2 9h7v7H2z" fill="#3b2a1a" ' + s + '/><rect x="8" y="9" width="22" height="3.5" fill="' + c + '" ' + s + '/><rect x="12" y="5.5" width="9" height="3" fill="#2a2440" ' + s + '/><rect x="13" y="14" width="5" height="4" fill="#2a2440" ' + s + '/><rect x="27" y="8.5" width="4" height="4.5" fill="' + c + '" ' + s + '/></svg>';
  }

  function relicIconSVG(i, color){
    var shapes = [
      'M12 2 L21 12 L12 22 L3 12 Z',
      'M12 2 L15 9 L22 9 L16 14 L18 21 L12 17 L6 21 L8 14 L2 9 L9 9 Z',
      'M12 2 C18 10 20 13 20 16 A8 8 0 0 1 4 16 C4 13 6 10 12 2 Z',
      'M7 3 H17 L22 12 L17 21 H7 L2 12 Z',
      'M13 2 L4 14 H11 L9 22 L20 9 H13 Z',
      'M2 12 C6 5 18 5 22 12 C18 19 6 19 2 12 Z'
    ];
    var shape = shapes[i % shapes.length];
    var inner = '';
    if (i % shapes.length === 5) inner = '<circle cx="12" cy="12" r="3.2" fill="#120c18"/><circle cx="12" cy="12" r="1.4" fill="#fff2b8"/>';
    else inner = '<path d="' + shape + '" fill="rgba(255,255,255,.28)" transform="translate(3,3) scale(.55)"/>';
    return '<svg viewBox="0 0 24 24"><path d="' + shape + '" fill="' + color + '" stroke="#120c18" stroke-width="1.5" stroke-linejoin="round"/>' + inner + '</svg>';
  }

  function syncWeaponIcons(){
    var box = document.getElementById('weaponIcons');
    if (!box || !player) return;
    var html = '';
    for (var i = 0; i < player.slots.length; i++){
      var id = player.slots[i], wp = WEAPONS[id];
      var lv = player.wlv[i] || 1;
      html += '<div class="iconbtn' + (i === player.idx ? ' active' : '') + '" data-kind="weapon" data-idx="' + i + '">' +
        weaponIconSVG(id) + (lv > 1 ? '<span class="lv">Lv' + lv + '</span>' : '') + '</div>';
    }
    box.innerHTML = html;
  }

  function syncRelicIcons(){
    var box = document.getElementById('relicIcons');
    if (!box || !player) return;
    var html = '';
    for (var i = 0; i < RELIC_KEYS.length; i++){
      var id = RELIC_KEYS[i], lv = rlv(id);
      if (!lv) continue;
      var r = RELICS[id];
      html += '<div class="iconbtn" data-kind="relic" data-id="' + id + '">' +
        relicIconSVG(i, r.color) + '<span class="lv">' + lv + '</span></div>';
    }
    box.innerHTML = html;
  }

  function iconTooltipHTML(el){
    if (!player) return '';
    if (el.getAttribute('data-kind') === 'weapon'){
      var i = parseInt(el.getAttribute('data-idx'), 10);
      var id = player.slots[i];
      if (!id) return '';
      var wp = WEAPONS[id], lv = player.wlv[i] || 1;
      var ammo = wp.mag ? ('弹药 ' + (player.ammo[i] >= 0 ? player.ammo[i] : wp.mag) + ' / ' + wp.mag) : '无限弹药';
      return '<b>' + wp.name + ' Lv' + lv + '</b><br><span class="sub">' + wp.cls + ' · ' + ammo + '</span><br>' + wp.desc;
    }
    var rid = el.getAttribute('data-id');
    var r = RELICS[rid], rlv2 = rlv(rid);
    return '<b>' + r.name + ' Lv' + rlv2 + '</b><br><span class="sub">' + (rlv2 >= 2 ? r.d2 : r.d1) + '</span>';
  }

  (function initIconTooltip(){
    var stage = document.querySelector('.stage');
    var tip = document.getElementById('iconTooltip');
    function moveTip(ev){
      var el = ev.target.closest ? ev.target.closest('.iconbtn') : null;
      if (!el){ tip.classList.remove('show'); return; }
      tip.innerHTML = iconTooltipHTML(el);
      tip.classList.add('show');
      var rect = stage.getBoundingClientRect();
      var x = ev.clientX - rect.left + 14;
      var y = ev.clientY - rect.top + 14;
      x = Math.min(x, rect.width - tip.offsetWidth - 8);
      y = Math.min(y, rect.height - tip.offsetHeight - 8);
      tip.style.left = Math.max(6, x) + 'px';
      tip.style.top = Math.max(6, y) + 'px';
    }
    ['weaponIcons', 'relicIcons'].forEach(function(id){
      var box = document.getElementById(id);
      if (!box) return;
      box.addEventListener('mousemove', moveTip);
      box.addEventListener('mouseleave', function(){ tip.classList.remove('show'); });
    });
  })();

  // ---------------- 生命周期 ----------------
  function newGame(){
    floorNo = 1;
    gold = 0;
    gameOver = false;
    won = false;
    running = true;
    combo = 0; comboT = 0; hitstop = 0;
    minimapOpen = false;
    pendingReplace = null;
    choosingWeapon = false;
    document.getElementById('weaponConfirm').classList.add('hide');
    player = {
      px: 0, py: 0, dir: 'down', hp: 120, maxHp: 120,
      armor: 60, maxArmor: 60, armorDelay: 0,
      invT: 0, attackAnim: 0, nextFire: 0, kx: 0, ky: 0,
      slots: ['p_std'], wlv: [1], ammo: [-1], idx: 0, relics: {},
      shield: 0, shieldT: 0, leechCd: 0,
      reloadT: 0, heat: 0, lastFireT: 0, dualSide: 0, dualBuffT: 0,
      laserHeat: 0, lastLaserT: 0, laserLock: 0
    };
    genLevel();
    hideOverlay();
    syncHud();
    syncRelics();
    syncWeaponIcons();
  }

  function nextFloor(){
    floorNo++;
    if (floorNo > MAXFLOOR){
      won = true;
      gameOver = true;
      showOverlay('逃出地牢', '你端着枪从第 ' + MAXFLOOR + ' 层杀了出来。<br>金币：' + gold + ' 枚。', '再战一次');
      return;
    }
    player.hp = Math.min(player.maxHp, player.hp + 20);
    player.armor = player.maxArmor;
    player.armorDelay = 0;
    genLevel();
    addText(player.px, player.py - 70, '第 ' + floorNo + ' 层', '#e8be55', 1.6);
    syncHud();
  }

  function hurtPlayer(n){
    if (player.invT > 0 || gameOver) return;
    if (Math.random() < rv('dodge')){
      player.invT = 0.35;
      addText(player.px, player.py - 70, '闪避', '#b0a0e8', 0.8);
      return;
    }
    if (player.shield > 0){
      player.shield = 0;
      player.shieldT = RV.shield[rlv('shield')];
      player.invT = 0.6;
      addFx(player.px, player.py - 26, '#6fd8ff', 10);
      addText(player.px, player.py - 70, '护盾抵挡', '#6fd8ff', 0.9);
      syncHud();
      return;
    }
    n = Math.max(1, Math.round(n * (1 - rv('guard'))));
    player.armorDelay = 4;
    var absorbed = Math.min(player.armor, n);
    player.armor -= absorbed;
    n -= absorbed;
    if (absorbed > 0) addText(player.px, player.py - 52, '护甲 -' + absorbed, '#6fd8ff', 0.8);
    if (n > 0) player.hp -= n;
    player.invT = 0.85;
    shake = 9;
    addText(player.px, player.py - 70, n > 0 ? '-' + n : '格挡', n > 0 ? '#ff8b9a' : '#6fd8ff', 0.9);
    var th = rv('thorns');
    if (th > 0){
      for (var i = 0; i < enemies.length; i++){
        var e = enemies[i];
        if (e.dead) continue;
        if (dist(e.px, e.py - 18, player.px, player.py - 24) < 120)
          hitEnemy(e, th, angTo(player.px, player.py - 24, e.px, e.py - 18), false, true);
      }
    }
    if (player.hp <= 0){
      player.hp = 0;
      gameOver = true;
      showOverlay('倒下了', '你在第 ' + floorNo + ' 层被包围了。<br>金币：' + gold + ' 枚。', '重新开始');
    }
    syncHud();
  }

  function syncHud(){
    if (!player) return;
    document.getElementById('hpFill').style.width = Math.round(100 * player.hp / player.maxHp) + '%';
    document.getElementById('hpTxt').textContent = Math.ceil(player.hp) + '/' + player.maxHp;
    document.getElementById('armorFill').style.width = Math.round(100 * player.armor / player.maxArmor) + '%';
    document.getElementById('armorTxt').textContent = Math.ceil(player.armor) + '/' + player.maxArmor;
    document.getElementById('goldTxt').textContent = gold;
    document.getElementById('depthTxt').textContent = floorNo;
    var alive = 0;
    for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) alive++;
    document.getElementById('foeTxt').textContent = alive;
    document.getElementById('comboTxt').textContent = combo > 1 ? combo + (comboT > 0 ? '×' : '') : 0;
    var rc = 0;
    for (var rk in player.relics) if (player.relics[rk]) rc++;
    document.getElementById('relicTxt').textContent = rc;
    var names = [];
    for (var s = 0; s < player.slots.length; s++){
      var wdef = WEAPONS[player.slots[s]];
      var nm = wdef.name;
      if (player.wlv && player.wlv[s] > 1) nm += ' Lv' + player.wlv[s];
      if (wdef.mag && s === player.idx){
        var am = player.ammo[s] >= 0 ? player.ammo[s] : wdef.mag;
        nm += ' ' + am + '/' + wdef.mag + (player.reloadT > 0 ? ' 换弹中' : '');
      }
      names.push(s === player.idx ? '[' + nm + ']' : nm);
    }
    document.getElementById('weaponTxt').textContent = names.join(' / ');
  }

  // ---------------- 输入 ----------------
  window.addEventListener('keydown', function(e){
    keys[e.code] = true;
    if (choosingWeapon){
      if (e.code === 'KeyY' || e.code === 'Enter'){ e.preventDefault(); confirmWeaponReplace(); }
      else if (e.code === 'KeyN' || e.code === 'Escape'){ e.preventDefault(); cancelWeaponReplace(); }
      return;
    }
    if (e.code === 'KeyQ' && running && !gameOver){
      if (player.slots.length > 1){
        player.idx = (player.idx + 1) % player.slots.length;
        player.reloadT = 0; player.heat = 0; player.dualBuffT = 0;
        addText(player.px, player.py - 66, WEAPONS[player.slots[player.idx]].name, '#9fe8ff', 2.0, 19);
        addText(player.px, player.py - 46, WEAPONS[player.slots[player.idx]].desc, '#e2d7f6', 2.2, 15);
        syncHud();
        syncWeaponIcons();
      }
    }
    if (e.code === 'KeyM' && running && !gameOver){ e.preventDefault(); minimapOpen = !minimapOpen; }
    if (e.code === 'KeyE' && running && !gameOver){ e.preventDefault(); tryBuy(); }
    if (e.code === 'KeyR'){ if (!running || gameOver) newGame(); }
    if (e.code === 'Enter' && (!running || gameOver)){ e.preventDefault(); newGame(); }
    if (e.code === 'Space' || e.code === 'KeyJ') e.preventDefault();
    if (e.code.indexOf('Arrow') === 0) e.preventDefault();
  });
  window.addEventListener('keyup', function(e){ keys[e.code] = false; });

  canvas.addEventListener('mousemove', function(e){
    var rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (W / rect.width);
    mouse.y = (e.clientY - rect.top) * (H / rect.height);
  });
  canvas.addEventListener('mousedown', function(e){
    if (e.button === 0){ mouse.down = true; e.preventDefault(); }
  });
  window.addEventListener('mouseup', function(e){ if (e.button === 0) mouse.down = false; });
  canvas.addEventListener('contextmenu', function(e){ e.preventDefault(); });

  function aimAngle(auto){
    if (auto){
      var best = null, bd = 1e9;
      for (var i = 0; i < enemies.length; i++){
        var en = enemies[i];
        if (en.dead) continue;
        var d = dist(player.px, player.py - 24, en.px, en.py - 18);
        if (d < bd){ bd = d; best = en; }
      }
      if (best && bd < 620) return angTo(player.px, player.py - 24, best.px, best.py - 18);
    }
    return angTo(player.px, player.py - 24, camX + mouse.x, camY + mouse.y);
  }

  function fire(auto){
    if (!running || gameOver || player.reloadT > 0) return;
    var slot = player.idx;
    var wp = WEAPONS[player.slots[slot]];
    if (time < player.nextFire) return;
    if (wp.laser && player.laserLock > 0) return;
    if (wp.mag && (player.ammo[slot] || 0) <= 0){
      player.reloadT = wp.reload;
      addText(player.px, player.py - 62, '换弹中…', '#ffcf66', 0.8);
      syncHud();
      return;
    }
    var heatMul = 1;
    if (wp.heat){
      if (time - (player.lastFireT || 0) > 0.6) player.heat = 0;
      player.heat = Math.min(20, (player.heat || 0) + 1);
      heatMul = Math.max(0.58, 1 - Math.max(0, player.heat - 6) * 0.035);
      player.lastFireT = time;
    } else {
      player.heat = 0;
    }
    if (wp.laser){
      if (time - (player.lastLaserT || 0) > 0.9) player.laserHeat = 0;
      player.lastLaserT = time;
      player.laserHeat = (player.laserHeat || 0) + 1;
      if (player.laserHeat >= (wp.laserShots || 5)){
        player.laserHeat = 0;
        player.laserLock = wp.overheat || 1.8;
        addText(player.px, player.py - 62, '激光过热！', '#ff8b9a', 1.0);
      }
    }
    player.nextFire = time + wp.rate * Math.max(0.35, 1 - rv('trigger')) * heatMul;
    player.attackAnim = 0.14;
    var base = aimAngle(auto);
    if (wp.dual){
      player.dualSide = 1 - player.dualSide;
      player.dualBuffT = 0.2;
    }
    var side = wp.dual ? (player.dualSide ? 9 : -9) : 0;
    var perp = base + Math.PI / 2;
    var bx = player.px + Math.cos(base) * 18 + Math.cos(perp) * side;
    var by = player.py - 24 + Math.sin(base) * 18 + Math.sin(perp) * side;

    if (wp.laser){
      fireLaser(wp, base, bx, by);
      shake = Math.max(shake, 5);
      return;
    }

    var lastShotCrit = false;
    if (wp.mag){
      player.ammo[slot] = Math.max(0, (player.ammo[slot] || 0) - 1);
      if (wp.lastCrit && player.ammo[slot] === 0) lastShotCrit = true;
      if (player.ammo[slot] === 0) player.reloadT = wp.reload;
      syncHud();
    }

    var lvMul = 1 + 0.30 * ((player.wlv[slot] || 1) - 1);
    var shots = wp.burst || 1;
    var pellets = wp.pellets + rlv('split');
    for (var st = 0; st < shots; st++){
      var shotAng = base + (shots > 1 ? (st - (shots - 1) / 2) * 0.035 : 0);
      for (var p = 0; p < pellets; p++){
        var a = shotAng + (Math.random() - 0.5) * wp.spread * 2;
        var spd = wp.speed * (1 + rv('vel')) * (0.92 + Math.random() * 0.16);
        var b = {
          x: bx, y: by, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          dmg: wp.dmg * dmgMul() * lvMul,
          life: wp.life * (1 + rv('vel') * 0.35), maxLife: wp.life,
          color: wp.color, size: wp.size * (1 + rv('big')),
          pierce: wp.pierce + rlv('ap'), foe: false, hit: [],
          critBonus: wp.critBonus || 0, closeBonus: wp.closeBonus || 0,
          fullBonus: wp.fullBonus || 0, knock: wp.knock || 0, traveled: 0,
          longRange: wp.longRange || 0, burn: wp.burn || 0,
          firePool: !!wp.firePool, gravity: !!wp.gravity,
          poison: wp.poison || 0, ricochet: wp.ricochet || 0, bounces: 0,
          rocket: wp.rocket || 0, blast: wp.blast || 0, selfDamage: wp.selfDamage || 0,
          lastCrit: lastShotCrit
        };
        bullets.push(b);
      }
    }
    addFx(bx, by, wp.color, 4);
    shake = Math.max(shake, wp.shake);
    player.kx -= Math.cos(base) * 26;
    player.ky -= Math.sin(base) * 26;
  }

  function distToSegment(px, py, x1, y1, x2, y2){
    var vx = x2 - x1, vy = y2 - y1;
    var wx = px - x1, wy = py - y1;
    var len2 = vx * vx + vy * vy;
    var t = len2 ? clamp((wx * vx + wy * vy) / len2, 0, 1) : 0;
    var dx = px - (x1 + vx * t), dy = py - (y1 + vy * t);
    return Math.sqrt(dx * dx + dy * dy);
  }

  function fireLaser(wp, base, bx, by){
    var ex = bx, ey = by;
    var step = 10, maxD = 1600;
    for (var d = 0; d < maxD; d += step){
      var nx = bx + Math.cos(base) * (d + step);
      var ny = by + Math.sin(base) * (d + step);
      if (solidAt(Math.floor(nx / TILE), Math.floor(ny / TILE))) break;
      ex = nx; ey = ny;
    }
    effects.push({ type: 'laser', x1: bx, y1: by, x2: ex, y2: ey, life: 0.18, max: 0.18, color: wp.color });
    var lvMul = 1 + 0.30 * ((player.wlv[player.idx] || 1) - 1);
    for (var i = 0; i < enemies.length; i++){
      var e = enemies[i];
      if (e.dead) continue;
      if (distToSegment(e.px, e.py - 18, bx, by, ex, ey) < e.r + 7){
        var crit = Math.random() < (0.12 + rv('scope'));
        hitEnemy(e, wp.dmg * dmgMul() * lvMul * (crit ? 1.8 + rv('core') : 1), base, crit);
      }
    }
    addFx(bx, by, wp.color, 8);
  }

  function addEffect(e){ effects.push(e); }
  function spawnFirePool(x, y){
    addEffect({ type: 'fire', x: x, y: y, r: 58, life: 4.5, max: 4.5, tick: 0, dps: 6 });
  }
  function spawnPoisonCloud(x, y){
    addEffect({ type: 'poison', x: x, y: y, r: 74, life: 4.0, max: 4.0, tick: 0, dps: 3 });
  }
  function spawnBlackHole(x, y){
    addEffect({ type: 'blackhole', x: x, y: y, r: 170, life: 1.8, max: 1.8, tick: 0 });
  }
  function explodeAt(x, y, radius, dmg, selfDamage){
    addEffect({ type: 'explosion', x: x, y: y, r: radius, life: 0.55, max: 0.55 });
    shake = Math.max(shake, 12);
    for (var i = 0; i < enemies.length; i++){
      var e = enemies[i];
      if (e.dead) continue;
      var d = dist(x, y, e.px, e.py - 18);
      if (d < radius){
        var falloff = 1 - (d / radius) * 0.45;
        hitEnemy(e, dmg * falloff, angTo(x, y, e.px, e.py - 18), false, true);
      }
    }
    if (selfDamage > 0 && dist(x, y, player.px, player.py - 24) < radius * 0.85)
      hurtPlayer(Math.round(dmg * selfDamage));
    addFx(x, y, '#ff9a5e', 22);
  }

  // ---------------- 特效 ----------------
  function addFx(x, y, color, n){
    for (var i = 0; i < n; i++){
      fx.push({
        x: x, y: y,
        vx: (Math.random() - 0.5) * 220,
        vy: (Math.random() - 0.5) * 220 - 40,
        life: 0.3 + Math.random() * 0.3,
        max: 0.6, color: color, size: 2 + rnd(3)
      });
    }
  }
  function addText(x, y, s, color, life, size){
    texts.push({ x: x, y: y, s: s, color: color, life: life, max: life, size: size || 14 });
  }

  function rollEliteRelic(){
    var missing = [], up = [];
    for (var i = 0; i < RELIC_KEYS.length; i++){
      var lv = rlv(RELIC_KEYS[i]);
      if (lv === 0) missing.push(RELIC_KEYS[i]);
      else if (lv === 1) up.push(RELIC_KEYS[i]);
    }
    if (!missing.length && !up.length) return { kind: 'gold' };
    if (missing.length && (!up.length || Math.random() < 0.55))
      return { kind: 'new', id: missing[rnd(missing.length)] };
    if (up.length) return { kind: 'upgrade', id: up[rnd(up.length)] };
    return { kind: 'new', id: missing[rnd(missing.length)] };
  }

  function applyRelic(payload){
    if (payload.kind === 'gold'){
      var g = gainGold(60);
      addText(player.px, player.py - 66, '遗物已满 +' + g + ' 金币', '#ffe08a', 1.1);
    } else {
      var r = RELICS[payload.id];
      if (payload.kind === 'new'){
        player.relics[payload.id] = 1;
        addText(player.px, player.py - 78, '获得遗物 ' + r.name, r.color, 2.8, 21);
        addText(player.px, player.py - 55, r.d1, '#e2d7f6', 2.8, 16);
      } else {
        player.relics[payload.id] = 2;
        addText(player.px, player.py - 78, '遗物升级 ' + r.name + ' Lv2', r.color, 2.8, 21);
        addText(player.px, player.py - 55, r.d2, '#e2d7f6', 2.8, 16);
      }
      recalcMaxHp();
      syncHud();
      syncRelics();
    }
  }
