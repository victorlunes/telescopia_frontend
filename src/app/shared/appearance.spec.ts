import { TestBed } from '@angular/core/testing';
import { Appearance } from './appearance';

describe('Appearance', () => {
  beforeEach(() => localStorage.clear());

  it('makes the writing page follow the theme until one is chosen', () => {
    const appearance = TestBed.inject(Appearance);
    expect(appearance.paper()).toBe('amarelado');
    appearance.toggleTheme();
    expect(document.documentElement.dataset['tema']).toBe('escuro');
    expect(appearance.paper()).toBe('preto');
    appearance.choosePaper('branco');
    appearance.toggleTheme();
    expect(appearance.paper()).toBe('branco');
  });

  it('remembers that the background was paused', () => {
    TestBed.inject(Appearance).toggleMotion();
    expect(document.documentElement.dataset['movimento']).toBe('parado');
    TestBed.resetTestingModule();
    const appearance = TestBed.inject(Appearance);
    expect(appearance.paused()).toBe(true);
    appearance.toggleMotion();
    expect(document.documentElement.dataset['movimento']).toBe('livre');
  });

  it('restores saved choices and ignores unknown ones', () => {
    localStorage.setItem('telescopia-tema', 'escuro');
    localStorage.setItem('telescopia-fundo-escrita', 'roxo');
    const appearance = TestBed.inject(Appearance);
    expect(appearance.theme()).toBe('escuro');
    expect(appearance.paper()).toBe('preto');
  });
});
