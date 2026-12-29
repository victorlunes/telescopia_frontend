import { Component, computed, input } from '@angular/core';
import { linkLine } from './link-line';
import { NOTE_WIDTH, NoteColor, StudyCanvas } from './models';

const FILLS: Record<NoteColor, [fill: string, ink: string]> = {
  papel: ['#fffaf0', '#12204f'],
  ceu: ['#a9c1e8', '#12204f'],
  pessego: ['#f6dccb', '#12204f'],
  coral: ['#f27a57', '#12204f'],
  cobalto: ['#3560ae', '#faf2e3'],
};

/** A miniature of the real canvas: same cards, colours, positions and connections. */
@Component({
  selector: 'app-canvas-preview',
  host: { class: 'starfield block overflow-hidden bg-mesa' },
  styles: `
    /* --fly goes from 1 (scattered) to 0 (in place); only the opening scene sets it. */
    .card {
      transform: translate(
        calc(var(--x) * 1px + var(--fly, 0) * var(--dx) * 1px),
        calc(var(--y) * 1px + var(--fly, 0) * var(--dy) * 1px)
      );
    }
    line {
      stroke: var(--destaque);
      stroke-dasharray: 1;
      stroke-dashoffset: clamp(0, var(--fly, 0) * 4, 1);
    }
    text {
      font: 29px var(--font-poster);
    }
  `,
  template: `
    @if (canvas().notes.length) {
      <svg class="size-full" [attr.viewBox]="view().box" aria-hidden="true">
        @for (line of view().lines; track line.id) {
          <line
            [attr.x1]="line.x1"
            [attr.y1]="line.y1"
            [attr.x2]="line.x2"
            [attr.y2]="line.y2"
            stroke-width="5"
            pathLength="1"
          />
        }
        @for (card of view().cards; track card.id) {
          <g
            class="card"
            [style.--x]="card.x"
            [style.--y]="card.y"
            [style.--dx]="card.dx"
            [style.--dy]="card.dy"
          >
            <rect
              [attr.width]="width"
              [attr.height]="card.height"
              rx="14"
              [attr.fill]="card.fill"
            />
            <text x="20" y="58" [attr.fill]="card.ink">{{ card.title }}</text>
            @for (row of card.rows; track $index) {
              <rect
                x="20"
                [attr.y]="84 + $index * 24"
                [attr.width]="row"
                height="8"
                rx="4"
                [attr.fill]="card.ink"
                opacity="0.3"
              />
            }
          </g>
        }
      </svg>
    } @else {
      <p class="grid size-full place-items-center font-serifa text-xl text-suave italic">
        céu limpo, sem cartões
      </p>
    }
  `,
})
export class CanvasPreview {
  readonly canvas = input.required<StudyCanvas>();
  protected readonly width = NOTE_WIDTH;

  protected readonly view = computed(() => {
    const cards = this.canvas().notes.map((note, index) => {
      const rowCount = Math.min(6, Math.max(1, Math.ceil(note.body.length / 32)));
      const [fill, ink] = FILLS[note.color];
      return {
        id: note.id,
        dx: (index % 2 ? 1 : -1) * (260 + index * 90),
        dy: 520 + index * 260,
        x: note.x,
        y: note.y,
        title: note.title.length > 18 ? `${note.title.slice(0, 16)}…` : note.title,
        rows: Array.from({ length: rowCount }, (_, row) => (row === rowCount - 1 ? 140 : 232)),
        height: 96 + rowCount * 24,
        fill,
        ink,
      };
    });
    const byId = new Map(cards.map((card) => [card.id, card]));
    const lines = this.canvas().links.flatMap(({ id, from, to }) => {
      const start = byId.get(from);
      const end = byId.get(to);
      return start && end ? [{ id, ...linkLine(start, end) }] : [];
    });
    const pad = 70;
    const left = Math.min(...cards.map((card) => card.x)) - pad;
    const top = Math.min(...cards.map((card) => card.y)) - pad;
    const right = Math.max(...cards.map((card) => card.x)) + NOTE_WIDTH + pad;
    const bottom = Math.max(...cards.map((card) => card.y + card.height)) + pad;
    return { cards, lines, box: `${left} ${top} ${right - left} ${bottom - top}` };
  });
}
