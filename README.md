# Cálculo em Missões

Esboço (**Vue 3 + Vite**) de um app gamificado de matemática para Introdução ao Cálculo (TADS / UDESC).

## Executar

Com Node.js 24.12 ou mais novo (exigido pelo SDK do Firebase) instalado:

```sh
npm install
npm run dev
```

Acesse a URL local exibida no terminal (por padrão `http://localhost:5173`).

> Atenção: salve os arquivos `.json` em UTF-8 **sem BOM**. O `Set-Content`/`Out-File` do Windows PowerShell 5 adiciona um BOM, e isso pode quebrar o parse de JSON.

## Estrutura de componentes (`src/components/`)

Cada componente fica em um arquivo separado:

- `AppButton.vue` – botão principal com variações (`primary`, `success`, `danger`, `ghost`)
- `AppIcon.vue` – ícones vetoriais SVG
- `BadgeTile.vue` – cartão de emblema (desbloqueado ou bloqueado)
- `BottomNav.vue` – barra de navegação inferior
- `FunctionGraph.vue` – gráfico cartesiano em SVG para questões de funções
- `LessonExitModal.vue` – modal de confirmação ao sair da lição
- `LessonHelpModal.vue` – modal para enviar pedido de ajuda à monitoria
- `LessonResultCard.vue` – cartão de métrica na conclusão da lição
- `PathNode.vue` – nó da trilha de aprendizagem e troféu do módulo
- `ProfileStatCard.vue` – cartão de estatística no perfil
- `ProgressBar.vue` – barra de progresso
- `QuestsTab.vue` e `BadgesTab.vue` – abas de missões diárias e coleção de emblemas
- `StatPill.vue` – indicadores do topo da trilha

## Telas (baseadas no `Wireframes.pdf`)

| Wireframe | Arquivo | O que faz |
|---|---|---|
| Cadastro | `src/screens/LoginScreen.vue` | Nome, e-mail `@edu.udesc.br` ou `@udesc.br` (RN01) e senha; confirmação por e-mail simulada (RF02) |
| Tela 1 – Trilha | `src/screens/PathScreen.vue` | Caminho sinuoso com lições bloqueadas, disponíveis e concluídas (RF04, RN02); ofensiva, XP e emblemas no topo |
| Tela 2 – Missões | `src/screens/QuestsScreen.vue` | Boas-vindas com mascote, missões diárias (RF09) e próximas lições |
| Tela 3 – Emblemas | `src/screens/QuestsScreen.vue` | Grade de emblemas de maestria e de metas (RF08) |
| Tela 4 – Exercício | `src/screens/LessonScreen.vue` | Saída, barra de progresso, enunciado, gráfico de apoio, 4 alternativas, feedback com dica (RF05, RF06) e pedido de ajuda com o status "Aguardando atendimento" (RF07, RN04) |
| Tela 5 – Perfil | `src/screens/ProfileScreen.vue` | Avatar, nome, estatísticas, vitrine de emblemas e pedidos de ajuda (RF03) |

## Visual

- Fundo branco e paleta tirada do mascote: vermelho (marca e navegação), azul (ações principais), amarelo (XP, missões e troféus) e verde (acerto). As cores ficam em `src/theme.js` e `src/style.css`.
- As variações do mascote em `static/` foram convertidas para PNG com fundo transparente em `assets/mascote/`. Os originais continuam em `static/`. Cada módulo da trilha tem um mascote próprio, e o mascote reage ao acerto, ao erro, ao pedido de ajuda, à saída da lição e à conclusão.

O conteúdo fica em `src/data.js`: 4 módulos (Fundamentos, Equações, Funções e Funções exponenciais), com 2 lições de 3 questões cada.

## Integração Firebase

- Autenticação institucional (`@edu.udesc.br` para alunos, `@udesc.br` para professores) com verificação de e-mail via Firebase Auth (`src/services/authService.js`).
- Persistência em Cloud Firestore (`users`, `roleGrants`, `classes`, `classProgress`, `modules`, `lessons`, `exercises`, `attempts`, `helpTickets`) com regras em `firestore.rules` e índices em `firestore.indexes.json`.
- Notas, XP, ofensiva, emblemas e o progresso das missões diárias são calculados por turma (`classProgress/{turma}_{aluno}`).

### Configuração

1. Copie `.env.example` para `.env` e preencha `VITE_FIREBASE_*` com os dados do app Web (console do Firebase → Configurações do projeto). No GitHub, cadastre as mesmas variáveis como secrets, junto com `FIREBASE_SERVICE_ACCOUNT_ARARATIMETICA`.
2. No console, ative o login por **E-mail/senha** em Authentication → Método de login.
3. Publique regras e índices:
   ```sh
   npm install -g firebase-tools
   firebase login
   firebase deploy --only firestore:rules,firestore:indexes
   ```

### Edição e exclusão

O professor edita e exclui turmas, módulos, lições e exercícios pelo botão "Editar" na tela Turmas. Excluir um módulo ou lição apaga o que está dentro dele; excluir a turma pede o nome como confirmação e apaga conteúdo, progresso e pedidos de ajuda da turma.

### Entrada na turma por código

- Ao criar uma turma, o app gera um código de 6 caracteres (sem 0/O e 1/I/L). Ele aparece na aba Turmas, com os botões "Copiar" e "Gerar novo código". Gerar um novo código invalida o anterior; turmas antigas sem código ganham um pelo mesmo botão.
- O aluno digita o código na aba Trilha ("+ Entrar com código"). Precisa estar com o e-mail confirmado.
- Coleções: `classCodes/{código}` aponta para a turma (só consulta direta, sem listagem) e `classJoins/{turma}_{aluno}` registra a entrada; as regras só deixam o aluno se adicionar à turma se esse registro tiver o código atual.
- Alunos só entram pelo código. A lista de e-mails na aba Turmas ficou apenas para monitores.

### Professores

Quem se cadastra com e-mail **`@udesc.br`** (servidor da UDESC) entra como professor automaticamente; **`@edu.udesc.br`** entra como aluno. Ninguém precisa mexer no banco: as regras do Firestore leem o e-mail do token do Firebase Auth e só liberam as ações de professor depois que o e-mail é confirmado.

- Monitores continuam sendo alunos (`@edu.udesc.br`) vinculados pelo professor na aba Turmas → Pessoas.
- Concessões antigas em `roleGrants` (`role: "professor"`) e a custom claim `role: "professor"` continuam valendo, para casos de exceção.

Contas de teste que precisam pular a confirmação de e-mail usam a custom claim `skipEmailVerification: true`, definida pelo Admin SDK (`admin.auth().setCustomUserClaims(uid, { skipEmailVerification: true })`). Não existe mais senha fixa para isso.

### Deploy

- Manual: `npm run build` e `firebase deploy --only hosting`.
- Automático: push na branch `dev` publica no canal `live`; pull requests geram um link de preview.
