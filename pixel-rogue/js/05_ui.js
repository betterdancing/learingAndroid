"use strict";
  function weaponIconSVG(id){
    var c = WEAPONS[id].color;
    var cls = WEAPONS[id].cls;
    var s = 'stroke="#120c18" stroke-width="1.4" stroke-linejoin="round"';
    if (cls === '手枪'){
      return '<svg viewBox="0 0 32 24"><path d="M3 8h16v5h-5l2 8H9l-2-8H3z" fill="' + c + '" ' + s + '/><rect x="18" y="9" width="11" height="3.5" fill="#5d6b8c" ' + s + '/><rect x="9" y="13" width="4" height="3" fill="#2a2440"/></svg>';
    }
    if (cls === '霰弹'){
      return '<svg viewBox="0 0 32 24"><path d="M1 8h10v8H6l-3 5H1z" fill="#5a4128" ' + s + '/><rect x="9" y="7.5" width="21" height="3.5" fill="' + c + '" ' + s + '/><rect x="9" y="12" width="21" height="3.5" fill="' + c + '" ' + s + '/><rect x="15" y="16" width="10" height="3" fill="#2a2440" ' + s + '/></svg>';
    }
    if (cls === '冲锋枪'){
      return '<svg viewBox="0 0 32 24"><path d="M4 6h18v7H4z" fill="' + c + '" ' + s + '/><rect x="21" y="8" width="9" height="3" fill="#5d6b8c" ' + s + '/><path d="M9 13h6l-2 8H8z" fill="#2a2440" ' + s + '/><rect x="2" y="8" width="3" height="4" fill="#2a2440"/></svg>';
    }
    return '<svg viewBox="0 0 32 24"><path d="M2 9h7v7H2z" fill="#3b2a1a" ' + s + '/><rect x="8" y="9" width="22" height="3.5" fill="' + c + '" ' + s + '/><rect x="12" y="5.5" width="9" height="3" fill="#2a2440" ' + s + '/><rect x="13" y="14" width="5" height="4" fill="#2a2440" ' + s + '/><rect x="27" y="8.5" width="4" height="4.5" fill="' + c + '" ' + s + '/></svg>';
  }

  function relicIconSVG(i, color){
    var shapes = [
      'M12 2 L21 12 L12 22 L3 12 Z',
      'M12 2 L15 9 L22 9 L16 14 L18 21 L12 17 L6 21 L8 14 L2 9 L9 9 Z',
      'M12 2 C18 10 20 13 20 16 A8 8 0 0 1 4 16 C4 13 6 10 12 2 Z',
      'M7 3 H17 L22 12 L17 21 H7 L2 12 Z',
      'M13 2 L4 14 H11 L9 22 L20 9 H13 Z',
      'M2 12 C6 5 18 5 22 12 C18 19 6 19 2 12 Z'
    ];
    var shape = shapes[i % shapes.length];
    var inner = '';
    if (i % shapes.length === 5) inner = '<circle cx="12" cy="12" r="3.2" fill="#120c18"/><circle cx="12" cy="12" r="1.4" fill="#fff2b8"/>';
    else inner = '<path d="' + shape + '" fill="rgba(255,255,255,.28)" transform="translate(3,3) scale(.55)"/>';
    return '<svg viewBox="0 0 24 24"><path d="' + shape + '" fill="' + color + '" stroke="#120c18" stroke-width="1.5" stroke-linejoin="round"/>' + inner + '</svg>';
  }

  function syncWeaponIcons(){
    var box = document.getElementById('weaponIcons');
    if (!box || !player) return;
    var html = '';
    for (var i = 0; i < player.slots.length; i++){
      var id = player.slots[i], wp = WEAPONS[id];
      var lv = player.wlv[i] || 1;
      html += '<div class="iconbtn' + (i === player.idx ? ' active' : '') + '" data-kind="weapon" data-idx="' + i + '">' +
        weaponIconSVG(id) + (lv > 1 ? '<span class="lv">Lv' + lv + '</span>' : '') + (lv >= 5 ? '<span class="cdbar"><i></i></span>' : '') + '</div>';
    }
    box.innerHTML = html;
  }

  function updateUltBars(){
    var box = document.getElementById('weaponIcons');
    if (!box || !player || !player.ultCd) return;
    var nodes = box.children;
    for (var i = 0; i < nodes.length; i++){
      var el = nodes[i];
      var idx = parseInt(el.getAttribute('data-idx'), 10);
      var bar = el.querySelector('.cdbar');
      if (!bar || isNaN(idx)) continue;
      var fill = bar.firstChild;
      var cd = player.ultCd[idx] || 0;
      var def = ULT_DEFS[player.slots[idx]];
      var total = def ? def.cd : 1;
      if (cd > 0){
        bar.style.display = 'block';
        fill.style.width = Math.max(0, Math.min(100, (1 - cd / total) * 100)) + '%';
      } else {
        fill.style.width = '100%';
        bar.style.display = 'none';
      }
    }
  }

  function syncRelicIcons(){
    var box = document.getElementById('relicIcons');
    if (!box || !player) return;
    var html = '';
    var all = RELIC_KEYS.concat(BOSS_RELIC_KEYS);
    for (var i = 0; i < all.length; i++){
      var id = all[i], lv = rlv(id);
      if (!lv) continue;
      var r = RELICS[id];
      html += '<div class="iconbtn' + (r.boss ? ' boss' : '') + '" data-kind="relic" data-id="' + id + '">' +
        relicIconSVG(i, r.color) + '<span class="lv">' + lv + '</span></div>';
    }
    box.innerHTML = html;
  }

  function iconTooltipHTML(el){
    if (!player) return '';
    if (el.getAttribute('data-kind') === 'weapon'){
      var i = parseInt(el.getAttribute('data-idx'), 10);
      var id = player.slots[i];
      if (!id) return '';
      var wp = WEAPONS[id], lv = player.wlv[i] || 1;
      var ammo = wp.mag ? ('弹药 ' + (player.ammo[i] >= 0 ? player.ammo[i] : wp.mag) + ' / ' + wp.mag) : '无限弹药';
      var tip = '<b>' + wp.name + ' Lv' + lv + '</b><br><span class="sub">' + wp.cls + ' · ' + ammo + '</span><br>' + wp.desc;
      if (lv >= 5 && ULT_DEFS[id]){
        var ud = ULT_DEFS[id];
        tip += '<br><span style="color:#b98cff">★ 终极技：' + ud.name + '（' + ud.cd + 's）</span><br><span class="sub">' + ud.desc + '</span>';
      }
      return tip;
    }
    var rid = el.getAttribute('data-id');
    var r = RELICS[rid], rlv2 = rlv(rid);
    return '<b>' + r.name + ' Lv' + rlv2 + '/' + relicMaxLv(rid) + '</b><br><span class="sub">' + relicDesc(r, rlv2) + '</span>';
  }

  (function initIconTooltip(){
    var stage = document.querySelector('.stage');
    var tip = document.getElementById('iconTooltip');
    function moveTip(ev){
      var el = ev.target.closest ? ev.target.closest('.iconbtn') : null;
      if (!el){ tip.classList.remove('show'); return; }
      tip.innerHTML = iconTooltipHTML(el);
      tip.classList.add('show');
      var rect = stage.getBoundingClientRect();
      var x = ev.clientX - rect.left + 14;
      var y = ev.clientY - rect.top + 14;
      x = Math.min(x, rect.width - tip.offsetWidth - 8);
      y = Math.min(y, rect.height - tip.offsetHeight - 8);
      tip.style.left = Math.max(6, x) + 'px';
      tip.style.top = Math.max(6, y) + 'px';
    }
    ['weaponIcons', 'relicIcons'].forEach(function(id){
      var box = document.getElementById(id);
      if (!box) return;
      box.addEventListener('mousemove', moveTip);
      box.addEventListener('mouseleave', function(){ tip.classList.remove('show'); });
    });
  })();

  // ---------------- 生命周期 ----------------

  function lootLeftCount(){
    var n = 0;
    for (var i = 0; i < items.length; i++)
      if (items[i].type === 'weapon' || items[i].type === 'relic') n++;
    return n;
  }

  function portalTryEnter(){
    if (portalPromptOpen) return;
    if (portalLeaveLock){
      if (dist(player.px, player.py, stairs.x, stairs.y) < 90) return;
      portalLeaveLock = false;
    }
    var n = lootLeftCount();
    if (n > 0){
      portalPromptOpen = true;
      document.getElementById('portalLeftTxt').textContent = '地图上还有 ' + n + ' 件武器/遗物没有拾取，确定要进入下一层吗？';
      document.getElementById('portalConfirm').classList.remove('hide');
      return;
    }
    nextFloor();
  }

  function portalGoNext(){
    portalPromptOpen = false;
    document.getElementById('portalConfirm').classList.add('hide');
    nextFloor();
  }

  function portalStay(){
    portalPromptOpen = false;
    portalLeaveLock = true;
    document.getElementById('portalConfirm').classList.add('hide');
  }

  document.getElementById('portalGo').addEventListener('click', portalGoNext);
  document.getElementById('portalStay').addEventListener('click', portalStay);
