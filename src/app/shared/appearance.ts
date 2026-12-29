import { ApplicationRef, Injectable, computed, inject, signal } from '@angular/core';

export type Theme = 'claro' | 'escuro';
export const PAPERS = ['amarelado', 'branco', 'preto'] as const;
export type Paper = (typeof PAPERS)[number];

const THEME_KEY = 'telescopia-tema';
const MOTION_KEY = 'telescopia-movimento';
const PAPER_KEY = 'telescopia-fundo-escrita';

function read<T extends string>(key: string, options: readonly T[]): T | null {
  try {
    return options.find((option) => option === localStorage.getItem(key)) ?? null;
  } catch {
    return null;
  }
}

function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The choice still applies until the page is closed.
  }
}

/** Until the user chooses, the app follows the system and the writing page follows the app. */
@Injectable({ providedIn: 'root' })
export class Appearance {
  private readonly app = inject(ApplicationRef);
  private readonly system = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
  private readonly systemDark = signal(this.system?.matches ?? false);
  private readonly chosenTheme = signal(read<Theme>(THEME_KEY, ['claro', 'escuro']));
  private readonly chosenPaper = signal(read(PAPER_KEY, PAPERS));

  private readonly stopped = signal(read(MOTION_KEY, ['parado']) !== null);

  /** Whether the user stopped the background animations. */
  readonly paused = this.stopped.asReadonly();

  /** Null while following the system. */
  readonly preference = this.chosenTheme.asReadonly();

  readonly theme = computed<Theme>(
    () => this.chosenTheme() ?? (this.systemDark() ? 'escuro' : 'claro'),
  );
  readonly paper = computed<Paper>(
    () => this.chosenPaper() ?? (this.theme() === 'escuro' ? 'preto' : 'amarelado'),
  );

  constructor() {
    this.paint();
    this.system?.addEventListener('change', ({ matches }) => {
      this.systemDark.set(matches);
      this.paint();
    });
  }

  toggleTheme(): void {
    this.chooseTheme(this.theme() === 'escuro' ? 'claro' : 'escuro');
  }

  chooseTheme(theme: Theme | null): void {
    remember(THEME_KEY, theme ?? '');
    const change = () => {
      this.chosenTheme.set(theme);
      this.paint();
      this.app.tick();
    };
    if (document.startViewTransition) document.startViewTransition(change);
    else change();
  }

  toggleMotion(): void {
    this.stopped.update((stopped) => !stopped);
    remember(MOTION_KEY, this.stopped() ? 'parado' : '');
    this.paint();
  }

  choosePaper(paper: Paper): void {
    remember(PAPER_KEY, paper);
    this.chosenPaper.set(paper);
  }

  /** index.html does the same with the theme before the first paint, to avoid a flash. */
  private paint(): void {
    const { dataset } = document.documentElement;
    dataset['tema'] = this.theme();
    dataset['movimento'] = this.stopped() ? 'parado' : 'livre';
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', this.theme() === 'escuro' ? '#0b1230' : '#7199d0');
  }
}
