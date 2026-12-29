import { Component, computed, inject } from '@angular/core';
import { Appearance } from './appearance';

@Component({
  selector: 'app-theme-toggle',
  host: { class: 'inline-flex flex-none' },
  template: `
    <button
      class="icon-button size-11"
      type="button"
      [title]="label()"
      [attr.aria-label]="label()"
      (click)="appearance.toggleTheme()"
    >
      <svg viewBox="0 0 20 20" class="icon" aria-hidden="true">
        @if (appearance.theme() === 'escuro') {
          <circle cx="10" cy="10" r="3.4" />
          <path
            d="M10 2.2v1.6M10 16.2v1.6M2.2 10h1.6M16.2 10h1.6M4.5 4.5l1.1 1.1M14.4 14.4l1.1 1.1M15.5 4.5l-1.1 1.1M5.6 14.4l-1.1 1.1"
          />
        } @else {
          <path d="M16.5 11.8A7 7 0 0 1 8.2 3.5a7 7 0 1 0 8.3 8.3Z" />
        }
      </svg>
    </button>
  `,
})
export class ThemeToggle {
  protected readonly appearance = inject(Appearance);
  protected readonly label = computed(() =>
    this.appearance.theme() === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro',
  );
}
