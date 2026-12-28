# Súmula Digital de Vôlei
App offline (PWA) para o apontador.

- Etapa 1 (feita): placar, rodízio, sets, troca de lado no tie-break, desfazer.
- Etapa 2 (feita): dados da partida, equipes e atletas, formação por toque, horários.
- Etapa 3 (feita): substituições (inclusive excepcional), tempos com cronômetro e sanções. A troca do líbero não é registrada.
- Versão 4: a excepcional só aparece por lesão, doença ou sanção; no 2º set saca quem não começou o 1º.
- Etapa 4 (feita, versão 5): PDF da súmula com capa, atletas, ponto a ponto, observações e assinaturas (`pdf.js`).
- Versão 6: formato da partida, melhor de 3 ou de 5 sets.
- Versão 7: logo Ponto Arbitragem no ícone, no topo do app e no PDF (`logo.js` é a versão usada no PDF).
- Teste das regras: `node teste.js`
- Ao publicar mudanças, altere a versão em `sw.js` e `VERSAO` em `app.js`.
