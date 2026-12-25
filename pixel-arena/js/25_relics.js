var RELIC_DEF = {
  copy:      { name: '复制粘贴', icon: 'copy',      desc: '任意投射物发射时，有 8% 概率复制一份；复制品造成原伤害的 40%。' },
  orbitThrow:{ name: '环剑脱手', icon: 'orbit',     desc: '环绕飞剑每转半圈，会向最近敌人掷出一把与当前环剑等大的飞剑，飞出后不返回。' },
  popcorn:   { name: '爆米花尸体', icon: 'popcorn', desc: '击杀敌人时 8% 概率爆开（爆炸本身无伤害），随后 3 枚火焰破片飞向最近 3 个敌人。' },
  blackhole: { name: '黑洞磁铁', icon: 'blackhole', desc: '雷剑巨剑落地时 5% 概率留下黑洞，持续 0.5 秒，范围随雷剑等级提升，把敌人吸向中心。' },
  whetstone: { name: '星火磨刀石', icon: 'whetstone', desc: '任意武器命中时 0.2% 概率迸发火花，对周围敌人造成本次伤害 60% 的范围伤害。' }
};
var RELIC_ORDER = ['copy', 'orbitThrow', 'popcorn', 'blackhole', 'whetstone'];

function spawnSpark(x, y, dmg){
  zones.push({ type: 'spark', x: x, y: y, r: 80, t: 0.55, max: 0.55, seed: rnd(10) });
  for (var i = 0; i < enemies.length; i++){
    var e = enemies[i];
    if (e.dead) continue;
    if (dist2(x, y, e.x, e.y) <= (80 + e.r) * (80 + e.r)){
      damageEnemy(e, dmg, Math.atan2(e.y - y, e.x - x), 4, true);
    }
  }
  burst(x, y, '#ffb347', 18, 240);
  burst(x, y, '#fff2b0', 10, 150);
  addText(x, y - 34, '铁花!', '#d8e2ee');
  addShake(2);
}

function popcornBurst(e){
  zones.push({ type: 'popcornBoom', x: e.x, y: e.y - 8, r: 105, t: 0.7, max: 0.7, seed: rnd(10) });
  burst(e.x, e.y - 10, '#ff9a35', 40, 430);
  burst(e.x, e.y - 10, '#fff0c0', 24, 260);
  burst(e.x, e.y - 10, '#ff4d2a', 16, 170);
  zones.push({ type: 'boomText', x: e.x, y: e.y - 62, t: 0.9, max: 0.9, seed: rnd(10) });
  var near = nearestEnemies(e.x, e.y, 5);
  var targets = [];
  for (var ti = 0; ti < near.length && targets.length < 3; ti++){
    if (near[ti] !== e) targets.push(near[ti]);
  }
  var dmg = (14 + Math.min(player.up.sword, 3) * 8) * atkMul() * (player.up.sword >= 4 ? 2 : 1) * 0.5;
  for (var i = 0; i < targets.length; i++){
    var t = targets[i];
    var a = Math.atan2(t.y - e.y, t.x - e.x);
    var skip = {};
    skip[e.id] = 1;
    shots.push({
      type: 'popcorn', x: e.x + Math.cos(a) * 24, y: e.y - 10 + Math.sin(a) * 24,
      vx: Math.cos(a) * 560, vy: Math.sin(a) * 560,
      r: 8, size: 8, dmg: dmg, ang: a,
      life: 1.6, hits: skip, pierce: 1
    });
  }
}

function hasRelic(id){
  return !!(player && player.relics && player.relics[id]);
}

function maybeCopyShot(src){
  if (!hasRelic('copy') || Math.random() >= 0.08) return null;
  var d = {};
  for (var k in src) d[k] = src[k];
  d.hits = {};
  d.dmg = src.dmg * 0.4;
  d.life = src.life;
  d.ang = (src.ang || 0) + rnd(-0.07, 0.07);
  var sp = Math.sqrt(src.vx * src.vx + src.vy * src.vy);
  d.vx = Math.cos(d.ang) * sp;
  d.vy = Math.sin(d.ang) * sp;
  d.x = src.x + Math.cos((src.ang || 0) + Math.PI / 2) * 9;
  d.y = src.y + Math.sin((src.ang || 0) + Math.PI / 2) * 9;
  shots.push(d);
  burst(d.x, d.y, '#7fe8ff', 4, 110);
  return d;
}

function nearestEnemies(x, y, n){
  var list = [];
  for (var i = 0; i < enemies.length; i++){
    var e = enemies[i];
    if (e.dead) continue;
    list.push(e);
  }
  list.sort(function(a, b){
    return dist2(a.x, a.y, x, y) - dist2(b.x, b.y, x, y);
  });
  return list.slice(0, n);
}

function spawnRelicDrop(x, y){
  var pool = [];
  for (var i = 0; i < RELIC_ORDER.length; i++){
    var id = RELIC_ORDER[i];
    if (!player.relics[id]) pool.push(id);
  }
  if (!pool.length){
    player.bonusAtk = (player.bonusAtk || 0) + 0.1;
    addText(x, y - 40, '遗物已集齐 · 攻击 +10%', '#ffe9a0');
    return;
  }
  var id;
  var picks = [];
  for (var k = 0; k < pool.length; k++){
    if (pool[k] !== player.lastRelic) picks.push(pool[k]);
  }
  if (!picks.length) picks = pool;
  id = picks[rint(picks.length)];
  player.lastRelic = id;
  relicDrops.push({ type: id, x: x, y: y, t: 120, seed: rnd(10) });
  addText(x, y - 46, '遗物掉落：' + RELIC_DEF[id].name, '#ffe066');
}

function updateRelicDrops(dt){
  for (var i = relicDrops.length - 1; i >= 0; i--){
    var r = relicDrops[i];
    r.t -= dt;
    if (r.t <= 0){ relicDrops.splice(i, 1); continue; }
    if (dist2(r.x, r.y, player.x, player.y) < 60 * 60){
      player.relics[r.type] = true;
      addText(player.x, player.y - 66, '获得遗物 · ' + RELIC_DEF[r.type].name, '#ffe9a0');
      burst(r.x, r.y - 10, '#ffe066', 24, 220);
      addShake(5);
      relicDrops.splice(i, 1);
    }
  }
}

function drawRelicDrops(){
  for (var i = 0; i < relicDrops.length; i++){
    var r = relicDrops[i];
    var bob = Math.sin(time * 3 + r.seed) * 4;
    var x = r.x, y = r.y + bob;
    var pulse = 0.6 + 0.4 * Math.sin(time * 5 + r.seed);
    ctx.save();
    ctx.globalAlpha = 0.26 + 0.16 * pulse;
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath();
    ctx.ellipse(x, y - 14, 30, 30, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,240,180,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, r.y + 5, 20, 8, 0, 0, TAU);
    ctx.stroke();
    drawRelicIcon(r.type, x, y - 6, 1.25);
    ctx.fillStyle = '#fff4c8';
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(RELIC_DEF[r.type].name, x, r.y + 24);
    ctx.textAlign = 'left';
    ctx.restore();
  }
}

function drawRelicHud(){
  var owned = [];
  for (var i = 0; i < RELIC_ORDER.length; i++){
    if (hasRelic(RELIC_ORDER[i])) owned.push(RELIC_ORDER[i]);
  }
  if (!owned.length) return;
  var baseX = 18, baseY = CH - 46;
  var hover = null, hx = 0;
  ctx.save();
  for (var k = 0; k < owned.length; k++){
    var x = baseX + k * 40;
    var over = mouse.x >= x - 18 && mouse.x <= x + 18 && mouse.y >= baseY - 18 && mouse.y <= baseY + 18;
    if (over){ hover = owned[k]; hx = x; }
    ctx.fillStyle = over ? 'rgba(60,48,18,0.9)' : 'rgba(10,18,12,0.6)';
    ctx.fillRect(x - 18, baseY - 18, 36, 36);
    ctx.strokeStyle = over ? '#ffe066' : 'rgba(255,225,140,0.55)';
    ctx.lineWidth = over ? 2.2 : 1.5;
    ctx.strokeRect(x - 18, baseY - 18, 36, 36);
    drawRelicIcon(owned[k], x, baseY, 0.72);
  }
  if (hover){
    var def = RELIC_DEF[hover];
    var maxW = 300;
    ctx.font = 'bold 15px "Microsoft YaHei", "Courier New", monospace';
    var words = def.desc.split('');
    var lines = [], line = '';
    for (var c = 0; c < words.length; c++){
      var test = line + words[c];
      if (ctx.measureText(test).width > maxW && line){
        lines.push(line);
        line = words[c];
      } else line = test;
    }
    if (line) lines.push(line);
    var tw = 0;
    for (var l = 0; l < lines.length; l++) tw = Math.max(tw, ctx.measureText(lines[l]).width);
    var bw = Math.max(tw + 28, 180);
    var bh = 34 + lines.length * 21;
    var bx = clamp(hx - bw / 2, 8, CW - bw - 8);
    var by = baseY - 26 - bh;
    ctx.fillStyle = 'rgba(8,14,10,0.94)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 16px "Microsoft YaHei", "Courier New", monospace';
    ctx.fillText(def.name, bx + 14, by + 24);
    ctx.fillStyle = '#eef6e8';
    ctx.font = '15px "Microsoft YaHei", "Courier New", monospace';
    for (var n = 0; n < lines.length; n++){
      ctx.fillText(lines[n], bx + 14, by + 48 + n * 21);
    }
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function drawRelicIcon(type, x, y, s){
  if (type === 'orbitThrow') type = 'orbit';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (type === 'copy'){
    ctx.save();
    ctx.translate(-5, 2);
    ctx.rotate(-0.45);
    drawSwordShape(30, 5, '#9a52ff', '#e0c4ff', '#c9a24a', '#b06cff', 1);
    ctx.restore();
    ctx.save();
    ctx.translate(6, 1);
    ctx.rotate(0.42);
    drawSwordShape(30, 5, '#7fe8ff', '#ffffff', '#c9a24a', '#5cd8ff', 1);
    ctx.restore();
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = '#bfe6ff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-13, -14);
    ctx.lineTo(-19, -18);
    ctx.moveTo(13, -14);
    ctx.lineTo(19, -18);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (type === 'orbit'){
    ctx.strokeStyle = 'rgba(140,215,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    for (var si = 0; si < 3; si++){
      ctx.save();
      ctx.rotate(si * TAU / 3);
      ctx.translate(0, -12);
      drawSwordShape(22, 4.5, '#eef6ff', '#ffffff', '#ffd75e', '#9fd8ff', 1);
      ctx.restore();
    }
    ctx.fillStyle = '#9fd8ff';
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, TAU);
    ctx.fill();
  } else if (type === 'popcorn'){
    ctx.fillStyle = '#6e1f14';
    ctx.beginPath();
    ctx.moveTo(-13, -2);
    ctx.lineTo(13, -2);
    ctx.lineTo(10, 18);
    ctx.lineTo(-10, 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff2c8';
    for (var p = 0; p < 6; p++){
      ctx.beginPath();
      ctx.arc(-9 + (p % 3) * 9, -7 - Math.floor(p / 3) * 6, 5.2, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath();
    ctx.moveTo(-3, 17);
    ctx.quadraticCurveTo(0, 8, 5, 17);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.moveTo(-1, 17);
    ctx.quadraticCurveTo(2, 12, 4, 17);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e8d8a0';
    ctx.lineWidth = 1.2;
    for (var v = 0; v < 3; v++){
      ctx.beginPath();
      ctx.moveTo(-10 + v * 3, 3);
      ctx.lineTo(-8 + v * 3, 17);
      ctx.stroke();
    }
  } else if (type === 'whetstone'){
    ctx.fillStyle = '#2a2a30';
    ctx.beginPath();
    ctx.moveTo(-15, 2);
    ctx.lineTo(3, -15);
    ctx.lineTo(17, -10);
    ctx.lineTo(9, 8);
    ctx.lineTo(-9, 13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8f8f9a';
    ctx.beginPath();
    ctx.moveTo(-11, 2);
    ctx.lineTo(4, -11);
    ctx.lineTo(13, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(-7, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c8c8d2';
    ctx.fillRect(-8, -5, 15, 4);
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    for (var q = 0; q < 4; q++){
      var qa = -1.9 + q * 0.55 + Math.sin(time * 6 + q) * 0.15;
      ctx.beginPath();
      ctx.moveTo(2, -4);
      ctx.lineTo(2 + Math.cos(qa) * (12 + q * 2), -4 + Math.sin(qa) * (12 + q * 2));
      ctx.stroke();
    }
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath();
    ctx.arc(2, -4, 3.2, 0, TAU);
    ctx.fill();
  } else {
    var rg = ctx.createRadialGradient(0, -2, 2, 0, -2, 20);
    rg.addColorStop(0, '#040108');
    rg.addColorStop(0.35, '#220a42');
    rg.addColorStop(0.68, '#4a2288');
    rg.addColorStop(0.88, '#34145e');
    rg.addColorStop(1, 'rgba(40,12,80,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, -2, 20, 0, TAU);
    ctx.fill();
    for (var a = 0; a < 3; a++){
      ctx.strokeStyle = 'rgba(155,110,225,' + (0.55 + a * 0.15) + ')';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      var b0 = a * TAU / 3 + time * 1.1;
      for (var t = 0; t < 16; t++){
        var aa = b0 + t * 0.24;
        var rr = 2 + t * 1.15;
        var xx = Math.cos(aa) * rr, yy = Math.sin(aa) * rr - 2;
        if (t === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#f2e8ff';
    for (var d = 0; d < 4; d++){
      var ang = time * 1.6 + d * TAU / 4;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * 15, Math.sin(ang) * 12 - 2, 1.4, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}
