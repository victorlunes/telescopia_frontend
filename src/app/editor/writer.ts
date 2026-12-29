import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Editor as TextEditor, JSONContent } from '@tiptap/core';
import { TableKit } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import { Fragment, ResolvedPos, Slice } from '@tiptap/pm/model';
import StarterKit from '@tiptap/starter-kit';
import { Appearance, PAPERS, Paper } from '../shared/appearance';
import { CanvasStore } from '../shared/canvas-store';
import { StudyCanvas, StudyNote, countWords } from '../shared/models';
import { markdownSlice } from './markdown-paste';

interface Format {
  label: string;
  keys?: string;
  /** Either a letter drawn as text or the path of an icon. */
  glyph?: string;
  icon?: string;
  /** Starts a new visual group. */
  group?: boolean;
  isActive: (editor: TextEditor) => boolean;
  apply: (editor: TextEditor) => void;
}

const PAPER_NAMES: Record<Paper, string> = {
  amarelado: 'Amarelado',
  branco: 'Branco',
  preto: 'Preto',
};

const COMMIT_DELAY_MS = 250;
const COMMAND_KEY = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl+';

const FORMATS: Format[] = [
  {
    label: 'Título',
    glyph: 'T',
    isActive: (editor) => editor.isActive('heading', { level: 2 }),
    apply: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    label: 'Negrito',
    keys: 'B',
    glyph: 'N',
    group: true,
    isActive: (editor) => editor.isActive('bold'),
    apply: (editor) => editor.chain().focus().toggleBold().run(),
  },
  {
    label: 'Itálico',
    keys: 'I',
    glyph: 'I',
    isActive: (editor) => editor.isActive('italic'),
    apply: (editor) => editor.chain().focus().toggleItalic().run(),
  },
  {
    label: 'Sublinhado',
    keys: 'U',
    glyph: 'S',
    isActive: (editor) => editor.isActive('underline'),
    apply: (editor) => editor.chain().focus().toggleUnderline().run(),
  },
  {
    label: 'Riscado',
    glyph: 'R',
    isActive: (editor) => editor.isActive('strike'),
    apply: (editor) => editor.chain().focus().toggleStrike().run(),
  },
  {
    label: 'Lista',
    icon: 'M8 5.5h9M8 10h9M8 14.5h9M3.5 5.5h.01M3.5 10h.01M3.5 14.5h.01',
    group: true,
    isActive: (editor) => editor.isActive('bulletList'),
    apply: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    label: 'Lista numerada',
    icon: 'M9 5.5h8M9 10h8M9 14.5h8M3 4.2l1.3-.7v4M2.9 12.3c.4-1 2.3-1 2.3.3 0 1-2.3 1.7-2.3 3h2.5',
    isActive: (editor) => editor.isActive('orderedList'),
    apply: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    label: 'Citação',
    icon: 'M3.5 4v12M8 6h9M8 10h9M8 14h6',
    isActive: (editor) => editor.isActive('blockquote'),
    apply: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
  {
    label: 'Código na linha',
    keys: 'E',
    icon: 'm7 6-4 4 4 4M13 6l4 4-4 4',
    group: true,
    isActive: (editor) => editor.isActive('code'),
    apply: (editor) => editor.chain().focus().toggleCode().run(),
  },
  {
    label: 'Bloco de código',
    icon: 'M3 3.5h14v13H3zM8.5 7.5 6 10l2.5 2.5M11.5 7.5 14 10l-2.5 2.5',
    isActive: (editor) => editor.isActive('codeBlock'),
    apply: (editor) => editor.chain().focus().toggleCodeBlock().run(),
  },
];

/** Cards written before formatting existed only have plain text. */
function toDocument(note: StudyNote): string | JSONContent {
  if (note.content !== undefined) return note.content;
  return {
    type: 'doc',
    content: note.body.split('\n').map((line) => ({
      type: 'paragraph',
      content: line ? [{ type: 'text', text: line }] : [],
    })),
  };
}

function pastedText(text: string, context: ResolvedPos): Slice {
  const { schema } = context.doc.type;
  const paragraphs = text
    .split(/\r\n?|\n/)
    .map((line) =>
      schema.nodes['paragraph'].create(null, line ? schema.text(line, context.marks()) : undefined),
    );
  return Slice.maxOpen(Fragment.fromArray(paragraphs));
}

/** The inside of a card: a quiet full-screen page where the text is all that matters. */
@Component({
  selector: 'app-writer',
  host: { '(window:pagehide)': 'commit(true)' },
  templateUrl: './writer.html',
  styleUrl: './writer.css',
})
export class Writer {
  readonly canvas = input.required<StudyCanvas>();
  readonly note = input.required<StudyNote>();
  /** Where the card sits on screen, so the page can grow out of it. */
  readonly origin = input<DOMRect | null>(null);
  readonly closed = output<void>();
  readonly visited = output<string>();

  protected readonly store = inject(CanvasStore);
  protected readonly appearance = inject(Appearance);
  protected readonly papers = PAPERS;
  protected readonly paperNames = PAPER_NAMES;
  protected readonly formats = FORMATS;
  protected readonly active = signal<boolean[]>([]);
  protected readonly choosingPaper = signal(false);
  /** Everything around the text fades while typing and returns with the mouse. */
  protected readonly typing = signal(false);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly title = viewChild.required<ElementRef<HTMLInputElement>>('title');
  private readonly page = viewChild.required<ElementRef<HTMLElement>>('page');
  private readonly ready = signal<TextEditor | null>(null);
  private loadedId = '';
  private commitTimer: ReturnType<typeof setTimeout> | undefined;
  private closing = false;

  protected readonly words = computed(() => countWords(this.note().body));
  protected readonly neighbours = computed(() => {
    const { id } = this.note();
    const ids = this.canvas().links.flatMap((link) =>
      link.from === id ? [link.to] : link.to === id ? [link.from] : [],
    );
    return this.canvas().notes.filter((note) => ids.includes(note.id));
  });

  constructor() {
    afterNextRender(() => {
      this.loadedId = this.note().id;
      const editor = new TextEditor({
        element: this.page().nativeElement,
        extensions: [
          StarterKit.configure({
            heading: { levels: [1, 2, 3, 4, 5, 6] },
            codeBlock: { enableTabIndentation: true, tabSize: 4 },
          }),
          TableKit.configure({ table: { renderWrapper: true } }),
          Placeholder.configure({ placeholder: 'Comece a escrever…' }),
        ],
        content: toDocument(this.note()),
        parseOptions: { preserveWhitespace: 'full' },
        editorProps: {
          attributes: {
            class: 'writing',
            role: 'textbox',
            'aria-multiline': 'true',
            'aria-label': 'Conteúdo do cartão',
          },
          clipboardTextParser: (text, context) => pastedText(text, context),
          handlePaste: (view, event) => {
            const { $from, $to } = view.state.selection;
            if ($from.parent.type.spec.code || $to.parent.type.spec.code) return false;
            const html = event.clipboardData?.getData('text/html') ?? '';
            if (/<(?:pre|strong|em|a|ul|ol|blockquote|table|h[1-6])(?:\s|>)/i.test(html))
              return false;
            const text = event.clipboardData?.getData('text/plain');
            const slice = text && markdownSlice(text, $from);
            if (!slice) return false;
            view.dispatch(view.state.tr.replaceSelection(slice).scrollIntoView());
            return true;
          },
        },
        onUpdate: () => {
          this.typing.set(true);
          clearTimeout(this.commitTimer);
          this.commitTimer = setTimeout(() => this.commit(), COMMIT_DELAY_MS);
        },
        onTransaction: ({ editor: current }) =>
          this.active.set(FORMATS.map((format) => format.isActive(current))),
      });
      this.ready.set(editor);
      this.dialog().nativeElement.showModal();
      if (this.note().title) this.placeCursor('end');
      else this.title().nativeElement.focus({ preventScroll: true });
      this.animate(false);
    });

    effect(() => {
      const { id } = this.note();
      const editor = this.ready();
      if (!editor || id === this.loadedId) return;
      untracked(() => {
        this.loadedId = id;
        editor.commands.setContent(toDocument(this.note()), {
          emitUpdate: false,
          parseOptions: { preserveWhitespace: 'full' },
        });
        this.placeCursor('start');
      });
    });

    inject(DestroyRef).onDestroy(() => {
      this.commit(true);
      this.ready()?.destroy();
    });
  }

  protected change(changes: Partial<StudyNote>): void {
    this.store.updateNote(this.canvas().id, this.note().id, changes);
  }

  protected hint({ label, keys }: Format): string {
    return keys ? `${label} (${COMMAND_KEY}${keys})` : label;
  }

  protected format(format: Format): void {
    const editor = this.ready();
    if (editor) format.apply(editor);
  }

  protected focusText(): void {
    this.placeCursor('start');
  }

  /** Focuses at once; Tiptap's own focus waits a frame and would lose fast keystrokes. */
  private placeCursor(position: 'start' | 'end'): void {
    const editor = this.ready();
    if (!editor) return;
    editor.view.focus();
    editor.commands.focus(position);
  }

  /** The editor swallows Escape before the dialog sees it, so it is handled here. */
  protected escape(event: Event): void {
    event.preventDefault();
    if (this.choosingPaper()) this.choosingPaper.set(false);
    else void this.close();
  }

  /** The blank area below the text also belongs to the page. */
  protected pressPage(event: MouseEvent): void {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    this.placeCursor('end');
  }

  protected visit(id: string): void {
    this.commit();
    this.visited.emit(id);
  }

  /** Writes pending text to the store; long texts are serialized only when typing pauses. */
  protected commit(now = false): void {
    const editor = this.ready();
    if (this.commitTimer !== undefined && editor) {
      clearTimeout(this.commitTimer);
      this.commitTimer = undefined;
      this.store.updateNote(this.canvas().id, this.loadedId, {
        content: editor.getHTML(),
        body: editor.getText({ blockSeparator: '\n' }),
      });
    }
    if (now) this.store.flush();
  }

  protected async close(): Promise<void> {
    if (this.closing) return;
    this.closing = true;
    this.commit(true);
    await this.animate(true)?.finished.catch(() => undefined);
    this.dialog().nativeElement.close();
    this.closed.emit();
  }

  private animate(reverse: boolean): Animation | undefined {
    const box = this.origin();
    if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const card = `inset(${box.top}px ${innerWidth - box.right}px ${innerHeight - box.bottom}px ${box.left}px round 6px)`;
    return this.dialog().nativeElement.animate(
      { clipPath: [card, 'inset(0px 0px 0px 0px round 0px)'] },
      {
        duration: reverse ? 240 : 380,
        easing: 'cubic-bezier(0.3, 0.8, 0.2, 1)',
        direction: reverse ? 'reverse' : 'normal',
        fill: 'both',
      },
    );
  }
}
