var grassPattern = null;
var decor = [];

function buildGrass(){
  var c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  var g = c.getContext('2d');
  g.fillStyle = '#4fd04d';
  g.fillRect(0, 0, 256, 256);
  var shades = ['#46c247', '#5ad957', '#42bb45', '#63e061'];
  for (var i = 0; i < 64; i++){
    g.globalAlpha = 0.5;
    g.fillStyle = shades[i % 4];
    var w = rint(14, 52), h = rint(10, 36);
    g.fillRect(rint(0, 256 - w), rint(0, 256 - h), w, h);
  }
  g.globalAlpha = 1;
  for (var j = 0; j < 170; j++){
    var x = rint(0, 255), y = rint(0, 255);
    g.fillStyle = j % 3 ? '#74e86c' : '#37a83a';
    g.fillRect(x, y, 2, rint(3, 7));
    if (j % 3 === 0) g.fillRect(x + 2, y + 2, 1, 3);
  }
  for (var k = 0; k < 11; k++){
    var fx = rint(6, 250), fy = rint(6, 250);
    g.fillStyle = k % 3 === 0 ? '#fff6a0' : '#ffffff';
    g.fillRect(fx, fy, 2, 2);
    g.fillRect(fx - 1, fy + 1, 1, 1);
    g.fillRect(fx + 2, fy + 1, 1, 1);
  }
  grassPattern = ctx.createPattern(c, 'repeat');

  decor = [];
  for (var d = 0; d < 220; d++){
    decor.push({
      x: rnd(40, WORLD_W - 40),
      y: rnd(40, WORLD_H - 40),
      type: rnd(1) < 0.28 ? 'stone' : (rnd(1) < 0.55 ? 'flowers' : 'bush'),
      seed: rnd(10)
    });
  }
}

function drawGround(){
  var sx = Math.floor(cam.x), sy = Math.floor(cam.y);
  ctx.save();
  ctx.translate(-sx, -sy);

  ctx.fillStyle = '#1f6329';
  ctx.fillRect(sx, sy, CW + 2, CH + 2);

  var x0 = Math.max(sx, 0), y0 = Math.max(sy, 0);
  var x1 = Math.min(sx + CW, WORLD_W), y1 = Math.min(sy + CH, WORLD_H);
  if (x1 > x0 && y1 > y0){
    ctx.fillStyle = grassPattern;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }

  for (var i = 0; i < decor.length; i++){
    var d = decor[i];
    if (d.x < sx - 40 || d.x > sx + CW + 40 || d.y < sy - 40 || d.y > sy + CH + 40) continue;
    if (d.type === 'stone'){
      ctx.fillStyle = '#7d8a72';
      ctx.fillRect(d.x - 5, d.y - 4, 10, 7);
      ctx.fillStyle = '#a9b59c';
      ctx.fillRect(d.x - 4, d.y - 4, 5, 3);
      ctx.fillStyle = '#5a6752';
      ctx.fillRect(d.x - 5, d.y + 2, 10, 2);
    } else if (d.type === 'flowers'){
      for (var f = 0; f < 3; f++){
        var fx = d.x + (f - 1) * 5, fy = d.y + Math.sin(d.seed + f) * 2;
        ctx.fillStyle = f % 2 ? '#fff8b0' : '#ffffff';
        ctx.fillRect(fx, fy, 2, 2);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(fx + 0.5, fy + 0.5, 1, 1);
      }
    } else {
      ctx.fillStyle = '#2f9c3c';
      ctx.fillRect(d.x - 6, d.y - 5, 12, 8);
      ctx.fillStyle = '#3fb84c';
      ctx.fillRect(d.x - 4, d.y - 7, 8, 5);
      ctx.fillStyle = '#6fe06a';
      ctx.fillRect(d.x - 3, d.y - 7, 3, 2);
    }
  }

  ctx.strokeStyle = '#2b7c33';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, WORLD_W - 6, WORLD_H - 6);
  ctx.strokeStyle = '#8fd98a';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, WORLD_W - 16, WORLD_H - 16);

  ctx.restore();
}
