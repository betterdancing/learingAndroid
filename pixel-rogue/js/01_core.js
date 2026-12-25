"use strict";
  var FW = 72, FH = 72;
  var TILE = 48, MW = 250, MH = 84, W = 960, H = 640;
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
    var roomCount = 7, gap = 3, cursor = 2, midY = Math.floor(MH / 2);
    for (var i = 0; i < roomCount; i++){
      var w = 27 + rnd(6), h = 20 + rnd(6);
      if (cursor + w > MW - 2) w = MW - 2 - cursor;
      var rx = cursor;
      var ry = midY - Math.floor(h / 2);
      if (ry < 2) ry = 2;
      if (ry + h > MH - 2) ry = MH - 2 - h;
      var room = { x: rx, y: ry, w: w, h: h, cx: rx + (w >> 1), cy: ry + (h >> 1) };
      rooms.push(room);
      carveRoom(room);
      cursor += w + gap;
    }
    // 直线连接：相邻房间用一条短走廊直连
    for (var ci = 1; ci < rooms.length; ci++){
      var a = rooms[ci - 1], b = rooms[ci];
      carveH(a.x + a.w - 1, b.x, midY);
    }

    var lastRoom = rooms[rooms.length - 1];
    stairs = { x: lastRoom.cx * TILE + TILE / 2, y: lastRoom.cy * TILE + TILE / 2 };

    var first = rooms[0];
    player.px = first.cx * TILE + TILE / 2;
    player.py = first.cy * TILE + TILE / 2 + (player.slots.length ? 0 : 150);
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
      rm.pending = false; rm.pendingNormal = 0; rm.pendingElite = 0; rm.pendingBoss = false; rm.spawnDelay = 0;
    }
    rooms[0].entered = true;
    rooms[0].cleared = true;

    bossRoomIndex = rooms.length - 1;
    shopRoomIndex = rooms.length >= 3 ? rooms.length - 2 : -1;
    if (shopRoomIndex === bossRoomIndex) shopRoomIndex = -1;
    if (shopRoomIndex >= 0){ rooms[shopRoomIndex].isShop = true; rooms[shopRoomIndex].cleared = true; }

    var combatRooms = [];
    for (var si = 1; si < rooms.length; si++){
      if (si === shopRoomIndex || si === bossRoomIndex) continue;
      combatRooms.push(si);
    }
    if (!combatRooms.length) combatRooms.push(bossRoomIndex);

    var count = Math.min(320, Math.floor(150 + floorNo * 28));
    for (var n = 0; n < count; n++){
      var ridx = combatRooms[rnd(combatRooms.length)];
      rooms[ridx].pendingNormal++;
    }
    var eliteCount = 1 + (floorNo >= 5 && Math.random() < 0.5 ? 1 : 0);
    for (var ei = 0; ei < eliteCount; ei++){
      var eidx = combatRooms[rnd(combatRooms.length)];
      rooms[eidx].pendingElite++;
    }
    rooms[bossRoomIndex].pendingBoss = true;
    for (var pi = 1; pi < rooms.length; pi++){
      var pr = rooms[pi];
      pr.pending = !pr.isShop && (pr.pendingNormal > 0 || pr.pendingElite > 0 || pr.pendingBoss);
      pr.enemyTotal = pr.pendingNormal + pr.pendingElite + (pr.pendingBoss ? 1 : 0);
    }

    items = [];
    // 初始区域：每类武器随机一把，一字排开供选择
    if (!player.slots.length){
      var wclasses = ['手枪', '霰弹', '冲锋枪', '步枪'], wpicks = [];
      for (var wci = 0; wci < wclasses.length; wci++){
        var wpool = [];
        for (var wki = 0; wki < WEAPON_KEYS.length; wki++)
          if (WEAPONS[WEAPON_KEYS[wki]].cls === wclasses[wci]) wpool.push(WEAPON_KEYS[wki]);
        wpicks.push(wpool[rnd(wpool.length)]);
      }
      var scx = first.cx * TILE + TILE / 2, scy = first.cy * TILE + TILE / 2;
      for (var wpi = 0; wpi < wpicks.length; wpi++){
        items.push({ x: scx + (wpi - (wpicks.length - 1) / 2) * 110, y: scy,
          type: 'weapon', gun: wpicks[wpi], choice: true, seed: Math.random() * 10, bob: Math.random() * 6 });
      }
    }
    for (var ri = 0; ri < rooms.length; ri++){
      if (ri === shopRoomIndex) continue;
      var q = rooms[ri];
      var cn = 2 + rnd(3);
      for (var c = 0; c < cn; c++){
        items.push({
          x: (q.x + 2 + rnd(Math.max(1, q.w - 4))) * TILE + TILE / 2,
          y: (q.y + 2 + rnd(Math.max(1, q.h - 4))) * TILE + TILE / 2,
          type: 'coin', seed: Math.random() * 10, bob: Math.random() * 6
        });
      }
      if (Math.random() < 0.30){
        items.push({
          x: (q.x + 2 + rnd(Math.max(1, q.w - 4))) * TILE + TILE / 2,
          y: (q.y + 2 + rnd(Math.max(1, q.h - 4))) * TILE + TILE / 2,
          type: 'potion', seed: Math.random() * 10, bob: Math.random() * 6
        });
      }
    }

    if (shopRoomIndex >= 0){
      var sr = rooms[shopRoomIndex];
      var shopDefs = [
        { kind: 'weapon', price: 40, gun: WEAPON_KEYS[rnd(WEAPON_KEYS.length)] },
        { kind: 'upgrade', price: 55 },
        { kind: 'relic', price: 100 }
      ];
      for (var sj = 0; sj < shopDefs.length; sj++){
        var sd = shopDefs[sj];
        items.push({
          type: 'shop', x: (sr.cx - 2 + sj * 2) * TILE + TILE / 2,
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
    var roll = Math.random();
    if (floorNo >= 5 && roll < 0.10) return 'brute';
    if (floorNo >= 4 && roll < 0.20) return 'spinner';
    if (roll < 0.34) return 'slime';
    if (roll < 0.52) return 'bat';
    if (roll < 0.68) return 'charger';
    if (floorNo >= 2 && roll < 0.80) return 'bomber';
    if (floorNo >= 2 && roll < 0.90) return 'skel';
    if (floorNo >= 3 && roll < 0.96) return 'spitter';
    if (floorNo >= 3) return 'mage';
    return 'slime';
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
    if (r.pending) r.spawnDelay = 1.0;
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
    for (var i = 0; i < enemies.length; i++) if (enemies[i].room === idx && !enemies[i].dead && !enemies[i].ally) return true;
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
    if (roomHasAlive(idx) || r.pending) lockRoom(idx);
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
    if (rooms[idx].pending || roomHasAlive(idx)) return;
    var r = rooms[idx];
    r.cleared = true;
    unlockRoom(idx);
    var g = gainGold(8 + floorNo * 2);
    player.hp = Math.min(player.maxHp, player.hp + 5);
    addText(player.px, player.py - 82, '房间清空 +' + g + ' 金币', '#e8be55', 1.4);
    var rcx = r.cx * TILE + TILE / 2, rcy = r.cy * TILE + TILE / 2;
    var guns = [WEAPON_KEYS[rnd(WEAPON_KEYS.length)]];
    if (Math.random() < 0.30) guns.push(WEAPON_KEYS[rnd(WEAPON_KEYS.length)]);
    for (var gi = 0; gi < guns.length; gi++){
      var gx = rcx + (gi - (guns.length - 1) / 2) * 72;
      items.push({ x: gx, y: rcy, type: 'weapon', gun: guns[gi], seed: Math.random() * 10, bob: Math.random() * 6 });
    }
    if (Math.random() < 0.40){
      items.push({ x: rcx, y: rcy + 72, type: 'potion', seed: Math.random() * 10, bob: Math.random() * 6 });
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
      slime:   { hp: 16, speed: 58,  dmg: 9,  r: 16 },
      bat:     { hp: 9,  speed: 132, dmg: 7,  r: 14 },
      skel:    { hp: 21, speed: 72,  dmg: 10, r: 15 },
      mage:    { hp: 18, speed: 62,  dmg: 8,  r: 15 },
      brute:   { hp: 66, speed: 46,  dmg: 16, r: 24 },
      charger: { hp: 30, speed: 70,  dmg: 12, r: 17 },
      bomber:  { hp: 14, speed: 92,  dmg: 14, r: 15 },
      spitter: { hp: 20, speed: 55,  dmg: 9,  r: 16 },
      spinner: { hp: 26, speed: 50,  dmg: 10, r: 18 },
      boss:    { hp: 900, speed: 55, dmg: 36, r: 36 }
    }[type];
    var isBoss = type === 'boss';
    var mul = 1 + (floorNo - 1) * (isBoss ? 0.40 : 0.28);
    var hp = Math.round(base.hp * mul * 2);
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
      poisonStacks: 0, poisonT: 0, poisonTick: 0,
      dashT: 0, bossType: isBoss ? ['ring','fan','charge','drop'][rnd(4)] : '',
      bossState: 'idle', bossT: 1.2, aimA: 0, tele: null,
      chargeT: 0, chargeVx: 0, chargeVy: 0, dropX: 0, dropY: 0
    });
  }

  function findSpawnPos(r, minD){
    for (var t = 0; t < 80; t++){
      var sp = roomSpawnPos(r, 4);
      if (dist(sp.x, sp.y, player.px, player.py) >= (minD || 200) && !circleWall(sp.x, sp.y, 16)) return sp;
    }
    return roomSpawnPos(r, 5);
  }

  function spawnRoomEnemies(idx){
    var r = rooms[idx];
    if (!r || !r.pending) return;
    var i, sp, n = r.pendingNormal || 0;
    for (i = 0; i < n; i++){
      sp = findSpawnPos(r, 220);
      spawnEnemy(pickEnemyType(), sp.x, sp.y, false, idx);
    }
    for (i = 0; i < (r.pendingElite || 0); i++){
      sp = findSpawnPos(r, 260);
      var et = floorNo >= 4 ? ['brute','skel','mage','bat'][rnd(4)] : (floorNo >= 3 ? ['slime','bat','skel','mage'][rnd(4)] : (floorNo >= 2 ? ['slime','bat','skel'][rnd(3)] : ['slime','bat'][rnd(2)]));
      spawnEnemy(et, sp.x, sp.y, true, idx);
    }
    if (r.pendingBoss){
      sp = findSpawnPos(r, 300);
      spawnEnemy('boss', sp.x, sp.y, false, idx);
    }
    r.pending = false; r.pendingNormal = 0; r.pendingElite = 0; r.pendingBoss = false; r.spawnDelay = 0;
    addText(player.px, player.py - 92, '敌人来袭！', '#ff8b9a', 1.2);
    addFx(player.px, player.py - 24, '#ff6b6b', 16);
    shake = Math.max(shake, 7);
    syncHud();
  }

  // ---------------- 武器 ----------------
  var WEAPONS = {
    p_std:      { name: '老伙计',   cls: '手枪', dmg: 22, rate: 0.22, speed: 900,  spread: 0.030, pellets: 1, color: '#ffe08a', size: 5, life: 1.0, pierce: 0, shake: 3, critBonus: 0.12, desc: '制式点射·暴击率+12%' },
    p_auto:     { name: '打字机',   cls: '手枪', dmg: 10, rate: 0.075,speed: 880,  spread: 0.090, pellets: 1, color: '#bfe6ff', size: 4, life: 0.8, pierce: 0, shake: 1.5, mag: 20, reload: 1.3, desc: '全自动·20发弹匣' },
    p_long:     { name: '一寸长一寸强', cls: '手枪', dmg: 14, rate: 0.75, speed: 480, spread: 0.010, pellets: 1, color: '#c9b3ff', size: 7, life: 4.6, pierce: 1, shake: 4, longRange: 4.0, desc: '飞得越远伤害越高·射程超狙击' },

    s_double:   { name: '轰门者',   cls: '霰弹', dmg: 17, rate: 0.50, speed: 760,  spread: 0.28, pellets: 8, color: '#ff9a5e', size: 4, life: 0.50, pierce: 0, shake: 8, mag: 2, reload: 1.05, closeBonus: 0.8, knock: 260, desc: '双管爆发·贴脸增伤·强力击退' },
    s_auto:     { name: '扫街',     cls: '霰弹', dmg: 8,  rate: 0.30, speed: 720,  spread: 0.42, pellets: 8, color: '#ffb45e', size: 3.5, life: 0.45, pierce: 0, shake: 4, mag: 8, reload: 1.5, closeBonus: 0.5, knock: 80, desc: '自动连喷·8发弹匣' },
    s_dragon:   { name: '烧烤架',   cls: '霰弹', dmg: 9,  rate: 0.70, speed: 680,  spread: 0.32, pellets: 7, color: '#ff5a2a', size: 4, life: 0.55, pierce: 0, shake: 6, burn: 6, firePool: true, desc: '火焰弹丸·点燃敌人和地面' },

    m_std:      { name: '蜂鸣',     cls: '冲锋枪', dmg: 11, rate: 0.070, speed: 920, spread: 0.090, pellets: 1, color: '#9fe8ff', size: 4, life: 0.8, pierce: 0, shake: 1.5, heat: true, desc: '连射升温·最高+42%射速' },
    m_dual:     { name: '双胞胎',   cls: '冲锋枪', dmg: 10, rate: 0.085, speed: 900, spread: 0.140, pellets: 1, color: '#7de0d0', size: 4, life: 0.8, pierce: 0, shake: 1.5, dual: true, desc: '左右交替开火·开火时移速+10%' },
    m_ricochet: { name: '台球杆',   cls: '冲锋枪', dmg: 12, rate: 0.110, speed: 900, spread: 0.050, pellets: 1, color: '#ffd86b', size: 4, life: 1.6, pierce: 0, shake: 2, chain: true, desc: '子弹在敌人之间弹射·等级越高弹射目标越多' },

    r_bolt:     { name: '点名',     cls: '步枪', dmg: 75, rate: 0.90, speed: 1500, spread: 0.005, pellets: 1, color: '#ff8bd6', size: 7, life: 1.3, pierce: 3, shake: 7, fullBonus: 0.5, knock: 100, desc: '穿透3·满血目标+50%伤害' },
    r_laser:    { name: '铅笔',     cls: '步枪', dmg: 45, rate: 0.45, speed: 0,    spread: 0,     pellets: 1, color: '#7ff5ff', size: 4, life: 0.2, pierce: 99, shake: 4, laser: true, laserShots: 5, overheat: 1.8, desc: '即时光束·穿透全部·连续射击会过热' },
    r_rocket:   { name: '拆迁办',   cls: '步枪', dmg: 55, rate: 1.05, speed: 480,  spread: 0.020, pellets: 1, color: '#ff6b4a', size: 9, life: 2.4, pierce: 0, shake: 9, rocket: 75, blast: 115, selfDamage: 0.35, desc: '火箭爆炸·大范围伤害·小心自伤' }
  };
  var WEAPON_KEYS = ['p_std','p_auto','p_long','s_double','s_auto','s_dragon','m_std','m_dual','m_ricochet','r_bolt','r_laser','r_rocket'];

  // ---------------- 遗物 ----------------
  var RELICS = {
    power:   { name: '力量护符', color: '#ff7b6b', d1: '伤害 +8%',   d2: '伤害 +12%',  d3: '伤害 +16%' },
    boots:   { name: '疾风之靴', color: '#8ee39c', d1: '移速 +8%',   d2: '移速 +12%',  d3: '移速 +16%' },
    gem:     { name: '生命宝石', color: '#ff9fae', d1: '生命上限 +20', d2: '生命上限 +33', d3: '生命上限 +45' },
    fang:    { name: '吸血獠牙', color: '#c8405a', d1: '击杀回复 2 生命', d2: '击杀回复 4 生命', d3: '击杀回复 8 生命' },
    scope:   { name: '鹰眼瞄具', color: '#ffe08a', d1: '暴击率 +8%',  d2: '暴击率 +12%', d3: '暴击率 +16%' },
    core:    { name: '暴击核心', color: '#ff8bd6', d1: '暴击伤害 +20%', d2: '暴击伤害 +40%', d3: '暴击伤害 +60%' },
    thorns:  { name: '荆棘铠甲', color: '#a06b4a', d1: '受击反伤 10', d2: '受击反伤 15', d3: '受击反伤 20' },
    ward:    { name: '荆棘壁垒', color: '#5fd6a0', d1: '命中获得 2% 护盾，上限 20，反伤 +10%', d2: '命中获得 4% 护盾，上限 30，反伤 +20%', d3: '命中获得 8% 护盾，上限 40，反伤 +30%' },

    echo:    { name: '回响之瞳', color: '#b98cff', boss: true, d1: '5% 概率多射一发子弹', d2: '10% 概率多射一发子弹', d3: '15% 概率多射一发子弹' },
    prism:   { name: '增幅棱镜', color: '#7de0d0', boss: true, d1: '终极技能目标 +1；持续类技能时长 +0.5s', d2: '目标 +2；持续类技能时长 +0.8s', d3: '目标 +3；持续类技能时长 +1.2s' },
    mark:    { name: '猎杀印记', color: '#ff8b6b', boss: true, d1: '同一目标 12 层引爆 30 伤害', d2: '10 层引爆 40 伤害', d3: '8 层引爆 50 伤害' }
  };
  var RELIC_KEYS = ['power','boots','gem','fang','scope','core','thorns','ward'];
  var BOSS_RELIC_KEYS = ['echo','prism','mark'];
  var RV = {
    power: [0, 0.08, 0.12, 0.16], boots: [0, 0.08, 0.12, 0.16],
    gem: [0, 20, 33, 45], fang: [0, 2, 4, 8], scope: [0, 0.08, 0.12, 0.16],
    core: [0, 0.20, 0.40, 0.60], thorns: [0, 10, 15, 20], ward: [0, 0.02, 0.04, 0.08],
    echo: [0, 0.05, 0.10, 0.15], prism: [0, 1, 2, 3], mark: [0, 12, 10, 8]
  };
  function roomSpawnPos(r, m){
    var w = Math.max(1, r.w - m * 2);
    var h = Math.max(1, r.h - m * 2);
    var tx = r.x + m + rnd(w);
    var ty = r.y + m + rnd(h);
    return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
  }

  function rlv(id){ return (player && player.relics[id]) || 0; }
  function rv(id){ return RV[id][rlv(id)]; }
  function relicMaxLv(id){ return 3; }
  function relicDesc(r, lv){ return lv >= 3 ? r.d3 : (lv === 2 ? r.d2 : r.d1); }
  function dmgMul(){ return 1 + rv('power'); }
  function recalcMaxHp(){
    var base = 120 + rv('gem');
    var diff = base - player.maxHp;
    player.maxHp = base;
    if (diff > 0) player.hp += diff;
    else player.hp = Math.min(player.hp, player.maxHp);
  }
  function gainGold(n){
    var add = Math.round(n * (1 + Math.min(combo, 30) * 0.03));
    gold += add;
    syncHud();
    return add;
  }
  function syncRelics(){
    var bar = document.getElementById('relicBar');
    if (!bar || !player) return;
    var html = '', count = 0;
    var all = RELIC_KEYS.concat(BOSS_RELIC_KEYS);
    for (var i = 0; i < all.length; i++){
      var id = all[i], lv = rlv(id);
      if (!lv) continue;
      count++;
      var r = RELICS[id];
      var maxLv = relicMaxLv(id);
      html += '<span class="rl' + (lv >= 2 ? ' max' : '') + (r.boss ? ' boss' : '') + '"><i style="background:' + r.color + '"></i>' +
        r.name + ' <b>Lv' + lv + '/' + maxLv + '</b></span>';
    }
    bar.innerHTML = count ? html : '<span>遗物：暂无（击败金色精英怪获取）</span>';
    var rt = document.getElementById('relicTxt');
    if (rt) rt.textContent = count;
    syncRelicIcons();
  }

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
      slots: [], wlv: [], ammo: [], idx: 0, relics: {},
      shield: 0, shieldT: 0, leechCd: 0, barrier: 0, atkMeter: 0, atkCount: 0,
      reloadT: 0, heat: 0, lastFireT: 0, dualSide: 0, dualBuffT: 0,
      laserHeat: 0, lastLaserT: 0, laserLock: 0, heatLock: 0, heatLockMax: 1.2,
      ultCd: [0, 0, 0], ultData: null,
      overloadT: 0, twinT: 0, sprayT: 0, stormT: 0,
      laserUltT: 0, laserUltTick: 0, ultScatterPending: false, ultChainPending: false
    };
    var startRelic = RELIC_KEYS[rnd(RELIC_KEYS.length)];
    player.relics[startRelic] = 1;
    recalcMaxHp();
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
    if (player.overloadT > 0) n *= 1.2;
    var hadBarrier = player.barrier > 0;
    if (player.barrier > 0){
      var bAbs = Math.min(player.barrier, n);
      player.barrier -= bAbs;
      n -= bAbs;
      player.invT = 0.35;
      addFx(player.px, player.py - 26, '#5fd6a0', 10);
      addText(player.px, player.py - 70, '壁垒 -' + Math.round(bAbs), '#5fd6a0', 0.8);
      if (n <= 0){
        reflectThorns(hadBarrier);
        syncHud();
        return;
      }
    }
    n = Math.max(1, Math.round(n));
    player.armorDelay = 4;
    var absorbed = Math.min(player.armor, n);
    player.armor -= absorbed;
    n -= absorbed;
    if (absorbed > 0) addText(player.px, player.py - 52, '护甲 -' + absorbed, '#6fd8ff', 0.8);
    if (n > 0) player.hp -= n;
    player.invT = 0.85;
    shake = 9;
    addText(player.px, player.py - 70, n > 0 ? '-' + n : '格挡', n > 0 ? '#ff8b9a' : '#6fd8ff', 0.9);
    reflectThorns(hadBarrier);
    if (player.hp <= 0){
      player.hp = 0;
      gameOver = true;
      showOverlay('倒下了', '你在第 ' + floorNo + ' 层被包围了。<br>金币：' + gold + ' 枚。', '重新开始');
    }
    syncHud();
  }

  function reflectThorns(hadBarrier){
    var th = rv('thorns');
    if (th <= 0) return;
    if (hadBarrier) th = Math.round(th * (1 + [0, 0.10, 0.20, 0.30][rlv('ward')]));
    for (var i = 0; i < enemies.length; i++){
      var e = enemies[i];
      if (e.dead) continue;
      if (dist(e.px, e.py - 18, player.px, player.py - 24) < 120)
        hitEnemy(e, th, angTo(player.px, player.py - 24, e.px, e.py - 18), false, true, true);
    }
  }

  function syncHud(){
    if (!player) return;
    document.getElementById('hpFill').style.width = Math.round(100 * player.hp / player.maxHp) + '%';
    document.getElementById('hpTxt').textContent = Math.ceil(player.hp) + '/' + player.maxHp;
    document.getElementById('armorFill').style.width = Math.round(100 * player.armor / player.maxArmor) + '%';
    document.getElementById('armorTxt').textContent = Math.ceil(player.armor) + '/' + player.maxArmor + (player.barrier > 0 ? '  盾' + Math.round(player.barrier) : '');
    document.getElementById('goldTxt').textContent = gold;
    document.getElementById('depthTxt').textContent = floorNo;
    var alive = 0;
    for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead && !enemies[i].ally) alive++;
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
      if (player.wlv && player.wlv[s] >= 5){
        var uc = player.ultCd ? (player.ultCd[s] || 0) : 0;
        nm += uc > 0 ? ' F' + Math.ceil(uc) + 's' : ' ★F';
      }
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
    if (/^Digit[1-9]$/.test(e.code) && running && !gameOver){
      var ni = parseInt(e.code.slice(5), 10) - 1;
      if (player.slots[ni] !== undefined){
        player.idx = ni; player.reloadT = 0;
        addText(player.px, player.py - 66, WEAPONS[player.slots[ni]].name, '#9fe8ff', 1.6, 19);
        syncHud(); syncWeaponIcons();
      }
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
    if (e.code === 'KeyF' && running && !gameOver){ tryUltimate(); }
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

  function weaponAttack(wp){
    if (!player) return;
    var w = wp.cls === '手枪' ? 0.5 : (wp.cls === '冲锋枪' ? 0.1 : 1);
    player.atkMeter = (player.atkMeter || 0) + w;
    while (player.atkMeter >= 1){
      player.atkMeter -= 1;
      player.atkCount = (player.atkCount || 0) + 1;
    }
  }

  function fire(auto){
    if (!running || gameOver || player.reloadT > 0) return;
    if (player.ultData && player.ultData.kind === 'noon') return;
    var slot = player.idx;
    if (!player.slots.length) return;
    var wp = WEAPONS[player.slots[slot]];
    var noAmmo = player.sprayT > 0 || player.stormT > 0 || player.overloadT > 0;
    if (time < player.nextFire) return;
    if (wp.laser && player.laserLock > 0) return;
    if (player.heatLock > 0 && wp.heat && player.overloadT <= 0) return;
    if (wp.mag && !noAmmo && (player.ammo[slot] || 0) <= 0){
      player.reloadT = wp.reload;
      addText(player.px, player.py - 62, '换弹中…', '#ffcf66', 0.8);
      syncHud();
      return;
    }
    var heatMul = 1;
    if (wp.heat && player.overloadT <= 0){
      if (time - (player.lastFireT || 0) > 0.6) player.heat = 0;
      player.heat = Math.min(20, (player.heat || 0) + 1);
      if (player.heat >= 20 && player.overloadT <= 0){
        player.heat = 0;
        player.heatLock = 1.2; player.heatLockMax = 1.2;
        addText(player.px, player.py - 62, '枪管过热！', '#ff8b9a', 1.0);
      }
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
    var rate = wp.rate * heatMul;
    if (player.overloadT > 0) rate /= 2.5;
    if (player.sprayT > 0) rate /= 3;
    if (player.stormT > 0) rate *= 0.45;
    player.nextFire = time + rate;
    player.attackAnim = 0.14;
    var base;
    if (player.sprayT > 0) base = ultNearestEnemyAngle(player.px, player.py - 24);
    else if (player.stormT > 0) base = Math.random() * Math.PI * 2;
    else base = aimAngle(auto);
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
      weaponAttack(wp);
      if (rv('echo') > 0 && Math.random() < rv('echo')){
        fireLaser(wp, Math.random() * Math.PI * 2, bx, by);
        addFx(bx, by, '#b98cff', 7);
      }
      shake = Math.max(shake, 5);
      return;
    }

    var lastShotCrit = false;
    if (wp.mag && !noAmmo){
      player.ammo[slot] = Math.max(0, (player.ammo[slot] || 0) - 1);
      if (wp.lastCrit && player.ammo[slot] === 0) lastShotCrit = true;
      if (player.ammo[slot] === 0) player.reloadT = wp.reload;
      syncHud();
    }

    var lvMul = 1 + (wp.cls === '手枪' || wp.cls === '冲锋枪' ? 0.30 : 0.15) * ((player.wlv[slot] || 1) - 1);
    var shots = wp.burst || 1;
    var pellets = wp.pellets + (player.stormT > 0 ? 8 : 0);
    var lastB = null;
    for (var st = 0; st < shots; st++){
      var shotAng = base + (shots > 1 ? (st - (shots - 1) / 2) * 0.035 : 0);
      for (var p = 0; p < pellets; p++){
        var a = shotAng + (Math.random() - 0.5) * wp.spread * 2;
        var spd = wp.speed * (0.92 + Math.random() * 0.16);
        var b = {
          x: bx, y: by, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          dmg: wp.dmg * dmgMul() * lvMul,
          life: wp.life, maxLife: wp.life,
          color: wp.color, size: wp.size,
          pierce: wp.pierce, foe: false, hit: [],
          critBonus: wp.critBonus || 0, closeBonus: wp.closeBonus || 0,
          fullBonus: wp.fullBonus || 0, knock: wp.knock || 0, traveled: 0,
          longRange: wp.longRange || 0, burn: wp.burn || 0,
          firePool: !!wp.firePool, gravity: !!wp.gravity,
          poison: wp.poison || 0, ricochet: wp.ricochet || 0, bounces: 0,
          rocket: wp.rocket || 0, blast: wp.blast || 0, selfDamage: wp.selfDamage || 0,
          lastCrit: lastShotCrit
        };
        if (wp.chain){
          b.chainLeft = (player.wlv[slot] || 1);
          b.chainCounts = {};
        }
        if (player.ultChainPending){
          b.chainLeft = 20; b.chainGrow = true; b.chainCounts = {}; b.pierce = 0;
          player.ultChainPending = false;
        }
        if (player.ultScatterPending){ b.scatter = 20; player.ultScatterPending = false; }
        bullets.push(b);
        lastB = b;
        weaponAttack(wp);
      }
    }
    if (player.twinT > 0 && lastB && !wp.laser){
      var tb = {};
      for (var tk in lastB) tb[tk] = lastB[tk];
      tb.x = player.px + Math.cos(base) * 18 - Math.cos(perp) * 15;
      tb.y = player.py - 24 + Math.sin(base) * 18 - Math.sin(perp) * 15;
      tb.hit = []; tb.chainCounts = {};
      bullets.push(tb); weaponAttack(wp);
    }
    // 回响之瞳：随机方向复制一发同型子弹
    var echoChance = rv('echo');
    if (lastB && echoChance > 0 && Math.random() < echoChance){
      var eb = {};
      for (var bk in lastB) eb[bk] = lastB[bk];
      var ea = Math.random() * Math.PI * 2;
      var esp = wp.speed;
      eb.x = bx; eb.y = by;
      eb.vx = Math.cos(ea) * esp; eb.vy = Math.sin(ea) * esp;
      eb.hit = []; eb.bounces = 0; eb.traveled = 0; eb.lastCrit = false;
      eb.echo = true;
      bullets.push(eb);
      weaponAttack(wp);
      addFx(bx, by, '#b98cff', 7);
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

  function fireLaser(wp, base, bx, by, wMul){
    var wmul = wMul || 1;
    var ex = bx, ey = by;
    var step = 10, maxD = 1600;
    for (var d = 0; d < maxD; d += step){
      var nx = bx + Math.cos(base) * (d + step);
      var ny = by + Math.sin(base) * (d + step);
      if (solidAt(Math.floor(nx / TILE), Math.floor(ny / TILE))) break;
      ex = nx; ey = ny;
    }
    effects.push({ type: 'laser', x1: bx, y1: by, x2: ex, y2: ey, life: 0.18, max: 0.18, color: wp.color, w: wmul });
    var lvMul = 1 + (wp.cls === '手枪' || wp.cls === '冲锋枪' ? 0.30 : 0.15) * ((player.wlv[player.idx] || 1) - 1);
    for (var i = 0; i < enemies.length; i++){
      var e = enemies[i];
      if (e.dead) continue;
      if (distToSegment(e.px, e.py - 18, bx, by, ex, ey) < e.r + 7 * wmul){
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
        hitEnemy(e, dmg * falloff, angTo(x, y, e.px, e.py - 18), false, true, true);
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
  function addText(x, y, s, color, life, size, shrink){
    texts.push({ x: x, y: y, s: s, color: color, life: life, max: life, size: size || 14, shrink: !!shrink });
  }

  function rollEliteRelic(){
    var missing = [], up = [];
    for (var i = 0; i < RELIC_KEYS.length; i++){
      var lv = rlv(RELIC_KEYS[i]);
      if (lv === 0) missing.push(RELIC_KEYS[i]);
      else if (lv < 3) up.push(RELIC_KEYS[i]);
    }
    if (!missing.length && !up.length) return { kind: 'gold' };
    if (missing.length && (!up.length || Math.random() < 0.55))
      return { kind: 'new', id: missing[rnd(missing.length)] };
    if (up.length) return { kind: 'upgrade', id: up[rnd(up.length)] };
    return { kind: 'new', id: missing[rnd(missing.length)] };
  }

  function rollBossRelic(){
    var missing = [], up = [];
    for (var i = 0; i < BOSS_RELIC_KEYS.length; i++){
      var id = BOSS_RELIC_KEYS[i], lv = rlv(id);
      if (lv === 0) missing.push(id);
      else if (lv < 3) up.push(id);
    }
    if (!missing.length && !up.length) return { kind: 'gold' };
    if (missing.length && (!up.length || Math.random() < 0.6))
      return { kind: 'new', id: missing[rnd(missing.length)] };
    return { kind: 'upgrade', id: up[rnd(up.length)] };
  }

  function applyRelic(payload){
    if (payload.kind === 'gold'){
      var g = gainGold(60);
      addText(player.px, player.py - 66, '遗物已满 +' + g + ' 金币', '#ffe08a', 1.1);
    } else {
      var r = RELICS[payload.id];
      var maxLv = relicMaxLv(payload.id);
      var nl = payload.kind === 'new' ? 1 : Math.min(maxLv, rlv(payload.id) + 1);
      player.relics[payload.id] = nl;
      addText(player.px, player.py - 78, (nl === 1 ? '获得遗物 ' : '遗物升级 ') + r.name + ' Lv' + nl, r.color, 2.8, 21);
      addText(player.px, player.py - 55, relicDesc(r, nl), '#e2d7f6', 2.8, 16);
      recalcMaxHp();
      syncHud();
      syncRelics();
    }
  }
