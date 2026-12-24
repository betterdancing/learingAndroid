'use strict';

var CW = 960, CH = 600;
var WORLD_W = 2400, WORLD_H = 1800;
var ATK_SPEED = 1.25;
var TAU = Math.PI * 2;

var canvas = document.getElementById('game');
var ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

var sheet = new Image();
var sheetReady = false;

var state = 'menu';
var player = null;
var enemies = [];
var bullets = [];
var orbs = [];
var shots = [];
var zones = [];
var particles = [];
var texts = [];
var boss = null;
var cam = { x: 0, y: 0 };
var keys = {};
var mouse = { x: -999, y: -999 };
var time = 0;
var shake = 0;
var wave = 0;
var waveState = 'idle';
var waveTimer = 0;
var spawnQueue = [];
var spawnTimer = 0;
var kills = 0;
var pendingLevels = 0;
var uid = 1;
var banner = null;
var chests = [];
var chestTimer = 10;
var items = [];
var relicDrops = [];

function rnd(a, b){
  if (b === undefined) return Math.random() * a;
  return a + Math.random() * (b - a);
}
function rint(a, b){
  if (b === undefined) return Math.floor(Math.random() * a);
  return a + Math.floor(Math.random() * (b - a + 1));
}
function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
function lerp(a, b, t){ return a + (b - a) * t; }
function dist2(ax, ay, bx, by){ var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
function nrm(x, y){ var l = Math.sqrt(x * x + y * y) || 1; return { x: x / l, y: y / l }; }

function nearestEnemy(x, y, maxD){
  var best = null;
  var bd = (maxD || 4000) * (maxD || 4000);
  for (var i = 0; i < enemies.length; i++){
    var e = enemies[i];
    if (e.dead) continue;
    var d = dist2(x, y, e.x, e.y);
    if (d < bd){ bd = d; best = e; }
  }
  return best;
}

function aimAngle(){
  var target = nearestEnemy(player.x, player.y, 1000);
  if (target) return Math.atan2(target.y - player.y, target.x - player.x);
  return Math.atan2(player.faceVec.y, player.faceVec.x);
}

function burst(x, y, color, n, spd){
  if (particles.length > 420) return;
  for (var i = 0; i < n; i++){
    var a = rnd(TAU), s = rnd(0.25, 1) * (spd || 130);
    particles.push({
      x: x, y: y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: rnd(0.22, 0.55), max: 0.55,
      color: color, size: rnd(1.5, 3.6)
    });
  }
}

function addText(x, y, s, color){
  if (texts.length > 70) return;
  texts.push({ x: x, y: y, s: s, color: color, life: 1.05, max: 1.05 });
}

function addShake(v){ shake = Math.max(shake, v); }

function showBanner(title, sub, t){
  banner = { title: title, sub: sub, life: t, max: t };
}

canvas.addEventListener('mousemove', function(e){
  var r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * CW / r.width;
  mouse.y = (e.clientY - r.top) * CH / r.height;
});
canvas.addEventListener('mouseleave', function(){ mouse.x = -999; mouse.y = -999; });

window.addEventListener('keydown', function(e){
  keys[e.code] = true;
  if (e.code === 'Space' || e.code.indexOf('Arrow') === 0) e.preventDefault();
  if (e.code === 'KeyR' && (state === 'dead' || state === 'win')) startGame();
  if (state === 'levelup' && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')){
    var idx = parseInt(e.code.slice(5), 10) - 1;
    chooseCard(idx);
  }
});
window.addEventListener('keyup', function(e){ keys[e.code] = false; });
