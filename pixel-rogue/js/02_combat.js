"use strict";
  function hitEnemy(e, dmg, ang, crit, noBoom, quiet){
    e.hp -= dmg;
    e.hitT = quiet ? Math.min(e.hitT, 0.06) : 0.16;
    if (!quiet){
      e.kx += Math.cos(ang) * 130;
      e.ky += Math.sin(ang) * 130;
      addFx(e.px, e.py - 18, '#ffd36a', 5);
      addText(e.px + (Math.random() - 0.5) * 14, e.py - 46, (crit ? '暴击 ' : '') + Math.round(dmg), crit ? '#ffe066' : '#ffe9a8', 0.7);
      shake = Math.max(shake, crit ? 6 : 2);
    }
    if (e.hp <= 0){
      e.dead = true;
      combo++; comboT = 3.0;
      hitstop = Math.max(hitstop, e.boss ? 0.20 : (e.elite ? 0.12 : 0.045));
      if (combo > 1 && combo % 5 === 0)
        addText(player.px, player.py - 82, '连杀 ' + combo + '！', '#ffcf66', 1.0);
      gainGold(e.boss ? 100 : (e.elite ? 30 : (e.type === 'brute' ? 12 : (e.type === 'skel' ? 5 : 3))));
      addFx(e.px, e.py - 18, '#8ee39c', 12);
      var heal = rv('fang');
      if (heal > 0){
        player.hp = Math.min(player.maxHp, player.hp + heal);
        addText(player.px, player.py - 64, '+' + heal, '#8ee39c', 0.7);
      }
      if (e.boss){
        items.push({ x: e.px, y: e.py, type: 'relic', relic: rollEliteRelic(), seed: Math.random() * 10, bob: Math.random() * 6 });
        items.push({ x: e.px + 30, y: e.py, type: 'weapon', gun: WEAPON_KEYS[rnd(WEAPON_KEYS.length)], seed: Math.random() * 10, bob: Math.random() * 6 });
        items.push({ x: e.px - 30, y: e.py, type: 'potion', seed: Math.random() * 10, bob: Math.random() * 6 });
        portalOpen = true;
        addFx(e.px, e.py - 26, '#ffcf66', 34);
        shake = Math.max(shake, 14);
        addText(e.px, e.py - 76, 'BOSS 击败！传送门开启', '#ffcf66', 2.0);
      }
      if (e.elite){
        items.push({ x: e.px, y: e.py, type: 'relic', relic: rollEliteRelic(), seed: Math.random() * 10, bob: Math.random() * 6 });
        addFx(e.px, e.py - 22, '#e8be55', 22);
        addText(e.px, e.py - 60, '精英掉落！', '#e8be55', 1.2);
      }
      if (Math.random() < (e.elite ? 1 : 0.18)) items.push({ x: e.px, y: e.py, type: 'potion', seed: Math.random() * 10, bob: Math.random() * 6 });

      var bm = rv('boom');
      if (bm > 0 && !noBoom){
        addFx(e.px, e.py - 16, '#ff9a5e', 14);
        shake = Math.max(shake, 6);
        for (var bi = 0; bi < enemies.length; bi++){
          var be = enemies[bi];
          if (be.dead) continue;
          if (dist(be.px, be.py - 18, e.px, e.py - 18) < 85)
            hitEnemy(be, bm, angTo(e.px, e.py - 18, be.px, be.py - 18), false, true);
        }
      }
      checkRoomClear(e.room);
      checkFloorClear();
      syncHud();
    }
  }

  function checkFloorClear(){
    if (floorCleared) return;
    for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) return;
    floorCleared = true;
    player.hp = Math.min(player.maxHp, player.hp + 15);
    var g = gainGold(25);
    addText(player.px, player.py - 84, '全场清空！+' + g + ' 金币', '#e8be55', 1.8);
    addText(player.px, player.py - 62, '回复 15 生命', '#8ee39c', 1.6);
    addFx(player.px, player.py - 22, '#e8be55', 24);
    items.push({ x: player.px, y: player.py, type: 'weapon', gun: WEAPON_KEYS[rnd(WEAPON_KEYS.length)], seed: Math.random() * 10, bob: Math.random() * 6 });
    syncHud();
  }

  function upgradeCurrentWeapon(){
    var s = player.idx;
    var lv = player.wlv[s] || 1;
    if (lv >= 5) return false;
    player.wlv[s] = lv + 1;
    addText(player.px, player.py - 64, WEAPONS[player.slots[s]].name + ' 升级 Lv' + player.wlv[s], '#9fe8ff', 2.4, 20);
    syncHud();
    syncWeaponIcons();
    return true;
  }

  function pickupWeapon(gun){
    for (var i = 0; i < player.slots.length; i++){
      if (player.slots[i] === gun){
        player.idx = i;
        player.reloadT = 0;
        if ((player.wlv[i] || 1) < 5){
          player.wlv[i] = (player.wlv[i] || 1) + 1;
          addText(player.px, player.py - 64, '武器合成 ' + WEAPONS[gun].name + ' Lv' + player.wlv[i], '#ffcf66', 2.6, 20);
        } else {
          gainGold(15);
          addText(player.px, player.py - 62, '武器已满级 +金币', '#ffe08a', 2.2, 18);
        }
        syncHud();
        syncWeaponIcons();
        return 'done';
      }
    }
    if (player.slots.length < 2){
      player.slots.push(gun);
      player.wlv.push(1);
      player.ammo.push(WEAPONS[gun].mag ? WEAPONS[gun].mag : -1);
      player.idx = player.slots.length - 1;
      player.reloadT = 0;
      addText(player.px, player.py - 64, '获得 ' + WEAPONS[gun].name, '#9fe8ff', 2.6, 20);
      addText(player.px, player.py - 44, WEAPONS[gun].desc, '#e2d7f6', 2.6, 15);
      syncHud();
      syncWeaponIcons();
      return 'done';
    }
    return 'confirm';
  }

  function openWeaponConfirm(item){
    var gun = item.gun;
    var oldId = player.slots[player.idx];
    var oldWp = WEAPONS[oldId], newWp = WEAPONS[gun];
    pendingReplace = item;
    choosingWeapon = true;
    item.ignored = true;
    document.getElementById('confirmText').innerHTML =
      '是否将 <span class="old">' + oldWp.name + (player.wlv[player.idx] > 1 ? ' Lv' + player.wlv[player.idx] : '') +
      '</span> 替换为 <span class="new">' + newWp.name + '</span>？';
    document.getElementById('confirmDesc').innerHTML =
      newWp.cls + ' · ' + newWp.desc + '<br>替换后新武器从 Lv1 开始';
    document.getElementById('weaponConfirm').classList.remove('hide');
  }

  function closeWeaponConfirm(){
    document.getElementById('weaponConfirm').classList.add('hide');
    choosingWeapon = false;
  }

  function confirmWeaponReplace(){
    if (!pendingReplace) return;
    var item = pendingReplace;
    var gun = item.gun;
    pendingReplace = null;
    player.slots[player.idx] = gun;
    player.wlv[player.idx] = 1;
    player.ammo[player.idx] = WEAPONS[gun].mag ? WEAPONS[gun].mag : -1;
    player.reloadT = 0;
    var at = items.indexOf(item);
    if (at >= 0) items.splice(at, 1);
    addText(player.px, player.py - 64, '替换为 ' + WEAPONS[gun].name, '#9fe8ff', 2.6, 20);
    addText(player.px, player.py - 44, WEAPONS[gun].desc, '#e2d7f6', 2.6, 15);
    addFx(item.x, item.y - 14, '#9fe8ff', 8);
    closeWeaponConfirm();
    syncHud();
    syncWeaponIcons();
  }

  function cancelWeaponReplace(){
    if (pendingReplace) pendingReplace.ignored = true;
    pendingReplace = null;
    closeWeaponConfirm();
  }

  function tryBuy(){
    var best = -1, bd = 80;
    for (var i = 0; i < items.length; i++){
      var it = items[i];
      if (it.type !== 'shop') continue;
      var d = dist(it.x, it.y, player.px, player.py);
      if (d < bd){ bd = d; best = i; }
    }
    if (best < 0) return;
    var item = items[best], p = item.payload;
    if (gold < item.price){
      addText(player.px, player.py - 64, '金币不足（需要 ' + item.price + '）', '#ff8b9a', 0.9);
      return;
    }
    if (p.kind === 'heal' && player.hp >= player.maxHp){
      addText(player.px, player.py - 64, '生命已满', '#ff8b9a', 0.8);
      return;
    }
    if (p.kind === 'upgrade' && (player.wlv[player.idx] || 1) >= 5){
      addText(player.px, player.py - 64, '当前武器已满级', '#ff8b9a', 0.9);
      return;
    }
    gold -= item.price;
    addFx(item.x, item.y - 20, '#e8be55', 8);
    if (p.kind === 'heal'){
      player.hp = Math.min(player.maxHp, player.hp + 50);
      addText(player.px, player.py - 64, '+50 HP', '#8ee39c', 1.0);
    } else if (p.kind === 'weapon'){
      pickupWeapon(p.gun);
    } else if (p.kind === 'upgrade'){
      upgradeCurrentWeapon();
    } else if (p.kind === 'relic'){
      applyRelic(rollEliteRelic());
    }
    items.splice(best, 1);
    syncHud();
  }

  // ---------------- 更新 ----------------
  function moveWithWalls(e, dx, dy, r){
    if (dx && !circleWall(e.px + dx, e.py - r * 0.4, r)) e.px += dx;
    if (dy && !circleWall(e.px, e.py - r * 0.4 + dy, r)) e.py += dy;
  }

  function los(ax, ay, bx, by){
    var d = dist(ax, ay, bx, by), steps = Math.ceil(d / 16);
    for (var i = 1; i < steps; i++){
      var t = i / steps;
      var x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      if (solidAt(Math.floor(x / TILE), Math.floor(y / TILE))) return false;
    }
    return true;
  }

  function update(dt){
    time += dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 30);
    if (comboT > 0){
      comboT -= dt;
      if (comboT <= 0 && combo > 0){ combo = 0; syncHud(); }
    }

    if (player.invT > 0) player.invT = Math.max(0, player.invT - dt);
    if (player.attackAnim > 0) player.attackAnim = Math.max(0, player.attackAnim - dt);
    if (player.leechCd > 0) player.leechCd = Math.max(0, player.leechCd - dt);
    if (player.dualBuffT > 0) player.dualBuffT = Math.max(0, player.dualBuffT - dt);
    if (player.laserLock > 0) player.laserLock = Math.max(0, player.laserLock - dt);
    if (player.reloadT > 0){
      player.reloadT -= dt;
      if (player.reloadT <= 0){
        player.reloadT = 0;
        var rw = WEAPONS[player.slots[player.idx]];
        if (rw.mag) player.ammo[player.idx] = rw.mag;
        addText(player.px, player.py - 58, '装填完成', '#ffcf66', 0.7);
        syncHud();
      }
    }
    if (player.armor < player.maxArmor){
      if (player.armorDelay > 0) player.armorDelay = Math.max(0, player.armorDelay - dt);
      else player.armor = Math.min(player.maxArmor, player.armor + 12 * dt);
    }
    var shieldSec = RV.shield[rlv('shield')];
    if (shieldSec > 0){
      if (player.shield < 1){
        player.shieldT -= dt;
        if (player.shieldT <= 0){ player.shield = 1; player.shieldT = shieldSec; }
      }
    } else { player.shield = 0; }
    player.kx *= Math.pow(0.001, dt);
    player.ky *= Math.pow(0.001, dt);

    // 玩家移动
    var mx = 0, my = 0;
    if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) my += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
    if (mx || my){
      var len = Math.sqrt(mx * mx + my * my);
      mx /= len; my /= len;
      var spd = 394 * (1 + rv('boots')) * (player.dualBuffT > 0 ? 1.10 : 1);
      var stepX = (mx * spd + player.kx) * dt;
      var stepY = (my * spd + player.ky) * dt;
      moveWithWalls(player, stepX, stepY, 15);
      player.dir = Math.abs(mx) > Math.abs(my) ? (mx < 0 ? 'left' : 'right') : (my < 0 ? 'up' : 'down');
      player.moving = true;
    } else {
      player.moving = false;
      moveWithWalls(player, player.kx * dt, player.ky * dt, 15);
    }

    // 射击
    if (mouse.down) fire(false);
    if (keys['KeyJ'] || keys['Space']) fire(true);

    // 房间进入检测
    var ptx = Math.floor(player.px / TILE), pty = Math.floor(player.py / TILE);
    var curRoom = roomAtTile(ptx, pty);
    if (curRoom >= 0) enterRoom(curRoom);
    markExplored();

    // 战斗增援：锁门房间会周期性刷新一波敌人，制造持续压力
    for (var wi = 0; wi < rooms.length; wi++){
      var wr = rooms[wi];
      if (!wr.locked || wr.isShop || wr.cleared) continue;
      if (wr.waveT === undefined){ wr.waveT = 4.5; wr.waves = 0; }
      wr.waveT -= dt;
      if (wr.waveT > 0) continue;
      var maxWaves = 2 + Math.floor(floorNo / 3);
      if (wr.waves >= maxWaves) continue;
      wr.waves++;
      wr.waveT = Math.max(4, 8 - floorNo * 0.4);
      spawnReinforcements(wi, 3 + rnd(2) + Math.floor(floorNo / 4));
      addText(player.px, player.py - 92, '增援来袭！', '#ff8b9a', 1.0);
      shake = Math.max(shake, 6);
    }

    // 敌人
    for (var i = 0; i < enemies.length; i++){
      var e = enemies[i];
      if (e.dead) continue;
      if (e.hitT > 0) e.hitT = Math.max(0, e.hitT - dt);
      if (e.shootT > 0) e.shootT -= dt;
      if (e.slowT > 0) e.slowT = Math.max(0, e.slowT - dt);
      if (e.burnT > 0){
        e.burnT = Math.max(0, e.burnT - dt);
        e.burnTick = (e.burnTick || 0) - dt;
        if (e.burnTick <= 0){
          e.burnTick = 0.4;
          hitEnemy(e, e.burnDps * 0.4, 0, false, true, true);
        }
        if (e.dead) continue;
      }
      if (e.poisonT > 0){
        e.poisonT = Math.max(0, e.poisonT - dt);
        e.poisonTick = (e.poisonTick || 0) - dt;
        if (e.poisonTick <= 0){
          e.poisonTick = 0.5;
          hitEnemy(e, Math.max(1, e.poisonStacks) * 1.6, 0, false, true, true);
        }
        if (e.dead) continue;
        if (e.poisonT <= 0) e.poisonStacks = 0;
      }
      if (e.room !== undefined && e.room >= 0 && rooms[e.room] && !rooms[e.room].entered) continue;

      var bodyY = e.py - 18;
      var dx = player.px - e.px, dy = (player.py - 24) - bodyY;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / d, uy = dy / d;

      e.kx *= Math.pow(0.0005, dt);
      e.ky *= Math.pow(0.0005, dt);

      var want = e.type === 'bat' ? 46 : (e.type === 'skel' ? 240 : (e.type === 'mage' ? 210 : 0));
      var slowMul = e.slowT > 0 ? e.slowMul : 1;
      if (d > want + 6){
        var aggro = (e.room !== undefined && rooms[e.room] && rooms[e.room].locked) ? 1.12 : 1;
        var sp = e.speed * slowMul * aggro;
        var wig = e.type === 'bat' ? Math.sin(time * 7 + e.seed) * 0.7 : 0;
        var ax = ux - uy * wig, ay = uy + ux * wig;
        var al = Math.sqrt(ax * ax + ay * ay) || 1;
        var vx = ax / al * sp + e.kx;
        var vy = ay / al * sp + e.ky;
        moveWithWalls(e, vx * dt, vy * dt, e.r);
      } else if (d < want - 20){
        moveWithWalls(e, -ux * e.speed * 0.7 * dt, -uy * e.speed * 0.7 * dt, e.r);
      }

      // 敌人之间分离
      for (var j = 0; j < enemies.length; j++){
        if (j === i) continue;
        var o = enemies[j];
        if (o.dead || o.room !== e.room) continue;
        var sx = e.px - o.px, sy = e.py - o.py;
        var sd = Math.sqrt(sx * sx + sy * sy);
        if (sd > 0.01 && sd < e.r + o.r - 2){
          var push = (e.r + o.r - 2 - sd) * 0.5;
          e.px += sx / sd * push;
          e.py += sy / sd * push;
        }
      }

      // 接触伤害
      if (d < e.r + 17) hurtPlayer(e.dmg);

      // Boss 环形弹幕
      if (e.boss && e.shootT <= 0 && d < 720 && los(e.px, bodyY, player.px, player.py - 24)){
        e.shootT = 1.5 + Math.random() * 0.4;
        var a0 = angTo(e.px, bodyY, player.px, player.py - 24);
        for (var bk = 0; bk < 10; bk++){
          var ba = a0 + bk * Math.PI * 2 / 10;
          bullets.push({
            x: e.px + Math.cos(ba) * 26, y: bodyY + Math.sin(ba) * 26,
            vx: Math.cos(ba) * 245, vy: Math.sin(ba) * 245,
            dmg: 13 + floorNo, life: 2.4, maxLife: 2.4,
            color: '#ff6b6b', size: 6, pierce: 0, foe: true, hit: []
          });
        }
        addFx(e.px, bodyY, '#ff6b6b', 10);
      }

      // 远程怪物射击
      if ((e.type === 'skel' || e.type === 'mage') && e.shootT <= 0 && d < 560 && los(e.px, bodyY, player.px, player.py - 24)){
        var a = angTo(e.px, bodyY, player.px, player.py - 24);
        if (e.type === 'skel'){
          e.shootT = 1.5 + Math.random() * 0.5;
          bullets.push({
            x: e.px + Math.cos(a) * 16, y: bodyY + Math.sin(a) * 16,
            vx: Math.cos(a) * 330, vy: Math.sin(a) * 330,
            dmg: 11 + floorNo, life: 2.0, maxLife: 2.0,
            color: '#ff7a5e', size: 5, pierce: 0, foe: true, hit: []
          });
        } else {
          e.shootT = 1.8 + Math.random() * 0.6;
          for (var k = -1; k <= 1; k++){
            var aa = a + k * 0.17;
            bullets.push({
              x: e.px + Math.cos(aa) * 16, y: bodyY + Math.sin(aa) * 16,
              vx: Math.cos(aa) * 300, vy: Math.sin(aa) * 300,
              dmg: 9 + floorNo, life: 2.2, maxLife: 2.2,
              color: '#c78fe8', size: 5, pierce: 0, foe: true, hit: []
            });
          }
          addFx(e.px, bodyY, '#c78fe8', 4);
        }
      }
    }

    // 子弹
    for (var b = bullets.length - 1; b >= 0; b--){
      var bu = bullets[b];
      bu.life -= dt;
      var mvx = bu.vx * dt, mvy = bu.vy * dt;
      var nx2 = bu.x + mvx, ny2 = bu.y + mvy;
      var wallX = solidAt(Math.floor(nx2 / TILE), Math.floor(bu.y / TILE));
      var wallY = solidAt(Math.floor(bu.x / TILE), Math.floor(ny2 / TILE));
      if (!bu.foe && (bu.ricochet || 0) > 0){
        if (wallX){ bu.vx = -bu.vx; bu.ricochet--; bu.bounces++; wallX = false; nx2 = bu.x; }
        if (wallY){ bu.vy = -bu.vy; bu.ricochet--; bu.bounces++; wallY = false; ny2 = bu.y; }
      }
      if (wallX || wallY){
        if (bu.rocket){ explodeAt(bu.x, bu.y, bu.blast, bu.rocket, bu.selfDamage); }
        else if (bu.gravity){ spawnBlackHole(bu.x, bu.y); }
        else addFx(bu.x, bu.y, bu.color, 2);
        bullets.splice(b, 1);
        continue;
      }
      bu.x = nx2; bu.y = ny2;
      bu.traveled = (bu.traveled || 0) + Math.sqrt(bu.vx * bu.vx + bu.vy * bu.vy) * dt;
      if (bu.life <= 0){
        if (bu.rocket) explodeAt(bu.x, bu.y, bu.blast, bu.rocket, bu.selfDamage);
        else if (bu.gravity) spawnBlackHole(bu.x, bu.y);
        else addFx(bu.x, bu.y, bu.color, 2);
        bullets.splice(b, 1);
        continue;
      }
      if (bu.foe){
        if (dist(bu.x, bu.y, player.px, player.py - 24) < 17){
          hurtPlayer(bu.dmg);
          addFx(bu.x, bu.y, '#ff9a7a', 5);
          bullets.splice(b, 1);
          continue;
        }
      } else {
        var removed = false;
        for (var m = 0; m < enemies.length; m++){
          var em = enemies[m];
          if (em.dead || bu.hit.indexOf(m) >= 0) continue;
          if (dist(bu.x, bu.y, em.px, em.py - 18) < em.r + bu.size){
            if (bu.rocket){
              explodeAt(bu.x, bu.y, bu.blast, bu.rocket, bu.selfDamage);
              removed = true;
              break;
            }
            if (bu.gravity){
              spawnBlackHole(em.px, em.py - 10);
              hitEnemy(em, bu.dmg, 0, false, true, true);
              removed = true;
              break;
            }
            var hbAng = Math.atan2(bu.vy, bu.vx);
            var hitDmg = bu.dmg * (1 + 0.25 * (bu.bounces || 0));
            if (bu.closeBonus) hitDmg *= 1 + bu.closeBonus * clamp(1 - bu.traveled / 340, 0, 1);
            if (bu.fullBonus && em.hp >= em.maxHp) hitDmg *= 1 + bu.fullBonus;
            if (bu.longRange) hitDmg *= 1 + bu.longRange * clamp(bu.traveled / 1000, 0, 1);
            var crit = Math.random() < (0.12 + rv('scope') + (bu.critBonus || 0));
            if (bu.lastCrit) crit = true;
            hitEnemy(em, hitDmg * (crit ? (bu.lastCrit ? 2.0 : 1.8) + rv('core') : 1), hbAng, crit);
            if (bu.knock){
              em.kx += Math.cos(hbAng) * bu.knock;
              em.ky += Math.sin(hbAng) * bu.knock;
            }
            if (bu.burn > 0){
              em.burnT = Math.max(em.burnT || 0, 3.2);
              em.burnDps = Math.max(em.burnDps || 0, bu.burn);
              addFx(em.px, em.py - 24, '#ff7a2a', 3);
            }
            if (bu.firePool && Math.random() < 0.4) spawnFirePool(em.px, em.py);
            if (bu.poison > 0){
              em.poisonStacks = (em.poisonStacks || 0) + bu.poison;
              em.poisonT = 4;
              addFx(em.px, em.py - 20, '#8ee39c', 3);
              if (em.poisonStacks >= 5){
                em.poisonStacks = 0;
                spawnPoisonCloud(em.px, em.py);
                addText(em.px, em.py - 50, '毒爆！', '#8ee39c', 0.9);
                hitEnemy(em, 18 + floorNo * 2, hbAng, false, true, true);
              }
            }
            var fr = rv('frost');
            if (fr > 0){ em.slowT = 1.2; em.slowMul = 1 - fr; }
            var lc = rv('leech');
            if (lc > 0 && player.leechCd <= 0){
              player.hp = Math.min(player.maxHp, player.hp + lc);
              player.leechCd = 0.35;
              addText(player.px, player.py - 58, '+' + lc, '#e05f75', 0.6);
              syncHud();
            }
            bu.hit.push(m);
            if (bu.pierce > 0){ bu.pierce--; }
            else { removed = true; }
            break;
          }
        }
        if (removed){ bullets.splice(b, 1); continue; }
      }
    }

    // 拾取
    for (var it = items.length - 1; it >= 0; it--){
      var item = items[it];
      if (item.type === 'shop') continue;
      var pickupR = 55 + rv('magnet');
      var itemDist = dist(item.x, item.y, player.px, player.py);
      if (item.ignored){
        if (itemDist > pickupR + 30) item.ignored = false;
        continue;
      }
      if (itemDist > pickupR) continue;
      var consumed = true;
      if (item.type === 'coin'){
        var cg = gainGold(3);
        addText(item.x, item.y - 34, '+' + cg, '#ffe08a', 0.8);
      } else if (item.type === 'potion'){
        player.hp = Math.min(player.maxHp, player.hp + 25);
        addText(item.x, item.y - 34, '+25 HP', '#ff9fae', 0.9);
        syncHud();
      } else if (item.type === 'weapon'){
        var pickRes = pickupWeapon(item.gun);
        if (pickRes === 'confirm'){
          openWeaponConfirm(item);
          consumed = false;
        }
      } else if (item.type === 'relic'){
        applyRelic(item.relic);
      }
      if (consumed){
        addFx(item.x, item.y - 14, item.type === 'relic' ? '#e8be55' : (item.type === 'coin' ? '#ffe08a' : '#ff9fae'), 4);
        items.splice(it, 1);
      } else {
        break;
      }
    }

    // 传送门（击败 Boss 后开启）
    if (portalOpen && stairs && dist(player.px, player.py, stairs.x, stairs.y) < 36) nextFloor();

    // 地面/空中特效
    for (var ef = effects.length - 1; ef >= 0; ef--){
      var fx2 = effects[ef];
      fx2.life -= dt;
      if (fx2.type === 'fire'){
        fx2.tick = (fx2.tick || 0) - dt;
        if (fx2.tick <= 0){
          fx2.tick = 0.4;
          for (var fi = 0; fi < enemies.length; fi++){
            var fe = enemies[fi];
            if (fe.dead) continue;
            if (dist(fx2.x, fx2.y, fe.px, fe.py - 10) < fx2.r){
              fe.burnT = Math.max(fe.burnT || 0, 1.2);
              fe.burnDps = Math.max(fe.burnDps || 0, fx2.dps);
              hitEnemy(fe, fx2.dps * 0.4, 0, false, true, true);
            }
          }
          if (Math.random() < 0.5) addFx(fx2.x + (Math.random() - 0.5) * fx2.r, fx2.y - 10, '#ff7a2a', 1);
        }
      } else if (fx2.type === 'poison'){
        fx2.tick = (fx2.tick || 0) - dt;
        if (fx2.tick <= 0){
          fx2.tick = 0.5;
          for (var pi = 0; pi < enemies.length; pi++){
            var pe = enemies[pi];
            if (pe.dead) continue;
            if (dist(fx2.x, fx2.y, pe.px, pe.py - 10) < fx2.r){
              pe.poisonStacks = Math.min(5, (pe.poisonStacks || 0) + 1);
              pe.poisonT = Math.max(pe.poisonT || 0, 2);
              hitEnemy(pe, fx2.dps, 0, false, true, true);
            }
          }
          if (Math.random() < 0.4) addFx(fx2.x + (Math.random() - 0.5) * fx2.r, fx2.y - 12, '#8ee39c', 1);
        }
      } else if (fx2.type === 'blackhole'){
        fx2.tick = (fx2.tick || 0) - dt;
        for (var hi = 0; hi < enemies.length; hi++){
          var he = enemies[hi];
          if (he.dead) continue;
          var hd = dist(fx2.x, fx2.y, he.px, he.py - 10);
          if (hd < fx2.r && hd > 6){
            he.px += (fx2.x - he.px) * Math.min(1, dt * 2.8);
            he.py += (fx2.y + 10 - he.py) * Math.min(1, dt * 2.8);
            if (fx2.tick <= 0) hitEnemy(he, 2, 0, false, true, true);
          }
        }
        if (fx2.tick <= 0) fx2.tick = 0.35;
      }
      if (fx2.life <= 0) effects.splice(ef, 1);
    }

    // 粒子 & 文字
    for (var p2 = fx.length - 1; p2 >= 0; p2--){
      var f = fx[p2];
      f.life -= dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 300 * dt;
      if (f.life <= 0) fx.splice(p2, 1);
    }
    for (var t2 = texts.length - 1; t2 >= 0; t2--){
      var tx = texts[t2];
      tx.life -= dt;
      tx.y -= 28 * dt;
      if (tx.life <= 0) texts.splice(t2, 1);
    }

    var tcx = clamp(player.px - W / 2, 0, MW * TILE - W);
    var tcy = clamp(player.py - H / 2, 0, MH * TILE - H);
    camX = lerp(camX, tcx, Math.min(1, dt * 9));
    camY = lerp(camY, tcy, Math.min(1, dt * 9));
  }

  // ---------------- 渲染 ----------------
  function drawMap(){
    var x0 = Math.floor(camX / TILE) - 1, x1 = Math.ceil((camX + W) / TILE) + 1;
    var y0 = Math.floor(camY / TILE) - 1, y1 = Math.ceil((camY + H) / TILE) + 1;
    for (var y = y0; y <= y1; y++){
      for (var x = x0; x <= x1; x++){
        if (x < 0 || y < 0 || x >= MW || y >= MH) continue;
        var sx = Math.round(x * TILE - camX);
        var sy = Math.round(y * TILE - camY);
        if (map[y][x] === 1){
          var r = h2(x, y);
          ctx.fillStyle = r > 0.5 ? '#3a3550' : '#373248';
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = 'rgba(255,255,255,.035)';
          ctx.fillRect(sx + 1, sy + 1, TILE - 2, 1);
          ctx.fillStyle = 'rgba(0,0,0,.16)';
          ctx.fillRect(sx, sy + TILE - 2, TILE, 2);
          if (r > 0.62){
            ctx.fillStyle = '#454064';
            ctx.fillRect(sx + 8 + ((r * 100) | 0) % 26, sy + 10 + ((r * 70) | 0) % 24, 4, 4);
          }
          if (r < 0.16){
            ctx.fillStyle = '#302c44';
            ctx.fillRect(sx + 9, sy + 28, 10, 2);
            ctx.fillRect(sx + 30, sy + 13, 6, 2);
          }
          // 靠墙边的地砖有阴影
          if (solidAt(x, y - 1)){
            ctx.fillStyle = 'rgba(0,0,0,.28)';
            ctx.fillRect(sx, sy, TILE, 8);
          }
          if (doorBlocked && doorBlocked[y][x]){
            ctx.fillStyle = '#231a12';
            ctx.fillRect(sx, sy, TILE, TILE);
            ctx.fillStyle = '#7a5a3a';
            ctx.fillRect(sx + 4, sy + 2, TILE - 8, TILE - 4);
            ctx.fillStyle = '#3a2a1a';
            for (var db = 0; db < 4; db++) ctx.fillRect(sx + 7 + db * 10, sy + 5, 4, TILE - 10);
            ctx.fillStyle = '#e8be55';
            ctx.fillRect(sx + TILE / 2 - 3, sy + TILE / 2 - 2, 6, 5);
          }
        } else if (!solidAt(x + 1, y) || !solidAt(x - 1, y) || !solidAt(x, y + 1) || !solidAt(x, y - 1)){
          ctx.fillStyle = '#1b1728';
          ctx.fillRect(sx, sy, TILE, TILE);
          if (solidAt(x, y + 1)){
            ctx.fillStyle = '#2a2440';
            ctx.fillRect(sx, sy, TILE, TILE - 14);
            ctx.fillStyle = '#39325a';
            ctx.fillRect(sx, sy, TILE, 4);
            ctx.fillStyle = '#141020';
            ctx.fillRect(sx + 6, sy + 16, TILE - 12, 20);
            if (h2(x, y) > 0.7){
              ctx.fillStyle = '#4a4272';
              ctx.fillRect(sx + 8, sy + 6, 8, 3);
              ctx.fillRect(sx + 28, sy + 10, 10, 3);
            }
          }
        }
      }
    }
    // 传送门
    if (stairs){
      var stx = Math.round(stairs.x - camX), sty = Math.round(stairs.y - camY);
      var glow = 0.5 + 0.5 * Math.sin(time * 4);
      ctx.save();
      if (portalOpen){
        ctx.globalAlpha = 0.35 + glow * 0.3;
        ctx.fillStyle = '#6fa8ff';
        ctx.beginPath(); ctx.ellipse(stx, sty - 14, 24, 34, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#0d1626';
        ctx.beginPath(); ctx.ellipse(stx, sty - 14, 18, 28, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8ec5ff';
        ctx.globalAlpha = 0.5 + glow * 0.5;
        ctx.beginPath(); ctx.ellipse(stx, sty - 14, 11, 20, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#e8be55';
        ctx.fillRect(stx - 2, sty - 62, 4, 4);
      } else {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#2a2440';
        ctx.beginPath(); ctx.ellipse(stx, sty - 14, 20, 30, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ff8b9a';
        ctx.fillRect(stx - 7, sty - 24, 14, 12);
        ctx.fillStyle = '#120c18';
        ctx.fillRect(stx - 2, sty - 20, 4, 5);
        ctx.font = 'bold 11px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ff8b9a';
        ctx.fillText('击败BOSS开启', stx, sty - 52);
        ctx.textAlign = 'left';
      }
      ctx.restore();
    }
  }

  function drawItems(){
    for (var i = 0; i < items.length; i++){
      var it = items[i];
      var x = Math.round(it.x - camX);
      var y = Math.round(it.y - camY);
      var bob = Math.sin(time * 4 + it.seed) * 3;
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#05040a';
      ctx.beginPath(); ctx.ellipse(x, y, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      if (it.type === 'coin'){
        ctx.fillStyle = '#6b4f16';
        ctx.fillRect(x - 6, y - 12 + bob, 12, 11);
        ctx.fillStyle = '#e8c04a';
        ctx.fillRect(x - 5, y - 11 + bob, 10, 9);
        ctx.fillStyle = '#ffe99a';
        ctx.fillRect(x - 3, y - 10 + bob, 3, 3);
      } else if (it.type === 'potion'){
        ctx.fillStyle = '#2a1620';
        ctx.fillRect(x - 5, y - 15 + bob, 10, 14);
        ctx.fillStyle = '#b9c6e0';
        ctx.fillRect(x - 2, y - 18 + bob, 4, 4);
        ctx.fillStyle = '#c8405a';
        ctx.fillRect(x - 4, y - 11 + bob, 8, 8);
        ctx.fillStyle = '#ff8ea2';
        ctx.fillRect(x - 3, y - 10 + bob, 2, 3);
      } else if (it.type === 'weapon'){
        ctx.fillStyle = '#1d2436';
        ctx.fillRect(x - 13, y - 22 + bob, 26, 20);
        ctx.fillStyle = '#435272';
        ctx.fillRect(x - 13, y - 22 + bob, 26, 4);
        ctx.fillStyle = '#8ea7d8';
        ctx.fillRect(x - 8, y - 15 + bob, 16, 4);
        ctx.fillStyle = '#ffe08a';
        ctx.fillRect(x - 5, y - 10 + bob, 10, 6);
        ctx.font = 'bold 11px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#bfe6ff';
        ctx.fillText(WEAPONS[it.gun].name, x, y - 30 + bob);
        ctx.textAlign = 'left';
      } else if (it.type === 'shop'){
        ctx.fillStyle = '#2a2440';
        ctx.fillRect(x - 18, y - 10, 36, 12);
        ctx.fillStyle = '#4a3b72';
        ctx.fillRect(x - 18, y - 10, 36, 3);
        var kd = it.payload.kind;
        if (kd === 'heal'){
          ctx.fillStyle = '#ff9fae'; ctx.fillRect(x - 8, y - 28 + bob, 16, 6);
          ctx.fillRect(x - 3, y - 33 + bob, 6, 16);
        } else if (kd === 'weapon'){
          ctx.fillStyle = '#8ea7d8'; ctx.fillRect(x - 12, y - 28 + bob, 18, 5);
          ctx.fillStyle = '#c9d2e0'; ctx.fillRect(x + 4, y - 27 + bob, 8, 3);
          ctx.fillStyle = '#5d6b8c'; ctx.fillRect(x - 10, y - 23 + bob, 5, 7);
        } else if (kd === 'upgrade'){
          ctx.fillStyle = '#9fe8ff'; ctx.fillRect(x - 2, y - 34 + bob, 4, 16);
          ctx.fillRect(x - 8, y - 28 + bob, 16, 4);
          ctx.fillStyle = '#ffe08a'; ctx.fillRect(x - 2, y - 38 + bob, 4, 4);
        } else {
          ctx.fillStyle = '#e8be55';
          ctx.beginPath();
          ctx.moveTo(x, y - 34 + bob); ctx.lineTo(x + 10, y - 24 + bob);
          ctx.lineTo(x, y - 14 + bob); ctx.lineTo(x - 10, y - 24 + bob);
          ctx.closePath(); ctx.fill();
        }
        ctx.font = 'bold 12px "Courier New", monospace';
        ctx.textAlign = 'center';
        var shopName = kd === 'heal' ? '回血药' : (kd === 'weapon' ? WEAPONS[it.payload.gun].name : (kd === 'upgrade' ? '武器升级' : '随机遗物'));
        ctx.fillStyle = '#dfd2f6';
        ctx.fillText(shopName, x, y - 50);
        ctx.fillStyle = gold >= it.price ? '#ffe08a' : '#ff8b9a';
        ctx.fillText(it.price + 'G', x, y - 38);
        ctx.textAlign = 'left';
      } else {
        var rg = 0.5 + 0.5 * Math.sin(time * 5);
        ctx.globalAlpha = 0.35 + rg * 0.35;
        ctx.fillStyle = '#e8be55';
        ctx.beginPath(); ctx.arc(x, y - 18 + bob, 22, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#3b2a10';
        ctx.fillRect(x - 9, y - 27 + bob, 18, 18);
        ctx.fillStyle = '#e8be55';
        ctx.fillRect(x - 7, y - 25 + bob, 14, 14);
        ctx.fillStyle = '#fff2b8';
        ctx.fillRect(x - 4, y - 22 + bob, 8, 8);
        ctx.fillStyle = '#6b4f16';
        ctx.fillRect(x - 2, y - 20 + bob, 4, 4);
      }
      ctx.restore();
    }
  }

  function drawHpBar(e, x, y){
    if (e.hp >= e.maxHp && !e.elite && !e.boss) return;
    var w = e.r * 2 + 6, h = e.boss ? 6 : 4;
    ctx.fillStyle = '#120c18';
    ctx.fillRect(x - w / 2, y, w, h);
    ctx.fillStyle = e.boss ? '#ff6b6b' : (e.elite ? '#e8be55' : '#e05f75');
    ctx.fillRect(x - w / 2 + 1, y + 1, (w - 2) * Math.max(0, e.hp / e.maxHp), h - 2);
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
      ctx.fillStyle = '#120a18';
      ctx.fillRect(x - 32, bh - 60, 64, 60);
      ctx.fillStyle = flash ? '#ffffff' : '#7a2a4a';
      ctx.fillRect(x - 28, bh - 56, 56, 54);
      ctx.fillStyle = flash ? '#ffffff' : '#d4506a';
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
    } else if (e.type === 'slime' || e.type === 'brute'){
      var big = e.type === 'brute';
      var s = big ? 1.7 : 1;
      var cx = x, cy = y - 4 + bob;
      ctx.fillStyle = '#1a2a22';
      ctx.fillRect(cx - 16 * s, cy - 26 * s, 32 * s, 22 * s);
      ctx.fillStyle = flash ? '#ffffff' : (big ? '#a05ad0' : '#4fbf6a');
      ctx.fillRect(cx - 13 * s, cy - 23 * s, 26 * s, 17 * s);
      ctx.fillStyle = flash ? '#ffffff' : (big ? '#c78fe8' : '#8fe89a');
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
    } else if (e.type === 'skel'){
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
