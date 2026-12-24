/* 实时战斗引擎：两军对垒 / 兵种指令 / 武将主动技 */
(function (global) {
  'use strict';

  const D = GameData;
  const C = {
    W: 1200, H: 560,
    caps: { infantry: 10, cavalry: 8, archer: 10, catapult: 4 },
    colX: { general: 340, infantry: 258, cavalry: 192, archer: 118, catapult: 46 },
    speedScale: 58,
    ranges: { general: 62, infantry: 48, cavalry: 52, archer: 300, catapult: 600 },
    intervals: { general: 1.05, infantry: 0.95, cavalry: 0.95, archer: 0.82, catapult: 2.8 },
    maxTime: 180,
    archerRadius: 0.5
  };

  const Battle = {
    canvas: null, ctx: null, stage: 1, units: [], projectiles: [], effects: [],
    time: 0, running: false, finished: false, raf: 0, lastTs: 0, active: false,
    onSnapshot: null, onEnd: null, onLog: null,
    ally: null, enemy: null, snapshotAcc: 0, result: null,
    enemyPower: 1, generalPower: 1, requiredBt: 0, pressure: false,
    minArcherHp: 90, uid: 0,

    start(canvas, stage, callbacks) {
      this.stop();
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.stage = stage;
      this.onSnapshot = callbacks && callbacks.onSnapshot;
      this.onEnd = callbacks && callbacks.onEnd;
      this.onLog = callbacks && callbacks.onLog;
      this.time = 0; this.finished = false; this.result = null;
      this.units = []; this.projectiles = []; this.effects = [];
      this.uid = 0; this.snapshotAcc = 0;
      this.ally = {
        infantryCharge: false, shield: false, shieldCdUntil: 0,
        cavCdUntil: 0, archerFocus: false, catapultMode: 'front',
        catapultCdUntil: 0
      };
      this.enemy = { aiActive: false, aiAt: Math.max(2.4, 7.5 - stage * 0.25), cavAt: 0, cavCdUntil: 0 };
      this.requiredBt = stage >= 10 ? Math.min(6, Math.max(1, Math.floor(stage / 10))) : 0;
      const promoted = this._promotedCount(this.requiredBt);
      this.pressure = stage >= 10 && promoted < 3;
      this.enemyPower = 1 + 0.014 * (stage - 1);
      this.generalPower = 1 + 0.012 * (stage - 1);
      if (this.pressure) this.enemyPower *= 1.45, this.generalPower *= 1.30;

      this._build();
      this.running = true; this.active = true; this.lastTs = 0;
      this._snap();
      this.raf = requestAnimationFrame(ts => this._loop(ts));
      return this;
    },

    _promotedCount(required) {
      if (!required) return 0;
      return Game.state.lineup.filter(id => {
        const st = id && Game.state.generals[id];
        return st && st.breakthroughs >= required;
      }).length;
    },

    stop() {
      this.running = false; this.active = false;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
    },

    isRunning() { return this.running; },

    rewardFor(stage, first) {
      let base = 180 + stage * 90;
      if (stage % 10 === 0) base = Math.round(base * 1.5);
      return Math.round(first ? base * 2 : base);
    },

    yuanbaoFor(stage) {
      return 200 + (stage % 5 === 0 ? 500 : 0);
    },

    _build() {
      const s = Game.state;
      const lineup = s.lineup.filter(Boolean).slice(0, 3);
      const n = lineup.length;
      lineup.forEach((id, i) => {
        const g = D.GENERAL_MAP[id];
        if (!g) return;
        const gs = Game.generalStats(g);
        const y = n === 1 ? 280 : n === 2 ? 190 + i * 180 : 145 + i * 135;
        this._addUnit({
          side: 'ally', type: 'general', general: g, name: g.name, x: C.colX.general, y,
          hp: gs.maxHp, atk: gs.atk, def: gs.def, speed: 66, range: C.ranges.general,
          interval: C.intervals.general, attackCd: 0.4, radius: 28, slot: i,
          skillLv: gs.skillLv, activeType: g.activeType, activeValue: Game.activeValue(g),
          breakthroughs: gs.breakthroughs, rarity: g.rarity
        });
        // 武将上阵被动：对应兵种攻击/防御加成已由 Game.troopStats 计入
      });

      D.TROOP_LIST.forEach(def => {
        const t = s.troops[def.id];
        const count = Math.min(t.count, C.caps[def.id]);
        if (count <= 0) return;
        const stats = Game.troopStats(def.id);
        const ys = this._spread(count, def.order);
        for (let i = 0; i < count; i++) {
          this._addUnit({
            side: 'ally', type: def.id, x: C.colX[def.id], y: ys[i],
            hp: stats.maxHp, atk: stats.atk, def: stats.def,
            speed: stats.speed * C.speedScale, range: C.ranges[def.id],
            interval: C.intervals[def.id], attackCd: 0.3 + i * 0.05,
            radius: def.id === 'catapult' ? 22 : 15, level: stats.level
          });
        }
      });

      const counts = {
        infantry: Math.min(C.caps.infantry, 3 + Math.floor((this.stage - 1) / 2)),
        cavalry: Math.min(C.caps.cavalry, 1 + Math.floor((this.stage - 1) / 3)),
        archer: Math.min(C.caps.archer, 2 + Math.floor((this.stage - 1) / 4)),
        catapult: Math.min(C.caps.catapult, Math.floor((this.stage + 2) / 5))
      };
      const lvl = Math.min(100, 1 + Math.floor((this.stage - 1) * 1.5));
      const troopMul = this.enemyPower;
      const eGenCount = this.stage >= 25 ? 3 : this.stage >= 10 ? 2 : 1;
      const eGenBt = Math.min(6, Math.floor(this.stage / 10));
      const eGenLvl = Math.min(10, 1 + Math.floor(this.stage / 5));
      for (let i = 0; i < eGenCount; i++) {
        const g = D.GENERALS.filter(x => x.rarity === 'gold')[(this.stage * 3 + i * 7) % 20];
        const gs = Game.generalStats(g, eGenBt, eGenLvl);
        const n2 = eGenCount;
        const y = n2 === 1 ? 280 : n2 === 2 ? 190 + i * 180 : 145 + i * 135;
        this._addUnit({
          side: 'enemy', type: 'general', general: g, name: g.name, x: C.W - C.colX.general, y,
          hp: Math.round(gs.maxHp * this.generalPower), atk: Math.round(gs.atk * this.generalPower),
          def: Math.round(gs.def * this.generalPower), speed: 66,
          range: C.ranges.general, interval: C.intervals.general, attackCd: 0.4,
          radius: 28, breakthroughs: eGenBt, rarity: 'gold'
        });
      }

      D.TROOP_LIST.forEach(def => {
        const num = counts[def.id] || 0;
        if (!num) return;
        const ys = this._spread(num, def.order);
        const base = D.TROOPS[def.id];
        const atk = base.atk * (1 + (lvl - 1) * 0.08) * troopMul;
        const df = base.def * (1 + (lvl - 1) * 0.05) * Math.sqrt(troopMul);
        const hp = base.maxHp * (1 + (lvl - 1) * 0.10) * troopMul;
        for (let i = 0; i < num; i++) {
          this._addUnit({
            side: 'enemy', type: def.id, x: C.W - C.colX[def.id], y: ys[i],
            hp: Math.round(hp), atk: Math.round(atk), def: Math.round(df),
            speed: base.speed * C.speedScale, range: C.ranges[def.id],
            interval: C.intervals[def.id], attackCd: 0.3 + i * 0.05,
            radius: def.id === 'catapult' ? 22 : 15, level: lvl
          });
        }
      });

      if (this.enemyPower > 1) {
        this.units.forEach(u => { if (u.side === 'enemy') u.aiHold = true; });
      }
      this.minArcherHp = Game.troopStats('archer').maxHp;
    },

    _spread(count, offset) {
      const gap = 42;
      const start = 280 - (count - 1) * gap / 2 + (offset - 1.5) * 7;
      const arr = [];
      for (let i = 0; i < count; i++) arr.push(Math.max(86, Math.min(500, start + i * gap)));
      return arr;
    },

    _addUnit(o) {
      const u = Object.assign({
        id: ++this.uid, x: 0, y: 280, hp: 100, maxHp: 100, atk: 10, def: 10,
        speed: 20, range: 50, interval: 1, attackCd: 0, radius: 15,
        dead: false, charging: false, chargeDir: 1, lastChargeDir: 0, chargeHitCd: 0,
        shield: false, autoFight: false, mode: '', aiHold: false,
        atkBuffUntil: 0, atkBuffValue: 0, speedBuffUntil: 0, speedBuffValue: 0,
        undyingUntil: 0, undyingActive: false, hitFlash: 0, skillCd: 0
      }, o);
      u.maxHp = u.hp;
      if (u.type === 'archer') u.mode = u.side === 'ally' ? 'random' : 'random';
      if (u.type === 'catapult') u.mode = 'front';
      this.units.push(u);
      return u;
    },

    _loop(ts) {
      if (!this.running) return;
      if (!this.lastTs) this.lastTs = ts;
      let dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.time += dt;
      this._update(dt);
      this._draw();
      this.snapshotAcc += dt;
      if (this.snapshotAcc >= 0.1) { this.snapshotAcc = 0; this._snap(); }
      if (!this.finished) this.raf = requestAnimationFrame(t => this._loop(t));
    },

    _update(dt) {
      const t = this.time;
      if (!this.enemy.aiActive && t >= this.enemy.aiAt) {
        this.enemy.aiActive = true;
        this.enemy.cavAt = t + 1.1;
        this.units.forEach(u => {
          if (u.side !== 'enemy') return;
          if (u.type === 'infantry' || u.type === 'general') u.autoFight = true;
          if (u.type === 'archer') u.mode = this.stage >= 5 ? 'focus' : 'random';
          if (u.type === 'catapult') u.mode = 'front';
        });
      }
      if (this.enemy.aiActive && t >= this.enemy.cavAt && t >= this.enemy.cavCdUntil) {
        this._chargeSide('enemy');
        this.enemy.cavCdUntil = t + 10;
        this.enemy.cavAt = t + 10;
      }

      this.units.forEach(u => {
        if (!this._alive(u)) return;
        if (u.hitFlash > 0) u.hitFlash -= dt;
        if (u.attackCd > 0) u.attackCd -= dt;
        if (u.skillCd > 0) u.skillCd -= dt;
        if (u.undyingActive) {
          if (t >= u.undyingUntil) { u.dead = true; u.undyingActive = false; }
          else u.hp = 0;
        }
        if (u.dead) return;
        if (u.type === 'cavalry' && u.charging) { this._chargeMove(u, dt); return; }
        const target = this._selectTarget(u);
        if (!target) return;
        const dist = this._dist(u, target);
        const moving = this._shouldMove(u);
        if (moving && dist > u.range * 0.82) {
          const sp = u.speed * (u.speedBuffUntil > t ? 1 + u.speedBuffValue : 1) * (u.shield ? 0.7 : 1);
          const dx = target.x - u.x, dy = target.y - u.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          u.x += dx / d * sp * dt;
          u.y += dy / d * sp * 0.62 * dt;
          u.y = Math.max(80, Math.min(505, u.y));
        }
        if (dist <= u.range && u.attackCd <= 0) this._attack(u, target);
      });

      this._updateProjectiles(dt);
      this._updateEffects(dt);
      this._checkEnd();
    },

    _clampAdvance(u) {
      if (u.type !== 'archer' && u.type !== 'catapult') return;
      const frontAlive = this.units.some(v => v.side !== u.side && this._alive(v) && (v.type === 'infantry' || v.type === 'general'));
      if (u.side === 'ally') {
        if (u.type === 'archer') u.x = Math.min(u.x, frontAlive ? 300 : 760);
        else u.x = Math.min(u.x, frontAlive ? 200 : 700);
      } else {
        if (u.type === 'archer') u.x = Math.max(u.x, frontAlive ? 900 : 440);
        else u.x = Math.max(u.x, frontAlive ? 1000 : 500);
      }
    },

    _shouldMove(u) {
      if (u.type === 'archer' || u.type === 'catapult') return true;
      if (u.side === 'ally') {
        if (u.type === 'infantry') return true;
        if (u.type === 'cavalry') return u.autoFight;
        if (u.type === 'general') return true;
        return false;
      }
      return this.enemy.aiActive && u.autoFight;
    },

    _alive(u) { return !u.dead && (u.hp > 0 || u.undyingActive); },
    _dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); },

    _selectTarget(u) {
      const list = this.units.filter(v => v.side !== u.side && this._alive(v));
      if (!list.length) return null;
      if (u.type === 'archer' || u.type === 'catapult') return this._nearest(u, list);
      if (u.type === 'general') {
        const gens = list.filter(v => v.type === 'general');
        if (gens.length && Math.random() < 0.55) return this._nearest(u, gens);
      }
      return this._nearest(u, list);
    },

    _nearest(u, list) {
      let best = null, bd = Infinity;
      list.forEach(v => { const d = this._dist(u, v); if (d < bd) { bd = d; best = v; } });
      return best;
    },

    _attack(u, target) {
      u.attackCd = u.interval;
      const atk = u.atk * (u.atkBuffUntil > this.time ? 1 + u.atkBuffValue : 1);
      if (u.type === 'archer') {
        this.projectiles.push({ kind: 'arrow', x: u.x, y: u.y - 12, tx: target.x, ty: target.y, sx: u.x, sy: u.y - 12,
          target, damage: atk, speed: 760, owner: u.side, life: 1.4 });
        return;
      }
      if (u.type === 'catapult') {
        const radius = 25;
        this.projectiles.push({ kind: 'boulder', x: u.x, y: u.y - 16, tx: target.x, ty: target.y, sx: u.x, sy: u.y - 16,
          damage: atk, speed: 430, owner: u.side, life: 3, radius });
        return;
      }
      this._damage(target, atk, u);
      if (this._alive(target)) this._knockback(target, u, 8);
      this.effects.push({ type: 'slash', x: target.x, y: target.y - 8, life: 0.18, maxLife: 0.18, color: u.side === 'ally' ? '#ffe08a' : '#ff8f7d' });
    },

    _knockback(target, source, amount) {
      const dir = target.x >= source.x ? 1 : -1;
      target.x = Math.max(50, Math.min(C.W - 50, target.x + dir * amount));
    },

    _updateProjectiles(dt) {
      const alive = [];
      this.projectiles.forEach(p => {
        p.life -= dt;
        const dx = p.tx - p.x, dy = p.ty - p.y;
        const d = Math.hypot(dx, dy);
        const step = p.speed * dt;
        if (d <= step || p.life <= 0) {
          this._impact(p);
          return;
        }
        p.x += dx / d * step;
        p.y += dy / d * step;
        alive.push(p);
      });
      this.projectiles = alive;
    },

    _impact(p) {
      if (p.kind === 'arrow') {
        if (p.target && this._alive(p.target)) {
          this._damage(p.target, p.damage, { side: p.owner });
        }
        this.effects.push({ type: 'spark', x: p.tx, y: p.ty, life: 0.16, maxLife: 0.16, color: '#f4e3b1' });
      } else {
        this.effects.push({ type: 'ring', x: p.tx, y: p.ty, r: 4, maxR: p.radius + 10, life: 0.4, maxLife: 0.4, color: '#f0c060' });
        this.units.forEach(v => {
          if (v.side === p.owner || !this._alive(v)) return;
          if (Math.hypot(v.x - p.tx, v.y - p.ty) <= p.radius) this._damage(v, p.damage, { side: p.owner });
        });
      }
    },

    _damage(target, raw, source) {
      if (!this._alive(target)) return;
      let dmg = raw * (120 / (120 + Math.max(0, target.def)));
      if (target.shield) dmg *= 0.7;
      dmg = Math.max(1, Math.round(dmg));
      target.hp -= dmg;
      target.hitFlash = 0.12;
      this.effects.push({ type: 'number', x: target.x + (Math.random() * 12 - 6), y: target.y - 26, text: '-' + dmg, life: 0.65, maxLife: 0.65, color: target.side === 'ally' ? '#ffd0c4' : '#ffe8a0' });
      if (target.hp <= 0) {
        if (target.undyingUntil > this.time && !target.undyingActive) {
          target.undyingActive = true;
          target.undyingUntil = this.time + 6;
          target.hp = 0;
          this.effects.push({ type: 'ring', x: target.x, y: target.y, r: 4, maxR: 38, life: 0.7, maxLife: 0.7, color: '#8fd8ff' });
        } else if (!target.undyingActive) {
          target.dead = true;
          target.hp = 0;
          this.effects.push({ type: 'dust', x: target.x, y: target.y, life: 0.6, maxLife: 0.6, color: '#b6a07a' });
        }
      }
    },

    _chargeSide(side) {
      const t = this.time;
      const list = this.units.filter(u => u.side === side && u.type === 'cavalry' && this._alive(u) && !u.charging);
      if (!list.length) return;
      list.forEach(u => {
        let dir = side === 'ally' ? 1 : -1;
        if (u.lastChargeDir !== 0) dir = u.x > C.W / 2 ? -1 : 1;
        u.charging = true;
        u.chargeDir = dir;
        u.lastChargeDir = dir;
        u.autoFight = side === 'ally' ? u.autoFight : true;
        u.chargeHitCd = 0;
        this.effects.push({ type: 'dust', x: u.x, y: u.y + 12, life: 0.42, maxLife: 0.42, color: '#c8b28a' });
      });
    },

    _chargeMove(u, dt) {
      const t = this.time;
      u.x += u.chargeDir * Math.max(140, u.speed * 4) * dt;
      u.y = Math.max(84, Math.min(500, u.y));
      u.chargeHitCd -= dt;
      if (u.chargeHitCd <= 0) {
        u.chargeHitCd = 0.3;
        let blocked = false;
        this.units.forEach(v => {
          if (v.side === u.side || !this._alive(v)) return;
          if (this._dist(u, v) < 62) {
            this._damage(v, u.atk * 2.2, u);
            if (this._alive(v)) this._knockback(v, u, 32);
            this.effects.push({ type: 'slash', x: v.x, y: v.y - 8, life: 0.2, maxLife: 0.2, color: '#ffd27a' });
            blocked = true;
          }
        });
        if (blocked) {
          u.charging = false;
          u.autoFight = true;
          this.effects.push({ type: 'dust', x: u.x, y: u.y + 10, life: 0.5, maxLife: 0.5, color: '#c8b28a' });
          return;
        }
      }
      if ((u.chargeDir > 0 && u.x >= C.W - 70) || (u.chargeDir < 0 && u.x <= 70)) {
        u.x = u.chargeDir > 0 ? C.W - 70 : 70;
        u.charging = false;
        u.autoFight = true;
        this.effects.push({ type: 'dust', x: u.x, y: u.y + 10, life: 0.6, maxLife: 0.6, color: '#c8b28a' });
      }
    },

    _updateEffects(dt) {
      this.effects.forEach(e => {
        e.life -= dt;
        if (e.type === 'ring') e.r += (e.maxR - e.r) * Math.min(1, dt * 10);
        if (e.type === 'number') e.y -= dt * 24;
      });
      this.effects = this.effects.filter(e => e.life > 0);
    },

    _checkEnd() {
      if (this.finished) return;
      const ally = this.units.filter(u => u.side === 'ally' && this._alive(u)).length;
      const enemy = this.units.filter(u => u.side === 'enemy' && this._alive(u)).length;
      if (ally === 0 || enemy === 0) {
        this._finish(ally > 0 && enemy === 0);
        return;
      }
      if (this.time >= C.maxTime) {
        const ah = this.units.filter(u => u.side === 'ally' && this._alive(u)).reduce((s, u) => s + u.hp / u.maxHp, 0);
        const eh = this.units.filter(u => u.side === 'enemy' && this._alive(u)).reduce((s, u) => s + u.hp / u.maxHp, 0);
        this._finish(ah >= eh);
      }
    },

    _finish(win) {
      if (this.finished) return;
      this.finished = true;
      this.running = false;
      const allyAlive = this.units.filter(u => u.side === 'ally' && this._alive(u)).length;
      const enemyAlive = this.units.filter(u => u.side === 'enemy' && this._alive(u)).length;
      this.result = { win, stage: this.stage, time: this.time, allyAlive, enemyAlive, pressure: this.pressure, requiredBt: this.requiredBt };
      this._snap();
      if (this.onEnd) this.onEnd(this.result);
    },

    _snap() {
      if (!this.onSnapshot) return;
      const t = this.time;
      const snap = {
        time: t,
        allyAlive: this.units.filter(u => u.side === 'ally' && this._alive(u)).length,
        enemyAlive: this.units.filter(u => u.side === 'enemy' && this._alive(u)).length,
        allyHp: this._hpPct('ally'), enemyHp: this._hpPct('enemy'),
        pressure: this.pressure,
        commands: {
          infantryCharge: this.ally.infantryCharge,
          shield: this.ally.shield,
          shieldCd: Math.max(0, this.ally.shieldCdUntil - t),
          cavCd: Math.max(0, this.ally.cavCdUntil - t),
          archerFocus: this.ally.archerFocus,
          catapultMode: this.ally.catapultMode,
          catapultCd: Math.max(0, this.ally.catapultCdUntil - t)
        },
        skills: Game.state.lineup.map((id, i) => {
          const g = id && D.GENERAL_MAP[id];
          const u = this.units.find(v => v.side === 'ally' && v.type === 'general' && v.slot === i);
          return {
            slot: i, name: g ? g.name : '', activeType: g ? g.activeType : null,
            troop: g ? g.troop : '', ready: !!(g && g.activeType && u && this._alive(u) && u.skillCd <= 0),
            cd: u ? Math.max(0, u.skillCd) : 0,
            alive: !!u && this._alive(u)
          };
        })
      };
      this.onSnapshot(snap);
    },

    _hpPct(side) {
      const list = this.units.filter(u => u.side === side);
      const max = list.reduce((s, u) => s + u.maxHp, 0) || 1;
      const cur = list.filter(u => this._alive(u)).reduce((s, u) => s + Math.max(0, u.hp), 0);
      return Math.max(0, Math.min(1, cur / max));
    },

    command(key) {
      if (!this.running) return { ok: false, msg: '战斗已结束' };
      const t = this.time;
      if (key === 1) {
        if (t < this.ally.shieldCdUntil) return { ok: false, msg: '举盾冷却中' };
        this.ally.shield = !this.ally.shield;
        this.units.forEach(u => { if (u.side === 'ally' && u.type === 'infantry') u.shield = this.ally.shield; });
        this.ally.shieldCdUntil = t + 3;
        const msg = this.ally.shield ? '步兵举盾：移速 -30%，减伤 30%' : '步兵卸盾：恢复机动';
        if (this.onLog) this.onLog(msg);
        this._snap();
        return { ok: true, msg };
      }
      if (key === 2) {
        if (t < this.ally.cavCdUntil) return { ok: false, msg: '骑兵冲锋冷却中' };
        this._chargeSide('ally');
        this.ally.cavCdUntil = t + 10;
        if (this.onLog) this.onLog('骑兵冲锋！再次按下可反向冲阵');
        this._snap();
        return { ok: true, msg: '骑兵冲锋！' };
      }
      return { ok: false, msg: '未知指令' };
    },

    useSkill(slot) {
      if (!this.running) return { ok: false, msg: '战斗已结束' };
      const id = Game.state.lineup[slot];
      const g = id && D.GENERAL_MAP[id];
      if (!g || !g.activeType) return { ok: false, msg: '该位置没有可释放主动技的武将' };
      const u = this.units.find(v => v.side === 'ally' && v.type === 'general' && v.slot === slot);
      if (!u || !this._alive(u)) return { ok: false, msg: g.name + ' 已阵亡' };
      if (u.skillCd > 0) return { ok: false, msg: '技能冷却中（' + Math.ceil(u.skillCd) + '秒）' };
      u.skillCd = 18;
      const time = this.time;
      const val = Game.activeValue(g);
      this.units.forEach(v => {
        if (v.side !== 'ally' || !this._alive(v) || v.type !== g.troop) return;
        if (g.activeType === 'atk') { v.atkBuffUntil = time + 8; v.atkBuffValue = val; }
        else if (g.activeType === 'speed') { v.speedBuffUntil = time + 8; v.speedBuffValue = val; }
        else if (g.activeType === 'undying') { v.undyingUntil = time + 6; }
        this.effects.push({ type: 'ring', x: v.x, y: v.y, r: 6, maxR: 30, life: 0.5, maxLife: 0.5, color: '#8fd8ff' });
      });
      const cap = Math.floor(this.minArcherHp * 0.5);
      const dmg = Math.max(12, Math.min(cap, Math.round(u.atk * 1.25 + 30 * u.skillLv)));
      const enemies = this.units.filter(v => v.side === 'enemy' && this._alive(v));
      let best = null, bestCount = -1;
      enemies.forEach(e => {
        let n = 0;
        enemies.forEach(o => { if (Math.hypot(o.x - e.x, o.y - e.y) <= 150) n++; });
        if (n > bestCount) { bestCount = n; best = e; }
      });
      if (best) {
        this.effects.push({ type: 'bigRing', x: best.x, y: best.y, r: 10, maxR: 150, life: 0.7, maxLife: 0.7, color: '#ffd76a' });
        enemies.forEach(e => {
          if (Math.hypot(e.x - best.x, e.y - best.y) <= 150) this._damage(e, dmg, { side: 'ally' });
        });
      }
      const msg = g.name + ' 释放【' + D.ACTIVE_INFO[g.activeType].name + '】· 范围伤害 ' + dmg + '（上限 ' + cap + '）';
      if (this.onLog) this.onLog(msg);
      this._snap();
      return { ok: true, msg };
    },

    /* ================= 绘制 ================= */
    _draw() {
      const ctx = this.ctx;
      if (!ctx) return;
      const W = C.W, H = C.H;
      ctx.clearRect(0, 0, W, H);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#b9d4cf');
      sky.addColorStop(0.35, '#dfe5cc');
      sky.addColorStop(0.62, '#e8d4a6');
      sky.addColorStop(1, '#c7ae7f');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = 'rgba(111,140,125,.45)';
      ctx.beginPath(); ctx.moveTo(0, 330);
      for (let x = 0; x <= W; x += 40) {
        ctx.lineTo(x, 250 + Math.sin(x * 0.005 + 1.2) * 34 + Math.sin(x * 0.013) * 12);
      }
      ctx.lineTo(W, 560); ctx.lineTo(0, 560); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(88,112,96,.55)';
      ctx.beginPath(); ctx.moveTo(0, 400);
      for (let x = 0; x <= W; x += 30) ctx.lineTo(x, 340 + Math.sin(x * 0.007 + 3) * 22);
      ctx.lineTo(W, 560); ctx.lineTo(0, 560); ctx.closePath(); ctx.fill();

      const ground = ctx.createLinearGradient(0, 360, 0, H);
      ground.addColorStop(0, '#c9b184');
      ground.addColorStop(0.5, '#b89a6c');
      ground.addColorStop(1, '#94764d');
      ctx.fillStyle = ground; ctx.fillRect(0, 360, W, H - 360);
      ctx.strokeStyle = 'rgba(96,72,42,.12)'; ctx.lineWidth = 1;
      for (let i = 0; i < 18; i++) {
        const y = 380 + i * 11;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y + Math.sin(i) * 3); ctx.stroke();
      }
      this._drawCamp(ctx, 'ally', 22, this.time);
      this._drawCamp(ctx, 'enemy', W - 22, this.time);

      const sorted = this.units.slice().sort((a, b) => a.y - b.y);
      sorted.forEach(u => { if (!u.dead) this._drawUnit(ctx, u); });
      this.projectiles.forEach(p => this._drawProjectile(ctx, p));
      this.effects.forEach(e => this._drawEffect(ctx, e));
      this._drawHpBars(ctx, sorted);
    },

    _drawCamp(ctx, side, x, t) {
      const ally = side === 'ally';
      ctx.save();
      ctx.translate(x, 470);
      for (let i = 0; i < 3; i++) {
        const px = ally ? i * 24 : -i * 24;
        ctx.strokeStyle = '#5d4228'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, -66 - i * 6); ctx.stroke();
        const wave = Math.sin(t * 3 + i) * 5;
        ctx.fillStyle = ally ? 'rgba(61,111,158,.85)' : 'rgba(168,58,50,.85)';
        ctx.beginPath();
        ctx.moveTo(px, -66 - i * 6);
        ctx.lineTo(px + (ally ? 30 : -30), -58 - i * 6 + wave);
        ctx.lineTo(px, -44 - i * 6);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = ally ? 'rgba(61,111,158,.2)' : 'rgba(168,58,50,.2)';
      ctx.beginPath(); ctx.ellipse(ally ? 30 : -30, 2, 54, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    },

    _drawUnit(ctx, u) {
      const ally = u.side === 'ally';
      const main = ally ? '#3d6f9e' : '#a83a32';
      const dark = ally ? '#20415e' : '#5e1f1a';
      const light = ally ? '#bcd9f0' : '#f0bfae';
      ctx.save();
      ctx.translate(u.x, u.y);
      const facing = ally ? 1 : -1;
      ctx.scale(facing, 1);
      const bounce = u.charging ? Math.sin(this.time * 34 + u.id) * 2.4 : Math.sin(this.time * 2.4 + u.id) * 0.7;
      ctx.fillStyle = 'rgba(40,29,16,.24)';
      ctx.beginPath(); ctx.ellipse(0, 17, u.radius + 6, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.translate(0, bounce);
      if (u.undyingActive) { ctx.globalAlpha = 0.62; }
      if (u.atkBuffUntil > this.time || u.speedBuffUntil > this.time || u.undyingUntil > this.time) {
        ctx.strokeStyle = 'rgba(255,214,106,.7)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, u.radius + 6 + Math.sin(this.time * 6) * 2, 0, Math.PI * 2); ctx.stroke();
      }

      if (u.type === 'general') this._drawGeneral(ctx, u, main, light);
      else if (u.type === 'infantry') this._drawInfantry(ctx, u, main, light, dark);
      else if (u.type === 'cavalry') this._drawCavalry(ctx, u, main, light, dark);
      else if (u.type === 'archer') this._drawArcher(ctx, u, main, light, dark);
      else if (u.type === 'catapult') this._drawCatapult(ctx, u, dark, light);

      if (u.hitFlash > 0) {
        ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(0, -6, u.radius + 4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    },

    _drawGeneral(ctx, u, main, light) {
      const s = 1.18;
      ctx.scale(s, s);
      ctx.strokeStyle = '#5a3c22'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-18, 16); ctx.lineTo(-14, -4); ctx.stroke();
      ctx.fillStyle = main; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-15, 16); ctx.quadraticCurveTo(0, 6, 15, 16);
      ctx.lineTo(12, -6); ctx.quadraticCurveTo(0, -12, -12, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e9bd92'; ctx.beginPath(); ctx.arc(0, -16, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2b2118';
      ctx.beginPath(); ctx.arc(0, -19, 9, Math.PI, 0); ctx.fill();
      ctx.fillStyle = light;
      ctx.beginPath(); ctx.moveTo(-9, -20); ctx.lineTo(-3, -28); ctx.lineTo(0, -20); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(9, -20); ctx.lineTo(3, -28); ctx.lineTo(0, -20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2b2118'; ctx.fillRect(-4.5, -17, 2, 1.8); ctx.fillRect(2.5, -17, 2, 1.8);
      // 武器
      ctx.strokeStyle = '#7d5a2e'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(16, 10); ctx.lineTo(22, -26); ctx.stroke();
      ctx.fillStyle = light;
      ctx.beginPath(); ctx.moveTo(22, -34); ctx.lineTo(27, -24); ctx.lineTo(21, -20); ctx.closePath(); ctx.fill();
      // 披风
      ctx.fillStyle = 'rgba(240,190,80,.55)';
      ctx.beginPath(); ctx.moveTo(-11, -6); ctx.quadraticCurveTo(-23, 4, -18, 18); ctx.lineTo(-10, 12); ctx.closePath(); ctx.fill();
    },

    _drawInfantry(ctx, u, main, light, dark) {
      ctx.fillStyle = main; ctx.strokeStyle = dark; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-7, 15); ctx.lineTo(-5, -4); ctx.quadraticCurveTo(0, -8, 5, -4); ctx.lineTo(7, 15); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e9bd92'; ctx.beginPath(); ctx.arc(0, -11, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = light; ctx.beginPath(); ctx.arc(0, -13, 7, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#2b2118'; ctx.fillRect(-3, -12, 1.7, 1.5); ctx.fillRect(1.3, -12, 1.7, 1.5);
      // 长枪
      ctx.strokeStyle = '#7d5a2e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-10, 14); ctx.lineTo(-14, -22); ctx.stroke();
      ctx.fillStyle = '#d9dde2'; ctx.beginPath(); ctx.moveTo(-14, -29); ctx.lineTo(-11, -20); ctx.lineTo(-17, -20); ctx.closePath(); ctx.fill();
      // 盾
      const r = u.shield ? 12 : 9;
      ctx.fillStyle = u.shield ? light : main; ctx.strokeStyle = dark; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(9, 1, r * 0.65, r, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(9, 1, r * 0.32, r * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
      if (u.shield) {
        ctx.strokeStyle = 'rgba(160,220,255,.8)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(9, 1, 15, 0, Math.PI * 2); ctx.stroke();
      }
    },

    _drawCavalry(ctx, u, main, light, dark) {
      ctx.fillStyle = '#6b4a2f'; ctx.strokeStyle = '#3a2618'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(0, 6, 16, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(11, 2); ctx.quadraticCurveTo(20, -4, 17, -11); ctx.lineTo(11, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10, 10); ctx.lineTo(-14, 19); ctx.moveTo(-2, 11); ctx.lineTo(-4, 20); ctx.moveTo(8, 10); ctx.lineTo(11, 19); ctx.moveTo(14, 8); ctx.lineTo(18, 17); ctx.stroke();
      ctx.fillStyle = main; ctx.strokeStyle = dark;
      ctx.beginPath(); ctx.moveTo(-2, -12); ctx.lineTo(3, -4); ctx.lineTo(8, -4); ctx.lineTo(5, 3); ctx.lineTo(-4, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e9bd92'; ctx.beginPath(); ctx.arc(1, -17, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = light; ctx.beginPath(); ctx.arc(1, -19, 6.5, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#7d5a2e'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(10, 2); ctx.lineTo(24, -24); ctx.stroke();
      ctx.fillStyle = '#d9dde2'; ctx.beginPath(); ctx.moveTo(24, -31); ctx.lineTo(28, -22); ctx.lineTo(22, -20); ctx.closePath(); ctx.fill();
      if (u.charging) {
        ctx.strokeStyle = 'rgba(255,224,140,.8)'; ctx.lineWidth = 1.6;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-22 - i * 7, -4 + i * 5); ctx.lineTo(-34 - i * 8, -4 + i * 5); ctx.stroke(); }
      }
    },

    _drawArcher(ctx, u, main, light, dark) {
      ctx.fillStyle = main; ctx.strokeStyle = dark; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(-6, 15); ctx.lineTo(-4, -3); ctx.quadraticCurveTo(0, -6, 4, -3); ctx.lineTo(7, 15); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e9bd92'; ctx.beginPath(); ctx.arc(0, -11, 5.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = light; ctx.beginPath(); ctx.arc(0, -13, 6.6, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(10, 0, 13, -Math.PI / 2.2, Math.PI / 2.2); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,230,200,.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(15, -12); ctx.lineTo(15, 12); ctx.stroke();
      ctx.strokeStyle = '#d9dde2'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(22, 0); ctx.stroke();
      ctx.fillStyle = '#d9dde2'; ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(21, -2); ctx.lineTo(21, 2); ctx.closePath(); ctx.fill();
    },

    _drawCatapult(ctx, u, dark, light) {
      ctx.fillStyle = '#7d5a2e'; ctx.strokeStyle = '#3a2618'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.rect(-18, 6, 36, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(-13, 18, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(13, 18, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5d3f22'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-12, 6); ctx.lineTo(0, -18); ctx.lineTo(12, 6); ctx.stroke();
      ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(24, -28); ctx.stroke();
      ctx.fillStyle = '#6d6d6d'; ctx.strokeStyle = '#3a3a3a';
      ctx.beginPath(); ctx.arc(26, -30, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = light; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(12, -2); ctx.stroke();
    },

    _drawProjectile(ctx, p) {
      if (p.kind === 'arrow') {
        const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.max(1, Math.hypot(dx, dy));
        const ux = dx / d, uy = dy / d;
        ctx.strokeStyle = '#f1e3bd'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x - ux * 14, p.y - uy * 14); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(40,29,16,.2)';
        ctx.beginPath(); ctx.ellipse(p.tx, 500, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7b7466'; ctx.strokeStyle = '#4a4438'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    },

    _drawEffect(ctx, e) {
      const a = Math.max(0, e.life / e.maxLife);
      ctx.save(); ctx.globalAlpha = a;
      if (e.type === 'ring' || e.type === 'bigRing') {
        ctx.strokeStyle = e.color; ctx.lineWidth = e.type === 'bigRing' ? 4 : 2;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = a * 0.16;
        ctx.fillStyle = e.color; ctx.fill();
      } else if (e.type === 'slash') {
        ctx.strokeStyle = e.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(e.x, e.y, 14, -1.2, 1.2); ctx.stroke();
      } else if (e.type === 'number') {
        ctx.fillStyle = e.color; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 3;
        ctx.fillText(e.text, e.x, e.y);
      } else if (e.type === 'spark') {
        ctx.fillStyle = e.color;
        for (let i = 0; i < 4; i++) {
          const ang = i * 1.6 + e.maxLife * 20;
          ctx.beginPath(); ctx.arc(e.x + Math.cos(ang) * (1 - a) * 14, e.y + Math.sin(ang) * (1 - a) * 14, 1.6, 0, Math.PI * 2); ctx.fill();
        }
      } else if (e.type === 'dust') {
        ctx.fillStyle = e.color;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.arc(e.x + (i - 1.5) * 8, e.y + (1 - a) * 8, 4 + (1 - a) * 5, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    },

    _drawHpBars(ctx, units) {
      units.forEach(u => {
        if (u.dead || u.hp <= 0) return;
        const w = u.type === 'general' ? 44 : 28;
        const x = u.x - w / 2, y = u.y - (u.type === 'general' ? 48 : 34);
        ctx.fillStyle = 'rgba(30,22,12,.7)';
        ctx.fillRect(x, y, w, 5);
        const p = Math.max(0, Math.min(1, u.hp / u.maxHp));
        ctx.fillStyle = u.side === 'ally' ? '#5fb7e8' : '#e85d4f';
        ctx.fillRect(x + 1, y + 1, (w - 2) * p, 3);
        if (u.type === 'general' && u.name) {
          ctx.fillStyle = u.side === 'ally' ? '#dff1ff' : '#ffe0d8';
          ctx.font = '11px "Microsoft YaHei", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(u.name, u.x, y - 4);
        }
        if (u.shield) {
          ctx.strokeStyle = 'rgba(160,220,255,.85)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(u.x, u.y - 6, u.radius + 8, 0, Math.PI * 2); ctx.stroke();
        }
      });
    }
  };

  global.Battle = Battle;
})(window);
