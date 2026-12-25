var last = 0;
var hudTick = 0;

function startGame(){
  enemies = [];
  bullets = [];
  orbs = [];
  shots = [];
  zones = [];
  particles = [];
  texts = [];
  boss = null;
  kills = 0;
  wave = 0;
  waveState = 'idle';
  waveTimer = 1.0;
  spawnQueue = [];
  spawnTimer = 0;
  chests = [];
  chestTimer = 10;
  items = [];
  relicDrops = [];
  pendingLevels = 0;
  winTimer = 0;
  shake = 0;
  banner = null;
  time = 0;
  state = 'playing';

  player = createPlayer();
  cam.x = clamp(player.x - CW / 2, 0, WORLD_W - CW);
  cam.y = clamp(player.y - CH / 2, 0, WORLD_H - CH);

  hideOverlay();
  document.getElementById('levelup').classList.add('hide');
  setBossBar(null);
  updateHud();
  showBanner('生存开始', '活过 50 波，击败最终巨兽', 1.6);
}

function update(dt){
  time += dt;
  if (shake > 0) shake = Math.max(0, shake - dt * 30);
  if (banner){
    banner.life -= dt;
    if (banner.life <= 0) banner = null;
  }

  for (var p = particles.length - 1; p >= 0; p--){
    var pt = particles[p];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.96;
    pt.vy *= 0.96;
    if (pt.life <= 0) particles.splice(p, 1);
  }
  for (var t = texts.length - 1; t >= 0; t--){
    var tx = texts[t];
    tx.life -= dt;
    tx.y -= 34 * dt;
    if (tx.life <= 0) texts.splice(t, 1);
  }

  if (state !== 'playing') return;
  if (pendingLevels > 0){ openLevelUp(); return; }

  updatePlayer(dt);
  updateItems(dt);
  updateRelicDrops(dt);
  updateChests(dt);
  updateWeapons(dt);
  updateEnemies(dt);
  updateBullets(dt);
  updateWaves(dt);

  if (player.swingT > 0) player.swingT -= dt;

  if (winTimer > 0){
    winTimer -= dt;
    if (winTimer <= 0) winGame();
  }

  cam.x = clamp(lerp(cam.x, player.x - CW / 2, Math.min(1, dt * 7)), 0, WORLD_W - CW);
  cam.y = clamp(lerp(cam.y, player.y - CH / 2, Math.min(1, dt * 7)), 0, WORLD_H - CH);

  hudTick += dt;
  if (hudTick > 0.1){
    hudTick = 0;
    updateHud();
  }
}

function render(){
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#173a1c';
  ctx.fillRect(0, 0, CW, CH);

  if (!sheetReady){
    ctx.fillStyle = '#d8f5c8';
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('加载像素资源中…', CW / 2, CH / 2);
    ctx.textAlign = 'left';
    return;
  }

  drawGround();

  var ox = 0, oy = 0;
  if (shake > 0){
    ox = (Math.random() - 0.5) * shake;
    oy = (Math.random() - 0.5) * shake;
  }

  ctx.save();
  ctx.translate(-Math.round(cam.x) + ox, -Math.round(cam.y) + oy);

  drawZones();
  if (boss && !boss.dead) drawBossWarning(boss);
  drawChests();
  drawOrbs();
  drawItems();
  drawRelicDrops();
  drawShots();
  drawEnemies();
  if (boss && !boss.dead) drawBoss(boss);
  drawPlayer();
  drawOrbitBlades();
  drawBullets();
  drawParticles();
  drawTexts();
  drawComicBooms();

  ctx.restore();

  var g = ctx.createRadialGradient(CW / 2, CH / 2, CH * 0.45, CW / 2, CH / 2, CH * 0.95);
  g.addColorStop(0, 'rgba(4,10,6,0)');
  g.addColorStop(1, 'rgba(4,10,6,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CW, CH);

  drawBanner();
  drawRelicHud();

  if (state === 'dead'){
    ctx.fillStyle = 'rgba(90,10,20,0.16)';
    ctx.fillRect(0, 0, CW, CH);
  }
}

function loop(now){
  requestAnimationFrame(loop);
  var t = (typeof now === 'number' && now > 0) ? now : Date.now();
  if (!last) last = t;
  var dt = Math.min(0.05, (t - last) / 1000);
  if (dt < 0) dt = 0;
  last = t;
  if (state === 'playing' || state === 'levelup' || state === 'dead' || state === 'win') update(dt);
  else time += dt;
  render();
}

function boot(){
  document.getElementById('ovBtn').addEventListener('click', function(){
    if (sheetReady && (state === 'menu' || state === 'dead' || state === 'win')) startGame();
  });
  sheet.onload = function(){
    sheetReady = true;
    buildGrass();
    if (location.hash === '#play') startGame();
  };
  sheet.onerror = function(){
    showOverlay('资源加载失败', 'sprite sheet 无法载入，请检查文件。', '重试');
  };
  sheet.src = 'hero_sheet.png';
  requestAnimationFrame(loop);
}

boot();
