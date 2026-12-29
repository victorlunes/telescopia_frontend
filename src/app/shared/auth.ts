import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { CanvasStore } from './canvas-store';
import { hashPassword } from './password';

export type Goal = 'prova' | 'faculdade' | 'carreira' | 'curiosidade' | 'outros';

export const SUBJECT_OPTIONS = [
  { id: 'tecnologia', label: 'Tecnologia' },
  { id: 'ciencias_exatas', label: 'Ciências exatas' },
  { id: 'ciencias_naturais', label: 'Ciências naturais' },
  { id: 'saude', label: 'Saúde e bem-estar' },
  { id: 'humanidades', label: 'Humanidades' },
  { id: 'ciencias_sociais', label: 'Ciências sociais' },
  { id: 'linguagens', label: 'Idiomas e linguagem' },
  { id: 'artes', label: 'Artes e cultura' },
  { id: 'negocios', label: 'Negócios e gestão' },
  { id: 'educacao', label: 'Educação' },
  { id: 'outros', label: 'Outros' },
] as const;

export type Subject = (typeof SUBJECT_OPTIONS)[number]['id'];

export interface Profile {
  goal: Goal | null;
  /** Existing accounts may contain custom subject names from older versions. */
  subjects: string[];
}

type NewProfile = Omit<Profile, 'subjects'> & { subjects: Subject[] };

export interface User {
  name: string;
  email: string;
  /** Null until the questions after the sign-up are answered. */
  profile: Profile | null;
}

interface Account extends User {
  salt: string;
  hash: string;
}

type Pending =
  | { purpose: 'criar'; account: Account }
  | { purpose: 'recuperar'; email: string; verified: boolean };

const SESSION_KEY = 'telescopia-sessao';
const ACCOUNTS_KEY = 'telescopia-contas';
const GUIDE_KEYS = ['telescopia-guia-biblioteca', 'telescopia-guia-canvas'];

/** Stand-in for the code the server will send by e-mail. */
export const TEST_CODE = '000000';
const FAKE_DELAY_MS = 1200;

const wait = () => new Promise<void>((resolve) => setTimeout(resolve, FAKE_DELAY_MS));
const normalize = (email: string) => email.trim().toLowerCase();

function isAccount(value: unknown): value is Account {
  const account = value as Account | null;
  return [account?.email, account?.name, account?.salt, account?.hash].every(
    (field) => typeof field === 'string',
  );
}

function read(storage: Storage, key: string): unknown {
  try {
    return JSON.parse(storage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

/**
 * Local simulation of the accounts: it sends no e-mail and protects nothing.
 * Every async method maps to one future endpoint, so a server only replaces their bodies.
 */
@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly canvases = inject(CanvasStore);
  private readonly session = signal<User | null>(null);
  readonly user = this.session.asReadonly();
  readonly ready = computed(() => !!this.session()?.profile);
  private pending: Pending | null = null;

  constructor() {
    const email = read(localStorage, SESSION_KEY) ?? read(sessionStorage, SESSION_KEY);
    const account = this.accounts().find((item) => item.email === email);
    if (account) this.show(account);
  }

  async signIn(
    email: string,
    password: string,
    remember: boolean,
  ): Promise<'ok' | 'sem-conta' | 'senha-errada'> {
    await wait();
    const account = this.find(email);
    if (!account) return 'sem-conta';
    if ((await hashPassword(password, account.salt)) !== account.hash) return 'senha-errada';
    this.start(account, remember);
    return 'ok';
  }

  /** Keeps the data on hold until the e-mail is confirmed with a code. */
  async signUp(name: string, email: string, password: string): Promise<'enviado' | 'ja-existe'> {
    await wait();
    if (this.find(email)) return 'ja-existe';
    const salt = crypto.randomUUID();
    const hash = await hashPassword(password, salt);
    const account = { name: name.trim(), email: normalize(email), profile: null, salt, hash };
    this.pending = { purpose: 'criar', account };
    return 'enviado';
  }

  async requestReset(email: string): Promise<'enviado' | 'sem-conta'> {
    await wait();
    if (!this.find(email)) return 'sem-conta';
    this.pending = { purpose: 'recuperar', email: normalize(email), verified: false };
    return 'enviado';
  }

  async resendCode(): Promise<true> {
    await wait();
    return true;
  }

  /** On a sign-up this creates the account and signs in. */
  async confirmCode(code: string): Promise<boolean> {
    await wait();
    const { pending } = this;
    if (!pending || code !== TEST_CODE) return false;
    if (pending.purpose === 'recuperar') {
      pending.verified = true;
      return true;
    }
    this.pending = null;
    this.write([...this.accounts(), pending.account]);
    // A new account sees the guides even if someone else already did in this browser.
    GUIDE_KEYS.forEach((key) => localStorage.removeItem(key));
    this.start(pending.account, true);
    return true;
  }

  async resetPassword(password: string): Promise<true> {
    const { pending } = this;
    if (pending?.purpose !== 'recuperar' || !pending.verified) {
      throw new Error('Código ainda não confirmado');
    }
    await wait();
    const salt = crypto.randomUUID();
    const hash = await hashPassword(password, salt);
    this.start(this.update(pending.email, { salt, hash }), true);
    this.pending = null;
    return true;
  }

  async saveProfile(profile: NewProfile): Promise<true> {
    const email = this.session()?.email;
    if (!email) throw new Error('Nenhuma conta aberta');
    await wait();
    const { name } = this.update(email, { profile });
    this.session.set({ name, email, profile });
    return true;
  }

  signOut(): void {
    this.session.set(null);
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    this.canvases.open(null);
  }

  private start(account: Account, remember: boolean): void {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(account.email));
    this.show(account);
  }

  private show({ name, email, profile }: Account): void {
    this.canvases.open(email);
    this.session.set({ name, email, profile });
  }

  private find(email: string): Account | undefined {
    return this.accounts().find((account) => account.email === normalize(email));
  }

  private update(email: string, changes: Partial<Account>): Account {
    const account = this.find(email);
    if (!account) throw new Error('Conta não encontrada');
    const updated = { ...account, ...changes };
    this.write(this.accounts().map((item) => (item.email === email ? updated : item)));
    return updated;
  }

  private write(accounts: Account[]): void {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  }

  /** Accounts from before passwords existed are ignored, so they can be created again. */
  private accounts(): Account[] {
    const saved = read(localStorage, ACCOUNTS_KEY);
    return Array.isArray(saved) ? saved.filter(isAccount) : [];
  }
}

export const requireSession: CanActivateFn = (_route, state) =>
  inject(Auth).ready() ||
  inject(Router).createUrlTree(['/entrar'], {
    queryParams: state.url === '/' ? {} : { voltar: state.url },
  });

export const requireVisitor: CanActivateFn = () =>
  !inject(Auth).ready() || inject(Router).createUrlTree(['/']);
