"use strict";
  function drawHero(){
    var row = 0, n = 6, fps = 0, flip = false;
    var aim = aimAngle(false);
    var adir = Math.abs(Math.cos(aim)) > Math.abs(Math.sin(aim)) ? (Math.cos(aim) < 0 ? 'left' : 'right') : (Math.sin(aim) < 0 ? 'up' : 'down');
    var dir = player.moving ? player.dir : adir;

    if (player.attackAnim > 0){ row = 2; n = 6; fps = 18; }
    else if (player.moving){
      if (dir === 'up'){ row = 4; n = 6; fps = 10; }
      else if (dir === 'down'){ row = 1; n = 8; fps = 11; }
      else { row = 3; n = 6; fps = 10; flip = dir === 'left'; }
    } else {
      if (dir === 'up'){ row = 4; n = 6; }
      else if (dir === 'down'){ row = 0; n = 6; }
      else { row = 3; n = 6; flip = dir === 'left'; }
    }
    var f = fps > 0 ? Math.floor(time * fps) % n : 0;
    var x = Math.round(player.px - camX);
    var y = Math.round(player.py - camY);

    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#05040a';
    ctx.beginPath(); ctx.ellipse(x, y, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    if (player.barrier > 0){
      var sg = 0.55 + 0.45 * Math.sin(time * 7);
      ctx.globalAlpha = 0.35 + sg * 0.35;
      ctx.strokeStyle = '#5fd6a0';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y - 28, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (player.invT > 0 && Math.floor(player.invT * 16) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(SHEET, f * FW, row * FH, FW, FH, -FW / 2, -63, FW, FH);
    ctx.restore();

    // 枪械
    ctx.save();
    ctx.translate(x, y - 34);
    ctx.rotate(aim + (Math.cos(aim) < 0 ? Math.PI : 0));
    ctx.scale(Math.cos(aim) < 0 ? -1 : 1, 1);
    ctx.fillStyle = '#20263a';
    ctx.fillRect(4, -4, 22, 8);
    ctx.fillStyle = '#5d6b8c';
    ctx.fillRect(6, -3, 18, 3);
    ctx.fillStyle = '#ffe08a';
    ctx.fillRect(24, -2, 3, 4);
    ctx.restore();

    if (player.attackAnim > 0.08){
      var mx = x + Math.cos(aim) * 30, my = y - 34 + Math.sin(aim) * 30;
      ctx.fillStyle = 'rgba(255,240,180,.9)';
      ctx.beginPath(); ctx.arc(mx, my, 5, 0, Math.PI * 2); ctx.fill();
    }

    var curWp = WEAPONS[player.slots[player.idx]];
    if (player.reloadT > 0 && curWp && curWp.mag){
      var prog = clamp(1 - player.reloadT / curWp.reload, 0, 1);
      var bw = 48, bh = 7, rbx = x - bw / 2, rby = y - 92;
      ctx.save();
      ctx.fillStyle = 'rgba(10,7,18,.9)';
      ctx.fillRect(rbx - 2, rby - 2, bw + 4, bh + 4);
      ctx.fillStyle = '#2a2440';
      ctx.fillRect(rbx, rby, bw, bh);
      var rgr = ctx.createLinearGradient(rbx, 0, rbx + bw, 0);
      rgr.addColorStop(0, '#ffcf66');
      rgr.addColorStop(1, '#ff9a3a');
      ctx.fillStyle = rgr;
      ctx.fillRect(rbx, rby, bw * prog, bh);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillRect(rbx, rby, bw * prog, 2);
      for (var rtick = 1; rtick < 4; rtick++){
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        ctx.fillRect(rbx + bw * rtick / 4, rby, 1, bh);
      }
      ctx.font = 'bold 9px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe08a';
      ctx.fillText('换弹', x, rby - 5);
      ctx.textAlign = 'left';
      ctx.restore();
    }

    var lockT = 0, lockMax = 1, lockLabel = '过热';
    if (player.laserLock > 0){
      lockT = player.laserLock;
      lockMax = (curWp && curWp.overheat) || 1.8;
    } else if (player.heatLock > 0 && curWp && curWp.heat){
      lockT = player.heatLock;
      lockMax = player.heatLockMax || 1.2;
    }
    if (lockT > 0){
      var lp = clamp(1 - lockT / lockMax, 0, 1);
      var lbw = 48, lbh = 7, lbx = x - lbw / 2, lby = y - 92;
      ctx.save();
      ctx.fillStyle = 'rgba(10,7,18,.9)';
      ctx.fillRect(lbx - 2, lby - 2, lbw + 4, lbh + 4);
      ctx.fillStyle = '#2a2440';
      ctx.fillRect(lbx, lby, lbw, lbh);
      var lgr = ctx.createLinearGradient(lbx, 0, lbx + lbw, 0);
      lgr.addColorStop(0, '#8ec5ff');
      lgr.addColorStop(1, '#ff6b4a');
      ctx.fillStyle = lgr;
      ctx.fillRect(lbx, lby, lbw * lp, lbh);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillRect(lbx, lby, lbw * lp, 2);
      for (var ltk = 1; ltk < 4; ltk++){
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        ctx.fillRect(lbx + lbw * ltk / 4, lby, 1, lbh);
      }
      ctx.font = 'bold 9px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff8b9a';
      ctx.fillText(lockLabel, x, lby - 5);
      ctx.textAlign = 'left';
      ctx.restore();
    }
  }

  function drawBullets(){
    for (var i = 0; i < bullets.length; i++){
      var b = bullets[i];
      var x = b.x - camX, y = b.y - camY;
      var a = clamp(b.life / b.maxLife * 1.6, 0, 1);
      ctx.save();
      if (b.rocket){
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.globalAlpha = a;
        ctx.fillStyle = '#3a2a2a';
        ctx.fillRect(-10, -4, 18, 8);
        ctx.fillStyle = '#c9d2e0';
        ctx.beginPath(); ctx.moveTo(8, -4); ctx.lineTo(14, 0); ctx.lineTo(8, 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ff6b4a';
        ctx.fillRect(-10, -2, 8, 4);
        ctx.globalCompositeOperation = 'lighter';
        var fg = ctx.createLinearGradient(-10, 0, -28, 0);
        fg.addColorStop(0, 'rgba(255,220,120,.95)');
        fg.addColorStop(0.5, 'rgba(255,120,40,.75)');
        fg.addColorStop(1, 'rgba(255,60,20,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-10, -5);
        ctx.quadraticCurveTo(-22, -1, -32 - Math.sin(time * 30) * 4, 0);
        ctx.quadraticCurveTo(-22, 1, -10, 5);
        ctx.closePath(); ctx.fill();
      } else if (b.gravity){
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a;
        var gg = ctx.createRadialGradient(x, y, 1, x, y, 16);
        gg.addColorStop(0, 'rgba(255,255,255,.95)');
        gg.addColorStop(0.35, 'rgba(199,143,232,.85)');
        gg.addColorStop(1, 'rgba(80,30,130,0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(210,170,255,.8)';
        ctx.lineWidth = 1.5;
        for (var gr = 0; gr < 3; gr++){
          ctx.beginPath();
          ctx.arc(x, y, 5 + gr * 3, time * 6 + gr * 2, time * 6 + gr * 2 + 2.2);
          ctx.stroke();
        }
      } else {
        ctx.globalAlpha = a * 0.35;
        ctx.fillStyle = b.color;
        ctx.fillRect(x - b.vx * 0.012 - b.size / 2, y - b.vy * 0.012 - b.size / 2, b.size * 1.6, b.size * 1.6);
        ctx.globalAlpha = a;
        ctx.fillStyle = '#fff6d8';
        ctx.fillRect(x - b.size / 2, y - b.size / 2, b.size, b.size);
        ctx.fillStyle = b.color;
        ctx.fillRect(x - b.size / 2 - 1, y - b.size / 2 - 1, b.size + 2, 2);
      }
      ctx.restore();
    }
  }

  function drawGroundEffects(){
    for (var i = 0; i < effects.length; i++){
      var ef = effects[i];
      var x = ef.x - camX, y = ef.y - camY;
      if (ef.type === 'fire'){
        var fa = clamp(ef.life / ef.max, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var rg2 = ctx.createRadialGradient(x, y, 4, x, y, ef.r);
        rg2.addColorStop(0, 'rgba(255,160,60,.42)');
        rg2.addColorStop(0.5, 'rgba(255,90,30,.22)');
        rg2.addColorStop(1, 'rgba(120,20,0,0)');
        ctx.fillStyle = rg2;
        ctx.beginPath(); ctx.ellipse(x, y - 4, ef.r, ef.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
        for (var k = 0; k < 8; k++){
          var bx = x + Math.cos(k * 1.7 + time * 1.5) * ef.r * 0.55;
          var base = y + Math.sin(k * 2.1) * ef.r * 0.26;
          var h = 24 + Math.sin(time * 9 + k * 2.3) * 14 + (k % 3) * 8;
          var wob = Math.sin(time * 7 + k) * 7;
          var fgr = ctx.createLinearGradient(bx, base, bx + wob, base - h);
          fgr.addColorStop(0, 'rgba(255,220,90,.95)');
          fgr.addColorStop(0.45, 'rgba(255,120,30,.8)');
          fgr.addColorStop(1, 'rgba(220,30,10,0)');
          ctx.fillStyle = fgr;
          ctx.globalAlpha = fa * (0.55 + 0.25 * Math.sin(time * 10 + k));
          ctx.beginPath();
          ctx.moveTo(bx - 9, base);
          ctx.quadraticCurveTo(bx - 10 + wob, base - h * 0.55, bx + wob, base - h);
          ctx.quadraticCurveTo(bx + 9 + wob * 0.5, base - h * 0.5, bx + 9, base);
          ctx.closePath(); ctx.fill();
        }
        ctx.globalAlpha = fa;
        ctx.fillStyle = '#ffcf66';
        for (var e2 = 0; e2 < 6; e2++){
          var exx = x + Math.sin(time * 3 + e2 * 2.1) * ef.r * 0.6;
          var eyy = y - ((time * 26 + e2 * 17) % 40);
          ctx.fillRect(exx, eyy, 2, 2);
        }
        ctx.restore();
      } else if (ef.type === 'poison'){
        var pa = clamp(ef.life / ef.max, 0, 1);
        ctx.save();
        ctx.globalAlpha = pa * 0.75;
        for (var pb = 0; pb < 7; pb++){
          var pcx = x + Math.cos(pb * 2.4 + time * 0.7) * ef.r * 0.45;
          var pcy = y - 8 + Math.sin(pb * 1.7 + time * 0.9) * 10;
          var pr = 18 + (pb % 3) * 7 + Math.sin(time * 2 + pb) * 3;
          var pg = ctx.createRadialGradient(pcx, pcy - 4, 2, pcx, pcy, pr);
          pg.addColorStop(0, 'rgba(190,255,150,.55)');
          pg.addColorStop(0.55, 'rgba(90,200,90,.32)');
          pg.addColorStop(1, 'rgba(20,80,30,0)');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.moveTo(pcx - pr, pcy);
          ctx.bezierCurveTo(pcx - pr * 0.9, pcy - pr * 1.4, pcx + pr * 0.6, pcy - pr * 1.2, pcx + pr, pcy - pr * 0.2);
          ctx.bezierCurveTo(pcx + pr * 0.9, pcy + pr * 0.8, pcx - pr * 0.5, pcy + pr * 0.9, pcx - pr, pcy);
          ctx.fill();
        }
        for (var bu = 0; bu < 9; bu++){
          var bxx = x + Math.sin(time * 1.8 + bu * 2.3) * ef.r * 0.6;
          var byy = y - 10 - ((time * 18 + bu * 13) % 46);
          var br = 2 + (bu % 3);
          ctx.globalAlpha = pa * (0.35 + 0.4 * Math.sin(time * 3 + bu));
          ctx.fillStyle = '#9fe88a';
          ctx.beginPath(); ctx.arc(bxx, byy, br, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.5)';
          ctx.fillRect(bxx - br * 0.4, byy - br * 0.5, 1.5, 1.5);
        }
        ctx.restore();
      }
    }
  }

  function drawAirEffects(){
    for (var i = 0; i < effects.length; i++){
      var ef = effects[i];
      var x = ef.x - camX, y = ef.y - camY;
      if (ef.type === 'laser'){
        var la = clamp(ef.life / ef.max, 0, 1);
        var x1 = ef.x1 - camX, y1 = ef.y1 - camY, x2 = ef.x2 - camX, y2 = ef.y2 - camY;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = la * 0.35;
        ctx.strokeStyle = ef.color; ctx.lineWidth = 14 * (ef.w || 1);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.globalAlpha = la;
        var lg = ctx.createLinearGradient(x1, y1, x2, y2);
        lg.addColorStop(0, '#ffffff'); lg.addColorStop(1, ef.color);
        ctx.strokeStyle = lg; ctx.lineWidth = 4 * (ef.w || 1);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5 * (ef.w || 1);
        for (var lk = 0; lk < 3; lk++){
          ctx.beginPath();
          for (var lt = 0; lt <= 1; lt += 0.08){
            var lx = x1 + (x2 - x1) * lt;
            var ly = y1 + (y2 - y1) * lt + Math.sin(lt * 40 + time * 40 + lk * 2) * (3 - lk);
            if (lt === 0) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly);
          }
          ctx.stroke();
        }
        ctx.restore();
      } else if (ef.type === 'blackhole'){
        var ba = clamp(ef.life / ef.max, 0, 1);
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = ba;
        var bgr = ctx.createRadialGradient(0, 0, 2, 0, 0, 58);
        bgr.addColorStop(0, 'rgba(0,0,0,1)');
        bgr.addColorStop(0.35, 'rgba(30,10,50,.95)');
        bgr.addColorStop(0.62, 'rgba(120,60,200,.55)');
        bgr.addColorStop(1, 'rgba(80,30,140,0)');
        ctx.fillStyle = bgr;
        ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        for (var sa = 0; sa < 4; sa++){
          ctx.save();
          ctx.rotate(time * (1.6 + sa * 0.35) + sa * 1.57);
          ctx.strokeStyle = sa % 2 ? 'rgba(170,110,255,.75)' : 'rgba(90,190,255,.6)';
          ctx.lineWidth = 2.5 - sa * 0.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, 24 + sa * 10, 9 + sa * 4, 0, 0, Math.PI * 1.7);
          ctx.stroke();
          ctx.restore();
        }
        for (var ray = 0; ray < 10; ray++){
          var ra = ray / 10 * Math.PI * 2 + time * 0.6;
          var rl = 60 + Math.sin(time * 4 + ray) * 12;
          ctx.strokeStyle = 'rgba(200,150,255,.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ra) * 26, Math.sin(ra) * 26);
          ctx.lineTo(Math.cos(ra) * rl, Math.sin(ra) * rl);
          ctx.stroke();
        }
        ctx.restore();
      } else if (ef.type === 'explosion'){
        var p = 1 - ef.life / ef.max;
        var r = ef.r * (0.35 + p * 0.9);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - p) * 0.95;
        var egr = ctx.createRadialGradient(x, y, 2, x, y, r);
        egr.addColorStop(0, 'rgba(255,255,230,.95)');
        egr.addColorStop(0.28, 'rgba(255,210,80,.9)');
        egr.addColorStop(0.6, 'rgba(255,100,30,.7)');
        egr.addColorStop(1, 'rgba(150,20,0,0)');
        ctx.fillStyle = egr;
        ctx.beginPath();
        var pts = 18;
        for (var ep = 0; ep < pts; ep++){
          var an = ep / pts * Math.PI * 2;
          var rr = r * (0.72 + 0.35 * Math.abs(Math.sin(ep * 5.3 + time * 8)));
          if (ep === 0) ctx.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
          else ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
        }
        ctx.closePath(); ctx.fill();
        ctx.globalAlpha = (1 - p) * 0.55;
        ctx.strokeStyle = '#ffcf66'; ctx.lineWidth = 3 * (1 - p) + 1;
        ctx.beginPath(); ctx.arc(x, y, r * 0.95, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = (1 - p) * 0.4;
        ctx.fillStyle = '#3a2a2a';
        for (var sm = 0; sm < 6; sm++){
          var sx = x + Math.cos(sm * 2.1) * r * (0.5 + p * 0.5);
          var sy = y + Math.sin(sm * 2.1) * r * 0.4 - p * 16;
          ctx.beginPath(); ctx.arc(sx, sy, 10 + p * 14, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  function drawEnemyStatus(e, x, y){
    if (e.burnT > 0){
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var f = 0; f < 4; f++){
        var bx = x - 10 + f * 7 + Math.sin(time * 9 + f + e.seed) * 2;
        var base = y - 8;
        var h = 18 + Math.sin(time * 11 + f * 2) * 6;
        var fg2 = ctx.createLinearGradient(bx, base, bx, base - h);
        fg2.addColorStop(0, 'rgba(255,230,120,.9)');
        fg2.addColorStop(0.5, 'rgba(255,120,30,.8)');
        fg2.addColorStop(1, 'rgba(220,30,0,0)');
        ctx.fillStyle = fg2;
        ctx.beginPath();
        ctx.moveTo(bx - 4, base);
        ctx.quadraticCurveTo(bx - 5, base - h * 0.6, bx + Math.sin(time * 8 + f) * 4, base - h);
        ctx.quadraticCurveTo(bx + 5, base - h * 0.55, bx + 4, base);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    if (e.poisonStacks > 0){
      ctx.save();
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = '#8ee39c';
      for (var b = 0; b < Math.min(5, e.poisonStacks); b++){
        var bx2 = x + Math.sin(time * 3 + b * 2) * 14;
        var by2 = y - 20 - ((time * 16 + b * 9) % 24);
        ctx.beginPath(); ctx.arc(bx2, by2, 2 + (b % 2), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (e.markStacks > 0 && rlv('mark') > 0){
      ctx.save();
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff8b6b';
      ctx.strokeStyle = 'rgba(8,6,14,.9)';
      ctx.lineWidth = 3;
      var ms = '印记 ' + e.markStacks + '/' + rv('mark');
      ctx.strokeText(ms, x, y - 42);
      ctx.fillText(ms, x, y - 42);
      ctx.restore();
    }
  }

  function drawFx(){
    for (var i = 0; i < fx.length; i++){
      var f = fx[i];
      var a = Math.max(0, f.life / f.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = f.color;
      ctx.fillRect(Math.round(f.x - camX), Math.round(f.y - camY), f.size, f.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (var t = 0; t < texts.length; t++){
      var tx = texts[t];
      var tsz = tx.size || 14;
      ctx.globalAlpha = Math.min(1, tx.life / tx.max * 1.6);
      ctx.font = 'bold ' + tsz + 'px "Courier New", monospace';
      ctx.lineWidth = Math.max(2, Math.round(tsz / 5));
      ctx.strokeStyle = '#120c18';
      var tsx = Math.round(tx.x - camX), tsy = Math.round(tx.y - camY);
      if (tx.shrink){
        var sc = 0.45 + 0.55 * Math.max(0, tx.life / tx.max);
        ctx.save();
        ctx.translate(tsx, tsy);
        ctx.scale(sc, sc);
        ctx.strokeText(tx.s, 0, 0);
        ctx.fillStyle = tx.color;
        ctx.fillText(tx.s, 0, 0);
        ctx.restore();
      } else {
        ctx.strokeText(tx.s, tsx, tsy);
        ctx.fillStyle = tx.color;
        ctx.fillText(tx.s, tsx, tsy);
      }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function mmPortalIcon(x, y, open){
    ctx.save();
    ctx.translate(x, y);
    var c = open ? '#8ec5ff' : '#6f7d99';
    ctx.globalAlpha = open ? 0.35 : 0.2;
    var g = ctx.createRadialGradient(0, 0, 1, 0, 0, 12);
    g.addColorStop(0, c); g.addColorStop(1, 'rgba(80,140,220,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = c;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 6, 8, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 4, time * 3, time * 3 + Math.PI * 1.3);
    ctx.stroke();
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(0, -2); ctx.lineTo(2, 1); ctx.lineTo(-2, 1);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function mmShopIcon(x, y){
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#3b2a10';
    ctx.fillRect(-8, -2, 16, 10);
    ctx.fillStyle = '#e8be55';
    ctx.fillRect(-9, -7, 18, 4);
    for (var s = 0; s < 4; s++){
      ctx.fillStyle = s % 2 ? '#d4506a' : '#fff2b8';
      ctx.fillRect(-9 + s * 4.5, -7, 4.5, 3);
    }
    ctx.fillStyle = '#2a1a10';
    ctx.fillRect(-2, 2, 4, 6);
    ctx.fillStyle = '#8ee39c';
    ctx.fillRect(-6, -1, 3, 3);
    ctx.fillRect(3, -1, 3, 3);
    ctx.restore();
  }

  function drawWeaponTip(){
    if (!player) return;
    var target = null, bd = 96;
    for (var i = 0; i < items.length; i++){
      var it = items[i];
      var isShopW = it.type === 'shop' && it.payload && it.payload.kind === 'weapon';
      if (!isShopW && !(it.type === 'weapon' && !player.slots.length)) continue;
      var d = dist(player.px, player.py, it.x, it.y);
      if (d < bd){ bd = d; target = it; }
    }
    if (!target) return;
    var gun = target.type === 'shop' ? target.payload.gun : target.gun;
    var wp = WEAPONS[gun];
    if (!wp) return;
    var lines = [
      wp.name + '  ·  ' + wp.cls,
      '伤害 ' + wp.dmg + (wp.pellets > 1 ? ' ×' + wp.pellets : '') + '   射速 ' + (1 / wp.rate).toFixed(1) + '/s',
      wp.desc
    ];
    ctx.save();
    ctx.font = '13px "Courier New", monospace';
    ctx.textAlign = 'left';
    var tw = 0;
    for (var li = 0; li < lines.length; li++) tw = Math.max(tw, ctx.measureText(lines[li]).width);
    var bw = tw + 22, bh = 62;
    var sx = Math.round(target.x - camX), sy = Math.round(target.y - camY);
    var bx = clamp(sx - bw / 2, 8, W - bw - 8);
    var by = sy - bh - 46;
    if (by < 8) by = sy + 30;
    ctx.fillStyle = 'rgba(10,7,18,.94)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = target.type === 'shop' ? '#e8be55' : '#9fe8ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
    for (var lj = 0; lj < lines.length; lj++){
      ctx.fillStyle = lj === 0 ? '#ffe08a' : (lj === 1 ? '#bcd6ff' : '#d9cdf0');
      ctx.fillText(lines[lj], bx + 11, by + 20 + lj * 18);
    }
    ctx.restore();
  }

  function drawMinimap(){
    if (!minimapOpen || !player || !explored) return;
    var sc = Math.min(4.2, (W - 120) / MW, (H - 140) / MH);
    var mw = Math.round(MW * sc), mh = Math.round(MH * sc);
    var px = Math.round((W - mw) / 2), py = Math.round((H - mh) / 2) + 10;
    ctx.save();
    ctx.fillStyle = 'rgba(4,3,8,.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(14,10,24,.97)';
    ctx.fillRect(px - 20, py - 42, mw + 40, mh + 76);
    ctx.strokeStyle = '#6f5a9e';
    ctx.lineWidth = 3;
    ctx.strokeRect(px - 20, py - 42, mw + 40, mh + 76);
    ctx.strokeStyle = '#2f2748';
    ctx.lineWidth = 1;
    ctx.strokeRect(px - 15, py - 37, mw + 30, mh + 66);
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.fillStyle = '#e8be55';
    ctx.fillText('第 ' + floorNo + ' 层 · 地牢地图', W / 2, py - 18);

    for (var y = 0; y < MH; y++){
      for (var x = 0; x < MW; x++){
        if (!explored[y][x]) continue;
        if (map[y][x] !== 1) continue;
        ctx.fillStyle = doorBlocked && doorBlocked[y][x] ? '#6b4f16' : '#34304c';
        ctx.fillRect(px + x * sc, py + y * sc, Math.ceil(sc), Math.ceil(sc));
      }
    }

    for (var ri = 0; ri < rooms.length; ri++){
      var r = rooms[ri];
      if (!r.entered && !r.cleared) continue;
      var rx = px + r.x * sc, ry = py + r.y * sc, rw = r.w * sc, rh = r.h * sc;
      if (r.cleared){
        ctx.fillStyle = 'rgba(80,210,130,.13)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = '#8ee39c';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx, ry, rw, rh);
        if (rw > 46 && rh > 24){
          ctx.font = 'bold 10px "Courier New", monospace';
          ctx.fillStyle = '#a8f0b4';
          ctx.fillText('已清空', rx + rw / 2, ry + rh / 2 + 3);
        }
      } else {
        ctx.strokeStyle = '#e8be55';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx, ry, rw, rh);
        if (rw > 46 && rh > 24){
          ctx.font = 'bold 10px "Courier New", monospace';
          ctx.fillStyle = '#e8be55';
          ctx.fillText(r.isShop ? '商店' : '战斗中', rx + rw / 2, ry + rh / 2 + 3);
        }
      }
      if (ri === bossRoomIndex && !r.cleared && (r.entered || r.cleared)){
        ctx.font = 'bold 10px "Courier New", monospace';
        ctx.fillStyle = '#ff8b9a';
        ctx.fillText('BOSS', rx + rw / 2, ry + 12);
      }
      if (ri === shopRoomIndex && (r.entered || r.cleared)){
        mmShopIcon(rx + rw / 2, ry + rh / 2 + (rw > 46 && rh > 24 ? 10 : 0));
      }
    }

    if (stairs){
      var stx = Math.floor(stairs.x / TILE), sty = Math.floor(stairs.y / TILE);
      if (explored[sty] && explored[sty][stx]){
        var sx = px + stairs.x / TILE * sc, sy = py + stairs.y / TILE * sc;
        mmPortalIcon(sx, sy, portalOpen);
      }
    }

    var placedLabels = [];
    for (var ii = 0; ii < items.length; ii++){
      var it = items[ii];
      if (!it || it.type !== 'weapon' || it.ignored) continue;
      var itx = Math.floor(it.x / TILE), ity = Math.floor(it.y / TILE);
      if (!explored[ity] || !explored[ity][itx]) continue;
      var wx = px + it.x / TILE * sc, wy = py + it.y / TILE * sc;
      var label = WEAPONS[it.gun].name;
      ctx.font = 'bold 10px "Courier New", monospace';
      var tw = ctx.measureText(label).width;
      var lx = wx + 8, ly = wy - 4;
      if (lx + tw > px + mw) lx = wx - tw - 8;
      var overlap = false;
      for (var pi = 0; pi < placedLabels.length; pi++){
        var pl = placedLabels[pi];
        if (Math.abs(pl.y - ly) < 11 && Math.abs(pl.x - lx) < tw + 6){ overlap = true; break; }
      }
      if (overlap) continue;
      placedLabels.push({ x: lx, y: ly });
      ctx.textAlign = 'left';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(8,6,14,.92)';
      ctx.strokeText(label, lx, ly);
      ctx.fillStyle = '#ffe08a';
      ctx.fillText(label, lx, ly);
      ctx.textAlign = 'center';
    }

    var ppx = px + player.px / TILE * sc, ppy = py + player.py / TILE * sc;
    var pa = aimAngle(false);
    ctx.translate(ppx, ppy);
    ctx.rotate(pa);
    ctx.fillStyle = '#ffcf66';
    ctx.strokeStyle = '#120c18';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, 0); ctx.lineTo(-5, -5); ctx.lineTo(-2, 0); ctx.lineTo(-5, 5);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.textAlign = 'center';
    ctx.font = '11px "Courier New", monospace';
    ctx.fillStyle = '#b9a9d8';
    ctx.fillText('绿=已清空  黄=战斗中  蓝=传送门  黄字=未拾取武器  按 M 关闭地图', W / 2, py + mh + 22);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  function render(){
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05040a';
    ctx.fillRect(0, 0, W, H);
    if (!player) return;

    var ox = 0, oy = 0;
    if (shake > 0){
      ox = (Math.random() - 0.5) * shake;
      oy = (Math.random() - 0.5) * shake;
    }
    ctx.save();
    ctx.translate(ox, oy);
    drawMap();
    drawItems();
    drawGroundEffects();

    // 按 y 排序绘制
    var drawables = [];
    for (var i = 0; i < enemies.length; i++){
      if (!enemies[i].dead) drawables.push({ y: enemies[i].py, e: enemies[i] });
    }
    drawables.push({ y: player.py, player: true });
    drawables.sort(function(a, b){ return a.y - b.y; });
    for (var k = 0; k < drawables.length; k++){
      if (drawables[k].player) drawHero();
      else drawEnemy(drawables[k].e);
    }
    drawBullets();
    drawUltimates();
    drawWeaponTip();
    drawFx();
    drawAirEffects();
    ctx.restore();

    // 轻微光晕
    var lx = Math.round(player.px - camX), ly = Math.round(player.py - camY - 26);
    var g = ctx.createRadialGradient(lx, ly, 120, lx, ly, 520);
    g.addColorStop(0, 'rgba(6,4,12,0)');
    g.addColorStop(0.6, 'rgba(6,4,12,0.12)');
    g.addColorStop(1, 'rgba(6,4,12,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 低血量危险脉冲：越危险越急促，强化专注与压迫感
    if (running && !gameOver && player.maxHp > 0){
      var hpRatio = player.hp / player.maxHp;
      if (hpRatio < 0.38){
        var danger = Math.min(1, (0.38 - hpRatio) / 0.38);
        var pulse = 0.5 + 0.5 * Math.sin(time * (9 + danger * 6));
        var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.22, W / 2, H / 2, Math.max(W, H) * 0.62);
        vg.addColorStop(0, 'rgba(180,20,40,0)');
        vg.addColorStop(0.7, 'rgba(180,20,40,' + (0.10 + danger * 0.18).toFixed(3) + ')');
        vg.addColorStop(1, 'rgba(140,10,26,' + (0.22 + danger * 0.30 + pulse * 0.10 * danger).toFixed(3) + ')');
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, W, H);
      }
    }

    // 准星
    if (running && !gameOver && !minimapOpen){
      var cx = mouse.x, cy = mouse.y;
      ctx.strokeStyle = 'rgba(255,230,160,.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,230,160,.9)';
      ctx.fillRect(cx - 14, cy - 1, 6, 2);
      ctx.fillRect(cx + 8, cy - 1, 6, 2);
      ctx.fillRect(cx - 1, cy - 14, 2, 6);
      ctx.fillRect(cx - 1, cy + 8, 2, 6);
    }
    drawMinimap();
    drawSkillBanner();
    if (typeof updateUltBars === 'function') updateUltBars();
  }

  // ---------------- 主循环 ----------------
  function loop(now){
    requestAnimationFrame(loop);
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (hitstop > 0){
      hitstop = Math.max(0, hitstop - dt);
    } else if (running && !gameOver && !choosingWeapon && !portalPromptOpen && sheetReady){
      update(dt);
    }
    render();
  }

  // ---------------- UI ----------------
  function showOverlay(title, text, btn){
    document.getElementById('ovTitle').textContent = title;
    document.getElementById('ovText').innerHTML = text;
    document.getElementById('ovBtn').textContent = btn;
    document.getElementById('overlay').classList.remove('hide');
  }
  function hideOverlay(){
    document.getElementById('overlay').classList.add('hide');
  }
  document.getElementById('ovBtn').addEventListener('click', function(){
    newGame();
  });
  document.getElementById('confirmYes').addEventListener('click', confirmWeaponReplace);
  document.getElementById('confirmNo').addEventListener('click', cancelWeaponReplace);

  SHEET.onload = function(){
    sheetReady = true;
    if (location.hash === '#play') newGame();
  };
  SHEET.onerror = function(){
    showOverlay('加载失败', 'sprite sheet 未能加载，请确认文件未损坏。', '重试');
  };
  SHEET.src = 'data:image/png;base64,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';

  requestAnimationFrame(loop);

  function drawHpBar(e, x, y){
    if (e.hp >= e.maxHp && !e.elite && !e.boss) return;
    var w = e.r * 2 + 6, h = e.boss ? 6 : 4;
    ctx.fillStyle = '#120c18';
    ctx.fillRect(x - w / 2, y, w, h);
    ctx.fillStyle = e.boss ? '#ff6b6b' : (e.elite ? '#e8be55' : '#e05f75');
    ctx.fillRect(x - w / 2 + 1, y + 1, (w - 2) * Math.max(0, e.hp / e.maxHp), h - 2);
  }

  function drawBossTele(e){
    var t = e.tele;
    if (!t) return;
    var prog = 1 - Math.max(0, e.bossT) / 0.8;
    ctx.save();
    ctx.globalAlpha = 0.14 + 0.20 * prog;
    ctx.fillStyle = '#ff2f4a';
    ctx.strokeStyle = 'rgba(255,90,100,' + (0.55 + 0.35 * prog) + ')';
    ctx.lineWidth = 3;
    if (t.kind === 'circle'){
      var cx = Math.round(t.x - camX), cy = Math.round(t.y - camY);
      ctx.beginPath(); ctx.ellipse(cx, cy, t.r, t.r * 0.62, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      var ir = t.r * (1 - prog * 0.85) + 6;
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.ellipse(cx, cy, ir, ir * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (t.kind === 'sector'){
      var sx = Math.round(t.x - camX), sy = Math.round(t.y - camY);
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.arc(sx, sy, t.r, t.a - t.spread / 2, t.a + t.spread / 2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      var lx = Math.round(t.x - camX), ly = Math.round(t.y - camY);
      ctx.translate(lx, ly); ctx.rotate(t.a);
      ctx.fillRect(0, -t.w / 2, t.len, t.w); ctx.strokeRect(0, -t.w / 2, t.len, t.w);
      ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(t.len, 0); ctx.stroke();
    }
    ctx.restore();
  }

  function drawEnemy(e){
    var x = Math.round(e.px - camX);
    var y = Math.round(e.py - camY);
    var bob = Math.sin(time * 5 + e.seed) * 2;
    var flash = e.hitT > 0 && Math.floor(e.hitT * 40) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#05040a';
    ctx.beginPath(); ctx.ellipse(x, y, e.r + 2, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    if (e.ally){
      var ap = 0.6 + 0.4 * Math.sin(time * 6 + e.seed);
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.3 * ap;
      ctx.strokeStyle = '#4dff88';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y - 4, e.r + 9, (e.r + 9) * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = 'rgba(120,255,170,.9)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y - 34, e.r + 4, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    if (e.boss && e.tele) drawBossTele(e);

    if (e.elite){
      var eg = 0.5 + 0.5 * Math.sin(time * 5 + e.seed);
      ctx.globalAlpha = 0.25 + eg * 0.25;
      ctx.strokeStyle = '#e8be55';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y - 14, e.r + 10, (e.r + 10) * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#e8be55';
      ctx.fillRect(x - 12, y - e.r - 52, 3, 8);
      ctx.fillRect(x - 4, y - e.r - 56, 8, 4);
      ctx.fillRect(x + 9, y - e.r - 52, 3, 8);
    }

    if (e.boss){
      var bh = y - 4 + bob;
      var bp = { ring:['#7a2a4a','#d4506a'], fan:['#2a4a6a','#4a90d4'], charge:['#6a3a1a','#d48a4a'], drop:['#3a2a6a','#8a6ad4'] }[e.bossType] || ['#7a2a4a','#d4506a'];
      ctx.fillStyle = '#120a18';
      ctx.fillRect(x - 32, bh - 60, 64, 60);
      ctx.fillStyle = flash ? '#ffffff' : bp[0];
      ctx.fillRect(x - 28, bh - 56, 56, 54);
      ctx.fillStyle = flash ? '#ffffff' : bp[1];
      ctx.fillRect(x - 22, bh - 48, 44, 34);
      ctx.fillStyle = '#2a1420';
      ctx.fillRect(x - 12, bh - 38, 8, 9);
      ctx.fillRect(x + 4, bh - 38, 8, 9);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(x - 10, bh - 36, 4, 5);
      ctx.fillRect(x + 6, bh - 36, 4, 5);
      ctx.fillStyle = '#3b1024';
      ctx.fillRect(x - 10, bh - 18, 20, 5);
      ctx.fillStyle = '#e8be55';
      ctx.fillRect(x - 20, bh - 70, 8, 14);
      ctx.fillRect(x - 4, bh - 74, 8, 18);
      ctx.fillRect(x + 12, bh - 70, 8, 14);
      var bg = 0.5 + 0.5 * Math.sin(time * 5);
      ctx.globalAlpha = 0.3 + bg * 0.4;
      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath(); ctx.arc(x, bh - 30, 10, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (e.type === 'slime' || e.type === 'brute' || e.type === 'charger' || e.type === 'bomber'){
      var big = e.type === 'brute' || e.type === 'charger';
      var s = e.type === 'brute' ? 1.7 : (e.type === 'charger' ? 1.2 : (e.type === 'bomber' ? 0.85 : 1));
      var cx = x, cy = y - 4 + bob;
      var bodyC = e.type === 'brute' ? '#a05ad0' : (e.type === 'charger' ? '#d48a4a' : (e.type === 'bomber' ? '#d4506a' : '#4fbf6a'));
      var lightC = e.type === 'brute' ? '#c78fe8' : (e.type === 'charger' ? '#ffcf8a' : (e.type === 'bomber' ? '#ff9aae' : '#8fe89a'));
      ctx.fillStyle = '#1a2a22';
      ctx.fillRect(cx - 16 * s, cy - 26 * s, 32 * s, 22 * s);
      ctx.fillStyle = flash ? '#ffffff' : bodyC;
      ctx.fillRect(cx - 13 * s, cy - 23 * s, 26 * s, 17 * s);
      ctx.fillStyle = flash ? '#ffffff' : lightC;
      ctx.fillRect(cx - 10 * s, cy - 23 * s, 9 * s, 4 * s);
      ctx.fillStyle = '#122016';
      ctx.fillRect(cx - 7 * s, cy - 16 * s, 3 * s, 5 * s);
      ctx.fillRect(cx + 4 * s, cy - 16 * s, 3 * s, 5 * s);
      if (big){
        ctx.fillStyle = '#f0d060';
        ctx.fillRect(cx - 18, cy - 34, 5, 10);
        ctx.fillRect(cx + 13, cy - 34, 5, 10);
        ctx.fillStyle = '#2b1e33';
        ctx.fillRect(cx - 5, cy - 5, 10, 2);
      } else {
        ctx.fillStyle = '#2b1e33';
        ctx.fillRect(cx - 6, cy - 8, 12, 2);
      }
    } else if (e.type === 'bat'){
      var up = Math.sin(time * 14 + e.seed) > 0;
      var by = y - 28 + bob;
      ctx.fillStyle = flash ? '#ffffff' : '#2a2440';
      if (up){
        ctx.fillRect(x - 24, by - 12, 14, 8);
        ctx.fillRect(x + 10, by - 12, 14, 8);
        ctx.fillStyle = flash ? '#ffffff' : '#6c5aa8';
        ctx.fillRect(x - 22, by - 8, 10, 4);
        ctx.fillRect(x + 12, by - 8, 10, 4);
      } else {
        ctx.fillRect(x - 24, by - 4, 14, 6);
        ctx.fillRect(x + 10, by - 4, 14, 6);
      }
      ctx.fillStyle = flash ? '#ffffff' : '#4b3d7a';
      ctx.fillRect(x - 9, by - 8, 18, 16);
      ctx.fillStyle = flash ? '#ffffff' : '#6c5aa8';
      ctx.fillRect(x - 6, by - 6, 12, 5);
      ctx.fillStyle = '#f2d45a';
      ctx.fillRect(x - 6, by, 4, 4);
      ctx.fillRect(x + 2, by, 4, 4);
    } else if (e.type === 'skel' || e.type === 'spitter'){
      var sy = y - 30 + bob;
      ctx.fillStyle = flash ? '#ffffff' : '#1e2230';
      ctx.fillRect(x - 15, sy - 4, 30, 30);
      ctx.fillStyle = flash ? '#ffffff' : '#c9d2e0';
      ctx.fillRect(x - 10, sy - 14, 20, 16);
      ctx.fillStyle = flash ? '#ffffff' : '#9aa6bc';
      ctx.fillRect(x - 7, sy - 11, 14, 10);
      ctx.fillStyle = '#1a1622';
      ctx.fillRect(x - 6, sy - 8, 4, 5);
      ctx.fillRect(x + 2, sy - 8, 4, 5);
      ctx.fillStyle = flash ? '#ffffff' : '#3a4056';
      ctx.fillRect(x - 3, sy + 4, 6, 8);
    } else {
      var my = y - 30 + bob;
      ctx.fillStyle = '#241636';
      ctx.fillRect(x - 14, my - 4, 28, 32);
      ctx.fillStyle = flash ? '#ffffff' : '#6c4aa8';
      ctx.fillRect(x - 12, my - 2, 24, 28);
      ctx.fillStyle = flash ? '#ffffff' : '#9068d0';
      ctx.fillRect(x - 9, my - 12, 18, 16);
      ctx.fillStyle = '#f2d45a';
      ctx.fillRect(x - 6, my - 7, 4, 4);
      ctx.fillRect(x + 2, my - 7, 4, 4);
      ctx.fillStyle = '#3b2a5c';
      ctx.fillRect(x - 17, my - 17, 34, 5);
      ctx.fillRect(x - 9, my - 30, 18, 14);
      ctx.fillStyle = '#7a5a3a';
      ctx.fillRect(x + 15, my - 24, 3, 34);
      var og = 0.5 + 0.5 * Math.sin(time * 6 + e.seed);
      ctx.globalAlpha = 0.4 + og * 0.5;
      ctx.fillStyle = '#c78fe8';
      ctx.beginPath(); ctx.arc(x + 16, my - 28, 6, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    drawEnemyStatus(e, x, y);
    drawHpBar(e, x, y - (e.boss ? 100 : (e.type === 'brute' ? 78 : 56)));
    ctx.restore();
  }
