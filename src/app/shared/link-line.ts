import { NOTE_WIDTH } from './models';

export interface Card {
  x: number;
  y: number;
  height: number;
}

export interface LinkLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** The line between the centres of two cards, showing only from one border to the other. */
export function linkLine(from: Card, to: Card): LinkLine {
  const a = centre(from);
  const b = centre(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  // Share of the line that is still inside a card, measured from its centre.
  const inside = (height: number) =>
    dx || dy ? Math.min(NOTE_WIDTH / 2 / Math.abs(dx), height / 2 / Math.abs(dy)) : 0;
  const start = inside(from.height);
  const end = inside(to.height);
  return {
    x1: a.x + dx * start,
    y1: a.y + dy * start,
    x2: b.x - dx * end,
    y2: b.y - dy * end,
  };
}

function centre({ x, y, height }: Card): { x: number; y: number } {
  return { x: x + NOTE_WIDTH / 2, y: y + height / 2 };
}
