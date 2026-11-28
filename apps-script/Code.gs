/**
 * Automação @renda272026 — publica Reels agendados, responde comentários e mensagens (Instagram Graph API).
 * AGENDA, TEXTOS e RESPOSTAS ficam numa PLANILHA do Google (você edita lá, sem mexer no código).
 *
 * Primeira vez:  prepararPlanilha()  -> cria a planilha, as abas e importa a agenda do GitHub.
 * Depois:        testarConexao() -> testarAgenda() -> testarFluxoCompleto()   (nada é enviado em modo TESTE)
 * Para valer:    instalarGatilhos() e zLigarModoReal().   Parar: ativarModoTeste() / removerGatilhos().
 *
 * Abas da planilha:
 *   Agenda     uma linha por vídeo: id, video, publicar_em, legenda, palavras_chave, respostas_publicas, dm_passos, status...
 *   Mensagens  textos gerais: gatilhos_dm (quem escreve "eu quero"...), dm_padrao, resposta_publica_padrao.
 *   Log / Comentarios / DMs / Containers  registro do que o script fez (não edite).
 *
 * Segredos ficam em Propriedades do script: ACCESS_TOKEN e IG_USER_ID (nunca no código).
 */

const PROP = PropertiesService.getScriptProperties();
const DIA_MS = 86400000;
const URL_GITHUB = 'https://marcoseng4.github.io/renda272026-videos/';
const AGENDA_COLS = ['id', 'video', 'publicar_em', 'legenda', 'palavras_chave', 'respostas_publicas', 'dm_passos', 'status', 'media_id', 'publicado_em'];
const COL = { status: 8, media_id: 9, publicado_em: 10 }; // posições (1-based) na aba Agenda

// ---------------------------------------------------------------- configuração

function cfg_() {
  const g = (k, d) => PROP.getProperty(k) || d;
  const c = {
    token: g('ACCESS_TOKEN'),
    igId: g('IG_USER_ID'),
    version: g('GRAPH_VERSION', 'v23.0'),
    host: g('GRAPH_HOST', 'graph.facebook.com'),
    agendaUrl: g('AGENDA_URL', URL_GITHUB + 'agenda.json'),
    videoBase: g('VIDEO_BASE_URL', URL_GITHUB),
    modo: g('MODO', 'TESTE'),
    maxRespostas: Number(g('MAX_RESPOSTAS_POR_EXECUCAO', '10')),
  };
  c.teste = c.modo !== 'REAL';
  return c;
}

function validarConfig_(c) {
  const falta = ['token', 'igId'].filter((k) => !c[k]);
  if (falta.length) throw new Error('Faltam as propriedades do script ACCESS_TOKEN e/ou IG_USER_ID: ' + falta.join(', '));
}

function ativarModoTeste() { PROP.setProperty('MODO', 'TESTE'); log_('INFO', 'MODO TESTE ativado: nada será enviado.'); }

// ---------------------------------------------------------------- planilha

function planilha_() {
  const id = PROP.getProperty('SHEET_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { /* recria */ } }
  const ss = SpreadsheetApp.create('Automação renda272026 (agenda, respostas e log)');
  PROP.setProperty('SHEET_ID', ss.getId());
  return ss;
}

function aba_(nome, cabecalho) {
  const ss = planilha_();
  let sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.appendRow(cabecalho);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, cabecalho.length).setFontWeight('bold').setBackground('#FFC62E');
  }
  return sh;
}

function log_(nivel, msg, dados) {
  Logger.log('[' + nivel + '] ' + msg + (dados ? ' ' + JSON.stringify(dados) : ''));
  aba_('Log', ['quando', 'nivel', 'mensagem', 'dados']).appendRow([new Date(), nivel, msg, dados ? JSON.stringify(dados).slice(0, 900) : '']);
}

function coluna_(aba, col, cab) {
  const sh = aba_(aba, cab || ['id', 'a', 'b', 'c']);
  const n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, col, n, 1).getValues().map((r) => String(r[0])) : [];
}

/** Cria a planilha com as abas, os textos padrão e importa a agenda do GitHub. Rode UMA vez. */
function prepararPlanilha() {
  const ss = planilha_();
  aba_('Agenda', AGENDA_COLS);
  const m = aba_('Mensagens', ['chave', 'valor', 'observacao']);
  if (m.getLastRow() < 2) {
    m.getRange(2, 1, 3, 3).setValues([
      ['gatilhos_dm', 'eu quero, quero, renda, passo a passo, guia, como faço', 'Quem escrever qualquer uma destas expressões no direct recebe o passo a passo do último vídeo (separe por vírgula).'],
      ['dm_padrao', 'Oi! Obrigado pelo interesse 🙌 Escreva "eu quero" ou comente RENDA no vídeo que você gostou e eu te envio o passo a passo por aqui.', 'Resposta quando a pessoa escreve algo que não é pedido do guia.'],
      ['resposta_publica_padrao', 'Te enviei no direct! 📩', 'Usada quando a linha do vídeo não tem respostas_publicas.'],
    ]);
  }
  aba_('Log', ['quando', 'nivel', 'mensagem', 'dados']);
  aba_('Comentarios', ['comment_id', 'usuario', 'item', 'quando']);
  aba_('DMs', ['message_id', 'usuario', 'quando']);
  ['Página1', 'Sheet1', 'Planilha1'].forEach((n) => { const d = ss.getSheetByName(n); if (d && ss.getSheets().length > 1) ss.deleteSheet(d); });
  importarAgenda();
  const url = ss.getUrl();
  log_('OK', 'Planilha pronta: ' + url);
  Logger.log('PLANILHA: ' + url);
}

/** Copia para a aba Agenda os vídeos do agenda.json do GitHub que ainda não estão na planilha (não sobrescreve nada). */
function importarAgenda() {
  const c = cfg_();
  const r = UrlFetchApp.fetch(c.agendaUrl + '?t=' + Date.now(), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Não consegui ler ' + c.agendaUrl + ' (HTTP ' + r.getResponseCode() + ')');
  const itens = JSON.parse(r.getContentText());
  const sh = aba_('Agenda', AGENDA_COLS);
  const ja = new Set(coluna_('Agenda', 1, AGENDA_COLS));
  let novos = 0;
  itens.forEach((it) => {
    if (ja.has(it.id)) return;
    const chaves = [it.palavra_chave || 'renda', 'eu quero', 'quero'].filter((v, i, a) => a.indexOf(v) === i).join(', ');
    sh.appendRow([it.id, it.video, new Date(it.publicar_em), it.legenda, chaves, (it.resposta_comentario || []).join(' | '), it.dm_passos, 'aguardando', '', '']);
    novos++;
  });
  sh.getRange(2, 3, Math.max(1, sh.getLastRow() - 1), 1).setNumberFormat('dd/MM/yyyy HH:mm');
  log_('INFO', 'Agenda importada: ' + novos + ' novo(s), ' + ja.size + ' já existia(m).');
}

function msg_(chave, padrao) {
  const sh = aba_('Mensagens', ['chave', 'valor', 'observacao']);
  const n = sh.getLastRow() - 1;
  if (n < 1) return padrao;
  const lin = sh.getRange(2, 1, n, 2).getValues().find((r) => String(r[0]).trim() === chave);
  return lin && String(lin[1]).trim() ? String(lin[1]) : padrao;
}

function lista_(v, sep) { return String(v || '').split(sep || /[,;]/).map((s) => s.trim()).filter(Boolean); }

/** Lê a aba Agenda (fonte da verdade). */
function agenda_() {
  const sh = aba_('Agenda', AGENDA_COLS);
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, AGENDA_COLS.length).getValues().map((r, i) => ({
    linha: i + 2,
    id: String(r[0]).trim(),
    video: String(r[1]).trim(),
    publicar_em: r[2] instanceof Date ? r[2] : new Date(r[2]),
    legenda: String(r[3]),
    palavras: lista_(r[4]),
    respostas: lista_(r[5], '|'),
    dm_passos: String(r[6]),
    status: String(r[7]).trim().toLowerCase(),
    media_id: String(r[8]).trim(),
    publicado_em: r[9],
  })).filter((it) => it.id);
}

function publicados_() {
  return agenda_().filter((a) => a.media_id && a.status === 'publicado').map((a) => ({ id: a.id, media_id: a.media_id, publicado_em: a.publicado_em }));
}

function marcar_(item, status, mediaId) {
  const sh = aba_('Agenda', AGENDA_COLS);
  sh.getRange(item.linha, COL.status).setValue(status);
  if (mediaId) { sh.getRange(item.linha, COL.media_id).setValue(mediaId); sh.getRange(item.linha, COL.publicado_em).setValue(new Date()); }
}

function containerDe_(idAgenda) {
  const sh = aba_('Containers', ['id_agenda', 'container_id', 'criado_em']);
  const n = sh.getLastRow() - 1;
  if (n < 1) return null;
  const l = sh.getRange(2, 1, n, 3).getValues().filter((r) => String(r[0]) === idAgenda);
  if (!l.length) return null;
  const u = l[l.length - 1];
  return Date.now() - new Date(u[2]) < 2 * 3600 * 1000 ? String(u[1]) : null;
}

// ---------------------------------------------------------------- Graph API

function qs_(o) { return Object.keys(o).map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(o[k])).join('&'); }

/** GET é sempre real (só leitura). Escritas: no modo TESTE são apenas simuladas e registradas no Log. */
function api_(c, method, path, params, json) {
  const base = 'https://' + c.host + '/' + c.version + '/' + path;
  const headers = { Authorization: 'Bearer ' + c.token };
  if (method === 'get') {
    return resposta_(UrlFetchApp.fetch(base + '?' + qs_(params || {}), { method: 'get', headers, muteHttpExceptions: true }), 'GET ' + path);
  }
  if (c.teste) {
    log_('SIMULADO', method.toUpperCase() + ' ' + path, params || json);
    return { id: 'SIMULADO_' + Date.now(), simulado: true };
  }
  const opt = { method: 'post', headers, muteHttpExceptions: true };
  if (json) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(json); }
  else { opt.contentType = 'application/x-www-form-urlencoded'; opt.payload = qs_(params || {}); }
  return resposta_(UrlFetchApp.fetch(base, opt), 'POST ' + path);
}

function resposta_(r, rotulo) {
  const code = r.getResponseCode();
  let corpo = {};
  try { corpo = JSON.parse(r.getContentText()); } catch (e) { corpo = { raw: r.getContentText().slice(0, 300) }; }
  if (code >= 300 || corpo.error) {
    const err = corpo.error || {};
    log_('ERRO', rotulo + ' -> HTTP ' + code, { codigo: err.code, subcodigo: err.error_subcode, msg: err.message || corpo.raw });
    const e = new Error(rotulo + ' falhou: ' + (err.message || code));
    e.codigoMeta = err.code;
    throw e;
  }
  return corpo;
}

function semAcento_(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

/** Texto contém alguma das expressões como palavra inteira ("eu quero" casa "Eu quero!!" mas não "querido"). */
function casa_(texto, expressoes) {
  const limpa = (s) => ' ' + semAcento_(s).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  const t = limpa(texto);
  return expressoes.some((e) => { const q = limpa(e); return q.trim() && t.indexOf(q) >= 0; });
}

function comLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { log_('AVISO', 'Outra execução em andamento; pulando.'); return; }
  try { fn(); } finally { lock.releaseLock(); }
}

// ---------------------------------------------------------------- 1) publicação agendada

function publicarAgendados() {
  comLock_(() => {
    const c = cfg_(); validarConfig_(c);
    const agora = Date.now();
    agenda_().forEach((item) => {
      if (item.status && item.status !== 'aguardando') return; // publicado, erro, pausado...
      if (isNaN(item.publicar_em)) { log_('AVISO', 'Data inválida na linha ' + item.linha + ' (' + item.id + ')'); return; }
      if (item.publicar_em.getTime() > agora) return;
      if (agora - item.publicar_em.getTime() > 12 * 3600 * 1000) { log_('AVISO', 'Atrasado mais de 12 h, não publico sozinho: ' + item.id + ' (mude a data na planilha)'); return; }
      try { publicarItem_(c, item); } catch (e) { if (!c.teste) marcar_(item, 'erro'); }
    });
  });
}

function publicarItem_(c, item) {
  log_('INFO', 'Publicando ' + item.id + (c.teste ? ' (TESTE)' : ''));
  let container = containerDe_(item.id);
  if (!container) {
    const url = /^https?:/.test(item.video) ? item.video : c.videoBase + item.video;
    const r = api_(c, 'post', c.igId + '/media', { media_type: 'REELS', video_url: url, caption: item.legenda, share_to_feed: 'true' });
    container = r.id;
    if (!r.simulado) aba_('Containers', ['id_agenda', 'container_id', 'criado_em']).appendRow([item.id, container, new Date()]);
  }
  if (c.teste) { api_(c, 'post', c.igId + '/media_publish', { creation_id: container }); return; }
  for (let i = 0; i < 12; i++) {
    const st = api_(c, 'get', container, { fields: 'status_code,status' });
    if (st.status_code === 'FINISHED') {
      const pub = api_(c, 'post', c.igId + '/media_publish', { creation_id: container });
      marcar_(item, 'publicado', pub.id);
      log_('OK', 'Publicado ' + item.id, { media_id: pub.id });
      return;
    }
    if (st.status_code === 'ERROR' || st.status_code === 'EXPIRED') {
      log_('ERRO', 'Vídeo rejeitado pelo Instagram: ' + item.id, st);
      marcar_(item, 'erro');
      return;
    }
    Utilities.sleep(20000);
  }
  log_('INFO', 'Vídeo ainda processando; tento de novo na próxima execução: ' + item.id);
}

// ---------------------------------------------------------------- 2) comentários

function respostaPublica_(item, n) {
  const lista = item.respostas.length ? item.respostas : [msg_('resposta_publica_padrao', 'Te enviei no direct! 📩')];
  return lista[n % lista.length];
}

function responderComentarios() {
  comLock_(() => {
    const c = cfg_(); validarConfig_(c);
    const itens = agenda_();
    const feitos = new Set(coluna_('Comentarios', 1, ['comment_id', 'usuario', 'item', 'quando']));
    let enviados = 0;
    publicados_().forEach((p) => {
      if (Date.now() - new Date(p.publicado_em) > 7 * DIA_MS) return; // resposta privada só vale 7 dias
      const item = itens.find((a) => a.id === p.id);
      if (!item) return;
      const r = api_(c, 'get', p.media_id + '/comments', { fields: 'id,text,username,timestamp', limit: '50' });
      (r.data || []).forEach((cm) => {
        if (enviados >= c.maxRespostas || feitos.has(cm.id)) return;
        if (!casa_(cm.text, item.palavras.length ? item.palavras : ['renda'])) return;
        try { processarComentario_(c, item, cm, enviados); enviados++; } catch (e) { /* já registrado */ }
      });
    });
    log_('INFO', 'Comentários: ' + enviados + ' respondido(s).');
  });
}

function processarComentario_(c, item, cm, n) {
  api_(c, 'post', cm.id + '/replies', { message: respostaPublica_(item, n) });
  Utilities.sleep(2000 + Math.floor(Math.random() * 4000));
  api_(c, 'post', c.igId + '/messages', null, { recipient: { comment_id: cm.id }, message: { text: item.dm_passos } });
  aba_('Comentarios', ['comment_id', 'usuario', 'item', 'quando']).appendRow([cm.id, cm.username || '', item.id, new Date()]);
  Utilities.sleep(3000 + Math.floor(Math.random() * 5000)); // ritmo humano
}

// ---------------------------------------------------------------- 3) mensagens diretas ("eu quero")

function textoDm_(mensagem, itemUlt) {
  const gatilhos = lista_(msg_('gatilhos_dm', 'eu quero, quero, renda, passo a passo, guia, como faço'));
  if (itemUlt && casa_(mensagem, gatilhos)) return itemUlt.dm_passos;
  return msg_('dm_padrao', 'Oi! Obrigado pelo interesse 🙌 Escreva "eu quero" ou comente RENDA no vídeo que você gostou e eu te envio o passo a passo por aqui.');
}

function responderMensagens() {
  comLock_(() => {
    const c = cfg_(); validarConfig_(c);
    const itens = agenda_();
    const sh = aba_('DMs', ['message_id', 'usuario', 'quando']);
    const n = sh.getLastRow() - 1;
    const hist = n > 0 ? sh.getRange(2, 1, n, 3).getValues() : [];
    const feitas = new Set(hist.map((r) => String(r[0])));
    const ultimaPorUsuario = {};
    hist.forEach((r) => { ultimaPorUsuario[String(r[1])] = new Date(r[2]).getTime(); });
    const ult = publicados_().filter((p) => Date.now() - new Date(p.publicado_em) < 7 * DIA_MS)
      .sort((a, b) => new Date(a.publicado_em) - new Date(b.publicado_em)).pop();
    const itemUlt = ult ? itens.find((a) => a.id === ult.id) : null;
    const r = api_(c, 'get', c.igId + '/conversations', { platform: 'instagram', fields: 'id,messages.limit(1){id,message,from,created_time}', limit: '20' });
    let enviados = 0;
    (r.data || []).forEach((conv) => {
      const m = conv.messages && conv.messages.data && conv.messages.data[0];
      if (!m || enviados >= c.maxRespostas) return;
      if (String(m.from && m.from.id) === String(c.igId)) return;     // a última mensagem é nossa
      if (Date.now() - new Date(m.created_time) > DIA_MS) return;      // fora da janela de 24 h
      if (feitas.has(m.id)) return;
      if (Date.now() - (ultimaPorUsuario[String(m.from.id)] || 0) < 3600 * 1000) return; // no máximo 1 resposta por hora por pessoa
      try {
        api_(c, 'post', c.igId + '/messages', null, { recipient: { id: m.from.id }, message: { text: textoDm_(m.message, itemUlt) } });
        sh.appendRow([m.id, m.from.id, new Date()]);
        enviados++;
        Utilities.sleep(3000 + Math.floor(Math.random() * 5000));
      } catch (e) { /* já registrado */ }
    });
    log_('INFO', 'Mensagens: ' + enviados + ' respondida(s).');
  });
}

// ---------------------------------------------------------------- testes (nunca enviam nada)

/** 1º teste: lê a conta. Se o endereço da API configurado falhar, tenta o outro e diz qual usar (propriedade GRAPH_HOST). */
function testarConexao() {
  const c = cfg_(); validarConfig_(c);
  const hosts = [c.host].concat(['graph.facebook.com', 'graph.instagram.com'].filter((h) => h !== c.host));
  for (const h of hosts) {
    c.host = h;
    try {
      const r = api_(c, 'get', c.igId, { fields: 'username,media_count,followers_count' });
      log_('OK', 'Conexão válida em ' + h + '. Conta: @' + r.username, r);
      if (h !== cfg_().host) log_('AVISO', 'Crie a propriedade do script GRAPH_HOST = ' + h + ' para usar este endereço.');
      return;
    } catch (e) { log_('AVISO', 'Falhou em ' + h + ': ' + e.message); }
  }
  throw new Error('Nenhum endereço funcionou. Confira ACCESS_TOKEN e IG_USER_ID (veja a aba Log).');
}

function testarAgenda() {
  const c = cfg_();
  const agora = new Date();
  agenda_().forEach((it) => {
    const estado = it.status && it.status !== 'aguardando' ? it.status : (it.publicar_em <= agora ? 'VENCIDO: seria publicado agora' : 'aguardando');
    log_('INFO', it.id + ' | ' + Utilities.formatDate(it.publicar_em, 'America/Sao_Paulo', 'dd/MM HH:mm') + ' | ' + estado);
    const url = /^https?:/.test(it.video) ? it.video : c.videoBase + it.video;
    const r = UrlFetchApp.fetch(url, { method: 'get', headers: { Range: 'bytes=0-0' }, muteHttpExceptions: true });
    const ok = [200, 206].indexOf(r.getResponseCode()) >= 0;
    log_(ok ? 'OK' : 'ERRO', 'Vídeo acessível? ' + it.video + ' -> HTTP ' + r.getResponseCode());
  });
}

/** Simula (sem enviar) publicar o 1º vídeo, um comentário "Eu quero!" e uma DM "eu quero". */
function testarFluxoCompleto() {
  const c = cfg_(); validarConfig_(c);
  c.teste = true;
  const item = agenda_()[0];
  if (!item) throw new Error('A aba Agenda está vazia. Rode prepararPlanilha().');
  publicarItem_(c, item);
  const cm = { id: 'COMENTARIO_FALSO', text: 'Eu quero!! 🙌', username: 'cliente_teste' };
  log_('INFO', 'Comentário "' + cm.text + '" é pedido? ' + casa_(cm.text, item.palavras));
  log_('INFO', 'Resposta pública: ' + respostaPublica_(item, 0));
  log_('INFO', 'DM (resposta privada ao comentário): ' + item.dm_passos);
  const dm = 'eu quero';
  log_('INFO', 'DM recebida "' + dm + '" -> responderia: ' + textoDm_(dm, item).slice(0, 140) + '...');
  log_('INFO', 'DM recebida "oi" -> responderia: ' + textoDm_('oi', item).slice(0, 140) + '...');
  log_('OK', 'Fluxo de teste concluído. Veja a aba Log. NADA foi enviado.');
}

// ---------------------------------------------------------------- gatilhos

function instalarGatilhos() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('publicarAgendados').timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger('responderComentarios').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('responderMensagens').timeBased().everyMinutes(10).create();
  log_('OK', 'Gatilhos instalados (15/10/10 min). Modo atual: ' + cfg_().modo);
}

function removerGatilhos() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  log_('INFO', 'Gatilhos removidos.');
}

// ---------------------------------------------------------------- CUIDADO: liga o envio de verdade
// Fica por último de propósito, para não ser a função selecionada por padrão no editor.
function zLigarModoReal() { PROP.setProperty('MODO', 'REAL'); log_('INFO', 'MODO REAL ativado: publicações e respostas serão enviadas.'); }
