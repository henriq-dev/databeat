/* =========================================================
   script.js — Banco de Dados em Movimento
   JavaScript puro (Vanilla). Sem bibliotecas.
   Sumário:
   1. Utilitários
   2. Rolagem: cabeçalho, progresso e linha do tempo
   3. Scroll Reveal coreografado (IntersectionObserver)
   4. Menu mobile e link ativo
   5. Typewriter do título
   6. Fundo animado: rede de partículas (Canvas)
   7. Diagrama de fluxo de dados (SVG)
   8. Cards que viram (Dado × Informação e ACID)
   9. Spotlight e Tilt 3D
   10. Laboratório SQL vivo
   11. Inicialização
   ========================================================= */
"use strict";

/* ---------- 1. UTILITÁRIOS ---------- */
const $ = (seletor, base = document) => base.querySelector(seletor);
const $$ = (seletor, base = document) => [...base.querySelectorAll(seletor)];

// Avisa o CSS que o JS está ativo (o Scroll Reveal só esconde elementos nesse caso)
document.documentElement.classList.add("js");

const reduzMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const temMouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

const limitar = (valor, min, max) => Math.min(max, Math.max(min, valor));
const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));
const suavizar = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2); // ease in-out

// Colore um trecho de SQL (escapa < e > primeiro, por segurança, e depois marca as palavras-chave)
function realcarSql(sql) {
  return sql
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/(--.*)$/gm, '<span class="cm">$1</span>')
    .replace(/\b(SELECT|FROM|WHERE|INSERT INTO|VALUES|UPDATE|SET|DELETE|START TRANSACTION|COMMIT|ROLLBACK|INNER JOIN|LEFT JOIN|ON)\b/g, '<span class="kw">$1</span>')
    .replace(/('[^']*')/g, '<span class="str">$1</span>');
}

/* Roda `quadro` a cada frame, mas só enquanto o elemento está visível e a aba ativa.
   Assim as animações pesadas não gastam bateria fora da tela. */
function animarQuandoVisivel(elemento, quadro) {
  let visivel = false;
  let rodando = false;

  function ciclo(ts) {
    if (!visivel || document.hidden) { rodando = false; return; }
    quadro(ts);
    requestAnimationFrame(ciclo);
  }
  function atualizar() {
    if (visivel && !document.hidden && !rodando) {
      rodando = true;
      requestAnimationFrame(ciclo);
    }
  }
  new IntersectionObserver(([entrada]) => { visivel = entrada.isIntersecting; atualizar(); }).observe(elemento);
  document.addEventListener("visibilitychange", atualizar);
}

/* ---------- 2. ROLAGEM ---------- */
const header = $(".site-header");
const barraProgresso = $("#progress");
const trilhoTimeline = $(".timeline__track");
const preenchimento = $("#timeline-fill");
const itensTimeline = $$(".tl-item");

function atualizarTimeline() {
  // A "âncora" é um ponto a 60% da altura da tela: a linha preenche até ele
  const ancora = window.innerHeight * 0.6;
  const trilho = trilhoTimeline.getBoundingClientRect();
  const progresso = limitar((ancora - trilho.top) / trilho.height, 0, 1);
  preenchimento.style.transform = `scaleY(${progresso})`; // transform = animação leve (GPU)

  // Cada bolinha acende quando a linha chega nela
  itensTimeline.forEach((item) => {
    const bolinha = $(".tl-dot", item).getBoundingClientRect();
    item.classList.toggle("is-active", bolinha.top + bolinha.height / 2 < ancora);
  });
}

function atualizarRolagem() {
  header.classList.toggle("is-scrolled", window.scrollY > 10);
  const total = document.documentElement.scrollHeight - window.innerHeight;
  barraProgresso.style.transform = `scaleX(${total > 0 ? limitar(window.scrollY / total, 0, 1) : 0})`;
  atualizarTimeline();
}

// Agrupa vários eventos de scroll em um único cálculo por frame (evita travadas)
let rolagemAgendada = false;
function aoRolar() {
  if (rolagemAgendada) return;
  rolagemAgendada = true;
  requestAnimationFrame(() => { rolagemAgendada = false; atualizarRolagem(); });
}
window.addEventListener("scroll", aoRolar, { passive: true });
window.addEventListener("resize", aoRolar);

/* ---------- 3. SCROLL REVEAL COREOGRAFADO ---------- */
// Dentro de cada grupo, o atraso cresce item a item: um card entra depois do outro
$$(".stagger, .hero__content").forEach((grupo) => {
  $$(":scope > [data-reveal]", grupo).forEach((el, i) => el.style.setProperty("--delay", `${i * 0.12}s`));
});

const observadorReveal = new IntersectionObserver((entradas, obs) => {
  entradas.forEach((entrada) => {
    if (!entrada.isIntersecting) return;
    entrada.target.classList.add("is-visible");
    obs.unobserve(entrada.target); // anima uma vez só
  });
}, { threshold: 0.1 });

$$("[data-reveal]").forEach((el) => observadorReveal.observe(el));

/* ---------- 4. MENU MOBILE E LINK ATIVO ---------- */
const botaoMenu = $("#menu-toggle");
const menu = $("#menu");

botaoMenu.addEventListener("click", () => {
  const aberto = menu.classList.toggle("is-open");
  botaoMenu.setAttribute("aria-expanded", String(aberto));
});
menu.addEventListener("click", (e) => {
  if (!e.target.closest("a")) return;
  menu.classList.remove("is-open");
  botaoMenu.setAttribute("aria-expanded", "false");
});

const linksMenu = $$(".nav a");
const observadorSecoes = new IntersectionObserver((entradas) => {
  entradas.forEach((entrada) => {
    if (!entrada.isIntersecting) return;
    linksMenu.forEach((link) => link.classList.toggle("is-active", link.getAttribute("href") === `#${entrada.target.id}`));
  });
}, { rootMargin: "-40% 0px -55% 0px" }); // "ativa" = seção que cruza o meio da tela
$$("main section[id]").forEach((secao) => observadorSecoes.observe(secao));

/* ---------- 5. TYPEWRITER ---------- */
function iniciarTypewriter() {
  const alvo = $("#typewriter");
  const titulo = $("#hero-titulo");
  const frases = ["Organize Dados", "Modele Sistemas", "Domine o SQL", "Consulte com SELECT"];

  // Leitores de tela leem uma frase fixa, sem ouvir letra por letra
  titulo.setAttribute("aria-label", "Organize dados, modele sistemas e domine o SQL");
  alvo.setAttribute("aria-hidden", "true");

  // Com "movimento reduzido": troca a frase inteira, sem digitar
  if (reduzMovimento) {
    let i = 0;
    alvo.textContent = frases[0];
    setInterval(() => { i = (i + 1) % frases.length; alvo.textContent = frases[i]; }, 2800);
    return;
  }

  (async function ciclo() {
    let i = 0;
    while (true) {
      const frase = frases[i % frases.length];
      for (let c = 1; c <= frase.length; c++) { alvo.textContent = frase.slice(0, c); await esperar(75); }   // digita
      await esperar(1500);
      for (let c = frase.length - 1; c >= 0; c--) { alvo.textContent = frase.slice(0, c); await esperar(38); } // apaga
      await esperar(300);
      i++;
    }
  })();
}

/* ---------- 6. FUNDO ANIMADO: REDE DE PARTÍCULAS ---------- */
function iniciarRede() {
  const hero = $("#inicio");
  const canvas = $("#rede");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const cores = ["34,211,238", "155,123,255"]; // ciano e roxo (formato RGB para usar com alpha)
  const mouse = { x: -999, y: -999 };
  const rajadas = []; // partículas temporárias criadas pelo clique (explosão)
  let largura = 0, altura = 0, particulas = [];

  // Ajusta o tamanho do canvas (com nitidez em telas retina) e recria as partículas
  function ajustar() {
    const caixa = hero.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    largura = caixa.width;
    altura = caixa.height;
    canvas.width = largura * dpr;
    canvas.height = altura * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const quantidade = limitar(Math.round((largura * altura) / 15000), 22, 80); // menos partículas no celular
    particulas = Array.from({ length: quantidade }, () => ({
      x: Math.random() * largura, y: Math.random() * altura,
      vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
      raio: Math.random() * 1.5 + 1, cor: cores[Math.random() < 0.7 ? 0 : 1],
    }));
    if (reduzMovimento) desenhar(); // sem animação: desenha um quadro estático
  }

  function desenhar() {
    ctx.clearRect(0, 0, largura, altura);
    const alcance = largura < 640 ? 85 : 130; // distância máxima para ligar duas partículas

    // Liga as partículas próximas: quanto mais perto, mais forte a linha
    for (let i = 0; i < particulas.length; i++) {
      const a = particulas[i];
      for (let j = i + 1; j < particulas.length; j++) {
        const b = particulas[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > alcance * alcance) continue;
        ctx.strokeStyle = `rgba(${a.cor},${(1 - Math.sqrt(d2) / alcance) * 0.35})`;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      // O cursor também "conecta" com as partículas perto dele
      const mx = a.x - mouse.x, my = a.y - mouse.y;
      const dm = Math.sqrt(mx * mx + my * my);
      if (dm < alcance * 1.4) {
        ctx.strokeStyle = `rgba(255,255,255,${(1 - dm / (alcance * 1.4)) * 0.5})`;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
      }
    }
    for (const p of particulas) {
      ctx.fillStyle = `rgba(${p.cor},0.85)`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.raio, 0, Math.PI * 2); ctx.fill();
    }
    // Partículas da explosão: encolhem e ficam transparentes até sumir
    for (const r of rajadas) {
      ctx.fillStyle = `rgba(${r.cor},${r.vida.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.raio * r.vida + 0.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  function quadro() {
    // Move a explosão (cada partícula desacelera e perde "vida" até ser removida)
    for (let i = rajadas.length - 1; i >= 0; i--) {
      const r = rajadas[i];
      r.x += r.vx; r.y += r.vy; r.vx *= 0.95; r.vy *= 0.95; r.vida -= 0.018;
      if (r.vida <= 0) rajadas.splice(i, 1);
    }
    for (const p of particulas) {
      // O cursor "afasta" as partículas próximas: quanto mais perto, mais forte o empurrão
      const dx = p.x - mouse.x, dy = p.y - mouse.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 110 && d > 0.1) {
        const forca = (1 - d / 110) * 0.7;
        p.x += (dx / d) * forca; p.y += (dy / d) * forca;
      }
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > largura) p.vx *= -1; // quica nas bordas
      if (p.y < 0 || p.y > altura) p.vy *= -1;
    }
    desenhar();
  }

  // Clique (ou toque) no fundo do topo: explosão de partículas em círculo
  hero.addEventListener("pointerdown", (e) => {
    if (reduzMovimento || e.target.closest("a, button, figure")) return;
    const caixa = hero.getBoundingClientRect();
    const total = 22;
    for (let i = 0; i < total; i++) {
      const angulo = (Math.PI * 2 * i) / total + Math.random() * 0.3;
      const velocidade = 1.5 + Math.random() * 3.5;
      rajadas.push({
        x: e.clientX - caixa.left, y: e.clientY - caixa.top,
        vx: Math.cos(angulo) * velocidade, vy: Math.sin(angulo) * velocidade,
        vida: 1, raio: 2 + Math.random() * 2, cor: cores[i % 2],
      });
    }
  });

  new ResizeObserver(ajustar).observe(hero);
  ajustar();

  if (temMouse) {
    hero.addEventListener("pointermove", (e) => {
      const caixa = hero.getBoundingClientRect();
      mouse.x = e.clientX - caixa.left;
      mouse.y = e.clientY - caixa.top;
    });
    hero.addEventListener("pointerleave", () => { mouse.x = mouse.y = -999; });
  }

  if (!reduzMovimento) animarQuandoVisivel(hero, quadro);
}

/* ---------- 7. DIAGRAMA DE FLUXO (SVG) ---------- */
function iniciarFluxo() {
  const svg = $("#flow-svg");
  const nos = $$(".no", svg);
  const trilhos = $$(".trilho", svg);
  const fios = $$(".fio", svg);
  const pacote = $("#pacote");
  const texto = $("#flow-texto");
  const msg = $("#flow-msg");

  // Duas "plantas" do diagrama: horizontal (desktop) e vertical (celular).
  // O JS troca viewBox, posição dos nós e o desenho das rotas conforme a largura da tela.
  // Rotas, em ordem: app→servidor, servidor→banco, banco→servidor, servidor→app
  const LAYOUTS = {
    horizontal: {
      viewBox: "0 0 900 260",
      nos: [[30, 60], [380, 60], [730, 60]],
      rotas: ["M170 105 L370 105", "M530 105 L730 105", "M730 155 L530 155", "M370 155 L170 155"],
    },
    vertical: {
      viewBox: "0 0 320 620",
      nos: [[90, 10], [90, 240], [90, 470]],
      rotas: ["M130 150 L130 240", "M130 380 L130 470", "M190 470 L190 380", "M190 240 L190 150"],
    },
  };
  let comprimentos = [];
  let layoutAtual = LAYOUTS.horizontal;
  let chegou = false; // o pacote já chegou ao destino neste passo? (para disparar a onda uma vez só)

  function aplicarLayout(layout) {
    layoutAtual = layout;
    svg.setAttribute("viewBox", layout.viewBox);
    nos.forEach((no, i) => no.setAttribute("transform", `translate(${layout.nos[i][0]} ${layout.nos[i][1]})`));
    layout.rotas.forEach((d, i) => { trilhos[i].setAttribute("d", d); fios[i].setAttribute("d", d); });
    comprimentos = trilhos.map((t) => t.getTotalLength()); // usado para posicionar o pacote
  }

  const telaPequena = window.matchMedia("(max-width: 700px)");
  const escolherLayout = () => aplicarLayout(telaPequena.matches ? LAYOUTS.vertical : LAYOUTS.horizontal);
  telaPequena.addEventListener("change", escolherLayout);
  escolherLayout();

  // Os 4 passos da conversa. `rota` indica qual caminho o pacote percorre
  const PASSOS = [
    { rota: 0, nos: [0, 1], volta: false, texto: "1. O app envia um pedido ao servidor.",                    msg: "GET /alunos" },
    { rota: 1, nos: [1, 2], volta: false, texto: "2. O servidor traduz o pedido para SQL e consulta o banco.", msg: "SELECT * FROM alunos;" },
    { rota: 2, nos: [2, 1], volta: true,  texto: "3. O banco encontra os registros e responde.",              msg: "5 linhas encontradas" },
    { rota: 3, nos: [1, 0], volta: true,  texto: "4. O servidor devolve os dados e a tela é atualizada.",     msg: "200 OK · tabela na tela" },
  ];
  const DURACAO_PASSO = 1700;  // tempo total de cada passo (ms)
  const DURACAO_VIAGEM = 1100; // parte do passo em que o pacote está viajando (ms)
  let passoAtual = -1;

  // "Onda de impacto": um anel que se expande no bloco de destino quando o pacote chega
  function onda(indiceNo) {
    if (reduzMovimento) return;
    const [x, y] = layoutAtual.nos[indiceNo];
    const anel = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    anel.setAttribute("cx", x + 70);   // +70 = metade do bloco (140 x 140)
    anel.setAttribute("cy", y + 70);
    anel.setAttribute("r", 60);
    anel.setAttribute("fill", "none");
    anel.setAttribute("stroke", "#22d3ee");
    anel.setAttribute("stroke-width", "3");
    anel.style.transformBox = "fill-box";
    anel.style.transformOrigin = "center";
    svg.append(anel);
    anel.animate(
      [{ transform: "scale(0.6)", opacity: 0.9 }, { transform: "scale(1.9)", opacity: 0 }],
      { duration: 800, easing: "ease-out" }
    ).finished.then(() => anel.remove());
  }

  function aplicarPasso(indice) {
    const passo = PASSOS[indice];
    passoAtual = indice;
    chegou = false;

    nos.forEach((no, i) => no.classList.toggle("is-active", passo.nos.includes(i)));
    pacote.classList.toggle("is-back", passo.volta);

    // Reinicia o "fio" que se desenha por stroke-dashoffset
    fios.forEach((fio) => fio.classList.remove("is-draw"));
    void fios[passo.rota].getBoundingClientRect(); // força o navegador a reiniciar a animação CSS
    fios[passo.rota].classList.add("is-draw");

    texto.textContent = passo.texto;
    msg.textContent = passo.msg;
    if (!reduzMovimento) {
      const entrada = [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }];
      texto.animate(entrada, { duration: 350, easing: "ease-out" });
      msg.animate(entrada, { duration: 350, easing: "ease-out" });
    }
  }

  function quadro(ts) {
    const t = ts % (DURACAO_PASSO * PASSOS.length); // posição dentro do ciclo completo
    const indice = Math.floor(t / DURACAO_PASSO);
    if (indice !== passoAtual) aplicarPasso(indice);

    const local = t - indice * DURACAO_PASSO;
    const progresso = reduzMovimento ? 1 : suavizar(limitar(local / DURACAO_VIAGEM, 0, 1));
    const rota = PASSOS[indice].rota;
    const ponto = trilhos[rota].getPointAtLength(comprimentos[rota] * progresso);

    pacote.setAttribute("transform", `translate(${ponto.x} ${ponto.y})`);
    pacote.classList.toggle("is-on", local < DURACAO_VIAGEM); // some ao chegar ao destino

    if (local >= DURACAO_VIAGEM && !chegou) { // chegou: dispara a onda no bloco de destino
      chegou = true;
      onda(PASSOS[indice].nos[1]);
    }
  }

  animarQuandoVisivel(svg, quadro);
}

/* ---------- 8. CARDS QUE VIRAM ---------- */
function iniciarFlips() {
  $$(".flip").forEach((cartao) => {
    cartao.addEventListener("click", () => {
      const virado = cartao.classList.toggle("is-flipped");
      cartao.setAttribute("aria-pressed", String(virado));
    });
  });
}

/* ---------- 9. SPOTLIGHT E TILT 3D ---------- */
function iniciarSpotlightTilt() {
  if (!temMouse) return; // em telas de toque não existe "passar o mouse"

  $$(".card").forEach((card) => {
    const inclinar = card.classList.contains("tilt") && !reduzMovimento;

    card.addEventListener("pointermove", (e) => {
      const caixa = card.getBoundingClientRect();
      const x = e.clientX - caixa.left;
      const y = e.clientY - caixa.top;

      // Spotlight: o CSS desenha o brilho exatamente nessa posição
      card.style.setProperty("--mx", `${x}px`);
      card.style.setProperty("--my", `${y}px`);

      // Tilt: converte a posição do mouse em um ângulo de -4° a +4°
      if (inclinar) {
        card.style.setProperty("--rx", `${(-(y / caixa.height - 0.5) * 8).toFixed(2)}deg`);
        card.style.setProperty("--ry", `${((x / caixa.width - 0.5) * 8).toFixed(2)}deg`);
      }
    });

    card.addEventListener("pointerleave", () => {
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    });
  });
}

/* ---------- 10. LABORATÓRIO SQL VIVO ---------- */
function iniciarLab() {
  const corpo = $("#lab-body");
  const termo = $("#term-text");
  const status = $("#term-status");
  const botoes = $$(".cmd");
  const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

  const INICIAIS = [
    { id: 1, nome: "Ana Souza",   curso: "Informática", nota: 9.5 },
    { id: 2, nome: "Bruno Lima",  curso: "Informática", nota: 6.0 },
    { id: 3, nome: "Carla Dias",  curso: "Redes",       nota: 4.5 },
    { id: 4, nome: "Diego Alves", curso: "Redes",       nota: 7.5 },
    { id: 5, nome: "Elisa Rocha", curso: "Informática", nota: 3.5 },
  ];
  const NOVOS = [
    { nome: "Felipe Costa", curso: "Redes",       nota: 8.0 },
    { nome: "Gabi Nunes",   curso: "Informática", nota: 4.0 },
    { nome: "Hugo Martins", curso: "Redes",       nota: 9.0 },
    { nome: "Iara Pinto",   curso: "Informática", nota: 2.5 },
  ];

  let alunos = [];            // "tabela" em memória
  const linhas = new Map();   // id do aluno → elemento <tr> na tela
  let proximoId = 1;
  let indiceNovo = 0;
  let ocupado = false;        // impede cliques durante uma animação

  const formatarNota = (n) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pluralLinhas = (n) => `${n} ${n === 1 ? "row" : "rows"}`;

  /* --- Montagem da tabela --- */
  function pintarNota(tr, aluno) {
    const span = $(".nota-val", tr);
    span.textContent = formatarNota(aluno.nota);
    span.className = `nota-val ${aluno.nota >= 7 ? "nota--ok" : aluno.nota < 5 ? "nota--low" : "nota--mid"}`;
  }

  function criarLinha(aluno) {
    const tr = document.createElement("tr");
    [aluno.id, aluno.nome, aluno.curso].forEach((valor) => {
      const td = document.createElement("td");
      td.textContent = valor; // textContent: nunca interpreta HTML (mais seguro)
      tr.append(td);
    });
    const tdNota = document.createElement("td");
    const span = document.createElement("span");
    tdNota.append(span);
    tr.append(tdNota);
    span.className = "nota-val";
    pintarNota(tr, aluno);
    return tr;
  }

  function montarTabela(animada) {
    corpo.textContent = "";
    linhas.clear();
    alunos = INICIAIS.map((a) => ({ ...a })); // cópia: os dados originais nunca mudam
    proximoId = INICIAIS.length + 1;
    indiceNovo = 0;

    alunos.forEach((aluno, i) => {
      const tr = criarLinha(aluno);
      linhas.set(aluno.id, tr);
      corpo.append(tr);
      if (animada && !reduzMovimento) {
        tr.animate(
          [{ opacity: 0, transform: "translateX(-24px)" }, { opacity: 1, transform: "none" }],
          { duration: 450, delay: i * 70, easing: EASE, fill: "backwards" }
        );
      }
    });
  }

  function limparEstados() {
    linhas.forEach((tr) => tr.classList.remove("row-dim", "row-glow", "row-new", "row-upd", "row-danger"));
  }

  /* --- Terminal: digitação automática com cores --- */
  const realcar = realcarSql; // função compartilhada, definida no topo do arquivo

  async function digitar(sql) {
    termo.textContent = "";
    if (reduzMovimento) { termo.innerHTML = realcar(sql); return; }
    for (let i = 1; i <= sql.length; i++) {
      termo.innerHTML = realcar(sql.slice(0, i)); // realça só o que já foi digitado
      await esperar(sql[i - 1] === "\n" ? 180 : 26);
    }
  }

  /* --- Animação FLIP: as linhas que sobram "deslizam" para ocupar o espaço vazio ---
     F (First)  guarda a posição de cada linha antes
     L (Last)   remove as linhas e mede a posição nova
     I (Invert) volta a linha visualmente para onde estava (translateY)
     P (Play)   anima até a posição final. Só usa transform = 60fps */
  async function removerComFlip(removidos) {
    const antes = new Map();
    linhas.forEach((tr, id) => antes.set(id, tr.getBoundingClientRect().top));

    removidos.forEach((a) => { linhas.get(a.id).remove(); linhas.delete(a.id); });
    alunos = alunos.filter((a) => !removidos.includes(a));

    const animacoes = [];
    linhas.forEach((tr, id) => {
      const delta = antes.get(id) - tr.getBoundingClientRect().top;
      if (Math.abs(delta) < 0.5) return;
      animacoes.push(tr.animate(
        [{ transform: `translateY(${delta}px)` }, { transform: "translateY(0)" }],
        { duration: 450, easing: EASE }
      ).finished);
    });
    await Promise.all(animacoes);
  }

  /* --- Os comandos. Cada um devolve o SQL (para digitar) e uma função que executa --- */
  const COMANDOS = {
    select() {
      return {
        sql: "SELECT * FROM alunos\nWHERE nota >= 7;",
        async executar() {
          const aprovados = alunos.filter((a) => a.nota >= 7).map((a) => a.id);
          linhas.forEach((tr, id) => tr.classList.add(aprovados.includes(id) ? "row-glow" : "row-dim"));
          await esperar(reduzMovimento ? 0 : 600);
          return `${pluralLinhas(aprovados.length)} in set (0,00 sec)\nSó quem atende ao WHERE (nota ≥ 7) brilha; o resto fica apagado.`;
        },
      };
    },

    insert() {
      if (indiceNovo >= NOVOS.length) {
        return { sql: "-- Não há mais alunos de exemplo para inserir.", executar: async () => "Use ↺ Restaurar para recomeçar." };
      }
      const novo = NOVOS[indiceNovo];
      return {
        sql: `INSERT INTO alunos (nome, curso, nota)\nVALUES ('${novo.nome}', '${novo.curso}', ${novo.nota.toFixed(1)});`,
        async executar() {
          indiceNovo++;
          const aluno = { id: proximoId++, ...novo };
          alunos.push(aluno);
          const tr = criarLinha(aluno);
          linhas.set(aluno.id, tr);
          corpo.append(tr);
          tr.classList.add("row-new");
          await tr.animate(
            [{ opacity: 0, transform: "translateX(-40px)" }, { opacity: 1, transform: "none" }],
            { duration: reduzMovimento ? 1 : 550, easing: EASE }
          ).finished;
          setTimeout(() => tr.classList.remove("row-new"), 900);
          return "Query OK, 1 row affected (0,01 sec)\nUm registro novo desliza para dentro da tabela (id gerado automaticamente).";
        },
      };
    },

    update() {
      return {
        sql: "UPDATE alunos\nSET nota = nota + 1\nWHERE curso = 'Redes';",
        async executar() {
          const alvo = alunos.filter((a) => a.curso === "Redes");
          const alterados = alvo.filter((a) => a.nota < 10).length;
          await Promise.all(alvo.map((aluno) => {
            aluno.nota = Math.min(10, aluno.nota + 1); // a nota máxima é 10
            const tr = linhas.get(aluno.id);
            tr.classList.add("row-upd");
            pintarNota(tr, aluno);
            setTimeout(() => tr.classList.remove("row-upd"), 1000);
            return $(".nota-val", tr).animate(
              [{ transform: "scale(1)" }, { transform: "scale(1.7)" }, { transform: "scale(1)" }],
              { duration: reduzMovimento ? 1 : 650, easing: EASE }
            ).finished;
          }));
          return `Query OK, ${pluralLinhas(alvo.length)} affected (0,01 sec)\nRows matched: ${alvo.length}  Changed: ${alterados}. Só a turma de Redes mudou.`;
        },
      };
    },

    delete() {
      return {
        sql: "DELETE FROM alunos\nWHERE nota < 5;",
        async executar() {
          const alvo = alunos.filter((a) => a.nota < 5);
          if (alvo.length === 0) return "Query OK, 0 rows affected (0,00 sec)\nNenhuma linha atendeu à condição (nota < 5).";

          alvo.forEach((a) => linhas.get(a.id).classList.add("row-danger")); // 1º: avisa em vermelho
          await esperar(reduzMovimento ? 0 : 450);
          await Promise.all(alvo.map((a) => linhas.get(a.id).animate( // 2º: encolhe e some
            [{ opacity: 1, transform: "scaleY(1) translateX(0)" }, { opacity: 0, transform: "scaleY(0.1) translateX(60px)" }],
            { duration: reduzMovimento ? 1 : 500, easing: "ease-in", fill: "forwards" }
          ).finished));
          await removerComFlip(alvo);                                     // 3º: as outras sobem
          return `Query OK, ${pluralLinhas(alvo.length)} affected (0,01 sec)\nOs registros com nota < 5 foram removidos de vez.`;
        },
      };
    },

    reset() {
      return {
        sql: "-- Restaurando a tabela original...",
        async executar() {
          montarTabela(true);
          await esperar(reduzMovimento ? 0 : 400);
          return "Tabela restaurada. Pode testar os comandos de novo.";
        },
      };
    },
  };

  /* --- Execução de um comando --- */
  async function executar(chave) {
    if (ocupado) return;
    ocupado = true;
    botoes.forEach((b) => b.setAttribute("aria-disabled", "true")); // aria-disabled mantém o foco do teclado
    try {
      limparEstados();
      status.textContent = "Executando…";
      const comando = COMANDOS[chave]();
      await digitar(comando.sql);
      await esperar(reduzMovimento ? 0 : 250);
      status.textContent = await comando.executar();
    } finally {
      ocupado = false; // o finally garante que os botões voltam mesmo se algo der erro
      botoes.forEach((b) => b.removeAttribute("aria-disabled"));
    }
  }

  // Um único ouvinte para todos os botões (delegação de eventos)
  $(".lab__controls").addEventListener("click", (e) => {
    const botao = e.target.closest("[data-cmd]");
    if (botao) executar(botao.dataset.cmd);
  });

  montarTabela(false);
}

/* ---------- 10b. EFEITOS GLOBAIS ---------- */
// Títulos "decodificam": letras aleatórias vão virando o texto real, da esquerda para a direita
function embaralhar(el) {
  const final = el.textContent;
  const simbolos = "01<>/{}#$%&*=+";
  const duracao = 850;
  el.setAttribute("aria-label", final);            // leitores de tela leem o texto certo desde o início
  el.style.minHeight = `${el.offsetHeight}px`;     // evita o título "pular" durante o efeito
  const inicio = performance.now();

  (function quadro(agora) {
    const k = limitar((agora - inicio) / duracao, 0, 1);
    const fixas = Math.floor(k * final.length);    // quantas letras já estão corretas
    el.textContent = [...final].map((letra, i) =>
      letra === " " || i < fixas ? letra : simbolos[Math.floor(Math.random() * simbolos.length)]
    ).join("");
    if (k < 1) requestAnimationFrame(quadro);
    else { el.textContent = final; el.style.minHeight = ""; }
  })(inicio);
}

function iniciarEfeitosGlobais() {
  // (a) Brilho que segue o cursor
  const brilho = $("#cursor-glow");
  if (temMouse && brilho) {
    let gx = 0, gy = 0, agendado = false;
    window.addEventListener("pointermove", (e) => {
      gx = e.clientX; gy = e.clientY;
      brilho.classList.add("is-on");
      if (agendado) return;
      agendado = true;
      requestAnimationFrame(() => { agendado = false; brilho.style.transform = `translate3d(${gx}px, ${gy}px, 0)`; });
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => brilho.classList.remove("is-on"));
  }

  // (b) Botões "magnéticos": são puxados levemente em direção ao cursor
  if (temMouse && !reduzMovimento) {
    $$(".btn").forEach((btn) => {
      let tx = 0, ty = 0;
      btn.addEventListener("pointermove", (e) => {
        const c = btn.getBoundingClientRect();
        // Desconta o deslocamento atual para o cálculo não "correr atrás da própria sombra"
        const cx = c.left - tx + c.width / 2, cy = c.top - ty + c.height / 2;
        tx = (e.clientX - cx) * 0.25;
        ty = (e.clientY - cy) * 0.35;
        btn.style.setProperty("--tx", `${tx.toFixed(1)}px`);
        btn.style.setProperty("--ty", `${ty.toFixed(1)}px`);
      });
      btn.addEventListener("pointerleave", () => {
        tx = ty = 0;
        btn.style.setProperty("--tx", "0px");
        btn.style.setProperty("--ty", "0px");
      });
    });
  }

  // (c) Títulos das seções decodificam ao aparecer na tela
  if (!reduzMovimento) {
    const observador = new IntersectionObserver((entradas, obs) => {
      entradas.forEach((entrada) => {
        if (!entrada.isIntersecting) return;
        embaralhar(entrada.target);
        obs.unobserve(entrada.target);
      });
    }, { threshold: 0.6 });
    $$(".section__head h2, .journey__head h2").forEach((titulo) => observador.observe(titulo));
  }
}

/* ---------- 10c. SIMULADOR DE ATOMICIDADE (ACID) ---------- */
function iniciarAtomicidade() {
  const estagio = $("#atomic-stage");
  if (!estagio) return;
  const saldoA = $("#saldo-a");
  const saldoB = $("#saldo-b");
  const faixa = $("#atomic-lane");
  const moeda = $("#moeda");
  const log = $("#at-log");
  const botoes = [$("#at-ok"), $("#at-falha")];

  const INICIAL_A = 500, INICIAL_B = 200, VALOR = 100;
  const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
  let a = INICIAL_A, b = INICIAL_B; // saldos atuais
  let ocupado = false;

  const dinheiro = (v) => `R$ ${Math.round(v)}`;
  const duracao = (ms) => (reduzMovimento ? 1 : ms);

  // Anima o número do saldo (contagem suave) e avisa quando termina
  function contar(el, de, ate, ms) {
    return new Promise((resolver) => {
      if (reduzMovimento) { el.textContent = dinheiro(ate); return resolver(); }
      const inicio = performance.now();
      (function passo(agora) {
        const k = limitar((agora - inicio) / ms, 0, 1);
        el.textContent = dinheiro(de + (ate - de) * suavizar(k));
        if (k < 1) requestAnimationFrame(passo); else resolver();
      })(inicio);
    });
  }

  // A moeda anda pela faixa: 0 = conta da Ana, 1 = conta do Bruno
  const posicao = (fracao) => fracao * (faixa.clientWidth - moeda.offsetWidth);
  const esconderMoeda = () => moeda.getAnimations().forEach((an) => an.cancel());

  function mostrarMoeda() {
    esconderMoeda();
    return moeda.animate(
      [{ opacity: 0, transform: "translateX(0) scale(0.3)" }, { opacity: 1, transform: "translateX(0) scale(1)" }],
      { duration: duracao(300), fill: "forwards" }
    ).finished;
  }
  function mover(de, ate) {
    return moeda.animate(
      [{ transform: `translateX(${posicao(de)}px) rotate(0deg)` },
       { transform: `translateX(${posicao(ate)}px) rotate(${ate > de ? 360 : -360}deg)` }],
      { duration: duracao(900), easing: EASE, fill: "forwards" }
    ).finished;
  }
  function sumirMoeda() {
    return moeda.animate([{ opacity: 1 }, { opacity: 0 }], { duration: duracao(300), fill: "forwards" }).finished;
  }

  // Escreve uma linha no "terminal" com uma pequena animação de entrada
  async function linha(sql, pausa = 500) {
    const el = document.createElement("div");
    el.innerHTML = realcarSql(sql);
    log.append(el);
    if (!reduzMovimento) el.animate([{ opacity: 0, transform: "translateX(-12px)" }, { opacity: 1, transform: "none" }], { duration: 300 });
    await esperar(reduzMovimento ? 0 : pausa);
  }

  async function transferir(falhar) {
    if (ocupado) return;
    ocupado = true;
    botoes.forEach((btn) => btn.setAttribute("aria-disabled", "true"));
    try {
      // Começa sempre do zero: limpa o log e devolve os saldos iniciais
      log.textContent = "";
      estagio.classList.remove("is-ok", "is-erro", "is-rollback");
      esconderMoeda();
      if (a !== INICIAL_A || b !== INICIAL_B) {
        await Promise.all([contar(saldoA, a, INICIAL_A, 350), contar(saldoB, b, INICIAL_B, 350)]);
        a = INICIAL_A; b = INICIAL_B;
      }

      await linha("START TRANSACTION;");
      await linha("UPDATE contas SET saldo = saldo - 100 WHERE nome = 'Ana';");
      await Promise.all([contar(saldoA, a, a - VALOR, 600), mostrarMoeda()]);
      a -= VALOR;

      if (falhar) {
        await mover(0, 0.55);                       // a moeda para no meio do caminho
        estagio.classList.add("is-erro");
        await linha("-- ⚡ ERRO: a conexão caiu antes de creditar o Bruno!", 800);
        await linha("ROLLBACK;");
        estagio.classList.replace("is-erro", "is-rollback");
        await Promise.all([mover(0.55, 0), contar(saldoA, a, a + VALOR, 900)]); // desfaz: a moeda volta
        a += VALOR;
        esconderMoeda();
        await linha(`-- ✔ Atomicidade: nada foi alterado. A Ana continua com ${dinheiro(a)}.`, 0);
      } else {
        await mover(0, 1);
        await linha("UPDATE contas SET saldo = saldo + 100 WHERE nome = 'Bruno';");
        await Promise.all([contar(saldoB, b, b + VALOR, 600), sumirMoeda()]);
        b += VALOR;
        await linha("COMMIT;");
        estagio.classList.add("is-ok");
        await linha(`-- ✔ Tudo gravado: Ana ${dinheiro(a)} · Bruno ${dinheiro(b)}.`, 0);
      }
    } finally {
      ocupado = false; // o finally garante que os botões voltam mesmo se algo der erro
      botoes.forEach((btn) => btn.removeAttribute("aria-disabled"));
    }
  }

  botoes[0].addEventListener("click", () => transferir(false));
  botoes[1].addEventListener("click", () => transferir(true));
}

/* ---------- 10d. CORRIDA: ÍNDICE × VARREDURA ---------- */
function iniciarCorrida() {
  const raiz = $("#race");
  if (!raiz) return;

  const TOTAL = 64;  // registros da tabela
  const TICK = 90;   // tempo de cada "leitura" (ms): igual para os dois lados
  const slider = $("#race-alvo");
  const saida = $("#race-valor");
  const sqlId = $("#race-sql-id");
  const botao = $("#race-go");
  const statScan = $("#stat-scan");
  const statIdx = $("#stat-idx");
  const resultado = $("#race-result");
  const laneScan = $("#lane-scan");
  const laneIdx = $("#lane-idx");
  let correndo = false;
  let jaLargou = false;

  // Cria as 64 "células" (registros) de cada lado
  function criarCelulas(grid) {
    return Array.from({ length: TOTAL }, (_, i) => {
      const celula = document.createElement("span");
      celula.className = "cell";
      celula.textContent = i + 1;
      grid.append(celula);
      return celula;
    });
  }
  const celScan = criarCelulas($("#grid-scan"));
  const celIdx = criarCelulas($("#grid-idx"));

  // Volta tudo ao estado inicial e marca o alvo (borda tracejada)
  function preparar() {
    const alvo = Number(slider.value);
    [...celScan, ...celIdx].forEach((c) => { c.className = "cell"; });
    celScan[alvo - 1].classList.add("is-alvo");
    celIdx[alvo - 1].classList.add("is-alvo");
    statScan.textContent = statIdx.textContent = "0";
    resultado.textContent = "";
    laneScan.classList.remove("is-win");
    laneIdx.classList.remove("is-win");
    saida.textContent = alvo;
    sqlId.textContent = alvo;
  }

  async function largar() {
    if (correndo) return;
    correndo = true;
    jaLargou = true;
    botao.setAttribute("aria-disabled", "true");
    slider.disabled = true;
    preparar();

    const alvo = Number(slider.value);

    // Sem índice: lê 1, 2, 3... até achar o alvo
    const seqScan = Array.from({ length: alvo }, (_, i) => i + 1);

    // Com índice (busca binária): olha o meio e descarta a metade que não interessa
    const seqIdx = [];
    let baixo = 1, alto = TOTAL;
    while (baixo <= alto) {
      const meio = Math.floor((baixo + alto) / 2);
      if (meio === alvo) { seqIdx.push({ meio, baixo, alto }); break; }
      if (meio < alvo) baixo = meio + 1; else alto = meio - 1;
      seqIdx.push({ meio, baixo, alto }); // guarda o intervalo que sobrou
    }

    let vencedor = null;
    const vitoria = (lane) => { if (!vencedor) { vencedor = lane; lane.classList.add("is-win"); } };

    // Os dois lados avançam juntos: cada volta do laço = uma leitura de cada lado
    const voltas = Math.max(seqScan.length, seqIdx.length);
    for (let i = 0; i < voltas; i++) {
      if (i < seqScan.length) {
        if (i > 0) celScan[seqScan[i - 1] - 1].classList.remove("is-now");
        const celula = celScan[seqScan[i] - 1];
        celula.classList.add("is-read", "is-now");
        statScan.textContent = i + 1;
        if (i === seqScan.length - 1) { celula.classList.remove("is-now"); celula.classList.add("is-found"); vitoria(laneScan); }
      }
      if (i < seqIdx.length) {
        const { meio, baixo: b, alto: h } = seqIdx[i];
        if (i > 0) celIdx[seqIdx[i - 1].meio - 1].classList.remove("is-now");
        const celula = celIdx[meio - 1];
        celula.classList.add("is-read", "is-now");
        celIdx.forEach((c, k) => { if (k + 1 < b || k + 1 > h) c.classList.add("is-out"); }); // descartadas
        statIdx.textContent = i + 1;
        if (i === seqIdx.length - 1) { celula.classList.remove("is-now", "is-out"); celula.classList.add("is-found"); vitoria(laneIdx); }
      }
      await esperar(reduzMovimento ? 0 : TICK);
    }

    const n = seqScan.length, m = seqIdx.length;
    resultado.textContent = m < n
      ? `Com índice: ${m} leituras · Sem índice: ${n} leituras. Foi ${(n / m).toFixed(1).replace(".", ",")}× menos trabalho!`
      : `Aqui a varredura venceu (${n} contra ${m} leituras), porque o alvo está bem no começo. Em milhões de linhas, o índice quase sempre ganha.`;

    correndo = false;
    botao.removeAttribute("aria-disabled");
    slider.disabled = false;
  }

  slider.addEventListener("input", preparar);
  botao.addEventListener("click", largar);
  preparar();

  // A primeira corrida larga sozinha quando a seção aparece, para chamar a atenção
  new IntersectionObserver(([entrada], obs) => {
    if (!entrada.isIntersecting) return;
    obs.disconnect();
    setTimeout(() => { if (!jaLargou) largar(); }, 900);
  }, { threshold: 0.3 }).observe(raiz);
}

/* ---------- 10e. JORNADA DE UM CLIQUE (SCROLLYTELLING) ---------- */
function iniciarJornada() {
  const secao = $("#jornada");
  if (!secao) return;

  const sticky = $(".journey__sticky", secao);
  const pacote = $("#j-pacote");
  const passosEl = $$("#jor-steps li");
  const pontos = $$(".journey__dots span");
  const dica = $("#jor-hint");
  const botao = $("#j-btn");
  const nos = { app: $("#j-app"), srv: $("#j-srv"), db: $("#j-db") };

  // Itens do desenho que aparecem entre dois pontos do progresso (0 a 1)
  const APARECE = [
    ["#j-req", 0.22, 0.4], ["#j-c1", 0.4, 2], ["#j-c2", 0.46, 2], ["#j-sql1", 0.52, 2],
    ["#j-sql2", 0.54, 2], ["#j-nova", 0.8, 2], ["#j-ok", 0.9, 2],
  ].map(([seletor, de, ate]) => ({ el: $(seletor), de, ate }));

  // "Estações" do pacote: [progresso da rolagem, posição vertical no desenho]
  const ESTACOES = [[0, 79], [0.18, 79], [0.36, 205], [0.5, 275], [0.62, 350], [0.74, 425], [0.8, 543], [0.86, 543], [1, 100]];
  const LIMITES = [0, 0.18, 0.38, 0.62, 0.84]; // onde começa cada um dos 5 passos

  // Converte o progresso (0 a 1) na altura do pacote, suavizando cada trecho entre estações
  function posicaoY(p) {
    for (let i = 1; i < ESTACOES.length; i++) {
      if (p <= ESTACOES[i][0]) {
        const [p0, y0] = ESTACOES[i - 1];
        const [p1, y1] = ESTACOES[i];
        const t = p1 === p0 ? 1 : (p - p0) / (p1 - p0);
        return y0 + (y1 - y0) * suavizar(t);
      }
    }
    return ESTACOES[ESTACOES.length - 1][1];
  }

  let passoMostrado = -1;
  let textoDica = "";

  // Desenha o estado da cena para um progresso p (funciona para frente e para trás)
  function desenhar(p) {
    pacote.setAttribute("transform", `translate(200 ${posicaoY(p).toFixed(1)})`);
    pacote.classList.toggle("is-back", p >= 0.86); // na volta, o pacote fica roxo

    APARECE.forEach(({ el, de, ate }) => el.classList.toggle("on", p >= de && p < ate));
    nos.app.classList.toggle("is-active", p < 0.2 || p >= 0.88);
    nos.srv.classList.toggle("is-active", p >= 0.3 && p < 0.66);
    nos.db.classList.toggle("is-active", p >= 0.68 && p < 0.88);
    botao.classList.toggle("on", p >= 0.04 && p < 0.9);   // botão "apertado"
    botao.classList.toggle("hide", p >= 0.9);              // some quando o pedido é confirmado

    let passo = 0;
    LIMITES.forEach((limite, i) => { if (p >= limite) passo = i; });
    if (passo !== passoMostrado) {
      passoMostrado = passo;
      passosEl.forEach((li, i) => li.classList.toggle("is-active", i === passo));
      pontos.forEach((ponto, i) => ponto.classList.toggle("on", i <= passo));
    }

    const texto = p > 0.97 ? "✔ Fim da jornada. Continue para o próximo tema ↓" : "↓ continue rolando";
    if (texto !== textoDica) { textoDica = texto; dica.textContent = texto; }
  }

  // Mede quanto da seção já foi rolado: 0 (entrou) a 1 (vai sair)
  const progressoAlvo = () => {
    const total = secao.offsetHeight - sticky.offsetHeight;
    return total > 0 ? limitar(-secao.getBoundingClientRect().top / total, 0, 1) : 0;
  };

  // A cena "persegue" o alvo com inércia (14% da distância por quadro): movimento macio
  let atual = progressoAlvo();
  function quadro() {
    const alvo = progressoAlvo();
    atual = reduzMovimento ? alvo : atual + (alvo - atual) * 0.14;
    if (Math.abs(alvo - atual) < 0.0005) atual = alvo;
    desenhar(atual);
  }

  desenhar(atual);
  animarQuandoVisivel(secao, quadro);
}

/* ---------- 10f. QUIZ ---------- */
// Confete: peças coloridas que sobem, giram e caem (Web Animations API: só transform e opacity)
function confete(base, quantidade = 46) {
  if (reduzMovimento) return;
  const cores = ["#22d3ee", "#9b7bff", "#34d399", "#fbbf24", "#fb7185"];
  for (let i = 0; i < quantidade; i++) {
    const peca = document.createElement("span");
    peca.className = "confete";
    peca.style.background = cores[i % cores.length];
    base.append(peca);

    const angulo = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1; // espalha para cima
    const forca = 160 + Math.random() * 220;
    const dx = Math.cos(angulo) * forca;
    const dy = Math.sin(angulo) * forca;
    peca.animate([
      { transform: "translate(0, 0) rotate(0deg)", opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${Math.random() * 720}deg)`, opacity: 1, offset: 0.55 }, // ponto mais alto
      { transform: `translate(${dx * 1.15}px, ${dy + 280}px) rotate(${Math.random() * 900}deg)`, opacity: 0 },  // cai e some
    ], { duration: 1400 + Math.random() * 600, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" }).finished.then(() => peca.remove());
  }
}

function iniciarQuiz() {
  const caixa = $("#quiz-box");
  if (!caixa) return;

  // Cada pergunta: texto, opções, índice da correta (a partir de 0) e a explicação
  const PERGUNTAS = [
    {
      pergunta: "Qual destas opções é uma INFORMAÇÃO, e não apenas um dado?",
      opcoes: ["“37,5”", "“Ana · 9,5 · Redes”", "“Ana tirou 9,5 em Redes e foi aprovada”", "“1.248”"],
      correta: 2,
      explicacao: "Dado é um valor solto. Informação é o dado com contexto e significado.",
    },
    {
      pergunta: "Qual etapa da modelagem transforma as entidades em tabelas, com chaves primárias e estrangeiras?",
      opcoes: ["Modelo conceitual (DER)", "Modelo lógico", "Modelo físico", "Nenhuma delas"],
      correta: 1,
      explicacao: "O modelo lógico define tabelas, colunas e chaves. O físico já é o SQL do SGBD escolhido.",
    },
    {
      pergunta: "Em um INNER JOIN, o que acontece com um aluno cujo curso_id é NULL?",
      opcoes: ["Ele fica de fora do resultado", "Ele aparece com curso NULL", "O banco apaga o aluno", "O banco devolve um erro"],
      correta: 0,
      explicacao: "O INNER JOIN só devolve linhas que têm par. Para manter o aluno, use LEFT JOIN: ele aparece com NULL.",
    },
    {
      pergunta: "O sistema caiu depois de debitar a Ana, mas antes de creditar o Bruno. Qual propriedade ACID manda desfazer tudo?",
      opcoes: ["Consistência", "Isolamento", "Atomicidade", "Durabilidade"],
      correta: 2,
      explicacao: "Atomicidade é “tudo ou nada”: se uma etapa falha, o ROLLBACK desfaz as outras.",
    },
    {
      pergunta: "Qual é o principal ganho de criar um índice em uma coluna?",
      opcoes: ["Ocupar menos espaço no disco", "Achar registros lendo bem menos linhas", "Apagar dados repetidos", "Criar backups automáticos"],
      correta: 1,
      explicacao: "O índice permite descartar grandes partes da tabela e ir direto ao registro, como na corrida.",
    },
  ];

  const el = {
    barra: $("#quiz-bar"), contagem: $("#quiz-count"), pergunta: $("#quiz-question"),
    opcoes: $("#quiz-options"), feedback: $("#quiz-feedback"), proxima: $("#quiz-next"),
    final: $("#quiz-final"), placar: $("#quiz-score"), msg: $("#quiz-msg"),
    melhor: $("#quiz-best"), refazer: $("#quiz-restart"),
  };
  const CHAVE = "bd-animado-melhor-quiz";
  let indice = 0;
  let acertos = 0;

  // O localStorage pode estar bloqueado (aba anônima, por exemplo): por isso o try/catch
  function lerMelhor() {
    try { const v = localStorage.getItem(CHAVE); return v === null ? null : Number(v); } catch { return null; }
  }
  function salvarMelhor(valor) {
    try { localStorage.setItem(CHAVE, String(valor)); } catch { /* sem armazenamento: o quiz funciona igual */ }
  }

  function mostrarPergunta(focar) {
    const p = PERGUNTAS[indice];
    el.contagem.textContent = `Pergunta ${indice + 1} de ${PERGUNTAS.length}`;
    el.pergunta.textContent = p.pergunta;
    el.barra.style.width = `${(indice / PERGUNTAS.length) * 100}%`;
    el.feedback.textContent = "";
    el.feedback.className = "quiz__feedback";
    el.proxima.hidden = true;
    el.opcoes.textContent = "";

    p.opcoes.forEach((texto, i) => {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "option";
      const letra = document.createElement("span");
      letra.textContent = "ABCD"[i];
      botao.append(letra, texto);
      botao.addEventListener("click", () => responder(i));
      el.opcoes.append(botao);
    });
    if (focar) el.pergunta.focus({ preventScroll: true }); // leva o foco do teclado para a nova pergunta
  }

  // Corrige na hora: trava as opções, marca a certa e a errada e explica o porquê
  function responder(escolhida) {
    const p = PERGUNTAS[indice];
    const acertou = escolhida === p.correta;
    if (acertou) acertos++;

    $$(".option", el.opcoes).forEach((botao, i) => {
      botao.disabled = true;
      if (i === p.correta) botao.classList.add("is-correct");
      else if (i === escolhida) botao.classList.add("is-wrong");
      else botao.classList.add("is-faded");
    });
    if (acertou && !reduzMovimento) {
      $$(".option", el.opcoes)[escolhida].animate(
        [{ transform: "scale(1)" }, { transform: "scale(1.04)" }, { transform: "scale(1)" }], { duration: 400 }
      );
    }

    el.feedback.className = `quiz__feedback ${acertou ? "is-ok" : "is-bad"}`;
    el.feedback.textContent = "";
    const titulo = document.createElement("strong");
    titulo.textContent = acertou ? "Correto! " : "Quase! ";
    el.feedback.append(titulo, p.explicacao);

    el.proxima.textContent = indice === PERGUNTAS.length - 1 ? "Ver resultado" : "Próxima pergunta →";
    el.proxima.hidden = false;
    el.proxima.focus({ preventScroll: true });
  }

  function mostrarFinal() {
    [el.contagem, el.pergunta, el.opcoes, el.feedback, el.proxima].forEach((x) => { x.hidden = true; });
    el.barra.style.width = "100%";
    el.placar.textContent = `${acertos} / ${PERGUNTAS.length}`;
    el.msg.textContent =
      acertos === PERGUNTAS.length ? "Perfeito! Você dominou o conteúdo do site. 🎉" :
      acertos >= 3 ? "Muito bem! Revise o ponto que errou e tente de novo." :
      "Bom começo! Volte às animações, pratique nos simuladores e refaça o quiz.";

    const anterior = lerMelhor();
    const novoRecorde = anterior === null || acertos > anterior;
    if (novoRecorde) salvarMelhor(acertos);
    const melhor = novoRecorde ? acertos : anterior;
    el.melhor.textContent = `Seu melhor resultado: ${melhor} / ${PERGUNTAS.length}${novoRecorde && anterior !== null ? " (novo recorde!)" : ""}`;

    el.final.hidden = false;
    if (acertos >= 4) confete(caixa);
  }

  el.proxima.addEventListener("click", () => {
    if (indice === PERGUNTAS.length - 1) return mostrarFinal();
    indice++;
    mostrarPergunta(true);
  });

  el.refazer.addEventListener("click", () => {
    indice = 0;
    acertos = 0;
    el.final.hidden = true;
    [el.contagem, el.pergunta, el.opcoes, el.feedback].forEach((x) => { x.hidden = false; });
    mostrarPergunta(true);
  });

  mostrarPergunta(false);
}

/* ---------- 10g. JOIN ANIMADO ---------- */
function iniciarJoin() {
  const raiz = $("#join-box");
  if (!raiz) return;

  const NS = "http://www.w3.org/2000/svg";
  const palco = $("#join-palco");
  const svg = $("#join-svg");
  const sqlEl = $("#join-sql");
  const status = $("#join-status");
  const corpo = $("#join-res");
  const botao = $("#join-go");
  const tipos = $$("[data-tipo]", raiz);
  const alunos = $$("#tb-alunos tbody tr");
  const cursos = $$("#tb-cursos tbody tr");
  const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

  const SQL = {
    inner: "SELECT alunos.nome, cursos.nome\nFROM alunos\nINNER JOIN cursos\n  ON alunos.curso_id = cursos.id;",
    left:  "SELECT alunos.nome, cursos.nome\nFROM alunos\nLEFT JOIN cursos\n  ON alunos.curso_id = cursos.id;",
  };
  let tipo = "inner";
  let correndo = false;
  let interagiu = false;

  const mostrarSql = () => { sqlEl.innerHTML = realcarSql(SQL[tipo]); };

  // Apaga ligações, resultado e destaques (volta ao começo)
  function limpar() {
    svg.textContent = "";
    corpo.textContent = "";
    [...alunos, ...cursos].forEach((tr) => tr.classList.remove("is-ativa", "is-par", "is-descartada"));
  }

  // Cria um elemento SVG (precisa do "namespace" do SVG)
  function criarSvg(tag, classe, atributos = {}) {
    const el = document.createElementNS(NS, tag);
    if (classe) el.setAttribute("class", classe);
    Object.entries(atributos).forEach(([nome, valor]) => el.setAttribute(nome, valor));
    svg.append(el);
    return el;
  }

  /* Desenha a linha aos poucos (stroke-dashoffset) enquanto um ponto luminoso a percorre.
     A mesma volta do requestAnimationFrame atualiza os dois, então ficam sempre sincronizados. */
  function viajar(caminho, ponto, halo, ms) {
    const comprimento = caminho.getTotalLength();
    caminho.style.strokeDasharray = comprimento;
    return new Promise((resolver) => {
      const inicio = performance.now();
      (function passo(agora) {
        const k = reduzMovimento ? 1 : limitar((agora - inicio) / ms, 0, 1);
        const t = suavizar(k);
        caminho.style.strokeDashoffset = comprimento * (1 - t); // 1 → 0: a linha "nasce" no início
        const p = caminho.getPointAtLength(comprimento * t);
        [ponto, halo].forEach((c) => { c.setAttribute("cx", p.x); c.setAttribute("cy", p.y); });
        if (k < 1) requestAnimationFrame(passo); else resolver();
      })(inicio);
    });
  }

  // Posição de um elemento dentro do "palco" (a caixa que contém as tabelas e o SVG)
  function posicao(elemento, lado) {
    const caixa = palco.getBoundingClientRect();
    const r = elemento.getBoundingClientRect();
    return { x: (lado === "direita" ? r.right : r.left) - caixa.left, y: r.top + r.height / 2 - caixa.top };
  }

  // Em telas estreitas, as tabelas ficam empilhadas e a curva segue o eixo vertical.
  function caminhoEntre(a, b) {
    if (Math.abs(b.y - a.y) > 80) {
      const meioY = (a.y + b.y) / 2;
      return `M${a.x} ${a.y} C${a.x} ${meioY}, ${b.x} ${meioY}, ${b.x} ${b.y}`;
    }
    const meioX = (a.x + b.x) / 2;
    return `M${a.x} ${a.y} C${meioX} ${a.y}, ${meioX} ${b.y}, ${b.x} ${b.y}`;
  }

  async function adicionarResultado(nomeAluno, nomeCurso) {
    const tr = document.createElement("tr");
    const td1 = document.createElement("td");
    const td2 = document.createElement("td");
    td1.textContent = nomeAluno;
    if (nomeCurso === null) {
      const nulo = document.createElement("em");
      nulo.className = "nulo";
      nulo.textContent = "NULL";
      td2.append(nulo);
    } else {
      td2.textContent = nomeCurso;
    }
    tr.append(td1, td2);
    tr.classList.add("row-new");
    corpo.append(tr);
    setTimeout(() => tr.classList.remove("row-new"), 900);
    if (!reduzMovimento) {
      await tr.animate([{ opacity: 0, transform: "translateX(-30px)" }, { opacity: 1, transform: "none" }], { duration: 450, easing: EASE }).finished;
    }
  }

  async function executar() {
    if (correndo) return;
    correndo = true;
    botao.setAttribute("aria-disabled", "true");
    limpar();
    mostrarSql();

    // O SVG tem o mesmo tamanho do palco: assim as coordenadas das linhas batem com as das tabelas
    const caixa = palco.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${caixa.width} ${caixa.height}`);

    try {
      let total = 0;
      for (const aluno of alunos) {
        const nome = aluno.dataset.nome;
        const fk = aluno.dataset.fk;
        const par = cursos.find((c) => c.dataset.id === fk);
        const celulaFk = $(".col-fk", aluno);

        aluno.classList.add("is-ativa");
        status.textContent = fk
          ? `${nome}: curso_id = ${fk}. Procurando cursos.id = ${fk}…`
          : `${nome}: curso_id é NULL. Procurando um par…`;
        await esperar(reduzMovimento ? 0 : 350);

        const a = posicao(celulaFk, "direita");
        if (par) {
          // Há par: liga a chave estrangeira (FK) à chave primária (PK) e monta a linha do resultado
          const b = posicao(par, "esquerda");
          const caminho = criarSvg("path", "join__linha", { d: caminhoEntre(a, b) });
          const halo = criarSvg("circle", "join__halo", { r: 9 });
          const ponto = criarSvg("circle", "join__ponto", { r: 4 });
          await viajar(caminho, ponto, halo, 650);
          halo.remove(); ponto.remove();
          par.classList.add("is-par");
          setTimeout(() => par.classList.remove("is-par"), 900);
          status.textContent = `✔ Par encontrado: ${nome} → ${par.dataset.nome}.`;
          await adicionarResultado(nome, par.dataset.nome);
          total++;
        } else {
          // Sem par: em tabelas empilhadas, a linha curta segue para baixo.
          const vertical = window.matchMedia("(max-width: 639px)").matches;
          const fim = vertical
            ? { x: a.x, y: a.y + 34 }
            : { x: a.x + Math.min(34, (palco.clientWidth - a.x) * 0.5), y: a.y };
          const caminho = criarSvg("path", "join__linha join__linha--vazia", { d: `M${a.x} ${a.y} L${fim.x} ${fim.y}` });
          const halo = criarSvg("circle", "join__halo", { r: 9 });
          const ponto = criarSvg("circle", "join__ponto", { r: 4 });
          await viajar(caminho, ponto, halo, 450);
          halo.remove(); ponto.remove();
          criarSvg("text", "join__x", { x: fim.x + 4, y: fim.y + 5 }).textContent = "✕";

          if (tipo === "inner") {
            aluno.classList.add("is-descartada");
            status.textContent = `${nome}: sem par. O INNER JOIN descarta a linha.`;
            await esperar(reduzMovimento ? 0 : 700);
          } else {
            status.textContent = `${nome}: sem par, mas o LEFT JOIN mantém o aluno e preenche o curso com NULL.`;
            await adicionarResultado(nome, null);
            total++;
          }
        }
        aluno.classList.remove("is-ativa");
        await esperar(reduzMovimento ? 0 : 250);
      }

      status.textContent = tipo === "inner"
        ? `Pronto: ${total} linhas. Quem não tem par (Elisa) ficou de fora. Troque para LEFT JOIN e execute de novo.`
        : `Pronto: ${total} linhas. A Elisa foi mantida, com NULL no curso. Compare com o INNER JOIN.`;
    } finally {
      correndo = false;
      botao.removeAttribute("aria-disabled");
    }
  }

  tipos.forEach((btn) => btn.addEventListener("click", () => {
    if (correndo) return;
    interagiu = true;
    tipo = btn.dataset.tipo;
    tipos.forEach((outro) => {
      const ativo = outro === btn;
      outro.classList.toggle("is-active", ativo);
      outro.setAttribute("aria-pressed", String(ativo));
    });
    limpar();
    mostrarSql();
    status.textContent = "Clique em Executar para ver a ligação, linha por linha.";
  }));

  botao.addEventListener("click", () => { interagiu = true; executar(); });

  // Se a tela for redimensionada, as linhas antigas ficariam fora de lugar: apaga só as linhas
  new ResizeObserver(() => { if (!correndo) svg.textContent = ""; }).observe(palco);

  mostrarSql();

  // A primeira execução (INNER JOIN) começa sozinha quando a seção aparece
  new IntersectionObserver(([entrada], obs) => {
    if (!entrada.isIntersecting) return;
    obs.disconnect();
    setTimeout(() => { if (!interagiu) executar(); }, 900);
  }, { threshold: 0.35 }).observe(raiz);
}

/* ---------- GLOSSÁRIO COM BUSCA ---------- */
function iniciarGlossario() {
  const entrada = $("#glossary-filter");
  const botaoLimpar = $("#glossary-clear");
  const contador = $("#glossary-count");
  const avisoVazio = $("#glossary-empty");
  const termos = $$("[data-glossary-item]");
  if (!entrada || !botaoLimpar || !contador || !avisoVazio || termos.length === 0) return;

  const normalizar = (texto) => texto.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  function filtrar() {
    const consulta = normalizar(entrada.value.trim());
    let encontrados = 0;
    termos.forEach((termo) => {
      const conteudo = normalizar(`${termo.dataset.termo || ""} ${termo.textContent}`);
      const corresponde = !consulta || conteudo.includes(consulta);
      termo.hidden = !corresponde;
      if (corresponde) encontrados++;
    });
    avisoVazio.hidden = encontrados !== 0;
    contador.textContent = consulta
      ? `${encontrados} ${encontrados === 1 ? "termo encontrado" : "termos encontrados"} de ${termos.length}.`
      : `${termos.length} termos disponíveis.`;
  }

  entrada.addEventListener("input", filtrar);
  botaoLimpar.addEventListener("click", () => {
    entrada.value = "";
    filtrar();
    entrada.focus();
  });
  filtrar();
}

/* ---------- DESAFIOS COM DICAS PROGRESSIVAS ---------- */
function iniciarDesafios() {
  $$("[data-desafio]").forEach((desafio) => {
    const botaoDica = $("[data-dica]", desafio);
    const botaoConferir = $("[data-conferir]", desafio);
    const textoDica = $("[data-dica-texto]", desafio);
    const feedback = $("[data-feedback]", desafio);
    const resposta = $("[data-answer]", desafio);
    const dicas = $$("[data-dicas] li", desafio).map((item) => item.textContent.trim());
    const opcoes = $$("input[type='radio']", desafio);
    let indiceDica = 0;

    botaoDica.addEventListener("click", () => {
      if (indiceDica >= dicas.length) return;
      textoDica.hidden = false;
      textoDica.textContent = `Dica ${indiceDica + 1} de ${dicas.length}: ${dicas[indiceDica]}`;
      indiceDica++;
      if (indiceDica >= dicas.length) {
        botaoDica.textContent = "Todas as dicas foram mostradas";
        botaoDica.disabled = true;
      } else {
        botaoDica.textContent = `Mostrar dica ${indiceDica + 1}`;
      }
    });

    botaoConferir.addEventListener("click", () => {
      const marcada = $("input[type='radio']:checked", desafio);
      if (!marcada) {
        feedback.className = "challenge__feedback is-warning";
        feedback.textContent = "Escolha uma alternativa antes de conferir.";
        return;
      }

      const correta = Number(desafio.dataset.correta);
      const escolhida = Number(marcada.value);
      opcoes.forEach((opcao, indice) => {
        const rotulo = opcao.closest("label");
        rotulo.classList.toggle("is-correct", indice === correta);
        rotulo.classList.toggle("is-wrong", indice === escolhida && indice !== correta);
      });

      const acertou = escolhida === correta;
      feedback.className = `challenge__feedback ${acertou ? "is-ok" : "is-bad"}`;
      feedback.textContent = acertou
        ? "Correto! Abra a explicação para revisar o raciocínio."
        : "Ainda não. Você pode tentar outra alternativa ou abrir a explicação.";
      resposta.hidden = false;
    });
  });
}

/* ---------- 12. INICIALIZAÇÃO ---------- */
iniciarTypewriter();
iniciarRede();
iniciarFluxo();
iniciarFlips();
iniciarSpotlightTilt();
iniciarLab();
iniciarAtomicidade();
iniciarCorrida();
iniciarJornada();
iniciarJoin();
iniciarGlossario();
iniciarDesafios();
iniciarQuiz();
iniciarEfeitosGlobais();
atualizarRolagem();
$("#ano").textContent = new Date().getFullYear();


/* ---------- PLAYER DE TRILHAS SONORAS ---------- */
function iniciarPlayerMusica() {
  const player = $(".music-player");
  if (!player) return;

  const audioPrincipal = $("#music-audio", player);
  const botao = $("#music-toggle", player);
  const icone = $("#music-button-icon", player);
  const rotuloBotao = $("#music-button-label", player);
  const seletor = $("#music-track", player);
  const busca = $("#music-seek", player);
  const tempoAtual = $("#music-time-current", player);
  const duracaoEl = $("#music-time-duration", player);
  const volume = $("#music-volume", player);
  const rotuloVolume = $("#music-volume-value", player);
  const status = $("#music-status", player);
  const equalizador = $("#music-equalizer", player);
  if (![audioPrincipal, botao, icone, rotuloBotao, seletor, busca, tempoAtual, duracaoEl, volume, rotuloVolume, status, equalizador].every(Boolean)) return;

  // Ordem curada para estudo: foco tranquilo → tecnologia → aventura e jogo.
  const faixas = [
    { nome: "Piano ambiente", arquivo: "audio/piano-ambiente.fac3390b096c7650.mp3" },
    { nome: "Lo-fi para estudar", arquivo: "audio/lofi-estudo.f0a96bad24068109.mp3" },
    { nome: "Synth tecnológico", arquivo: "audio/synth-tecnologico.d839c73288e2f440.mp3" },
    { nome: "Aventura fantástica · flauta e harpa", arquivo: "audio/aventura-fantastica.44712e30d9772c59.mp3" },
    { nome: "Chiptune retrô · 8-bit", arquivo: "audio/chiptune-retro.ed2b52b2aa8859b0.mp3" },
  ];

  // Dois elementos de áudio permitem uma passagem curta sem Web Audio/CORS.
  const players = [audioPrincipal, new Audio()];
  players[1].preload = "none";
  const fontes = [null, null];
  let slotAtual = Math.max(0, seletor.selectedIndex);
  let indiceAtual = slotAtual;
  let volumeBase = Number(volume.value);
  let transicao = null;
  let frameTransicao = 0;
  let transicaoPendente = false;
  let tokenReproducao = 0;
  const TEMPO_CROSSFADE = 1200;
  const INICIO_CROSSFADE = 1.6;
  const PREPARAR_PROXIMA_ANTECEDENCIA = 12;

  const audioAtual = () => players[slotAtual];
  const audioSeguinte = () => players[1 - slotAtual];
  const textoFaixa = (indice = indiceAtual) => faixas[indice].nome;

  function formatarTempo(segundos) {
    if (!Number.isFinite(segundos) || segundos < 0) return "0:00";
    return `${Math.floor(segundos / 60)}:${Math.floor(segundos % 60).toString().padStart(2, "0")}`;
  }

  function carregar(slot, indice) {
    if (fontes[slot] === indice) return;
    const audio = players[slot];
    audio.pause();
    audio.preload = "auto";
    audio.src = faixas[indice].arquivo;
    fontes[slot] = indice;
    audio.load();
  }

  function atualizaIndicador() {
    const tocando = players.some((audio) => !audio.paused && !audio.ended);
    player.classList.toggle("is-playing", tocando);
    botao.setAttribute("aria-pressed", String(tocando));
    icone.textContent = tocando ? "Ⅱ" : "▶";
    rotuloBotao.textContent = tocando ? "Pausar" : "Tocar música";
    equalizador.setAttribute("aria-label", tocando ? `Equalizador: tocando ${textoFaixa()}` : "Equalizador parado");
  }

  function atualizaTempo() {
    const audio = audioAtual();
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
      busca.disabled = true;
      busca.value = "0";
      tempoAtual.textContent = "0:00";
      duracaoEl.textContent = "0:00";
      return;
    }
    busca.disabled = false;
    busca.max = String(audio.duration);
    if (document.activeElement !== busca) busca.value = String(audio.currentTime);
    tempoAtual.textContent = formatarTempo(audio.currentTime);
    duracaoEl.textContent = formatarTempo(audio.duration);
  }

  function atualizaVolumes() {
    if (transicao) {
      const progresso = Math.min(1, (performance.now() - transicao.inicio) / TEMPO_CROSSFADE);
      transicao.de.volume = volumeBase * (1 - progresso);
      transicao.para.volume = volumeBase * progresso;
      return;
    }
    audioAtual().volume = volumeBase;
    audioSeguinte().volume = 0;
  }

  function informaReproducao() {
    status.textContent = `Tocando ${indiceAtual + 1} de ${faixas.length}: ${textoFaixa()}. A playlist avança automaticamente.`;
  }

  function prepararSeguinte() {
    const proximo = (indiceAtual + 1) % faixas.length;
    carregar(1 - slotAtual, proximo);
    audioSeguinte().volume = 0;
  }

  function terminarCrossfade() {
    if (!transicao) return;
    if (frameTransicao) cancelAnimationFrame(frameTransicao);
    const concluida = transicao;
    concluida.de.pause();
    concluida.de.volume = 0;
    slotAtual = concluida.slotDestino;
    indiceAtual = concluida.indiceDestino;
    seletor.selectedIndex = indiceAtual;
    transicao = null;
    frameTransicao = 0;
    transicaoPendente = false;
    tokenReproducao++;
    audioAtual().volume = volumeBase;
    audioSeguinte().volume = 0;
    atualizaIndicador();
    atualizaTempo();
    informaReproducao();
  }

  function animarCrossfade() {
    if (!transicao) return;
    const progresso = Math.min(1, (performance.now() - transicao.inicio) / TEMPO_CROSSFADE);
    transicao.de.volume = volumeBase * (1 - progresso);
    transicao.para.volume = volumeBase * progresso;
    if (progresso >= 1) terminarCrossfade();
    else frameTransicao = requestAnimationFrame(animarCrossfade);
  }

  function iniciarCrossfade() {
    if (transicao || transicaoPendente || audioAtual().paused || audioAtual().ended) return;
    const de = audioAtual();
    const slotDestino = 1 - slotAtual;
    const indiceDestino = (indiceAtual + 1) % faixas.length;
    const para = players[slotDestino];
    carregar(slotDestino, indiceDestino);
    if (para.readyState < 2) return; // tenta de novo no próximo timeupdate; ao terminar há fallback sequencial.

    transicaoPendente = true;
    const token = tokenReproducao;
    para.currentTime = 0;
    para.volume = 0;
    para.play().then(() => {
      if (token !== tokenReproducao || de !== audioAtual() || de.paused) {
        if (para !== audioAtual()) para.pause();
        transicaoPendente = false;
        return;
      }
      transicao = { de, para, slotDestino, indiceDestino, inicio: performance.now() };
      transicaoPendente = false;
      atualizaIndicador();
      frameTransicao = requestAnimationFrame(animarCrossfade);
    }).catch(() => { transicaoPendente = false; });
  }

  function iniciarFaixaAtual() {
    const token = ++tokenReproducao;
    const ativa = audioAtual();
    carregar(slotAtual, indiceAtual);
    if (ativa.ended) ativa.currentTime = 0;
    ativa.volume = volumeBase;
    atualizaTempo();
    ativa.play().then(() => {
      if (token !== tokenReproducao || ativa !== audioAtual()) return;
      informaReproducao();
      atualizaIndicador();
    }).catch((erro) => {
      if (token !== tokenReproducao) return;
      status.textContent = erro?.name === "NotAllowedError"
        ? "Seu navegador bloqueou a reprodução automática. Aperte Tocar música para começar."
        : "Não foi possível reproduzir esta faixa. Tente novamente ou escolha outra música.";
      atualizaIndicador();
    });
  }

  function avancarFaixa() {
    tokenReproducao++;
    transicaoPendente = false;
    audioAtual().volume = 0;
    slotAtual = 1 - slotAtual;
    indiceAtual = (indiceAtual + 1) % faixas.length;
    seletor.selectedIndex = indiceAtual;
    audioAtual().volume = volumeBase;
    iniciarFaixaAtual();
  }

  function cancelarTransicao() {
    if (frameTransicao) cancelAnimationFrame(frameTransicao);
    frameTransicao = 0;
    transicaoPendente = false;
    if (transicao) {
      transicao.de.pause();
      transicao.para.pause();
      transicao = null;
    }
    players.forEach((audio) => { audio.pause(); audio.volume = 0; });
    audioAtual().volume = volumeBase;
    tokenReproducao++;
    atualizaIndicador();
  }

  botao.addEventListener("click", () => {
    const tocando = players.some((audio) => !audio.paused && !audio.ended);
    if (tocando) {
      cancelarTransicao();
      status.textContent = `Pausado: ${textoFaixa()}.`;
    } else {
      iniciarFaixaAtual();
    }
  });

  seletor.addEventListener("change", () => {
    const estavaTocando = players.some((audio) => !audio.paused && !audio.ended);
    cancelarTransicao();
    indiceAtual = seletor.selectedIndex;
    if (estavaTocando) iniciarFaixaAtual();
    else {
      busca.disabled = true;
      busca.value = "0";
      tempoAtual.textContent = "0:00";
      duracaoEl.textContent = "0:00";
      status.textContent = `Selecionada: ${textoFaixa()}. Aperte Tocar música para iniciar a sequência.`;
    }
  });

  volume.addEventListener("input", () => {
    volumeBase = Number(volume.value);
    rotuloVolume.textContent = `${Math.round(volumeBase * 100)}%`;
    atualizaVolumes();
  });

  busca.addEventListener("input", () => {
    if (Number.isFinite(audioAtual().duration)) audioAtual().currentTime = Number(busca.value);
  });

  players.forEach((audio) => {
    audio.addEventListener("timeupdate", () => {
      if (audio !== audioAtual()) return;
      atualizaTempo();
      if (!Number.isFinite(audio.duration)) return;
      const restante = audio.duration - audio.currentTime;
      if (restante <= PREPARAR_PROXIMA_ANTECEDENCIA) prepararSeguinte();
      if (restante <= INICIO_CROSSFADE) iniciarCrossfade();
    });
    audio.addEventListener("loadedmetadata", () => { if (audio === audioAtual()) atualizaTempo(); });
    audio.addEventListener("play", atualizaIndicador);
    audio.addEventListener("pause", atualizaIndicador);
    audio.addEventListener("ended", () => {
      if (audio !== audioAtual()) return;
      if (transicao && audio === transicao.de) terminarCrossfade();
      else avancarFaixa();
    });
    audio.addEventListener("error", () => {
      if (audio !== audioAtual()) return;
      status.textContent = "Não foi possível carregar a faixa. Confira se a pasta audio acompanha os arquivos do site.";
      atualizaIndicador();
    });
  });

  players[0].volume = volumeBase;
  players[1].volume = 0;
  atualizaIndicador();
  atualizaTempo();
  status.textContent = "Tentando iniciar a trilha. Se o navegador bloquear, aperte Tocar música.";
  iniciarFaixaAtual();
}

iniciarPlayerMusica();
