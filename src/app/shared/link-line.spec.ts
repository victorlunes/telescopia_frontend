import { linkLine } from './link-line';

describe('linkLine', () => {
  const card = { x: 0, y: 0, height: 200 };

  it('joins the facing borders of cards side by side or stacked', () => {
    expect(linkLine(card, { x: 400, y: 0, height: 200 })).toEqual({
      x1: 272,
      y1: 100,
      x2: 400,
      y2: 100,
    });
    expect(linkLine(card, { x: 0, y: 300, height: 100 })).toEqual({
      x1: 136,
      y1: 200,
      x2: 136,
      y2: 300,
    });
  });

  it('stays finite when the cards are exactly on top of each other', () => {
    expect(linkLine(card, card)).toEqual({ x1: 136, y1: 100, x2: 136, y2: 100 });
  });
});
