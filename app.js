(function () {
  const CHAVE = 'sumula-volei-v1';
  const $ = id => document.getElementById(id);
  const VERSAO = 7;
  const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const atletaVazio = () => ({ num: '', nome: '', capitao: false, libero: false });
  const equipeVazia = nome => ({ nome, tecnico: '', auxiliar: '', atletas: Array.from({ length: 6 }, atletaVazio) });
  const novo = () => ({ info: { competicao: '', ginasio: '', data: hoje(), horario: '', naipe: '', melhorDe: '3', limiteSubs: '6', arbitro1: '', arbitro2: '', apontador: '', observacoes: '' },
    equipes: { A: equipeVazia('Equipe A'), B: equipeVazia('Equipe B') }, passo: 'dados', eventos: [], anulados: [], invertido: false, escalacao: { A: [], B: [] } });
  let dados = novo();
  try {
    const antigo = JSON.parse(localStorage.getItem(CHAVE));
    if (antigo) {
      dados = Object.assign(novo(), antigo);
      if (antigo.nomes && !antigo.equipes) for (const t of ['A', 'B']) dados.equipes[t].nome = antigo.nomes[t];
    }
  } catch (e) {}
  const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch (e) { $('aviso').textContent = 'Atenção: este aparelho não está salvando a partida.'; } };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const registrar = ev => {
    const novos = dados.eventos.concat(Object.assign({ hora: new Date().toISOString() }, ev));
    try { Motor.estado(novos); } catch (err) { $('aviso').textContent = err.message; return; }
    $('aviso').textContent = '';
    dados.eventos = novos; salvar(); desenhar();
  };

  function perguntar(texto, sim) {
    $('modalTexto').textContent = texto;
    $('modal').hidden = false;
    $('modalSim').onclick = () => { $('modal').hidden = true; sim(); };
    $('modalNao').onclick = () => { $('modal').hidden = true; };
  }

  const nomeEq = t => dados.equipes[t].nome.trim() || `Equipe ${t}`;
  const hora = iso => iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
  const dataBR = d => d.split('-').reverse().join('/');
  const atleta = (t, num) => dados.equipes[t].atletas.find(a => a.num === num) || { num, nome: '' };
  const ir = passo => { dados.passo = passo; salvar(); desenhar(); window.scrollTo(0, 0); };
  const erro = texto => { $('erro').textContent = texto; };

  function telaDados() {
    const campo = (k, rotulo, tipo = 'text') => `<label>${rotulo}<input type="${tipo}" data-info="${k}" value="${esc(dados.info[k])}"></label>`;
    $('preparo').innerHTML = `<h2>Dados da partida</h2><div class="form">${campo('competicao', 'Competição')}${campo('ginasio', 'Ginásio')}
      <div class="linha">${campo('data', 'Data', 'date')}${campo('horario', 'Horário previsto', 'time')}</div>
      <label>Naipe<select data-info="naipe">${['', 'Feminino', 'Masculino', 'Misto'].map(n => `<option value="${n}" ${dados.info.naipe === n ? 'selected' : ''}>${n || 'Selecione'}</option>`).join('')}</select></label>
      <label>Formato da partida<select data-info="melhorDe" ${dados.eventos.length ? 'disabled' : ''}>${[['3', 'Melhor de 3 sets (decisivo no 3º)'], ['5', 'Melhor de 5 sets (decisivo no 5º)']].map(([v, r]) => `<option value="${v}" ${String(dados.info.melhorDe || 3) === v ? 'selected' : ''}>${r}</option>`).join('')}</select></label>${dados.eventos.length ? '<p class="dica">O formato não pode mudar depois que a partida começa.</p>' : ''}
      <label>Substituições por set<select data-info="limiteSubs">${[['6', '6 (regra oficial)'], ['8', '8 (teste FIVB 2026)']].map(([v, r]) => `<option value="${v}" ${String(dados.info.limiteSubs || 6) === v ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
      ${campo('arbitro1', '1º árbitro')}${campo('arbitro2', '2º árbitro')}${campo('apontador', 'Apontador')}</div>
      <button class="principal" id="avancar">Continuar para equipes</button>`;
    $('preparo').querySelectorAll('[data-info]').forEach(i => i.oninput = () => { dados.info[i.dataset.info] = i.value; salvar(); });
    $('avancar').onclick = () => ir('equipes');
  }

  function validarEquipe(t) {
    const eq = dados.equipes[t];
    const lista = eq.atletas.filter(a => a.num || a.nome.trim());
    if (lista.some(a => !/^\d{1,3}$/.test(a.num))) return `${nomeEq(t)}: todo atleta precisa de um número.`;
    if (new Set(lista.map(a => Number(a.num))).size !== lista.length) return `${nomeEq(t)}: há números de camisa repetidos.`;
    if (lista.filter(a => !a.libero).length < 6) return `${nomeEq(t)}: cadastre pelo menos seis atletas, sem contar líberos.`;
    if (lista.filter(a => a.libero).length > 2) return `${nomeEq(t)}: no máximo dois líberos.`;
    if (lista.filter(a => a.capitao).length > 1) return `${nomeEq(t)}: marque só um capitão.`;
    return '';
  }

  function telaEquipes() {
    $('preparo').innerHTML = `<h2>Equipes e atletas</h2>` + ['A', 'B'].map(t => {
      const eq = dados.equipes[t];
      const campo = (k, rotulo) => `<label>${rotulo}<input data-eq="${t}" data-k="${k}" value="${esc(eq[k])}"></label>`;
      return `<fieldset class="eq${t}"><legend>Equipe ${t}</legend><div class="form">${campo('nome', 'Nome da equipe')}${campo('tecnico', 'Técnico')}${campo('auxiliar', 'Auxiliar (opcional)')}</div>
        <div class="atleta cab"><span>Nº</span><span>Nome</span><span>Cap.</span><span>Líb.</span><span></span></div>` +
        eq.atletas.map((a, i) => `<div class="atleta" data-eq="${t}" data-i="${i}"><input inputmode="numeric" maxlength="3" data-a="num" value="${esc(a.num)}" aria-label="Número"><input data-a="nome" value="${esc(a.nome)}" aria-label="Nome"><input type="checkbox" data-a="capitao" ${a.capitao ? 'checked' : ''} aria-label="Capitão"><input type="checkbox" data-a="libero" ${a.libero ? 'checked' : ''} aria-label="Líbero"><button data-remover aria-label="Remover atleta">×</button></div>`).join('') +
        `<button class="mais" data-mais="${t}">+ Adicionar atleta</button></fieldset>`;
    }).join('') + `<p id="erro" role="alert"></p><div class="linha"><button id="voltar">Voltar</button><button class="principal" id="avancar">Continuar para formação</button></div>`;
    $('preparo').querySelectorAll('[data-k]').forEach(i => i.oninput = () => { dados.equipes[i.dataset.eq][i.dataset.k] = i.value; salvar(); });
    $('preparo').querySelectorAll('.atleta[data-i]').forEach(linha => {
      const lista = dados.equipes[linha.dataset.eq].atletas, i = +linha.dataset.i;
      linha.querySelectorAll('[data-a]').forEach(c => c.oninput = () => { lista[i][c.dataset.a] = c.type === 'checkbox' ? c.checked : c.dataset.a === 'num' ? c.value.trim() : c.value; salvar(); });
      linha.querySelector('[data-remover]').onclick = () => { lista.splice(i, 1); salvar(); desenhar(); };
    });
    $('preparo').querySelectorAll('[data-mais]').forEach(b => b.onclick = () => { dados.equipes[b.dataset.mais].atletas.push(atletaVazio()); salvar(); desenhar(); });
    $('voltar').onclick = () => ir('dados');
    $('avancar').onclick = () => { const m = validarEquipe('A') || validarEquipe('B'); if (m) erro(m); else ir('set'); };
  }

  const alvo = { A: null, B: null };
  function telaFormacao(e) {
    const aptos = t => dados.equipes[t].atletas.filter(a => a.num && !a.libero && !e.desqualificados[t].includes(a.num) && !e.removidos[t].includes(a.num));
    const decisivo = e.n > 1 && e.n === e.melhorDe;
    const anterior = [...dados.eventos].reverse().find(ev => ev.tipo === 'INICIO_SET');
    for (const t of ['A', 'B']) {
      dados.escalacao[t] = Array.from({ length: 6 }, (_, i) => aptos(t).some(a => a.num === dados.escalacao[t][i]) ? dados.escalacao[t][i] : '');
      if (alvo[t] === null || dados.escalacao[t][alvo[t]]) alvo[t] = dados.escalacao[t].indexOf('');
    }
    $('preparo').innerHTML = `<h2>Formação do ${e.n}º set${decisivo ? ' (decisivo, até 15 pontos)' : ''}</h2><p class="dica">Toque nos atletas na ordem P1 a P6, ou toque antes na posição desejada. Toque numa posição preenchida para liberar.</p>` + ['A', 'B'].map(t =>
      `<fieldset class="eq${t}"><legend>${esc(nomeEq(t))}</legend><div class="quadra">${[4, 3, 2, 5, 6, 1].map(p => `<button class="vaga${alvo[t] === p - 1 ? ' alvo' : ''}" data-eq="${t}" data-vaga="${p - 1}"><small>P${p}</small>${esc(dados.escalacao[t][p - 1] || '–')}</button>`).join('')}</div>
       <div class="banco">${aptos(t).filter(a => !dados.escalacao[t].includes(a.num)).map(a => `<button data-eq="${t}" data-num="${esc(a.num)}"><b>${esc(a.num)}</b> ${esc(a.nome)}${a.capitao ? ' (C)' : ''}</button>`).join('')}</div></fieldset>`).join('') +
      (anterior ? `<button class="principal" id="repetir">Repetir formação do set anterior</button>` : '') +
      (e.saqueObrigatorio
        ? `<p>Saque inicial: <b>${esc(nomeEq(e.saqueObrigatorio))}</b>, porque a outra equipe começou sacando no set anterior.</p><button class="iniciar principal" data-saque="${e.saqueObrigatorio}">Iniciar o ${e.n}º set</button>`
        : `<p>Quem saca primeiro, conforme o sorteio?</p><div class="linha">${['A', 'B'].map(t => `<button class="iniciar principal" data-saque="${t}">${esc(nomeEq(t))}</button>`).join('')}</div>`) + `<p id="erro" role="alert"></p>` + ['A', 'B'].filter(t => e.n > 1 && aptos(t).length < 6).map(t => `<button class="mais" data-incompleta="${t}">${esc(nomeEq(t))} incompleta: encerrar a partida</button>`).join('') + `<button class="mais" id="voltar">Editar equipes e dados</button>`;
    $('preparo').querySelectorAll('[data-incompleta]').forEach(b => b.onclick = () => perguntar(`Encerrar a partida porque ${nomeEq(b.dataset.incompleta)} não tem seis atletas aptos?`, () => registrar({ tipo: 'INCOMPLETA', equipe: b.dataset.incompleta })));
    const refazer = () => { salvar(); desenhar(); };
    $('preparo').querySelectorAll('[data-vaga]').forEach(b => b.onclick = () => { const t = b.dataset.eq, i = +b.dataset.vaga; dados.escalacao[t][i] = ''; alvo[t] = i; refazer(); });
    $('preparo').querySelectorAll('[data-num]').forEach(b => b.onclick = () => { const t = b.dataset.eq; if (alvo[t] < 0) return; dados.escalacao[t][alvo[t]] = b.dataset.num; alvo[t] = null; refazer(); });
    if (anterior) $('repetir').onclick = () => { dados.escalacao = { A: anterior.A.slice(), B: anterior.B.slice() }; alvo.A = alvo.B = null; refazer(); };
    $('voltar').onclick = () => ir('equipes');
    $('preparo').querySelectorAll('.iniciar').forEach(b => b.onclick = () => {
      const falta = ['A', 'B'].find(t => dados.escalacao[t].some(n => !n));
      if (falta) return erro(`${nomeEq(falta)}: complete as seis posições.`);
      registrar({ tipo: 'INICIO_SET', melhorDe: Number(dados.info.melhorDe) || 3, limite: Number(dados.info.limiteSubs) || 6, saque: b.dataset.saque, A: dados.escalacao.A.slice(), B: dados.escalacao.B.slice() });
    });
  }

  const resumoSets = e => e.historico.map(h => `<p class="dica">${h.n}º set: ${h.A} × ${h.B} · ${hora(h.inicio)} às ${hora(h.fim)} (${Math.round((new Date(h.fim) - new Date(h.inicio)) / 60000)} min)</p>`).join('');
  function cabecalho(e) {
    const i = dados.info;
    return [i.competicao, i.ginasio, i.naipe, i.data && dataBR(i.data), e.inicio && `partida iniciada às ${hora(e.inicio)}`].filter(Boolean).map(esc).join(' · ');
  }

  const NIVEL = { ADVERTENCIA: 'advertência', PENALIDADE: 'penalidade', EXPULSAO: 'expulsão', DESQUALIFICACAO: 'desqualificação' };
  const CATEGORIA = { ADVERTENCIA: 'conduta menor', RUDE: 'conduta rude', OFENSIVA: 'conduta ofensiva', AGRESSAO: 'agressão', RETARDAMENTO: 'retardamento' };
  const nomePessoa = (t, p) => p === 'TEC' ? `técnico ${dados.equipes[t].tecnico}`.trim() : p === 'AUX' ? `auxiliar ${dados.equipes[t].auxiliar}`.trim() : p === 'EQUIPE' ? 'equipe' : `${p} ${atleta(t, p).nome}`.trim();
  const numeros = t => dados.equipes[t].atletas.filter(a => a.num && !a.libero).map(a => a.num);

  function painel(titulo, html, ligar) {
    $('painelCorpo').innerHTML = `<h3>${esc(titulo)}</h3>${html}<button class="mais" data-fechar>Cancelar</button>`;
    $('painel').hidden = false;
    $('painelCorpo').querySelector('[data-fechar]').onclick = fecharPainel;
    if (ligar) ligar($('painelCorpo'));
  }
  const fecharPainel = () => { $('painel').hidden = true; };
  const lista = itens => `<div class="lista">${itens.map(([v, r]) => `<button data-v="${esc(v)}">${esc(r)}</button>`).join('')}</div>`;
  const aoEscolher = fn => el => el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => fn(b.dataset.v));

  // A excepcional só é oferecida por lesão/doença ("lesao") ou por sanção, nunca como troca comum.
  function telaSubstituicao(t, sai, lesao) {
    const e = Motor.estado(dados.eventos), s = e.set;
    if (!sai) {
      const itens = s.formacao[t].map((n, i) => {
        const motivo = lesao ? '' : Motor.impedimento(e, t, n, numeros(t));
        return `<button data-v="${esc(n)}" ${motivo ? 'disabled' : ''}>${esc(`P${i + 1} · ${nomePessoa(t, n)}`)}${motivo ? `<br><small>${esc(motivo)}</small>` : ''}</button>`;
      }).join('');
      return painel(lesao ? `Lesão ou doença · ${nomeEq(t)} · quem sai?` : `Substituição · ${nomeEq(t)} · quem sai?`,
        `<div class="lista">${itens}</div>` + (lesao ? '' : '<button class="mais" data-lesao>Atleta com lesão ou doença</button>'),
        el => {
          aoEscolher(n => telaSubstituicao(t, n, lesao))(el);
          if (!lesao) el.querySelector('[data-lesao]').onclick = () => telaSubstituicao(t, null, true);
        });
    }
    const { regulares, excepcionais } = Motor.opcoes(e, t, sai, numeros(t));
    const obrigatoria = s.pendentes.some(p => p.equipe === t && p.num === sai);
    const fazer = (entra, excepcional) => { fecharPainel(); registrar({ tipo: 'SUBSTITUICAO', equipe: t, sai, entra, excepcional }); };
    if (regulares.length) return painel(`Sai ${nomePessoa(t, sai)} · quem entra?`, lista(regulares.map(n => [n, nomePessoa(t, n)])), aoEscolher(n => fazer(n, false)));
    if (excepcionais.length && (lesao || obrigatoria)) return painel(`Substituição excepcional · sai ${nomePessoa(t, sai)}`,
      `<p class="dica">Não há substituição regular possível. ${obrigatoria ? 'Por causa da sanção, a excepcional é permitida.' : 'A excepcional só vale para lesão ou doença.'} Quem sai não volta mais nesta partida.</p>` + lista(excepcionais.map(n => [n, nomePessoa(t, n)])), aoEscolher(n => fazer(n, true)));
    painel(`Sai ${nomePessoa(t, sai)}`, `<p class="dica">Não há atleta disponível para entrar.</p>` + (obrigatoria ? lista([['x', `Declarar ${nomeEq(t)} incompleta (perde o set)`]]) : ''),
      aoEscolher(() => { fecharPainel(); registrar({ tipo: 'INCOMPLETA', equipe: t }); }));
  }

  function telaSancao(t) {
    const eq = dados.equipes[t];
    const pessoas = [['EQUIPE', 'Retardamento de jogo (equipe)']].concat(eq.atletas.filter(a => a.num).map(a => [a.num, `${a.num} ${a.nome}${a.libero ? ' (líbero)' : ''}`]), [['TEC', nomePessoa(t, 'TEC')], ['AUX', nomePessoa(t, 'AUX')]]);
    const confirmar = (pessoa, categoria) => {
      const nivel = Motor.sancao(Motor.estado(dados.eventos), t, pessoa, categoria);
      const efeito = { ADVERTENCIA: 'Fica registrada, sem ponto.', PENALIDADE: `Ponto e saque para ${nomeEq(Motor.outro(t))}.`, EXPULSAO: 'Fora até o fim do set.', DESQUALIFICACAO: 'Fora até o fim da partida.' }[nivel];
      painel(`${NIVEL[nivel].toUpperCase()} · ${nomePessoa(t, pessoa)}`, `<p>${esc(CATEGORIA[categoria])}. ${esc(efeito)}</p>` + lista([['ok', 'Registrar sanção']]),
        aoEscolher(() => { fecharPainel(); registrar({ tipo: 'SANCAO', equipe: t, pessoa, categoria }); }));
    };
    painel(`Sanção · ${nomeEq(t)}`, lista(pessoas), aoEscolher(p => p === 'EQUIPE' ? confirmar(p, 'RETARDAMENTO') :
      painel(`Conduta · ${nomePessoa(t, p)}`, lista([['ADVERTENCIA', 'Menor (amarelo, só registro)'], ['RUDE', 'Rude'], ['OFENSIVA', 'Ofensiva'], ['AGRESSAO', 'Agressão']]), aoEscolher(c => confirmar(p, c)))));
  }

  function textoLinha(l) {
    if (l.tipo === 'TROCA_LADO') return 'Troca de lado';
    const eq = esc(nomeEq(l.equipe));
    if (l.tipo === 'SUBSTITUICAO') return `${eq}: ${l.excepcional ? 'substituição excepcional' : 'substituição'}, sai ${esc(l.sai)}, entra ${esc(l.entra)}`;
    if (l.tipo === 'TEMPO') return `${eq}: tempo de descanso`;
    if (l.tipo === 'SANCAO') return `${eq}: ${NIVEL[l.nivel]} (${CATEGORIA[l.categoria]}), ${esc(nomePessoa(l.equipe, l.pessoa))}`;
    if (l.tipo === 'INCOMPLETA') return `${eq}: equipe incompleta, set encerrado`;
    return `${eq}${l.motivo ? ' (penalidade)' : ''}${l.rodou ? ' (rodízio)' : ''}, saca ${esc(l.sacador)}`;
  }

  function cronometro() {
    const u = dados.eventos[dados.eventos.length - 1];
    const resta = u && u.tipo === 'TEMPO' ? 30 - Math.floor((Date.now() - new Date(u.hora)) / 1000) : 0;
    $('tempo').hidden = resta <= 0;
    if (resta > 0) $('tempo').textContent = `Tempo de ${nomeEq(u.equipe)} · ${resta} s`;
  }

  function desenhar() {
    const e = Motor.estado(dados.eventos), s = e.set;
    const ordem = dados.invertido ? ['B', 'A'] : ['A', 'B'];
    $('sets').textContent = `Sets  ${nomeEq(ordem[0])} ${e.sets[ordem[0]]} × ${e.sets[ordem[1]]} ${nomeEq(ordem[1])}`;
    $('cabecalho').innerHTML = cabecalho(e);
    $('logo').classList.toggle('mini', !!s); // durante o jogo sobra mais espaço para o placar
    $('preparo').hidden = !!s || !!e.vencedor;
    $('jogo').hidden = !s;
    $('final').hidden = !e.vencedor;
    $('desfazer').disabled = !dados.eventos.length;
    $('anteriores').innerHTML = e.vencedor ? '' : resumoSets(e);
    if (!s && !e.vencedor) ({ dados: telaDados, equipes: telaEquipes }[dados.passo] || (() => telaFormacao(e)))();
    if (e.vencedor) {
      $('final').innerHTML = `<h2>${esc(nomeEq(e.vencedor))} venceu a partida</h2><p class="dica">Início ${hora(e.inicio)} · término ${hora(e.fim)}</p>` + resumoSets(e);
    }
    if (!s) { $('linhas').innerHTML = ''; return; }
    $('placar').innerHTML = ordem.map(t =>
      `<button class="time eq${t}" data-eq="${t}" ${e.fimPendente || e.trocaPendente || s.pendentes.length ? 'disabled' : ''}><span class="n">${esc(nomeEq(t))}</span><span class="p">${s.pontos[t]}</span><span class="s">${s.saque === t ? '● saca ' + esc(s.formacao[t][0] + ' ' + atleta(t, s.formacao[t][0]).nome) : '&nbsp;'}</span></button>`).join('');
    $('placar').querySelectorAll('button').forEach(b => b.onclick = () => {
      const agora = Date.now();
      if (agora - (desenhar.ultimo || 0) < 600) return; // evita toque duplo
      desenhar.ultimo = agora;
      registrar({ tipo: 'PONTO', equipe: b.dataset.eq });
    });
    $('quadras').innerHTML = ordem.map(t =>
      `<div class="eq${t}"><h3>${esc(nomeEq(t))}</h3><div class="quadra">${[4, 3, 2, 5, 6, 1].map(p => `<div class="pos${p === 1 && s.saque === t ? ' saca' : ''}"><small>P${p}</small>${esc(s.formacao[t][p - 1])}<span>${esc(atleta(t, s.formacao[t][p - 1]).nome.split(' ')[0])}</span></div>`).join('')}</div>
       <div class="acoes"><button data-acao="sub" data-eq="${t}">Substituição ${s.nSubs[t]}/${s.limite}</button><button data-acao="tempo" data-eq="${t}" ${s.tempos[t] >= 2 ? 'disabled' : ''}>Tempo ${s.tempos[t]}/2</button><button data-acao="sancao" data-eq="${t}">Sanção</button></div></div>`).join('');
    $('quadras').querySelectorAll('[data-acao]').forEach(b => {
      const t = b.dataset.eq;
      b.disabled = b.disabled || e.fimPendente;
      b.onclick = () => ({ sub: () => telaSubstituicao(t), sancao: () => telaSancao(t), tempo: () => perguntar(`Registrar tempo para ${nomeEq(t)}?`, () => registrar({ tipo: 'TEMPO', equipe: t })) })[b.dataset.acao]();
    });
    const pend = s.pendentes[0];
    $('pendente').hidden = !pend;
    if (pend) { $('pendente').textContent = `Substituir agora: ${nomePessoa(pend.equipe, pend.num)} (${nomeEq(pend.equipe)})`; $('pendente').onclick = () => telaSubstituicao(pend.equipe, pend.num); }
    cronometro();
    const acao = $('acao');
    acao.hidden = !(e.fimPendente || e.trocaPendente);
    if (e.fimPendente) { acao.textContent = `Encerrar o ${s.n}º set (${s.pontos.A} × ${s.pontos.B})`; acao.onclick = () => registrar({ tipo: 'FIM_SET' }); }
    else if (e.trocaPendente) { acao.textContent = 'Troca de lado feita'; acao.onclick = () => { dados.invertido = !dados.invertido; registrar({ tipo: 'TROCA_LADO' }); }; }
    $('inicioSet').textContent = `${s.n}º set · início ${hora(s.inicio)}`;
    $('linhas').innerHTML = s.linhas.slice().reverse().map(l =>
      `<li><small>${hora(l.hora)}</small> <b>${l.A} × ${l.B}</b> ${textoLinha(l)}</li>`).join('');
  }

  $('desfazer').onclick = () => {
    const ult = dados.eventos[dados.eventos.length - 1];
    const nome = { PONTO: 'o último ponto', INICIO_SET: 'o início do set', FIM_SET: 'o encerramento do set', TROCA_LADO: 'a troca de lado', SUBSTITUICAO: 'a substituição', TEMPO: 'o tempo de descanso', SANCAO: 'a sanção', INCOMPLETA: 'a declaração de equipe incompleta' }[ult.tipo];
    perguntar(`Desfazer ${nome}?`, () => {
      const ev = dados.eventos.pop();
      dados.anulados.push(Object.assign({ anuladoEm: new Date().toISOString() }, ev));
      if (ev.tipo === 'TROCA_LADO') dados.invertido = !dados.invertido;
      salvar(); desenhar();
    });
  };
  $('inverter').onclick = () => { dados.invertido = !dados.invertido; salvar(); desenhar(); };
  function telaPDF() {
    const e = Motor.estado(dados.eventos);
    const criar = () => {
      const bytes = SumulaPDF.gerar(dados, e, { nomeEq, nomePessoa, hora, dataBR, NIVEL, CATEGORIA });
      const parte = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      return new File([bytes], `sumula-${parte(nomeEq('A')) || 'a'}-x-${parte(nomeEq('B')) || 'b'}-${dados.info.data || hoje()}.pdf`, { type: 'application/pdf' });
    };
    const baixar = arquivo => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(arquivo); a.download = arquivo.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    };
    let podeEnviar = false;
    try { podeEnviar = !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }); } catch (err) {}
    painel('PDF da súmula', (e.vencedor ? '' : '<p class="dica">A partida ainda não terminou. O PDF sairá marcado como súmula parcial.</p>') +
      `<label>Observações (opcional)<textarea id="obs" rows="4">${esc(dados.info.observacoes || '')}</textarea></label>` +
      (podeEnviar ? '<button class="principal" id="pdfEnviar">Enviar ou salvar (WhatsApp, e-mail...)</button>' : '') +
      `<button class="${podeEnviar ? 'mais' : 'principal'}" id="pdfBaixar">Baixar PDF</button>`, () => {
      $('obs').oninput = () => { dados.info.observacoes = $('obs').value; salvar(); };
      $('pdfBaixar').onclick = () => { baixar(criar()); fecharPainel(); };
      if (podeEnviar) $('pdfEnviar').onclick = () => {
        const arquivo = criar();
        navigator.share({ files: [arquivo], title: 'Súmula de vôlei' }).then(fecharPainel).catch(err => { if (err.name !== 'AbortError') { baixar(arquivo); fecharPainel(); } });
      };
    });
  }
  $('pdf').onclick = telaPDF;
  $('copia').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 1)], { type: 'application/json' }));
    a.download = 'partida-volei.json'; a.click();
  };
  $('nova').onclick = () => perguntar('Apagar esta partida e começar outra?', () => { dados = novo(); salvar(); desenhar(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  setInterval(cronometro, 500);
  $('versao').textContent = `versão ${VERSAO}`;
  desenhar();
})();
