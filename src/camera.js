export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.zoom = 0.44;
    this.targetX = 0;
    this.targetY = 0;
    this.targetZoom = 0.44;
    this.minZoom = 0.38;
    this.maxZoom = 1.85;
  }

  reset(isPortrait = false) {
    this.targetX = isPortrait ? -10 : 0;
    this.targetY = isPortrait ? -18 : 0;
    this.targetZoom = isPortrait ? 0.52 : 0.44;
  }

  zoomBy(factor) {
    this.targetZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.targetZoom * factor));
  }

  panBy(dx, dy) {
    this.targetX = Math.max(-520, Math.min(520, this.targetX + dx / this.zoom));
    this.targetY = Math.max(-340, Math.min(340, this.targetY + dy / this.zoom));
  }

  update(dt) {
    const k = Math.min(1, dt * 10);
    this.x += (this.targetX - this.x) * k;
    this.y += (this.targetY - this.y) * k;
    this.zoom += (this.targetZoom - this.zoom) * k;
  }
}
