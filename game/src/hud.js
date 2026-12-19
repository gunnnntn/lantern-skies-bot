// HUD: altitude / airspeed / heading always on, fuel and hull bars,
// throttle readout, mission card and event banner.
export class Hud {
  constructor() {
    this.el = {};
    for (const id of ['alt', 'spd', 'hdg', 'score', 'thr', 'fuelfill', 'hullfill', 'missionText', 'banner'])
      this.el[id] = document.getElementById(id);
    this.bannerUntil = 0;
  }
  banner(text, seconds = 2.4) {
    this.el.banner.textContent = text;
    this.bannerUntil = performance.now() + seconds * 1000;
  }
  update(plane, missions) {
    this.el.alt.textContent = Math.max(0, Math.round(plane.pos.y));
    this.el.spd.textContent = plane.speedKmh;
    this.el.hdg.textContent = String(Math.round(plane.headingDeg)).padStart(3, '0') + '°';
    this.el.score.textContent = missions.score;
    this.el.thr.textContent = Math.round(plane.throttle * 100) + '%';
    this.el.fuelfill.style.width = plane.fuel + '%';
    this.el.hullfill.style.width = plane.hull + '%';
    this.el.missionText.textContent = plane.crashed
      ? 'Crashed. The lanterns are damp but the island forgives — press R to fly again.'
      : plane.stalled ? 'STALL! Nose down, add throttle, regain speed.'
      : missions.objectiveText;
    if (performance.now() > this.bannerUntil) this.el.banner.textContent = '';
  }
}
