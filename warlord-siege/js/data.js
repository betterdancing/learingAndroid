/* 游戏静态数据：兵种、武将、充值档位 */
(function (global) {
  'use strict';

  const TROOPS = {
    infantry: {
      id: 'infantry', name: '步兵', order: 0,
      atk: 12, def: 26, speed: 1.0, range: 1, maxHp: 180,
      trainMs: 60 * 1000, trainAmount: 4,
      upgradeMs: 10 * 60 * 1000,
      color: '#8d9aa8', accent: '#d9e3ee',
      feature: '坚盾结阵，前排承伤，攻低防高',
      skill: '盾墙：受到远程伤害降低 15%'
    },
    cavalry: {
      id: 'cavalry', name: '骑兵', order: 1,
      atk: 26, def: 11, speed: 2.2, range: 1, maxHp: 150,
      trainMs: 5 * 60 * 1000, trainAmount: 2,
      upgradeMs: 30 * 60 * 1000,
      color: '#a9714b', accent: '#f0c28b',
      feature: '高机动，可冲锋突袭，攻高防低',
      skill: '冲刺：开场自动冲锋，冲散敌阵'
    },
    archer: {
      id: 'archer', name: '弓箭手', order: 2,
      atk: 24, def: 7, speed: 1.1, range: 3, maxHp: 90,
      trainMs: 2 * 60 * 1000, trainAmount: 2,
      upgradeMs: 20 * 60 * 1000,
      color: '#4f7f5f', accent: '#c8e6b8',
      feature: '后排远程输出，箭雨压制',
      skill: '齐射：优先攻击敌方后排'
    },
    catapult: {
      id: 'catapult', name: '攻城投石机', order: 3,
      atk: 52, def: 9, speed: 0.6, range: 5, maxHp: 120,
      trainMs: 10 * 60 * 1000, trainAmount: 1,
      upgradeMs: 60 * 60 * 1000,
      color: '#7a6448', accent: '#d8b36a',
      feature: '射程最远，范围伤害，移动极慢',
      skill: '落石：范围轰击，无友军伤害'
    }
  };

  const TROOP_LIST = Object.values(TROOPS);

  const RECHARGE_PACKAGES = [
    { id: 'p30', price: 30, base: 300 },
    { id: 'p68', price: 68, base: 680 },
    { id: 'p128', price: 128, base: 1280 },
    { id: 'p198', price: 198, base: 1980 },
    { id: 'p328', price: 328, base: 3280 },
    { id: 'p648', price: 648, base: 6480 }
  ];

  const RARITY = {
    gold: { name: '金色', color: '#f2b326', baseStars: 5, passive: 0.12, tierOrder: 0 },
    purple: { name: '紫色', color: '#a86fe0', baseStars: 4, passive: 0.06, tierOrder: 1 },
    blue: { name: '蓝色', color: '#5b9ee6', baseStars: 3, passive: 0.035, tierOrder: 2 }
  };

  const TIER_SEQUENCE = ['gold', 'red', 'orange'];
  const TIER_COLORS = {
    gold: '#f2b326',
    purple: '#a86fe0',
    blue: '#5b9ee6',
    red: '#e05c5c',
    orange: '#ff8a3d'
  };

  /* 黄金武将：每人一个被动 + 一个主动 */
  const GOLD_GENERALS = [
    { name: '关羽', title: '武圣', troop: 'cavalry', stat: 'atk', active: 'atk', p: 0.14, a: 0.20, weapon: 'blade', note: '青龙偃月，威震华夏' },
    { name: '张飞', title: '万人敌', troop: 'infantry', stat: 'atk', active: 'undying', p: 0.13, a: 1, weapon: 'spear', note: '燕人咆哮，死战不退' },
    { name: '赵云', title: '常胜将军', troop: 'cavalry', stat: 'atk', active: 'speed', p: 0.13, a: 0.30, weapon: 'spear', note: '七进七出，一身是胆' },
    { name: '马超', title: '锦马超', troop: 'cavalry', stat: 'atk', active: 'speed', p: 0.12, a: 0.28, weapon: 'spear', note: '西凉铁骑，纵横关中' },
    { name: '黄忠', title: '老当益壮', troop: 'archer', stat: 'atk', active: 'atk', p: 0.14, a: 0.22, weapon: 'bow', note: '百步穿杨，定军扬威' },
    { name: '吕布', title: '飞将', troop: 'cavalry', stat: 'atk', active: 'atk', p: 0.15, a: 0.24, weapon: 'halberd', note: '人中吕布，马中赤兔' },
    { name: '典韦', title: '古之恶来', troop: 'infantry', stat: 'def', active: 'undying', p: 0.14, a: 1, weapon: 'axe', note: '双戟护主，血战宛城' },
    { name: '许褚', title: '虎痴', troop: 'infantry', stat: 'def', active: 'undying', p: 0.15, a: 1, weapon: 'hammer', note: '裸衣斗马超，力大无穷' },
    { name: '夏侯惇', title: '独眼苍狼', troop: 'infantry', stat: 'def', active: 'undying', p: 0.12, a: 1, weapon: 'blade', note: '拔矢啖睛，刚烈无双' },
    { name: '张辽', title: '威震逍遥津', troop: 'cavalry', stat: 'atk', active: 'speed', p: 0.12, a: 0.26, weapon: 'blade', note: '八百破十万，声震江东' },
    { name: '周瑜', title: '美周郎', troop: 'catapult', stat: 'atk', active: 'atk', p: 0.13, a: 0.22, weapon: 'fan', note: '火烧赤壁，谈笑破敌' },
    { name: '陆逊', title: '书生大将', troop: 'catapult', stat: 'atk', active: 'atk', p: 0.12, a: 0.20, weapon: 'fan', note: '火烧连营，静水流深' },
    { name: '孙策', title: '小霸王', troop: 'infantry', stat: 'atk', active: 'undying', p: 0.12, a: 1, weapon: 'spear', note: '江东猛虎，气吞万里' },
    { name: '太史慈', title: '神亭酣战', troop: 'archer', stat: 'atk', active: 'atk', p: 0.12, a: 0.18, weapon: 'bow', note: '猿臂善射，义贯金石' },
    { name: '甘宁', title: '锦帆贼', troop: 'archer', stat: 'atk', active: 'speed', p: 0.11, a: 0.24, weapon: 'bow', note: '百骑劫营，铃响断魂' },
    { name: '白起', title: '杀神', troop: 'catapult', stat: 'atk', active: 'atk', p: 0.13, a: 0.20, weapon: 'blade', note: '长平围歼，战无不胜' },
    { name: '韩信', title: '兵仙', troop: 'cavalry', stat: 'atk', active: 'speed', p: 0.12, a: 0.25, weapon: 'spear', note: '背水列阵，多多益善' },
    { name: '李牧', title: '北疆柱石', troop: 'archer', stat: 'def', active: 'atk', p: 0.12, a: 0.18, weapon: 'bow', note: '雁门拒胡，稳如磐石' },
    { name: '王翦', title: '灭国老将', troop: 'catapult', stat: 'atk', active: 'atk', p: 0.14, a: 0.22, weapon: 'axe', note: '倾国之力，摧城拔寨' },
    { name: '项羽', title: '西楚霸王', troop: 'infantry', stat: 'atk', active: 'undying', p: 0.15, a: 1, weapon: 'halberd', note: '力拔山兮，破釜沉舟' }
  ];

  /* 紫 / 蓝武将：只有被动 */
  const OTHER_GENERALS = [
    { name: '廖化', title: '蜀中先锋', rarity: 'purple', troop: 'infantry', stat: 'atk', weapon: 'blade' },
    { name: '周仓', title: '扛刀校尉', rarity: 'purple', troop: 'infantry', stat: 'def', weapon: 'blade' },
    { name: '关平', title: '将门虎子', rarity: 'blue', troop: 'infantry', stat: 'atk', weapon: 'spear' },
    { name: '张苞', title: '虎啸小将', rarity: 'purple', troop: 'infantry', stat: 'atk', weapon: 'spear' },
    { name: '马岱', title: '西凉快马', rarity: 'purple', troop: 'cavalry', stat: 'atk', weapon: 'blade' },
    { name: '严颜', title: '巴郡老将', rarity: 'blue', troop: 'infantry', stat: 'def', weapon: 'spear' },
    { name: '黄盖', title: '苦肉老臣', rarity: 'purple', troop: 'infantry', stat: 'def', weapon: 'axe' },
    { name: '程普', title: '江东宿将', rarity: 'blue', troop: 'cavalry', stat: 'def', weapon: 'spear' },
    { name: '韩当', title: '锦帆宿将', rarity: 'blue', troop: 'archer', stat: 'atk', weapon: 'bow' },
    { name: '蒋钦', title: '江表虎臣', rarity: 'purple', troop: 'archer', stat: 'atk', weapon: 'bow' },
    { name: '徐盛', title: '疑城退敌', rarity: 'blue', troop: 'archer', stat: 'def', weapon: 'bow' },
    { name: '丁奉', title: '雪中奋短兵', rarity: 'purple', troop: 'archer', stat: 'atk', weapon: 'bow' },
    { name: '潘璋', title: '固陵悍将', rarity: 'blue', troop: 'infantry', stat: 'atk', weapon: 'axe' },
    { name: '朱然', title: '江陵守将', rarity: 'purple', troop: 'catapult', stat: 'atk', weapon: 'blade' },
    { name: '曹洪', title: '舍马救主', rarity: 'blue', troop: 'cavalry', stat: 'def', weapon: 'axe' },
    { name: '曹仁', title: '铁壁将军', rarity: 'purple', troop: 'infantry', stat: 'def', weapon: 'blade' },
    { name: '李典', title: '深明大义', rarity: 'blue', troop: 'infantry', stat: 'atk', weapon: 'spear' },
    { name: '乐进', title: '先登陷阵', rarity: 'purple', troop: 'cavalry', stat: 'atk', weapon: 'spear' },
    { name: '于禁', title: '持军严整', rarity: 'blue', troop: 'infantry', stat: 'def', weapon: 'blade' },
    { name: '张郃', title: '巧变将军', rarity: 'purple', troop: 'cavalry', stat: 'atk', weapon: 'spear' },
    { name: '徐晃', title: '周亚夫之风', rarity: 'purple', troop: 'infantry', stat: 'atk', weapon: 'axe' },
    { name: '文聘', title: '江夏屏障', rarity: 'blue', troop: 'archer', stat: 'def', weapon: 'bow' },
    { name: '臧霸', title: '泰山豪杰', rarity: 'blue', troop: 'cavalry', stat: 'def', weapon: 'blade' },
    { name: '高顺', title: '陷阵营主', rarity: 'purple', troop: 'infantry', stat: 'atk', weapon: 'spear' },
    { name: '陈宫', title: '刚直谋士', rarity: 'purple', troop: 'catapult', stat: 'atk', weapon: 'fan' },
    { name: '田丰', title: '河北智囊', rarity: 'blue', troop: 'catapult', stat: 'def', weapon: 'fan' },
    { name: '沮授', title: '忠略之臣', rarity: 'purple', troop: 'catapult', stat: 'def', weapon: 'fan' },
    { name: '审配', title: '邺城孤臣', rarity: 'blue', troop: 'catapult', stat: 'def', weapon: 'fan' },
    { name: '颜良', title: '河北上将', rarity: 'purple', troop: 'cavalry', stat: 'atk', weapon: 'blade' },
    { name: '文丑', title: '骁勇骑将', rarity: 'blue', troop: 'cavalry', stat: 'atk', weapon: 'spear' }
  ];

  const GENERALS = [];
  GOLD_GENERALS.forEach((g, i) => {
    GENERALS.push(Object.assign({}, g, {
      id: 'g' + (i + 1),
      rarity: 'gold',
      passive: g.p,
      activeType: g.active,
      activeValue: g.a,
      note: g.note || '',
      index: i
    }));
  });
  OTHER_GENERALS.forEach((g, i) => {
    const rarity = RARITY[g.rarity];
    GENERALS.push(Object.assign({}, g, {
      id: 'g' + (GOLD_GENERALS.length + i + 1),
      passive: rarity.passive,
      note: g.rarity === 'purple' ? '紫将 · 被动增益' : '蓝将 · 被动增益',
      activeType: null,
      activeValue: 0,
      index: GOLD_GENERALS.length + i
    }));
  });

  const ACTIVE_INFO = {
    atk: { name: '战意沸腾', desc: '开战时提升该兵种攻击力', unit: '%' },
    speed: { name: '疾行突进', desc: '开战时提升该兵种移动速度', unit: '%' },
    undying: { name: '死战不退', desc: '该兵种阵亡后仍可继续战斗 6 秒', unit: '' }
  };

  const GENERAL_MAP = {};
  GENERALS.forEach(g => { GENERAL_MAP[g.id] = g; });

  const SAVE_KEY = 'warlord_siege_save_v1';

  const CONFIG = {
    instantPerMinute: 10,
    singlePullCost: 300,
    tenPullCost: 3000,
    pityStart: 50,
    goldRate: 0.02,
    purpleRate: 0.28,
    blueRate: 0.70,
    cardFreePullWithPass: true,
    cityMaxLevel: 10,
    cityBaseGold: 300,
    cityGoldPow: 1.6,
    cardDiscount: 0.8,
    cardTrainSpeed: 0.75
  };

  global.GameData = {
    TROOPS, TROOP_LIST, RARITY, TIER_COLORS, TIER_SEQUENCE,
    GENERALS, GENERAL_MAP, GOLD_GENERALS, OTHER_GENERALS,
    ACTIVE_INFO, RECHARGE_PACKAGES, SAVE_KEY, CONFIG
  };
})(window);
