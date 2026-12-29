import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Auth, requireSession } from './auth';
import { CanvasStore } from './canvas-store';
import { isStrong } from './password';

@Component({ template: '' })
class Page {}

const EMAIL = 'ana@exemplo.com';
const PASSWORD = 'Estrela#2026';

describe('Auth', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  const auth = () => TestBed.inject(Auth);

  async function finish<T>(task: Promise<T>): Promise<T> {
    await vi.runAllTimersAsync();
    return task;
  }

  async function createAccount(email = EMAIL) {
    await finish(auth().signUp('Ana', email, PASSWORD));
    await finish(auth().confirmCode('000000'));
    await finish(auth().saveProfile({ goal: 'carreira', subjects: ['Java'] }));
  }

  it('creates an account, never storing the password, and signs in with it', async () => {
    await finish(auth().signUp(' Ana ', ' Ana@Exemplo.com', PASSWORD));
    expect(await finish(auth().confirmCode('111111'))).toBe(false);
    expect(auth().user()).toBeNull();
    expect(await finish(auth().confirmCode('000000'))).toBe(true);
    expect(auth().user()).toEqual({ name: 'Ana', email: EMAIL, profile: null });
    expect(auth().ready()).toBe(false);
    await finish(auth().saveProfile({ sex: 'feminino', goal: null, subjects: ['Java'] }));
    expect(auth().ready()).toBe(true);
    expect(localStorage.getItem('telescopia-contas')).toContain(EMAIL);
    expect(localStorage.getItem('telescopia-contas')).not.toContain(PASSWORD);

    auth().signOut();
    expect(await finish(auth().signIn(EMAIL, 'errada', true))).toBe('senha-errada');
    expect(await finish(auth().signIn('outra@exemplo.com', PASSWORD, true))).toBe('sem-conta');
    expect(await finish(auth().signIn(EMAIL, PASSWORD, true))).toBe('ok');
    expect(auth().user()?.profile).toEqual({
      sex: 'feminino',
      goal: null,
      subjects: ['Java'],
    });
  });

  it('does not accept the same e-mail twice', async () => {
    await createAccount();
    expect(await finish(auth().signUp('Outra', 'ANA@exemplo.com', PASSWORD))).toBe('ja-existe');
  });

  it('replaces the password only after the code is confirmed', async () => {
    await createAccount();
    auth().signOut();
    await finish(auth().requestReset(EMAIL));
    await expect(auth().resetPassword('Nova#12345')).rejects.toThrow();
    await finish(auth().confirmCode('000000'));
    await finish(auth().resetPassword('Nova#12345'));
    auth().signOut();
    expect(await finish(auth().signIn(EMAIL, PASSWORD, true))).toBe('senha-errada');
    expect(await finish(auth().signIn(EMAIL, 'Nova#12345', true))).toBe('ok');
  });

  it('keeps the session only in the tab when asked not to stay connected', async () => {
    await createAccount();
    auth().signOut();
    await finish(auth().signIn(EMAIL, PASSWORD, false));
    expect(localStorage.getItem('telescopia-sessao')).toBeNull();
    expect(sessionStorage.getItem('telescopia-sessao')).toContain(EMAIL);
  });

  it('gives each account its own canvases, handing older ones to the first', async () => {
    const store = TestBed.inject(CanvasStore);
    const titles = () => store.canvases().map(({ title }) => title);
    store.create({ title: 'Antigo', area: 'Java', color: 'ceu' });
    await createAccount();
    expect(titles()).toEqual(['Antigo']);
    auth().signOut();
    expect(titles()).toEqual([]);
    await createAccount('bia@exemplo.com');
    expect(titles()).toEqual([]);
    auth().signOut();
    await finish(auth().signIn(EMAIL, PASSWORD, true));
    expect(titles()).toEqual(['Antigo']);
  });

  it('requires every password rule', () => {
    expect(isStrong(PASSWORD)).toBe(true);
    for (const weak of ['Ab#1', 'estrela#2026', 'ESTRELA#2026', 'Estrela#nova', 'Estrela2026']) {
      expect(isStrong(weak)).toBe(false);
    }
  });

  it('sends visitors to the login, remembering the page they wanted', async () => {
    vi.useRealTimers();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'canvas/:id', component: Page, canActivate: [requireSession] },
          { path: 'entrar', component: Page },
        ]),
      ],
    });
    await RouterTestingHarness.create('/canvas/1');
    expect(TestBed.inject(Router).url).toBe('/entrar?voltar=%2Fcanvas%2F1');
  });
});
