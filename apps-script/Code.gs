/**
 * Automação @renda272026 — publica Reels agendados, responde comentários e mensagens (Instagram Graph API).
 *
 * Como funciona (sem servidor, sem webhook):
 *  - publicarAgendados()   a cada 15 min: lê agenda.json do GitHub e publica o que já chegou na hora.
 *  - responderComentarios() a cada 10 min: comentário com a palavra-chave -> resposta pública + DM (resposta privada) com o passo a passo.
 *  - responderMensagens()   a cada 10 min: responde mensagens novas (janela de 24 h) com o guia do último vídeo.
 *
 * MODO TESTE (padrão): leituras reais, mas NENHUMA publicação/resposta é enviada. Tudo é só registrado na planilha "Log".
 * Para ligar de verdade: rode ativarModoReal(). Para voltar: ativarModoTeste().
 *
 * Segredos ficam em Propriedades do script (Configurações do projeto > Propriedades do script), nunca no código:
 *   ACCESS_TOKEN, IG_USER_ID, AGENDA_URL, VIDEO_BASE_URL   (ver README.md)
 */

const PROP = PropertiesService.getScriptProperties();
const DIA_MS = 86400000;

// ---------------------------------------------------------------- configuração

function cfg_() {
  const g = (k, d) => PROP.getProperty(k) || d;
  const c = {
    token: g('ACCESS_TOKEN'),
    igId: g('IG_USER_ID'),
    version: g('GRAPH_VERSION', 'v23.0'),
    agendaUrl: g('AGENDA_URL'),
    videoBase: g('VIDEO_BASE_URL'),
    modo: g('MODO', 'TESTE'),
    maxRespostas: Number(g('MAX_RESPOSTAS_POR_EXECUCAO', '10')),
    dmPadrao: g('DM_PADRAO',
      'Oi! Obrigado pelo interesse 🙌 Comente a palavra RENDA no vídeo que você gostou e eu te envio o passo a passo por aqui.'),
  };
  c.teste = c.modo !== 'REAL';
  return c;
}

function validarConfig_(c) {
  const falta = ['token', 'igId', 'agendaUrl', 'videoBase'].filter((k) => !c[k]);
  if (falta.length) throw new Error('Faltam propriedades do script: ' + falta.join(', ') + ' (veja README.md)');
}

function ativarModoReal() { PROP.setProperty('MODO', 'REAL'); log_('INFO', 'MODO REAL ativado: publicações e respostas serão enviadas.'); }
function ativarModoTeste() { PROP.setProperty('MODO', 'TESTE'); log_('INFO', 'MODO TESTE ativado: nada será enviado.'); }

// ---------------------------------------------------------------- planilha (log + estado)

function planilha_() {
  let id = PROP.getProperty('SHEET_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { /* recria */ } }
  const ss = SpreadsheetApp.create('Automação renda272026 (log e estado)');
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
  }
  return sh;
}

function log_(nivel, msg, dados) {
  Logger.log('[' + nivel + '] ' + msg + (dados ? ' ' + JSON.stringify(dados) : ''));
  aba_('Log', ['quando', 'nivel', 'mensagem', 'dados']).appendRow([new Date(), nivel, msg, dados ? JSON.stringify(dados).slice(0, 900) : '']);
}

function coluna_(aba, col) {
  const sh = aba_(aba, ['id', 'a', 'b', 'c']);
  const n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, col, n, 1).getValues().map((r) => String(r[0])) : [];
}

function publicados_() {
  const sh = aba_('Publicados', ['id_agenda', 'media_id', 'container_id', 'publicado_em']);
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, 4).getValues().map((r) => ({ id: String(r[0]), media_id: String(r[1]), container: String(r[2]), publicado_em: r[3] }));
}

function salvarContainer_(idAgenda, container) {
  aba_('Containers', ['id_agenda', 'container_id', 'criado_em']).appendRow([idAgenda, container, new Date()]);
}

function containerDe_(idAgenda) {
  const sh = aba_('Containers', ['id_agenda', 'container_id', 'criado_em']);
  const n = sh.getLastRow() - 1;
  if (n < 1) return null;
  const linhas = sh.getRange(2, 1, n, 3).getValues().filter((r) => String(r[0]) === idAgenda);
  if (!linhas.length) return null;
  const ult = linhas[linhas.length - 1];
  return Date.now() - new Date(ult[2]) < 2 * 3600 * 1000 ? String(ult[1]) : null; // container expira em ~24h; reaproveita só recente
}

// ---------------------------------------------------------------- Graph API

function qs_(o) { return Object.keys(o).map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(o[k])).join('&'); }

/** GET sempre real (só leitura). POST/escrita: no modo teste é apenas simulado e registrado. */
function api_(c, method, path, params, json) {
  const base = 'https://graph.facebook.com/' + c.version + '/' + path;
  const headers = { Authorization: 'Bearer ' + c.token };
  if (method === 'get') {
    const r = UrlFetchApp.fetch(base + '?' + qs_(params || {}), { method: 'get', headers, muteHttpExceptions: true });
    return resposta_(r, 'GET ' + path);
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

function comLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { log_('AVISO', 'Outra execução em andamento; pulando.'); return; }
  try { fn(); } finally { lock.releaseLock(); }
}

function agenda_(c) {
  const r = UrlFetchApp.fetch(c.agendaUrl + (c.agendaUrl.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Não consegui ler a agenda (' + r.getResponseCode() + '). Confira AGENDA_URL.');
  return JSON.parse(r.getContentText());
}

// ---------------------------------------------------------------- 1) publicação agendada

function publicarAgendados() {
  comLock_(() => {
    const c = cfg_(); validarConfig_(c);
    const feitos = new Set(publicados_().map((p) => p.id));
    const agora = Date.now();
    agenda_(c).forEach((item) => {
      if (feitos.has(item.id)) return;
      const quando = new Date(item.publicar_em).getTime();
      if (quando > agora) return;
      if (agora - quando > 12 * 3600 * 1000) { log_('AVISO', 'Item atrasado mais de 12 h, não publico sozinho: ' + item.id); return; }
      publicarItem_(c, item);
    });
  });
}

function publicarItem_(c, item) {
  log_('INFO', 'Publicando ' + item.id + (c.teste ? ' (TESTE)' : ''));
  let container = containerDe_(item.id);
  if (!container) {
    const r = api_(c, 'post', c.igId + '/media', {
      media_type: 'REELS',
      video_url: c.videoBase + item.video,
      caption: item.legenda,
      share_to_feed: 'true',
    });
    container = r.id;
    if (!r.simulado) salvarContainer_(item.id, container);
  }
  if (c.teste) {
    api_(c, 'post', c.igId + '/media_publish', { creation_id: container });
    return;
  }
  for (let i = 0; i < 12; i++) {
    const st = api_(c, 'get', container, { fields: 'status_code,status' });
    if (st.status_code === 'FINISHED') {
      const pub = api_(c, 'post', c.igId + '/media_publish', { creation_id: container });
      aba_('Publicados', ['id_agenda', 'media_id', 'container_id', 'publicado_em']).appendRow([item.id, pub.id, container, new Date()]);
      log_('OK', 'Publicado ' + item.id, { media_id: pub.id });
      return;
    }
    if (st.status_code === 'ERROR' || st.status_code === 'EXPIRED') {
      log_('ERRO', 'Vídeo rejeitado pelo Instagram: ' + item.id, st);
      return;
    }
    Utilities.sleep(20000); // IN_PROGRESS: espera o processamento do vídeo
  }
  log_('INFO', 'Vídeo ainda processando; tento de novo na próxima execução: ' + item.id);
}

// ---------------------------------------------------------------- 2) comentários

function ehPedido_(texto, item) {
  const t = semAcento_(texto);
  const chaves = [semAcento_(item.palavra_chave || 'renda')];
  return chaves.some((k) => t.indexOf(k) >= 0);
}

function respostaPublica_(item, n) {
  const lista = item.resposta_comentario && item.resposta_comentario.length ? item.resposta_comentario : ['Te enviei no direct! 📩'];
  return lista[n % lista.length];
}

function responderComentarios() {
  comLock_(() => {
    const c = cfg_(); validarConfig_(c);
    const agenda = agenda_(c);
    const feitos = new Set(coluna_('Comentarios', 1));
    let enviados = 0;
    publicados_().forEach((p) => {
      if (Date.now() - new Date(p.publicado_em) > 7 * DIA_MS) return; // resposta privada só vale 7 dias
      const item = agenda.find((a) => a.id === p.id);
      if (!item) return;
      const r = api_(c, 'get', p.media_id + '/comments', { fields: 'id,text,username,timestamp', limit: '50' });
      (r.data || []).forEach((cm) => {
        if (enviados >= c.maxRespostas || feitos.has(cm.id)) return;
        if (!ehPedido_(cm.text, item)) return;
        try {
          processarComentario_(c, item, cm, enviados);
          enviados++;
        } catch (e) { /* já registrado em api_ */ }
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
  Utilities.sleep(3000 + Math.floor(Math.random() * 5000)); // ritmo humano, evita parecer spam
}

// ---------------------------------------------------------------- 3) mensagens diretas

function responderMensagens() {
  comLock_(() => {
    const c = cfg_(); validarConfig_(c);
    const agenda = agenda_(c);
    const feitas = new Set(coluna_('DMs', 1));
    const ult = publicados_().filter((p) => Date.now() - new Date(p.publicado_em) < 7 * DIA_MS).pop();
    const itemUlt = ult ? agenda.find((a) => a.id === ult.id) : null;
    const r = api_(c, 'get', c.igId + '/conversations', {
      platform: 'instagram',
      fields: 'id,messages.limit(1){id,message,from,created_time}',
      limit: '20',
    });
    let enviados = 0;
    (r.data || []).forEach((conv) => {
      const m = conv.messages && conv.messages.data && conv.messages.data[0];
      if (!m || enviados >= c.maxRespostas) return;
      if (String(m.from && m.from.id) === String(c.igId)) return; // a última mensagem é nossa
      if (Date.now() - new Date(m.created_time) > DIA_MS) return; // fora da janela de 24 h
      if (feitas.has(m.id)) return;
      const texto = textoDm_(m.message, itemUlt, c);
      try {
        api_(c, 'post', c.igId + '/messages', null, { recipient: { id: m.from.id }, message: { text: texto } });
        aba_('DMs', ['message_id', 'usuario', 'quando']).appendRow([m.id, m.from.id, new Date()]);
        enviados++;
        Utilities.sleep(3000 + Math.floor(Math.random() * 5000));
      } catch (e) { /* já registrado */ }
    });
    log_('INFO', 'Mensagens: ' + enviados + ' respondida(s).');
  });
}

function textoDm_(mensagem, itemUlt, c) {
  const t = semAcento_(mensagem);
  const pedido = ['renda', 'passo', 'guia', 'quero', 'como'].some((k) => t.indexOf(k) >= 0);
  return pedido && itemUlt ? itemUlt.dm_passos : c.dmPadrao;
}

// ---------------------------------------------------------------- testes (nunca enviam nada)

function testarConexao() {
  const c = cfg_(); validarConfig_(c);
  const r = api_(c, 'get', c.igId, { fields: 'username,media_count,followers_count' });
  log_('OK', 'Conexão válida. Conta: @' + r.username, r);
}

function testarAgenda() {
  const c = cfg_(); validarConfig_(c);
  const feitos = new Set(publicados_().map((p) => p.id));
  agenda_(c).forEach((it) => {
    const quando = new Date(it.publicar_em);
    log_('INFO', it.id + ' | ' + Utilities.formatDate(quando, 'America/Sao_Paulo', 'dd/MM HH:mm') +
      ' | ' + (feitos.has(it.id) ? 'já publicado' : quando <= new Date() ? 'VENCIDO: seria publicado agora' : 'aguardando'));
    const head = UrlFetchApp.fetch(c.videoBase + it.video, { method: 'get', muteHttpExceptions: true });
    log_(head.getResponseCode() === 200 ? 'OK' : 'ERRO', 'Vídeo acessível? ' + it.video + ' -> HTTP ' + head.getResponseCode());
  });
}

/** Simula (sem enviar) a primeira publicação da agenda e uma conversa de comentário + DM. */
function testarFluxoCompleto() {
  const c = cfg_(); validarConfig_(c);
  c.teste = true;
  const item = agenda_(c)[0];
  publicarItem_(c, item);
  const cm = { id: 'COMENTARIO_FALSO', text: 'Quero! Renda 🙌', username: 'cliente_teste' };
  log_('INFO', 'Comentário "' + cm.text + '" é pedido? ' + ehPedido_(cm.text, item));
  log_('INFO', 'Resposta pública: ' + respostaPublica_(item, 0));
  log_('INFO', 'DM enviada seria: ' + item.dm_passos);
  log_('INFO', 'DM recebida "quero o passo a passo" -> ' + textoDm_('quero o passo a passo', item, c).slice(0, 120) + '...');
  log_('OK', 'Fluxo de teste concluído. Veja a aba Log da planilha. Nada foi enviado.');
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
