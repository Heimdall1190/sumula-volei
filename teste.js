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
