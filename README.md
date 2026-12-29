# Telescopia

Espaço de estudos em Angular e Tailwind CSS. Cada assunto vira um canvas com cartões que você escreve, move e conecta.

## Começar

```bash
npm install
npm start
```

Abra `http://localhost:4200/`. Os dados ficam salvos somente no navegador (`localStorage`), sem sincronização.

> As contas são uma simulação local: nenhum e-mail é enviado, o código é sempre `000000` e os dados ficam legíveis no navegador. Não use uma senha que você usa em outros sites.

## Como usar

- **Escrever:** clique em um cartão para abrir a escrita em tela cheia. `Esc` volta ao canvas.
- **Formatar:** use a barra no topo, os atalhos (`Ctrl/⌘ + B`, `I`, `U`, `E`) ou Markdown: `**negrito**`, `- lista`, `> citação` e três crases para bloco de código. `Tab` indenta dentro do código.
- **Mover:** arraste o cartão, ou use as setas com ele em foco.
- **Cor e exclusão:** use o botão `⋯` no canto do cartão.
- **Conectar:** arraste a estrela de um cartão até outro.
- **Navegar:** arraste o fundo; zoom com pinça ou `Ctrl` + roda do mouse.
- **Tema:** o botão de lua ou sol alterna entre claro e escuro. Sem escolha, o app segue o sistema.
- **Animações:** o botão de pausa, no login e na página inicial, para as nuvens e os meteoros.
- **Fundo da escrita:** dentro do cartão, escolha amarelado, branco ou preto. Vale para todos os cartões.
- **Buscar:** `Ctrl/⌘ + K`.

O guia aparece na primeira visita e pode ser reaberto em "Como usar" ou no botão "?".

## Organização

- `src/app/login`: login, cadastro, recuperação de senha e perguntas iniciais.
- `src/app/library`: página inicial, com a abertura pelo telescópio e a lista de canvas.
- `src/app/editor`: canvas, câmera (movimento e zoom) e escrita em tela cheia.
- `src/app/shared`: dados, salvamento, guia e miniaturas.

## Trocar a simulação por um back-end

Cada método assíncrono de `src/app/shared/auth.ts` corresponde a um endpoint. As telas não precisam mudar.

| Método          | Sugestão de endpoint         | Resposta                                            |
| --------------- | ---------------------------- | --------------------------------------------------- |
| `signUp`        | `POST /auth/signup`          | 202, ou 409 se o e-mail já existe                   |
| `confirmCode`   | `POST /auth/verify`          | 200 e abre a sessão, ou 400 se o código não confere |
| `resendCode`    | `POST /auth/resend-code`     | 202                                                 |
| `signIn`        | `POST /auth/login`           | 200 e abre a sessão, ou 401                         |
| `requestReset`  | `POST /auth/forgot-password` | 202                                                 |
| `resetPassword` | `POST /auth/reset-password`  | 200                                                 |
| `saveProfile`   | `PUT /me/profile`            | 200                                                 |
| `signOut`       | `POST /auth/logout`          | 204                                                 |

No servidor, valide a senha de novo, guarde só o hash (BCrypt ou Argon2), faça o código expirar, limite as tentativas e mantenha a sessão em cookie `HttpOnly`. A simulação diz se um e-mail tem conta; em produção, prefira respostas neutras no login e na recuperação.

## Verificar

```bash
npm test
npm run build
```
