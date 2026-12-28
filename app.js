(function () {
  const CHAVE = 'sumula-volei-v1';
  const $ = id => document.getElementById(id);
  const novo = () => ({ nomes: { A: 'Equipe A', B: 'Equipe B' }, eventos: [], anulados: [], invertido: false, escalacao: { A: [], B: [] } });
  let dados = novo();
  try { dados = Object.assign(novo(), JSON.parse(localStorage.getItem(CHAVE)) || {}); } catch (e) {}
  const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch (e) { $('aviso').textContent = 'Atenção: este aparelho não está salvando a partida.'; } };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const registrar = ev => { dados.eventos.push(Object.assign({ hora: new Date().toISOString() }, ev)); salvar(); desenhar(); };

  function perguntar(texto, sim) {
    $('modalTexto').textContent = texto;
    $('modal').hidden = false;
    $('modalSim').onclick = () => { $('modal').hidden = true; sim(); };
    $('modalNao').onclick = () => { $('modal').hidden = true; };
  }

  function telaPreparo(e) {
    const campos = t => [4, 3, 2, 5, 6, 1].map(pos =>
      `<label>P${pos}<input inputmode="numeric" maxlength="3" data-eq="${t}" data-pos="${pos - 1}" value="${esc(dados.escalacao[t][pos - 1] || '')}"></label>`).join('');
    $('preparo').innerHTML = `<h2>Preparar o ${e.n}º set</h2>` + ['A', 'B'].map(t =>
      `<fieldset class="eq${t}"><legend>Equipe ${t}</legend><input class="nome" id="nome${t}" value="${esc(dados.nomes[t])}"><p>Camisas na formação inicial (rede em cima)</p><div class="quadra">${campos(t)}</div></fieldset>`).join('') +
      `<p>Quem saca primeiro?</p><div class="linha"><button class="iniciar" data-saque="A">Equipe A saca</button><button class="iniciar" data-saque="B">Equipe B saca</button></div><p id="erro" role="alert"></p>`;
    $('preparo').querySelectorAll('input').forEach(i => i.oninput = () => {
      if (i.dataset.eq) dados.escalacao[i.dataset.eq][+i.dataset.pos] = i.value.trim();
      else dados.nomes[i.id.slice(4)] = i.value;
      salvar();
    });
    $('preparo').querySelectorAll('.iniciar').forEach(b => b.onclick = () => {
      for (const t of ['A', 'B']) {
        const f = Array.from({ length: 6 }, (_, i) => dados.escalacao[t][i] || '');
        if (f.some(n => !/^\d{1,3}$/.test(n)) || new Set(f.map(Number)).size !== 6) {
          $('erro').textContent = `Equipe ${t}: informe seis camisas diferentes.`; return;
        }
      }
      registrar({ tipo: 'INICIO_SET', saque: b.dataset.saque, A: dados.escalacao.A.slice(0, 6), B: dados.escalacao.B.slice(0, 6) });
    });
  }

  function desenhar() {
    const e = Motor.estado(dados.eventos), s = e.set;
    const ordem = dados.invertido ? ['B', 'A'] : ['A', 'B'];
    $('sets').textContent = `Sets  ${dados.nomes[ordem[0]]} ${e.sets[ordem[0]]} × ${e.sets[ordem[1]]} ${dados.nomes[ordem[1]]}`;
    $('preparo').hidden = !!s || !!e.vencedor;
    $('jogo').hidden = !s;
    $('final').hidden = !e.vencedor;
    $('desfazer').disabled = !dados.eventos.length;
    if (!s && !e.vencedor) telaPreparo(e);
    if (e.vencedor) {
      $('final').innerHTML = `<h2>${esc(dados.nomes[e.vencedor])} venceu a partida</h2>` + e.historico.map(h => `<p>${h.n}º set: ${h.A} × ${h.B}</p>`).join('');
    }
    if (!s) return;
    $('placar').innerHTML = ordem.map(t =>
      `<button class="time eq${t}" data-eq="${t}" ${e.fimPendente || e.trocaPendente ? 'disabled' : ''}><span class="n">${esc(dados.nomes[t])}</span><span class="p">${s.pontos[t]}</span><span class="s">${s.saque === t ? '● saque: camisa ' + esc(s.formacao[t][0]) : '&nbsp;'}</span></button>`).join('');
    $('placar').querySelectorAll('button').forEach(b => b.onclick = () => {
      const agora = Date.now();
      if (agora - (desenhar.ultimo || 0) < 600) return; // evita toque duplo
      desenhar.ultimo = agora;
      registrar({ tipo: 'PONTO', equipe: b.dataset.eq });
    });
    $('quadras').innerHTML = ordem.map(t =>
      `<div class="eq${t}"><h3>${esc(dados.nomes[t])}</h3><div class="quadra">${[4, 3, 2, 5, 6, 1].map(p => `<div class="pos${p === 1 && s.saque === t ? ' saca' : ''}"><small>P${p}</small>${esc(s.formacao[t][p - 1])}</div>`).join('')}</div></div>`).join('');
    const acao = $('acao');
    acao.hidden = !(e.fimPendente || e.trocaPendente);
    if (e.fimPendente) { acao.textContent = `Encerrar o ${s.n}º set (${s.pontos.A} × ${s.pontos.B})`; acao.onclick = () => registrar({ tipo: 'FIM_SET' }); }
    else if (e.trocaPendente) { acao.textContent = 'Troca de lado feita'; acao.onclick = () => { dados.invertido = !dados.invertido; registrar({ tipo: 'TROCA_LADO' }); }; }
    $('linhas').innerHTML = s.linhas.slice().reverse().map(l =>
      `<li><b>${l.A} × ${l.B}</b> ${esc(dados.nomes[l.equipe])}${l.rodou ? ' (rodízio)' : ''}, saca ${esc(l.sacador)}</li>`).join('');
  }

  $('desfazer').onclick = () => {
    const ult = dados.eventos[dados.eventos.length - 1];
    const nome = { PONTO: 'o último ponto', INICIO_SET: 'o início do set', FIM_SET: 'o encerramento do set', TROCA_LADO: 'a troca de lado' }[ult.tipo];
    perguntar(`Desfazer ${nome}?`, () => {
      const ev = dados.eventos.pop();
      dados.anulados.push(Object.assign({ anuladoEm: new Date().toISOString() }, ev));
      if (ev.tipo === 'TROCA_LADO') dados.invertido = !dados.invertido;
      salvar(); desenhar();
    });
  };
  $('inverter').onclick = () => { dados.invertido = !dados.invertido; salvar(); desenhar(); };
  $('copia').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 1)], { type: 'application/json' }));
    a.download = 'partida-volei.json'; a.click();
  };
  $('nova').onclick = () => perguntar('Apagar esta partida e começar outra?', () => { dados = novo(); salvar(); desenhar(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  desenhar();
})();
