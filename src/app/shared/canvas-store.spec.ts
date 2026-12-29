import { TestBed } from '@angular/core/testing';
import { CanvasStore } from './canvas-store';

describe('CanvasStore', () => {
  beforeEach(() => localStorage.clear());

  const store = () => TestBed.inject(CanvasStore);

  /** A canvas with three cards in a row: a - b - c. */
  function sample() {
    const id = store().create({ title: 'Java', area: 'Java', color: 'cobalto' });
    const notes = ['a', 'b', 'c'].map((title, index) => {
      const note = store().addNote(id, index * 300, 0);
      store().updateNote(id, note, { title });
      return note;
    });
    store().connect(id, notes[0], notes[1]);
    store().connect(id, notes[1], notes[2]);
    return { id, notes };
  }

  it('starts empty for a new user', () => {
    expect(store().canvases()).toEqual([]);
  });

  it('keeps a backup when the saved data is unreadable', () => {
    localStorage.setItem('telescopia-canvases', '{quebrado');
    expect(store().warning()).not.toBe('');
    expect(localStorage.getItem('telescopia-canvases-backup')).toBe('{quebrado');
  });

  it('restores a removed note together with its connections', () => {
    const { id, notes } = sample();
    store().removeNote(id, notes[1]);
    expect(store().find(id)?.links).toHaveLength(0);
    store().undo();
    expect(store().find(id)?.notes).toHaveLength(3);
    expect(store().find(id)?.links).toHaveLength(2);
  });

  it('ignores duplicate and self connections', () => {
    const { id, notes } = sample();
    store().connect(id, notes[1], notes[0]);
    store().connect(id, notes[0], notes[0]);
    expect(store().find(id)?.links).toHaveLength(2);
  });

  it('retires untouched samples but keeps the ones with new text', () => {
    const canvas = (id: string, title: string) => ({
      id,
      title,
      area: 'Web',
      color: 'ceu',
      pinned: false,
      updatedAt: 1,
      notes: [],
      links: [],
    });
    localStorage.setItem(
      'telescopia-canvases',
      JSON.stringify([canvas('java-spring', 'x'.repeat(531)), canvas('http-rest', 'Meu texto')]),
    );
    expect(
      store()
        .canvases()
        .map(({ id }) => id),
    ).toEqual(['http-rest']);
  });

  it('saves pending text, with its formatting, when the page is hidden', () => {
    const { id, notes } = sample();
    store().updateNote(id, notes[0], { body: 'oi', content: '<p><strong>oi</strong></p>' });
    expect(localStorage.getItem('telescopia-canvases')).not.toContain('strong');
    dispatchEvent(new Event('pagehide'));
    expect(localStorage.getItem('telescopia-canvases')).toContain('<strong>oi</strong>');
  });

  it('discards only cards left without text', () => {
    const { id, notes } = sample();
    store().discardIfEmpty(id, notes[0]);
    store().discardIfEmpty(id, store().addNote(id, 0, 0));
    expect(store().find(id)?.notes).toHaveLength(3);
  });
});
