import { Component, input } from '@angular/core';

export type Phase = 'pronto' | 'carregando' | 'feito';

/** Submit button that shrinks into a planet while loading and ends as a check mark. */
@Component({
  selector: 'app-action-button',
  host: { class: 'block' },
  styleUrl: './action-button.css',
  template: `
    <button
      class="action"
      type="submit"
      [class.is-loading]="phase() === 'carregando'"
      [class.is-done]="phase() === 'feito'"
      [attr.aria-disabled]="phase() !== 'pronto'"
    >
      <span class="action-label">
        <ng-content />
        <svg viewBox="0 0 20 20" class="icon action-arrow" aria-hidden="true">
          <path d="M4 10h12M11 5l5 5-5 5" />
        </svg>
      </span>
      <span class="orbit" aria-hidden="true">
        <svg class="orbit-star" viewBox="0 0 24 24">
          <path d="M12 1.5 14.6 9.4 22.5 12l-7.9 2.6L12 22.5l-2.6-7.9L1.5 12l7.9-2.6z" />
        </svg>
      </span>
      <svg class="check" viewBox="0 0 24 24" aria-hidden="true">
        <path d="m6 12.5 4 4 8-9" pathLength="1" />
      </svg>
    </button>
    <span class="sr-only" role="status">{{
      phase() === 'carregando' ? 'Carregando' : phase() === 'feito' ? 'Pronto' : ''
    }}</span>
  `,
})
export class ActionButton {
  readonly phase = input.required<Phase>();
}
