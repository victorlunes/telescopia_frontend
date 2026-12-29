import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { CanvasStore } from '../shared/canvas-store';
import { Guide, GuideStep } from '../shared/guide';
import { COLOR_NAMES, NOTE_COLORS, NOTE_WIDTH, StudyNote, matches } from '../shared/models';
import { linkLine } from '../shared/link-line';
import { ThemeToggle } from '../shared/theme-toggle';
import { Camera, View, clampZoom } from './camera';
import { Writer } from './writer';

interface Point {
  x: number;
  y: number;
}

interface Dragging extends Point {
  id: string;
}

interface Linking extends Point {
  from: string;
}

const GAP = 56;
const STAR_TILE = 480;
const CLICK_SLACK = 5;
const DEFAULT_HEIGHT = 220;
const TOOLS = { width: 272, height: 52, gap: 8 };
/** Beyond this the touch area of a card would cover the next one. */
const MAX_UNZOOM = 2.2;

@Component({
  selector: 'app-editor',
  imports: [Guide, RouterLink, ThemeToggle, Writer],
  host: {
    class: 'block h-dvh',
    '(document:keydown)': 'handleShortcut($event)',
  },
  templateUrl: './editor.html',
  styleUrl: './editor.css',
})
export class Editor {
  readonly id = input.required<string>();
  protected readonly store = inject(CanvasStore);
  private readonly board = viewChild<ElementRef<HTMLElement>>('board');
  private readonly world = viewChild<ElementRef<HTMLElement>>('world');
  private readonly stars = viewChild<ElementRef<HTMLElement>>('stars');
  private readonly search = viewChild<ElementRef<HTMLInputElement>>('search');

  private readonly cards = viewChildren<ElementRef<HTMLElement>>('card');
  /** Real heights of the cards, which depend on their text. */
  private readonly heights = signal<ReadonlyMap<string, number>>(new Map());
  private openTools: HTMLElement | null = null;

  protected readonly colors = NOTE_COLORS;
  protected readonly colorNames = COLOR_NAMES;
  protected readonly noteWidth = NOTE_WIDTH;
  protected readonly canvas = computed(() => this.store.find(this.id()));
  protected readonly zoomLabel = signal(100);
  protected readonly query = signal('');
  protected readonly linking = signal<Linking | null>(null);
  protected readonly dragging = signal<Dragging | null>(null);
  protected readonly settling = signal(false);
  protected readonly panning = signal(false);
  protected readonly writingId = signal<string | null>(null);
  protected readonly writing = computed(() =>
    this.canvas()?.notes.find((note) => note.id === this.writingId()),
  );
  protected origin: DOMRect | null = null;

  private readonly camera = new Camera((view, moving) => this.applyView(view, moving));
  private readonly gesture = new Map<number, Point>();
  private velocity = { x: 0, y: 0, at: 0 };
  private pressed: Point = { x: 0, y: 0 };
  private dragOffset: Point = { x: 0, y: 0 };
  private moved = false;
  private linkPressed = false;
  private lastMatch = -1;
  private settleTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly guideSteps: GuideStep[] = [
    {
      title: 'Crie seu primeiro cartão',
      text: 'Cada cartão guarda uma ideia. Use o botão Cartão ou dê dois cliques em qualquer lugar do fundo. Aqui também dá para organizar tudo em colunas e ver o canvas inteiro.',
      target: 'ferramentas',
    },
    {
      title: 'Entre no cartão para escrever',
      text: 'Clique em um cartão e a escrita ocupa a tela inteira, sem limite de tamanho. Lá você usa negrito, itálico, listas e blocos de código. Para mudar o cartão de lugar, arraste. O botão ⋯ troca a cor ou exclui.',
      target: 'cartao',
    },
    {
      title: 'Ligue as ideias',
      text: 'Todo cartão tem uma estrela no topo. Arraste a estrela até outro cartão para conectar os dois. O ponto no meio da linha desfaz a ligação.',
      target: 'estrela',
    },
    {
      title: 'Ande pelo espaço',
      text: 'O canvas não tem borda. Arraste o fundo para se mover e use a pinça, ou Ctrl com a roda do mouse, para aproximar e afastar.',
    },
    {
      title: 'Ache qualquer cartão',
      text: 'A busca olha títulos, assuntos e textos. Aperte Enter para pular de um resultado para o outro.',
      target: 'busca',
    },
  ];

  protected readonly found = computed(() => {
    const query = this.query().trim();
    const notes = this.canvas()?.notes ?? [];
    return query
      ? notes.filter((note) => matches(query, note.title, note.body, note.subject))
      : notes;
  });
  protected readonly foundIds = computed(() => new Set(this.found().map((note) => note.id)));

  protected readonly lines = computed(() => {
    const canvas = this.canvas();
    if (!canvas) return [];
    const heights = this.heights();
    const cards = new Map(
      canvas.notes.map((note) => {
        const { x, y } = this.place(note);
        return [note.id, { x, y, height: heights.get(note.id) ?? DEFAULT_HEIGHT }];
      }),
    );
    return canvas.links.flatMap((link) => {
      const from = cards.get(link.from);
      const to = cards.get(link.to);
      return from && to ? [{ link, ...linkLine(from, to) }] : [];
    });
  });

  protected readonly draftLine = computed(() => {
    const linking = this.linking();
    const from = this.canvas()?.notes.find((note) => note.id === linking?.from);
    return linking && from ? { a: this.pin(from), b: linking } : null;
  });

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.canvas()?.title ?? 'Canvas não encontrado'} · Telescopia`));
    const observer = new ResizeObserver(() => this.measureCards());
    effect(() => {
      observer.disconnect();
      for (const { nativeElement } of this.cards()) observer.observe(nativeElement);
    });
    afterNextRender(() => {
      const view = this.openingView();
      if (view) this.camera.jump(view);
    });
    inject(DestroyRef).onDestroy(() => {
      this.release();
      observer.disconnect();
      this.camera.destroy();
      clearTimeout(this.settleTimer);
    });
  }

  protected rename(field: HTMLInputElement): void {
    const title = field.value.trim();
    if (title) this.store.updateDetails(this.id(), { title });
    else field.value = this.canvas()?.title ?? '';
  }

  protected place(note: StudyNote): Point {
    const dragging = this.dragging();
    return dragging?.id === note.id ? dragging : note;
  }

  protected write(id: string): void {
    this.origin = this.card(id)?.getBoundingClientRect() ?? null;
    this.writingId.set(id);
  }

  protected finishWriting(): void {
    const id = this.writingId();
    this.writingId.set(null);
    if (!id) return;
    this.store.discardIfEmpty(this.id(), id);
    this.card(id)?.querySelector<HTMLElement>('.face')?.focus({ preventScroll: true });
  }

  protected addNote(at?: Point): void {
    const box = this.board()?.nativeElement.getBoundingClientRect();
    if (!box) return;
    const position = at ?? this.toWorld(box.left + box.width / 2, box.top + box.height / 2.6);
    const x = position.x - NOTE_WIDTH / 2;
    const taken = (shift: number) =>
      this.canvas()?.notes.some(
        (note) => Math.abs(note.x - x - shift) < 20 && Math.abs(note.y - position.y - shift) < 20,
      );
    let shift = 0;
    while (taken(shift)) shift += 36;
    this.query.set('');
    const id = this.store.addNote(this.id(), x + shift, position.y + shift);
    const { view } = this.camera;
    this.origin = new DOMRect(
      box.left + view.x + (x + shift) * view.zoom,
      box.top + view.y + (position.y + shift) * view.zoom,
      NOTE_WIDTH * view.zoom,
      200 * view.zoom,
    );
    this.writingId.set(id);
  }

  protected addNoteAt(event: MouseEvent): void {
    if (this.onBackground(event)) this.addNote(this.toWorld(event.clientX, event.clientY));
  }

  protected pressBoard(event: PointerEvent): void {
    if (!this.onBackground(event) || event.button > 1) return;
    (document.activeElement as HTMLElement | null)?.blur();
    this.linking.set(null);
    this.camera.stop();
    this.velocity = { x: 0, y: 0, at: event.timeStamp };
    this.gesture.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.panning.set(true);
    this.track();
  }

  protected pressNote(event: PointerEvent, note: StudyNote): void {
    this.moved = false;
    if (event.button !== 0) return;
    this.camera.stop();
    if ((event.target as Element).closest('.star, .more, .note-tools')) return;
    const point = this.toWorld(event.clientX, event.clientY);
    this.pressed = { x: event.clientX, y: event.clientY };
    this.dragOffset = { x: point.x - note.x, y: point.y - note.y };
    this.dragging.set({ id: note.id, x: note.x, y: note.y });
    this.track();
  }

  /** Below the card, or above it when there is no room, always inside the screen. */
  protected placeTools(tools: HTMLElement): void {
    this.openTools = tools;
    const card = tools.closest('[data-note]')?.getBoundingClientRect();
    if (!card) return;
    const { width, height, gap } = TOOLS;
    const limit = (value: number, max: number) => Math.max(gap, Math.min(value, max - gap));
    const below = card.bottom + gap;
    const top = below + height + gap > innerHeight ? card.top - gap - height : below;
    tools.style.left = `${limit(card.left, innerWidth - width)}px`;
    tools.style.top = `${limit(top, innerHeight - height)}px`;
  }

  protected openCard(event: MouseEvent, note: StudyNote): void {
    // The click that ends a drag must not open the card; a detail of 0 is the keyboard.
    if (event.detail === 0 || !this.moved) this.write(note.id);
  }

  protected nudge(event: KeyboardEvent, note: StudyNote): void {
    const step = event.shiftKey ? 80 : 20;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    this.store.updateNote(this.id(), note.id, { x: note.x + move[0], y: note.y + move[1] });
  }

  /** Stars connect by dragging, or by pressing one star and then another. */
  protected pressPin(event: PointerEvent, note: StudyNote): void {
    if (event.button !== 0) return;
    event.preventDefault();
    if (this.linking()) {
      this.finishLink(note.id);
      return;
    }
    this.linkPressed = true;
    this.startLink(note);
  }

  protected clickPin(event: MouseEvent, note: StudyNote): void {
    // Pointer presses are handled above; a detail of 0 means keyboard or assistive tech.
    if (event.detail > 0) return;
    if (this.linking()) this.finishLink(note.id);
    else this.startLink(note);
  }

  /** Window listeners exist only during a gesture, so idle mouse movement costs nothing. */
  private track(): void {
    addEventListener('pointermove', this.handleMove);
    addEventListener('pointerup', this.handleRelease);
    addEventListener('pointercancel', this.handleRelease);
  }

  private release(): void {
    removeEventListener('pointermove', this.handleMove);
    removeEventListener('pointerup', this.handleRelease);
    removeEventListener('pointercancel', this.handleRelease);
  }

  private readonly handleMove = (event: PointerEvent): void => {
    const dragging = this.dragging();
    if (dragging) {
      this.moved ||=
        Math.hypot(event.clientX - this.pressed.x, event.clientY - this.pressed.y) > CLICK_SLACK;
      if (!this.moved) return;
      const point = this.toWorld(event.clientX, event.clientY);
      const { x, y } = this.dragOffset;
      this.dragging.set({ id: dragging.id, x: point.x - x, y: point.y - y });
      return;
    }
    if (this.linking()) {
      const point = this.toWorld(event.clientX, event.clientY);
      this.linking.update((linking) => linking && { ...linking, ...point });
      return;
    }
    this.movePan(event);
  };

  private movePan(event: PointerEvent): void {
    const previous = this.gesture.get(event.pointerId);
    if (!previous) return;
    const current = { x: event.clientX, y: event.clientY };
    const other = [...this.gesture].find(([id]) => id !== event.pointerId)?.[1];
    this.gesture.set(event.pointerId, current);
    if (other) {
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(current.x - other.x, current.y - other.y);
      const middle = this.toBoard((current.x + other.x) / 2, (current.y + other.y) / 2);
      if (before) this.camera.zoomAt(after / before, middle.x, middle.y, false);
    }
    const share = other ? 0.5 : 1;
    const dx = (current.x - previous.x) * share;
    const dy = (current.y - previous.y) * share;
    this.camera.pan(dx, dy);
    const elapsed = Math.max(1, event.timeStamp - this.velocity.at);
    this.velocity = {
      x: this.velocity.x * 0.6 + (dx / elapsed) * 0.4,
      y: this.velocity.y * 0.6 + (dy / elapsed) * 0.4,
      at: event.timeStamp,
    };
  }

  private readonly handleRelease = (event: PointerEvent): void => {
    if (this.gesture.delete(event.pointerId) && !this.gesture.size) {
      this.panning.set(false);
      const { x, y, at } = this.velocity;
      if (event.timeStamp - at < 60 && Math.hypot(x, y) > 0.15) this.camera.fling(x, y);
    }
    const dragging = this.dragging();
    if (dragging) {
      if (this.moved) {
        this.store.updateNote(this.id(), dragging.id, { x: dragging.x, y: dragging.y });
      }
      this.dragging.set(null);
    }
    const linking = this.linking();
    if (linking && this.linkPressed) {
      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>('[data-note]')?.dataset['note'];
      if (target && target !== linking.from) this.finishLink(target);
      else if (!target) this.linking.set(null);
    }
    this.linkPressed = false;
    if (!this.linking() && !this.gesture.size) this.release();
  };

  protected handleWheel(event: WheelEvent): void {
    event.preventDefault();
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
    if (event.ctrlKey || event.metaKey) {
      const delta = Math.max(-60, Math.min(60, event.deltaY * unit));
      const point = this.toBoard(event.clientX, event.clientY);
      this.camera.zoomAt(Math.exp(-delta * 0.008), point.x, point.y);
    } else {
      this.camera.pan(-event.deltaX * unit, -event.deltaY * unit);
    }
  }

  protected handleShortcut(event: KeyboardEvent): void {
    if (this.writingId()) return;
    if (event.key === 'Escape') this.linking.set(null);
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.search()?.nativeElement.focus();
    }
  }

  protected updateQuery(value: string): void {
    this.query.set(value);
    this.lastMatch = -1;
  }

  protected nextMatch(): void {
    const found = this.found();
    if (!this.query().trim() || !found.length) return;
    this.lastMatch = (this.lastMatch + 1) % found.length;
    this.center(found[this.lastMatch]);
  }

  /** Tabbing can reach cards that are outside the visible area. */
  protected reveal(note: StudyNote): void {
    const box = this.board()?.nativeElement.getBoundingClientRect();
    const card = this.card(note.id)?.getBoundingClientRect();
    if (!box || !card || this.dragging()) return;
    const hidden =
      card.right < box.left + 60 ||
      card.left > box.right - 60 ||
      card.bottom < box.top + 60 ||
      card.top > box.bottom - 60;
    if (hidden) this.center(note);
  }

  protected zoomStep(factor: number): void {
    const board = this.board()?.nativeElement;
    if (board) this.camera.zoomAt(factor, board.clientWidth / 2, board.clientHeight / 2);
  }

  protected fit(): void {
    const view = this.fitView();
    if (view) this.camera.glide(view);
  }

  /** Lays the cards out in balanced columns, keeping their reading order. */
  protected organize(): void {
    const notes = [...(this.canvas()?.notes ?? [])].sort((a, b) => a.x + a.y - (b.x + b.y));
    if (notes.length < 2) return;
    const columns = Math.ceil(Math.sqrt(notes.length * 1.3));
    const heights = Array.from({ length: columns }, (_, column) => (column % 2) * 60);
    const positions = new Map<string, Point>();
    for (const note of notes) {
      const column = heights.indexOf(Math.min(...heights));
      positions.set(note.id, { x: column * (NOTE_WIDTH + GAP), y: heights[column] });
      heights[column] += this.heightOf(note.id) + GAP;
    }
    this.settling.set(true);
    clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => this.settling.set(false), 600);
    this.store.moveNotes(this.id(), positions);
    this.fit();
  }

  /** On small screens the whole canvas would be unreadable, so it opens on the first card. */
  private openingView(): View | null {
    const view = this.fitView();
    const first = this.canvas()?.notes[0];
    if (!view || !first || view.zoom >= 0.45) return view;
    const zoom = 0.85;
    return { zoom, x: 24 - first.x * zoom, y: 130 - first.y * zoom };
  }

  private fitView(): View | null {
    const board = this.board()?.nativeElement;
    const notes = this.canvas()?.notes ?? [];
    if (!board) return null;
    const { clientWidth: width, clientHeight: height } = board;
    if (!notes.length || !width || !height) return { x: width / 2, y: height / 2, zoom: 1 };
    const left = Math.min(...notes.map((note) => note.x));
    const top = Math.min(...notes.map((note) => note.y));
    const right = Math.max(...notes.map((note) => note.x)) + NOTE_WIDTH;
    const bottom = Math.max(...notes.map((note) => note.y + this.heightOf(note.id)));
    const margin = { x: Math.min(80, width * 0.06), y: 110 };
    const zoom = clampZoom(
      Math.min(
        1.15,
        (width - margin.x * 2) / (right - left),
        (height - margin.y * 2) / (bottom - top),
      ),
    );
    return {
      zoom,
      x: (width - (left + right) * zoom) / 2,
      y: (height - (top + bottom) * zoom) / 2,
    };
  }

  private startLink(note: StudyNote): void {
    this.linking.set({ from: note.id, ...this.pin(note) });
    this.track();
  }

  private finishLink(target: string): void {
    const linking = this.linking();
    this.linking.set(null);
    if (linking) this.store.connect(this.id(), linking.from, target);
  }

  private pin(point: Point): Point {
    return { x: point.x + NOTE_WIDTH / 2, y: point.y };
  }

  private center(note: StudyNote): void {
    const board = this.board()?.nativeElement;
    if (!board) return;
    const zoom = Math.max(this.camera.view.zoom, 0.8);
    this.camera.glide({
      zoom,
      x: board.clientWidth / 2 - (note.x + NOTE_WIDTH / 2) * zoom,
      y: board.clientHeight / 2 - (note.y + this.heightOf(note.id) / 2) * zoom,
    });
  }

  /** Written straight to the DOM: moving around never re-renders the cards. */
  private applyView({ x, y, zoom }: View, moving: boolean): void {
    const world = this.world()?.nativeElement;
    const stars = this.stars()?.nativeElement;
    if (!world || !stars) return;
    world.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
    // Promoted only in motion, so text is redrawn sharp once the camera rests.
    world.style.willChange = moving ? 'transform' : '';
    const wrap = (value: number) => (((value * 0.35) % STAR_TILE) + STAR_TILE) % STAR_TILE;
    stars.style.transform = `translate3d(${wrap(x)}px, ${wrap(y)}px, 0)`;
    world.style.setProperty('--unzoom', String(Math.min(MAX_UNZOOM, Math.max(1, 1 / zoom))));
    if (this.openTools?.matches(':popover-open')) this.placeTools(this.openTools);
    this.zoomLabel.set(Math.round(zoom * 100));
  }

  private toBoard(clientX: number, clientY: number): Point {
    const box = this.board()?.nativeElement.getBoundingClientRect();
    return { x: clientX - (box?.left ?? 0), y: clientY - (box?.top ?? 0) };
  }

  private toWorld(clientX: number, clientY: number): Point {
    const point = this.toBoard(clientX, clientY);
    const { x, y, zoom } = this.camera.view;
    return { x: (point.x - x) / zoom, y: (point.y - y) / zoom };
  }

  private onBackground(event: Event): boolean {
    return !(event.target as Element).closest('[data-note], [data-chrome]');
  }

  private card(id: string): HTMLElement | null {
    return this.board()?.nativeElement.querySelector(`[data-note="${CSS.escape(id)}"]`) ?? null;
  }

  private heightOf(id: string): number {
    return this.card(id)?.offsetHeight ?? DEFAULT_HEIGHT;
  }

  private measureCards(): void {
    this.heights.set(
      new Map(
        this.cards().map(({ nativeElement }) => [
          nativeElement.dataset['note'] ?? '',
          nativeElement.offsetHeight,
        ]),
      ),
    );
  }
}
