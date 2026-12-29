# Telescopia

Telescopia é uma aplicação web em Angular para criar mapas de estudo. O usuário organiza assuntos em canvases infinitos, escreve anotações em cartões e conecta ideias por meio de linhas.

O projeto é uma aplicação front-end independente: não possui API própria nem banco de dados remoto. Contas, sessões, preferências e conteúdos são simulados e armazenados no `localStorage` ou `sessionStorage` do navegador.

## Funcionalidades

### Contas e sessão

- Cadastro com nome, e-mail e senha.
- Confirmação simulada de e-mail; o código de demonstração é `000000`.
- Login com opção de lembrar a sessão ou mantê-la apenas na aba atual.
- Recuperação de senha em fluxo local.
- Perguntas iniciais sobre objetivo de estudo e assuntos de interesse.
- Objetivos e áreas predefinidos, com opção “Outros”; os identificadores sugeridos para o futuro banco estão no [README](README.md#autenticação-e-perfil-endpoints-propostos).
- Preservação na biblioteca de assuntos personalizados salvos antes dessa mudança.
- Proteção das rotas internas por guardas de sessão.
- Separação dos canvases por conta.

A autenticação ainda é uma demonstração. Ela não envia e-mails, não consulta um servidor e não deve ser usada com uma senha real ou reutilizada.

### Biblioteca

A página inicial reúne todos os canvases da conta.

- Criar, editar, duplicar, fixar, buscar e excluir canvases.
- Filtrar por área de estudo e ordenar por atividade, nome ou quantidade de cartões.
- Alternar entre apresentação em capas e em lista.
- Abrir o canvas mais recentemente alterado em destaque por meio de uma visualização em forma de telescópio.
- Ver uma saudação personalizada de acordo com o horário.
- Criar rapidamente um canvas a partir dos assuntos do perfil.

As ações de exclusão exibem uma mensagem temporária com opção de desfazer.

### Editor de canvas

Cada canvas é um espaço bidimensional sem bordas visíveis.

- Criar cartões pelo botão da barra de ferramentas ou com duplo clique no fundo.
- Arrastar cartões com o mouse ou move-los pelas teclas de seta quando estão em foco.
- Arrastar o fundo para mover a câmera.
- Aproximar e afastar com pinça, roda do mouse combinada com `Ctrl`/`Cmd`, ou controles da interface.
- Ajustar a visualização para enquadrar todos os cartões.
- Organizar automaticamente os cartões em colunas balanceadas.
- Buscar por título, assunto ou texto e navegar pelos resultados.
- Renomear o canvas.
- Alternar tema claro ou escuro.

No mobile, o editor abre em uma visão próxima do primeiro cartão quando o canvas não cabe legivelmente na tela.

### Cartões e escrita

Cada cartão pode conter:

- Título.
- Assunto.
- Texto rico em HTML.
- Versão em texto simples usada em busca e contagem de palavras.
- Cor.
- Coordenadas `x` e `y` dentro do canvas.

A tela de escrita usa Tiptap e oferece:

- Títulos.
- Negrito, itálico, sublinhado e risco.
- Listas comuns e numeradas.
- Citações.
- Código em linha e blocos de código com indentação por Tab.
- Contagem de palavras.
- Fundo amarelado, branco ou preto.
- Navegação rápida para cartões conectados.
- Atalhos `Ctrl/Cmd + B`, `I`, `U` e `E`.
- Fechamento com `Esc`.

Uma animação amplia o editor a partir da posição original do cartão. A animação é desativada quando o usuário configura redução de movimento no sistema.

### Conexões

- Arrastar a estrela de um cartão até outro cria uma conexão.
- Também é possível selecionar uma estrela e depois outra por clique ou teclado.
- Cada ligação é bidirecional para efeitos de navegação e visualização.
- Não são permitidas ligações entre o mesmo cartão nem ligações duplicadas.
- A exclusão de um cartão remove suas ligações.
- Um ponto no meio de uma linha permite desfazer a conexão.

### Aparência e acessibilidade

- Tema claro, escuro ou automático conforme o sistema.
- Preferência global de animação.
- Fundo da escrita configurável.
- Estados de foco visíveis.
- Rotulagem e funções de diálogo e caixa de texto adequadas.
- Guias passo a passo para biblioteca e editor.
- Busca por teclado com `Ctrl/Cmd + K`.
- Navegação por teclado em cartões e ações.

Os guias são exibidos uma vez por página e podem ser reabertos pela interface.

## Estrutura do projeto

```text
src/
  main.ts                 Inicialização da aplicação Angular.
  styles.css              Tailwind CSS 4 e estilos globais compartilhados.
  app/
    app.ts                Componente raiz e avisos/toasts.
    app.config.ts         Configuração global e provedor de rotas.
    app.routes.ts         Rotas da aplicação.
    login/                Fluxos de entrada e criação de conta.
    library/              Biblioteca e destaque dos canvases.
    editor/               Canvas, câmera, cartões e escrita.
    shared/               Estado, autenticação, modelos e componentes reutilizáveis.
public/
  nuvens/                 Recursos visuais usados no fundo.
```

### Pastas principais

#### `login`

Contém:

- Formulário de entrada e cadastro.
- Recuperação de senha.
- Confirmação por código.
- Seleção de objetivo de estudo.
- Seleção de assuntos.
- Escolha de tema.
- Mascote, campos, botões e cenário animado do céu.

#### `library`

Contém a biblioteca, a prévia de canvas, os filtros, a ordenação e a experiência visual do telescópio.

O componente calcula:

- Canvas em destaque.
- Áreas existentes e suas quantidades.
- Resultados da busca.
- Ordenação por fixados e pela opção escolhida.
- Mensagens de saudação.

#### `editor`

Contém o mapa infinito e seus principais recursos:

- `editor.ts`: cartões, ligações, busca, organização e atalhos.
- `camera.ts`: pan, zoom, inércia e enquadramento.
- `writer.ts`: editor rico baseado em Tiptap.
- `link-line.ts`: cálculo das linhas entre cartões.

#### `shared`

Inclui os serviços e componentes reutilizáveis:

- `auth.ts`: conta, sessão e guardas de rota.
- `canvas-store.ts`: dados dos canvases e persistência.
- `models.ts`: tipos e funções de pesquisa dos dados.
- `appearance.ts`: tema, papel da escrita e animação.
- `canvas-dialog.ts`: criação e edição de canvas.
- `canvas-preview.ts`: miniatura de canvas.
- `guide.ts`: guia em etapas.
- Componentes de tema, movimento e interface.

## Rotas

| Caminho | Componente | Acesso |
| --- | --- | --- |
| `/` | Biblioteca | Exige sessão criada e perfil concluído |
| `/entrar` | Login e cadastro | Disponível para visitantes |
| `/canvas/:id` | Editor | Exige sessão criada e perfil concluído |
| Qualquer outro caminho | Redirecionamento para `/` | Conforme a sessão |

As rotas usam carregamento preguiçoso para o login e o editor. O componente raiz usa transições de visualização e posiciona a animação da página na posição do último clique.

## Dados e persistência

Os dados são registrados em sinais do Angular e validados antes de serem carregados.

### Chaves principais

- `telescopia-sessao`: sessão atual no `localStorage` ou `sessionStorage`.
- `telescopia-contas`: contas locais simuladas.
- `telescopia-canvases`: canvases sem conta.
- `telescopia-canvases:<e-mail>`: canvases da conta correspondente.
- `telescopia-tema`: tema escolhido.
- `telescopia-fundo-escrita`: fundo da tela de escrita.
- `telescopia-movimento`: preferência de animação.
- `telescopia-view`: modo da biblioteca.
- `telescopia-guia-*`: estado dos guias já vistos.

### Modelo de dados

`StudyCanvas` representa um assunto e contém título, área, cor da capa, estado de fixação, data de atualização, cartões e ligações.

`StudyNote` representa um cartão e contém:

- Identificador.
- Título.
- Texto simples.
- Texto rico opcional.
- Assunto.
- Cor.
- Coordenadas.

`NoteLink` representa uma conexão por meio dos identificadores dos dois cartões.

Ao trocar de conta, o store abre a chave correspondente. Os canvases criados antes da existência de contas são migrados para a primeira conta aberta.

As alterações são persistidas com atraso curto para evitar salvar a cada tecla. Ainda assim, a página tenta salvar imediatamente ao ficar oculta ou ao sair. Textos inválidos ou dados ilegíveis podem gerar uma cópia de backup antes de serem substituídos.

## Tecnologia

- Angular 22.
- Angular Router.
- Angular Signals e serviços injetáveis.
- RxJS.
- TypeScript 6.
- Tailwind CSS 4.
- Tiptap 3.
- Fontes locais Fontsource.
- Vitest para testes unitários.
- Angular CLI para build e desenvolvimento.

Não há framework de componentes externo para dialogs, popovers ou formulários; a interface usa recursos modernos do navegador como `<dialog>`, view transitions e o CSS Popover API.

## Execução

Pré-requisitos:

- Node.js compatível com Angular 22.
- npm.

Instalação e execução:

```bash
npm install
npm start
```

O endereço padrão é `http://localhost:4200/`.

Build de produção:

```bash
npm run build
```

Testes:

```bash
npm test
```

## Limitações conhecidas

- Todos os dados vivem no navegador; limpar os dados do site remove contas e canvases.
- Não existe sincronização entre dispositivos ou compartilhamento de canvas.
- A senha usa hash local, mas a implementação não substitui a segurança de um backend.
- O código de confirmação sempre é `000000`.
- Não há recuperação segura de conta por e-mail.
- Dados armazenados no navegador podem ser editados pelo usuário.
- Não há exportação, importação ou histórico de versões implementado.

Para uso real em produção, os métodos de `src/app/shared/auth.ts` devem ser substituídos por endpoints HTTP com validação no servidor, cookies seguros, hash robusto de senhas, expiração de códigos e armazenamento persistente.
