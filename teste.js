const assert = require('assert');
const M = require('./motor.js');
const A = ['1','2','3','4','5','6'], B = ['11','12','13','14','15','16'];
const ini = s => ({ tipo: 'INICIO_SET', saque: s, A, B });
const p = (t, n = 1) => Array.from({ length: n }, () => ({ tipo: 'PONTO', equipe: t }));
let e = M.estado([ini('A'), ...p('A')]);
assert.deepStrictEqual(e.set.formacao.A, A);                 // saque mantido: não roda
e = M.estado([ini('A'), ...p('B')]);
assert.deepStrictEqual(e.set.formacao.B, ['12','13','14','15','16','11']); // recuperou: roda
e = M.estado([ini('A'), ...p('A', 24), ...p('B', 24), ...p('A')]);
assert(!e.fimPendente);                                       // 25x24 não fecha
e = M.estado([ini('A'), ...p('A', 24), ...p('B', 24), ...p('A', 2)]);
assert(e.fimPendente);                                        // 26x24 fecha
assert.throws(() => M.estado([ini('A'), ...p('A', 26)]));     // ponto após o fim
const set = t => [ini('A'), ...p(t, 25), { tipo: 'FIM_SET' }];
assert.strictEqual(M.estado([...set('A'), ...set('A')]).vencedor, 'A');
const tb = [...set('A'), ...set('B'), ini('B'), ...p('A', 8)];
assert(M.estado(tb).trocaPendente);
assert(!M.estado([...tb, { tipo: 'TROCA_LADO' }]).trocaPendente);
assert.strictEqual(M.estado([...set('A'), ...set('B'), ini('A'), ...p('B', 15), { tipo: 'FIM_SET' }]).vencedor, 'B');
const base = [ini('A'), ...p('B')];                           // desfazer = retirar o último evento
assert.deepStrictEqual(M.estado(base.slice(0, -1)).set.formacao.B, B);
console.log('Motor: todos os testes passaram');

// Etapa 3
const el = [...A, '7', '8'];
const sub = (sai, entra, x) => ({ tipo: 'SUBSTITUICAO', equipe: 'A', sai, entra, excepcional: x });
const san = (pessoa, categoria, equipe = 'A') => ({ tipo: 'SANCAO', equipe, pessoa, categoria });
e = M.estado([ini('A'), sub('1', '7')]);
assert.deepStrictEqual(M.opcoes(e, 'A', '7', el).regulares, ['1']);           // reserva só troca com o titular
assert.deepStrictEqual(M.opcoes(e, 'A', '2', el).regulares, ['8']);
e = M.estado([ini('A'), sub('1', '7'), sub('7', '1')]);
assert.strictEqual(e.set.nSubs.A, 2);
assert.deepStrictEqual(M.opcoes(e, 'A', '1', el).regulares, []);               // titular já voltou
assert.throws(() => M.estado([ini('A'), sub('1', '7'), sub('2', '1')]));
const seis = [ini('A'), sub('1', '7'), sub('7', '1'), sub('2', '8'), sub('8', '2'), sub('3', '9'), sub('9', '3')];
assert.deepStrictEqual(M.opcoes(M.estado(seis), 'A', '4', [...el, '10']).regulares, []); // limite de 6
assert.strictEqual(M.opcoes(M.estado([{ ...seis[0], limite: 8 }, ...seis.slice(1)]), 'A', '4', [...el, '10']).regulares[0], '10');
const t = { tipo: 'TEMPO', equipe: 'A' };
assert.throws(() => M.estado([ini('A'), t, t, t]));
e = M.estado([ini('A'), san('EQUIPE', 'RETARDAMENTO')]);
assert.strictEqual(e.set.pontos.B, 0);
e = M.estado([ini('A'), san('EQUIPE', 'RETARDAMENTO'), san('EQUIPE', 'RETARDAMENTO')]);
assert.strictEqual(e.set.pontos.B, 1); assert.strictEqual(e.set.saque, 'B');  // penalidade: ponto, saque e rodízio
assert.strictEqual(e.set.formacao.B[0], '12');
e = M.estado([ini('A'), san('1', 'RUDE')]);
assert.strictEqual(M.sancao(e, 'A', '1', 'RUDE'), 'EXPULSAO');
assert.strictEqual(M.sancao(e, 'A', '2', 'RUDE'), 'PENALIDADE');
const exp = [ini('A'), san('1', 'OFENSIVA')];
assert.throws(() => M.estado([...exp, ...p('A')]));                            // bloqueia o ponto
e = M.estado([...exp, sub('1', '7')]);
assert.strictEqual(e.set.pendentes.length, 0);
assert(!M.opcoes(e, 'A', '7', el).regulares.length);                           // expulso não volta no set
e = M.estado([...exp, { tipo: 'INCOMPLETA', equipe: 'A' }]);
assert(e.fimPendente && e.set.pontos.B === 25);
console.log('Etapa 3: todos os testes passaram');

// Versão 4
e = M.estado([ini('A'), sub('1', '7')]);
assert.strictEqual(M.impedimento(e, 'A', '7', el), '');                         // reserva pode devolver a vaga ao titular
assert.throws(() => M.estado([ini('A'), sub('1', '7'), sub('7', '8')]));       // só o titular volta no lugar dele
e = M.estado([ini('A'), sub('1', '7'), sub('7', '1')]);
assert.strictEqual(M.impedimento(e, 'A', '1', el), 'já saiu e voltou neste set');
assert.throws(() => M.estado([ini('A'), sub('1', '7'), sub('7', '1'), sub('1', '8')]));
assert.strictEqual(M.impedimento(M.estado(seis), 'A', '4', [...el, '10']), 'limite de 6 substituições atingido');
assert.strictEqual(M.estado([]).saqueObrigatorio, null);                       // 1º set: sorteio
assert.strictEqual(M.estado(set('B')).saqueObrigatorio, 'B');                  // A começou o 1º set
assert.strictEqual(M.estado([ini('B'), ...p('B', 25), { tipo: 'FIM_SET' }]).saqueObrigatorio, 'A');
assert.strictEqual(M.estado([...set('A'), ...set('B')]).saqueObrigatorio, null); // 3º set: novo sorteio
console.log('Versão 4: todos os testes passaram');

// Versão 5: PDF
const P = require('./pdf.js');
e = M.estado([ini('A'), ...p('A'), ...p('B'), ...p('B')]);
assert.deepStrictEqual(e.set.linhas.map(l => l.sacou + l.sacouEquipe), ['1A', '1A', '12B']); // quem sacou cada rali
assert(P.largura(P.cortar('Associação Atlética Muito Comprida', 20, 8), 8) <= 20);
assert(P.quebrar('palavra '.repeat(30).trim(), 40, 8).every(l => P.largura(l, 8) <= 40));
assert.strictEqual(P.codificar('Ação “ok” Ş 😀'), 'Ação \x93ok\x94 S ?');
const aj = { nomeEq: x => 'Equipe (' + x + ')', nomePessoa: (x, n) => n + ' Fulano', hora: () => '10:00', dataBR: x => x, NIVEL: { ADVERTENCIA: 'advertência' }, CATEGORIA: { RETARDAMENTO: 'retardamento' } };
const eqp = l => ({ tecnico: '', auxiliar: '', atletas: l.map(num => ({ num, nome: 'Fulano' })) });
const pdf = ev => Array.from(P.gerar({ info: {}, equipes: { A: eqp(A), B: eqp(B) } }, M.estado(ev), aj), c => String.fromCharCode(c)).join('');
for (const ev of [[], [ini('A'), san('EQUIPE', 'RETARDAMENTO'), ...p('A', 3)], [...set('A'), ...set('A')]]) {
  const txt = pdf(ev), xref = Number(txt.match(/startxref\n(\d+)/)[1]);
  assert.strictEqual(txt.slice(xref, xref + 4), 'xref');                       // estrutura do arquivo íntegra
  [...txt.matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert(txt.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)));
  assert(!/undefined|NaN/.test(txt));
}
assert(pdf([]).includes('NÃO INICIADA') && pdf([ini('A')]).includes('EM ANDAMENTO') && pdf([...set('A'), ...set('A')]).includes('Vencedor'));
console.log('Versão 5: todos os testes passaram');
// Versão 6: melhor de 5
const ini5 = s => ({ ...ini(s), melhorDe: 5 });
const s5 = (t, saque = 'A') => [ini5(saque), ...p(t, 25), { tipo: 'FIM_SET' }];
assert.strictEqual(M.estado([...s5('A'), ...s5('A')]).vencedor, null);           // 2 x 0 ainda não termina
assert.strictEqual(M.estado([...s5('A'), ...s5('A'), ...s5('A')]).vencedor, 'A');
assert(!M.estado([...s5('A'), ...s5('B'), ini5('A'), ...p('A', 15)]).fimPendente); // 3º set vai até 25
assert(!M.estado([...s5('A'), ...s5('B'), ini5('A'), ...p('A', 8)]).trocaPendente);
const dois = [...s5('A'), ...s5('B'), ...s5('A'), ...s5('B')];
assert(M.estado([...dois, ini5('B'), ...p('A', 8)]).trocaPendente);              // 5º set: troca aos 8, até 15
e = M.estado([...dois, ini5('B'), ...p('A', 15), { tipo: 'FIM_SET' }]);
assert(e.vencedor === 'A' && e.sets.A === 3 && e.sets.B === 2);
assert.deepStrictEqual([0, 1, 2, 3, 4].map(n => M.estado(dois.slice(0, n * 27)).saqueObrigatorio), [null, 'B', 'A', 'B', null]);
e = M.estado([...s5('A'), { tipo: 'INCOMPLETA', equipe: 'A' }]);
assert(e.vencedor === 'B' && e.sets.B === 3);
assert(pdf([...dois, ini5('B'), ...p('A', 15), { tipo: 'FIM_SET' }]).includes('Melhor de 5'));
console.log('Versão 6: todos os testes passaram');
// Versão 7: logo no PDF
require('./logo.js');
const comLogo = pdf([ini('A'), ...p('A', 3)]), xl = Number(comLogo.match(/startxref\n(\d+)/)[1]);
assert(comLogo.includes('/Logo Do') && comLogo.includes('/DCTDecode'));
assert.strictEqual(comLogo.slice(xl, xl + 4), 'xref');
[...comLogo.slice(xl).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert(comLogo.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)));
console.log('Versão 7: todos os testes passaram');