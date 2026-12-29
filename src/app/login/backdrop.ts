import { Component, input } from '@angular/core';

/**
 * Two skies stacked on top of each other: the day behind the sign-in and, below it,
 * the night behind the sign-up. `lower` moves the camera between them.
 */
@Component({
  selector: 'app-backdrop',
  host: { 'aria-hidden': 'true' },
  styleUrl: './backdrop.css',
  template: `
    <div class="world" [class.is-lower]="lower()">
      <div class="scene day">
        <img class="cloud cloud-back" src="nuvens/nuvem-leve.webp" alt="" />
        <img class="cloud cloud-left" src="nuvens/nuvem-torre.webp" alt="" />
        <img class="cloud cloud-right" src="nuvens/nuvem-banco.webp" alt="" />
      </div>

      <div class="scene night">
        <div class="stars starfield"></div>
        @for (comet of comets; track $index) {
          <span
            class="comet"
            [style.top.%]="comet.top"
            [style.left.%]="comet.left"
            [style.scale]="comet.size"
            [style.animation-duration.s]="comet.every"
            [style.animation-delay.s]="comet.delay"
          ></span>
        }
        @for (cloud of clouds; track $index) {
          <img
            class="cloud passing"
            [src]="'nuvens/nuvem-' + cloud.shape + '.webp'"
            alt=""
            [style.top.%]="cloud.top"
            [style.width]="'max(' + cloud.width + 'vw, ' + cloud.width * 9 + 'px)'"
            [style.animation-duration.s]="cloud.every"
            [style.animation-delay.s]="cloud.delay"
          />
        }
      </div>

      <div class="seam">
        <img class="cloud" src="nuvens/nuvem-banco.webp" alt="" />
        <img class="cloud" src="nuvens/nuvem-torre.webp" alt="" />
        <img class="cloud" src="nuvens/nuvem-banco.webp" alt="" />
      </div>
    </div>
  `,
})
export class Backdrop {
  readonly lower = input(false);

  protected readonly comets = [
    { top: 4, left: 78, size: 1, every: 7, delay: 0.9 },
    { top: 22, left: 104, size: 0.7, every: 9, delay: 3.2 },
    { top: -4, left: 46, size: 0.8, every: 11, delay: 5.4 },
    { top: 46, left: 106, size: 0.55, every: 8, delay: 6.6 },
  ];
  /** Negative delays spread the clouds along the way from the start. */
  protected readonly clouds = [
    { shape: 'leve', top: 14, width: 15, every: 80, delay: -22 },
    { shape: 'leve', top: 40, width: 22, every: 58, delay: -44 },
    { shape: 'banco', top: 62, width: 40, every: 74, delay: -16 },
    { shape: 'torre', top: 66, width: 44, every: 66, delay: -46 },
  ];
}
