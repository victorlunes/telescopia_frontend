import { Component, ElementRef, output, signal, viewChild } from '@angular/core';
import { COLOR_NAMES, COVER_COLORS, CoverColor, StudyCanvas } from './models';

export type CanvasForm = Pick<StudyCanvas, 'title' | 'area' | 'color'>;

@Component({
  selector: 'app-canvas-dialog',
  styles: `
    dialog::backdrop {
      background: rgb(18 32 79 / 0.6);
    }
  `,
  template: `
    <dialog
      #dialog
      class="m-auto w-[min(92vw,460px)] rounded-[var(--raio-grande)] bg-painel p-7 text-tinta"
      aria-labelledby="dialog-title"
      (click)="closeOnBackdrop($event)"
    >
      <form (submit)="submit($event)">
        <h2 id="dialog-title" class="font-poster text-4xl uppercase">
          {{ editing() ? 'Editar canvas' : 'Novo canvas' }}
        </h2>
        <label class="mt-6 block text-sm font-semibold" for="canvas-title">Nome</label>
        <input
          id="canvas-title"
          class="mt-2 h-12 w-full border-b-2 border-tinta bg-transparent text-lg outline-offset-4"
          required
          maxlength="60"
          autocomplete="off"
          autofocus
          [value]="title()"
          (input)="title.set($any($event.target).value)"
        />
        <label class="mt-5 block text-sm font-semibold" for="canvas-area">Área de estudo</label>
        <input
          id="canvas-area"
          class="mt-2 h-12 w-full border-b-2 border-tinta bg-transparent text-lg outline-offset-4"
          list="canvas-areas"
          maxlength="24"
          autocomplete="off"
          placeholder="Java, Web, Inglês…"
          [value]="area()"
          (input)="area.set($any($event.target).value)"
        />
        <datalist id="canvas-areas">
          @for (option of areas(); track option) {
            <option [value]="option"></option>
          }
        </datalist>
        <fieldset class="mt-6">
          <legend class="text-sm font-semibold">Cor da capa</legend>
          <div class="mt-3 flex gap-3">
            @for (option of colors; track option) {
              <label
                class="cor-{{
                  option
                }} grid size-12 cursor-pointer place-items-center rounded-full has-checked:ring-2 has-checked:ring-tinta has-checked:ring-offset-3 has-checked:ring-offset-painel has-focus-visible:outline-2 has-focus-visible:outline-offset-8 has-focus-visible:outline-tinta"
              >
                <input
                  class="sr-only"
                  type="radio"
                  name="color"
                  [value]="option"
                  [checked]="color() === option"
                  [attr.aria-label]="names[option]"
                  (change)="color.set(option)"
                />
              </label>
            }
          </div>
        </fieldset>
        <div class="mt-8 flex justify-end gap-2">
          <button class="pill h-12 px-5" type="button" (click)="dialog.close()">Cancelar</button>
          <button class="pill h-12 bg-tinta px-6 text-fundo" type="submit">
            {{ editing() ? 'Salvar' : 'Criar canvas' }}
          </button>
        </div>
      </form>
    </dialog>
  `,
})
export class CanvasDialog {
  readonly saved = output<CanvasForm>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly colors = COVER_COLORS;
  protected readonly names = COLOR_NAMES;
  protected readonly editing = signal(false);
  protected readonly title = signal('');
  protected readonly area = signal('');
  protected readonly color = signal<CoverColor>('cobalto');
  protected readonly areas = signal<string[]>([]);

  open(areas: string[], current?: CanvasForm): void {
    this.areas.set(areas);
    this.editing.set(!!current);
    this.title.set(current?.title ?? '');
    this.area.set(current?.area ?? '');
    this.color.set(current?.color ?? 'cobalto');
    this.dialog().nativeElement.showModal();
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const title = this.title().trim();
    if (!title) return;
    this.dialog().nativeElement.close();
    this.saved.emit({ title, area: this.area().trim() || 'Geral', color: this.color() });
  }

  protected closeOnBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement && event.detail > 0) {
      const box = this.dialog().nativeElement.getBoundingClientRect();
      const inside =
        event.clientX >= box.left &&
        event.clientX <= box.right &&
        event.clientY >= box.top &&
        event.clientY <= box.bottom;
      if (!inside) this.dialog().nativeElement.close();
    }
  }
}
