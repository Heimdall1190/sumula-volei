/* Gera o PDF da súmula no próprio aparelho, sem internet e sem bibliotecas. Medidas em milímetros. */
(function (g) {
  // Larguras oficiais das letras (Helvetica normal e negrito), do espaço ao til.
  const LARG = [
    '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584',
    '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'
  ].map(l => l.split(' ').map(Number));
  const ESPECIAIS = { '…': '\x85', '‘': '\x91', '’': '\x92', '“': '\x93', '”': '\x94', '•': '\x95', '–': '\x96', '—': '\x97' };
  const semAcento = c => c.normalize('NFD')[0];
  // Converte para o alfabeto do PDF. O que não existir nele perde o acento ou vira "?".
  const codificar = s => Array.from(String(s).normalize('NFC')).map(c => {
    if (ESPECIAIS[c]) return ESPECIAIS[c];
    const n = c.codePointAt(0);
    if (n < 32) return ' ';
    if (n < 127 || (n > 160 && n < 256)) return c;
    const b = semAcento(c), m = b.charCodeAt(0);
    return n === 160 ? ' ' : m > 31 && m < 127 ? b : '?';
  }).join('');
  const largura = (s, t, negrito) => Array.from(String(s)).reduce((soma, c) => {
    const i = semAcento(c).charCodeAt(0) - 32;
    return soma + (LARG[negrito ? 1 : 0][i] || 584);
  }, 0) * t / 1000 * 25.4 / 72;

  function cortar(s, w, t, negrito) {
    s = String(s);
    if (largura(s, t, negrito) <= w) return s;
    while (s && largura(s + '…', t, negrito) > w) s = s.slice(0, -1);
    return s.trimEnd() + '…';
  }
  function quebrar(s, w, t, negrito) {
    const linhas = [];
    for (const paragrafo of String(s).split(/\r?\n/)) {
      let atual = '';
      for (let palavra of paragrafo.split(/\s+/)) {
        if (atual && largura(atual + ' ' + palavra, t, negrito) > w) { linhas.push(atual); atual = ''; }
        while (largura(palavra, t, negrito) > w && palavra.length > 1) {
          let n = palavra.length - 1;
          while (n > 1 && largura(palavra.slice(0, n), t, negrito) > w) n--;
          linhas.push(palavra.slice(0, n)); palavra = palavra.slice(n);
        }
        atual = atual ? atual + ' ' + palavra : palavra;
      }
      linhas.push(atual);
    }
    return linhas;
  }

  function Documento(titulo, logo) {
    const K = 72 / 25.4, ALT = 297, paginas = [];
    let ops;
    const n = v => (v * K).toFixed(2);
    const cor = c => c.map(v => (v / 255).toFixed(3)).join(' ');
    const texto = s => '(' + codificar(s).replace(/[\\()]/g, '\\$&') + ')';
    const d = {
      paginas,
      nova() { ops = []; paginas.push(ops); },
      usar(i) { ops = paginas[i]; },
      texto(x, y, s, o = {}) {
        const t = o.t || 9, w = largura(s, t, o.n);
        const px = o.al === 'c' ? x - w / 2 : o.al === 'd' ? x - w : x;
        ops.push(`BT ${cor(o.cor || [20, 20, 20])} rg /F${o.n ? 2 : 1} ${t} Tf ${n(px)} ${n(ALT - y)} Td ${texto(s)} Tj ET`);
      },
      linha(x1, y1, x2, y2, c = [120, 120, 120], e = 0.2) { ops.push(`${cor(c)} RG ${n(e)} w ${n(x1)} ${n(ALT - y1)} m ${n(x2)} ${n(ALT - y2)} l S`); },
      ret(x, y, w, h, o = {}) {
        if (o.fundo) ops.push(`${cor(o.fundo)} rg ${n(x)} ${n(ALT - y - h)} ${n(w)} ${n(h)} re f`);
        if (o.borda) ops.push(`${cor(o.borda)} RG ${n(0.2)} w ${n(x)} ${n(ALT - y - h)} ${n(w)} ${n(h)} re S`);
      },
      logo(x, y, h) { ops.push(`q ${n(h * logo.w / logo.h)} 0 0 ${n(h)} ${n(x)} ${n(ALT - y - h)} cm /Logo Do Q`); },
      bytes() {
        const obj = ['<< /Type /Catalog /Pages 2 0 R >>',
          `<< /Type /Pages /Count ${paginas.length} /Kids [${paginas.map((_, i) => `${6 + i * 2} 0 R`).join(' ')}] >>`,
          '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
          '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
          `<< /Title ${texto(titulo)} >>`];
        paginas.forEach((p, i) => {
          const c = p.join('\n');
          obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${logo ? ` /XObject << /Logo ${6 + paginas.length * 2} 0 R >>` : ''} >> /Contents ${7 + i * 2} 0 R >>`);
          obj.push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
        });
        if (logo) {
          const j = atob(logo.jpeg);
          obj.push(`<< /Type /XObject /Subtype /Image /Width ${logo.w} /Height ${logo.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.length} >>\nstream\n${j}\nendstream`);
        }
        let s = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
        const pos = obj.map((o, i) => { const p = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
        const xref = s.length;
        s += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n` + pos.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') +
          `trailer\n<< /Size ${obj.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF`;
        return Uint8Array.from(s, c => c.charCodeAt(0));
      }
    };
    d.nova();
    return d;
  }

  // aj = funções de texto do app: nomeEq, nomePessoa, hora, dataBR, NIVEL, CATEGORIA.
  function gerar(dados, e, aj) {
    const X = 12, W = 186, FIM = 280, T = ['A', 'B'];
    const AZUL = [47, 128, 201], LARANJA = [217, 119, 43], COR = { A: AZUL, B: LARANJA };
    const CINZA = [235, 238, 241], ESCURO = [30, 41, 54], FRACO = [95, 105, 115], BORDA = [190, 196, 202];
    const info = dados.info || {};
    const eq = { A: aj.nomeEq('A'), B: aj.nomeEq('B') };
    const sets = e.historico.concat(e.set ? [Object.assign({}, e.set, { A: e.set.pontos.A, B: e.set.pontos.B, aberto: true })] : []);
    const minutos = s => s.fim ? Math.round((new Date(s.fim) - new Date(s.inicio)) / 60000) + ' min' : '';
    const logo = g.SumulaLogo;
    const d = Documento(`Súmula: ${eq.A} x ${eq.B}`, logo);
    let y;

    const faixa = titulo => {
      d.ret(X, y, W, 7, { fundo: ESCURO });
      d.texto(X + 3, y + 4.9, cortar(titulo, W - 6, 10, true), { t: 10, n: true, cor: [255, 255, 255] });
      y += 7;
    };
    const pagina = titulo => { d.nova(); y = 12; faixa(titulo); y += 3; };
    const garantir = (h, titulo) => { if (y + h > FIM) pagina(titulo); };
    const celula = (x, cy, w, h, s, o = {}) => {
      d.ret(x, cy, w, h, { fundo: o.fundo, borda: BORDA });
      const t = o.t || 8.5, px = o.al === 'c' ? x + w / 2 : x + 1.5;
      d.texto(px, cy + h / 2 + t * 0.125, cortar(s, w - 2.5, t, o.n), { t, n: o.n, al: o.al, cor: o.cor });
    };

    /* Capa */
    y = 12;
    d.ret(X, y, W, 22, { fundo: ESCURO });
    if (logo) d.logo(X + 4, y + 3.5, 15);
    d.texto(X + W - 5, y + 10, 'SÚMULA DE VOLEIBOL', { t: 15, n: true, al: 'd', cor: [255, 255, 255] });
    d.texto(X + W - 5, y + 16, cortar(info.competicao || 'Competição não informada', 115, 10), { t: 10, al: 'd', cor: [255, 255, 255] });
    y += 25;
    const campos = [
      [['Ginásio', info.ginasio], ['Naipe', info.naipe]],
      [['Data', info.data && aj.dataBR(info.data)], ['Horário previsto', info.horario]],
      [['Início da partida', aj.hora(e.inicio)], ['Término da partida', aj.hora(e.fim)]],
      [['1º árbitro', info.arbitro1], ['2º árbitro', info.arbitro2]],
      [['Apontador', info.apontador], ['Formato', `Melhor de ${sets.length ? e.melhorDe : info.melhorDe || 3} · ${sets.length ? sets[0].limite : info.limiteSubs || 6} subst. por set`]]
    ];
    campos.forEach(l => {
      l.forEach(([r, v], i) => {
        celula(X + i * 93, y, 33, 6, r, { fundo: CINZA, t: 8, n: true });
        celula(X + i * 93 + 33, y, 60, 6, v || '–');
      });
      y += 6;
    });

    y += 5; faixa('RESULTADO'); y += 1;
    T.forEach((t, i) => {
      const x = X + i * 93;
      d.ret(x, y, 93, 13, { borda: BORDA });
      d.ret(x, y, 2, 13, { fundo: COR[t] });
      d.texto(x + 5, y + 5, `EQUIPE ${t}`, { t: 7, cor: FRACO });
      d.texto(x + 5, y + 10, cortar(eq[t], 68, 11, true), { t: 11, n: true });
      d.texto(x + 88, y + 9.5, String(e.sets[t]), { t: 20, n: true, al: 'd' });
    });
    y += 13;
    const situacao = e.vencedor
      ? `Vencedor: ${eq[e.vencedor]}, ${e.sets[e.vencedor]} sets a ${e.sets[e.vencedor === 'A' ? 'B' : 'A']}${e.incompleta ? ` (${eq[e.incompleta]} incompleta)` : ''}`
      : sets.length ? 'PARTIDA EM ANDAMENTO: súmula parcial' : 'PARTIDA NÃO INICIADA';
    d.ret(X, y, W, 7, { fundo: CINZA, borda: BORDA });
    d.texto(105, y + 4.8, cortar(situacao, W - 6, 9.5, true), { t: 9.5, n: true, al: 'c' });
    y += 9;
    if (sets.length) {
      const cols = [18, 24, 24, 24, 24, 24, 24, 24];
      const linhaTab = (vals, o) => { let x = X; vals.forEach((v, i) => { celula(x, y, cols[i], 6, v, Object.assign({ al: 'c' }, o)); x += cols[i]; }); y += 6; };
      linhaTab(['Set', 'Equipe A', 'Equipe B', 'Início', 'Fim', 'Duração', 'Subst. A / B', 'Tempos A / B'], { fundo: CINZA, n: true, t: 8 });
      sets.forEach(s => linhaTab([`${s.n}º`, String(s.A), String(s.B), aj.hora(s.inicio), s.aberto ? 'em jogo' : aj.hora(s.fim), minutos(s) || '–', `${s.nSubs.A} / ${s.nSubs.B}`, `${s.tempos.A} / ${s.tempos.B}`]));
    }

    y += 5; faixa('EQUIPES E ATLETAS'); y += 1;
    const elenco = {};
    T.forEach(t => { elenco[t] = dados.equipes[t].atletas.filter(a => a.num || a.nome.trim()).sort((a, b) => Number(a.num) - Number(b.num)); });
    const cabElenco = () => {
      T.forEach((t, i) => {
        const x = X + i * 94;
        d.ret(x, y, 92, 6, { fundo: COR[t] });
        d.texto(x + 2, y + 4.2, cortar(`${t} · ${eq[t]}`, 88, 9, true), { t: 9, n: true, cor: [255, 255, 255] });
        [['Nº', 11], ['Nome', 63], ['Função', 18]].reduce((cx, [r, w]) => { celula(cx, y + 6, w, 5, r, { fundo: CINZA, n: true, t: 7.5 }); return cx + w; }, x);
      });
      y += 11;
    };
    cabElenco();
    for (let i = 0; i < Math.max(elenco.A.length, elenco.B.length); i++) {
      if (y + 5 > FIM) { pagina('EQUIPES E ATLETAS (continuação)'); cabElenco(); }
      T.forEach((t, k) => {
        const a = elenco[t][i], x = X + k * 94;
        if (!a) return;
        celula(x, y, 11, 5, a.num, { al: 'c', n: true });
        celula(x + 11, y, 63, 5, a.nome || '–');
        celula(x + 74, y, 18, 5, [a.capitao && 'Capitão', a.libero && 'Líbero'].filter(Boolean).join('/'), { t: 7 });
      });
      y += 5;
    }
    garantir(10, 'EQUIPES E ATLETAS (continuação)');
    [['Técnico', 'tecnico'], ['Auxiliar', 'auxiliar']].forEach(([r, k]) => {
      T.forEach((t, i) => {
        celula(X + i * 94, y, 20, 5, r, { fundo: CINZA, n: true, t: 7.5 });
        celula(X + i * 94 + 20, y, 72, 5, dados.equipes[t][k] || '–');
      });
      y += 5;
    });

    /* Um set por vez, ponto a ponto, em duas colunas */
    const descrever = l => {
      const quem = `${l.equipe} ${eq[l.equipe]}`;
      const nome = p => aj.nomePessoa(l.equipe, p);
      if (l.tipo === 'SUBSTITUICAO') return `${quem}: substituição${l.excepcional ? ' excepcional' : ''}, sai ${nome(l.sai)}, entra ${nome(l.entra)}`;
      if (l.tipo === 'TEMPO') return `${quem}: tempo de descanso`;
      if (l.tipo === 'SANCAO') return `${quem}: ${aj.NIVEL[l.nivel]} (${aj.CATEGORIA[l.categoria]}), ${nome(l.pessoa)}`;
      if (l.tipo === 'TROCA_LADO') return 'Troca de lado das equipes';
      return `${quem}: equipe incompleta, set encerrado`;
    };
    sets.forEach(s => {
      const titulo = `${s.n}º SET${s.decisivo ? ' (DECISIVO)' : ''}  ·  ${eq.A} ${s.A} × ${s.B} ${eq.B}`;
      pagina(titulo);
      d.texto(X, y + 2, cortar([`Início ${aj.hora(s.inicio)}`, s.aberto ? 'set em andamento' : `fim ${aj.hora(s.fim)}`, minutos(s), `saque inicial: ${s.saqueInicial} ${eq[s.saqueInicial]}`].filter(Boolean).join('  ·  '), W, 9), { t: 9 });
      y += 5;
      T.forEach((t, i) => {
        const x = X + i * 94;
        d.ret(x, y, 92, 5.5, { fundo: COR[t] });
        d.texto(x + 2, y + 3.9, cortar(`Formação inicial · ${t} ${eq[t]}`, 88, 8, true), { t: 8, n: true, cor: [255, 255, 255] });
        s.titulares[t].forEach((num, p) => {
          const cx = x + p * (92 / 6), w = 92 / 6;
          d.ret(cx, y + 5.5, w, 12, { borda: BORDA });
          d.texto(cx + 1, y + 8, `P${p + 1}`, { t: 5.5, cor: FRACO });
          d.texto(cx + w / 2, y + 12.5, num, { t: 11, n: true, al: 'c' });
          d.texto(cx + w / 2, y + 16, cortar(aj.nomePessoa(t, num).replace(/^\d+\s*/, '').split(' ')[0], w - 1.5, 6), { t: 6, al: 'c' });
        });
      });
      y += 21;
      let col = 0, topo = y;
      const cabCol = () => {
        const x = X + col * 94;
        celula(x, y, 12, 5, 'Hora', { fundo: CINZA, n: true, t: 7, al: 'c' });
        celula(x + 12, y, 16, 5, 'A × B', { fundo: CINZA, n: true, t: 7, al: 'c' });
        celula(x + 28, y, 64, 5, 'Ocorrência', { fundo: CINZA, n: true, t: 7 });
        y += 5;
      };
      cabCol();
      s.linhas.forEach(l => {
        const ponto = l.tipo === 'PONTO';
        const linhas = ponto ? [''] : quebrar(descrever(l), 61, 7.5, true);
        const h = Math.max(4.6, linhas.length * 3.2 + 1.6);
        if (y + h > FIM) {
          if (col) { col = 0; pagina(titulo + ' (continuação)'); topo = y; } else { col = 1; y = topo; }
          cabCol();
        }
        const x = X + col * 94, fundo = ponto ? undefined : [253, 243, 214];
        d.ret(x, y, 92, h, { fundo, borda: BORDA });
        d.texto(x + 6, y + 3.2, aj.hora(l.hora), { t: 7, al: 'c', cor: FRACO });
        d.texto(x + 20, y + 3.3, `${l.A} × ${l.B}`, { t: 8.5, n: true, al: 'c' });
        if (ponto) {
          d.ret(x + 28, y, 1.2, h, { fundo: COR[l.equipe] });
          d.texto(x + 30.5, y + 3.2, cortar(`Ponto ${l.equipe} ${eq[l.equipe]}`, 36, 7.5), { t: 7.5 });
          d.texto(x + 90.5, y + 3.2, l.motivo ? 'por penalidade' : `sacou ${l.sacou} (${l.sacouEquipe})`, { t: 7, al: 'd', cor: FRACO });
        } else linhas.forEach((r, i) => d.texto(x + 30.5, y + 3.3 + i * 3.2, r, { t: 7.5, n: true }));
        y += h;
      });
    });

    /* Fechamento */
    pagina('FECHAMENTO DA SÚMULA');
    const sancoes = [];
    sets.forEach(s => s.linhas.forEach(l => { if (l.tipo === 'SANCAO') sancoes.push([s, l]); }));
    d.texto(X, y + 2, 'Sanções', { t: 10, n: true }); y += 5;
    if (!sancoes.length) { d.texto(X, y + 2, 'Nenhuma sanção registrada.', { t: 9 }); y += 5; }
    sancoes.forEach(([s, l]) => {
      const linhas = quebrar(`${s.n}º set, ${aj.hora(l.hora)}, placar ${l.A} × ${l.B}: ${descrever(l)}`, W, 8.5);
      garantir(linhas.length * 4, 'FECHAMENTO DA SÚMULA (continuação)');
      linhas.forEach(r => { d.texto(X, y + 2, r, { t: 8.5 }); y += 4; });
    });
    y += 4;
    garantir(20, 'FECHAMENTO DA SÚMULA (continuação)');
    d.texto(X, y + 2, 'Observações', { t: 10, n: true }); y += 6;
    const obs = String(info.observacoes || '').trim();
    if (obs) quebrar(obs, W, 9).forEach(r => { garantir(5, 'FECHAMENTO DA SÚMULA (continuação)'); d.texto(X, y + 2, r, { t: 9 }); y += 4.5; });
    else for (let i = 0; i < 6; i++) { y += 7; d.linha(X, y, X + W, y, BORDA); }
    y += 8;
    garantir(92, 'ASSINATURAS');
    d.texto(X, y + 2, 'Assinaturas', { t: 10, n: true }); y += 4;
    const cap = t => { const a = elenco[t].find(x => x.capitao); return a ? a.nome : ''; };
    [
      [[`Capitão(ã) ${eq.A}`, cap('A')], [`Capitão(ã) ${eq.B}`, cap('B')]],
      [[`Técnico(a) ${eq.A}`, dados.equipes.A.tecnico], [`Técnico(a) ${eq.B}`, dados.equipes.B.tecnico]],
      [['1º árbitro', info.arbitro1], ['2º árbitro', info.arbitro2]],
      [['Apontador(a)', info.apontador]]
    ].forEach(l => {
      y += 14;
      l.forEach(([papel, nome], i) => {
        const x = X + i * 98;
        d.linha(x, y, x + 88, y, [60, 60, 60], 0.3);
        d.texto(x + 44, y + 3.8, cortar(nome || ' ', 88, 8.5, true), { t: 8.5, n: true, al: 'c' });
        d.texto(x + 44, y + 7.2, cortar(papel, 88, 7.5), { t: 7.5, al: 'c', cor: FRACO });
      });
      y += 7;
    });

    const agora = new Date();
    d.paginas.forEach((_, i) => {
      d.usar(i);
      d.linha(X, 285, X + W, 285, BORDA);
      d.texto(X, 289, cortar(`${eq.A} × ${eq.B}  ·  gerado em ${agora.toLocaleDateString('pt-BR')} às ${aj.hora(agora.toISOString())}`, 150, 7), { t: 7, cor: FRACO });
      d.texto(X + W, 289, `Página ${i + 1} de ${d.paginas.length}`, { t: 7, al: 'd', cor: FRACO });
    });
    return d.bytes();
  }

  g.SumulaPDF = { gerar, largura, cortar, quebrar, codificar };
  if (typeof module !== 'undefined') module.exports = g.SumulaPDF;
})(typeof window !== 'undefined' ? window : globalThis);
