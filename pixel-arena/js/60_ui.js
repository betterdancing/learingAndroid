var CARD_DEFS = [
  { id: 'sword',   name: '剑气·裂空', icon: '⚔', max: 4, kind: 'weapon',
    desc: function(lv){
      if (lv === 0) return '获得主武器：挥剑放出扇形剑气。';
      if (lv === 1) return '剑气变为 3 波。';
      if (lv === 2) return '剑气变为 5 波。';
      return '终极改造：攻速与伤害翻倍，剑气体积 +50%。';
    } },
  { id: 'orbit',   name: '环绕飞剑', icon: '🗡', max: 4, kind: 'weapon',
    desc: function(lv){
      if (lv === 0) return '获得副武器：3 把飞剑环绕自身。';
      if (lv === 1) return '飞剑增至 5 把。';
      if (lv === 2) return '飞剑增至 7 把。';
      return '终极改造：飞剑变为 10 把，转速与伤害翻倍，剑身长度、攻击与格挡范围提升至 2.5 倍。';
    } },
  { id: 'thunder', name: '雷剑天降', icon: '⚡', max: 4, kind: 'weapon',
    desc: function(lv){
      if (lv === 0) return '获得副武器：雷电大剑砸向最近敌人。';
      if (lv === 1) return '范围扩大，伤害 +30%。';
      if (lv === 2) return '范围再次扩大，伤害 +30%。';
      return '终极改造：范围翻倍、伤害 +50%、冷却 -25%，留下 5 秒雷电场。';
    } },
  { id: 'purple',  name: '紫霄贯剑', icon: '🟣', max: 4, kind: 'weapon',
    desc: function(lv){
      if (lv === 0) return '获得副武器：紫色飞剑直线贯穿敌人。';
      if (lv === 1) return '飞剑体积与伤害 +30%。';
      if (lv === 2) return '飞剑体积与伤害再 +30%。';
      return '终极改造：体积与伤害 +50%，冷却 -25%。';
    } },
  { id: 'xp',      name: '求知者', icon: '📘', max: 5, kind: 'passive',
    desc: function(lv){ return lv === 0 ? '经验获取 +20%。' : '经验获取再 +20%（当前 +' + ((lv + 1) * 20) + '%）。'; } },
  { id: 'speed',   name: '疾风步', icon: '👟', max: 5, kind: 'passive',
    desc: function(lv){ return lv === 0 ? '移动速度 +20%。' : '移动速度再 +20%（当前 +' + ((lv + 1) * 20) + '%）。'; } },
  { id: 'magnet',  name: '磁力核心', icon: '🧲', max: 5, kind: 'passive',
    desc: function(lv){ return lv === 0 ? '拾取范围 +50%。' : '拾取范围再 +50%（当前 +' + ((lv + 1) * 50) + '%）。'; } },
  { id: 'vitality',name: '生命之泉', icon: '❤', max: 5, kind: 'passive',
    desc: function(lv){ return lv === 0 ? '最大生命 +20%。' : '最大生命再 +20%（当前 +' + ((lv + 1) * 20) + '%）。'; } },
  { id: 'dmg',     name: '战意', icon: '🔥', max: 5, kind: 'passive',
    desc: function(lv){ return lv === 0 ? '所有武器攻击力 +20%。' : '攻击力再 +20%（当前 +' + ((lv + 1) * 20) + '%）。'; } }
];

var shownCards = [];

function availableCards(){
  var out = [];
  for (var i = 0; i < CARD_DEFS.length; i++){
    var d = CARD_DEFS[i];
    if (player.up[d.id] < d.max) out.push(d);
  }
  return out;
}

function openLevelUp(){
  if (state === 'levelup') return;
  var pool = availableCards();
  if (!pool.length){
    state = 'levelup';
    shownCards = [
      { id: '__life', name: '生命祝福', icon: '❤', max: 999, kind: 'bonus',
        desc: function(){ return '最大生命 +10%（永久叠加），并回满生命。'; } },
      { id: '__atk', name: '战意增幅', icon: '🔥', max: 999, kind: 'bonus',
        desc: function(){ return '所有武器攻击力 +10%（永久叠加）。'; } }
    ];
    renderCards();
    document.getElementById('levelup').classList.remove('hide');
    updateHud();
    return;
  }
  state = 'levelup';
  shownCards = [];
  var copy = pool.slice();
  for (var i = 0; i < 3 && copy.length; i++){
    var idx = rint(copy.length);
    shownCards.push(copy[idx]);
    copy.splice(idx, 1);
  }
  renderCards();
  document.getElementById('levelup').classList.remove('hide');
  updateHud();
}

function renderCards(){
  var box = document.getElementById('cards');
  box.innerHTML = '';
  for (var i = 0; i < shownCards.length; i++){
    (function(card, idx){
      var lv = player.up[card.id] || 0;
      var el = document.createElement('div');
      var isUlt = lv === 3 && card.kind === 'weapon';
      var isBonus = card.kind === 'bonus';
      el.className = 'card' + (isUlt ? ' ultimate' : '') + (isBonus ? ' bonus' : '');
      var tag = isBonus
        ? '<div class="tag ulttag">★ 满级奖励 ★</div>'
        : (lv === 0
            ? '<div class="tag newtag">新武器 / 新技能</div>'
            : (isUlt
                ? '<div class="tag ulttag">★ 终极改造 ★</div>'
                : '<div class="tag lvtag">等级 ' + lv + ' → ' + (lv + 1) + '</div>'));
      el.innerHTML =
        '<div class="icon">' + card.icon + '</div>' +
        '<div class="name">' + card.name + '</div>' +
        tag +
        '<div class="desc">' + card.desc(lv) + '</div>' +
        '<div class="key">[ ' + (idx + 1) + ' ]</div>';
      el.addEventListener('click', function(){ chooseCard(idx); });
      box.appendChild(el);
    })(shownCards[i], i);
  }
}

function chooseCard(idx){
  if (state !== 'levelup') return;
  var card = shownCards[idx];
  if (!card) return;
  if (card.id === '__life'){
    player.bonusHpMul = (player.bonusHpMul || 1) * 1.1;
    player.maxHp = Math.round(100 * (1 + 0.2 * player.up.vitality) * player.bonusHpMul);
    player.hp = player.maxHp;
  } else if (card.id === '__atk'){
    player.bonusAtk = (player.bonusAtk || 0) + 0.1;
  } else {
    player.up[card.id]++;
    if (card.id === 'vitality'){
      player.maxHp = Math.round(100 * (1 + 0.2 * player.up.vitality) * (player.bonusHpMul || 1));
      player.hp = player.maxHp;
    }
  }
  pendingLevels--;
  document.getElementById('levelup').classList.add('hide');
  shownCards = [];
  state = 'playing';
  updateHud();
  if (pendingLevels > 0) openLevelUp();
}

function updateHud(){
  if (!player) return;
  var hpP = clamp(player.hp / player.maxHp, 0, 1);
  document.getElementById('hpFill').style.width = Math.round(hpP * 100) + '%';
  document.getElementById('hpTxt').textContent = Math.ceil(player.hp) + ' / ' + player.maxHp;
  document.getElementById('xpFill').style.width = Math.round(clamp(player.xp / player.need, 0, 1) * 100) + '%';
  document.getElementById('lvTxt').textContent = 'Lv.' + player.level;
  document.getElementById('waveTxt').textContent = wave;
  document.getElementById('killTxt').textContent = kills;
  if (boss && !boss.dead){
    setBossBar(boss);
    document.getElementById('bossFill').style.width = Math.round(clamp(boss.hp / boss.maxHp, 0, 1) * 100) + '%';
  } else {
    setBossBar(null);
  }
}

function setBossBar(b){
  var bar = document.getElementById('bossbar');
  if (!b){
    bar.classList.add('hide');
    return;
  }
  bar.classList.remove('hide');
  document.getElementById('bossName').textContent = b.name;
  document.getElementById('bossFill').style.width = Math.round(clamp(b.hp / b.maxHp, 0, 1) * 100) + '%';
}

function showOverlay(title, text, btn){
  document.getElementById('ovTitle').textContent = title;
  document.getElementById('ovText').innerHTML = text;
  document.getElementById('ovBtn').textContent = btn;
  document.getElementById('overlay').classList.remove('hide');
  document.getElementById('bossbar').classList.add('hide');
  document.getElementById('levelup').classList.add('hide');
}

function hideOverlay(){
  document.getElementById('overlay').classList.add('hide');
}

function die(){
  state = 'dead';
  setBossBar(null);
  document.getElementById('levelup').classList.add('hide');
  showOverlay('你倒下了', '坚持到了第 <b>' + wave + '</b> 波，击杀 <b>' + kills + '</b> 只怪物。<br>按 R 或点击按钮重新开始。', '再来一次');
}

function winGame(){
  state = 'win';
  setBossBar(null);
  document.getElementById('levelup').classList.add('hide');
  showOverlay('通关！', '你击败了最终巨兽，成为草原上的传说。<br>等级 <b>' + player.level + '</b> · 击杀 <b>' + kills + '</b> · 波次 <b>' + wave + '</b>', '再玩一次');
}

function drawParticles(){
  for (var i = 0; i < particles.length; i++){
    var p = particles[i];
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawTexts(){
  ctx.font = 'bold 19px "Microsoft YaHei", "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  for (var i = 0; i < texts.length; i++){
    var t = texts[i];
    ctx.globalAlpha = clamp(t.life / t.max * 1.5, 0, 1);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(t.s, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.s, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawBanner(){
  if (!banner) return;
  var p = banner.life / banner.max;
  var a = p > 0.8 ? (1 - p) / 0.2 : Math.min(1, p / 0.25);
  ctx.save();
  ctx.globalAlpha = clamp(a, 0, 1);
  ctx.textAlign = 'center';
  ctx.font = 'bold 32px "Courier New", "Microsoft YaHei", monospace';
  ctx.fillStyle = '#14200f';
  ctx.fillText(banner.title, CW / 2 + 3, 150 + 3);
  ctx.fillStyle = '#ffe9a0';
  ctx.fillText(banner.title, CW / 2, 150);
  if (banner.sub){
    ctx.font = 'bold 14px "Courier New", "Microsoft YaHei", monospace';
    ctx.fillStyle = '#d8f5c8';
    ctx.fillText(banner.sub, CW / 2, 178);
  }
  ctx.restore();
  ctx.textAlign = 'left';
}
