import { Component, computed, inject } from '@angular/core';
import { Appearance } from './appearance';

/** Pauses the background. Hidden when the system already asks for less motion. */
@Component({
  selector: 'app-motion-toggle',
  host: { class: 'inline-flex flex-none motion-reduce:hidden' },
  template: `
    <button
      class="icon-button size-11"
      type="button"
      [title]="label()"
      [attr.aria-label]="label()"
      (click)="appearance.toggleMotion()"
    >
      <svg viewBox="0 0 20 20" class="icon" aria-hidden="true">
        @if (appearance.paused()) {
          <path d="M6.5 4.5v11l9-5.5z" />
        } @else {
          <path d="M7 4.5v11M13 4.5v11" />
        }
      </svg>
    </button>
  `,
})
export class MotionToggle {
  protected readonly appearance = inject(Appearance);
  protected readonly label = computed(() =>
    this.appearance.paused() ? 'Retomar animações do fundo' : 'Pausar animações do fundo',
  );
}
