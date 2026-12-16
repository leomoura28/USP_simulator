# Regras do repositório (obrigatórias)

## Commits sempre

Estas regras valem para qualquer pessoa ou agente que altere este repositório.

1. **Antes de começar qualquer alteração**, verifique `git status` e faça um commit
   (ou pelo menos registre um snapshot) do estado atual. Nunca comece a editar com
   trabalho alheio não commitado.
2. **Sempre commite o trabalho realizado.** Ao terminar uma tarefa, uma fase ou um
   conjunto coerente de mudanças, rode `git add` + `git commit` antes de responder
   ao usuário. Não deixe a árvore de trabalho suja ao final de uma tarefa.
3. **Nunca descarte mudanças sem commit.** Não use `git checkout --`, `git reset
   --hard`, `git clean` nem sobrescreva arquivos alheios sem antes preservar o
   estado em um commit.
4. **Commits pequenos e descritivos.** Use mensagens claras, no imperativo, e
   prefira vários commits lógicos a um commit gigante.
5. **Inclua arquivos novos intencionais** (`git add -A` quando fizer sentido) para
   que referências, docs e assets não se percam.
6. **Não é necessário testar.** Não rode testes, servidores, screenshots nem
   verificações de runtime/sintaxe para validar a alteração. Se o código está
   correto na leitura, considere a tarefa concluída e commite.

Exemplo de ciclo obrigatório:

```bash
git status
git add -A && git commit -m "chore: snapshot antes da alteração X"
# ... implementação ...
git add -A && git commit -m "feat: descreve a alteração X"
git status   # deve terminar limpo
```

## Escopo

- A fonte única de verdade de dimensões, câmeras e dataset é `src/config.js`.
- Imagens em `ref/` e `ref_reais/` são referências visuais: use, mas não altere
  silenciosamente.
