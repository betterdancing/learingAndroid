function segHit(ax, ay, bx, by, cx, cy, r){
  var dx = bx - ax, dy = by - ay;
  var l2 = dx * dx + dy * dy;
  var t = l2 > 0 ? clamp(((cx - ax) * dx + (cy - ay) * dy) / l2, 0, 1) : 0;
  var px = ax + dx * t, py = ay + dy * t;
  return dist2(px, py, cx, cy) <= r * r;
}

function updateWeapons(dt){
  updateSword(dt);
  updateOrbit(dt);
  updateThunder(dt);
  updatePurple(dt);
  updateShots(dt);
  updateZones(dt);
}

function updateSword(dt){
  var lv = player.up.sword;
  if (!lv) return;
  player.swordCd -= dt;
  if (player.swordCd > 0) return;
  var lvEff = Math.min(lv, 3);
  var n = lvEff === 1 ? 1 : (lvEff === 2 ? 3 : 5);
  var ult = lv >= 4;
  var dmg = (14 + lvEff * 8) * (ult ? 2 : 1) * atkMul();
  var wscale = ult ? 1.5 : 1;
  player.swordCd = (ult ? 0.45 : 0.85) / ATK_SPEED;

  var base = aimAngle();
  var spread = n === 1 ? 0 : 0.62;
  for (var i = 0; i < n; i++){
    var t = n === 1 ? 0.5 : i / (n - 1);
    var a = base + (t - 0.5) * spread * 2;
    shots.push({
      type: 'wave', x: player.x, y: player.y - 8,
      vx: Math.cos(a) * 430, vy: Math.sin(a) * 430,
      r: 22 * wscale, dmg: dmg, ang: a, life: 1.15, hits: {}, pierce: 5,
      wscale: wscale, hue: (i * 55 + Math.floor(time * 120)) % 360
    });
    maybeCopyShot(shots[shots.length - 1]);
  }
  player.swingT = 0.2;
  player.swingAng = base;

  if (player.swordShard > 0){
    player.swordShardCount++;
    var need = [0, 10, 8, 6, 5, 3][player.swordShard];
    if (player.swordShardCount >= need){
      player.swordShardCount = 0;
      shots.push({
        type: 'ring', x: player.x, y: player.y - 8,
        vx: 0, vy: 0, r: 24, maxR: 1150, dmg: dmg,
        life: 1.25, max: 1.25, hits: {}, ang: 0
      });
      addShake(3);
    }
  }
}

function updateOrbit(dt){
  var lv = player.up.orbit;
  if (!lv) return;
  var lvEff = Math.min(lv, 3);
  var ult = lv >= 4;
  var count = (lvEff === 1 ? 3 : (lvEff === 2 ? 5 : (ult ? 10 : 7))) + (player.orbitExtra || 0);
  var spin = (ult ? 3.4 : 1.7) * ATK_SPEED;
  var dmg = (11 + lvEff * 7) * (ult ? 2 : 1) * atkMul() * (player.orbitDmgMul || 1);
  var R = 92;
  player.orbitA += spin * dt;
  player.orbitCount = count;
  player.orbitDmg = dmg;
  if (hasRelic('orbitThrow') && enemies.length){
    player.orbitTurn = (player.orbitTurn || 0) + spin * dt;
    if (player.orbitTurn >= Math.PI){
      player.orbitTurn -= Math.PI;
      var ot = nearestEnemy(player.x, player.y, 900);
      if (ot){
        var oa = Math.atan2(ot.y - player.y, ot.x - player.x);
        shots.push({
          type: 'flySword', x: player.x, y: player.y - 8,
          vx: Math.cos(oa) * 720, vy: Math.sin(oa) * 720,
          r: 10, size: 9, dmg: dmg * 1.1, ang: oa,
          bladeLen: ult ? 125 : 50, bladeWid: ult ? 12 : 8,
          life: 1.3, hits: {}, pierce: 1
        });
        maybeCopyShot(shots[shots.length - 1]);
        burst(player.x, player.y - 8, '#dbe6f2', 4, 120);
      }
    }
  }

  var bladeReach = (ult ? 125 : 50) * 0.78;
  for (var i = 0; i < count; i++){
    var a = player.orbitA + i * TAU / count;
    var x = player.x + Math.cos(a) * R;
    var y = player.y - 8 + Math.sin(a) * R * 0.74;
    var tx = x + Math.cos(a) * bladeReach;
    var ty = y + Math.sin(a) * bladeReach;
    for (var j = 0; j < enemies.length; j++){
      var e = enemies[j];
      if (e.dead || e.orbitCd > 0) continue;
      if (segHit(x, y, tx, ty, e.x, e.y, e.r + 13)){
        damageEnemy(e, dmg, Math.atan2(e.y - y, e.x - x), 5);
        e.orbitCd = 0.38;
      }
    }
    if (ult){
      for (var b = bullets.length - 1; b >= 0; b--){
        var bb = bullets[b];
        if (bb.bossBullet) continue;
        if (segHit(x, y, tx, ty, bb.x, bb.y, 22)){
          burst(bb.x, bb.y, '#ffe066', 4, 90);
          bullets.splice(b, 1);
        }
      }
    }
  }
}

function updateThunder(dt){
  var lv = player.up.thunder;
  if (!lv) return;
  player.thunderCd -= dt;
  if (player.thunderCd > 0) return;
  var target = nearestEnemy(player.x, player.y, 780);
  if (!target){ player.thunderCd = 0.25; return; }
  var lvEff = Math.min(lv, 3);
  var ult = lv >= 4;
  var radius = 66 * (1 + 0.2 * (lvEff - 1)) * (ult ? 2 : 1);
  var dmg = 120 * (1 + 0.3 * (lvEff - 1)) * (ult ? 1.5 : 1) * atkMul();
  player.thunderCd = 2.6 / ATK_SPEED * (ult ? 0.75 : 1);
  zones.push({
    type: 'thunderWarn', x: target.x, y: target.y, r: radius,
    t: 0.55, max: 0.55, dmg: dmg, ult: ult
  });
  var ex = player.thunderExtra || 0;
  var others = [];
  for (var oi = 0; oi < enemies.length; oi++){
    var oe = enemies[oi];
    if (oe.dead || oe === target || oe.isBoss) continue;
    others.push(oe);
  }
  others.sort(function(a, b){
    return dist2(a.x, a.y, player.x, player.y) - dist2(b.x, b.y, player.x, player.y);
  });
  for (var k = 0; k < ex; k++){
    var sr = radius * (0.5 + 0.25 * (ex - 1));
    var sd = dmg * (0.2 + 0.2 * (ex - 1));
    var pick = others.length ? others[k % others.length] : target;
    zones.push({
      type: 'thunderWarnSmall',
      x: clamp(pick.x + rnd(-pick.r * 0.4, pick.r * 0.4), 60, WORLD_W - 60),
      y: clamp(pick.y + rnd(-pick.r * 0.4, pick.r * 0.4), 70, WORLD_H - 50),
      r: sr, t: 0.4 + k * 0.06, max: 0.4 + k * 0.06, dmg: sd, ult: false
    });
  }
}

function thunderStrike(z){
  for (var i = 0; i < enemies.length; i++){
    var e = enemies[i];
    if (e.dead) continue;
    if (dist2(z.x, z.y, e.x, e.y) <= (z.r + e.r) * (z.r + e.r)){
      damageEnemy(e, z.dmg, Math.atan2(e.y - z.y, e.x - z.x), 5);
    }
  }
  burst(z.x, z.y, '#ffe066', 22, 250);
  burst(z.x, z.y, '#fff6c0', 12, 170);
  addShake(5);
  if (z.type === 'thunderWarn' && hasRelic('blackhole') && Math.random() < 0.05){
    zones.push({
      type: 'blackhole', x: z.x, y: z.y, r: z.r,
      t: 0.5, max: 0.5, seed: rnd(10)
    });
    addText(z.x, z.y - z.r - 24, '黑洞！', '#d9b8ff');
  }
  if (z.ult){
    zones.push({
      type: 'field', x: z.x, y: z.y, r: z.r, t: 5, max: 5,
      tick: 0.5, dmg: z.dmg * 0.2
    });
  }
}

function firePurpleShot(lv){
  var lvEff = Math.min(lv, 3);
  var ult = lv >= 4;
  var dmg = 50 * (1 + 0.3 * (lvEff - 1)) * (ult ? 1.5 : 1) * atkMul();
  var size = 16 * (1 + 0.3 * (lvEff - 1)) * (ult ? 1.5 : 1);
  var a = aimAngle();
  shots.push({
    type: 'purple', x: player.x, y: player.y - 8,
    vx: Math.cos(a) * 580, vy: Math.sin(a) * 580,
    r: size * 0.75, size: size, dmg: dmg, ang: a,
    life: 3, hits: {}
  });
  maybeCopyShot(shots[shots.length - 1]);
  var ex = player.purpleExtra || 0;
  if (ex > 0){
    var ea = a + Math.PI;
    var pmul = [0, 0.3, 0.6, 1.0][ex];
    shots.push({
      type: 'purple', x: player.x, y: player.y - 8,
      vx: Math.cos(ea) * 580, vy: Math.sin(ea) * 580,
      r: size * 0.75, size: size, dmg: dmg * pmul, ang: ea,
      life: 3, hits: {}, backSword: true
    });
    maybeCopyShot(shots[shots.length - 1]);
  }
  burst(player.x, player.y - 10, '#b06cff', 5, 120);
}

function updatePurple(dt){
  var lv = player.up.purple;
  if (!lv) return;

  if (player.purpleBurst > 0){
    player.purpleBurstT -= dt;
    if (player.purpleBurstT <= 0){
      player.purpleBurstT = 0.11;
      player.purpleBurst--;
      firePurpleShot(lv);
    }
  }

  player.purpleCd -= dt;
  if (player.purpleCd > 0) return;
  var ult = lv >= 4;
  player.purpleCd = 2.2 / ATK_SPEED * (ult ? 0.75 : 1);
  player.purpleBurst = 3;
  player.purpleBurstT = 0;
}

function updateShots(dt){
  for (var i = shots.length - 1; i >= 0; i--){
    var s = shots[i];
    s.life -= dt;
    if (s.type === 'ring'){
      s.r += 940 * dt;
      for (var rj = 0; rj < enemies.length; rj++){
        var re = enemies[rj];
        if (re.dead || s.hits[re.id]) continue;
        var rr = s.r + re.r;
        if (dist2(s.x, s.y, re.x, re.y) <= rr * rr){
          s.hits[re.id] = 1;
          damageEnemy(re, s.dmg, Math.atan2(re.y - s.y, re.x - s.x), 6);
          burst(re.x, re.y - 8, 'hsl(' + Math.floor((s.r * 1.3) % 360) + ',100%,72%)', 4, 120);
        }
      }
      if (s.life <= 0 || s.r > (s.maxR || 1150)) shots.splice(i, 1);
      continue;
    }
    var px = s.x, py = s.y;
    s.x += s.vx * dt;
    s.y += s.vy * dt;

    if (s.life <= 0 || dist2(s.x, s.y, player.x, player.y) > 1500 * 1500){
      shots.splice(i, 1);
      continue;
    }

    var dead = false;
    for (var j = 0; j < enemies.length; j++){
      var e = enemies[j];
      if (e.dead || s.hits[e.id]) continue;
      if (!segHit(px, py, s.x, s.y, e.x, e.y, e.r + s.r)) continue;
      s.hits[e.id] = 1;
      damageEnemy(e, s.dmg, s.ang, 5);
      var hitColor = s.type === 'purple'
        ? '#c88cff'
        : (s.type === 'wave' ? 'hsl(' + (s.hue || 0) + ',100%,72%)' : '#bff4ff');
      burst(e.x, e.y - 8, hitColor, 6, 150);
      if (s.type === 'wave'){
        s.pierce--;
        if (s.pierce <= 0){ dead = true; break; }
      } else if (s.type === 'flySword' || s.type === 'popcorn'){
        burst(e.x, e.y - 8, s.type === 'popcorn' ? '#ff9a35' : '#dbe6f2', 5, 140);
        dead = true;
        break;
      }
    }
    if (dead) shots.splice(i, 1);
  }
}

function updateZones(dt){
  for (var i = zones.length - 1; i >= 0; i--){
    var z = zones[i];
    z.t -= dt;

    if (z.type === 'thunderWarn' || z.type === 'thunderWarnSmall'){
      if (z.t <= 0){ thunderStrike(z); zones.splice(i, 1); }
    } else if (z.type === 'field'){
      z.tick -= dt;
      if (z.tick <= 0){
        z.tick += 0.5;
        for (var j = 0; j < enemies.length; j++){
          var e = enemies[j];
          if (e.dead) continue;
          if (dist2(z.x, z.y, e.x, e.y) <= (z.r + e.r) * (z.r + e.r)){
            damageEnemy(e, z.dmg, Math.atan2(e.y - z.y, e.x - z.x), 0);
          }
        }
      }
      if (z.t <= 0) zones.splice(i, 1);
    } else if (z.type === 'spark' || z.type === 'popcornBoom'){
      if (z.t <= 0) zones.splice(i, 1);
    } else if (z.type === 'blackhole'){
      var br = z.r * 1.25;
      for (var bi = 0; bi < enemies.length; bi++){
        var be = enemies[bi];
        if (be.dead) continue;
        var bd2 = dist2(z.x, z.y, be.x, be.y);
        if (bd2 > br * br) continue;
        var bd = Math.sqrt(bd2) || 1;
        var pull = (1 - bd / br) * 300 + 40;
        if (be.isBoss) pull *= 0.25;
        var nx = (z.x - be.x) / bd, ny = (z.y - be.y) / bd;
        be.x += nx * pull * dt;
        be.y += ny * pull * dt;
        be.x += -ny * pull * 0.35 * dt;
        be.y += nx * pull * 0.35 * dt;
      }
      if (z.t <= 0) zones.splice(i, 1);
    } else if (z.t <= 0){
      zones.splice(i, 1);
    }
  }
}

function rainbowGradient(x0, y0, x1, y1){
  var g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.00, '#ff2f57');
  g.addColorStop(0.20, '#ff9a35');
  g.addColorStop(0.40, '#ffe94a');
  g.addColorStop(0.60, '#5cff7a');
  g.addColorStop(0.80, '#3fd2ff');
  g.addColorStop(1.00, '#b06cff');
  return g;
}

// 沿弧线分段上色，保证一条弧上出现完整的红橙黄绿蓝紫
function strokeRainbowArc(cx, cy, radius, a0, a1, width, alpha){
  var segs = 14;
  for (var k = 0; k < segs; k++){
    var s0 = a0 + (a1 - a0) * k / segs;
    var s1 = a0 + (a1 - a0) * (k + 1) / segs + 0.025;
    ctx.strokeStyle = 'hsla(' + Math.round(k * 360 / segs) + ',100%,60%,' + alpha + ')';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, s0, s1);
    ctx.stroke();
  }
}

function drawSwordShape(len, wid, blade, edge, guard, glow, alpha){
  var half = wid * 0.5;
  ctx.save();
  if (alpha !== undefined) ctx.globalAlpha = alpha;
  if (glow){
    ctx.globalAlpha = (alpha === undefined ? 1 : alpha) * 0.28;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(0, -len * 0.35, wid * 1.7, len * 0.46, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  }
  // 剑刃轮廓
  ctx.fillStyle = '#141018';
  ctx.beginPath();
  ctx.moveTo(0, -len * 0.78);
  ctx.lineTo(half + 1.6, -len * 0.60);
  ctx.lineTo(half + 1.6, -len * 0.05);
  ctx.lineTo(-half - 1.6, -len * 0.05);
  ctx.lineTo(-half - 1.6, -len * 0.60);
  ctx.closePath();
  ctx.fill();
  // 刃身
  ctx.fillStyle = blade;
  ctx.beginPath();
  ctx.moveTo(0, -len * 0.74);
  ctx.lineTo(half, -len * 0.58);
  ctx.lineTo(half, -len * 0.07);
  ctx.lineTo(-half, -len * 0.07);
  ctx.lineTo(-half, -len * 0.58);
  ctx.closePath();
  ctx.fill();
  // 一侧高光刃口
  ctx.fillStyle = edge;
  ctx.beginPath();
  ctx.moveTo(0, -len * 0.73);
  ctx.lineTo(half, -len * 0.575);
  ctx.lineTo(half, -len * 0.09);
  ctx.lineTo(half * 0.12, -len * 0.09);
  ctx.closePath();
  ctx.fill();
  // 中间血槽
  ctx.fillStyle = 'rgba(20,14,26,0.5)';
  ctx.fillRect(-wid * 0.10, -len * 0.56, wid * 0.20, len * 0.44);
  // 护手
  ctx.fillStyle = '#1a1208';
  ctx.fillRect(-wid * 1.75, -len * 0.075, wid * 3.5, wid * 0.62);
  ctx.fillStyle = guard;
  ctx.fillRect(-wid * 1.55, -len * 0.055, wid * 3.1, wid * 0.40);
  ctx.fillStyle = '#fff0b8';
  ctx.fillRect(-wid * 1.55, -len * 0.055, wid * 3.1, wid * 0.12);
  // 剑柄
  ctx.fillStyle = '#1a1208';
  ctx.fillRect(-wid * 0.36, 0, wid * 0.72, len * 0.17);
  ctx.fillStyle = '#6b3a1c';
  ctx.fillRect(-wid * 0.24, 0, wid * 0.48, len * 0.15);
  ctx.fillStyle = '#3a1e0e';
  for (var k = 0; k < 4; k++){
    ctx.fillRect(-wid * 0.24, len * 0.02 + k * len * 0.034, wid * 0.48, 1.6);
  }
  // 剑首
  ctx.fillStyle = '#1a1208';
  ctx.beginPath();
  ctx.arc(0, len * 0.20, wid * 0.52, 0, TAU);
  ctx.fill();
  ctx.fillStyle = guard;
  ctx.beginPath();
  ctx.arc(0, len * 0.20, wid * 0.38, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawOrbitBlades(){
  if (!player || !player.up.orbit) return;
  var count = player.orbitCount || 3;
  var ult = player.up.orbit >= 4;
  for (var i = 0; i < count; i++){
    var a = player.orbitA + i * TAU / count;
    var x = player.x + Math.cos(a) * 92;
    var y = player.y - 8 + Math.sin(a) * 92 * 0.74;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    drawSwordShape(ult ? 125 : 50, ult ? 12 : 8,
      ult ? '#cfe4ff' : '#dbe6f2',
      ult ? '#ffffff' : '#ffffff',
      ult ? '#ffd75e' : '#c9a24a',
      ult ? '#9fd8ff' : null,
      1);
    if (ult){
      var tipX = Math.cos(a) * 125 * 0.78;
      var tipY = Math.sin(a) * 125 * 0.78;
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(time * 8 + i);
      ctx.fillStyle = '#bfe8ff';
      ctx.beginPath();
      ctx.arc(tipX, tipY, 4.5, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  if (player.swingT > 0){
    ctx.save();
    ctx.translate(player.x, player.y - 10);
    ctx.rotate(player.swingAng || 0);
    ctx.globalAlpha = clamp(player.swingT * 4, 0, 1);
    strokeRainbowArc(0, 0, 36, -0.9, 0.9, 7, 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 36, -0.7, 0.7);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}

function drawShots(){
  for (var i = 0; i < shots.length; i++){
    var s = shots[i];
    if (s.type === 'ring'){
      var ra = clamp(s.life / (s.max || 1.25), 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.20 * ra;
      ctx.fillStyle = '#9fe8ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = ra;
      strokeRainbowArc(s.x, s.y, s.r, 0, TAU, 10, 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    if (s.type === 'wave'){
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.ang);
      var sc = s.wscale || 1;
      ctx.globalAlpha = 0.32;
      strokeRainbowArc(0, 0, 20 * sc, -1.0, 1.0, 16 * sc, 1);
      ctx.globalAlpha = 1;
      strokeRainbowArc(0, 0, 20 * sc, -1.05, 1.05, 9 * sc, 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2.5 * sc;
      ctx.beginPath();
      ctx.arc(0, 0, 20 * sc, -0.82, 0.82);
      ctx.stroke();
      ctx.restore();
    } else if (s.type === 'flySword'){
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.ang + Math.PI / 2);
      drawSwordShape(s.bladeLen || 30, s.bladeWid || 6, '#e8f2ff', '#ffffff', '#c9a24a', '#9fd8ff', 1);
      ctx.restore();
    } else if (s.type === 'popcorn'){
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(time * 8 + (s.hue || 0));
      ctx.fillStyle = '#2a0a05';
      ctx.beginPath();
      ctx.moveTo(0, -10.5);
      ctx.lineTo(12, 0);
      ctx.lineTo(0, 10.5);
      ctx.lineTo(-12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6b1808';
      ctx.beginPath();
      ctx.moveTo(0, -7.5);
      ctx.lineTo(9, 0);
      ctx.lineTo(0, 7.5);
      ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b84a18';
      ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.ang + Math.PI / 2);
      var L = s.size * 3.4, W = s.size * 0.62;
      drawSwordShape(L, W, '#8f4ce0', '#e0c4ff', '#c9a24a', '#b06cff', 1);
      ctx.restore();
    }
  }
}

function drawZones(){
  for (var i = 0; i < zones.length; i++){
    var z = zones[i];
    if (z.type === 'spark' || z.type === 'popcornBoom'){
      var zp = 1 - clamp(z.t / z.max, 0, 1);
      var zr = 18 + z.r * Math.sqrt(zp);
      ctx.save();
      ctx.globalAlpha = 1 - zp;
      if (z.type === 'spark'){
        ctx.strokeStyle = '#ffb347';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(z.x, z.y, zr, 0, TAU);
        ctx.stroke();
        for (var sk = 0; sk < 9; sk++){
          var ka = z.seed + sk * TAU / 9;
          ctx.strokeStyle = sk % 2 ? '#fff2b0' : '#ffb347';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(z.x + Math.cos(ka) * zr * 0.3, z.y + Math.sin(ka) * zr * 0.3);
          ctx.lineTo(z.x + Math.cos(ka) * zr, z.y + Math.sin(ka) * zr);
          ctx.stroke();
        }
        for (var pf = 0; pf < 8; pf++){
          var pa2 = time * 3 + pf * TAU / 8;
          ctx.save();
          ctx.translate(z.x + Math.cos(pa2) * zr * 0.55, z.y + Math.sin(pa2) * zr * 0.55);
          ctx.rotate(pa2);
          ctx.fillStyle = '#cfd6e0';
          ctx.strokeStyle = '#59606a';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, zr * 0.20, zr * 0.09, 0, 0, TAU);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = '#fff2b0';
        ctx.strokeStyle = '#8a5a22';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(z.x, z.y, zr * 0.13, 0, TAU);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.globalAlpha = (1 - zp) * 0.45;
        ctx.fillStyle = '#ff7a2a';
        ctx.beginPath();
        ctx.arc(z.x, z.y, 34 * (1 - zp), 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1 - zp;
        ctx.strokeStyle = '#ff9a35';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(z.x, z.y, zr, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = '#fff2b0';
        ctx.lineWidth = 2;
        for (var rr2 = 0; rr2 < 12; rr2++){
          var ra2 = rr2 * TAU / 12 + z.seed;
          ctx.beginPath();
          ctx.moveTo(z.x + Math.cos(ra2) * zr * 0.55, z.y + Math.sin(ra2) * zr * 0.55);
          ctx.lineTo(z.x + Math.cos(ra2) * zr * 1.02, z.y + Math.sin(ra2) * zr * 1.02);
          ctx.stroke();
        }
        for (var pk = 0; pk < 9; pk++){
          var pa = pk * TAU / 7 + z.seed;
          ctx.fillStyle = pk % 2 ? '#ffe066' : '#ff6a2a';
          ctx.beginPath();
          ctx.arc(z.x + Math.cos(pa) * zr * 0.82, z.y + Math.sin(pa) * zr * 0.82, 4.5, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
      continue;
    }
    if (z.type === 'blackhole'){
      var fade = clamp(z.t / z.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = fade;
      drawRelicIcon('blackhole', z.x, z.y, z.r / 24);
      ctx.strokeStyle = 'rgba(150,105,225,' + (0.5 + 0.25 * Math.sin(time * 10)) + ')';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, TAU);
      ctx.stroke();
      for (var bp = 0; bp < 10; bp++){
        var bpa = time * 1.8 + bp * TAU / 10;
        var bpr = z.r * (0.9 - 0.5 * ((time * 0.7 + bp * 0.13) % 1));
        ctx.globalAlpha = fade * 0.7;
        ctx.fillStyle = bp % 2 ? '#b98cff' : '#7a4fd0';
        ctx.beginPath();
        ctx.arc(z.x + Math.cos(bpa) * bpr, z.y + Math.sin(bpa) * bpr, 2.5, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      continue;
    }
    if (z.type === 'thunderWarn' || z.type === 'thunderWarnSmall'){
      var p = 1 - z.t / z.max;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,215,110,0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,205,90,0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,246,190,0.95)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r * p, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,225,130,' + (0.3 + 0.5 * p) + ')';
      var bh = z.r * 2.8;
      ctx.fillRect(z.x - 3, z.y - bh, 6, bh);
      var len = z.r * 2.4;
      ctx.save();
      ctx.translate(z.x, z.y - len * 0.78 - (1 - p) * 220);
      ctx.rotate(Math.PI);
      drawSwordShape(len, z.r * 0.34, '#ffd75e', '#fff6c0', '#b8862a', '#ffcf4a', 0.95);
      ctx.restore();
      ctx.restore();
    } else if (z.type === 'field'){
      var a = clamp(z.t / z.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.22 + 0.10 * Math.sin(time * 12);
      ctx.fillStyle = '#ffd75e';
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = 'rgba(255,232,130,' + (0.4 + 0.4 * a) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r * (0.94 + 0.06 * Math.sin(time * 8)), 0, TAU);
      ctx.stroke();
      for (var k = 0; k < 5; k++){
        var ang = time * 2 + k * TAU / 5;
        ctx.fillStyle = 'rgba(255,246,190,0.9)';
        ctx.fillRect(z.x + Math.cos(ang) * z.r * 0.7, z.y + Math.sin(ang) * z.r * 0.7, 3, 3);
      }
      for (var lb = 0; lb < 6; lb++){
        var la = time * 1.7 + lb * TAU / 4 + (z.seed || 0);
        var lr0 = z.r * (0.15 + 0.1 * ((lb + 1) % 3));
        ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 11 + lb * 2);
        ctx.strokeStyle = lb % 2 ? '#fff6c0' : '#ffd75e';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        var lx = z.x + Math.cos(la) * lr0;
        var ly = z.y + Math.sin(la) * lr0;
        ctx.moveTo(lx, ly);
        for (var st = 1; st <= 4; st++){
          var sa = la + st * 0.18;
          var sr = lr0 + st * z.r * 0.16;
          ctx.lineTo(z.x + Math.cos(sa) * sr + rnd(-7, 7), z.y + Math.sin(sa) * sr + rnd(-7, 7));
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }
  }
}


function drawComicBooms(){
  for (var i = 0; i < zones.length; i++){
    var z = zones[i];
    if (z.type !== 'boomText') continue;
    var p = 1 - clamp(z.t / z.max, 0, 1);
    var sc = 0.55 + 0.55 * Math.min(1, p * 5);
    var alpha = p > 0.75 ? (1 - p) / 0.25 : 1;
    ctx.save();
    ctx.translate(z.x, z.y);
    ctx.rotate(-0.10);
    ctx.scale(sc, sc);
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.beginPath();
    for (var k = 0; k < 16; k++){
      var a = k * TAU / 16;
      var rr = (k % 2 ? 30 : 46);
      var px = Math.cos(a) * rr * 1.45;
      var py = Math.sin(a) * rr * 0.85;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffe066';
    ctx.fill();
    ctx.strokeStyle = '#2a1408';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#2a1408';
    ctx.font = 'italic bold 26px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('boom!', 0, 2);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.restore();
  }
}
