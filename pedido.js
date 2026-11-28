// Ligação com o Portal de pedidos: login da fábrica, busca pelo nº do pedido (monta o mockup sozinho)
// e "Enviar ao cliente" (copia a prévia e abre a conversa no WhatsApp Web com a mensagem pronta).
(() => {
  const cfg = window.CONFIG || {};
  const sb = window.supabase && cfg.supabaseUrl ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
  const URL_ESTAMPAS = (cfg.urlPortal || '') + 'estampas/';
  const MSG_PADRAO = 'Oi, {nome}! Aqui é da Cell Store 😊 Sua capinha personalizada para *{celular}* ficou assim 👇\n\nConfere a foto, o nome e a posição e responde *OK* para a gente produzir. Se quiser mudar algo, é só falar! (Pedido #{pedido})';
  let usuario = null, depoisDoLogin = null;

  // ---------- conta ----------
  async function atualizarConta() {
    if (!sb) { $('#btConta').textContent = 'Sem conexão'; return; }
    const { data } = await sb.auth.getSession();
    usuario = data.session ? data.session.user : null;
    $('#btConta').textContent = usuario ? `${usuario.email.split('@')[0]} · sair` : 'Entrar';
  }
  $('#btConta').onclick = async () => {
    if (!sb) return aviso('Não consegui carregar a conexão com o Portal');
    if (usuario) { if (confirm('Sair do acesso da fábrica?')) { await sb.auth.signOut(); await atualizarConta(); } return; }
    abrirLogin();
  };
  function abrirLogin(depois) {
    depoisDoLogin = depois || null;
    $('#erroLogin').textContent = ''; $('#janelaLogin').hidden = false; setTimeout(() => $('#inUsuario').focus(), 50);
  }
  $('#btFecharLogin').onclick = () => { $('#janelaLogin').hidden = true; depoisDoLogin = null; };
  $('#formLogin').onsubmit = async e => {
    e.preventDefault();
    const u = $('#inUsuario').value.trim().toLowerCase(), s = $('#inSenha').value;
    const { error } = await sb.auth.signInWithPassword({ email: u.includes('@') ? u : `${u}@${cfg.dominioLogin}`, password: s });
    if (error) { $('#erroLogin').textContent = 'Usuário ou senha não conferem.'; return; }
    $('#inSenha').value = ''; $('#janelaLogin').hidden = true;
    await atualizarConta(); aviso('Conectado ao Portal');
    if (depoisDoLogin) { const f = depoisDoLogin; depoisDoLogin = null; f(); }
  };

  // ---------- buscar pedido ----------
  const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/\(.*?\)/g, '').replace(/\bsamsung\b|\bapple\b/g, '').replace(/\bmotorola\b/g, 'moto').replace(/[^a-z0-9+]/g, '');
  function acharModelo(celular) {
    const alvo = norm(celular); if (!alvo) return null;
    return modelos.find(m => norm(m.nome) === alvo)
      || modelos.find(m => norm(m.nome).endsWith(alvo) || alvo.endsWith(norm(m.nome)))
      || null;
  }
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const primeiroNome = s => { const n = (s || '').trim().split(/\s+/)[0] || ''; return n ? n[0].toUpperCase() + n.slice(1).toLowerCase() : ''; };

  $('#formPedido').onsubmit = e => { e.preventDefault(); buscar($('#inPedido').value); };
  async function buscar(valor) {
    const id = parseInt(String(valor).replace(/\D/g, ''), 10);
    if (!id) return aviso('Digite o número do pedido');
    if (!sb) return aviso('Não consegui carregar a conexão com o Portal');
    if (!usuario) return abrirLogin(() => buscar(id));
    const bt = $('#btBuscar'); bt.disabled = true; bt.textContent = '…';
    try {
      const { data: p, error } = await sb.from('pedidos').select('*, loja:lojas(nome)').eq('id', id).maybeSingle();
      if (error) throw error;
      if (!p) { aviso(`Pedido #${id} não encontrado (ou sem permissão)`); return; }
      await carregarPedido(p);
    } catch (er) { console.error(er); aviso('Não consegui buscar o pedido: ' + (er.message || er)); }
    finally { bt.disabled = false; bt.textContent = 'Buscar'; }
  }

  async function carregarPedido(p) {
    const alertas = [];
    // 1) modelo do celular
    const mod = acharModelo(p.celular);
    if (mod) { $('#selModelo').value = mod.id; localStorageSet('ultimoModelo', mod.id); await trocarModelo(); }
    else alertas.push(`Modelo “${esc(p.celular || '—')}” não está cadastrado aqui: cadastre em Modelos ou escolha outro.`);
    // 2) começa do zero (sem textos/fundo do pedido anterior)
    E.textos = []; E.sel = null; E.fundo = null;
    // 3) arte: foto do cliente ou estampa do catálogo
    let arte = null;
    if (p.pers === 'foto') {
      if (p.foto_path) {
        const { data, error } = await sb.storage.from('fotos').createSignedUrl(p.foto_path, 600);
        if (error) alertas.push('Não consegui abrir a foto do pedido.');
        else arte = new File([await (await fetch(data.signedUrl)).blob()], `pedido-${p.id}.jpg`, { type: 'image/jpeg' });
      } else if (p.foto_whats) alertas.push('A foto deste pedido foi enviada pelo WhatsApp: arraste ou cole a foto aqui.');
      else alertas.push('Pedido sem foto anexada.');
      if (p.foto_alerta) alertas.push('A loja avisou que a foto é pequena (pode sair pixelada).');
    } else if (p.codigo) {
      const r = await fetch(URL_ESTAMPAS + encodeURIComponent(p.codigo) + '.webp');
      if (r.ok) arte = new File([await r.blob()], `${p.codigo}.webp`, { type: 'image/webp' });
      else alertas.push(`Não achei a imagem da estampa ${esc(p.codigo)}.`);
      alertas.push('A imagem do catálogo aqui é só para a prévia: para imprimir, use o arquivo original da estampa.');
    }
    if (arte) { await abrirFoto(arte); E.somentePrevia = p.pers !== 'foto'; }
    else { E.arte = E.foto = E.alfa = null; E.tf = null; $('#ajustes').hidden = true; }
    // 4) nome
    if (p.pers === 'nome' && p.texto_nome) {
      $('#btAddTexto').click();
      const t = E.textos[E.textos.length - 1]; if (t) t.txt = p.texto_nome;
      document.activeElement && document.activeElement.blur(); painelTexto();
    }
    // 5) dados da prévia e do envio
    E.pedido = p;
    E.tipoPedido = p.pers === 'foto' ? 'Com foto' : p.pers === 'nome' ? `${p.codigo || 'Nome'} · “${p.texto_nome || ''}”` : `Estampa ${p.codigo || ''}`;
    const nomeBonito = (p.cliente || '').trim().toLowerCase().replace(/(^|\s)(\p{L})/gu, (a, b, c) => b + c.toUpperCase()).replace(/\b(Da|De|Do|Das|Dos|E)\b/g, s => s.toLowerCase());
    $('#inNome').value = `${nomeBonito || 'Cliente'} · #${p.id}`;
    $('#cartaoPedido').hidden = false;
    $('#cartaoPedido').innerHTML = `<b>#${p.id}</b> · ${esc(p.cliente || 'sem nome')}${p.whats ? ' · ' + esc(p.whats) : ''}<br>
      ${esc(p.celular || '—')} · ${esc(E.tipoPedido)} · ${esc(p.loja ? p.loja.nome : '')}
      ${alertas.map(a => `<span class="alerta">⚠ ${a}</span>`).join('')}`;
    mostrarEnvio(); desenharEditor();
    aviso(`Pedido #${p.id} carregado`);
  }

  // ---------- enviar ao cliente ----------
  function mostrarEnvio() {
    const ok = !!(E.pedido && E.pedido.whats);
    $('#btEnviarCliente').hidden = !ok; $('#opcMensagem').hidden = !ok;
  }
  $('#txMensagem').value = localStorageGet('mensagemCliente') || MSG_PADRAO;
  $('#txMensagem').oninput = e => localStorageSet('mensagemCliente', e.target.value);
  $('#btMsgPadrao').onclick = () => { $('#txMensagem').value = MSG_PADRAO; localStorageSet('mensagemCliente', MSG_PADRAO); };

  function telefone(w) {
    let d = String(w || '').replace(/\D/g, '');
    if (d.startsWith('0')) d = d.replace(/^0+/, '');
    if (d.length === 10 || d.length === 11) d = '55' + d;
    return d.length >= 12 ? d : '';
  }

  $('#btEnviarCliente').onclick = async () => {
    const p = E.pedido; if (!p || !E.L) return;
    const fone = telefone(p.whats);
    if (!fone) return aviso('O WhatsApp deste pedido parece incompleto: confira no Portal');
    const msg = $('#txMensagem').value
      .replaceAll('{nome}', primeiroNome(p.cliente) || 'tudo bem')
      .replaceAll('{celular}', E.L.modelo.nome.replace(/\s*\(.*\)$/, ''))
      .replaceAll('{pedido}', p.id);
    const bt = $('#btEnviarCliente'); bt.disabled = true;
    try {
      // a cópia começa já no clique (o navegador exige), com a imagem sendo gerada em seguida
      const png = montarPrevia().then(c => new Promise(ok => c.toBlob(ok, 'image/png')));
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      window.open(`https://web.whatsapp.com/send?phone=${fone}&text=${encodeURIComponent(msg)}`, 'whatsapp-cellstore');
      aviso('Prévia copiada: na conversa, aperte Ctrl+V e envie');
    } catch (er) {
      console.error(er);
      // sem permissão de copiar: baixa a prévia e abre a conversa mesmo assim
      try {
        const c = await montarPrevia();
        baixar(await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.92)), `previa-pedido-${p.id}.jpg`);
      } catch { }
      window.open(`https://web.whatsapp.com/send?phone=${fone}&text=${encodeURIComponent(msg)}`, 'whatsapp-cellstore');
      aviso('Não consegui copiar: a prévia foi baixada, arraste para a conversa');
    }
    bt.disabled = false;
  };

  // trocar de foto/modelo à mão mantém o pedido; "Remover foto" também. Link direto: ?pedido=1234
  atualizarConta().then(async () => {
    const q = new URLSearchParams(location.search).get('pedido') || (location.hash.match(/pedido=(\d+)/) || [])[1];
    if (!q) return;
    for (let i = 0; i < 30 && !modelos.length; i++) await new Promise(r => setTimeout(r, 100)); // espera os modelos carregarem
    $('#inPedido').value = q; buscar(q);
  });
  window.EstudioPedido = { carregarPedido }; // usado nos testes
  if (sb) sb.auth.onAuthStateChange(() => atualizarConta());
})();
