var BOSS_HP = [0, 15000, 45000, 105000, 220000, 420000];
var BOSS_NAME = ['', '巨影守卫', '雷角暴君', '深渊剑主', '终焉剑皇', '混沌剑神'];
var BOSS_MAIN = ['', '#5a2a7a', '#7a2a2a', '#352a6e', '#6e0f2a', '#3a1450'];
var BOSS_DARK = ['', '#2c1240', '#3a1212', '#1b1436', '#30060f', '#180822'];
var BOSS_EYE  = ['', '#ff5ad0', '#ffb23a', '#ff4a6a', '#ffe04a', '#7fe8ff'];
var winTimer = 0;

function spawnBoss(idx){
  var b = {
    id: uid++, isBoss: true, bossIdx: idx, type: 'boss',
    name: BOSS_NAME[idx],
    x: clamp(player.x + 420, 240, WORLD_W - 240),
    y: clamp(player.y - 260, 280, WORLD_H - 220),
    hp: BOSS_HP[idx], maxHp: BOSS_HP[idx],
    r: idx >= 5 ? 120 : (idx === 4 ? 108 : 92), speed: idx >= 5 ? 58 : (idx === 4 ? 56 : 48), dmg: 0,
    flash: 0, orbitCd: 0, pushCd: 0, touchCd: 0,
    state: 'idle', st: 0, cd: 1.8, skill: null,
    phase: 0, seed: rnd(10), dead: false,
    warn: null, volleyT: 0, jumpT: 0, chargeT: 0,
    jx0: 0, jy0: 0, jx1: 0, jy1: 0,
    chargeDir: { x: 1, y: 0 }, hitPlayer: false
  };
  boss = b;
  enemies.push(b);
  setBossBar(b);
  showBanner(b.name, idx >= 5 ? '最终 BOSS 来袭' : 'BOSS 来袭', 2.0);
}

function chooseSkill(b){
  var d = Math.sqrt(dist2(b.x, b.y, player.x, player.y));
  var r = Math.random();
  if (d < 280 && r < 0.45) return 'melee';
  if (r < 0.70) return 'volley';
  if (r < 0.87) return 'slam';
  return 'charge';
}

function beginSkill(b, skill){
  b.skill = skill;
  b.state = 'windup';
  b.warn = null;
  b.hitPlayer = false;

  if (skill === 'melee'){
    b.st = 0.7;
    b.warn = { type: 'melee', ang: Math.atan2(player.y - b.y, player.x - b.x), r: 235, spread: 1.15 };
  } else if (skill === 'volley'){
    b.st = 0.55;
    b.warn = { type: 'volley', r: 150 };
  } else if (skill === 'slam'){
    b.st = 0.95;
    b.jx1 = clamp(player.x, 220, WORLD_W - 220);
    b.jy1 = clamp(player.y, 260, WORLD_H - 200);
    b.warn = { type: 'slam', x: b.jx1, y: b.jy1, r: 170 };
  } else {
    b.st = 1.0;
    var a = Math.atan2(player.y - b.y, player.x - b.x);
    b.chargeDir = { x: Math.cos(a), y: Math.sin(a) };
    b.warn = { type: 'charge', ang: a, len: 760, w: 110 };
  }
}

function executeSkill(b){
  if (b.skill === 'melee'){
    var ang = b.warn.ang;
    var d = Math.sqrt(dist2(b.x, b.y, player.x, player.y));
    var pa = Math.atan2(player.y - b.y, player.x - b.x);
    var diff = Math.abs(((pa - ang + Math.PI * 3) % TAU) - Math.PI);
    if (d < b.warn.r + 16 && diff < b.warn.spread){
      hurtPlayer(20);
    }
    burst(b.x + Math.cos(ang) * 150, b.y + Math.sin(ang) * 150, '#ff9a5a', 18, 260);
    addShake(6);
    b.state = 'recover';
    b.st = 0.65;
  } else if (b.skill === 'volley'){
    b.state = 'action';
    b.phase = 0;
    b.volleyT = 0.05;
  } else if (b.skill === 'slam'){
    b.state = 'action';
    b.jumpT = 0;
    b.jx0 = b.x;
    b.jy0 = b.y;
  } else {
    b.state = 'action';
    b.chargeT = 0.72;
  }
}

function bossRecover(b, t){
  b.state = 'recover';
  b.st = t;
  b.warn = null;
}

function updateBoss(b, dt){
  b.flash = Math.max(0, b.flash - dt);
  b.orbitCd = Math.max(0, b.orbitCd - dt);
  b.pushCd = Math.max(0, b.pushCd - dt);
  b.touchCd = Math.max(0, b.touchCd - dt);

  var d = Math.sqrt(dist2(b.x, b.y, player.x, player.y));

  if (b.state === 'idle'){
    b.cd -= dt;
    if (d > 200){
      var n = nrm(player.x - b.x, player.y - b.y);
      b.x += n.x * b.speed * dt;
      b.y += n.y * b.speed * dt;
    }
    if (b.cd <= 0) beginSkill(b, chooseSkill(b));
  } else if (b.state === 'windup'){
    b.st -= dt;
    if (b.skill !== 'slam' && b.skill !== 'charge' && b.warn){
      b.warn.ang = Math.atan2(player.y - b.y, player.x - b.x);
    }
    if (b.st <= 0) executeSkill(b);
  } else if (b.state === 'action'){
    if (b.skill === 'volley'){
      b.volleyT -= dt;
      if (b.volleyT <= 0){
        b.volleyT += 0.22;
        b.phase++;
        var base = Math.atan2(player.y - b.y, player.x - b.x) + b.phase * 0.22;
        for (var i = 0; i < 10; i++){
          var a = base + i * TAU / 10;
          bullets.push({
            x: b.x, y: b.y - 40,
            vx: Math.cos(a) * 215, vy: Math.sin(a) * 215,
            r: 7, dmg: 10, life: 4.2, color: '#ff5a6a', bossBullet: true
          });
        }
        addShake(2);
        if (b.phase >= 3) bossRecover(b, 0.75);
      }
    } else if (b.skill === 'slam'){
      b.jumpT += dt;
      if (b.jumpT < 0.32){
        var k = b.jumpT / 0.32;
        b.x = lerp(b.jx0, b.jx1, k);
        b.y = lerp(b.jy0, b.jy1, k);
        b.z = Math.sin(k * Math.PI) * 110;
      } else {
        b.z = 0;
        if (dist2(b.x, b.y, player.x, player.y) < 186 * 186) hurtPlayer(30);
        burst(b.x, b.y, '#ffb48a', 30, 320);
        burst(b.x, b.y, '#ff6a4a', 16, 200);
        addShake(12);
        bossRecover(b, 0.9);
      }
    } else if (b.skill === 'charge'){
      b.chargeT -= dt;
      var cd = b.chargeDir;
      b.x += cd.x * 900 * dt;
      b.y += cd.y * 900 * dt;
      var cx = clamp(b.x, 120, WORLD_W - 120);
      var cy = clamp(b.y, 140, WORLD_H - 100);
      var hitWall = (cx !== b.x || cy !== b.y);
      b.x = cx; b.y = cy;
      if (!b.hitPlayer && dist2(b.x, b.y, player.x, player.y) < 100 * 100){
        hurtPlayer(25);
        b.hitPlayer = true;
      }
      if (Math.random() < 0.6){
        burst(b.x - cd.x * 60, b.y - cd.y * 60, '#7a3a5a', 2, 120);
      }
      if (b.chargeT <= 0 || hitWall) bossRecover(b, 0.8);
    }
  } else if (b.state === 'recover'){
    b.st -= dt;
    if (b.st <= 0){
      b.state = 'idle';
      b.cd = 1.5 + rnd(0.9);
      b.skill = null;
      b.warn = null;
    }
  }

  if (b.touchCd <= 0 && d < 110){
    hurtPlayer(12);
    b.touchCd = 1.1;
  }
}

function onBossKilled(b){
  addShake(12);
  for (var i = 0; i < 14; i++){
    spawnOrb(b.x + rnd(-90, 90), b.y + rnd(-70, 50), Math.random() < 0.55 ? 'gold' : 'red');
  }
  for (var k = 0; k < 6; k++){
    spawnOrb(b.x + rnd(-70, 70), b.y + rnd(-60, 40), 'heart');
  }
  setBossBar(null);
  forceLevelUpOne();
  if (b.bossIdx <= 4){
    spawnRelicDrop(player.x, player.y);
    if (b.bossIdx === 4) spawnRelicDrop(player.x, player.y);
  }
  showBanner('BOSS 击破', b.name, 2.0);
  if (b.bossIdx >= 5) winTimer = 1.4;
}

function drawBossWarning(b){
  if (!b.warn) return;
  var w = b.warn;
  if (w.type === 'melee'){
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(w.ang);
    ctx.fillStyle = 'rgba(255,64,80,0.26)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, w.r, -w.spread, w.spread);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,110,120,0.75)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  } else if (w.type === 'slam'){
    var p = 1 - b.st / 0.95;
    ctx.save();
    ctx.fillStyle = 'rgba(255,64,80,0.24)';
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,130,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,200,200,0.8)';
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r * clamp(p, 0, 1), 0, TAU);
    ctx.stroke();
    ctx.restore();
  } else if (w.type === 'charge'){
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(w.ang);
    ctx.fillStyle = 'rgba(255,64,80,0.24)';
    ctx.fillRect(0, -w.w / 2, w.len, w.w);
    ctx.strokeStyle = 'rgba(255,120,130,0.7)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, -w.w / 2, w.len, w.w);
    ctx.fillStyle = 'rgba(255,170,170,0.5)';
    for (var i = 0; i < 5; i++){
      ctx.fillRect(80 + i * 130, -w.w / 2, 3, w.w);
    }
    ctx.restore();
  } else if (w.type === 'volley'){
    var a2 = 1 - b.st / 0.55;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,90,106,' + (0.4 + 0.5 * a2) + ')';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(b.x, b.y - 30, w.r + 40 * a2, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBoss(b){
  var x = b.x, y = b.y;
  var idx = b.bossIdx;
  var main = BOSS_MAIN[idx], dark = BOSS_DARK[idx], eye = BOSS_EYE[idx];
  var flash = b.flash > 0 && Math.floor(b.flash * 60) % 2 === 0;
  var bob = Math.sin(time * 2 + b.seed) * 4;
  var z = b.z || 0;
  var glow = 0.6 + 0.4 * Math.sin(time * 5 + b.seed);

  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = '#0d2410';
  var sh = clamp(1 - z / 260, 0.35, 1);
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 110 * sh, 30 * sh, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.translate(0, -z);
  y += bob;

  // 披风
  ctx.fillStyle = 'rgba(12,8,18,0.75)';
  ctx.beginPath();
  ctx.moveTo(x - 78, y - 178);
  ctx.quadraticCurveTo(x - 128, y - 110, x - 116, y - 12);
  ctx.quadraticCurveTo(x - 96, y - 32, x - 78, y - 8);
  ctx.quadraticCurveTo(x - 58, y - 36, x - 40, y - 10);
  ctx.quadraticCurveTo(x - 20, y - 34, x, y - 8);
  ctx.quadraticCurveTo(x + 20, y - 34, x + 40, y - 10);
  ctx.quadraticCurveTo(x + 58, y - 36, x + 78, y - 8);
  ctx.quadraticCurveTo(x + 96, y - 32, x + 116, y - 12);
  ctx.quadraticCurveTo(x + 128, y - 110, x + 78, y - 178);
  ctx.closePath();
  ctx.fill();

  // 腿
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(x - 64, y - 62);
  ctx.lineTo(x - 18, y - 62);
  ctx.lineTo(x - 24, y - 4);
  ctx.lineTo(x - 68, y - 4);
  ctx.closePath();
  ctx.moveTo(x + 18, y - 62);
  ctx.lineTo(x + 64, y - 62);
  ctx.lineTo(x + 68, y - 4);
  ctx.lineTo(x + 24, y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : main;
  ctx.beginPath();
  ctx.moveTo(x - 58, y - 56);
  ctx.lineTo(x - 26, y - 56);
  ctx.lineTo(x - 30, y - 12);
  ctx.lineTo(x - 62, y - 12);
  ctx.closePath();
  ctx.moveTo(x + 26, y - 56);
  ctx.lineTo(x + 58, y - 56);
  ctx.lineTo(x + 62, y - 12);
  ctx.lineTo(x + 30, y - 12);
  ctx.closePath();
  ctx.fill();
  // 脚爪
  ctx.fillStyle = flash ? '#ffffff' : '#d8cfae';
  for (var c = 0; c < 3; c++){
    ctx.beginPath();
    ctx.moveTo(x - 70 + c * 15, y - 6);
    ctx.lineTo(x - 62 + c * 15, y + 8);
    ctx.lineTo(x - 54 + c * 15, y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 24 + c * 15, y - 6);
    ctx.lineTo(x + 32 + c * 15, y + 8);
    ctx.lineTo(x + 40 + c * 15, y - 6);
    ctx.closePath();
    ctx.fill();
  }

  // 手臂
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(x - 92, y - 168);
  ctx.lineTo(x - 132, y - 150);
  ctx.lineTo(x - 120, y - 52);
  ctx.lineTo(x - 96, y - 56);
  ctx.closePath();
  ctx.moveTo(x + 92, y - 168);
  ctx.lineTo(x + 132, y - 150);
  ctx.lineTo(x + 120, y - 52);
  ctx.lineTo(x + 96, y - 56);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : main;
  ctx.beginPath();
  ctx.moveTo(x - 97, y - 160);
  ctx.lineTo(x - 124, y - 146);
  ctx.lineTo(x - 114, y - 64);
  ctx.lineTo(x - 99, y - 66);
  ctx.closePath();
  ctx.moveTo(x + 97, y - 160);
  ctx.lineTo(x + 124, y - 146);
  ctx.lineTo(x + 114, y - 64);
  ctx.lineTo(x + 99, y - 66);
  ctx.closePath();
  ctx.fill();
  // 拳头与爪
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.ellipse(x - 112, y - 52, 18, 20, 0, 0, TAU);
  ctx.ellipse(x + 112, y - 52, 18, 20, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : '#d8cfae';
  for (var q = 0; q < 3; q++){
    ctx.beginPath();
    ctx.moveTo(x - 124 + q * 10, y - 36);
    ctx.lineTo(x - 119 + q * 10, y - 22);
    ctx.lineTo(x - 114 + q * 10, y - 36);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 104 + q * 10, y - 36);
    ctx.lineTo(x + 109 + q * 10, y - 22);
    ctx.lineTo(x + 114 + q * 10, y - 36);
    ctx.closePath();
    ctx.fill();
  }

  // 躯干
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(x - 86, y - 174);
  ctx.quadraticCurveTo(x - 96, y - 130, x - 66, y - 64);
  ctx.lineTo(x + 66, y - 64);
  ctx.quadraticCurveTo(x + 96, y - 130, x + 86, y - 174);
  ctx.quadraticCurveTo(x + 50, y - 192, 0, y - 192);
  ctx.quadraticCurveTo(x - 50, y - 192, x - 86, y - 174);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : main;
  ctx.beginPath();
  ctx.moveTo(x - 78, y - 170);
  ctx.quadraticCurveTo(x - 86, y - 132, x - 58, y - 74);
  ctx.lineTo(x + 58, y - 74);
  ctx.quadraticCurveTo(x + 86, y - 132, x + 78, y - 170);
  ctx.quadraticCurveTo(x + 46, y - 184, 0, y - 184);
  ctx.quadraticCurveTo(x - 46, y - 184, x - 78, y - 170);
  ctx.closePath();
  ctx.fill();
  // 胸甲
  ctx.fillStyle = flash ? '#ffffff' : dark;
  ctx.beginPath();
  ctx.moveTo(x - 46, y - 160);
  ctx.lineTo(x + 46, y - 160);
  ctx.lineTo(x + 34, y - 96);
  ctx.lineTo(0, y - 78);
  ctx.lineTo(x - 34, y - 96);
  ctx.closePath();
  ctx.fill();

  // 肩甲与尖刺
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(x - 120, y - 186);
  ctx.lineTo(x - 74, y - 194);
  ctx.lineTo(x - 62, y - 138);
  ctx.lineTo(x - 112, y - 132);
  ctx.closePath();
  ctx.moveTo(x + 120, y - 186);
  ctx.lineTo(x + 74, y - 194);
  ctx.lineTo(x + 62, y - 138);
  ctx.lineTo(x + 112, y - 132);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : main;
  ctx.beginPath();
  ctx.moveTo(x - 112, y - 180);
  ctx.lineTo(x - 78, y - 186);
  ctx.lineTo(x - 70, y - 144);
  ctx.lineTo(x - 106, y - 140);
  ctx.closePath();
  ctx.moveTo(x + 112, y - 180);
  ctx.lineTo(x + 78, y - 186);
  ctx.lineTo(x + 70, y - 144);
  ctx.lineTo(x + 106, y - 140);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : '#d8cfae';
  ctx.beginPath();
  ctx.moveTo(x - 118, y - 182);
  ctx.lineTo(x - 142, y - 214);
  ctx.lineTo(x - 108, y - 190);
  ctx.closePath();
  ctx.moveTo(x + 118, y - 182);
  ctx.lineTo(x + 142, y - 214);
  ctx.lineTo(x + 108, y - 190);
  ctx.closePath();
  ctx.fill();

  // 头部
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(x - 52, y - 232);
  ctx.quadraticCurveTo(x, y - 246, x + 52, y - 232);
  ctx.lineTo(x + 46, y - 180);
  ctx.quadraticCurveTo(x, y - 166, x - 46, y - 180);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : main;
  ctx.beginPath();
  ctx.moveTo(x - 45, y - 228);
  ctx.quadraticCurveTo(x, y - 240, x + 45, y - 228);
  ctx.lineTo(x + 40, y - 186);
  ctx.quadraticCurveTo(x, y - 174, x - 40, y - 186);
  ctx.closePath();
  ctx.fill();
  // 额甲
  ctx.fillStyle = flash ? '#ffffff' : dark;
  ctx.beginPath();
  ctx.moveTo(x - 38, y - 230);
  ctx.lineTo(x + 38, y - 230);
  ctx.lineTo(x + 28, y - 214);
  ctx.lineTo(x - 28, y - 214);
  ctx.closePath();
  ctx.fill();
  // 下颚与獠牙
  ctx.fillStyle = flash ? '#ffffff' : dark;
  ctx.fillRect(x - 30, y - 194, 60, 14);
  ctx.fillStyle = '#e8e0c8';
  for (var f = 0; f < 5; f++){
    ctx.beginPath();
    ctx.moveTo(x - 26 + f * 13, y - 194);
    ctx.lineTo(x - 20 + f * 13, y - 181);
    ctx.lineTo(x - 14 + f * 13, y - 194);
    ctx.closePath();
    ctx.fill();
  }

  // 角
  ctx.fillStyle = flash ? '#ffffff' : '#d8cfae';
  ctx.beginPath();
  ctx.moveTo(x - 50, y - 226);
  ctx.quadraticCurveTo(x - 78, y - 262, x - 102, y - 276);
  ctx.quadraticCurveTo(x - 82, y - 244, x - 72, y - 220);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 50, y - 226);
  ctx.quadraticCurveTo(x + 78, y - 262, x + 102, y - 276);
  ctx.quadraticCurveTo(x + 82, y - 244, x + 72, y - 220);
  ctx.closePath();
  ctx.fill();

  // 眼睛
  ctx.globalAlpha = 0.35 * glow;
  ctx.fillStyle = eye;
  ctx.fillRect(x - 34, y - 216, 24, 18);
  ctx.fillRect(x + 10, y - 216, 24, 18);
  ctx.globalAlpha = 1;
  ctx.fillStyle = flash ? '#ffffff' : eye;
  ctx.beginPath();
  ctx.ellipse(x - 22, y - 207, 10, 7, -0.12, 0, TAU);
  ctx.ellipse(x + 22, y - 207, 10, 7, 0.12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1a0610';
  ctx.beginPath();
  ctx.ellipse(x - 22, y - 207, 3.5, 6, 0, 0, TAU);
  ctx.ellipse(x + 22, y - 207, 3.5, 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff0f8';
  ctx.fillRect(x - 25, y - 210, 3, 3);
  ctx.fillRect(x + 19, y - 210, 3, 3);

  // 胸口核心
  ctx.fillStyle = flash ? '#ffffff' : dark;
  ctx.beginPath();
  ctx.arc(x, y - 128, 20, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.55 + 0.35 * glow;
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(x, y - 128, 13, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff0f8';
  ctx.beginPath();
  ctx.arc(x - 3, y - 132, 4, 0, TAU);
  ctx.fill();

  ctx.restore();

  if (b.hp < b.maxHp){
    var w = 200, p = clamp(b.hp / b.maxHp, 0, 1);
    ctx.fillStyle = '#1a0d16';
    ctx.fillRect(x - w / 2 - 2, y - 300, w + 4, 10);
    ctx.fillStyle = '#e0405a';
    ctx.fillRect(x - w / 2, y - 298, w * p, 6);
  }
}
