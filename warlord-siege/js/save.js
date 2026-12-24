/* 存档系统：localStorage JSON + 文件导入导出 */
(function (global) {
  'use strict';

  const KEY = GameData.SAVE_KEY;

  const STARTER_TROOP_COUNT = { infantry: 20, cavalry: 16, archer: 20, catapult: 8 };

  function emptyTroop(count) {
    return { count: count || 0, level: 1, task: null };
  }

  function starterGenerals() {
    return GameData.GENERALS.filter(g => g.rarity === 'blue').slice(0, 3);
  }

  function createDefault() {
    const troops = {};
    GameData.TROOP_LIST.forEach(t => { troops[t.id] = emptyTroop(STARTER_TROOP_COUNT[t.id]); });
    const generals = {};
    starterGenerals().forEach(g => {
      generals[g.id] = { owned: true, level: 1, copies: 0, breakthroughs: 0 };
    });
    return {
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      gold: 1000,
      yuanbao: 0,
      permanentCard: false,
      cityLevel: 1,
      cityTask: null,
      generals: generals,
      lineup: starterGenerals().map(g => g.id).concat([null, null, null]).slice(0, 3),
      troops: troops,
      pity: GameData.CONFIG.pityStart,
      flags: {
        firstFreeTen: false,
        tutorialDone: false,
        hasPulled: false,
        lastFreePullDate: '',
        seenRecharge: false
      },
      recharge: {
        firstDone: {},
        counts: {},
        total: 0,
        log: []
      },
      siege: {
        stage: 1,
        cleared: 0,
        stars: {}
      },
      stats: {
        pulls: 0,
        goldPulls: 0,
        trainClaims: 0,
        upgradeClaims: 0
      }
    };
  }

  function normalize(s) {
    const def = createDefault();
    if (!s || typeof s !== 'object') return def;
    const out = Object.assign({}, def, s);
    out.flags = Object.assign({}, def.flags, s.flags || {});
    out.recharge = Object.assign({}, def.recharge, s.recharge || {});
    out.recharge.firstDone = Object.assign({}, s.recharge && s.recharge.firstDone || {});
    out.recharge.counts = Object.assign({}, s.recharge && s.recharge.counts || {});
    out.recharge.log = Array.isArray(s.recharge && s.recharge.log) ? s.recharge.log.slice(-60) : [];
    out.siege = Object.assign({}, def.siege, s.siege || {});
    out.stats = Object.assign({}, def.stats, s.stats || {});
    out.generals = Object.assign({}, s.generals || {});
    Object.keys(out.generals).forEach(id => {
      const gs = out.generals[id];
      if (!gs || typeof gs !== 'object') { delete out.generals[id]; return; }
      gs.level = typeof gs.level === 'number' && gs.level > 0 ? gs.level : 1;
      gs.copies = typeof gs.copies === 'number' ? gs.copies : 0;
      gs.breakthroughs = typeof gs.breakthroughs === 'number' ? gs.breakthroughs : 0;
      gs.owned = !!gs.owned;
    });
    out.lineup = Array.isArray(s.lineup) ? s.lineup.slice(0, 3) : [null, null, null];
    while (out.lineup.length < 3) out.lineup.push(null);
    const ownedCount = Object.keys(out.generals).filter(id => out.generals[id].owned).length;
    if (ownedCount === 0) {
      starterGenerals().forEach(g => {
        out.generals[g.id] = { owned: true, level: 1, copies: 0, breakthroughs: 0 };
      });
    }
    out.lineup = out.lineup.map(id => (id && out.generals[id] && out.generals[id].owned ? id : null));
    if (out.lineup.every(id => !id)) {
      out.lineup = starterGenerals().map(g => g.id).concat([null, null, null]).slice(0, 3);
    }
    if (!Array.isArray(s.lineup) && s.lineup && typeof s.lineup === 'object') {
      out.lineup = [s.lineup[0] || null, s.lineup[1] || null, s.lineup[2] || null];
    }
    out.troops = Object.assign({}, def.troops, s.troops || {});
    GameData.TROOP_LIST.forEach(t => {
      out.troops[t.id] = Object.assign({}, emptyTroop(), out.troops[t.id] || {});
      if (typeof out.troops[t.id].count !== 'number') out.troops[t.id].count = 0;
      if (typeof out.troops[t.id].level !== 'number') out.troops[t.id].level = 1;
    });
    const pristine = (out.siege.cleared || 0) === 0 && (out.cityLevel || 1) === 1 &&
      (out.stats.trainClaims || 0) === 0 && (out.stats.upgradeClaims || 0) === 0 &&
      GameData.TROOP_LIST.every(t => !out.troops[t.id].task && out.troops[t.id].count === 0);
    if (pristine) {
      GameData.TROOP_LIST.forEach(t => {
        out.troops[t.id].count = STARTER_TROOP_COUNT[t.id] || 0;
        out.troops[t.id].level = 1;
      });
    }
    if (typeof out.pity !== 'number' || out.pity < 0 || out.pity > GameData.CONFIG.pityStart) {
      out.pity = GameData.CONFIG.pityStart;
    }
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return createDefault();
      return normalize(JSON.parse(raw));
    } catch (e) {
      console.warn('存档读取失败，使用新存档', e);
      return createDefault();
    }
  }

  function save(state) {
    try {
      state.updatedAt = Date.now();
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.warn('存档写入失败', e);
      return false;
    }
  }

  function reset() {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    return createDefault();
  }

  function exportFile(state) {
    const data = JSON.stringify(normalize(state), null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const d = new Date();
    const stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '_' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
    a.download = 'warlord_siege_save_' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 300);
  }

  function importFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) { reject(new Error('未选择文件')); return; }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed || typeof parsed !== 'object') throw new Error('存档格式错误');
          resolve(normalize(parsed));
        } catch (e) { reject(e); }
      };
      reader.onerror = () => reject(new Error('读取文件失败'));
      reader.readAsText(file, 'utf-8');
    });
  }

  global.SaveSystem = { createDefault, normalize, load, save, reset, exportFile, importFile };
})(window);
