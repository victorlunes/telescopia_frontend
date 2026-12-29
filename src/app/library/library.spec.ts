import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Appearance } from '../shared/appearance';
import { Auth } from '../shared/auth';
import { CanvasStore } from '../shared/canvas-store';
import { Guide } from '../shared/guide';
import { Library } from './library';

describe('Library', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  async function render() {
    const store = TestBed.inject(CanvasStore);
    const java = store.create({ title: 'Java', area: 'Java', color: 'cobalto' });
    const http = store.create({ title: 'HTTP & REST', area: 'Web', color: 'ceu' });
    store.updateNote(http, store.addNote(http, 0, 0), { body: 'Idempotência' });
    const fixture = TestBed.createComponent(Library);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const titles = () => [...root.querySelectorAll('h3')].map((item) => item.textContent?.trim());
    return { store, java, fixture, root, titles };
  }

  it('finds canvases by card content, ignoring accents', async () => {
    const { fixture, root, titles } = await render();
    const search = root.querySelector<HTMLInputElement>('input[type=search]')!;
    search.value = 'idempotencia';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(titles()).toEqual(['HTTP & REST']);
  });

  it('puts pinned canvases first', async () => {
    const { store, java, fixture, titles } = await render();
    expect(titles()[0]).toBe('HTTP & REST');
    store.togglePin(java);
    await fixture.whenStable();
    expect(titles()[0]).toBe('Java');
  });

  it('shows readable area names while keeping older custom subjects visible', async () => {
    TestBed.overrideProvider(Auth, {
      useValue: {
        user: signal({
          name: 'Ana',
          email: 'ana@exemplo.com',
          profile: { goal: 'outros', subjects: ['tecnologia', 'outros', 'Astronomia'] },
        }),
      },
    });
    const fixture = TestBed.createComponent(Library);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const labels = [...root.querySelectorAll('button.chip')].map((item) =>
      item.textContent?.trim(),
    );
    expect(labels).toEqual(['Tecnologia', 'Outros', 'Astronomia']);
  });

  it('groups the guide and appearance controls in the account menu', async () => {
    const guide = vi.spyOn(Guide.prototype, 'start').mockImplementation(() => {});
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const { fixture, root } = await render();
    const appearance = TestBed.inject(Appearance);
    const account = root.querySelector<HTMLButtonElement>('[aria-label="Conta e opções"]')!;
    const menuButton = (text: string) =>
      [...root.querySelectorAll<HTMLButtonElement>('#account-menu button')].find(
        (button) => button.textContent?.trim() === text,
      )!;

    expect(root.querySelector('#account-menu')).toBeNull();
    account.click();
    await fixture.whenStable();
    expect(account.getAttribute('aria-expanded')).toBe('true');

    const initialTheme = appearance.theme();
    menuButton(initialTheme === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro').click();
    await fixture.whenStable();
    expect(appearance.theme()).not.toBe(initialTheme);
    expect(account.getAttribute('aria-expanded')).toBe('false');

    account.click();
    await fixture.whenStable();
    const paused = appearance.paused();
    menuButton(paused ? 'Retomar animações' : 'Pausar animações').click();
    await fixture.whenStable();
    expect(appearance.paused()).toBe(!paused);

    account.click();
    await fixture.whenStable();
    menuButton('Como usar').click();
    await fixture.whenStable();
    expect(guide).toHaveBeenCalledOnce();
    expect(account.getAttribute('aria-expanded')).toBe('false');
    guide.mockRestore();
    scroll.mockRestore();
  });
});
