import { emailProblem } from './email';

describe('emailProblem', () => {
  it.each(['ana@exemplo.com', 'ana.maria+estudos@mail.exemplo.com.br', 'a_b-1@x-y.io'])(
    'accepts %s',
    (email) => expect(emailProblem(email)).toBe(''),
  );

  it.each([
    ['', 'Digite'],
    ['ana', 'Falta o @'],
    ['ana@@exemplo.com', 'um @'],
    ['@exemplo.com', 'antes do @'],
    ['ana@', 'depois do @'],
    ['ana@gmail', 'final'],
    ['ana@gmail.c', 'final'],
    ['ana maria@gmail.com', 'espaços'],
    ['ana..maria@gmail.com', 'Confira'],
    ['.ana@gmail.com', 'Confira'],
    ['ana@gmail..com', 'Confira'],
    ['ana@-gmail.com', 'Confira'],
  ])('explains what is wrong with "%s"', (email, hint) =>
    expect(emailProblem(email)).toContain(hint),
  );
});
