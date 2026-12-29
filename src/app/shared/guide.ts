import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

export interface GuideStep {
  title: string;
  text: string;
  /** Matches a `data-guide` attribute; without it the step is centred. */
  target?: string;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const MARGIN = 16;

/** Step-by-step tour that opens by itself once per `name`. */
@Component({
  selector: 'app-guide',
  host: { '(window:resize)': 'place()' },
  styleUrl: './guide.css',
  template: `
    <dialog #dialog aria-labelledby="guide-title" (close)="finish()">
      <div
        class="spot"
        [class.spot-empty]="!spot()"
        [style.width.px]="spot()?.width"
        [style.height.px]="spot()?.height"
        [style.translate]="spotPosition()"
      ></div>
      <div #card class="card" [style.translate]="cardPosition()">
        <h2
          id="guide-title"
          class="font-poster text-3xl leading-tight uppercase"
          aria-live="polite"
        >
          {{ step().title }}
        </h2>
        <p class="mt-3 text-base leading-relaxed" aria-live="polite">{{ step().text }}</p>
        <div class="mt-6 flex items-center gap-2">
          <span class="flex-1 text-sm font-semibold tabular-nums"
            >{{ index() + 1 }} de {{ steps().length }}</span
          >
          @if (index()) {
            <button class="pill h-11 px-4" type="button" (click)="go(-1)">Voltar</button>
          } @else {
            <button class="pill h-11 px-4" type="button" (click)="dialog.close()">
              Pular guia
            </button>
          }
          <button
            class="pill h-11 bg-tinta px-5 text-fundo"
            type="button"
            autofocus
            (click)="go(1)"
          >
            {{ last() ? 'Entendi' : 'Próximo' }}
          </button>
        </div>
      </div>
    </dialog>
  `,
})
export class Guide {
  readonly name = input.required<string>();
  readonly steps = input.required<GuideStep[]>();
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly card = viewChild.required<ElementRef<HTMLElement>>('card');

  protected readonly index = signal(0);
  protected readonly step = computed(() => this.steps()[this.index()]);
  protected readonly last = computed(() => this.index() === this.steps().length - 1);
  protected readonly spot = signal<Box | null>(null);
  protected readonly spotPosition = computed(() => {
    const spot = this.spot();
    return spot ? `${spot.left}px ${spot.top}px` : '50vw 50vh';
  });
  protected readonly cardPosition = signal('0 0');

  constructor() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    afterNextRender(() => {
      // Waits for the page transition, so the highlighted areas are in place.
      if (!this.seen()) timer = setTimeout(() => this.start(), 900);
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }

  start(): void {
    if (this.dialog().nativeElement.open || document.querySelector('dialog[open]')) return;
    this.index.set(0);
    this.dialog().nativeElement.showModal();
    this.place();
  }

  protected go(direction: number): void {
    if (direction > 0 && this.last()) {
      this.dialog().nativeElement.close();
      return;
    }
    this.index.update((index) => index + direction);
    afterNextRender(() => this.place(), { injector: this.injector });
  }

  protected place(): void {
    if (!this.dialog().nativeElement.open) return;
    const { target } = this.step();
    const box = target
      ? document.querySelector(`[data-guide="${target}"]`)?.getBoundingClientRect()
      : undefined;
    const { offsetWidth: width, offsetHeight: height } = this.card().nativeElement;
    const limit = (value: number, max: number) => Math.max(MARGIN, Math.min(value, max - MARGIN));
    if (!box?.width) {
      this.spot.set(null);
      this.cardPosition.set(`${(innerWidth - width) / 2}px ${(innerHeight - height) / 2}px`);
      return;
    }
    this.spot.set({
      left: box.left - 10,
      top: box.top - 10,
      width: box.width + 20,
      height: box.height + 20,
    });

    const middle = limit(box.left + box.width / 2 - width / 2, innerWidth - width);
    const gap = 26;
    let left = middle;
    let top = box.bottom + gap;
    if (top + height > innerHeight - MARGIN) top = box.top - gap - height;
    if (top < MARGIN) {
      const right = box.right + gap;
      left = right + width < innerWidth - MARGIN ? right : box.left - gap - width;
      top = box.top + box.height / 2 - height / 2;
      if (left < MARGIN) left = middle;
    }
    this.cardPosition.set(`${left}px ${limit(top, innerHeight - height)}px`);
  }

  protected finish(): void {
    try {
      localStorage.setItem(this.key(), 'visto');
    } catch {
      // The guide will simply open again next time.
    }
  }

  private seen(): boolean {
    try {
      return localStorage.getItem(this.key()) !== null;
    } catch {
      return false;
    }
  }

  private key(): string {
    return `telescopia-guia-${this.name()}`;
  }
}
