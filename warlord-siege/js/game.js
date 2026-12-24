/* 核心玩法逻辑 */
(function (global) {
  'use strict';

  const D = GameData;
  const C = D.CONFIG;
  const MIN = 60 * 1000;

  const Game = {
    state: null,
    _listeners: {},
    _lastAutoNotice: 0,

    init() {
      this.state = SaveSystem.load();
      this.state.pity = Math.max(0, Math.min(C.pityStart, this.state.pity));
      this.save();
      return this;
    },

    on(evt, fn) {
      (this._listeners[evt] = this._listeners[evt] || []).push(fn);
    },

    emit(evt, payload) {
      (this._listeners[evt] || []).forEach(fn => {
        try { fn(payload); } catch (e) { console.warn(e); }
      });
    },

    save() { SaveSystem.save(this.state); },
    refreshAll() { this.save(); this.emit('change'); },

    now() { return Date.now(); },

    todayKey() {
      const d = new Date();
      return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    },

    /* ---------- 数值计算 ---------- */
    cityGoldCost() {
      return Math.round(C.cityBaseGold * Math.pow(this.state.cityLevel, C.cityGoldPow) / 10) * 10;
    },
    cityUpgradeMs() {
      return this.state.cityLevel * 60 * 60 * 1000;
    },
    troopTrainMs(id) {
      let ms = D.TROOPS[id].trainMs;
      if (this.state.permanentCard) ms = Math.round(ms * C.cardTrainSpeed);
      return ms;
    },
    troopUpgradeMs(id) {
      const t = this.state.troops[id];
      let ms = D.TROOPS[id].upgradeMs * (1 + 0.05 * Math.max(0, t.level - 1));
      if (this.state.permanentCard) ms = Math.round(ms * C.cardTrainSpeed);
      return ms;
    },
    instantCost(task, isTroop) {
      if (!task) return 0;
      const left = Math.max(0, task.endAt - this.now());
      let cost = Math.ceil(left / MIN) * C.instantPerMinute;
      if (isTroop && this.state.permanentCard) cost = Math.ceil(cost * C.cardDiscount);
      return left <= 0 ? 0 : cost;
    },
    remaining(task) {
      return task ? Math.max(0, task.endAt - this.now()) : 0;
    },
    isTaskDone(task) {
      return !!task && this.now() >= task.endAt;
    },
    troopLevelCap() {
      return this.state.cityLevel * 10;
    },
    cityRequiredCleared() {
      return this.state.cityLevel * 5;
    },
    cityUnlockMet() {
      return this.state.siege.cleared >= this.cityRequiredCleared();
    },
    generalLevel(id) {
      const st = this.state.generals[id];
      return st && typeof st.level === 'number' ? st.level : 1;
    },
    canTrain(id) {
      const t = this.state.troops[id];
      return t && !t.task;
    },
    canUpgrade(id) {
      const t = this.state.troops[id];
      return t && !t.task && t.count > 0 && t.level < this.troopLevelCap();
    },
    canCityUpgrade() {
      return !this.state.cityTask && this.state.cityLevel < C.cityMaxLevel && this.cityUnlockMet();
    },

    /* ---------- 主城 ---------- */
    startCityUpgrade() {
      if (this.state.cityTask) return { ok: false, reason: '已有主城升级任务' };
      if (this.state.cityLevel >= C.cityMaxLevel) return { ok: false, reason: '主城已满级' };
      if (!this.cityUnlockMet()) return { ok: false, reason: '需先攻克第 ' + this.cityRequiredCleared() + ' 关' };
      const cost = this.cityGoldCost();
      if (this.state.gold < cost) return { ok: false, reason: '金币不足，攻城可获得金币' };
      this.state.gold -= cost;
      const ms = this.cityUpgradeMs();
      this.state.cityTask = { type: 'city', startAt: this.now(), endAt: this.now() + ms, fromLevel: this.state.cityLevel };
      this.refreshAll();
      return { ok: true };
    },
    claimCityUpgrade() {
      const task = this.state.cityTask;
      if (!this.isTaskDone(task)) return { ok: false, reason: '升级尚未完成' };
      this.state.cityLevel = Math.min(C.cityMaxLevel, this.state.cityLevel + 1);
      this.state.cityTask = null;
      let leveled = 0;
      Object.keys(this.state.generals).forEach(id => {
        const gs = this.state.generals[id];
        if (!gs || !gs.owned) return;
        gs.level = Math.max(1, (gs.level || 1) + 1);
        leveled++;
      });
      this.refreshAll();
      return { ok: true, level: this.state.cityLevel, generalsLeveled: leveled };
    },
    instantCityUpgrade() {
      const task = this.state.cityTask;
      if (!task) return { ok: false, reason: '没有进行中的升级' };
      const cost = this.instantCost(task, false);
      if (this.state.yuanbao < cost) return { ok: false, reason: 'yuanbao', cost: cost };
      this.state.yuanbao -= cost;
      task.endAt = this.now();
      this.state.cityTask = task;
      this.refreshAll();
      return { ok: true, cost: cost };
    },

    /* ---------- 兵种 ---------- */
    startTroopAction(id, type) {
      const t = this.state.troops[id];
      const def = D.TROOPS[id];
      if (!t) return { ok: false, reason: '兵种不存在' };
      if (t.task) return { ok: false, reason: '该兵种正在训练或升级中' };
      if (type === 'train') {
        const ms = this.troopTrainMs(id);
        t.task = {
          type: 'train', startAt: this.now(), endAt: this.now() + ms,
          amount: def.trainAmount, level: t.level
        };
        this.refreshAll();
        return { ok: true, task: t.task };
      }
      if (type === 'upgrade') {
        if (t.count <= 0) return { ok: false, reason: '请先训练该兵种' };
        if (t.level >= this.troopLevelCap()) return { ok: false, reason: '兵种等级不能超过主城等级 × 10' };
        const ms = this.troopUpgradeMs(id);
        t.task = {
          type: 'upgrade', startAt: this.now(), endAt: this.now() + ms,
          fromLevel: t.level, level: t.level + 1
        };
        this.refreshAll();
        return { ok: true, task: t.task };
      }
      return { ok: false, reason: '未知操作' };
    },
    claimTroopTask(id) {
      const t = this.state.troops[id];
      if (!t || !t.task) return { ok: false, reason: '没有可结算的任务' };
      if (!this.isTaskDone(t.task)) return { ok: false, reason: '任务尚未完成' };
      this._applyTask(id);
      this.refreshAll();
      this.emit('claimed', { troop: id });
      return { ok: true };
    },
    _applyTask(id) {
      const t = this.state.troops[id];
      const task = t.task;
      if (!task) return;
      if (task.type === 'train') {
        t.count += task.amount || D.TROOPS[id].trainAmount;
        this.state.stats.trainClaims++;
      } else if (task.type === 'upgrade') {
        t.level = Math.min(this.troopLevelCap(), task.level || t.level + 1);
        this.state.stats.upgradeClaims++;
      }
      t.task = null;
    },
    instantTroopTask(id) {
      const t = this.state.troops[id];
      if (!t || !t.task) return { ok: false, reason: '没有进行中的任务' };
      const cost = this.instantCost(t.task, true);
      if (this.state.yuanbao < cost) return { ok: false, reason: 'yuanbao', cost: cost };
      this.state.yuanbao -= cost;
      t.task.endAt = this.now();
      this.refreshAll();
      return { ok: true, cost: cost };
    },

    /* 永久卡：自动领取 + 自动排队训练/升级 */
    autoTick() {
      if (!this.state.permanentCard) return;
      let changed = false;
      D.TROOP_LIST.forEach(def => {
        const t = this.state.troops[def.id];
        if (t.task && this.isTaskDone(t.task)) {
          this._applyTask(def.id);
          changed = true;
        }
        if (!t.task) {
          if (t.count > 0 && t.level < this.troopLevelCap()) {
            this.startTroopAction(def.id, 'upgrade');
            changed = true;
          } else if (t.level >= 1) {
            this.startTroopAction(def.id, 'train');
            changed = true;
          }
        }
      });
      if (changed) this.emit('change');
    },

    /* ---------- 武将 ---------- */
    getOwnedGenerals() {
      return Object.keys(this.state.generals)
        .filter(id => this.state.generals[id].owned && D.GENERAL_MAP[id])
        .map(id => Object.assign({ state: this.state.generals[id] }, D.GENERAL_MAP[id]))
        .sort((a, b) => {
          const order = { gold: 0, purple: 1, blue: 2 };
          return (order[a.rarity] - order[b.rarity]) || (b.state.breakthroughs - a.state.breakthroughs);
        });
    },
    friendState(id) {
      return this.state.generals[id] || null;
    },
    tierOf(g) {
      const st = this.state.generals[g.id];
      let total = st ? st.breakthroughs : 0;
      let tier = g.rarity;
      let stars = D.RARITY[tier].baseStars;
      let guard = 0;
      while (total > 0 && guard < 40) {
        guard++;
        if (stars < 5) {
          stars += 1;
          total -= 1;
        } else if (tier === 'blue' || tier === 'purple') {
          tier = 'red';
          stars = 3;
          total -= 1;
        } else if (tier === 'gold') {
          tier = 'red';
          stars = 3;
          total -= 1;
        } else if (tier === 'red') {
          tier = 'orange';
          stars = 3;
          total -= 1;
        } else {
          break;
        }
      }
      return { tier: tier, stars: stars, color: D.TIER_COLORS[tier] || '#f2b326', tierName: ({ gold: '金', purple: '紫', blue: '蓝', red: '红', orange: '橙' })[tier] };
    },
    isMaxStar(g) {
      const info = this.tierOf(g);
      return info.tier === 'orange' && info.stars >= 5;
    },
    starUpCost(g) {
      const st = this.state.generals[g.id];
      return (st ? st.breakthroughs : 0) + 1;
    },
    skillLevel(g) {
      const st = this.state.generals[g.id];
      return 1 + (st ? st.breakthroughs : 0);
    },
    passiveValue(g) {
      const st = this.state.generals[g.id];
      const bt = st ? st.breakthroughs : 0;
      return g.passive * (1 + bt * 0.12);
    },
    activeValue(g) {
      if (!g.activeType) return 0;
      const st = this.state.generals[g.id];
      const bt = st ? st.breakthroughs : 0;
      if (g.activeType === 'undying') return 6;
      return g.activeValue * (1 + bt * 0.1);
    },
    canStarUp(g) {
      if (this.isMaxStar(g)) return false;
      const st = this.state.generals[g.id];
      return st && st.copies >= this.starUpCost(g);
    },
    starUp(g) {
      if (this.isMaxStar(g)) return { ok: false, reason: '已达到最高星级' };
      const st = this.state.generals[g.id];
      const cost = this.starUpCost(g);
      if (!st || st.copies < cost) return { ok: false, reason: '需要 ' + cost + ' 个相同武将' };
      st.copies -= cost;
      st.breakthroughs += 1;
      this.refreshAll();
      return { ok: true, info: this.tierOf(g) };
    },
    setLineupSlot(slot, generalId) {
      if (slot < 0 || slot > 2) return { ok: false };
      if (generalId) {
        this.state.lineup = this.state.lineup.map((id, i) => (i !== slot && id === generalId ? null : id));
        this.state.lineup[slot] = generalId;
      } else {
        this.state.lineup[slot] = null;
      }
      this.refreshAll();
      return { ok: true };
    },
    removeLineup(generalId) {
      this.state.lineup = this.state.lineup.map(id => (id === generalId ? null : id));
      this.refreshAll();
    },
    /* 汇总上阵武将加成 */
    getBonuses() {
      const bonus = {};
      D.TROOP_LIST.forEach(t => { bonus[t.id] = { atk: 0, def: 0, speed: 0, undying: 0, list: [] }; });
      this.state.lineup.forEach(id => {
        if (!id) return;
        const g = D.GENERAL_MAP[id];
        if (!g) return;
        const b = bonus[g.troop];
        const val = this.passiveValue(g);
        b[g.stat] += val;
        b.list.push({ name: g.name, type: 'passive', stat: g.stat, value: val, rarity: g.rarity });
        if (g.activeType) {
          if (g.activeType === 'undying') b.undying = 6;
          else b[g.activeType] += this.activeValue(g);
          b.list.push({ name: g.name, type: 'active', stat: g.activeType, value: this.activeValue(g), rarity: g.rarity });
        }
      });
      return bonus;
    },
    troopStats(id) {
      const base = D.TROOPS[id];
      const t = this.state.troops[id];
      const bonus = this.getBonuses()[id];
      const lvlMul = 1 + (t.level - 1) * 0.08;
      const hpMul = 1 + (t.level - 1) * 0.10;
      return {
        atk: Math.round(base.atk * lvlMul * (1 + bonus.atk)),
        def: Math.round(base.def * lvlMul * (1 + bonus.def)),
        maxHp: Math.round(base.maxHp * hpMul),
        speed: +(base.speed * (1 + bonus.speed)).toFixed(2),
        range: base.range,
        count: t.count,
        level: t.level
      };
    },
    generalStats(g, btOverride, levelOverride) {
      const base = {
        gold: { atk: 58, hp: 1100, def: 24 },
        purple: { atk: 44, hp: 850, def: 18 },
        blue: { atk: 34, hp: 650, def: 14 }
      }[g.rarity] || { atk: 34, hp: 650, def: 14 };
      const st = this.state.generals[g.id];
      const bt = typeof btOverride === 'number' ? btOverride : (st ? st.breakthroughs : 0);
      const lv = typeof levelOverride === 'number' ? levelOverride : (st && typeof st.level === 'number' ? st.level : 1);
      const lvMul = 1 + (lv - 1) * 0.06;
      const hpMul = 1 + (lv - 1) * 0.08;
      return {
        atk: Math.round(base.atk * (1 + bt * 0.15) * lvMul),
        def: Math.round(base.def * (1 + bt * 0.10) * lvMul),
        maxHp: Math.round(base.hp * (1 + bt * 0.18) * hpMul),
        skillLv: 1 + bt,
        breakthroughs: bt,
        level: lv
      };
    },
    promotedGeneralCount(minBt) {
      const need = typeof minBt === 'number' ? minBt : 1;
      return this.state.lineup.filter(id => id && this.state.generals[id] && this.state.generals[id].breakthroughs >= need).length;
    },

    /* ---------- 抽卡 ---------- */
    dailyFreePullAvailable() {
      return this.state.permanentCard && this.state.flags.lastFreePullDate !== this.todayKey();
    },
    firstTenFreeAvailable() {
      return !this.state.flags.firstFreeTen;
    },
    pullCost(n) {
      return n === 10 ? C.tenPullCost : C.singlePullCost;
    },
    pull(n) {
      if (n !== 1 && n !== 10) return { ok: false, reason: '参数错误' };
      let free = false;
      let freeType = '';
      if (n === 10 && this.firstTenFreeAvailable()) {
        free = true; freeType = 'first';
      } else if (n === 10 && this.dailyFreePullAvailable()) {
        free = true; freeType = 'daily';
      }
      const cost = free ? 0 : this.pullCost(n);
      if (!free) {
        if (this.state.yuanbao < cost) return { ok: false, reason: 'yuanbao', cost: cost };
        this.state.yuanbao -= cost;
      }
      const results = [];
      for (let i = 0; i < n; i++) {
        this.state.pity -= 1;
        let rarity;
        if (this.state.pity <= 0) {
          rarity = 'gold';
        } else {
          const r = Math.random();
          if (r < C.goldRate) rarity = 'gold';
          else if (r < C.goldRate + C.purpleRate) rarity = 'purple';
          else if (r < C.goldRate + C.purpleRate + C.blueRate) rarity = 'blue';
          else rarity = 'blue';
        }
        const pool = D.GENERALS.filter(g => g.rarity === rarity);
        const g = pool[Math.floor(Math.random() * pool.length)];
        const st = this.state.generals[g.id];
        if (!st || !st.owned) {
          this.state.generals[g.id] = { owned: true, copies: 0, breakthroughs: 0, level: 1, obtainedAt: this.now() };
        } else {
          st.copies += 1;
        }
        if (rarity === 'gold') {
          this.state.pity = C.pityStart;
          this.state.stats.goldPulls++;
        }
        this.state.stats.pulls++;
        results.push({ general: g, isNew: !st || !st.owned, copies: this.state.generals[g.id].copies });
      }
      if (freeType === 'first') this.state.flags.firstFreeTen = true;
      if (freeType === 'daily') this.state.flags.lastFreePullDate = this.todayKey();
      this.state.flags.hasPulled = true;
      this.state.flags.tutorialDone = true;
      if (this.state.pity === 0) this.state.pity = C.pityStart;
      this.refreshAll();
      this.emit('pulled', { results, free, freeType });
      return { ok: true, results, free, freeType, cost };
    },

    /* ---------- 充值 ---------- */
    firstRechargeAvailable(id) { return !this.state.recharge.firstDone[id]; },
    packageAmount(pkg) {
      const first = this.firstRechargeAvailable(pkg.id);
      if (first) return { total: pkg.base * 2, base: pkg.base, bonus: pkg.base, first: true };
      const bonus = Math.round(pkg.base * 0.5);
      return { total: pkg.base + bonus, base: pkg.base, bonus: bonus, first: false };
    },
    recharge(pkgId) {
      const pkg = D.RECHARGE_PACKAGES.find(p => p.id === pkgId);
      if (!pkg) return { ok: false, reason: '商品不存在' };
      const amount = this.packageAmount(pkg);
      const first = amount.first;
      this.state.yuanbao += amount.total;
      if (first) this.state.recharge.firstDone[pkg.id] = true;
      this.state.recharge.counts[pkg.id] = (this.state.recharge.counts[pkg.id] || 0) + 1;
      this.state.recharge.total += pkg.price;
      this.state.recharge.log.unshift({
        time: this.now(), name: pkg.price + '元档', price: pkg.price, yuanbao: amount.total, first: first
      });
      this.state.recharge.log = this.state.recharge.log.slice(0, 60);
      this.state.flags.seenRecharge = true;
      this.refreshAll();
      this.emit('recharged', { pkg, amount });
      return { ok: true, amount };
    },
    buyPermanentCard() {
      if (this.state.permanentCard) return { ok: false, reason: '已拥有永久卡' };
      this.state.permanentCard = true;
      this.state.recharge.total += 198;
      this.state.recharge.counts.card = (this.state.recharge.counts.card || 0) + 1;
      this.state.recharge.log.unshift({
        time: this.now(), name: '永久卡', price: 198, yuanbao: 0, first: true
      });
      this.state.flags.seenRecharge = true;
      this.refreshAll();
      this.emit('recharged', { card: true });
      return { ok: true };
    },

    /* ---------- 通用 ---------- */
    addYuanbao(n) { this.state.yuanbao += n; this.refreshAll(); },
    addGold(n) { this.state.gold += n; this.refreshAll(); },

    formatDuration(ms) {
      if (ms <= 0) return '00:00';
      const total = Math.ceil(ms / 1000);
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      if (h > 0) return h + '时' + String(m).padStart(2, '0') + '分' + String(s).padStart(2, '0') + '秒';
      return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    },
    formatDurationShort(ms) {
      const total = Math.ceil(ms / 60000);
      if (total >= 60) {
        const h = Math.floor(total / 60), m = total % 60;
        return h + '小时' + (m ? m + '分' : '');
      }
      return total + '分钟';
    }
  };

  global.Game = Game;
})(window);
