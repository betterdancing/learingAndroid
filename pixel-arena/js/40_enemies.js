var mutatedThisWave = {};

var ETYPE = {
  slime:  { hp: 26, speed: 58, dmg: 7,  r: 18, color: '#d45ce0' },
  bat:    { hp: 16, speed: 104, dmg: 5, r: 14, color: '#8a6ce0' },
  golem:  { hp: 84, speed: 34, dmg: 12, r: 26, color: '#b9b2a2' },
  caster: { hp: 34, speed: 46, dmg: 8,  r: 17, color: '#f07a3c', ranged: true }
};

function spawnEnemy(type, x, y){
  var def = ETYPE[type];
  var hpScale = 1 + 0.19 * (wave - 1);
  var spdScale = Math.min(1.55, 1 + 0.007 * wave);
  var mutate = wave >= 20 && !mutatedThisWave[type];
  if (mutate) mutatedThisWave[type] = true;
  var hp = def.hp * hpScale * (mutate ? 10 : 1);
  enemies.push({
    id: uid++, type: type, x: x, y: y,
    hp: hp, maxHp: hp,
    speed: def.speed * spdScale * (mutate ? 1.5 : 1),
    dmg: def.dmg * (mutate ? 1.4 : 1),
    r: def.r * (mutate ? 1.6 : 1),
    color: def.color,
    mutant: mutate, mscale: mutate ? 1.55 : 1,
    flash: 0, orbitCd: 0, pushCd: 0, touchCd: 0,
    shootCd: rnd(1.2, 2.4), seed: rnd(10),
    dead: false, isBoss: false
  });
}

function spawnPoint(){
  var a = rnd(TAU);
  var d = 520 + rnd(170);
  return {
    x: clamp(player.x + Math.cos(a) * d, 40, WORLD_W - 40),
    y: clamp(player.y + Math.sin(a) * d, 50, WORLD_H - 30)
  };
}

function pickType(n){
  var r = Math.random();
  if (n >= 5 && r < 0.14) return 'caster';
  if (n >= 3 && r < 0.34) return 'golem';
  if (r < 0.64) return 'bat';
  return 'slime';
}

function startWave(n){
  wave = n;
  updateHud();
  mutatedThisWave = {};
  if (n % 10 === 0){
    spawnBoss(n / 10);
    waveState = 'boss';
    return;
  }
  var count = Math.min(576, 64 + Math.round(n * 14.08));
  spawnQueue = [];
  for (var i = 0; i < count; i++) spawnQueue.push(pickType(n));
  spawnTimer = 0;
  waveState = 'spawning';
  showBanner('第 ' + n + ' 波', count + ' 只怪物来袭', 1.3);
}

function updateWaves(dt){
  if (waveState === 'spawning'){
    spawnTimer -= dt;
    if (spawnTimer <= 0 && spawnQueue.length && enemies.length < 380){
      var batch = 1;
      if (wave >= 11){
        batch = Math.min(20, 4 + Math.floor((wave - 10) / 2));
        spawnTimer = Math.max(0.01, 0.03 - wave * 0.0004);
      } else {
        spawnTimer = Math.max(0.02, 0.075 - wave * 0.001);
      }
      for (var bs = 0; bs < batch && spawnQueue.length && enemies.length < 380; bs++){
        var sp = spawnPoint();
        spawnEnemy(spawnQueue.pop(), sp.x, sp.y);
      }
    }
    if (!spawnQueue.length && enemies.length === 0){
      waveState = 'clear';
      waveTimer = 1.1;
    }
  } else if (waveState === 'clear'){
    waveTimer -= dt;
    if (waveTimer <= 0) startWave(wave + 1);
  } else if (waveState === 'boss'){
    if (!boss || boss.dead){
      boss = null;
      waveState = 'clear';
      waveTimer = 1.7;
    }
  } else if (waveState === 'idle'){
    waveTimer -= dt;
    if (waveTimer <= 0) startWave(1);
  }
}

function damageEnemy(e, dmg, ang, kb, noSpark){
  if (e.dead) return;
  e.hp -= dmg;
  e.flash = 0.12;
  if (!e.isBoss && kb > 0 && e.pushCd <= 0){
    e.x += Math.cos(ang) * kb;
    e.y += Math.sin(ang) * kb;
    e.x = clamp(e.x, 20, WORLD_W - 20);
    e.y = clamp(e.y, 30, WORLD_H - 20);
    e.pushCd = 0.18;
  }
  if (e.hp <= 0) killEnemy(e);
  if (!noSpark && hasRelic('whetstone') && Math.random() < 0.002){
    spawnSpark(e.x, e.y - 8, dmg * 0.6);
  }
}

function killEnemy(e){
  if (e.dead) return;
  e.dead = true;
  kills++;
  burst(e.x, e.y - 10, e.color, e.isBoss ? 40 : 10, e.isBoss ? 300 : 170);
  if (e.isBoss) onBossKilled(e);
  else {
    rollDrop(e);
    rollSpecialDrop(e);
    if (hasRelic('popcorn') && Math.random() < 0.08) popcornBurst(e);
    if (e.mutant){ rollDrop(e); rollDrop(e); }
  }
  updateHud();
}

function updateEnemies(dt){
  for (var i = enemies.length - 1; i >= 0; i--){
    var e = enemies[i];
    if (e.dead){ enemies.splice(i, 1); continue; }
    if (e.isBoss){ updateBoss(e, dt); continue; }

    e.flash = Math.max(0, e.flash - dt);
    e.orbitCd = Math.max(0, e.orbitCd - dt);
    e.pushCd = Math.max(0, e.pushCd - dt);
    e.touchCd = Math.max(0, e.touchCd - dt);

    var d = Math.sqrt(dist2(e.x, e.y, player.x, player.y));
    var n = nrm(player.x - e.x, player.y - e.y);

    if (e.type === 'caster'){
      if (d > 310){
        e.x += n.x * e.speed * dt;
        e.y += n.y * e.speed * dt;
      } else if (d < 230){
        e.x -= n.x * e.speed * 0.85 * dt;
        e.y -= n.y * e.speed * 0.85 * dt;
      }
      e.shootCd -= dt;
      if (e.shootCd <= 0 && d < 640){
        e.shootCd = 2.4;
        var cnt = (2 + rint(0, 2)) * (e.mutant ? 2 : 1);
        var base = Math.atan2(player.y - e.y, player.x - e.x);
        for (var k = 0; k < cnt; k++){
          var a = base + (k - (cnt - 1) / 2) * 0.17;
          bullets.push({
            x: e.x, y: e.y - 10,
            vx: Math.cos(a) * 235, vy: Math.sin(a) * 235,
            r: 6, dmg: e.dmg, life: 3.6, color: '#ffb04a'
          });
        }
      }
    } else {
      var wob = e.type === 'bat' ? Math.sin(time * 6 + e.seed) * 0.5 : 0;
      e.x += (n.x + Math.cos(time * 3 + e.seed) * wob * 0.2) * e.speed * dt;
      e.y += (n.y + Math.sin(time * 3 + e.seed) * wob * 0.2) * e.speed * dt;
    }

    e.x = clamp(e.x, 20, WORLD_W - 20);
    e.y = clamp(e.y, 30, WORLD_H - 20);

    if (e.touchCd <= 0 && d < e.r + 18){
      hurtPlayer(e.dmg);
      e.touchCd = 0.85;
    }
  }
}

function updateBullets(dt){
  for (var i = bullets.length - 1; i >= 0; i--){
    var b = bullets[i];
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.life <= 0){
      bullets.splice(i, 1);
      continue;
    }
    if (dist2(b.x, b.y, player.x, player.y) <= (b.r + 16) * (b.r + 16)){
      hurtPlayer(b.dmg);
      burst(b.x, b.y, b.color, 5, 110);
      bullets.splice(i, 1);
    }
  }
}

function drawEnemies(){
  for (var i = 0; i < enemies.length; i++){
    var e = enemies[i];
    if (e.dead || e.isBoss) continue;
    var bob = Math.sin(time * 5 + e.seed) * 2;
    var flash = e.flash > 0 && Math.floor(e.flash * 60) % 2 === 0;
    var x = e.x, y = e.y;

    if (e.mutant){
      ctx.save();
      var mp = 0.5 + 0.5 * Math.sin(time * 6 + e.seed);
      ctx.globalAlpha = 0.22 + 0.22 * mp;
      ctx.strokeStyle = '#ff4fd8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y - e.r * 0.55, e.r * 1.3, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    ctx.save();
    if (e.mutant){
      ctx.translate(x, y);
      ctx.scale(1.55, 1.55);
      ctx.translate(-x, -y);
    }
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = '#123015';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, e.r * 0.9, e.r * 0.32, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (e.type === 'slime'){
      var wob = Math.sin(time * 7 + e.seed) * 1.5;
      ctx.fillStyle = '#2b1030';
      ctx.beginPath();
      ctx.moveTo(x - 19, y - 14 + bob);
      ctx.quadraticCurveTo(x - 21, y - 4 + bob, x - 14, y - 1 + bob);
      ctx.quadraticCurveTo(x - 7, y + 3 + bob, x - 1, y - 1 + bob);
      ctx.quadraticCurveTo(x + 6, y + 3 + bob, x + 13, y - 1 + bob);
      ctx.quadraticCurveTo(x + 21, y - 4 + bob, x + 19, y - 14 + bob);
      ctx.quadraticCurveTo(x + 20, y - 31 + bob, x, y - 31 + bob);
      ctx.quadraticCurveTo(x - 20, y - 31 + bob, x - 19, y - 14 + bob);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#d45ce0';
      ctx.beginPath();
      ctx.moveTo(x - 16, y - 14 + bob);
      ctx.quadraticCurveTo(x - 17, y - 5 + bob, x - 11, y - 3 + bob);
      ctx.quadraticCurveTo(x - 5, y + 0 + bob, x, y - 3 + bob);
      ctx.quadraticCurveTo(x + 5, y + 0 + bob, x + 11, y - 3 + bob);
      ctx.quadraticCurveTo(x + 17, y - 5 + bob, x + 16, y - 14 + bob);
      ctx.quadraticCurveTo(x + 17, y - 28 + bob, x, y - 28 + bob);
      ctx.quadraticCurveTo(x - 17, y - 28 + bob, x - 16, y - 14 + bob);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#f6aaf8';
      ctx.beginPath();
      ctx.ellipse(x - 6, y - 23 + bob, 5.5, 3.4, -0.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#b947c6';
      ctx.beginPath();
      ctx.ellipse(x - 18, y - 12 + bob, 4.5, 6, 0.5, 0, TAU);
      ctx.ellipse(x + 18, y - 12 + bob, 4.5, 6, -0.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fdf3ff';
      ctx.beginPath();
      ctx.ellipse(x - 6.5, y - 17 + bob, 4.2, 5, 0, 0, TAU);
      ctx.ellipse(x + 6.5, y - 17 + bob, 4.2, 5, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#220d28';
      ctx.beginPath();
      ctx.ellipse(x - 5.5, y - 16 + bob, 2.2, 3.2, 0, 0, TAU);
      ctx.ellipse(x + 7.5, y - 16 + bob, 2.2, 3.2, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 7, y - 19 + bob, 1.6, 1.6);
      ctx.fillRect(x + 6, y - 19 + bob, 1.6, 1.6);
      ctx.strokeStyle = '#5c1666';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y - 10 + bob, 5.5, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = '#fff6ff';
      ctx.beginPath();
      ctx.moveTo(x - 4.5, y - 9.5 + bob);
      ctx.lineTo(x - 2.5, y - 5.5 + bob);
      ctx.lineTo(x - 1, y - 9.5 + bob);
      ctx.closePath();
      ctx.moveTo(x + 1, y - 9.5 + bob);
      ctx.lineTo(x + 2.5, y - 5.5 + bob);
      ctx.lineTo(x + 4.5, y - 9.5 + bob);
      ctx.closePath();
      ctx.fill();
    } else if (e.type === 'bat'){
      var flap = Math.sin(time * 14 + e.seed);
      var wy = flap * 7;
      for (var side = -1; side <= 1; side += 2){
        ctx.fillStyle = '#241432';
        ctx.beginPath();
        ctx.moveTo(x + side * 6, y - 27 + bob);
        ctx.quadraticCurveTo(x + side * 20, y - 42 - wy + bob, x + side * 35, y - 34 - wy + bob);
        ctx.quadraticCurveTo(x + side * 30, y - 27 - wy * 0.6 + bob, x + side * 33, y - 22 - wy * 0.3 + bob);
        ctx.quadraticCurveTo(x + side * 26, y - 24 + bob, x + side * 25, y - 18 + bob);
        ctx.quadraticCurveTo(x + side * 17, y - 22 + bob, x + side * 8, y - 18 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = flash ? '#ffffff' : '#6b4fa0';
        ctx.beginPath();
        ctx.moveTo(x + side * 7, y - 26 + bob);
        ctx.quadraticCurveTo(x + side * 19, y - 38 - wy + bob, x + side * 31, y - 32 - wy + bob);
        ctx.quadraticCurveTo(x + side * 26, y - 26 - wy * 0.6 + bob, x + side * 29, y - 23 - wy * 0.3 + bob);
        ctx.quadraticCurveTo(x + side * 22, y - 24 + bob, x + side * 21, y - 20 + bob);
        ctx.quadraticCurveTo(x + side * 15, y - 23 + bob, x + side * 8, y - 20 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#3a2456';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + side * 7, y - 25 + bob);
        ctx.lineTo(x + side * 31, y - 32 - wy + bob);
        ctx.moveTo(x + side * 7, y - 23 + bob);
        ctx.lineTo(x + side * 29, y - 23 - wy * 0.3 + bob);
        ctx.stroke();
      }
      ctx.fillStyle = '#241432';
      ctx.beginPath();
      ctx.ellipse(x, y - 24 + bob, 9, 12, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#8a6ce0';
      ctx.beginPath();
      ctx.ellipse(x, y - 24 + bob, 7, 10, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#5a3f96';
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 32 + bob);
      ctx.lineTo(x - 10, y - 43 + bob);
      ctx.lineTo(x - 2, y - 34 + bob);
      ctx.closePath();
      ctx.moveTo(x + 7, y - 32 + bob);
      ctx.lineTo(x + 10, y - 43 + bob);
      ctx.lineTo(x + 2, y - 34 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe14d';
      ctx.beginPath();
      ctx.ellipse(x - 3.5, y - 26 + bob, 2.2, 2.8, 0, 0, TAU);
      ctx.ellipse(x + 3.5, y - 26 + bob, 2.2, 2.8, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#1a0d22';
      ctx.fillRect(x - 3.7, y - 27 + bob, 1, 2.4);
      ctx.fillRect(x + 3.1, y - 27 + bob, 1, 2.4);
      ctx.fillStyle = '#fff6ff';
      ctx.beginPath();
      ctx.moveTo(x - 3, y - 19 + bob);
      ctx.lineTo(x - 1.6, y - 14.5 + bob);
      ctx.lineTo(x - 0.2, y - 19 + bob);
      ctx.closePath();
      ctx.moveTo(x + 0.2, y - 19 + bob);
      ctx.lineTo(x + 1.6, y - 14.5 + bob);
      ctx.lineTo(x + 3, y - 19 + bob);
      ctx.closePath();
      ctx.fill();
    } else if (e.type === 'golem'){
      ctx.fillStyle = '#2f2f27';
      ctx.fillRect(x - 21, y - 20 + bob, 16, 20);
      ctx.fillRect(x + 5, y - 20 + bob, 16, 20);
      ctx.fillStyle = flash ? '#ffffff' : '#8f887a';
      ctx.fillRect(x - 18, y - 18 + bob, 11, 15);
      ctx.fillRect(x + 7, y - 18 + bob, 11, 15);
      ctx.fillStyle = '#2f2f27';
      ctx.fillRect(x - 35, y - 44 + bob, 14, 32);
      ctx.fillRect(x + 21, y - 44 + bob, 14, 32);
      ctx.fillStyle = flash ? '#ffffff' : '#9a9385';
      ctx.fillRect(x - 32, y - 42 + bob, 9, 26);
      ctx.fillRect(x + 23, y - 42 + bob, 9, 26);
      ctx.beginPath();
      ctx.arc(x - 28, y - 12 + bob, 9, 0, TAU);
      ctx.arc(x + 28, y - 12 + bob, 9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2f2f27';
      ctx.beginPath();
      ctx.moveTo(x - 28, y - 12 + bob);
      ctx.lineTo(x - 33, y - 34 + bob);
      ctx.lineTo(x - 22, y - 49 + bob);
      ctx.lineTo(x - 4, y - 53 + bob);
      ctx.lineTo(x + 18, y - 49 + bob);
      ctx.lineTo(x + 31, y - 35 + bob);
      ctx.lineTo(x + 28, y - 12 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#b9b2a2';
      ctx.beginPath();
      ctx.moveTo(x - 24, y - 14 + bob);
      ctx.lineTo(x - 28, y - 33 + bob);
      ctx.lineTo(x - 18, y - 45 + bob);
      ctx.lineTo(x - 2, y - 48 + bob);
      ctx.lineTo(x + 15, y - 45 + bob);
      ctx.lineTo(x + 26, y - 33 + bob);
      ctx.lineTo(x + 24, y - 14 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#d8d2c4';
      ctx.beginPath();
      ctx.ellipse(x - 27, y - 41 + bob, 11, 8, -0.4, 0, TAU);
      ctx.ellipse(x + 27, y - 41 + bob, 11, 8, 0.4, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#6b6458';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 39 + bob);
      ctx.lineTo(x - 8, y - 32 + bob);
      ctx.lineTo(x - 13, y - 25 + bob);
      ctx.moveTo(x + 12, y - 42 + bob);
      ctx.lineTo(x + 7, y - 35 + bob);
      ctx.lineTo(x + 13, y - 29 + bob);
      ctx.stroke();
      ctx.fillStyle = flash ? '#ffffff' : '#8a8376';
      ctx.fillRect(x - 17, y - 42 + bob, 34, 6);
      ctx.fillStyle = '#ff7a3c';
      ctx.fillRect(x - 12, y - 36 + bob, 8, 6);
      ctx.fillRect(x + 4, y - 36 + bob, 8, 6);
      ctx.fillStyle = '#ffd06a';
      ctx.fillRect(x - 10, y - 35 + bob, 3, 3);
      ctx.fillRect(x + 6, y - 35 + bob, 3, 3);
      ctx.fillStyle = '#3c3830';
      ctx.fillRect(x - 10, y - 24 + bob, 20, 4);
      ctx.fillStyle = '#6b6458';
      for (var t2 = 0; t2 < 5; t2++){
        ctx.fillRect(x - 9 + t2 * 4, y - 24 + bob, 2, 3);
      }
    } else {
      ctx.fillStyle = '#3a1a10';
      ctx.beginPath();
      ctx.moveTo(x, y - 48 + bob);
      ctx.lineTo(x - 13, y - 36 + bob);
      ctx.lineTo(x - 21, y + bob);
      ctx.lineTo(x + 21, y + bob);
      ctx.lineTo(x + 13, y - 36 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#d4642c';
      ctx.beginPath();
      ctx.moveTo(x, y - 43 + bob);
      ctx.lineTo(x - 10, y - 33 + bob);
      ctx.lineTo(x - 17, y - 3 + bob);
      ctx.lineTo(x + 17, y - 3 + bob);
      ctx.lineTo(x + 10, y - 33 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#ff9a48';
      ctx.beginPath();
      ctx.moveTo(x, y - 40 + bob);
      ctx.lineTo(x - 4, y - 12 + bob);
      ctx.lineTo(x + 4, y - 12 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6e2a0e';
      ctx.fillRect(x - 18, y - 5 + bob, 36, 5);
      ctx.fillStyle = '#24100a';
      ctx.beginPath();
      ctx.ellipse(x, y - 33 + bob, 9, 10, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffe14d';
      ctx.beginPath();
      ctx.ellipse(x - 3.5, y - 34 + bob, 2, 2.6, 0, 0, TAU);
      ctx.ellipse(x + 3.5, y - 34 + bob, 2, 2.6, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#b8552a';
      ctx.beginPath();
      ctx.ellipse(x - 13, y - 22 + bob, 5, 9, 0.4, 0, TAU);
      ctx.ellipse(x + 13, y - 22 + bob, 5, 9, -0.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f0b080';
      ctx.beginPath();
      ctx.arc(x - 16, y - 14 + bob, 3, 0, TAU);
      ctx.arc(x + 16, y - 14 + bob, 3, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#4a2a12';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 19, y - 46 + bob);
      ctx.lineTo(x + 19, y + bob);
      ctx.stroke();
      ctx.strokeStyle = '#c9a24a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 19, y - 44 + bob);
      ctx.lineTo(x + 19, y - 4 + bob);
      ctx.stroke();
      var orb = 0.6 + 0.4 * Math.sin(time * 6 + e.seed);
      ctx.globalAlpha = 0.35 * orb;
      ctx.fillStyle = '#ffd75e';
      ctx.beginPath();
      ctx.arc(x + 19, y - 50 + bob, 9, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = flash ? '#ffffff' : '#ffcf4a';
      ctx.beginPath();
      ctx.arc(x + 19, y - 50 + bob, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff6cf';
      ctx.fillRect(x + 17, y - 52 + bob, 2, 2);
    }
    ctx.restore();

    if (e.hp < e.maxHp){
      var w = e.r * 2;
      var p = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = '#1a0d16';
      ctx.fillRect(x - w / 2 - 1, y - e.r - 22, w + 2, 5);
      ctx.fillStyle = '#ff6b7d';
      ctx.fillRect(x - w / 2, y - e.r - 21, w * p, 3);
    }
  }
}

function drawBullets(){
  for (var i = 0; i < bullets.length; i++){
    var b = bullets[i];
    var pulse = 0.75 + 0.25 * Math.sin(time * 12 + i);
    ctx.globalAlpha = 0.35 * pulse;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 2, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#2a1408';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r + 1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff3d0';
    ctx.fillRect(b.x - 1, b.y - 1, 2, 2);
  }
}
