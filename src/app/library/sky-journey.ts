import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Mascot } from '../shared/mascot';
import { paintWord } from './poster-word';

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

/**
 * Scrolling looks through the telescope: the clouds part, the mascot comes closer
 * and its lens opens until the night sky (the projected content) fills the screen.
 */
@Component({
  selector: 'app-sky-journey',
  imports: [Mascot],
  host: { class: 'journey', '(pointermove)': 'look($event)' },
  templateUrl: './sky-journey.html',
  styleUrl: './sky-journey.css',
})
export class SkyJourney {
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly word = viewChild.required<ElementRef<HTMLCanvasElement>>('word');
  private readonly mascot = viewChild.required<ElementRef<HTMLElement>>('mascot');
  private readonly telescope = viewChild.required(Mascot);
  private readonly rim = viewChild.required<ElementRef<HTMLElement>>('rim');
  private readonly night = viewChild.required<ElementRef<HTMLElement>>('night');

  /** Whether the lens is open enough for its content to be used. */
  protected readonly opened = signal(false);
  private still = true;
  private size = { width: 0, height: 0, mascot: 0 };
  private frame = 0;
  private angle = 0;
  private aim = 0;
  private progress = -1;

  constructor() {
    const destroyRef = inject(DestroyRef);
    let destroyed = false;
    destroyRef.onDestroy(() => (destroyed = true));
    afterNextRender(async () => {
      if (typeof ResizeObserver === 'undefined' || !document.fonts) return;
      this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (this.still) this.opened.set(true);
      await document.fonts.load('100px Shrikhand').catch(() => undefined);
      if (destroyed) return;

      const schedule = () => this.schedule();
      const observer = new ResizeObserver(() => this.measure());
      observer.observe(this.stage().nativeElement);
      addEventListener('scroll', schedule, { passive: true });
      destroyRef.onDestroy(() => {
        observer.disconnect();
        removeEventListener('scroll', schedule);
        cancelAnimationFrame(this.frame);
      });
    });
  }

  enter(): void {
    const top = this.still
      ? this.night().nativeElement.getBoundingClientRect().top + scrollY
      : this.host.offsetTop + this.host.offsetHeight - innerHeight;
    scrollTo({ top, behavior: this.still ? 'auto' : 'smooth' });
  }

  protected look(event: PointerEvent): void {
    if (this.still || event.pointerType === 'touch') return;
    const { width, height, mascot } = this.size;
    const dx = event.clientX - width / 2;
    const dy = Math.max(60, height - mascot * 0.44 - event.clientY);
    this.aim = Math.max(-58, Math.min(58, (Math.atan2(dx, dy) * 180) / Math.PI));
    this.schedule();
  }

  private measure(): void {
    const word = this.word().nativeElement;
    const stage = this.stage().nativeElement;
    this.size = {
      width: stage.clientWidth,
      height: stage.clientHeight,
      mascot: this.mascot().nativeElement.offsetHeight,
    };
    paintWord(word, word.clientWidth, word.clientHeight);
    this.progress = -1;
    this.schedule();
  }

  private schedule(): void {
    if (this.still) return;
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  }

  private render(): void {
    if (this.still) return;
    const travel = this.host.offsetHeight - this.size.height;
    const progress = clamp((scrollY - this.host.offsetTop) / Math.max(1, travel));

    const target = this.aim * (1 - clamp(progress * 7));
    const previousAngle = this.angle;
    this.angle += (target - this.angle) * 0.14;
    if (Math.abs(target - this.angle) < 0.05) this.angle = target;
    else this.schedule();
    if (this.angle !== previousAngle) this.telescope().aim(this.angle);

    if (progress === this.progress) return;
    this.progress = progress;
    this.travel(progress);
  }

  private travel(progress: number): void {
    const { width, height, mascot } = this.size;
    const stage = this.stage().nativeElement;
    const style = stage.style;
    const zoom = 1 + smooth(progress / 0.5) * 0.9;
    stage.classList.toggle('is-covered', progress >= 0.62);
    style.setProperty('--part', smooth(progress / 0.55).toFixed(4));
    style.setProperty('--fade', clamp(1 - progress * 4).toFixed(3));
    style.setProperty('--zoom', zoom.toFixed(4));

    const y = Math.max(height * 0.3, height - mascot * zoom * 0.97);
    const reach = Math.hypot(width / 2, Math.max(y, height - y)) + 40;
    const radius = Math.pow(clamp((progress - 0.12) / 0.5), 2) * reach;
    const lens = (size: number) => `circle(${size.toFixed(1)}px at 50% ${y.toFixed(1)}px)`;
    this.rim().nativeElement.style.clipPath = lens(radius && radius + Math.min(18, radius * 0.2));
    this.night().nativeElement.style.clipPath = lens(radius);
    // The cards arrive while the lens is still small, so it never opens onto an empty sky.
    this.night().nativeElement.style.setProperty(
      '--fly',
      (1 - smooth((progress - 0.05) / 0.3)).toFixed(4),
    );
    this.opened.set(progress > 0.55);
  }
}
