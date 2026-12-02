// Modelos compartilhados entre os computadores da fábrica (tabela estudio_modelos + depósito privado "modelos").
// Cada computador continua com a cópia local (IndexedDB); ao entrar como fábrica, manda o que só ele tem e
// recebe o que falta. Mesmo id nos dois lados: vale o mais novo. Apagar vale para todos.
const ModelosNuvem = (() => {
  const versao = m => m.atualizado || m.criado || 1;
  let sb = null, rodando = null, denovo = false, ultima = 0;

  const lerApagados = () => { try { return JSON.parse(localStorage.getItem('modelosApagados')) || {}; } catch { return {}; } };
  const gravarApagados = o => { try { localStorage.setItem('modelosApagados', JSON.stringify(o)); } catch {} };
  const ok = r => { if (r.error) throw r.error; return r.data; };

  async function subir(m, remoto) {
    const v = versao(m), dep = sb.storage.from('modelos');
    const raiz = `${m.id}/${v}-${Math.random().toString(36).slice(2, 8)}`;
    const base_path = `${raiz}-base`, cam_path = m.camFixa ? `${raiz}-cam` : null;
    ok(await dep.upload(base_path, m.base, { contentType: m.base.type || 'image/jpeg' }));
    if (cam_path) ok(await dep.upload(cam_path, m.camFixa, { contentType: 'image/png' }));
    const { base, camFixa, ...dados } = m;
    ok(await sb.from('estudio_modelos').upsert({ id: m.id, dados, base_path, cam_path, atualizado: v, apagado: false }));
    const velhos = remoto ? [remoto.base_path, remoto.cam_path].filter(Boolean) : [];
    if (velhos.length) await dep.remove(velhos); // sobra de arquivo não atrapalha: erro aqui é ignorado
  }
  async function descer(r) {
    const dep = sb.storage.from('modelos');
    const base = ok(await dep.download(r.base_path));
    const camFixa = r.cam_path ? ok(await dep.download(r.cam_path)) : null;
    await DB.salvar({ ...r.dados, id: r.id, base, camFixa, atualizado: r.atualizado });
  }

  async function passada() {
    const pend = lerApagados();
    const remotos = new Map(ok(await sb.from('estudio_modelos').select('*').limit(1000)).map(r => [r.id, r]));
    for (const [id, quando] of Object.entries(pend)) {
      const r = remotos.get(id);
      if (r && !r.apagado && r.atualizado <= quando) {
        ok(await sb.from('estudio_modelos').update({ apagado: true, atualizado: quando }).eq('id', id));
        r.apagado = true; r.atualizado = quando;
      }
      const agora = lerApagados(); if (agora[id] === quando) { delete agora[id]; gravarApagados(agora); }
    }
    const locais = new Map((await DB.todos()).map(m => [m.id, m]));
    const mudou = [], falhas = []; let recebidos = 0, enviados = 0;
    for (const r of remotos.values()) {
      const m = locais.get(r.id);
      try {
        if (r.apagado) { if (m && versao(m) <= r.atualizado) { await DB.apagar(r.id); locais.delete(r.id); mudou.push(r.id); } }
        else if (!m || versao(m) < r.atualizado) { await descer(r); mudou.push(r.id); recebidos++; }
      } catch (e) { falhas.push(e); }
    }
    for (const m of locais.values()) {
      if (m.id === 'demo') continue;
      const r = remotos.get(m.id);
      if (r && versao(m) <= r.atualizado) continue;
      try { await subir(m, r); enviados++; } catch (e) { falhas.push(e); }
    }
    // a demonstração só existe para quem ainda não tem nenhum modelo
    const todos = await DB.todos();
    if (todos.length > 1 && todos.some(m => m.id === 'demo') && !(E.L && E.L.modelo.id === 'demo')) { await DB.apagar('demo'); mudou.push('demo'); }
    if (mudou.length) await atualizarTela(mudou);
    falhas.forEach(e => console.warn('modelos: falha ao sincronizar', e));
    if (falhas.length) aviso('Alguns modelos não sincronizaram. Vou tentar de novo depois');
    else if (recebidos) aviso(`${recebidos} modelo${recebidos > 1 ? 's' : ''} atualizado${recebidos > 1 ? 's' : ''} de outro computador`);
    return { recebidos, enviados, falhas: falhas.length };
  }

  async function atualizarTela(ids) {
    ids.forEach(id => cacheCamadas.delete(id));
    await carregarModelos();
    if (!$('#tela-modelos').hidden && $('#cadastro').hidden) listarModelos();
    // o modelo aberto no editor mudou em outro computador: troca pela versão nova, mantendo a foto no lugar
    if (E.L && ids.includes(E.L.modelo.id) && modelos.some(m => m.id === E.L.modelo.id)) {
      const tf = E.tf && { ...E.tf }; $('#selModelo').value = E.L.modelo.id; E.L = null; await trocarModelo();
      if (tf) { E.tf = tf; sincronizarControles(); desenharEditor(); }
    }
  }

  // uma sincronização por vez; pedido no meio de outra roda logo em seguida
  function sincronizar() {
    if (!sb) return Promise.resolve(null);
    if (rodando) { denovo = true; return rodando; }
    ultima = Date.now();
    rodando = passada()
      .catch(e => { console.warn('modelos: sem sincronizar', e); return null; })
      .finally(() => { rodando = null; if (denovo) { denovo = false; sincronizar(); } });
    return rodando;
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - ultima > 60000) sincronizar(); });
  setInterval(() => { if (!document.hidden) sincronizar(); }, 5 * 60000);

  return {
    ligar(cliente) { sb = cliente; return sincronizar(); },
    desligar() { sb = null; },
    sincronizar,
    versao,
    apagado(id) { if (id === 'demo') return; const o = lerApagados(); o[id] = Date.now(); gravarApagados(o); sincronizar(); },
  };
})();
