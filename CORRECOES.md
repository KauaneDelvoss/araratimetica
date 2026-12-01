# Correções pendentes

Lista de problemas encontrados e ajustes a fazer. Marque `[x]` quando corrigir.

## Bugs

### 1. Nota de participação do aluno mistura todas as turmas
- [x] Perfil do aluno: emblemas, XP e nota calculados só com a turma selecionada (falta testar no app com dados reais)
- [x] Tela da professora: nota errada (2,00) no primeiro acesso, corrige só após "Atualizar" (falta testar no app)
- [x] Tela da professora: aluno vinculado sem atividade não aparece na turma (falta testar no app)

**Como reproduzir**
1. Aluno conclui a trilha de uma turma (turma da Kauane). A nota no perfil fica 10.
2. Professora vincula o mesmo aluno a uma turma nova.
3. Aluno seleciona a turma nova sem fazer nada. A nota no perfil vira **1,5**.
4. No perfil da professora, a turma antiga aparece com **2,00** no primeiro acesso e só vai para **10** depois de clicar em "Atualizar".
5. A nota de 1,5 da turma nova não aparece para a professora.

**Causa provável**
- O perfil do aluno (`src/App.vue`, `progress` e `badges`) calcula a nota com o progresso **global** do documento `users/{uid}` (lições concluídas, XP, lições perfeitas) e com os pedidos de ajuda de todas as turmas. Só os módulos são da turma ativa.
- Na turma nova, o aluno tem 0 emblemas de maestria e mantém 3 dos 4 emblemas de meta conquistados na outra turma: `0,2 × 3/4 × 10 = 1,5`. Por isso a nota não começa em zero.
- A tela da professora (`getClassAnalytics` em `src/services/classService.js`) usa o progresso **por turma** (`classProgress/{classId}_{uid}`), por isso as duas telas mostram notas diferentes.
- O aluno não aparece na turma nova para a professora porque o documento `classProgress` só é criado na primeira tentativa de exercício.
- O 2,00 no primeiro acesso indica que a análise roda com a lista de módulos de outra turma (ou ainda vazia) e só usa a lista certa após "Atualizar". Com 0 de maestria e as 4 metas, a nota fica `0,2 × 10 = 2,0`.

**O que deve acontecer**
- A nota, os emblemas e a conclusão do aluno devem ser calculados por turma, nas duas telas, com o mesmo resultado.
- Ao entrar numa turma nova, a nota deve começar em 0.
- O aluno vinculado deve aparecer na turma da professora mesmo sem atividade (nota 0).
- A tela da turma deve mostrar a nota correta já no primeiro acesso, sem precisar clicar em "Atualizar".

**Como ficou (perfil do aluno):** lições concluídas, XP, lições sem erro e emblemas vêm de `classProgress/{turma}_{aluno}`. A ofensiva (dias seguidos) também é por turma: cada `classProgress` guarda `streak` e `lastPracticeDate`, e a ofensiva exibida zera se a última prática na turma foi antes de ontem. Só as missões diárias continuam valendo para a conta toda. Registros de `classProgress` gravados antes da correção ainda guardam o XP total da conta e não têm `lastPracticeDate` (a ofensiva deles aparece como 0 até a próxima prática).

**Como ficou (tela da professora):** o painel espera os módulos da turma selecionada antes de calcular, recalcula quando a lista de módulos muda (antes só olhava a quantidade) e descarta respostas atrasadas. Alunos de `studentEmails` sem atividade aparecem com "Sem atividade nesta turma" e nota 0; as médias de XP e conclusão continuam considerando só alunos ativos.

**Arquivos envolvidos:** `src/App.vue`, `src/screens/ProfileScreen.vue`, `src/screens/AnalyticsScreen.vue`, `src/services/gamificationService.js`, `src/services/classService.js`, `src/services/attemptService.js`, `src/services/helpService.js`.

### 2. Emblemas conquistados sem atividade na turma
- [x] Corrigido (falta testar no app com dados reais)

O aluno aparece com 3 emblemas ao entrar numa turma onde não fez nada. É a mesma causa do item 1: os emblemas de meta ("Primeiro passo", "Sem tropeços", "100 XP", "Coragem de perguntar") olham o progresso global do aluno. Devem passar a contar só a atividade da turma ativa.

## Melhorias

### 3. Permitir cadastrar emblemas
- [ ] Decidir e implementar

Como os emblemas estão distribuídos hoje (`getBadges` em `src/services/gamificationService.js`):
- **Maestria:** 1 por módulo. É conquistado ao concluir todas as lições do módulo. O nome vem do campo "Nome do emblema de maestria" ao criar o módulo. Pesa 80% da nota.
- **Metas:** 4 emblemas fixos no código, iguais para todas as turmas. Pesam 20% da nota.

Hoje a professora já cria emblemas de maestria ao criar módulos. Os emblemas de meta não podem ser cadastrados pela tela, só mudando o código.

Decisões em aberto:
- A professora deve poder criar emblemas de meta próprios por turma? Com quais critérios (XP mínimo, número de lições, lições sem erro, pedidos de ajuda, dias seguidos)?
- Deve ser possível escolher o ícone e a cor do emblema de maestria ao criar o módulo? Hoje o ícone é sempre `trophy`.

### 9. Entrada na turma por código (estilo Classroom)
- [x] Código gerado ao criar a turma; "Gerar código" para turmas antigas e "Gerar novo código" para trocar
- [x] Aluno entra pela aba Trilha digitando o código
- [x] Regras testadas no emulador do Firestore (20 cenários)
- [ ] Publicar as regras (`firebase deploy --only firestore:rules`)
- [ ] Gerar o código das turmas que já existem (botão na aba Turmas)
- [x] Vínculo de alunos por lista de e-mails removido (lista ficou só para monitores)

### 10. Tela de Turmas reorganizada
- [x] Turma e código fixos no topo; "+ Nova turma" abre uma janela
- [x] Abas Conteúdo (árvore módulo → lição → exercício), Pessoas (código, alunos, monitores) e Nota
- [x] Formulários em janela: tela cheia no celular, caixa centralizada no computador
- [ ] Testar no celular com dados reais

### 11. Exportar planilha de notas
- [x] Botão "Exportar planilha" no Painel, com e-mail, nota, XP, emblemas, lições e ofensiva de cada aluno da turma selecionada
- [ ] Testar abrindo no Excel e no Google Planilhas

### 12. Cadastro de professor sem mexer no banco
- [x] `@udesc.br` entra como professor; `@edu.udesc.br` entra como aluno
- [x] Regras do Firestore validam o domínio pelo token e exigem e-mail confirmado para agir como professor
- [x] Regras testadas no emulador (13 cenários)
- [ ] Publicar as regras (`firebase deploy --only firestore:rules`)
- [ ] Confirmar que os professores recebem o e-mail de confirmação do Firebase no `@udesc.br` (filtro de spam da UDESC)
- [x] Perfis (`users`) só podem ser lidos pelo próprio usuário; convites (`roleGrants`) só pela pessoa convidada. O professor vê os alunos pelo `classProgress` da própria turma (15 cenários testados no emulador)

### 13. Missões diárias por turma
- [x] O progresso das missões diárias conta só a atividade do dia na turma selecionada (`classProgress`: `dailyDate`, `xpToday`, `lessonsToday`, `exercisesToday`, `firstTryToday`)
- [ ] Testar no app trocando de turma no mesmo dia

### 14. Editar e excluir o que o professor cadastra
- [x] Botão "Editar" em turma, módulo, lição e exercício; a janela abre preenchida, com "Salvar alterações" e "Excluir"
- [x] Excluir módulo apaga as lições e os exercícios dele; excluir lição apaga os exercícios dela
- [x] Excluir turma pede para digitar o nome e apaga conteúdo, progresso, pedidos de ajuda, entradas e código (as tentativas ficam como histórico)
- [x] Regras corrigidas: antes a exclusão de conteúdo era sempre negada; agora só o professor da turma edita e exclui (24 cenários testados no emulador)
- [ ] Publicar as regras (`firebase deploy --only firestore:rules`)
- [ ] Testar no app com dados reais

## Segurança

### 4. Senha fixa que pula a confirmação de e-mail
- [x] Senha fixa removida do app
- [x] Regras exigem e-mail confirmado (ou claim) para uso como aluno
- [ ] Publicar as regras (`firebase deploy --only firestore:rules`)

`src/services/authService.js` define `TEMP_BYPASS_PASSWORD = 'TempPass123!'`. Quem faz login com essa senha pula a confirmação de e-mail na tela. As regras do Firestore para aluno (`isInstitutionalUser`) também não exigem e-mail confirmado. Com isso, qualquer endereço `@edu.udesc.br`, inclusive de outra pessoa, consegue usar o app como aluno. Remover a senha fixa e exigir `email_verified` (ou a claim de bypass) nas regras.

## Build e deploy

### 5. `package.json` e `vite.config.js` não estavam no repositório
- [x] Corrigido localmente, falta commit

O `package.json` versionado era o do Expo e não tinha Vue, Vite nem Firebase. Foi trocado por um com Vite e ganhou o `vite.config.js`. O `package-lock.json` foi gerado de novo.

### 6. Indentação errada nos workflows do GitHub Actions
- [x] Corrigido (YAML validado)

Em `.github/workflows/firebase-hosting-merge.yml` e `firebase-hosting-pull-request.yml`, as variáveis `VITE_FIREBASE_*` estão no mesmo nível de `env:`. Elas precisam ficar 2 espaços mais para dentro. Sem isso, o deploy automático falha.

### 7. Arquivos citados no README que não existem
- [x] `.env.example` criado
- [x] `scripts/seedFirestore.mjs` removido do README (o conteúdo base é carregado pela aba Turmas)
- [ ] Scripts de administração citados no commit `518fb48` continuam fora do repositório. Se existirem na máquina de quem fez o commit, vale enviá-los.

### 8. Criação do primeiro professor
- [x] Substituído: e-mail `@udesc.br` vira professor automaticamente (item 12)

Pelas regras, só um professor concede papéis, e só o de monitor. O primeiro professor precisa ser criado à mão no Firestore (`roleGrants/<email>` com `role: "professor"`) ou por custom claim via Admin SDK.
