// Prévia para aprovação do cliente (1080×1350, padrão visual Cell Store aprovado em criativos-cellstore):
// fundo claro com fitas magenta, logo, selo, título com volume, moldura aberta com os dados do pedido,
// botão "Responda OK", rodapé em cápsula e a capinha grande como protagonista.
const Previa = (() => {
  const W = 1080, H = 1350, MAG = '#d81b7a', TINTA = '#14101f', TEXTO = '#3d3650', X = 70;
  let fundo, logo;
  const carregar = src => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; });

  async function preparar() {
    if (!fundo) [fundo, logo] = await Promise.all([carregar('previa/fundo-claro.jpg'), carregar('previa/logo.webp')]);
    await Promise.all(['900 80px Montserrat', '800 30px Montserrat', '600 26px Montserrat', '400 26px Montserrat'].map(f => document.fonts.load(f)));
  }

  function logoCor(cor, largura) {
    const h = largura * logo.naturalHeight / logo.naturalWidth;
    const c = Motor.novoCanvas(Math.round(largura), Math.round(h)), x = c.getContext('2d');
    x.drawImage(logo, 0, 0, c.width, c.height);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = cor; x.fillRect(0, 0, c.width, c.height);
    return c;
  }

  // capinha recortada (sem o fundo da foto base)
  function capinha(L, conteudo) {
    const comp = Motor.novoCanvas(L.W, L.H);
    Motor.compor(L, comp, conteudo, false);
    const k = L.caixa, m = 4;
    const c = Motor.novoCanvas(k.w + 2 * m, k.h + 2 * m), x = c.getContext('2d');
    x.drawImage(L.mascara, -k.x + m, -k.y + m);
    x.globalCompositeOperation = 'source-in';
    x.drawImage(comp, -k.x + m, -k.y + m);
    return c;
  }

  function ajustarFonte(x, texto, peso, max, largura) {
    let t = max;
    do { x.font = `${peso} ${t}px Montserrat`; if (x.measureText(texto).width <= largura) break; t -= 2; } while (t > 30);
    return t;
  }

  // título com o "3D suave" aprovado: contorno branco + camadas de sombra
  function titulo(x, texto, px, py, cor, camadas) {
    x.save();
    x.lineJoin = 'round'; x.lineWidth = 14; x.strokeStyle = '#fff';
    const [c1, c2, sombra] = camadas;
    x.shadowColor = sombra; x.shadowBlur = 22; x.shadowOffsetY = 16; x.strokeText(texto, px, py);
    x.shadowColor = 'transparent';
    x.fillStyle = c2; x.fillText(texto, px, py + 6);
    x.fillStyle = c1; x.fillText(texto, px, py + 3);
    x.strokeText(texto, px, py);
    x.fillStyle = cor; x.fillText(texto, px, py);
    x.restore();
  }

  function pilula(x, px, py, w, h, texto, tam) {
    x.save();
    x.shadowColor = 'rgba(120,10,70,.35)'; x.shadowBlur = 18; x.shadowOffsetY = 10;
    x.fillStyle = '#8a0d4a'; x.beginPath(); x.roundRect(px, py + 6, w, h, h / 2); x.fill();
    x.shadowColor = 'transparent';
    const g = x.createLinearGradient(0, py, 0, py + h); g.addColorStop(0, '#ec3d93'); g.addColorStop(1, '#c2126b');
    x.fillStyle = g; x.beginPath(); x.roundRect(px, py, w, h, h / 2); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(px + h / 2, py + 2); x.lineTo(px + w - h / 2, py + 2); x.stroke();
    x.fillStyle = '#fff'; x.font = `800 ${tam}px Montserrat`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(texto, px + w / 2, py + h / 2 + 1);
    x.restore();
  }

  async function gerar(L, conteudo, info) {
    await preparar();
    const c = Motor.novoCanvas(W, H), x = c.getContext('2d');
    // fundo (recorte central do fundo aprovado 1080×1920)
    const esc = W / fundo.naturalWidth, alt = H / esc;
    x.drawImage(fundo, 0, (fundo.naturalHeight - alt) / 2, fundo.naturalWidth, alt, 0, 0, W, H);

    // capinha protagonista à direita, com sombra dupla
    const cap = capinha(L, conteudo);
    const ch = 1080, cw = ch * cap.width / cap.height;
    const cx = Math.min(W - 50 - cw, W - 520), cy = 96;
    x.save();
    x.shadowColor = 'rgba(20,16,31,.30)'; x.shadowBlur = 70; x.shadowOffsetY = 36; x.drawImage(cap, cx, cy, cw, ch);
    x.shadowColor = 'rgba(20,16,31,.30)'; x.shadowBlur = 10; x.shadowOffsetY = 5; x.drawImage(cap, cx, cy, cw, ch);
    x.restore();
    const larguraTexto = cx - X - 30;

    // logo e selo
    x.drawImage(logoCor(MAG, 300), X, 72);
    pilula(x, X, 172, 360, 58, 'PRÉVIA DO SEU PEDIDO', 24);

    // título
    x.textBaseline = 'alphabetic';
    const t1 = 'Sua capinha', t2 = 'ficou assim!';
    const tam = Math.min(ajustarFonte(x, t1, 900, 88, larguraTexto), ajustarFonte(x, t2, 900, 88, larguraTexto));
    x.font = `900 ${tam}px Montserrat`;
    if ('letterSpacing' in x) x.letterSpacing = `${-0.05 * tam}px`;
    titulo(x, t1, X, 330, TINTA, ['#d9d4e4', '#bdb6cc', 'rgba(20,16,31,.28)']);
    titulo(x, t2, X, 330 + tam * 1.05, MAG, ['#f2d3e3', '#d9a6c1', 'rgba(120,10,70,.35)']);
    if ('letterSpacing' in x) x.letterSpacing = '0px';

    // moldura aberta à direita com os dados
    const my = 330 + tam * 1.05 + 70, linhas = [
      ['Cliente / pedido', info.cliente || '—'],
      ['Celular', info.modelo],
      ['Personalização', info.tipo],
      ['Data da prévia', info.data],
    ];
    const lh = 92, mh = linhas.length * lh + 40, mw = larguraTexto + 10, r = 34;
    x.save();
    x.fillStyle = 'rgba(255,255,255,.88)'; x.beginPath(); x.roundRect(X, my, mw, mh, r); x.fill();
    x.strokeStyle = MAG; x.lineWidth = 5; x.lineCap = 'round';
    x.beginPath();
    x.moveTo(X + mw * 0.72, my); x.lineTo(X + r, my); x.arcTo(X, my, X, my + r, r);
    x.lineTo(X, my + mh - r); x.arcTo(X, my + mh, X + r, my + mh, r); x.lineTo(X + mw * 0.72, my + mh);
    x.stroke();
    x.restore();
    linhas.forEach(([rot, val], i) => {
      const y = my + 30 + i * lh;
      x.fillStyle = TEXTO; x.font = '600 26px Montserrat'; x.fillText(rot, X + 34, y + 26);
      x.fillStyle = TINTA; ajustarFonte(x, val, 800, 32, mw - 60); x.fillText(val, X + 34, y + 66);
    });

    // botão e observação
    const by = my + mh + 44;
    pilula(x, X, by, mw, 84, '✓ Responda OK para aprovar', ajustarFonte(x, '✓ Responda OK para aprovar', 800, 30, mw - 50));
    // texto pequeno passa sobre a fita: halo branco para manter a leitura
    x.font = '600 26px Montserrat'; x.lineJoin = 'round';
    const nota = ['Confira nome, foto e posição.', 'As cores podem variar um pouco', 'na impressão.'];
    nota.forEach((l, i) => {
      const y = by + 84 + 50 + i * 34;
      x.save(); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 9; x.shadowColor = 'rgba(255,255,255,.9)'; x.shadowBlur = 10;
      x.strokeText(l, X, y); x.restore();
      x.fillStyle = TEXTO; x.fillText(l, X, y);
    });

    // rodapé em cápsula
    const fy = H - 112 - 28, fw = W - 2 * 40;
    x.save();
    x.shadowColor = 'rgba(20,16,31,.22)'; x.shadowBlur = 24; x.shadowOffsetY = 10;
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(40, fy, fw, 112, 56); x.fill();
    x.restore();
    x.save(); x.beginPath(); x.roundRect(40, fy, fw, 112, 56); x.clip();
    const lg = x.createLinearGradient(0, fy, 0, fy + 112); lg.addColorStop(0, '#ec3d93'); lg.addColorStop(1, '#c2126b');
    x.fillStyle = lg; x.beginPath(); x.moveTo(40, fy); x.lineTo(40 + 400, fy); x.lineTo(40 + 350, fy + 112); x.lineTo(40, fy + 112); x.fill();
    x.restore();
    const lb = logoCor('#fff', 270); x.drawImage(lb, 40 + 48, fy + (112 - lb.height) / 2);
    x.fillStyle = TINTA; x.font = '800 30px Montserrat'; x.textAlign = 'center';
    x.fillText('Capinha personalizada', 40 + 400 + (fw - 400) / 2, fy + 50);
    x.fillStyle = TEXTO; x.font = '600 26px Montserrat';
    x.fillText('Cell Store · desde 2006', 40 + 400 + (fw - 400) / 2, fy + 86);
    x.textAlign = 'left';
    return c;
  }

  return { gerar };
})();
