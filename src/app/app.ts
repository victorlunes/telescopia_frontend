import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Appearance } from './shared/appearance';
import { CanvasStore } from './shared/canvas-store';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  host: { '(document:pointerdown)': 'aimIris($event)' },
  template: `
    <router-outlet />
    <div class="fixed inset-x-0 top-5 z-50 flex justify-center px-4" role="status">
      @if (store.toast(); as toast) {
        <div
          class="toast flex items-center gap-1 rounded-full bg-painel py-1.5 pr-1.5 pl-5 text-sm font-medium text-tinta"
        >
          <span class="max-w-[52vw] truncate">{{ toast.message }}</span>
          <button
            class="pill ml-3 h-9 bg-tinta px-4 text-fundo"
            type="button"
            (click)="store.undo()"
          >
            Desfazer
          </button>
          <button
            class="icon-button size-9"
            type="button"
            aria-label="Fechar aviso"
            (click)="store.dismissToast()"
          >
            <svg viewBox="0 0 20 20" class="icon"><path d="m5.5 5.5 9 9m0-9-9 9" /></svg>
          </button>
        </div>
      }
    </div>
  `,
})
export class App {
  protected readonly store = inject(CanvasStore);

  constructor() {
    inject(Appearance);
  }

  /** The page transition opens like a lens from wherever the user last pressed. */
  protected aimIris(event: PointerEvent): void {
    const root = document.documentElement.style;
    root.setProperty('--iris-x', `${event.clientX}px`);
    root.setProperty('--iris-y', `${event.clientY}px`);
  }
}
