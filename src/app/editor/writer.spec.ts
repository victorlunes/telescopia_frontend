import { TestBed } from '@angular/core/testing';
import { CanvasStore } from '../shared/canvas-store';
import { Writer } from './writer';

describe('Writer', () => {
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: () => {},
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
    vi.restoreAllMocks();
  });

  it('preserves pasted indentation and blank lines when saving and reopening', async () => {
    const store = TestBed.inject(CanvasStore);
    const canvasId = store.create({ title: 'Teste', area: 'Geral', color: 'ceu' });
    const noteId = store.addNote(canvasId, 0, 0);
    const render = async () => {
      const canvas = store.find(canvasId)!;
      const fixture = TestBed.createComponent(Writer);
      fixture.componentRef.setInput('canvas', canvas);
      fixture.componentRef.setInput(
        'note',
        canvas.notes.find((note) => note.id === noteId)!,
      );
      await fixture.whenStable();
      return fixture;
    };

    const fixture = await render();
    const editor = fixture.nativeElement.querySelector('.ProseMirror') as HTMLElement;
    editor.focus();
    const text = 'Exemplo\n\n  item\n    subitem\n\tcódigo';
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: (type: string) => (type === 'text/plain' ? text : '') },
    });
    editor.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    fixture.destroy();
    expect(store.find(canvasId)!.notes[0].body).toBe(text);

    const reopened = await render();
    const lines = [...reopened.nativeElement.querySelectorAll('.ProseMirror > p')].map(
      (paragraph) => (paragraph as HTMLElement).textContent,
    );
    expect(lines).toEqual(['Exemplo', '', '  item', '    subitem', '\tcódigo']);

    const otherId = store.addNote(canvasId, 20, 20);
    store.updateNote(canvasId, otherId, { body: '  outro', content: '<p>  outro</p>' });
    const canvas = store.find(canvasId)!;
    reopened.componentRef.setInput('canvas', canvas);
    reopened.componentRef.setInput(
      'note',
      canvas.notes.find((note) => note.id === otherId)!,
    );
    await reopened.whenStable();
    expect(reopened.nativeElement.querySelector('.ProseMirror p').textContent).toBe('  outro');
    reopened.destroy();
  });

  it('converts fenced code from plain text or editor HTML and preserves it when reopened', async () => {
    const store = TestBed.inject(CanvasStore);
    const canvasId = store.create({ title: 'Teste', area: 'Geral', color: 'ceu' });
    const noteId = store.addNote(canvasId, 0, 0);
    const render = async () => {
      const canvas = store.find(canvasId)!;
      const fixture = TestBed.createComponent(Writer);
      fixture.componentRef.setInput('canvas', canvas);
      fixture.componentRef.setInput(
        'note',
        canvas.notes.find((note) => note.id === noteId)!,
      );
      await fixture.whenStable();
      return fixture;
    };
    const fixture = await render();
    const editor = fixture.nativeElement.querySelector('.ProseMirror') as HTMLElement;
    editor.focus();
    const text = 'Antes\n```bash\n\nnpm install\n\nnpm start\n\n```\nDepois';
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', {
      value: {
        getData: (type: string) =>
          type === 'text/plain' ? text : '<div style="white-space: pre">texto</div>',
      },
    });
    editor.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    const code = editor.querySelector('pre code')!;
    expect(code.classList.contains('language-bash')).toBe(true);
    expect(code.textContent).toBe('\nnpm install\n\nnpm start\n');
    expect(editor.querySelector('p')?.textContent).toBe('Antes');
    expect(editor.lastElementChild?.textContent).toBe('Depois');

    fixture.destroy();
    const reopened = await render();
    const savedCode = reopened.nativeElement.querySelector('pre code') as HTMLElement;
    expect(savedCode.classList.contains('language-bash')).toBe(true);
    expect(savedCode.textContent).toBe('\nnpm install\n\nnpm start\n');
    reopened.destroy();
  });

  it('keeps an unclosed fence as plain text', async () => {
    const store = TestBed.inject(CanvasStore);
    const canvasId = store.create({ title: 'Teste', area: 'Geral', color: 'ceu' });
    const noteId = store.addNote(canvasId, 0, 0);
    const canvas = store.find(canvasId)!;
    const fixture = TestBed.createComponent(Writer);
    fixture.componentRef.setInput('canvas', canvas);
    fixture.componentRef.setInput(
      'note',
      canvas.notes.find((note) => note.id === noteId)!,
    );
    await fixture.whenStable();
    const editor = fixture.nativeElement.querySelector('.ProseMirror') as HTMLElement;
    editor.focus();
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: (type: string) => (type === 'text/plain' ? '```bash\n  npm install' : '') },
    });
    editor.dispatchEvent(event);
    expect(editor.querySelector('pre')).toBeNull();
    fixture.destroy();
    expect(store.find(canvasId)!.notes[0].body).toBe('```bash\n  npm install');
  });

  it('formats common Markdown and tables, including standalone rows', async () => {
    const store = TestBed.inject(CanvasStore);
    const canvasId = store.create({ title: 'Teste', area: 'Geral', color: 'ceu' });
    const noteId = store.addNote(canvasId, 0, 0);
    const render = async () => {
      const canvas = store.find(canvasId)!;
      const fixture = TestBed.createComponent(Writer);
      fixture.componentRef.setInput('canvas', canvas);
      fixture.componentRef.setInput(
        'note',
        canvas.notes.find((note) => note.id === noteId)!,
      );
      await fixture.whenStable();
      return fixture;
    };
    const fixture = await render();
    const editor = fixture.nativeElement.querySelector('.ProseMirror') as HTMLElement;
    editor.focus();
    const text = [
      '# Telescopia',
      '',
      '**Negrito** e *itálico*, [link](https://example.com) e `código`.',
      '',
      '![Foto](https://example.com/foto.png)',
      '',
      '> Uma citação',
      '',
      '- Primeiro',
      '  - Aninhado',
      '',
      '1. Numerado',
      '',
      '| Ação | Endpoint |',
      '| --- | --- |',
      '| Criar | `POST /canvases` |',
      '',
      '| Criar canvas | `POST /canvases`: `{ "title": "Java" }` | `201` com canvas completo | `400 VALIDATION_ERROR` |',
      '',
      '| Editar | `PATCH /canvases/{id}` | `200` | `404`; `412` |',
    ].join('\n');
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: (type: string) => (type === 'text/plain' ? text : '') },
    });
    editor.dispatchEvent(event);
    expect(editor.querySelector('h1')?.textContent).toBe('Telescopia');
    expect(editor.querySelector('strong')?.textContent).toBe('Negrito');
    expect(editor.querySelector('em')?.textContent).toBe('itálico');
    expect(editor.querySelector('a')?.getAttribute('href')).toBe('https://example.com');
    expect(editor.querySelector('a[href="https://example.com/foto.png"]')?.textContent).toBe(
      'Foto',
    );
    expect(editor.querySelector('blockquote')?.textContent).toBe('Uma citação');
    expect(editor.querySelector('ul ul')?.textContent).toContain('Aninhado');
    expect(editor.querySelector('ol')?.textContent).toContain('Numerado');
    const tables = editor.querySelectorAll('table');
    expect(tables).toHaveLength(2);
    expect(tables[0].querySelectorAll('th')).toHaveLength(2);
    expect(tables[1].querySelectorAll('th')).toHaveLength(0);
    expect(tables[1].querySelectorAll('tr')).toHaveLength(2);
    expect(tables[1].querySelectorAll('td')).toHaveLength(8);
    expect(tables[1].querySelectorAll('td')[1].querySelector('code')?.textContent).toBe(
      'POST /canvases',
    );
    fixture.destroy();

    const reopened = await render();
    expect(reopened.nativeElement.querySelectorAll('.ProseMirror table')).toHaveLength(2);
    expect(reopened.nativeElement.querySelector('.ProseMirror h1').textContent).toBe('Telescopia');
    reopened.destroy();
  });

  it('keeps rich HTML formatting when pasted text contains Markdown characters', async () => {
    const store = TestBed.inject(CanvasStore);
    const canvasId = store.create({ title: 'Teste', area: 'Geral', color: 'ceu' });
    const noteId = store.addNote(canvasId, 0, 0);
    const canvas = store.find(canvasId)!;
    const fixture = TestBed.createComponent(Writer);
    fixture.componentRef.setInput('canvas', canvas);
    fixture.componentRef.setInput(
      'note',
      canvas.notes.find((note) => note.id === noteId)!,
    );
    await fixture.whenStable();
    const editor = fixture.nativeElement.querySelector('.ProseMirror') as HTMLElement;
    editor.focus();
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', {
      value: {
        getData: (type: string) =>
          type === 'text/plain'
            ? '**literal**'
            : type === 'text/html'
              ? '<p><strong>Texto</strong></p>'
              : '',
      },
    });
    editor.dispatchEvent(event);
    expect(editor.querySelector('strong')?.textContent).toBe('Texto');
    fixture.destroy();
  });
});
