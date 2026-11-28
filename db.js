// Guarda os modelos no IndexedDB do navegador (imagens como Blob).
const DB = (() => {
  let conexao;
  function abrir() {
    if (conexao) return conexao;
    conexao = new Promise((ok, erro) => {
      const r = indexedDB.open('estudio-mockup', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('modelos', { keyPath: 'id' });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => erro(r.error);
    });
    return conexao;
  }
  async function tx(modo, fn) {
    const db = await abrir();
    return new Promise((ok, erro) => {
      const t = db.transaction('modelos', modo);
      const req = fn(t.objectStore('modelos'));
      t.oncomplete = () => ok(req && req.result);
      t.onerror = () => erro(t.error);
    });
  }
  return {
    todos: () => tx('readonly', s => s.getAll()),
    salvar: m => tx('readwrite', s => s.put(m)),
    apagar: id => tx('readwrite', s => s.delete(id)),
  };
})();
