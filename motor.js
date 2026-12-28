/* Motor de regras: o estado é sempre reconstruído a partir dos eventos. */
(function (g) {
  const outro = t => (t === 'A' ? 'B' : 'A');
  const rodar = f => [f[1], f[2], f[3], f[4], f[5], f[0]]; // índice 0 = posição 1
  const minimo = n => (n === 3 ? 15 : 25);
  const fimDeSet = (a, b, n) => Math.max(a, b) >= minimo(n) && Math.abs(a - b) >= 2;

  function estado(eventos) {
    const e = { sets: { A: 0, B: 0 }, historico: [], set: null, n: 1, vencedor: null, inicio: null, fim: null };
    for (const ev of eventos) {
      if (ev.tipo === 'INICIO_SET') {
        e.inicio = e.inicio || ev.hora;
        e.set = { n: e.n, inicio: ev.hora, pontos: { A: 0, B: 0 }, saque: ev.saque, formacao: { A: ev.A.slice(), B: ev.B.slice() }, trocaFeita: false, linhas: [] };
      } else if (ev.tipo === 'PONTO') {
        const s = e.set;
        if (!s || fimDeSet(s.pontos.A, s.pontos.B, s.n)) throw new Error('Ponto fora de um set em andamento.');
        const rodou = s.saque !== ev.equipe;
        if (rodou) s.formacao[ev.equipe] = rodar(s.formacao[ev.equipe]);
        s.saque = ev.equipe;
        s.pontos[ev.equipe]++;
        s.linhas.push({ hora: ev.hora, equipe: ev.equipe, A: s.pontos.A, B: s.pontos.B, rodou, sacador: s.formacao[ev.equipe][0] });
      } else if (ev.tipo === 'TROCA_LADO') {
        e.set.trocaFeita = true;
      } else if (ev.tipo === 'FIM_SET') {
        const s = e.set;
        if (!s || !fimDeSet(s.pontos.A, s.pontos.B, s.n)) throw new Error('Set ainda não pode ser encerrado.');
        const v = s.pontos.A > s.pontos.B ? 'A' : 'B';
        e.sets[v]++;
        e.historico.push({ n: s.n, inicio: s.inicio, fim: ev.hora, A: s.pontos.A, B: s.pontos.B, vencedor: v });
        e.set = null;
        e.n++;
        if (e.sets[v] === 2) { e.vencedor = v; e.fim = ev.hora; }
      }
    }
    const s = e.set;
    e.fimPendente = !!s && fimDeSet(s.pontos.A, s.pontos.B, s.n);
    e.trocaPendente = !!s && s.n === 3 && !s.trocaFeita && !e.fimPendente && Math.max(s.pontos.A, s.pontos.B) >= 8;
    return e;
  }

  g.Motor = { estado, rodar, fimDeSet, outro };
  if (typeof module !== 'undefined') module.exports = g.Motor;
})(typeof window !== 'undefined' ? window : globalThis);
