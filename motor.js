/* Motor de regras: o estado é sempre reconstruído a partir dos eventos. */
(function (g) {
  const outro = t => (t === 'A' ? 'B' : 'A');
  const rodar = f => [f[1], f[2], f[3], f[4], f[5], f[0]]; // índice 0 = posição 1
  const minimo = decisivo => (decisivo ? 15 : 25);
  const fimDeSet = (a, b, decisivo) => Math.max(a, b) >= minimo(decisivo) && Math.abs(a - b) >= 2;
  const par = () => ({ A: [], B: [] });
  const exigir = (ok, msg) => { if (!ok) throw new Error(msg); };

  // Sanção que resulta de uma conduta, considerando o histórico da pessoa na partida.
  function sancao(e, equipe, pessoa, categoria) {
    if (categoria === 'RETARDAMENTO') return e.atrasos[equipe] ? 'PENALIDADE' : 'ADVERTENCIA';
    const h = e.condutas[equipe][pessoa] || {};
    if (categoria === 'ADVERTENCIA') return 'ADVERTENCIA';
    if (categoria === 'RUDE') return ['PENALIDADE', 'EXPULSAO', 'DESQUALIFICACAO'][Math.min(h.RUDE || 0, 2)];
    if (categoria === 'OFENSIVA') return h.OFENSIVA ? 'DESQUALIFICACAO' : 'EXPULSAO';
    return 'DESQUALIFICACAO';
  }

  // Quem pode entrar no lugar de "sai". elenco = números dos atletas, sem líberos.
  function opcoes(e, t, sai, elenco) {
    const s = e.set;
    const fora = elenco.filter(n => !s.formacao[t].includes(n) && !s.expulsos[t].includes(n) && !e.desqualificados[t].includes(n) && !e.removidos[t].includes(n));
    let regulares = [];
    if (s.nSubs[t] < s.limite) {
      const p = s.pares[t].find(x => x.reserva === sai && !x.voltou);
      if (p) regulares = fora.filter(n => n === p.titular);
      else if (s.titulares[t].includes(sai) && !s.pares[t].some(x => x.titular === sai)) regulares = fora.filter(n => !s.titulares[t].includes(n) && !s.pares[t].some(x => x.reserva === n));
    }
    return { regulares, excepcionais: regulares.length ? [] : fora };
  }

  // Por que "sai" não pode ser trocado por substituição regular ('' = pode).
  function impedimento(e, t, sai, elenco) {
    const s = e.set;
    if (opcoes(e, t, sai, elenco).regulares.length) return '';
    if (s.nSubs[t] >= s.limite) return `limite de ${s.limite} substituições atingido`;
    if (s.pares[t].some(x => x.titular === sai)) return 'já saiu e voltou neste set';
    const p = s.pares[t].find(x => x.reserva === sai && !x.voltou);
    if (p) return `só troca com o ${p.titular}, que não pode voltar`;
    if (!s.titulares[t].includes(sai)) return 'entrou por substituição excepcional';
    return 'sem reserva disponível';
  }

  function ponto(s, equipe, hora, motivo) {
    const rodou = s.saque !== equipe, sacouEquipe = s.saque, sacou = s.formacao[s.saque][0];
    if (rodou) s.formacao[equipe] = rodar(s.formacao[equipe]);
    s.saque = equipe;
    s.pontos[equipe]++;
    s.linhas.push({ tipo: 'PONTO', hora, equipe, A: s.pontos.A, B: s.pontos.B, rodou, sacador: s.formacao[equipe][0], sacou, sacouEquipe, motivo });
  }

  function estado(eventos) {
    const e = { sets: { A: 0, B: 0 }, historico: [], set: null, n: 1, melhorDe: 3, vencedor: null, inicio: null, fim: null,
      condutas: { A: {}, B: {} }, atrasos: { A: 0, B: 0 }, desqualificados: par(), removidos: par() };
    for (const ev of eventos) {
      const s = e.set, t = ev.equipe;
      const emAndamento = () => exigir(s && !fimDeSet(s.pontos.A, s.pontos.B, s.decisivo), 'Não há set em andamento.');
      const linha = extra => s.linhas.push(Object.assign({ hora: ev.hora, equipe: t, A: s.pontos.A, B: s.pontos.B }, extra));
      if (ev.tipo === 'INICIO_SET') {
        e.inicio = e.inicio || ev.hora;
        // O formato vale para a partida toda. Partidas gravadas em versões antigas são melhor de 3.
        if (e.n === 1) { e.primeiroSaque = ev.saque; e.melhorDe = ev.melhorDe === 5 ? 5 : 3; }
        e.set = { n: e.n, decisivo: e.n === e.melhorDe, inicio: ev.hora, limite: ev.limite || 6, pontos: { A: 0, B: 0 }, saque: ev.saque, saqueInicial: ev.saque, formacao: { A: ev.A.slice(), B: ev.B.slice() },
          titulares: { A: ev.A.slice(), B: ev.B.slice() }, pares: par(), nSubs: { A: 0, B: 0 }, tempos: { A: 0, B: 0 }, expulsos: par(), pendentes: [], trocaFeita: false, linhas: [] };
      } else if (ev.tipo === 'PONTO') {
        emAndamento();
        exigir(!s.pendentes.length, 'Há substituição obrigatória pendente.');
        ponto(s, t, ev.hora);
      } else if (ev.tipo === 'SUBSTITUICAO') {
        emAndamento();
        const i = s.formacao[t].indexOf(ev.sai);
        exigir(i >= 0 && !s.formacao[t].includes(ev.entra), 'Substituição inválida.');
        if (ev.excepcional) e.removidos[t].push(ev.sai);
        else {
          const op = opcoes(e, t, ev.sai, [ev.entra]).regulares;
          exigir(op.length, 'Substituição não permitida pela regra.');
          const p = s.pares[t].find(x => x.reserva === ev.sai && !x.voltou);
          if (p) p.voltou = true; else s.pares[t].push({ titular: ev.sai, reserva: ev.entra, voltou: false });
          s.nSubs[t]++;
        }
        s.formacao[t][i] = ev.entra;
        s.pendentes = s.pendentes.filter(p => !(p.equipe === t && p.num === ev.sai));
        linha({ tipo: 'SUBSTITUICAO', sai: ev.sai, entra: ev.entra, excepcional: !!ev.excepcional });
      } else if (ev.tipo === 'TEMPO') {
        emAndamento();
        exigir(s.tempos[t] < 2, 'A equipe já usou os dois tempos.');
        s.tempos[t]++;
        linha({ tipo: 'TEMPO' });
      } else if (ev.tipo === 'SANCAO') {
        emAndamento();
        const nivel = sancao(e, t, ev.pessoa, ev.categoria);
        if (ev.categoria === 'RETARDAMENTO') e.atrasos[t]++;
        else {
          const h = e.condutas[t][ev.pessoa] || (e.condutas[t][ev.pessoa] = {});
          h[ev.categoria] = (h[ev.categoria] || 0) + 1;
          if (nivel === 'EXPULSAO') s.expulsos[t].push(ev.pessoa);
          if (nivel === 'DESQUALIFICACAO') e.desqualificados[t].push(ev.pessoa);
          if ((nivel === 'EXPULSAO' || nivel === 'DESQUALIFICACAO') && s.formacao[t].includes(ev.pessoa)) s.pendentes.push({ equipe: t, num: ev.pessoa });
        }
        linha({ tipo: 'SANCAO', pessoa: ev.pessoa, categoria: ev.categoria, nivel });
        if (nivel === 'PENALIDADE') ponto(s, outro(t), ev.hora, 'penalidade');
      } else if (ev.tipo === 'INCOMPLETA') {
        const v = outro(t);
        if (s) {
          s.pontos[v] = Math.max(s.pontos[v], minimo(s.decisivo), s.pontos[t] + 2);
          s.pendentes = [];
          linha({ tipo: 'INCOMPLETA' });
        } else { e.sets[v] = (e.melhorDe + 1) / 2; e.vencedor = v; e.fim = ev.hora; e.incompleta = t; }
      } else if (ev.tipo === 'TROCA_LADO') {
        s.trocaFeita = true;
        linha({ tipo: 'TROCA_LADO' });
      } else if (ev.tipo === 'FIM_SET') {
        exigir(s && fimDeSet(s.pontos.A, s.pontos.B, s.decisivo), 'Set ainda não pode ser encerrado.');
        const v = s.pontos.A > s.pontos.B ? 'A' : 'B';
        e.sets[v]++;
        e.historico.push({ n: s.n, decisivo: s.decisivo, inicio: s.inicio, fim: ev.hora, A: s.pontos.A, B: s.pontos.B, vencedor: v, titulares: s.titulares, linhas: s.linhas, nSubs: s.nSubs, tempos: s.tempos, limite: s.limite, saqueInicial: s.saqueInicial });
        e.set = null;
        e.n++;
        if (e.sets[v] === (e.melhorDe + 1) / 2) { e.vencedor = v; e.fim = ev.hora; }
      }
    }
    const s = e.set;
    // O saque inicial alterna a cada set. No 1º e no set decisivo a escolha vem do sorteio.
    // Não gera erro aqui para que partidas gravadas em versões antigas continuem abrindo.
    e.saqueObrigatorio = !s && e.n > 1 && e.n < e.melhorDe ? (e.n % 2 ? e.primeiroSaque : outro(e.primeiroSaque)) : null;
    e.fimPendente = !!s && fimDeSet(s.pontos.A, s.pontos.B, s.decisivo);
    e.trocaPendente = !!s && s.decisivo && !s.trocaFeita && !e.fimPendente && Math.max(s.pontos.A, s.pontos.B) >= 8;
    return e;
  }

  g.Motor = { estado, rodar, fimDeSet, outro, sancao, opcoes, impedimento };
  if (typeof module !== 'undefined') module.exports = g.Motor;
})(typeof window !== 'undefined' ? window : globalThis);
