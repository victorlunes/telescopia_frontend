import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Appearance } from '../shared/appearance';
import { Auth, Goal, SUBJECT_OPTIONS } from '../shared/auth';
import { CanvasDialog, CanvasForm } from '../shared/canvas-dialog';
import { CanvasPreview } from '../shared/canvas-preview';
import { CanvasStore } from '../shared/canvas-store';
import { StudyCanvas, matches } from '../shared/models';
import { Guide, GuideStep } from '../shared/guide';
import { SkyJourney } from './sky-journey';

type Sort = 'recentes' | 'nome' | 'cartoes';
type View = 'capas' | 'lista';

const PURPOSES: Record<Goal, string> = {
  prova: 'Transforme o edital em mapas: um cartão para cada tema, tudo ligado e fácil de revisar.',
  faculdade: 'Junte o que você estuda em mapas e veja como os assuntos se conectam.',
  carreira: 'Organize o que você aprende para o trabalho e encontre tudo quando precisar.',
  curiosidade:
    'Siga a sua curiosidade: escreva em cartões, ligue as ideias e veja aonde elas levam.',
  outros: 'Organize o que você aprende em mapas e encontre suas ideias quando precisar.',
};

const VIEW_KEY = 'telescopia-view';

const comparators: Record<Sort, (a: StudyCanvas, b: StudyCanvas) => number> = {
  recentes: (a, b) => b.updatedAt - a.updatedAt,
  nome: (a, b) => a.title.localeCompare(b.title, 'pt-BR'),
  cartoes: (a, b) => b.notes.length - a.notes.length,
};

@Component({
  selector: 'app-library',
  imports: [CanvasDialog, CanvasPreview, Guide, NgTemplateOutlet, RouterLink, SkyJourney],
  host: {
    '(document:click)': 'menuId.set(null)',
    '(document:keydown.escape)': 'menuId.set(null)',
    '(document:keydown)': 'focusSearch($event)',
  },
  templateUrl: './library.html',
  styleUrl: './library.css',
})
export class Library {
  protected readonly store = inject(CanvasStore);
  protected readonly auth = inject(Auth);
  protected readonly appearance = inject(Appearance);
  private readonly router = inject(Router);
  private readonly dialog = viewChild.required(CanvasDialog);
  private readonly search = viewChild<ElementRef<HTMLInputElement>>('search');
  private readonly guide = viewChild.required(Guide);
  private editingId: string | null = null;

  protected readonly query = signal('');
  protected readonly area = signal<string | null>(null);
  protected readonly sort = signal<Sort>('recentes');
  protected readonly view = signal<View>(this.savedView());
  protected readonly menuId = signal<string | null>(null);
  protected readonly name = computed(() => this.auth.user()?.name ?? '');
  protected readonly subjects = computed(() =>
    (this.auth.user()?.profile?.subjects ?? []).map(
      (subject) => SUBJECT_OPTIONS.find(({ id }) => id === subject)?.label ?? subject,
    ),
  );
  protected readonly purpose = computed(() => {
    const goal = this.auth.user()?.profile?.goal;
    return goal
      ? PURPOSES[goal]
      : 'Seu espaço para estudar com mapas: escreva em cartões, ligue as ideias e veja o assunto inteiro de uma vez.';
  });
  protected readonly greeting = this.greet();

  protected readonly guideSteps: GuideStep[] = [
    {
      title: 'Boas-vindas à Telescopia',
      text: 'Aqui você estuda montando mapas. Cada assunto vira um canvas, um espaço livre onde você espalha cartões com as suas anotações e liga uma ideia à outra.',
    },
    {
      title: 'Comece por um assunto',
      text: 'Crie um canvas para cada coisa que você estuda. Dê um nome, uma área e uma cor de capa. Dá para mudar tudo depois.',
      target: 'novo',
    },
    {
      title: 'Role para olhar de perto',
      text: 'Ao rolar a página, o telescópio abre a visão do canvas em que você mexeu por último. Mais abaixo ficam todos os outros.',
      target: 'telescopio',
    },
    {
      title: 'Tudo fica com você',
      text: 'Suas anotações são salvas sozinhas, só neste navegador. Dentro do canvas, outro guia rápido mostra como escrever e conectar os cartões.',
    },
  ];

  protected readonly many = computed(() => this.store.canvases().length > 1);

  /** The canvas shown through the telescope: the last one touched. */
  protected readonly featured = computed(() =>
    this.store
      .canvases()
      .reduce<StudyCanvas | undefined>(
        (latest, canvas) => (!latest || canvas.updatedAt > latest.updatedAt ? canvas : latest),
        undefined,
      ),
  );

  protected readonly areas = computed(() => {
    const counts = new Map<string, number>();
    for (const { area } of this.store.canvases()) counts.set(area, (counts.get(area) ?? 0) + 1);
    return [...counts]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  });

  /** Falls back to every area when the selected one no longer has canvases. */
  protected readonly activeArea = computed(() =>
    this.areas().some(({ name }) => name === this.area()) ? this.area() : null,
  );

  protected readonly visible = computed(() =>
    this.store
      .canvases()
      .filter(
        (canvas) =>
          !this.many() ||
          ((!this.activeArea() || canvas.area === this.activeArea()) &&
            matches(
              this.query(),
              canvas.title,
              canvas.area,
              ...canvas.notes.flatMap((note) => [note.title, note.body, note.subject]),
            )),
      )
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || comparators[this.sort()](a, b)),
  );

  protected showGuide(): void {
    scrollTo({ top: 0, behavior: 'instant' });
    this.guide().start();
  }

  protected setView(view: View): void {
    this.view.set(view);
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      // The preference simply won't be remembered.
    }
  }

  protected clearFilters(): void {
    this.query.set('');
    this.area.set(null);
  }

  protected toggleMenu(event: Event, id: string): void {
    event.stopPropagation();
    this.menuId.update((current) => (current === id ? null : id));
  }

  protected signOut(): void {
    this.store.flush();
    this.auth.signOut();
    void this.router.navigate(['/entrar']);
  }

  protected startWith(subject: string): void {
    const id = this.store.create({ title: subject, area: subject, color: 'cobalto' });
    void this.router.navigate(['/canvas', id]);
  }

  protected openDialog(canvas?: StudyCanvas): void {
    this.editingId = canvas?.id ?? null;
    this.dialog().open(
      [...new Set([...this.areas().map(({ name }) => name), ...this.subjects()])],
      canvas,
    );
  }

  protected saveDialog(form: CanvasForm): void {
    if (this.editingId) this.store.updateDetails(this.editingId, form);
    else void this.router.navigate(['/canvas', this.store.create(form)]);
  }

  protected focusSearch(event: KeyboardEvent): void {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
    const search = this.search()?.nativeElement;
    if (!search) return;
    event.preventDefault();
    search.focus();
  }

  protected cards(count: number): string {
    return count === 1 ? '1 cartão' : `${count} cartões`;
  }

  protected edited(timestamp: number): string {
    const minutes = Math.round((Date.now() - timestamp) / 60000);
    if (minutes < 1) return 'agora mesmo';
    const format = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
    if (minutes < 60) return format.format(-minutes, 'minute');
    if (minutes < 1440) return format.format(-Math.round(minutes / 60), 'hour');
    return format.format(-Math.round(minutes / 1440), 'day');
  }

  protected shortDate(timestamp: number): string {
    return new Date(timestamp)
      .toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
      .replace('/', '.');
  }

  private greet(): string {
    const hour = new Date().getHours();
    if (hour < 5 || hour >= 18) return 'Boa noite';
    return hour < 12 ? 'Bom dia' : 'Boa tarde';
  }

  private savedView(): View {
    try {
      return localStorage.getItem(VIEW_KEY) === 'lista' ? 'lista' : 'capas';
    } catch {
      return 'capas';
    }
  }
}
