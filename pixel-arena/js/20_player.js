var ORB_DEF = {
  white: { value: 1, min: 4, max: 5, color: '#f4f7ff', glow: '#cfd8ff' },
  red:   { value: 3, min: 5, max: 6, color: '#ff4d5e', glow: '#a01830' },
  gold:  { value: 8, min: 7, max: 8, color: '#ffd75e', glow: '#e8a72a' },
  heart: { value: 0, min: 7, max: 8, color: '#ff7a98', glow: '#c02c4c' }
};

function atkMul(){ return player ? 1 + 0.2 * player.up.dmg + (player.bonusAtk || 0) : 1; }

function createPlayer(){
  return {
    x: WORLD_W / 2, y: WORLD_H / 2,
    r: 16,
    hp: 100, maxHp: 100,
    speed: 175,
    level: 1, xp: 0, need: 6,
    magnet: 80,
    dir: 'down',
    faceVec: { x: 0, y: 1 },
    moving: false,
    invT: 0,
    anim: 0,
    swordCd: 0.5,
    orbitA: 0,
    thunderCd: 1.4,
    purpleCd: 1.0,
    bonusAtk: 0,
    bonusHpMul: 1,
    orbitExtra: 0,
    orbitDmgMul: 1,
    orbitDmgStacks: 0,
    thunderExtra: 0,
    purpleExtra: 0,
    swordShard: 0,
    swordShardCount: 0,
    orbitTurn: 0,
    relics: {},
    purpleBurst: 0,
    purpleBurstT: 0,
    up: { sword: 1, orbit: 0, thunder: 0, purple: 0, xp: 0, speed: 0, magnet: 0, vitality: 0, dmg: 0 }
  };
}

function spawnOrb(x, y, kind){
  var def = ORB_DEF[kind];
  orbs.push({
    x: x, y: y, kind: kind,
    value: def.value,
    size: rint(def.min, def.max),
    color: def.color,
    glow: def.glow,
    seed: rnd(10),
    t: 0
  });
}

function orbKind(){
  if (wave >= 20 && Math.random() < 0.8) return 'gold';
  var t = clamp(wave / 60, 0, 1);
  var gold = 0.02 + 0.18 * t;
  var red = 0.18 + 0.18 * t;
  var r = Math.random();
  return r < gold ? 'gold' : (r < gold + red ? 'red' : 'white');
}

function rollDrop(e){
  if (Math.random() < 0.04) spawnOrb(e.x, e.y, 'heart');
  spawnOrb(e.x + rnd(-10, 10), e.y + rnd(-10, 10), orbKind());
  spawnOrb(e.x + rnd(-10, 10), e.y + rnd(-10, 10), orbKind());
}

function forceLevelUpOne(){
  var remain = player.need - player.xp;
  if (remain < 1) remain = 1;
  gainXp(remain);
}

function spawnChest(){
  if (!player) return;
  for (var tries = 0; tries < 24; tries++){
    var a = rnd(TAU), d = rnd(200, 620);
    var x = clamp(player.x + Math.cos(a) * d, 60, WORLD_W - 60);
    var y = clamp(player.y + Math.sin(a) * d, 80, WORLD_H - 50);
    if (dist2(x, y, player.x, player.y) < 150 * 150) continue;
    chests.push({ x: x, y: y, t: 30, max: 30, seed: rnd(10) });
    return;
  }
}

function updateChests(dt){
  if (!player) return;
  chestTimer -= dt;
  if (chestTimer <= 0){
    chestTimer = 13 + Math.random() * 7;
    spawnChest();
  }
  for (var i = chests.length - 1; i >= 0; i--){
    var c = chests[i];
    c.t -= dt;
    if (c.t <= 0){ chests.splice(i, 1); continue; }
    if (dist2(c.x, c.y, player.x, player.y) < 48 * 48){
      var n = 3 + rint(0, 3);
      for (var k = 0; k < n; k++){
        spawnOrb(c.x + rnd(-26, 26), c.y + rnd(-26, 26), orbKind());
      }
      burst(c.x, c.y - 10, '#ffd75e', 16, 190);
      addText(c.x, c.y - 44, '宝箱!', '#ffe9a0');
      chests.splice(i, 1);
    }
  }
}

function drawChests(){
  for (var i = 0; i < chests.length; i++){
    var c = chests[i];
    if (c.t < 5 && Math.floor(c.t * 6) % 2 === 0) continue;
    var bob = Math.sin(time * 3 + c.seed) * 2;
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.12 * Math.sin(time * 4 + c.seed);
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath();
    ctx.arc(c.x, c.y - 12 + bob, 26, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3a2412';
    ctx.fillRect(c.x - 17, c.y - 24 + bob, 34, 26);
    ctx.fillStyle = '#a86f2e';
    ctx.fillRect(c.x - 14, c.y - 21 + bob, 28, 20);
    ctx.fillStyle = '#d99a45';
    ctx.fillRect(c.x - 14, c.y - 21 + bob, 28, 6);
    ctx.fillStyle = '#e8c04a';
    ctx.fillRect(c.x - 2, c.y - 17 + bob, 4, 9);
    ctx.fillStyle = '#6b4a18';
    ctx.fillRect(c.x - 3, c.y - 9 + bob, 6, 6);
    ctx.restore();
  }
}

function collectOrb(o){
  if (o.kind === 'heart'){
    player.hp = Math.min(player.maxHp, player.hp + 12);
    addText(player.x, player.y - 54, '+12', '#ff9ab0');
  } else {
    gainXp(o.value);
    addText(player.x, player.y - 54, '+' + Math.round(o.value * (1 + 0.2 * player.up.xp)), o.color);
  }
  burst(o.x, o.y, o.color, 4, 70);
  updateHud();
}

function gainXp(v){
  if (!player) return;
  player.xp += v * (1 + 0.2 * player.up.xp);
  while (player.xp >= player.need){
    player.xp -= player.need;
    player.level++;
    player.need = Math.round(player.need * 1.38 + 3);
    player.hp = player.maxHp;
    pendingLevels++;
  }
  if (pendingLevels > 0 && state === 'playing') openLevelUp();
  updateHud();
}

function updateOrbs(dt){
  var mag = player.magnet * (1 + 0.5 * player.up.magnet);
  for (var i = orbs.length - 1; i >= 0; i--){
    var o = orbs[i];
    o.t += dt;
    var d = Math.sqrt(dist2(o.x, o.y, player.x, player.y));
    if (d < mag){
      var n = nrm(player.x - o.x, player.y - o.y);
      var pull = 280 + (mag - d) * 2.4;
      o.x += n.x * pull * dt;
      o.y += n.y * pull * dt;
    }
    if (d < 24){
      collectOrb(o);
      orbs.splice(i, 1);
    }
  }
}

function updatePlayer(dt){
  var dx = 0, dy = 0;
  if (keys['KeyW'] || keys['ArrowUp']) dy -= 1;
  if (keys['KeyS'] || keys['ArrowDown']) dy += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) dx -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) dx += 1;
  var moving = dx !== 0 || dy !== 0;

  if (moving){
    var n = nrm(dx, dy);
    var sp = player.speed * (1 + 0.2 * player.up.speed);
    player.x += n.x * sp * dt;
    player.y += n.y * sp * dt;
    player.faceVec = n;
    if (Math.abs(n.x) > Math.abs(n.y)) player.dir = n.x > 0 ? 'right' : 'left';
    else player.dir = n.y > 0 ? 'down' : 'up';
    player.anim += dt;
  }
  player.moving = moving;
  player.x = clamp(player.x, 26, WORLD_W - 26);
  player.y = clamp(player.y, 40, WORLD_H - 18);

  if (player.invT > 0) player.invT -= dt;
  updateOrbs(dt);
}

function hurtPlayer(n){
  if (!player || player.invT > 0 || state !== 'playing') return;
  player.hp -= n;
  player.invT = 0.9;
  addShake(7);
  addText(player.x, player.y - 58, '-' + n, '#ff8ea0');
  burst(player.x, player.y - 22, '#ff5c78', 7, 140);
  if (player.hp <= 0){
    player.hp = 0;
    die();
  }
  updateHud();
}

function drawOrbs(){
  for (var i = 0; i < orbs.length; i++){
    var o = orbs[i];
    var pulse = 0.72 + 0.28 * Math.sin(time * 6 + o.seed);
    ctx.globalAlpha = 0.46 * pulse;
    ctx.fillStyle = o.glow;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.size * 2.3, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#132018';
    ctx.fillRect(o.x - o.size / 2 - 1, o.y - o.size / 2 - 1, o.size + 2, o.size + 2);
    if (o.kind === 'gold'){
      var og = ctx.createLinearGradient(o.x - o.size / 2, o.y - o.size / 2, o.x + o.size / 2, o.y + o.size / 2);
      og.addColorStop(0.00, '#ffffff');
      og.addColorStop(0.45, '#ffe98a');
      og.addColorStop(1.00, '#e8a72a');
      ctx.fillStyle = og;
    } else {
      ctx.fillStyle = o.color;
    }
    ctx.fillRect(o.x - o.size / 2, o.y - o.size / 2, o.size, o.size);

    if (o.kind === 'heart'){
      ctx.fillStyle = '#7a1230';
      ctx.fillRect(o.x - 3, o.y - 1, 6, 2);
      ctx.fillRect(o.x - 1, o.y - 3, 2, 6);
      ctx.fillStyle = '#ffd7e0';
      ctx.fillRect(o.x - 3, o.y - 1, 2, 1);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(o.x - o.size / 2 + 1, o.y - o.size / 2 + 1, 1, 1);
    }
  }
}

var ITEM_DEF = {
  magnet:  { ttl: 20, glow: '#ff8a9a', color: '#ff4d5e', label: '小磁铁' },
  orbit:   { ttl: 30, glow: '#9fd8ff', color: '#cfe4ff', label: '环绕飞剑' },
  thunder: { ttl: 30, glow: '#bff2ff', color: '#bfe8ff', label: '天降巨剑' },
  purple:  { ttl: 30, glow: '#c88cff', color: '#8f4ce0', label: '紫霄贯剑' },
  shard:   { ttl: 30, glow: '#ffe066', color: '#ffd75e', label: '主武器碎片' }
};

function spawnItem(x, y, type){
  var def = ITEM_DEF[type];
  if (!def) return;
  items.push({
    type: type, x: x, y: y, t: def.ttl, max: def.ttl,
    seed: rnd(10), pop: 0.35
  });
}

function rollSpecialDrop(e){
  if (Math.random() < 0.01) spawnItem(e.x, e.y, 'magnet');
  if ((player.orbitExtra < 5 || (player.orbitDmgStacks || 0) < 5) && Math.random() < 0.005) spawnItem(e.x, e.y, 'orbit');
  if (player.thunderExtra < 3 && Math.random() < 0.002) spawnItem(e.x, e.y, 'thunder');
  if (player.purpleExtra < 3 && Math.random() < 0.002) spawnItem(e.x, e.y, 'purple');
  if (player.swordShard < 5 && Math.random() < 0.002) spawnItem(e.x, e.y, 'shard');
}

function collectAllOrbs(){
  if (!orbs.length) return 0;
  var xp = 0, heal = 0, n = orbs.length;
  for (var i = 0; i < orbs.length; i++){
    var o = orbs[i];
    if (o.kind === 'heart') heal += 12;
    else xp += o.value;
    burst(o.x, o.y, o.color, 2, 60);
  }
  orbs = [];
  if (heal > 0) player.hp = Math.min(player.maxHp, player.hp + heal);
  if (xp > 0) gainXp(xp);
  updateHud();
  return n;
}

function applyItem(it){
  var label = ITEM_DEF[it.type].label;
  if (it.type === 'magnet'){
    var n = collectAllOrbs();
    var extra = 0;
    for (var mi = items.length - 1; mi >= 0; mi--){
      var other = items[mi];
      if (other === it || other.type === 'magnet' || other.dead) continue;
      other.dead = true;
      extra++;
      applyItem(other);
    }
    addText(player.x, player.y - 62, '全图吸取 ' + (n + extra) + ' 个掉落', '#ffb3bd');
  } else if (it.type === 'orbit'){
    if (player.orbitExtra < 5){
      player.orbitExtra++;
      addText(player.x, player.y - 62, label + ' +1（额外 ' + player.orbitExtra + '）', '#bfe6ff');
    } else if ((player.orbitDmgStacks || 0) < 5){
      player.orbitDmgStacks = (player.orbitDmgStacks || 0) + 1;
      player.orbitDmgMul *= 1.1;
      addText(player.x, player.y - 62, '飞剑攻击 +10%（' + player.orbitDmgStacks + '/5）', '#bfe6ff');
    }
  } else if (it.type === 'thunder'){
    player.thunderExtra = Math.min(3, player.thunderExtra + 1);
    addText(player.x, player.y - 62, label + ' 强化 ' + player.thunderExtra + '/3', '#bff2ff');
  } else if (it.type === 'purple'){
    if (player.purpleExtra < 3) player.purpleExtra++;
    var t = ['', '30%', '60%', '100%'][player.purpleExtra];
    addText(player.x, player.y - 62, player.purpleExtra === 1 ? '紫剑 · 反向剑 +1' : '反向紫剑伤害 ' + t, '#d9b8ff');
  } else if (it.type === 'shard'){
    player.swordShard = Math.min(5, player.swordShard + 1);
    addText(player.x, player.y - 62, label + ' 剑气环 ' + player.swordShard + '/5', '#ffe9a0');
  }
  burst(it.x, it.y - 8, ITEM_DEF[it.type].glow, 16, 180);
  addShake(3);
}

function updateItems(dt){
  for (var i = items.length - 1; i >= 0; i--){
    var it = items[i];
    if (it.dead){ items.splice(i, 1); continue; }
    it.t -= dt;
    it.pop = Math.max(0, it.pop - dt);
    if (it.t <= 0){
      burst(it.x, it.y - 6, '#8a9a8a', 5, 70);
      items.splice(i, 1);
      continue;
    }
    if (dist2(it.x, it.y, player.x, player.y) < 34 * 34){
      applyItem(it);
      items.splice(i, 1);
    }
  }
}

function drawItems(){
  for (var i = 0; i < items.length; i++){
    var it = items[i];
    if (it.dead) continue;
    var def = ITEM_DEF[it.type];
    var bob = Math.sin(time * 4 + it.seed) * 3;
    var x = it.x, y = it.y + bob;
    var pulse = 0.6 + 0.4 * Math.sin(time * 6 + it.seed);
    ctx.save();
    ctx.globalAlpha = 0.30 + 0.22 * pulse;
    ctx.fillStyle = def.glow;
    ctx.beginPath();
    ctx.arc(x, y - 10, 22 + 5 * pulse, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, it.y + 3, 15, 6, 0, 0, TAU);
    ctx.stroke();

    if (it.type === 'magnet'){
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#1a0d12';
      ctx.beginPath();
      ctx.arc(x, y - 14, 9, 0.12 * Math.PI, 0.88 * Math.PI, true);
      ctx.stroke();
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(x, y - 14, 9, 0.12 * Math.PI, 0.88 * Math.PI, true);
      ctx.stroke();
      ctx.fillStyle = '#e8eef5';
      ctx.fillRect(x - 12, y - 14, 6, 8);
      ctx.fillRect(x + 6, y - 14, 6, 8);
    } else if (it.type === 'orbit'){
      ctx.translate(x, y);
      drawSwordShape(30, 5, def.color, '#ffffff', '#c9a24a', def.glow, 1);
    } else if (it.type === 'thunder'){
      ctx.translate(x, y + 16);
      ctx.rotate(Math.PI * 0.5);
      drawSwordShape(36, 7, def.color, '#ffffff', '#ffd75e', def.glow, 1);
    } else if (it.type === 'purple'){
      ctx.translate(x, y);
      drawSwordShape(30, 5, def.color, '#e0c4ff', '#c9a24a', def.glow, 1);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y - 8, 13, -2.4, 0.4);
      ctx.stroke();
      strokeRainbowArc(x, y - 8, 9, 0, TAU, 3.5, 1);
    }
    ctx.restore();
  }
}

function drawPlayer(){
  if (!player) return;
  var row = 0, n = 6, fps = 6, flip = false;
  if (player.moving){
    if (player.dir === 'up'){ row = 4; n = 6; fps = 10; }
    else if (player.dir === 'down'){ row = 1; n = 8; fps = 11; }
    else { row = 3; n = 6; fps = 10; flip = player.dir === 'left'; }
  } else {
    if (player.dir === 'up'){ row = 4; n = 6; fps = 0; }
    else if (player.dir === 'left' || player.dir === 'right'){ row = 3; n = 6; fps = 0; flip = player.dir === 'left'; }
  }
  var f = fps > 0 ? Math.floor(player.anim * fps) % n : 0;

  ctx.save();
  ctx.globalAlpha = 0.30;
  ctx.fillStyle = '#123015';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y, 18, 6, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;

  if (player.invT > 0 && Math.floor(player.invT * 16) % 2 === 0) ctx.globalAlpha = 0.42;
  ctx.translate(player.x, player.y + 6);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(sheet, f * 72, row * 72, 72, 72, -36, -63, 72, 72);
  ctx.restore();
}
