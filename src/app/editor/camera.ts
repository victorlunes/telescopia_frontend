export interface View {
  x: number;
  y: number;
  zoom: number;
}

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2;
const SETTLE_MS = 65;

export const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/**
 * Eases the current view towards a goal, one frame at a time. Because x, y and zoom
 * advance by the same fraction, the point under the cursor stays put while zooming.
 */
export class Camera {
  view: View = { x: 0, y: 0, zoom: 1 };
  private goal: View = this.view;
  private frame = 0;
  private last = 0;
  private readonly still = matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  constructor(private readonly apply: (view: View, moving: boolean) => void) {}

  jump(view: View): void {
    this.view = this.goal = view;
    this.schedule();
  }

  glide(view: View): void {
    if (this.still) this.jump(view);
    else {
      this.goal = view;
      this.schedule();
    }
  }

  pan(dx: number, dy: number): void {
    const shift = (view: View) => ({ ...view, x: view.x + dx, y: view.y + dy });
    this.view = shift(this.view);
    this.goal = shift(this.goal);
    this.schedule();
  }

  /** Keeps sliding after a quick release. Velocity is in pixels per millisecond. */
  fling(vx: number, vy: number): void {
    this.glide({ ...this.goal, x: this.goal.x + vx * 180, y: this.goal.y + vy * 180 });
  }

  zoomAt(factor: number, x: number, y: number, smooth = true): void {
    const from = this.goal;
    const zoom = clampZoom(from.zoom * factor);
    const ratio = zoom / from.zoom;
    const next = { zoom, x: x - (x - from.x) * ratio, y: y - (y - from.y) * ratio };
    if (smooth) this.glide(next);
    else this.jump(next);
  }

  stop(): void {
    this.goal = this.view;
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
  }

  private schedule(): void {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame((time) => this.tick(time));
  }

  private tick(time: number): void {
    const share = 1 - Math.exp(-Math.max(8, time - this.last) / SETTLE_MS);
    this.last = time;
    const { view, goal } = this;
    const arrived =
      Math.abs(goal.x - view.x) < 0.2 &&
      Math.abs(goal.y - view.y) < 0.2 &&
      Math.abs(goal.zoom - view.zoom) < 0.0005;
    this.view = arrived
      ? goal
      : {
          x: view.x + (goal.x - view.x) * share,
          y: view.y + (goal.y - view.y) * share,
          zoom: view.zoom + (goal.zoom - view.zoom) * share,
        };
    this.apply(this.view, !arrived);
    this.frame = arrived ? 0 : requestAnimationFrame((next) => this.tick(next));
  }
}
