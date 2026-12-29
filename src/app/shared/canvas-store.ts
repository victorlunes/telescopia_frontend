import { Injectable, computed, signal } from '@angular/core';
import { COVER_COLORS, NOTE_COLORS, NoteColor, NoteLink, StudyCanvas, StudyNote } from './models';

const STORAGE_KEY = 'telescopia-canvases';
const TOAST_MS = 7000;
const SAVE_DELAY_MS = 350;

/** Samples from earlier versions, matched by id and text length so edited ones are kept. */
const RETIRED_SAMPLES: Record<string, number> = {
  'java-spring': 531,
  'collections-streams': 354,
  'http-rest': 280,
  'jpa-sql': 409,
  testes: 232,
};

function isRetiredSample({ id, title, notes }: StudyCanvas): boolean {
  const text = [title, ...notes.flatMap((note) => [note.title, note.subject, note.body])].join('');
  return RETIRED_SAMPLES[id] === text.length;
}

type CanvasDetails = Pick<StudyCanvas, 'title' | 'area' | 'color'>;

interface Toast {
  message: string;
  undo: () => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function hasStrings(value: Record<string, unknown>, ...keys: string[]): boolean {
  return keys.every((key) => typeof value[key] === 'string');
}

function isNote(value: unknown): value is StudyNote {
  return (
    isRecord(value) &&
    hasStrings(value, 'id', 'title', 'body', 'subject') &&
    NOTE_COLORS.includes(value['color'] as NoteColor) &&
    ['string', 'undefined'].includes(typeof value['content']) &&
    Number.isFinite(value['x']) &&
    Number.isFinite(value['y'])
  );
}

function isCanvas(value: unknown): value is StudyCanvas {
  return (
    isRecord(value) &&
    hasStrings(value, 'id', 'title', 'area') &&
    COVER_COLORS.includes(value['color'] as StudyCanvas['color']) &&
    typeof value['pinned'] === 'boolean' &&
    Number.isFinite(value['updatedAt']) &&
    Array.isArray(value['notes']) &&
    value['notes'].every(isNote) &&
    Array.isArray(value['links']) &&
    value['links'].every((link) => isRecord(link) && hasStrings(link, 'id', 'from', 'to'))
  );
}

@Injectable({ providedIn: 'root' })
export class CanvasStore {
  private key = STORAGE_KEY;
  readonly warning = signal('');
  private readonly saving = signal(false);
  readonly status = computed(
    () => this.warning() || (this.saving() ? 'Salvando…' : 'Salvo neste navegador'),
  );
  readonly toast = signal<Toast | null>(null);
  private readonly state = signal<StudyCanvas[]>(this.load());
  readonly canvases = this.state.asReadonly();
  readonly noteCount = computed(() =>
    this.state().reduce((total, canvas) => total + canvas.notes.length, 0),
  );
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const flush = () => this.flush();
    addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flush);
  }

  /** Switches to the canvases of an account. Null is the space without an account. */
  open(owner: string | null): void {
    this.flush();
    this.dismissToast();
    this.key = owner ? `${STORAGE_KEY}:${owner}` : STORAGE_KEY;
    this.warning.set('');
    if (owner) this.adopt();
    this.state.set(this.load());
  }

  /** Canvases made before accounts existed go to the first account opened. */
  private adopt(): void {
    try {
      const loose = localStorage.getItem(STORAGE_KEY);
      if (loose === null || localStorage.getItem(this.key) !== null) return;
      localStorage.setItem(this.key, loose);
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // They stay where they are and can be adopted next time.
    }
  }

  /** Saves right away whatever is still waiting. */
  flush(): void {
    if (this.saving()) this.persist();
  }

  find(id: string): StudyCanvas | undefined {
    return this.state().find((canvas) => canvas.id === id);
  }

  create(details: CanvasDetails): string {
    const id = crypto.randomUUID();
    this.commit([
      { ...details, id, pinned: false, updatedAt: Date.now(), notes: [], links: [] },
      ...this.state(),
    ]);
    return id;
  }

  updateDetails(id: string, details: Partial<CanvasDetails>): void {
    this.patch(id, (canvas) => ({ ...canvas, ...details }));
  }

  togglePin(id: string): void {
    this.commit(
      this.state().map((canvas) =>
        canvas.id === id ? { ...canvas, pinned: !canvas.pinned } : canvas,
      ),
    );
  }

  duplicate(id: string): void {
    const source = this.find(id);
    if (!source) return;
    const copy: StudyCanvas = {
      ...source,
      id: crypto.randomUUID(),
      title: `${source.title} (cópia)`,
      pinned: false,
      updatedAt: Date.now(),
    };
    this.commit([copy, ...this.state()]);
  }

  remove(id: string): void {
    const canvas = this.find(id);
    if (!canvas) return;
    this.commit(this.state().filter((item) => item.id !== id));
    this.notify(`“${canvas.title}” foi excluído`, () => this.commit([canvas, ...this.state()]));
  }

  addNote(canvasId: string, x: number, y: number): string {
    const note: StudyNote = {
      id: crypto.randomUUID(),
      title: '',
      body: '',
      subject: '',
      color: 'papel',
      x,
      y,
    };
    this.patch(canvasId, (canvas) => ({ ...canvas, notes: [...canvas.notes, note] }));
    return note.id;
  }

  updateNote(canvasId: string, noteId: string, changes: Partial<StudyNote>): void {
    this.patch(canvasId, (canvas) => ({
      ...canvas,
      notes: canvas.notes.map((note) => (note.id === noteId ? { ...note, ...changes } : note)),
    }));
  }

  removeNote(canvasId: string, noteId: string): void {
    const canvas = this.find(canvasId);
    const note = canvas?.notes.find((item) => item.id === noteId);
    if (!canvas || !note) return;
    const lost = canvas.links.filter((link) => link.from === noteId || link.to === noteId);
    this.patch(canvasId, (current) => ({
      ...current,
      notes: current.notes.filter((item) => item.id !== noteId),
      links: current.links.filter((link) => !lost.includes(link)),
    }));
    this.notify('Cartão excluído', () =>
      this.patch(canvasId, (current) => {
        const notes = [...current.notes, note];
        const alive = new Set(notes.map((item) => item.id));
        const restored = lost.filter((link) => alive.has(link.from) && alive.has(link.to));
        return { ...current, notes, links: [...current.links, ...restored] };
      }),
    );
  }

  moveNotes(canvasId: string, positions: Map<string, { x: number; y: number }>): void {
    const before = new Map(this.find(canvasId)?.notes.map(({ id, x, y }) => [id, { x, y }]));
    const apply = (target: Map<string, { x: number; y: number }>) =>
      this.patch(canvasId, (canvas) => ({
        ...canvas,
        notes: canvas.notes.map((note) => ({ ...note, ...target.get(note.id) })),
      }));
    apply(positions);
    this.notify('Cartões organizados', () => apply(before));
  }

  connect(canvasId: string, from: string, to: string): void {
    if (from === to) return;
    this.patch(canvasId, (canvas) => {
      const exists = canvas.links.some(
        (link) => (link.from === from && link.to === to) || (link.from === to && link.to === from),
      );
      if (exists) return canvas;
      return { ...canvas, links: [...canvas.links, { id: crypto.randomUUID(), from, to }] };
    });
  }

  disconnect(canvasId: string, link: NoteLink): void {
    this.patch(canvasId, (canvas) => ({
      ...canvas,
      links: canvas.links.filter((item) => item.id !== link.id),
    }));
    this.notify('Conexão removida', () => this.connect(canvasId, link.from, link.to));
  }

  /** Drops a card that was opened and left without any text. */
  discardIfEmpty(canvasId: string, noteId: string): void {
    const note = this.find(canvasId)?.notes.find((item) => item.id === noteId);
    if (!note || `${note.title}${note.body}${note.subject}`.trim()) return;
    this.patch(canvasId, (canvas) => ({
      ...canvas,
      notes: canvas.notes.filter((item) => item.id !== noteId),
      links: canvas.links.filter((link) => link.from !== noteId && link.to !== noteId),
    }));
  }

  undo(): void {
    const toast = this.toast();
    this.dismissToast();
    toast?.undo();
  }

  dismissToast(): void {
    clearTimeout(this.toastTimer);
    this.toast.set(null);
  }

  private notify(message: string, undo: () => void): void {
    clearTimeout(this.toastTimer);
    this.toast.set({ message, undo });
    this.toastTimer = setTimeout(() => this.toast.set(null), TOAST_MS);
  }

  private patch(id: string, change: (canvas: StudyCanvas) => StudyCanvas): void {
    this.state.update((canvases) =>
      canvases.map((canvas) =>
        canvas.id === id ? { ...change(canvas), updatedAt: Date.now() } : canvas,
      ),
    );
    this.scheduleSave();
  }

  private commit(canvases: StudyCanvas[]): void {
    this.state.set(canvases);
    this.persist();
  }

  /** Long texts are saved once typing pauses, not on every key. */
  private scheduleSave(): void {
    this.saving.set(true);
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.persist(), SAVE_DELAY_MS);
  }

  private persist(): void {
    clearTimeout(this.saveTimer);
    this.saving.set(false);
    try {
      localStorage.setItem(this.key, JSON.stringify(this.state()));
      this.warning.set('');
    } catch {
      this.warning.set('Não foi possível salvar neste navegador');
    }
  }

  private load(): StudyCanvas[] {
    try {
      const saved = localStorage.getItem(this.key);
      if (!saved) return [];
      const parsed: unknown = this.parse(saved);
      if (Array.isArray(parsed) && parsed.every(isCanvas)) {
        return parsed.filter((canvas) => !isRetiredSample(canvas));
      }
      // Keeps the unreadable data recoverable, since the next save overwrites the main key.
      localStorage.setItem(`${this.key}-backup`, saved);
      this.warning.set('Os dados salvos não puderam ser lidos; guardamos uma cópia');
    } catch {
      this.warning.set('Não foi possível ler os dados deste navegador');
    }
    return [];
  }

  private parse(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      return undefined;
    }
  }
}
