/* 启动入口 */
(function () {
  'use strict';

  function boot() {
    Game.init();
    UI.init();
    setInterval(() => Game.save(), 5000);
    window.addEventListener('beforeunload', () => Game.save());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') Game.save();
    });

    /* 首次进入自动聚焦到寻找武将，便于玩家看到引导 */
    const summon = document.querySelector('.building.summon');
    if (summon && !Game.state.flags.hasPulled) {
      setTimeout(() => {
        const scroller = document.getElementById('map-scroller');
        if (scroller && scroller.scrollWidth > window.innerWidth) {
          const target = summon.offsetLeft - window.innerWidth * 0.55;
          scroller.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
        }
      }, 500);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.WarlordSiege = { Game: Game, UI: UI, SaveSystem: SaveSystem, Data: GameData };
})();
