import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { Appearance, Theme } from '../shared/appearance';
import { Auth, Goal, Sex, TEST_CODE } from '../shared/auth';
import { emailProblem } from '../shared/email';
import { Mascot } from '../shared/mascot';
import { PASSWORD_RULES, isStrong } from '../shared/password';
import { ThemeToggle } from '../shared/theme-toggle';
import { ActionButton, Phase } from './action-button';
import { Backdrop } from './backdrop';
import { TextField } from './text-field';

type Mode = 'entrar' | 'criar';
type Step = Mode | 'esqueci' | 'codigo' | 'nova-senha' | 'sexo' | 'objetivo' | 'assuntos' | 'tema';
type Field = 'nome' | 'email' | 'senha' | 'codigo' | 'geral';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;
const DONE_MS = 700;
const LEAVE_MS = 470;
const ARRIVE_MS = 650;
const SIGN_UP: Step[] = ['criar', 'codigo', 'sexo', 'objetivo', 'assuntos', 'tema'];

const ACTIONS: Record<Step, string> = {
  entrar: 'Entrar',
  criar: 'Continuar',
  esqueci: 'Receber código',
  codigo: 'Confirmar',
  'nova-senha': 'Salvar e entrar',
  sexo: 'Continuar',
  objetivo: 'Continuar',
  assuntos: 'Continuar',
  tema: 'Começar a estudar',
};

const FIRST_FIELD: Record<Step, string> = {
  entrar: 'email',
  criar: 'nome',
  esqueci: 'email',
  codigo: 'codigo',
  'nova-senha': 'senha',
  sexo: 'login-heading',
  objetivo: 'login-heading',
  assuntos: 'login-heading',
  tema: 'login-heading',
};

@Component({
  selector: 'app-login',
  imports: [ActionButton, Backdrop, Mascot, NgTemplateOutlet, TextField, ThemeToggle],
  host: { class: 'block' },
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  /** Page to return to, filled from the query string. */
  readonly voltar = input<string>();
  protected readonly appearance = inject(Appearance);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly mascot = viewChild.required(Mascot);
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');

  protected readonly testCode = TEST_CODE;
  protected readonly cells = Array.from({ length: CODE_LENGTH }, (_, index) => index);
  protected readonly sexes: { id: Sex; label: string }[] = [
    { id: 'feminino', label: 'Feminino' },
    { id: 'masculino', label: 'Masculino' },
    { id: 'outro', label: 'Outro' },
    { id: 'nao-informado', label: 'Prefiro não dizer' },
  ];
  protected readonly goals: { id: Goal; label: string }[] = [
    { id: 'prova', label: 'Passar em uma prova ou concurso' },
    { id: 'faculdade', label: 'Ir bem na escola ou na faculdade' },
    { id: 'carreira', label: 'Crescer na carreira' },
    { id: 'curiosidade', label: 'Aprender por gosto' },
  ];
  protected readonly themes: { id: Theme | null; label: string }[] = [
    { id: 'claro', label: 'Claro' },
    { id: 'escuro', label: 'Escuro' },
    { id: null, label: 'Igual ao sistema' },
  ];
  protected readonly subjectOptions = signal([
    'Programação',
    'Java',
    'Banco de dados',
    'Inglês',
    'Matemática',
    'Ciências',
    'Direito',
    'Saúde',
    'Design',
    'Negócios',
  ]);

  protected readonly step = signal<Step>('entrar');
  protected readonly phase = signal<Phase>('pronto');
  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly remember = signal(true);
  protected readonly code = signal('');
  protected readonly sex = signal<Sex | null>(null);
  protected readonly goal = signal<Goal | null>(null);
  protected readonly subjects = signal<string[]>([]);
  protected readonly otherSubject = signal('');

  protected readonly errors = signal<Partial<Record<Field, string>>>({});
  protected readonly notice = signal('');
  /** The other option, offered when the e-mail does not fit the chosen one. */
  protected readonly suggestion = signal<Mode | null>(null);
  protected readonly shaking = signal(false);
  /** The telescope closes its eyes while a hidden password is being typed. */
  protected readonly shy = signal(false);
  protected readonly resendIn = signal(0);
  protected readonly recovering = signal(false);

  protected readonly action = computed(() => ACTIONS[this.step()]);
  protected readonly rules = computed(() =>
    PASSWORD_RULES.map(({ label, test }) => ({ label, met: test(this.password()) })),
  );
  protected readonly progress = computed(() => {
    const step = this.step();
    return this.isSignUp(step)
      ? { current: SIGN_UP.indexOf(step) + 1, total: SIGN_UP.length }
      : null;
  });
  /** Which sky the camera points at: the sign-up happens in the lower one. */
  protected readonly lower = signal(false);
  private travelling = false;
  private countdown: ReturnType<typeof setInterval> | undefined;
  private alive = true;

  constructor() {
    // An account that left before answering the questions continues from them.
    if (this.auth.user()) {
      this.step.set('sexo');
      this.lower.set(true);
    }
    // The telescope follows what is being typed.
    effect(() => {
      const share =
        this.step() === 'codigo' ? this.code().length / CODE_LENGTH : this.email().length / 26;
      this.mascot().aim(this.phase() === 'pronto' ? -46 + Math.min(1, share) * 26 : 0);
    });
    this.focus(FIRST_FIELD[this.step()]);
    inject(DestroyRef).onDestroy(() => {
      this.alive = false;
      clearInterval(this.countdown);
    });
  }

  protected choose(mode: Mode): void {
    if (this.busy() || mode === this.step()) return;
    this.goTo(mode, mode === 'entrar' && this.email() ? 'senha' : undefined);
  }

  protected open(step: Step): void {
    if (!this.busy()) this.goTo(step);
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.busy()) return;
    this.clearMessages();
    switch (this.step()) {
      case 'entrar':
        return void this.signIn();
      case 'criar':
        return void this.signUp();
      case 'esqueci':
        return void this.requestReset();
      case 'codigo':
        return void this.confirmCode();
      case 'nova-senha':
        return void this.resetPassword();
      case 'sexo':
        if (this.sex()) this.goTo('objetivo');
        else this.reject({ geral: 'Escolha uma das opções' });
        return;
      case 'objetivo':
        if (this.goal()) this.goTo('assuntos');
        else this.reject({ geral: 'Escolha uma opção ou pule esta pergunta' });
        return;
      case 'assuntos':
        this.addSubject();
        if (this.subjects().length) this.goTo('tema');
        else this.reject({ geral: 'Escolha um assunto ou pule esta pergunta' });
        return;
      case 'tema':
        return void this.finish();
    }
  }

  protected typeCode(field: HTMLInputElement): void {
    const code = field.value.replace(/\D/g, '').slice(0, CODE_LENGTH);
    field.value = code;
    this.code.set(code);
    this.clearMessages();
    if (code.length === CODE_LENGTH && this.phase() === 'pronto') void this.confirmCode();
  }

  protected toggleSubject(subject: string): void {
    this.clearMessages();
    this.subjects.update((subjects) =>
      subjects.includes(subject)
        ? subjects.filter((item) => item !== subject)
        : [...subjects, subject],
    );
  }

  protected addSubject(event?: Event): void {
    event?.preventDefault();
    const typed = this.otherSubject().trim();
    if (!typed) return;
    const known = this.subjectOptions().find(
      (option) => option.toLocaleLowerCase('pt-BR') === typed.toLocaleLowerCase('pt-BR'),
    );
    const subject = known ?? typed;
    if (!known) this.subjectOptions.update((options) => [...options, subject]);
    if (!this.subjects().includes(subject)) this.toggleSubject(subject);
    this.otherSubject.set('');
  }

  protected async resend(): Promise<void> {
    if (this.resendIn() || this.phase() !== 'pronto') return;
    this.clearMessages();
    if (!(await this.attempt(this.auth.resendCode()))) return;
    this.notice.set('Código reenviado');
    this.startCountdown();
    this.focus('codigo');
  }

  protected watchPassword(event: Event): void {
    this.shy.set((event.target as HTMLInputElement).type === 'password');
  }

  /** Checks the e-mail as soon as the user moves on to another field. */
  protected leaveField(event: FocusEvent): void {
    this.shy.set(false);
    const field = event.target as HTMLElement;
    // Only between fields: a message showing up mid-click would move the button being pressed.
    if (field.id !== 'email' || !(event.relatedTarget instanceof HTMLInputElement)) return;
    if (this.busy() || this.errors().email || !this.email().trim()) return;
    this.errors.update((errors) => ({ ...errors, email: this.emailError() }));
  }

  /** Editing a field clears only its own message. */
  protected clearError(field: Field): void {
    this.errors.update((errors) => ({ ...errors, [field]: '', geral: '' }));
    if (field === 'email') this.suggestion.set(null);
  }

  protected clearMessages(): void {
    this.errors.set({});
    this.notice.set('');
    this.suggestion.set(null);
  }

  private async signIn(): Promise<void> {
    const problems = {
      email: this.emailError(),
      senha: this.password() ? '' : 'Digite a sua senha',
    };
    if (this.reject(problems)) return;
    const result = await this.attempt(
      this.auth.signIn(this.email(), this.password(), this.remember()),
    );
    if (result === 'sem-conta') {
      this.reject({ email: 'Ainda não existe conta com esse e-mail.' });
      this.suggestion.set('criar');
    } else if (result === 'senha-errada') {
      this.password.set('');
      this.reject({ senha: 'Senha incorreta. Tente de novo ou crie outra' });
    } else if (result === 'ok') {
      await this.proceed();
    }
  }

  private async signUp(): Promise<void> {
    const problems = {
      nome: this.name().trim() ? '' : 'Digite o seu nome',
      email: this.emailError(),
      senha: this.passwordError(),
    };
    if (this.reject(problems)) return;
    const result = await this.attempt(this.auth.signUp(this.name(), this.email(), this.password()));
    if (result === 'ja-existe') {
      this.reject({ email: 'Você já tem conta com esse e-mail.' });
      this.suggestion.set('entrar');
    } else if (result) {
      await this.askCode(false);
    }
  }

  private async requestReset(): Promise<void> {
    if (this.reject({ email: this.emailError() })) return;
    const result = await this.attempt(this.auth.requestReset(this.email()));
    if (result === 'sem-conta') {
      this.reject({ email: 'Ainda não existe conta com esse e-mail.' });
      this.suggestion.set('criar');
    } else if (result) {
      await this.askCode(true);
    }
  }

  private async askCode(recovering: boolean): Promise<void> {
    if (!(await this.celebrate())) return;
    this.recovering.set(recovering);
    this.startCountdown();
    this.goTo('codigo');
  }

  private async confirmCode(): Promise<void> {
    if (this.code().length < CODE_LENGTH) {
      this.reject({ codigo: `O código tem ${CODE_LENGTH} números` });
      return;
    }
    const accepted = await this.attempt(this.auth.confirmCode(this.code()));
    if (accepted === undefined) return;
    if (!accepted) {
      this.code.set('');
      this.reject({ codigo: 'Esse código não confere. Tente de novo' });
      return;
    }
    if (await this.celebrate()) this.goTo(this.recovering() ? 'nova-senha' : 'sexo');
  }

  private async resetPassword(): Promise<void> {
    if (this.reject({ senha: this.passwordError() })) return;
    if (await this.attempt(this.auth.resetPassword(this.password()))) await this.proceed();
  }

  private async finish(): Promise<void> {
    const profile = { sex: this.sex(), goal: this.goal(), subjects: this.subjects() };
    if (await this.attempt(this.auth.saveProfile(profile))) await this.proceed();
  }

  /** Into the app, or to the questions when they were never answered. */
  private async proceed(): Promise<void> {
    if (!(await this.celebrate())) return;
    if (this.auth.ready()) this.enter();
    else this.goTo('sexo');
  }

  /** Runs a request with the loading state. Undefined when it failed or the page was left. */
  private async attempt<T>(request: Promise<T>): Promise<T | undefined> {
    this.phase.set('carregando');
    try {
      const result = await request;
      return this.alive ? result : undefined;
    } catch {
      this.reject({ geral: 'Algo deu errado. Tente de novo' });
      return undefined;
    } finally {
      this.phase.set('pronto');
    }
  }

  /** Shows the check mark for a moment. False when the page was left meanwhile. */
  private async celebrate(): Promise<boolean> {
    this.phase.set('feito');
    await new Promise((resolve) => setTimeout(resolve, DONE_MS));
    return this.alive;
  }

  private enter(): void {
    // The app opens through the telescope's lens.
    const lens = document.querySelector('app-login app-mascot')?.getBoundingClientRect();
    if (lens) {
      const root = document.documentElement.style;
      root.setProperty('--iris-x', `${lens.left + lens.width / 2}px`);
      root.setProperty('--iris-y', `${lens.top + lens.height * 0.08}px`);
    }
    void this.router.navigateByUrl(this.voltar() ?? '/', { replaceUrl: true });
  }

  private busy(): boolean {
    return this.travelling || this.phase() !== 'pronto';
  }

  private isSignUp(step: Step): boolean {
    return SIGN_UP.includes(step) && !(step === 'codigo' && this.recovering());
  }

  private goTo(step: Step, field = FIRST_FIELD[step]): void {
    const lower = this.isSignUp(step);
    if (lower === this.lower()) this.show(step, field);
    else void this.travel(lower, () => this.show(step, field));
  }

  private show(step: Step, field: string): void {
    this.code.set('');
    if (step !== 'codigo') this.password.set('');
    this.clearMessages();
    this.shy.set(false);
    this.step.set(step);
    this.phase.set('pronto');
    this.focus(field);
  }

  /** Moves the camera to the other sky; the form changes while it is out of sight. */
  private async travel(lower: boolean, change: () => void): Promise<void> {
    this.lower.set(lower);
    const stage = this.stage().nativeElement;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      change();
      return;
    }
    this.travelling = true;
    const away = Math.max(innerHeight, stage.offsetHeight) * (lower ? -1 : 1);
    const at = (y: number) => ({ transform: `translate3d(0, ${y}px, 0)` });
    const leaving = stage.animate([at(0), at(away)], {
      duration: LEAVE_MS,
      easing: 'cubic-bezier(0.6, 0, 0.9, 0.6)',
      fill: 'forwards',
    });
    await leaving.finished.catch(() => undefined);
    if (!this.alive) return;
    change();
    scrollTo({ top: 0, behavior: 'instant' });
    const arriving = stage.animate([at(-away), at(0)], {
      duration: ARRIVE_MS,
      easing: 'cubic-bezier(0.12, 0.6, 0.2, 1)',
    });
    leaving.cancel();
    await arriving.finished.catch(() => undefined);
    this.travelling = false;
  }

  /** Shows the given problems and focuses the first one. False when there are none. */
  private reject(problems: Partial<Record<Field, string>>): boolean {
    const found = Object.entries(problems).filter(([, message]) => message);
    if (!found.length) return false;
    this.errors.set(Object.fromEntries(found));
    this.shaking.set(true);
    if (found[0][0] !== 'geral') this.focus(found[0][0]);
    return true;
  }

  private emailError(): string {
    this.email.update((email) => email.trim());
    return emailProblem(this.email());
  }

  private passwordError(): string {
    if (!this.password()) return 'Crie uma senha';
    return isStrong(this.password()) ? '' : 'Falta cumprir os itens abaixo';
  }

  private focus(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus({ preventScroll: true }), {
      injector: this.injector,
    });
  }

  private startCountdown(): void {
    clearInterval(this.countdown);
    this.resendIn.set(RESEND_SECONDS);
    this.countdown = setInterval(() => {
      this.resendIn.update((seconds) => seconds - 1);
      if (!this.resendIn()) clearInterval(this.countdown);
    }, 1000);
  }
}
