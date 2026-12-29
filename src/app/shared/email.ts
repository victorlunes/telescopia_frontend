/** What is wrong with an e-mail, in words the user can act on. Empty when it is valid. */
export function emailProblem(email: string): string {
  if (!email) return 'Digite o seu e-mail';
  if (/\s/.test(email)) return 'O e-mail não pode ter espaços';
  const parts = email.split('@');
  if (parts.length === 1) return 'Falta o @ no e-mail. Exemplo: voce@exemplo.com';
  if (parts.length > 2) return 'O e-mail só pode ter um @';
  const [user, domain] = parts;
  if (!user) return 'Falta o nome antes do @';
  if (!domain) return 'Falta o endereço depois do @, como gmail.com';
  if (!/\.[a-z]{2,}$/i.test(domain)) return 'Falta o final do endereço, como .com ou .com.br';
  const validUser = /^[a-z0-9_%+'-]+(\.[a-z0-9_%+'-]+)*$/i.test(user);
  const validDomain = domain
    .split('.')
    .every((part) => /^[a-z0-9-]+$/i.test(part) && !/^-|-$/.test(part));
  return validUser && validDomain && email.length <= 254
    ? ''
    : 'Confira o e-mail. Exemplo: voce@exemplo.com';
}
