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
- **Colar texto:** texto simples preserva espaços, tabulações e linhas em branco. Ao colar Markdown, títulos, listas, citações, negrito, itálico, links, código e tabelas são formatados; linhas de tabela sem cabeçalho também são aceitas. Imagens Markdown são inseridas como links, não como imagens incorporadas.
- **Formatar:** use a barra no topo, os atalhos (`Ctrl/⌘ + B`, `I`, `U`, `E`) ou Markdown: `**negrito**`, `- lista`, `> citação` e três crases para bloco de código. `Tab` indenta dentro do código.
- **Mover:** arraste o cartão, ou use as setas com ele em foco.
- **Cor e exclusão:** use o botão `⋯` no canto do cartão.
- **Conectar:** arraste a estrela de um cartão até outro.
- **Navegar:** arraste o fundo; zoom com pinça ou `Ctrl` + roda do mouse.
- **Tema:** alterne entre claro e escuro pelo menu da conta na página inicial ou pelo botão de lua ou sol no login e no canvas. Sem escolha, o app segue o sistema.
- **Animações:** use o botão de pausa no login ou o menu da conta na página inicial para parar as nuvens e os meteoros.
- **Fundo da escrita:** dentro do cartão, escolha amarelado, branco ou preto. Vale para todos os cartões.
- **Buscar:** `Ctrl/⌘ + K`.

O guia aparece na primeira visita e pode ser reaberto em "Como usar", no menu da conta, ou no botão "?" do canvas.

## Organização

- `src/app/login`: login, cadastro, recuperação de senha e perguntas iniciais.
- `src/app/library`: página inicial, com a abertura pelo telescópio e a lista de canvas.
- `src/app/editor`: canvas, câmera (movimento e zoom) e escrita em tela cheia.
- `src/app/shared`: dados, salvamento, guia e miniaturas.

Para uma descrição detalhada da arquitetura, dos fluxos e das funcionalidades, consulte [DOCUMENTACAO.md](DOCUMENTACAO.md).

## Guia para o futuro back-end

> **Estado atual:** este projeto não chama endpoints HTTP e não possui servidor, banco de dados ou envio de e-mail. Os caminhos, códigos HTTP, JSONs e regras de servidor abaixo são uma **proposta de contrato**, não funcionalidades existentes. Será necessário implementar a API e adaptar o Angular antes de utilizá-los.

### Como o fluxo funciona hoje

1. A rota `/entrar` apresenta login, cadastro e recuperação de senha.
2. O componente `Login` valida os campos e chama diretamente os métodos do serviço `Auth`.
3. `Auth` simula a espera de uma requisição e lê ou grava as contas no navegador. Nenhum e-mail é enviado; o código de confirmação é sempre `000000`.
4. Ao entrar, a sessão guarda o e-mail em `localStorage` quando “lembrar” está marcado, ou em `sessionStorage` caso contrário. A senha não é armazenada em texto puro: a simulação guarda um hash e um salt localmente. Isso **não oferece autenticação segura**.
5. Se o perfil ainda não foi concluído, a interface solicita objetivo e assuntos. Caso contrário, abre a biblioteca ou a rota originalmente solicitada.
6. `CanvasStore` carrega os canvases associados ao e-mail da conta no `localStorage`. Edições são salvas localmente, com um pequeno atraso para evitar gravações a cada tecla.

Hoje, `signIn` retorna `ok`, `sem-conta` ou `senha-errada`. A tela mostra mensagens específicas para conta inexistente e senha incorreta. Erros inesperados nas operações assíncronas exibem “Algo deu errado. Tente de novo”. Não existem status HTTP ou exceptions de servidor nesse fluxo.

| Situação atual | Comportamento local |
| --- | --- |
| Campos de login inválidos | A tela informa o problema sem chamar `signIn`. |
| E-mail não cadastrado ou senha incorreta | `signIn` retorna, respectivamente, `sem-conta` ou `senha-errada`; a tela mostra mensagens diferentes. |
| Código incorreto ou sem operação pendente | `confirmCode` retorna `false` e a tela informa que o código não confere. |
| Redefinição sem código confirmado | `resetPassword` lança `Error('Código ainda não confirmado')`. |
| Perfil sem sessão | `saveProfile` lança `Error('Nenhuma conta aberta')`; a atualização também pode lançar `Error('Conta não encontrada')`. |
| Falha inesperada durante operações assíncronas de login | A tela captura a rejeição e exibe “Algo deu errado. Tente de novo”. |
| Falha ao salvar canvases no navegador | `CanvasStore` exibe “Não foi possível salvar neste navegador”; não há resposta HTTP. |

O projeto também possui rotas Angular `/`, `/entrar` e `/canvas/:id`: elas são **rotas de navegação da interface**, diferentes dos endpoints de API sugeridos a seguir. Os guardas exigem sessão e perfil concluído para acessar biblioteca e editor; no servidor, a autorização deve ser verificada novamente.

### Convenções propostas para a API

- Base de exemplo: `/api/v1`. Os caminhos nas tabelas são relativos a essa base; configure a origem por ambiente, sem fixá-la no código.
- Corpos de requisição e resposta usam `Content-Type: application/json`, exceto respostas `204`, que não possuem corpo.
- IDs nos exemplos são ilustrativos; o servidor deve gerar identificadores imprevisíveis e validar a posse de cada recurso.
- Use HTTPS em produção e sessão no servidor por cookie `HttpOnly`, `Secure` e `SameSite` apropriado. `remember: true` cria sessão persistente; `false` usa cookie de sessão. Ambos devem ter expiração e revogação no servidor.
- Para requisições com cookie, o Angular deve enviar credenciais. Em origens distintas, configure CORS para origens explícitas e credenciais; `*` não é válido nesse caso. Escolha `SameSite` conforme a implantação; origens realmente cross-site podem exigir `SameSite=None; Secure`.
- Como cookies são enviados automaticamente, proteja **todas as operações que alteram estado**, inclusive login, cadastro e recuperação, contra CSRF. Uma opção é `GET /auth/csrf`, que retorna `200 {"token":"..."}`, com token vinculado à sessão anônima ou autenticada; envie-o em `X-CSRF-Token` e valide também a origem. Renove-o após trocar a sessão. O mecanismo exato deve ser implementado em ambos os lados.
- Para reduzir enumeração de contas, login usa a mesma resposta para e-mail inexistente e senha incorreta; cadastro e recuperação respondem de forma neutra. Isso altera mensagens atuais e exige adaptação da interface.
- O front-end não deve receber senhas, hashes, salts ou códigos de confirmação nas respostas. Limite tentativas, expiração e reutilização de códigos no servidor.

#### Formato comum de erro

O servidor deve converter exceptions internas em respostas JSON com `status` e `message`, sem expor stack traces, SQL, segredos ou detalhes de infraestrutura. Exemplo para uma validação que falhou:

```json
{
  "status": 400,
  "message": "Confira os dados enviados.",
  "code": "VALIDATION_ERROR"
}
```

- `status`: número que deve corresponder ao status HTTP real da resposta, por exemplo `400`.
- `message`: descrição segura e legível para apresentar ao usuário.
- `code`: identificador estável para o front-end diferenciar erros com o mesmo status, sem depender do texto da mensagem.

O cliente deve tratar o status HTTP e o `code`, usando `message` para a apresentação. Os nomes de exceptions dependem da linguagem escolhida; os códigos abaixo são o contrato, não classes já existentes.

| HTTP | Código sugerido | Exemplo de causa e tratamento no front-end |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | JSON inválido, campo ausente ou fora das regras; exibir a mensagem de validação. |
| `401` | `INVALID_CREDENTIALS` | E-mail ou senha incorretos; mostrar mensagem genérica e manter o usuário no login. |
| `401` | `UNAUTHENTICATED` | Sessão ausente, expirada ou revogada; solicitar novo login e preservar alterações não salvas. |
| `403` | `CSRF_INVALID` | Token CSRF inválido ou origem não permitida; renovar o token e orientar o usuário. |
| `403` | `PROFILE_INCOMPLETE` | Operação exige perfil concluído; direcionar às perguntas iniciais. |
| `404` | `NOT_FOUND` | Recurso inexistente ou pertencente a outra conta; não revelar se existe. |
| `409` | `CONFLICT` | Conexão duplicada, código inválido/expirado ou operação incompatível com o estado atual; mostrar mensagem apropriada ao código específico. |
| `412` | `VERSION_CONFLICT` | O canvas mudou desde a última leitura; recarregar e resolver o conflito sem sobrescrever silenciosamente. |
| `428` | `PRECONDITION_REQUIRED` | Uma edição exige `If-Match` e o cabeçalho não foi enviado. |
| `429` | `RATE_LIMITED` | Muitas tentativas; respeitar `Retry-After`, quando informado. |
| `500` | `INTERNAL_ERROR` | Falha inesperada; exibir mensagem genérica e registrar o erro no servidor sem dados sensíveis. |
| `503` | `SERVICE_UNAVAILABLE` | Dependência indisponível; informar indisponibilidade, preservando dados locais pendentes. |

Falha de rede, CORS ou timeout pode não ter resposta HTTP. O cliente deve mostrar que não foi possível conectar. Não interpretar ausência de resposta como senha incorreta nem como operação não realizada: o servidor pode ter processado a requisição antes da conexão cair.

### Login: exemplo completo

Supondo que o usuário preencheu os campos corretamente:

1. O cliente obtém o token CSRF, caso ainda não tenha um.
2. Envia `POST /api/v1/auth/login` com `X-CSRF-Token` e:

   ```json
   {
     "email": "pessoa@exemplo.com",
     "password": "exemplo-de-senha",
     "remember": true
   }
   ```

3. Em caso de sucesso, a API responde `200`, define o cookie de sessão e retorna:

   ```json
   {
     "user": {
       "name": "Pessoa",
       "email": "pessoa@exemplo.com",
       "profile": { "goal": "carreira", "subjects": ["tecnologia"] }
     }
   }
   ```

4. Se `profile` for `null`, o cliente continua as perguntas iniciais; caso contrário, carrega a biblioteca ou volta para a rota protegida solicitada.
5. Se o e-mail não existir **ou** a senha estiver incorreta, a API responde `401` com `INVALID_CREDENTIALS`. A interface deve mostrar, por exemplo, “E-mail ou senha inválidos”.
6. Se o payload for inválido, retorna `400`; se houver excesso de tentativas, `429`; para falha inesperada, `500` ou `503`. Em nenhum desses casos o cliente deve abrir a biblioteca.

Exemplo do corpo da resposta `401` proposta:

```json
{
  "status": 401,
  "message": "E-mail ou senha inválidos.",
  "code": "INVALID_CREDENTIALS"
}
```

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant User as "Pessoa"
    participant UI as "Frontend Angular"
    participant API as "API futura"
    participant DB as "Banco futuro"
    User->>UI: Preenche e envia login
    UI->>API: GET /api/v1/auth/csrf
    API-->>UI: 200 token CSRF
    UI->>API: POST /api/v1/auth/login
    API->>DB: Busca conta e valida credenciais
    DB-->>API: Resultado
    alt Credenciais validas
        API-->>UI: 200 usuario e cookie de sessao
        UI-->>User: Biblioteca ou perguntas iniciais
    else Credenciais invalidas
        API-->>UI: 401 INVALID_CREDENTIALS
        UI-->>User: Email ou senha invalidos
    else Falha no servidor
        API-->>UI: 500 ou 503
        UI-->>User: Informa o erro sem abrir a biblioteca
    end
```

### Autenticação e perfil: endpoints propostos

`challengeId` nos fluxos de código é um identificador temporário e imprevisível criado pelo servidor. Ele não comprova posse do e-mail. Para evitar enumeração, o servidor deve retornar a mesma estrutura e comportamento externo quando uma conta já existe no cadastro ou não existe na recuperação; nesse caso, o desafio não deve permitir criar sessão nem redefinir a senha de outra pessoa.

| Ação e método atual | Requisição proposta | Sucesso proposto | Erros de negócio propostos |
| --- | --- | --- | --- |
| Iniciar cadastro (`signUp`) | `POST /auth/signup`: `{ "name": "Pessoa", "email": "pessoa@exemplo.com", "password": "..." }` | `202 { "challengeId": "desafio", "message": "Se possível, enviaremos instruções." }`. Envia instruções para o e-mail quando aplicável. | `400 VALIDATION_ERROR`; resposta neutra também para e-mail já cadastrado. |
| Confirmar código de cadastro (`confirmCode`) | `POST /auth/verify`: `{ "challengeId": "desafio", "purpose": "signup", "code": "123456" }` | `200 { "user": { "name": "Pessoa", "email": "pessoa@exemplo.com", "profile": null } }` e cookie de sessão. | `409 INVALID_OR_EXPIRED_CODE` para código, desafio ou finalidade inválidos, expirados ou já utilizados. |
| Confirmar código de recuperação (`confirmCode`) | `POST /auth/verify`: `{ "challengeId": "desafio", "purpose": "reset", "code": "123456" }` | `200 { "resetToken": "token-temporario" }`. Não inicia sessão ainda. | `409 INVALID_OR_EXPIRED_CODE`. |
| Reenviar código (`resendCode`) | `POST /auth/resend-code`: `{ "challengeId": "desafio" }` | `202 { "message": "Se possível, enviaremos instruções." }`. O mesmo `challengeId` continua válido e o código anterior é invalidado. | `429 RATE_LIMITED`; respostas neutras para desafios inexistentes, expirados ou sem ação possível. |
| Entrar (`signIn`) | `POST /auth/login`: `{ "email": "pessoa@exemplo.com", "password": "...", "remember": true }` | `200 { "user": { "name": "Pessoa", "email": "pessoa@exemplo.com", "profile": null } }` ou perfil preenchido, mais cookie. | `401 INVALID_CREDENTIALS`; `429 RATE_LIMITED`. |
| Recuperar senha (`requestReset`) | `POST /auth/forgot-password`: `{ "email": "pessoa@exemplo.com" }` | `202 { "challengeId": "desafio", "message": "Se possível, enviaremos instruções." }`, exista ou não a conta. | `400 VALIDATION_ERROR`; `429 RATE_LIMITED`. |
| Definir nova senha (`resetPassword`) | `POST /auth/reset-password`: `{ "resetToken": "token-temporario", "password": "..." }` | `200 { "user": { "name": "Pessoa", "email": "pessoa@exemplo.com", "profile": null } }` ou perfil preenchido, mais cookie de sessão persistente. | `409 INVALID_OR_EXPIRED_RESET_TOKEN`; `400 VALIDATION_ERROR`. |
| Restaurar sessão ao abrir o app | `GET /me` | `200 { "user": { "name": "Pessoa", "email": "pessoa@exemplo.com", "profile": null } }` ou perfil preenchido. | `401 UNAUTHENTICATED`. |
| Concluir perfil (`saveProfile`) | `PUT /me/profile`: `{ "goal": "carreira", "subjects": ["tecnologia"] }` | `200 { "user": { "name": "Pessoa", "email": "pessoa@exemplo.com", "profile": { "goal": "carreira", "subjects": ["tecnologia"] } } }` | `400 VALIDATION_ERROR`; `401 UNAUTHENTICATED`. Exige sessão, mas aceita perfil ainda incompleto. |
| Sair (`signOut`) | `POST /auth/logout`, sem corpo | `204`; revoga a sessão e remove o cookie. Deve ser seguro chamá-lo novamente com token CSRF válido. | `403 CSRF_INVALID`. |

Além dos erros específicos da tabela, aplicam-se as respostas comuns da seção anterior. O servidor valida o código e a finalidade, impõe expiração e limite de tentativas e consome o código uma única vez. O `resetToken` também deve ter finalidade e validade limitadas, ser de uso único e ficar apenas em memória no cliente. Após redefinir a senha, revogue sessões anteriores e emita uma nova.

No fluxo de recuperação proposto, o cliente guarda o `challengeId`, valida o código para receber o `resetToken` e o envia com a nova senha. No cadastro, a confirmação cria a conta e a sessão, mas ainda exige o perfil antes da biblioteca. O botão de reenvio atual espera 30 segundos; o servidor precisa impor seu próprio limite, independentemente do contador da interface.

O perfil aceita um objetivo e uma lista de áreas de estudo com os valores fixos abaixo. Ambos podem ser pulados: `goal` fica `null` e `subjects` fica vazio. `profile: null` significa perguntas ainda não concluídas, diferente de `{ "goal": null, "subjects": [] }`.

| `goal` | Opção exibida |
| --- | --- |
| `prova` | Preparar provas e seleções |
| `faculdade` | Apoiar meus estudos |
| `carreira` | Desenvolver minha carreira |
| `curiosidade` | Aprender por interesse |
| `outros` | Outro objetivo |

| Valor em `subjects` | Opção exibida |
| --- | --- |
| `tecnologia` | Tecnologia |
| `ciencias_exatas` | Ciências exatas |
| `ciencias_naturais` | Ciências naturais |
| `saude` | Saúde e bem-estar |
| `humanidades` | Humanidades |
| `ciencias_sociais` | Ciências sociais |
| `linguagens` | Idiomas e linguagem |
| `artes` | Artes e cultura |
| `negocios` | Negócios e gestão |
| `educacao` | Educação |
| `outros` | Outros |

Esses identificadores são sugestões de valores de enum para o futuro banco. O perfil permite várias áreas, portanto elas exigem uma coleção ou relacionamento compatível no banco, não um único valor. As contas locais antigas podem conter nomes de assuntos livres; eles continuam visíveis e precisam de uma estratégia de migração antes de serem enviados a uma API que aceite somente o enum. A escolha `outros` não armazena texto livre.

### Canvases, cartões e conexões: endpoints propostos

Hoje todas essas operações são locais em `CanvasStore`. Para sincronizá-las, a API precisará identificar o usuário pela sessão e verificar, em **cada** operação, se o canvas pertence a ele. `canvasId`, `noteId` e `linkId` são parâmetros de caminho.

#### Modelos de resposta

Um canvas completo, usado nas respostas `200` e `201` indicadas abaixo:

```json
{
  "id": "canvas-1",
  "title": "Java",
  "area": "Programação",
  "color": "cobalto",
  "pinned": false,
  "updatedAt": 1735689600000,
  "notes": [
    {
      "id": "note-1",
      "title": "Classes",
      "body": "Uma classe define um tipo.",
      "content": "<p>Uma classe define um tipo.</p>",
      "subject": "Java",
      "color": "papel",
      "x": 120,
      "y": 80
    }
  ],
  "links": []
}
```

`updatedAt` é timestamp Unix em **milissegundos**, como no modelo atual. `content` é HTML opcional; `body` é texto simples usado na busca e contagem. Os dois devem representar o mesmo conteúdo: o contrato proposto permite enviar ambos no mesmo `PATCH`, com validação e sanitização do HTML no servidor. Defina uma lista de tags e atributos permitidos compatível com Tiptap; não confie em HTML enviado pelo cliente. Uma conexão tem o formato `{ "id": "link-1", "from": "note-1", "to": "note-2" }`.

Para evitar perda de alterações entre abas ou dispositivos, as respostas que retornam um canvas devem incluir um cabeçalho `ETag` forte, por exemplo `"v7"`. Todas as alterações em canvas existente, inclusive seus cartões e conexões, enviam `If-Match` com a última versão. A API atualiza o canvas atomicamente e retorna o novo `ETag`; versão antiga gera `412`, e cabeçalho ausente gera `428`. O cliente deve serializar alterações do mesmo canvas e tratar conflitos explicitamente.

| Operação | Requisição proposta | Sucesso proposto | Erros específicos |
| --- | --- | --- | --- |
| Listar canvases | `GET /canvases` | `200 { "items": [<canvas completo>] }`. Inicialmente a busca, filtros e ordenação podem continuar no cliente. | `401 UNAUTHENTICATED`; `403 PROFILE_INCOMPLETE`. |
| Abrir canvas | `GET /canvases/{canvasId}` | `200` com canvas completo e `ETag`. | `404 NOT_FOUND`. |
| Criar canvas | `POST /canvases`: `{ "title": "Java", "area": "Programação", "color": "cobalto" }` | `201` com canvas completo, vazio, `pinned: false` e `ETag`. | `400 VALIDATION_ERROR`. |
| Editar dados ou fixar | `PATCH /canvases/{canvasId}`: campos alterados, por exemplo `{ "title": "Java avançado", "pinned": true }` | `200` com canvas completo e novo `ETag`. | `400 VALIDATION_ERROR`; `404`; `412`; `428`. |
| Duplicar canvas | `POST /canvases/{canvasId}/duplicate`, sem corpo | `201` com a cópia completa e seu `ETag`. Gera novos IDs para canvas, cartões e conexões, atualiza os vínculos e cria a cópia não fixada. | `404`; `412`; `428`. |
| Excluir canvas | `DELETE /canvases/{canvasId}` | `200 { "undoToken": "token-temporario" }`, permitindo desfazer. | `404`; `412`; `428`. |
| Criar cartão | `POST /canvases/{canvasId}/notes`: `{ "x": 120, "y": 80 }` | `201` com `{ "canvas": <Canvas>, "noteId": "note-1" }` e novo `ETag`; cria cartão vazio com cor `papel`. | `400`; `404`; `412`; `428`. |
| Editar ou mover cartão | `PATCH /canvases/{canvasId}/notes/{noteId}`: campos alterados, por exemplo `{ "x": 200, "y": 100 }` ou `{ "body": "Texto", "content": "<p>Texto</p>" }` | `200` com canvas completo e novo `ETag`. | `400`; `404`; `412`; `428`. |
| Excluir cartão | `DELETE /canvases/{canvasId}/notes/{noteId}` | `200 { "undoToken": "token-temporario", "canvas": <canvas completo> }` e novo `ETag`; remove também suas conexões. | `404`; `412`; `428`. |
| Organizar cartões | `PATCH /canvases/{canvasId}/positions`: `{ "positions": [{ "id": "note-1", "x": 0, "y": 0 }] }` | `200` com canvas completo e novo `ETag`; altera todas as posições enviadas atomicamente. | `400`; `404`; `412`; `428`. |
| Conectar cartões | `POST /canvases/{canvasId}/links`: `{ "from": "note-1", "to": "note-2" }` | `201` com canvas completo e novo `ETag`. | `400` para auto-conexão; `404` para cartão ausente; `409 LINK_ALREADY_EXISTS` para ligação duplicada; `412`; `428`. |
| Remover conexão | `DELETE /canvases/{canvasId}/links/{linkId}` | `200 { "undoToken": "token-temporario", "canvas": <canvas completo> }` e novo `ETag`. | `404`; `412`; `428`. |
| Desfazer exclusão | `POST /undo`: `{ "undoToken": "token-temporario" }` | `200` com canvas completo restaurado e seu `ETag`. Para cartão ou conexão, exige `If-Match` da versão atual do canvas. | `409 UNDO_EXPIRED` ou `409 UNDO_CONFLICT`; `404` para token inexistente ou de outra conta; `412`; `428`. |

Nas respostas da tabela, `<canvas completo>` representa o objeto exemplificado acima, não uma string literal. Exceto cadastro e leitura de sessão, essas operações exigem sessão **e** perfil concluído. Além dos erros específicos, aplicam-se as respostas comuns.

O token de desfazer deve ser associado à conta, ter prazo limitado e uso único. Ao restaurar um cartão, restaure também as conexões cujos outros cartões ainda existam; ao restaurar uma conexão, confirme que ambos os cartões ainda existem. Se uma alteração posterior impedir a restauração segura, retorne `UNDO_CONFLICT`, sem sobrescrever dados. Para desfazer organização, o cliente pode enviar as posições anteriores pelo mesmo endpoint, usando o `ETag` atual. O descarte automático de um cartão deixado vazio também deve ser tratado na integração.

#### Regras de dados observadas na interface

- Canvas: título obrigatório com até 60 caracteres; área com até 24 caracteres, padrão `Geral` quando vazia; cores `cobalto`, `coral`, `ceu` e `pessego`.
- Cartão: título com até 80 caracteres, assunto com até 32; cores `papel`, `ceu`, `pessego`, `coral` e `cobalto`. Um cartão recém-criado pode estar vazio.
- Posições são números finitos; conexões só ligam cartões distintos do mesmo canvas e não podem ser duplicadas na ordem inversa.
- Cadastro exige nome e e-mail válidos e senha com pelo menos oito caracteres, letra maiúscula, minúscula, número e símbolo. O servidor deve validar novamente, sem depender da interface.
- A busca atual ignora diferenças de acentos e maiúsculas/minúsculas. Se migrar a busca para a API, preserve esse comportamento.

### Referência detalhada para implementação

Esta seção expande o contrato **proposto** acima, em ordem de uso. Os exemplos de caminhos usam o prefixo `/api/v1`. Nas respostas de erro, use sempre `{ "status": 400, "message": "...", "code": "..." }`, substituindo status, mensagem e código conforme o erro; não são necessários `fields` nem `requestId`.

#### Tipos de dados compartilhados

| Tipo ou campo | Tipo JSON | Regras propostas |
| --- | --- | --- |
| `id`, `canvasId`, `noteId`, `linkId` | `string` | Identificadores gerados pelo servidor. Os exemplos são ilustrativos; não dependem de formato específico. |
| `name` | `string` | Nome obrigatório, sem espaços apenas; a tela limita a 30 caracteres. |
| `email` | `string` | Obrigatório; remover espaços nas extremidades, normalizar para minúsculas e validar formato e limite de 254 caracteres. |
| `password` | `string` | Obrigatória; no cadastro e redefinição, observar as regras descritas em “Regras de dados”. Nunca retornar. |
| `remember`, `pinned` | `boolean` | `true` ou `false`, não strings. |
| `code` de confirmação | `string` | Seis dígitos; string para preservar zeros à esquerda. Diferente do campo `code` das respostas de erro. |
| `challengeId`, `resetToken`, `undoToken` | `string` | Identificadores opacos com finalidade e validade definidas pelo servidor. |
| `goal` | `string` ou `null` | Um dos valores da tabela de objetivos; `null` quando a pergunta foi pulada. |
| `subjects` | `string[]` | Lista dos valores da tabela de áreas; pode estar vazia. Rejeitar valores desconhecidos e duplicados. |
| `profile` | objeto ou `null` | `{ "goal": ..., "subjects": [...] }`; `null` significa cadastro ainda não concluído. |
| `title`, `area`, `subject`, `body`, `content` | `string` | Campos descritos no modelo de canvas; `content` pode estar ausente em cartões antigos. Limites de tamanho de texto rico devem ser definidos pelo servidor e divulgados à interface. |
| `color` | `string` | Um dos valores de cor listados nas regras de dados, conforme o recurso. |
| `x`, `y` | `number` | Coordenadas finitas no canvas; aceitam valores negativos e decimais. |
| `updatedAt` | `number` inteiro | Timestamp Unix em milissegundos, definido pelo servidor. |
| `notes`, `links` | arrays de objetos | Coleções do canvas, inicialmente vazias. |

O objeto `User` público é `{ "name": "Pessoa", "email": "pessoa@exemplo.com", "profile": null }` ou contém um `profile` completo. Não inclui hash, salt ou senha. O objeto `Canvas` é o JSON completo mostrado em “Modelos de resposta”. `ETag: "v7"` e IDs abaixo são exemplos.

#### 1. Inicializar proteção e consultar sessão

**Obter token CSRF:** `GET /api/v1/auth/csrf`, sem corpo.

```http
HTTP/1.1 200 OK
Content-Type: application/json
Set-Cookie: <cookie de sessão anônima ou autenticada>

{"token":"token-csrf"}
```

O token é associado à sessão que o recebeu. Todas as requisições com `POST`, `PUT`, `PATCH` ou `DELETE` nos exemplos seguintes enviam `X-CSRF-Token: token-csrf` e o cookie correspondente. O navegador administra o cookie; o Angular envia credenciais. Após autenticar, renovar a sessão ou sair, obtenha um token novo. `403 CSRF_INVALID` indica token inválido; `500`/`503` indicam falha de servidor.

**Restaurar sessão:** `GET /api/v1/me`, sem corpo, enviando o cookie.

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"user":{"name":"Pessoa","email":"pessoa@exemplo.com","profile":null}}
```

Com perfil preenchido, retorne o objeto de perfil no mesmo campo. `401 UNAUTHENTICATED` direciona para login. Com sessão válida e perfil `null`, o cliente retoma as perguntas, sem pedir uma nova senha.

#### 2. Cadastrar e confirmar a conta

**Iniciar cadastro:** `POST /api/v1/auth/signup`.

```json
{"name":"Pessoa","email":"pessoa@exemplo.com","password":"Exemplo#123"}
```

Resposta `202`: `{"challengeId":"desafio-cadastro","message":"Se possível, enviaremos instruções."}`. A resposta é neutra inclusive para e-mail já cadastrado. `400 VALIDATION_ERROR` indica dados inválidos; `429 RATE_LIMITED` indica excesso de tentativas. O servidor guarda o cadastro pendente, envia o código somente quando aplicável e não deve criar sessão antes da confirmação.

**Confirmar cadastro:** `POST /api/v1/auth/verify`.

```json
{"challengeId":"desafio-cadastro","purpose":"signup","code":"123456"}
```

Resposta `200`: `{"user":{"name":"Pessoa","email":"pessoa@exemplo.com","profile":null}}`, com cookie de sessão. O desafio e o código são consumidos. `409 INVALID_OR_EXPIRED_CODE` cobre código incorreto, expirado, usado, desafio inválido ou finalidade errada; `429 RATE_LIMITED` cobre excesso de tentativas. A conta já pode consultar `/me`, mas precisa concluir o perfil para acessar canvases.

**Reenviar código:** `POST /api/v1/auth/resend-code` com `{"challengeId":"desafio-cadastro"}`. Resposta `202`: `{"message":"Se possível, enviaremos instruções."}`. A resposta é neutra quando o desafio não pode ser usado. Quando um novo código é emitido, o anterior deixa de valer. Em excesso de tentativas, retornar `429 RATE_LIMITED` e, quando aplicável, `Retry-After`.

#### 3. Entrar, recuperar a senha e sair

**Entrar:** `POST /api/v1/auth/login`; corpo e respostas completas estão em “Login: exemplo completo”. `remember` define a duração do cookie e da sessão. Erros esperados: `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `429 RATE_LIMITED`, além dos erros comuns.

**Solicitar recuperação:** `POST /api/v1/auth/forgot-password` com `{"email":"pessoa@exemplo.com"}`. Resposta `202`: `{"challengeId":"desafio-recuperacao","message":"Se possível, enviaremos instruções."}`, exista ou não a conta. Erros: `400 VALIDATION_ERROR` e `429 RATE_LIMITED`.

**Confirmar recuperação:** `POST /api/v1/auth/verify` com `{"challengeId":"desafio-recuperacao","purpose":"reset","code":"123456"}`. Resposta `200`: `{"resetToken":"token-temporario"}`. Erros: `409 INVALID_OR_EXPIRED_CODE` e `429 RATE_LIMITED`. O token só autoriza a redefinição, não abre sessão.

**Trocar senha:** `POST /api/v1/auth/reset-password` com `{"resetToken":"token-temporario","password":"NovaSenha#123"}`. Resposta `200` com `{"user":<User>}` e novo cookie de sessão persistente; `<User>` representa o objeto público descrito acima. Erros: `400 VALIDATION_ERROR`, `409 INVALID_OR_EXPIRED_RESET_TOKEN` e `429 RATE_LIMITED`. Consumir o token, revogar sessões anteriores e exigir novo token CSRF depois da troca de sessão.

**Sair:** `POST /api/v1/auth/logout`, sem corpo. Resposta `204`, sem JSON, com revogação da sessão e remoção do cookie. `403 CSRF_INVALID` não deve ser interpretado como logout concluído. Enquanto não houver confirmação, a interface deve informar a falha em vez de afirmar que a sessão do servidor foi encerrada.

#### 4. Concluir o perfil

`PUT /api/v1/me/profile`, com cookie de sessão, substitui as respostas das perguntas iniciais:

```json
{"goal":"carreira","subjects":["tecnologia","linguagens"]}
```

Resposta `200`:

```json
{"user":{"name":"Pessoa","email":"pessoa@exemplo.com","profile":{"goal":"carreira","subjects":["tecnologia","linguagens"]}}}
```

As duas perguntas podem ser puladas: enviar `{"goal":null,"subjects":[]}`. `400 VALIDATION_ERROR` cobre enum desconhecido ou lista inválida; `401 UNAUTHENTICATED`, sessão ausente. Essa operação deve aceitar perfil ainda incompleto; apenas depois dela o cliente carrega a biblioteca. A escolha de tema desta etapa continua no navegador e não faz parte deste endpoint.

#### 5. Carregar, criar e organizar a biblioteca

**Listar:** `GET /api/v1/canvases`, com cookie e sem corpo. Resposta `200`: `{"items":[]}` quando não houver canvas; caso contrário, `items` contém objetos `Canvas` completos. `401 UNAUTHENTICATED` indica sessão inválida e `403 PROFILE_INCOMPLETE` indica perfil pendente. Inicialmente a interface calcula busca, filtro de área, ordenação e destaque mais recente a partir desses dados.

**Abrir:** `GET /api/v1/canvases/canvas-1`. Resposta `200` com objeto `Canvas` e cabeçalho `ETag: "v1"`; `404 NOT_FOUND` cobre canvas inexistente ou de outra conta. Antes de editar um canvas vindo da lista, consulte este endpoint para obter sua versão, pois o ETag da resposta de lista não representa versões individuais.

**Criar:** `POST /api/v1/canvases`:

```json
{"title":"Java","area":"Programação","color":"cobalto"}
```

Resposta `201` com o novo `Canvas`, `notes: []`, `links: []`, `pinned: false`, `ETag: "v1"` e `Location: /api/v1/canvases/canvas-1`. `400 VALIDATION_ERROR` indica dados inválidos. Caso a área seja omitida ou vazia, aplicar `Geral`.

**Editar ou fixar:** `PATCH /api/v1/canvases/canvas-1`, com `If-Match: "v1"`. Enviar somente campos a alterar:

```json
{"title":"Java avançado","area":"Tecnologia","color":"coral","pinned":true}
```

Resposta `200` com `Canvas` atualizado e novo `ETag`. Os campos aceitos são `title`, `area`, `color` e `pinned`; `PATCH` vazio ou campo desconhecido gera `400 VALIDATION_ERROR`. O cliente pode enviar apenas `{"pinned":false}` para desafixar. `404`, `412 VERSION_CONFLICT` e `428 PRECONDITION_REQUIRED` seguem o contrato comum.

**Duplicar:** `POST /api/v1/canvases/canvas-1/duplicate`, sem corpo e com `If-Match` da origem. Resposta `201` com cópia completa, `ETag` e `Location` do novo canvas. A cópia tem novos IDs, ligações apontando para os novos cartões, título terminado em ` (cópia)` e não fica fixada. Se o título com o sufixo ultrapassar 60 caracteres, retornar `400 TITLE_TOO_LONG`; a interface deve pedir que o usuário renomeie o canvas antes de duplicá-lo.

**Excluir:** `DELETE /api/v1/canvases/canvas-1`, sem corpo e com `If-Match`. Resposta `200`: `{"undoToken":"token-temporario"}`. O canvas deixa de aparecer imediatamente; o token permite a restauração pelo fluxo de desfazer. As ações de duplicar e excluir também podem retornar `404`, `412` ou `428`.

#### 6. Criar, escrever, mover e excluir cartões

As operações abaixo usam cookie, CSRF e `If-Match` da versão atual do canvas. Quando retornam `Canvas`, o ETag da resposta é a nova versão a ser usada na próxima alteração.

**Criar cartão:** `POST /api/v1/canvases/canvas-1/notes`:

```json
{"x":120,"y":80}
```

Resposta `201` com `{"canvas":<Canvas>,"noteId":"note-1"}` e `ETag: "v2"`; `<Canvas>` representa o objeto completo atualizado. `noteId` identifica o cartão recém-criado; ele começa com título, corpo e assunto vazios, cor `papel` e sem `content`. `400` indica coordenadas inválidas; `404`, `412` e `428` seguem as regras comuns.

**Editar:** `PATCH /api/v1/canvases/canvas-1/notes/note-1`, com `If-Match: "v2"`:

```json
{"title":"Classes","subject":"Java","body":"Uma classe define um tipo.","content":"<p>Uma classe define um tipo.</p>","color":"ceu"}
```

Resposta `200` com `Canvas` completo e novo `ETag`. Os campos aceitos são `title`, `subject`, `body`, `content`, `color`, `x` e `y`; nenhum precisa ser enviado quando não mudar. Para alterar texto formatado, enviar `body` e `content` juntos. O servidor sanitiza o HTML e garante consistência com o texto simples; uma estratégia é gerar `body` a partir do HTML sanitizado usando regras compatíveis com o editor. Texto antigo sem `content` continua legível; não substituir conteúdo existente silenciosamente. `400` cobre cor, campos ou dados inválidos; `404`, `412` e `428` seguem as regras comuns.

**Mover:** o mesmo `PATCH` aceita `{"x":200,"y":100}`. Resposta `200` com canvas e novo ETag. O movimento e o zoom da câmera em si são apenas locais e não alteram as coordenadas persistidas.

**Organizar em lote:** `PATCH /api/v1/canvases/canvas-1/positions`:

```json
{"positions":[{"id":"note-1","x":0,"y":0},{"id":"note-2","x":328,"y":0}]}
```

Resposta `200` com canvas completo e novo ETag. Validar todos os IDs e posições e aplicar o lote atomicamente. `400` cobre lista inválida, IDs repetidos ou coordenadas inválidas; `404` cobre cartão/canvas não encontrado; `412`/`428` tratam concorrência. Para desfazer a organização, enviar as posições anteriores no mesmo endpoint, com a versão corrente; se houver conflito, pedir resolução ao usuário.

**Excluir cartão:** `DELETE /api/v1/canvases/canvas-1/notes/note-1`, sem corpo. Resposta `200` com `{"undoToken":"token-temporario","canvas":<Canvas>}` e novo ETag; `<Canvas>` representa o objeto completo, não uma string JSON. A exclusão remove as ligações relacionadas. Erros: `404`, `412` e `428`. Um cartão recém-criado deixado vazio é descartado pelo cliente ao fechar a escrita; ao integrar a API, aplicar a exclusão também no servidor.

#### 7. Conectar e desconectar cartões

**Criar conexão:** `POST /api/v1/canvases/canvas-1/links`, com `If-Match`:

```json
{"from":"note-1","to":"note-2"}
```

Resposta `201` com canvas completo e novo ETag. O servidor atribui um `id` à conexão. Validar que os cartões são distintos e pertencem ao canvas. `400 VALIDATION_ERROR` cobre auto-conexão; `404 NOT_FOUND`, cartão ou canvas indisponível; `409 LINK_ALREADY_EXISTS`, ligação já existente em qualquer ordem; `412`/`428`, problema de versão.

**Remover conexão:** `DELETE /api/v1/canvases/canvas-1/links/link-1`, sem corpo e com `If-Match`. Resposta `200` com `{"undoToken":"token-temporario","canvas":<Canvas>}` e novo ETag. Erros: `404`, `412` e `428`.

#### 8. Desfazer e tratar concorrência

**Restaurar uma exclusão:** `POST /api/v1/undo`:

```json
{"undoToken":"token-temporario"}
```

Para cartão ou conexão, enviar `If-Match` com a versão atual do canvas; para restaurar um canvas excluído, não há canvas ativo ao qual aplicar esse cabeçalho. Resposta `200` com `Canvas` completo restaurado e ETag. `404` cobre token desconhecido ou de outra conta; `409 UNDO_EXPIRED` cobre prazo vencido ou token já usado; `409 UNDO_CONFLICT` cobre restauração incompatível com alterações posteriores; `412`/`428` aplicam-se quando a restauração exige versão. O prazo e o armazenamento do token precisam ser definidos no servidor; a interface atual mostra a opção por sete segundos.

Em qualquer `412 VERSION_CONFLICT`, obter novamente `GET /canvases/{canvasId}`, preservar a edição pendente e oferecer resolução de conflito antes de reenviar. Não substituir automaticamente conteúdo de outro dispositivo. Em `401`, guardar alterações ainda não confirmadas antes de solicitar novo login.

#### 9. Busca, aparência e outras interações

Estas rotinas **não precisam de endpoint no contrato inicial**:

| Funcionalidade | Comportamento e dados |
| --- | --- |
| Busca da biblioteca e do editor | Filtra localmente títulos, áreas, assuntos e corpos de cartões carregados. A comparação ignora acentos e diferenças de maiúsculas/minúsculas. |
| Filtro e ordenação da biblioteca | Área, recentes, nome e quantidade de cartões são calculados localmente; fixados aparecem primeiro. A alteração de `pinned` usa `PATCH /canvases/{id}`. |
| Destaque e miniaturas | Calculados a partir de `updatedAt`, cartões e posições retornados em `GET /canvases`. |
| Escrita, formatação e Markdown | A edição ocorre localmente; o resultado é persistido por `PATCH /notes/{noteId}` dentro do caminho completo do canvas. O backend recebe HTML sanitizável e texto, não precisa interpretar Markdown. |
| Zoom, deslocamento e enquadramento | Estado temporário da câmera no navegador; sem endpoint ou persistência no contrato inicial. |
| Tema, animações, fundo da escrita e visualização | Preferências locais do navegador; não são parte de `profile` nem sincronizadas entre dispositivos. |
| Guias e mascote | Experiência local; o estado dos guias vistos fica no navegador. |

#### Requisitos de persistência e integração

- Relacionar cada canvas a um usuário; cartões e conexões pertencem ao canvas. Validar propriedade mesmo quando os IDs são conhecidos.
- Garantir unicidade de e-mail normalizado e de conexão não direcionada dentro do canvas; aplicar as validações também sob concorrência.
- Armazenar senha com hash de senha apropriado no servidor, como Argon2id ou BCrypt, e nunca registrar senha, código ou token em logs. Definir validade, limite de tentativas e revogação de sessões.
- Persistir `updatedAt`, versão e alterações em uma transação. As respostas `201`/`200` devem refletir o estado realmente confirmado pelo banco.
- Guardar HTML sanitizado e sua representação em texto simples de forma consistente. A lista de permissões de HTML deve suportar os formatos usados pelo editor, incluindo tabelas e blocos de código, sem permitir scripts ou URLs perigosas.
- Preservar dados locais antigos durante a transição, incluindo assuntos personalizados que não fazem parte do enum. Definir importação, conflitos e backup antes de apagar dados do navegador.
- Se implementar idempotência para tentativas após timeout, definir cabeçalho, escopo por usuário e operação, prazo e comportamento de repetição antes de usá-la; ela não existe na aplicação atual.

### Integração e cuidados de implementação

1. Substituir a simulação de `Auth` por chamadas HTTP, implementar `GET /me` na inicialização e tornar os guardas compatíveis com o carregamento assíncrono da sessão. O fluxo atual diferencia conta inexistente e senha incorreta; adequar a tela às respostas neutras.
2. Adaptar `CanvasStore`, que hoje tem operações síncronas em memória, para carregar e persistir no servidor, enviar credenciais, CSRF e versões, e exibir estados de carregamento e falha. Não basta trocar o corpo dos métodos sem ajustar seus consumidores.
3. Atualizar as mensagens “Salvo neste navegador” e os fluxos de desfazer para refletir o estado real da sincronização. Não indicar sucesso antes da confirmação do servidor.
4. Definir estratégia de migração dos dados locais por conta, com consentimento, tratamento de conflitos e backup antes de apagá-los. A API proposta não importa dados automaticamente. Tema, animação, fundo da escrita e modo de visualização continuam locais, a menos que uma API de preferências seja criada.
5. Em caso de timeout, manter o conteúdo pendente. Antes de repetir uma criação ou exclusão, consultar o estado ou implementar chaves de idempotência no cliente e no servidor; não repetir cegamente operações que possam ter sido concluídas.
6. Registrar erros sem dados sensíveis, aplicar limites de requisição e testar validação, autorização entre contas, expiração de sessão, indisponibilidade, concorrência e recuperação de dados.

Os caminhos e formatos acima são uma base de implementação e podem ser formalizados em OpenAPI quando as decisões de servidor forem definidas. Atualmente não há política de retry, circuit breaker, gateway ou endpoints de observabilidade implementados neste front-end.

## Verificar

```bash
npm test
npm run build
```
