export const NOTE_COLORS = ['papel', 'ceu', 'pessego', 'coral', 'cobalto'] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];

export const COVER_COLORS = ['cobalto', 'coral', 'ceu', 'pessego'] as const;
export type CoverColor = (typeof COVER_COLORS)[number];

export const COLOR_NAMES: Record<NoteColor, string> = {
  papel: 'Papel',
  ceu: 'Céu',
  pessego: 'Pêssego',
  coral: 'Coral',
  cobalto: 'Cobalto',
};

export interface StudyNote {
  id: string;
  title: string;
  /** Plain text, used by search, previews and word counts. */
  body: string;
  /** The same text with formatting, as HTML. Missing in cards that were never formatted. */
  content?: string;
  subject: string;
  color: NoteColor;
  x: number;
  y: number;
}

export interface NoteLink {
  id: string;
  from: string;
  to: string;
}

export interface StudyCanvas {
  id: string;
  title: string;
  area: string;
  color: CoverColor;
  pinned: boolean;
  updatedAt: number;
  notes: StudyNote[];
  links: NoteLink[];
}

export const NOTE_WIDTH = 272;

export function matches(query: string, ...fields: string[]): boolean {
  const normalize = (text: string) =>
    text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
  return normalize(fields.join(' ')).includes(normalize(query.trim()));
}

export function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}
