import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CanvasStore } from '../shared/canvas-store';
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
});
