import { DOMParser as ProseMirrorDOMParser, ResolvedPos, Slice } from '@tiptap/pm/model';
import { Marked, Token } from 'marked';

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[char];
  });

const markdown = new Marked({
  gfm: true,
  renderer: {
    html: ({ text }) => escapeHtml(text),
    image: ({ text, href }) => `<a href="${escapeHtml(href)}">${escapeHtml(text || href)}</a>`,
    code: ({ text, lang }) => {
      const language = lang?.trim().split(/\s+/)[0];
      const className = language ? ` class="language-${escapeHtml(language)}"` : '';
      return `<pre><code${className}>${escapeHtml(text.replace(/\n$/, ''))}</code></pre>`;
    },
  },
});

function rowColumns(line: string): number {
  const row = line.trim();
  if (!row.startsWith('|') || !row.endsWith('|')) return 0;
  let pipes = 0;
  let escaped = false;
  for (const char of row) {
    if (escaped) escaped = false;
    else if (char === '\\') escaped = true;
    else if (char === '|') pipes++;
  }
  return pipes >= 3 ? pipes - 1 : 0;
}

function rowsOf(token: Token): { lines: string[]; columns: number } | null {
  if (token.type !== 'paragraph') return null;
  const lines = token.raw.trim().split('\n');
  const columns = rowColumns(lines[0]);
  return columns && lines.every((line) => rowColumns(line) === columns) ? { lines, columns } : null;
}

function hasMarkdown(tokens: Token[]): boolean {
  return tokens.some((token) => {
    if (
      [
        'heading',
        'blockquote',
        'list',
        'hr',
        'table',
        'strong',
        'em',
        'del',
        'codespan',
        'link',
        'image',
      ].includes(token.type)
    ) {
      return true;
    }
    if (token.type === 'code') {
      return (
        /^ {0,3}(`{3,}|~{3,})/.test(token.raw) &&
        /\n {0,3}(`{3,}|~{3,})[ \t]*$/.test(token.raw.trimEnd())
      );
    }
    return 'tokens' in token && Array.isArray(token.tokens) && hasMarkdown(token.tokens);
  });
}

/** Converts Markdown into schema-validated editor content, keeping headerless table rows as data. */
export function markdownSlice(text: string, context: ResolvedPos): Slice | null {
  const tokens = markdown.lexer(text);
  let html = '';
  let convertedRows = false;

  for (let index = 0; index < tokens.length; index++) {
    const rows = rowsOf(tokens[index]);
    if (!rows) {
      html += markdown.parser([tokens[index]]);
      continue;
    }
    while (tokens[index + 1]?.type === 'space' && tokens[index + 2]) {
      const next = rowsOf(tokens[index + 2]);
      if (!next || next.columns !== rows.columns) break;
      rows.lines.push(...next.lines);
      index += 2;
    }
    const header = `| ${Array(rows.columns).fill(' ').join(' | ')} |`;
    const separator = `| ${Array(rows.columns).fill('---').join(' | ')} |`;
    html += markdown
      .parse([header, separator, ...rows.lines].join('\n'), { async: false })
      .replace('<table>', '<table data-headerless>');
    convertedRows = true;
  }

  if (!convertedRows && !hasMarkdown(tokens)) return null;
  const template = document.createElement('template');
  template.innerHTML = html;
  template.content
    .querySelectorAll('table[data-headerless] > thead')
    .forEach((head) => head.remove());
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
  const structural = new Set(['BLOCKQUOTE', 'UL', 'OL', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR']);
  const whitespace: Node[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (
      !node.textContent?.trim() &&
      (node.parentNode === template.content || structural.has(node.parentElement?.tagName ?? ''))
    ) {
      whitespace.push(node);
    }
  }
  whitespace.forEach((node) => node.parentNode?.removeChild(node));
  return ProseMirrorDOMParser.fromSchema(context.doc.type.schema).parseSlice(template.content, {
    context,
    preserveWhitespace: 'full',
  });
}
