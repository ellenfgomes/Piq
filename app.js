(function () {
  var E = [],
    ready = false;
  window.addEventListener("load", function () {
    ready = true;
  });
  function keys() {
    var k = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var n = localStorage.key(i);
        if (/^(sgq_|piq_)/.test(n)) k.push(n);
      }
    } catch (e) {}
    return k;
  }
  window.piqBackup = function () {
    var o = {};
    keys().forEach(function (k) {
      o[k] = localStorage.getItem(k);
    });
    var b = new Blob([JSON.stringify(o)], { type: "application/json" }),
      a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = "backup_dados_PIQ.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  window.piqReset = function () {
    if (
      !confirm(
        "Apagar os dados salvos do PIQ neste navegador e recarregar? Baixe a cópia antes se precisar deles.",
      )
    )
      return;
    keys().forEach(function (k) {
      localStorage.removeItem(k);
    });
    location.reload();
  };
  function show() {
    if (ready || document.getElementById("piqErr") || !document.body) return;
    var d = document.createElement("div"),
      title = document.createElement("b"),
      detail = document.createElement("span"),
      backup = document.createElement("button"),
      reset = document.createElement("button");
    d.id = "piqErr";
    d.className = "piq-error";
    d.setAttribute("role", "alert");
    title.textContent =
      "Não foi possível carregar os dados salvos neste navegador.";
    detail.className = "piq-error-detail";
    detail.textContent = "Detalhe: " + String(E[0]);
    backup.type = "button";
    backup.textContent = "Baixar cópia dos dados";
    backup.addEventListener("click", window.piqBackup);
    reset.type = "button";
    reset.textContent = "Limpar dados e recarregar";
    reset.addEventListener("click", window.piqReset);
    d.append(title, detail, backup, reset);
    document.body.appendChild(d);
  }
  window.addEventListener("error", function (e) {
    E.push(e.message);
    show();
  });
  document.addEventListener("DOMContentLoaded", function () {
    if (E.length) show();
  });
})();

function bkp() {
  if (typeof window.piqBackup === "function") window.piqBackup();
}
function rbk(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result || ""));
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("Arquivo de backup inválido.");
      }
      Object.keys(data).forEach((key) => {
        if (/^(sgq_|piq_)/.test(key)) {
          localStorage.setItem(key, data[key]);
        }
      });
      location.reload();
    } catch (e) {
      msg("Não foi possível restaurar o backup: " + e.message);
    }
  };
  reader.readAsText(file);
}
function addFlux(f) {
  if (!f) return;
  if (ro()) return msg("Somente leitura nesta fase.");
  if (f.size > 2.5e6)
    return msg("“" + f.name + "” tem mais de 2,5 MB; reduza o arquivo.");
  if (!/^(application\/pdf|image\/)/.test(f.type))
    return msg("Anexe um PDF ou uma imagem.");
  const reader = new FileReader();
  reader.onerror = () => msg("Não foi possível ler o arquivo selecionado.");
  reader.onabort = () => msg("A leitura do arquivo foi cancelada.");
  reader.onload = () => {
    if (typeof reader.result !== "string" || !reader.result) {
      msg("Não foi possível ler o arquivo selecionado.");
      return;
    }
    const p = P(),
      previous = p.fluxAnexo;
    p.fluxAnexo = { nome: f.name, data: reader.result };
    try {
      localStorage.setItem("sgq_p3", JSON.stringify(S.procs));
    } catch (e) {
      p.fluxAnexo = previous;
      msg("Não foi possível salvar o anexo. Libere espaço no navegador.");
      return;
    }
    if (previous) revokePreview(previous);
    S.fv = "anexo";
    upd();
    msg("Fluxograma anexado.");
  };
  reader.readAsDataURL(f);
}

function normProcs(a) {
  if (!Array.isArray(a)) return [];
  const str = (v) => (v == null ? "" : String(v)),
    arr = (v) => (Array.isArray(v) ? v : []);
  return a
    .filter(
      (p) =>
        p &&
        typeof p === "object" &&
        p.info &&
        typeof p.info === "object" &&
        !Array.isArray(p.info),
    )
    .map((p) => {
      const i = p.info;
      [
        "codigo",
        "nome",
        "objetivo",
        "area",
        "dono",
        "escopoIni",
        "escopoFim",
        "versao",
        "revisao",
      ].forEach((k) => {
        if (typeof i[k] !== "string") i[k] = str(i[k]);
      });
      i.abrAreas = arr(i.abrAreas).map(str);
      if (typeof i.status !== "string" || !i.status) i.status = "Rascunho";
      p.steps = arr(p.steps)
        .filter((s) => s && typeof s === "object" && !Array.isArray(s))
        .map((s, k) => {
          s.id = str(s.id) || "s" + k + Math.random().toString(36).slice(2, 6);
          s.t = str(s.t) || "proc";
          s.txt = str(s.txt);
          s.resp = str(s.resp);
          s.nao = str(s.nao);
          return s;
        });
      const sp =
        p.sipoc && typeof p.sipoc === "object" && !Array.isArray(p.sipoc)
          ? p.sipoc
          : {};
      ["f", "e", "p", "s", "c"].forEach((k) => {
        sp[k] = arr(sp[k]).map(str);
      });
      p.sipoc = sp;
      ["fmea", "kpi", "hist", "log", "w2"].forEach((k) => {
        p[k] = arr(p[k]).filter((x) => x && typeof x === "object");
      });
      if (!p.anexos || typeof p.anexos !== "object" || Array.isArray(p.anexos))
        p.anexos = {};
      return p;
    });
}

const $ = (i) => document.getElementById(i),
  esc = (s) =>
    String(s == null ? "" : s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  uid = () => Math.random().toString(36).slice(2, 8);
const T = [
  ["term", "Início / Fim (Terminador)"],
  ["proc", "Processo / Atividade"],
  ["dec", "Decisão"],
  ["io", "Entrada / Saída"],
  ["conn", "Conector"],
  ["doc", "Documento"],
  ["docs", "Documentos múltiplos"],
  ["db", "Banco de dados"],
  ["arm", "Armazenamento"],
  ["sis", "Sistema / Aplicação"],
  ["sub", "Subprocesso"],
  ["nota", "Anotação"],
];
const SP = [
  ["f", "Fornecedores", "Quem entrega algo para o processo começar.", "S"],
  ["e", "Entradas", "O que chega: pedidos, dados, materiais.", "I"],
  ["p", "Processo", "As grandes etapas, de 3 a 7.", "P"],
  ["s", "Saídas", "O que o processo entrega no final.", "O"],
  ["c", "Clientes", "Quem recebe a saída.", "C"],
];
const INFO = [
  ["codigo", "Número do Processo"],
  ["nome", "Processo"],
  ["objetivo", "Objetivo", 1],
  ["escopoIni", "Escopo – início"],
  ["escopoFim", "Escopo – término"],
];
const REQ = ["codigo", "nome", "objetivo"],
  TABS = [
    "Processo",
    "SIPOC",
    "Etapas",
    "FMEA / 5W2H",
    "Indicadores",
    "Evolução",
    "Validação",
  ];
const DIM = {
  term: [190, 46],
  proc: [210, 56],
  dec: [230, 90],
  io: [210, 56],
  conn: [44, 44],
  doc: [200, 60],
  docs: [200, 64],
  db: [150, 64],
  arm: [210, 56],
  sis: [200, 62],
  sub: [210, 56],
  prep: [210, 56],
  man: [210, 56],
  atr: [210, 56],
  par: [210, 60],
  nota: [190, 56],
};
const st0 = (t, x) => ({ id: uid(), t, txt: x, resp: "", nao: "" });
const blank = () => ({
  info: Object.assign(Object.fromEntries(INFO.map((i) => [i[0], ""])), {
    dono: "",
    area: "",
    abr: "",
    abrAreas: [],
    ori: "l",
  }),
  sipoc: { f: [""], e: [""], p: [""], s: [""], c: [""] },
  steps: [st0("term", "Início"), st0("term", "Fim")],
  fmea: [],
  w2: [],
  anexos: {},
  ok: false,
});
function ex() {
  const s = (t, x, r) => Object.assign(st0(t, x), { resp: r || "" });
  const a = [
    s("term", "Início: necessidade de plantonista extra"),
    s("io", "Solicitação com data, setor e motivo", "Solicitante"),
    s("proc", "Analisar o impacto na escala", "Área solicitante"),
    s("dec", "Solicitação aprovada?", "Coordenação"),
    s("nota", "Prazo de resposta: 24 horas"),
    s("doc", "Registrar a aprovação", "Controles Internos"),
    s("proc", "Acionar o prestador para o plantão", "Controles Internos"),
    s("sis", "Lançar o plantão no sistema", "Controles Internos"),
    s("proc", "Informar o resultado ao solicitante", "Controles Internos"),
    s("term", "Fim"),
  ];
  a[3].nao = a[8].id;
  [
    ["Solicitante", "Solicitante", "", ""],
    ["Área solicitante", "Coordenação", "Controles Internos", ""],
    ["Coordenação", "Coordenação", "", ""],
    ["", "", "", ""],
    ["Controles Internos", "Coordenação", "", ""],
    ["Controles Internos", "Coordenação", "", ""],
    ["Controles Internos", "Coordenação", "", ""],
    ["Controles Internos", "Coordenação", "", "Solicitante"],
  ].forEach((q, n) => {
    const s = a[n + 1];
    if (s && q[0]) Object.assign(s, { R: q[0], A: q[1], C: q[2], I: q[3] });
  });
  return {
    info: {
      codigo: "EXEMPLO-001",
      status: "Aprovado",
      escopoIni: "Necessidade de plantonista extra",
      escopoFim: "Resultado informado ao solicitante",
      nome: "Solicitação de Plantonista Extra (exemplo fictício)",
      macroprocesso: "Gestão de Pessoas / Escala Médica",
      area: "Controles Internos",
      abr: "sim",
      abrAreas: ["Pronto Atendimento", "Ambulatório"],
      ori: "l",
      dono: "Responsável (fictício)",
      revisor: "Coordenação Médica",
      validador: "Qualidade",
      aprovador: "Diretoria",
      versao: "1.0",
      publicacao: "2026-07-20",
      revisao: new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10),
      objetivo:
        "Garantir que todo pedido de plantonista extra seja analisado, aprovado e registrado.",
      abrangencia:
        "Áreas que solicitam plantonista extra e Controles Internos.",
    },
    sipoc: {
      f: [
        "Área solicitante",
        "Controles Internos",
        "Prestador de serviços médicos",
      ],
      e: ["Pedido de plantonista extra", "Escala do setor"],
      p: [
        "Receber a solicitação",
        "Analisar o impacto",
        "Aprovar",
        "Acionar o prestador",
        "Registrar e informar",
      ],
      s: [
        "Plantão confirmado",
        "Registro do plantão",
        "Retorno ao solicitante",
      ],
      c: ["Área solicitante", "Controles Internos"],
    },
    steps: a,
    fmea: [
      {
        id: uid(),
        e: a[2].id,
        falha: "Análise fora do prazo",
        causa: "Falta de alerta automático no sistema",
        efeito: "Plantão não coberto",
        S: "8",
        O: "4",
        D: "3",
        acoes: "Implementar alerta por e-mail 12h antes do prazo",
      },
    ],
    kpi: [
      {
        id: uid(),
        nome: "Tempo de resposta ao pedido",
        meta: "≤ 24",
        un: "Horas",
        freq: "Semanal",
        tipo: "Eficiência",
        ficha:
          "Horas entre a abertura do pedido e a resposta da Coordenação. Fonte: sistema de solicitações. Apuração: Controles Internos.",
      },
      {
        id: uid(),
        nome: "Pedidos respondidos no prazo",
        meta: "≥ 95",
        un: "%",
        freq: "Mensal",
        tipo: "Eficácia",
        ficha:
          "% de pedidos respondidos dentro das 24h. Fonte: sistema de solicitações.",
      },
    ],
    hist: [
      {
        id: uid(),
        fase: "Rascunho",
        versao: "0.1",
        ini: "2026-05-08",
        fim: "2026-06-15",
        resp: "Responsável (fictício)",
      },
      {
        id: uid(),
        fase: "Em validação",
        versao: "0.1",
        ini: "2026-06-15",
        fim: "2026-07-20",
        resp: "Qualidade",
      },
      {
        id: uid(),
        fase: "Aprovado",
        versao: "1.0",
        ini: "2026-07-20",
        fim: "",
        resp: "Qualidade",
      },
    ],
    log: [
      {
        id: uid(),
        data: "2026-05-08",
        pf: "usuario",
        nome: "Responsável (fictício)",
        acao: "Cadastro / edição",
        st: "Rascunho",
        v: "0.1",
      },
      {
        id: uid(),
        data: "2026-06-15",
        pf: "usuario",
        nome: "Responsável (fictício)",
        acao: "Enviar para revisão",
        st: "Em validação",
        v: "0.1",
      },
      {
        id: uid(),
        data: "2026-07-20",
        pf: "dir",
        nome: "Diretoria (fictício)",
        acao: "Aprovar",
        st: "Aprovado",
        v: "1.0",
      },
    ],
    w2: [
      {
        id: uid(),
        f: "",
        o: "Implementar alerta por e-mail 12h antes do prazo",
        pq: "Evitar análise fora do prazo",
        quem: "Controles Internos",
        onde: "Sistema de solicitações",
        quando: "",
        como: "Configurar regra de alerta automático",
        quanto: "—",
        res: "Análises dentro do prazo",
        proj: "Alerta automático",
      },
    ],
    anexos: {},
    ok: false,
  };
}
let S = {
  procs: [],
  cur: 0,
  tab: 0,
  sel: "",
  rep: null,
  rt: 0,
  z: 1,
  mod: "painel",
  newA: false,
  newD: false,
  navCollapsed: true,
  areaBox: false,
  histGanttCollapsed: true,
  histPanels: { 0: true, 1: true },
};
try {
  S.procs = normProcs(JSON.parse(localStorage.getItem("sgq_p3") || "[]"));
} catch (e) {
  S.procs = [];
}

const ESTR0 = [
  ["Direção", "Superintendência", "", "", true, "", "dir", [], "l"],
  ["Direção", "Diretoria Clínica", "", "", true, "", "dir", [], "l"],
  [
    "Direção",
    "Chefia de Gabinete",
    "",
    "",
    true,
    "",
    "dir",
    ["Superintendência", "Diretoria Clínica"],
    "l",
  ],
  [
    "Direção",
    "Diretoria",
    "",
    "",
    true,
    "",
    "dir",
    ["Chefia de Gabinete"],
    "l",
  ],
  ["Assessoria", "Ouvidoria", "", "", true, "", "transv", ["Diretoria"], "e"],
  [
    "Assessoria",
    "Controle de Processos",
    "",
    "",
    true,
    "",
    "transv",
    ["Diretoria"],
    "e",
  ],
  ["Assessoria", "Dados", "", "", true, "", "transv", ["Diretoria"], "e"],
  ["Assessoria", "Qualidade", "", "", true, "", "transv", ["Diretoria"], "d"],
  [
    "Qualidade",
    "Performance e Excelência Institucional",
    "",
    "",
    true,
    "",
    "area",
    ["Qualidade"],
    "l",
  ],
  [
    "Qualidade",
    "Processos e Melhoria Contínua",
    "",
    "",
    true,
    "",
    "area",
    ["Qualidade"],
    "l",
  ],
  [
    "Qualidade",
    "Gestão de Projetos",
    "",
    "",
    true,
    "",
    "area",
    ["Qualidade"],
    "l",
  ],
  [
    "Qualidade",
    "Gestão de Riscos e Segurança do Paciente",
    "",
    "",
    true,
    "",
    "area",
    ["Qualidade"],
    "l",
  ],
  [
    "Qualidade",
    "Experiência do Cliente",
    "",
    "",
    true,
    "",
    "area",
    ["Qualidade"],
    "l",
  ],
  [
    "Administrativo",
    "Coordenação Administrativa",
    "",
    "",
    true,
    "",
    "area",
    ["Diretoria"],
    "l",
  ],
  [
    "Administrativo",
    "Apoio Administrativo",
    "",
    "",
    true,
    "",
    "area",
    ["Coordenação Administrativa"],
    "l",
  ],
  [
    "Administrativo",
    "Controles Internos",
    "",
    "",
    true,
    "",
    "area",
    ["Coordenação Administrativa"],
    "l",
  ],
  [
    "Administrativo",
    "Marketing e Mídias Sociais",
    "",
    "",
    true,
    "",
    "area",
    ["Coordenação Administrativa"],
    "l",
  ],
  [
    "Ocupacional",
    "Coordenação Ocupacional",
    "",
    "",
    true,
    "",
    "area",
    ["Diretoria"],
    "l",
  ],
  [
    "Ocupacional",
    "Segurança do Trabalho",
    "",
    "",
    true,
    "",
    "area",
    ["Coordenação Ocupacional"],
    "l",
  ],
  [
    "Ocupacional",
    "Saúde Ocupacional",
    "",
    "",
    true,
    "",
    "area",
    ["Coordenação Ocupacional"],
    "l",
  ],
  [
    "Assistencial",
    "Coordenação Assistencial",
    "",
    "",
    true,
    "",
    "area",
    ["Diretoria"],
    "l",
  ],
  [
    "Assistencial",
    "Ambulatório",
    "",
    "",
    true,
    "",
    "area",
    ["Coordenação Assistencial"],
    "l",
  ],
  [
    "Assistencial",
    "Pronto Atendimento",
    "",
    "",
    true,
    "",
    "area",
    ["Coordenação Assistencial"],
    "l",
  ],
];
function loadEstr() {
  try {
    const s = JSON.parse(localStorage.getItem("sgq_estr2") || "null");
    if (
      Array.isArray(s) &&
      s.length &&
      s.every(
        (x) =>
          Array.isArray(x) &&
          typeof x[0] === "string" &&
          typeof x[1] === "string",
      )
    )
      return s;
    const o = JSON.parse(localStorage.getItem("sgq_estr") || "null"),
      r = ESTR0.map((x) => x.slice());
    if (Array.isArray(o) && o.length && o.every((q) => Array.isArray(q))) {
      o.forEach((q) => {
        const t = r.find((x) => x[1] === q[1]);
        if (t) {
          if (q[2]) t[2] = q[2];
          if (q[3]) t[3] = q[3];
          if (q[5]) t[5] = q[5];
          if (q[4] === false) t[4] = false;
        } else r.push(q);
      });
    }
    return r;
  } catch (e) {
    return ESTR0.map((x) => x.slice());
  }
}
let ESTR = loadEstr();
const NATS = ["Reporta a", "Presta apoio a", "Interage com"];
function aN(a) {
  if (!Array.isArray(a)) return { ma: "", se: "", sg: "", rs: "", at: true, cg: "", tp: "area", vd: [], pos: "l" };
  return {
    ma: a[0] || "",
    se: a[1] || "",
    sg: a[2] || "",
    rs: a[3] || "",
    at: a[4] !== false,
    cg: a[5] || "",
    tp: a[6] || "area",
    vd: Array.isArray(a[7]) ? a[7].slice() : [],
    pos: a[8] || "l",
  };
}
function migE() {
  ESTR.forEach((x) => {
    x[2] = x[2] || "";
    x[3] = x[3] || "";
    x[4] = x[4] !== false;
    x[5] = x[5] || "";
    if (!x[6])
      x[6] =
        x[1] === "Diretoria"
          ? "dir"
          : ["Qualidade", "Projetos", "Ouvidoria"].includes(x[1])
            ? "transv"
            : "area";
    x[7] = Array.isArray(x[7]) ? x[7] : x[7] ? [x[7]] : [];
  });
  const d =
    ESTR.find((x) => x[6] === "dir" && x[1] === "Diretoria") ||
    ESTR.find((x) => x[6] === "dir");
  ESTR.forEach((x) => {
    if (!x[7].length && d && x !== d && (x[6] === "area" || x[6] === "transv"))
      x[7] = [d[1]];
    if (!x[8])
      x[8] = x[6] === "transv" ? (x[1] === "Qualidade" ? "d" : "e") : "l";
  });
}
migE();
let CONEX = (function () {
  try {
    const q = JSON.parse(localStorage.getItem("sgq_conex") || "null");
    return Array.isArray(q) ? q : [];
  } catch (e) {
    return [];
  }
})();
function autoCon() {
  const counts = new Map();
  if (!S || !Array.isArray(S.procs)) return [];

  S.procs.forEach((p) => {
    if (!p || !p.info) return;
    const i = p.info;
    const areas = [...areasOf(i)];
    (Array.isArray(i.abrAreas) ? i.abrAreas : []).forEach((area) => {
      if (fl(area) && !areas.includes(area)) areas.push(area);
    });

    for (let a = 0; a < areas.length; a++) {
      for (let b = a + 1; b < areas.length; b++) {
        const pair = areas[a].localeCompare(areas[b]) <= 0
          ? [areas[a], areas[b]]
          : [areas[b], areas[a]];
        const key = pair[0] + "\u0000" + pair[1];
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
  });

  return Array.from(counts, ([key, n]) => {
    const [a, b] = key.split("\u0000");
    return { a, b, n };
  });
}
function saveCon() {
  try {
    localStorage.setItem("sgq_conex", JSON.stringify(CONEX));
  } catch (e) {}
}
function saveEstr() {
  try {
    localStorage.setItem("sgq_estr2", JSON.stringify(ESTR));
  } catch (e) {}
}

function areaSel(v, f, id) {
  const G = {};
  ESTR.forEach((x) => {
    if (x[4] === false && x[1] !== v) return;
    (G[x[0]] = G[x[0]] || []).push(x);
  });
  return (
    `<select ${id ? `id="${id}"` : ""} onchange="${f}">` +
    `<option value="">— selecione —</option>` +
    Object.keys(G)
      .map(
        (m) =>
          `<optgroup label="${esc(m)}">${G[m].map((x) => `<option value="${esc(x[1])}"${x[1] === v ? " selected" : ""}>${esc(x[1])}${x[4] === false ? " (inativa)" : ""}</option>`).join("")}</optgroup>`,
      )
      .join("") +
    `</select>`
  );
}
function areaExtra() {
  return `<button type="button" class="l" style="margin-top:4px;font-size:11px;padding:4px 8px" onclick="setMod('areas')">Cadastrar ou editar áreas (aba Cadastro de Áreas)</button>`;
}
function loadDocs() {
  try {
    const d = JSON.parse(localStorage.getItem("sgq_docs") || "[]");
    return Array.isArray(d) ? d : [];
  } catch (e) {
    return [];
  }
}
let DOCS = loadDocs();
function saveDocs() {
  try {
    localStorage.setItem("sgq_docs", JSON.stringify(DOCS));
    return true;
  } catch (e) {
    msg("Não foi possível salvar (arquivo grande demais para o navegador).");
    return false;
  }
}
function addDocForm() {
  S.newD = !S.newD;
  renderDocs();
}
function fileToDoc(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (file.size > 2.5e6) {
    input._error = true;
    msg("“" + file.name + "” tem mais de 2,5 MB; reduza o arquivo.");
    return;
  }
  input._pending = true;
  input._error = false;
  const reader = new FileReader();
  reader.onload = () => {
    input._pending = false;
    input._data = reader.result;
    input._name = file.name;
    msg("Arquivo pronto: " + file.name);
  };
  reader.onerror = () => {
    input._pending = false;
    input._error = true;
    msg("Não foi possível ler o arquivo selecionado.");
  };
  reader.readAsDataURL(file);
}
function saveNewDoc() {
  const name = fl($("dNome").value),
    type = $("dTipo").value,
    area = $("dArea").value,
    process = $("dProc").value,
    file = $("dFile");
  if (!name) return msg("Dê um nome ao documento.");
  if (file.files.length && (file._pending || file._error || !file._data))
    return msg("Aguarde a leitura do arquivo ou selecione-o novamente.");
  DOCS.push({
    id: uid(),
    nome: name,
    tipo: type,
    area,
    proc: process,
    arquivo: file._data || "",
    arqNome: file._name || "",
    data: tdy(),
  });
  if (!saveDocs()) {
    DOCS.pop();
    return;
  }
  S.newD = false;
  renderDocs();
  msg("Documento cadastrado.");
}
function delDoc(index) {
  const [removed] = DOCS.splice(index, 1);
  if (!saveDocs()) {
    DOCS.splice(index, 0, removed);
    return;
  }
  renderDocs();
}
function renderDocs() {
  const processOptions =
      '<option value="">— nenhum —</option>' +
      S.procs
        .map(
          (p) =>
            `<option value="${esc(p.info.codigo)}">${esc(p.info.codigo || "(sem código)")} – ${esc(p.info.nome || "(sem nome)")}</option>`,
        )
        .join(""),
    form = S.newD
      ? `<div class="bx" style="margin:0 20px 14px"><h4>Novo documento</h4><label>Nome do documento<input id="dNome" placeholder="Ex.: POP-014 Fechamento de Faturamento"></label><div class="rw"><label style="flex:1">Tipo<select id="dTipo"><option>POP</option><option>Instrução de Trabalho</option><option>Formulário</option><option>Outro</option></select></label><label style="flex:1">Área${areaSel("", "this", "dArea")}</label></div><label>Processo relacionado (opcional)<select id="dProc">${processOptions}</select></label><label>Arquivo<input type="file" id="dFile" onchange="fileToDoc(this)"></label><div class="rw"><button class="b" type="button" onclick="saveNewDoc()">Salvar documento</button><button class="l" type="button" onclick="S.newD=false;renderDocs()">Cancelar</button></div></div>`
      : "",
    list = DOCS.length
      ? `<div class="doclist">${DOCS.map(
          (doc, index) =>
            `<div class="doc"><div style="flex:1"><b>${esc(doc.nome)}</b><br><span>${esc(doc.tipo)} · ${esc(doc.area || "sem área")}${doc.proc ? " · " + esc(doc.proc) : ""} · ${dt(doc.data)}</span></div>${doc.arquivo ? `<a href="${safeD(doc.arquivo)}" download="${esc(doc.arqNome || doc.nome)}" class="x" style="text-decoration:none;padding:4px 8px;border:1px solid var(--c3);border-radius:5px">Baixar</a>` : ""}<button class="x" type="button" onclick="delDoc(${index})">✕</button></div>`,
        ).join("")}</div>`
      : '<p class="h" style="padding:0 20px">Nenhum documento cadastrado ainda.</p>';
  $("main").innerHTML =
    `<div style="padding:16px 20px 0;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><h2 style="margin:0;color:var(--az)">Informação Documentada</h2><p class="h">Cadastre POPs, instruções de trabalho e outros documentos, ou envie o arquivo já pronto. Os arquivos ficam salvos só neste navegador.</p></div><button class="g" type="button" onclick="addDocForm()">${S.newD ? "✕ cancelar" : "+ Novo documento"}</button></div>${form}${list}`;
}

const P = () => {
    const p = S.procs[S.cur];
    p.steps = p.steps || [];
    p.steps.forEach((step) => {
      if (["prep", "man", "atr", "par"].includes(step.t)) step.t = "proc";
      if (!T.some(([type]) => type === step.t)) step.t = "proc";
      step.attached = Array.isArray(step.attached) ? step.attached : [];
      step.attached.forEach((item) => {
        if (!item.id) item.id = uid();
      });
      step.attached = step.attached.filter(
        (item) => !(
          item.t === "conn" &&
          ["vc", "v.c.", "v c"].includes(String(item.txt || "").trim().toLowerCase())
        ),
      );
    });
    p.fmea = p.fmea || [];
    p.kpi = p.kpi || [];
    p.hist = p.hist || [];
    p.log = p.log || [];
    p.w2 = p.w2 || [];
    p.anexos = p.anexos || {};
    p.info.abrAreas = p.info.abrAreas || [];
    p.info.ori = p.info.ori || "l";
    if (p.info.anexo) {
      (p.anexos[2] = p.anexos[2] || []).push(p.info.anexo);
      p.info.anexo = null;
    }
    const mg = {
      "Aguardando Validação": "Em validação",
      Homologado: "Aprovado",
    };
    p.info.status = mg[p.info.status] || p.info.status || "Rascunho";
    p.hist.forEach((h) => {
      h.fase = mg[h.fase] || h.fase;
    });
    return p;
  },
  flow = () => P().steps.filter((s) => s.t !== "nota");
const FLOW_MAIN_TYPES = ["term", "proc", "dec", "io", "sub", "nota"];
const FLOW_ATTACHED_TYPES = ["conn", "doc", "docs", "db", "arm", "sis", "sub", "nota"];
function flowTypeOptions(selected) {
  const option = ([type, name]) =>
    `<option value="${type}"${type === selected ? " selected" : ""}>${esc(name)}</option>`;
  const main = T.filter(([type]) => FLOW_MAIN_TYPES.includes(type));
  return main.map(option).join("");
}
function openSubElementMenu(i) {
  if (typeof ro === "function" && ro()) return msg("Somente leitura nesta fase.");
  addAttachedElement(i, "conn");
}
function attachedTypeOptions(selected) {
  return T.filter(([type]) => FLOW_ATTACHED_TYPES.includes(type))
    .map(([type, name]) => `<option value="${type}"${type === selected ? " selected" : ""}>${esc(name)}</option>`)
    .join("");
}
function addAttachedElement(i, type) {
  if (!FLOW_ATTACHED_TYPES.includes(type)) return;
  const step = P().steps[i];
  step.attached = Array.isArray(step.attached) ? step.attached : [];
  step.attached.push({ id: uid(), t: type, txt: type === "conn" ? "A" : "" });
  upd();
  pane();
  rt();
  msg("Subetapa adicionada à etapa. Escolha o tipo e preencha o texto.");
}
function setAttached(i, j, k, v) {
  const step = P().steps[i];
  if (!step || !Array.isArray(step.attached) || !step.attached[j]) return;
  step.attached[j][k] = v;
  upd();
}
function removeAttachedElement(i, j) {
  const step = P().steps[i];
  if (!step || !Array.isArray(step.attached)) return;
  step.attached.splice(j, 1);
  upd();
  pane();
  rt();
}
function legendField(i) {
  return "";
}
function flowValueFields(i, s) {
  const field = (key, label) =>
    `<label style="font-weight:400">${label}<input type="number" min="0" step="0.1" inputmode="decimal" value="${esc(s[key] || "")}" onchange="setE(${i},'${key}',this.value)" placeholder="0"></label>`;
  if (["conn", "nota"].includes(s.t)) return "";
  if (s.t === "term" && !s.vsmInclude)
    return `<div class="bx piq-flow-value-fields"><label style="flex-direction:row;align-items:center;gap:6px;font-weight:400"><input type="checkbox" onchange="setE(${i},'vsmInclude',this.checked)">Incluir esta etapa no Fluxo de Valor</label></div>`;
  if (s.t === "term" && s.vsmInclude)
    return `<div class="bx piq-flow-value-fields"><h4>Fluxo de Valor</h4><label style="flex-direction:row;align-items:center;gap:6px;font-weight:400"><input type="checkbox" checked onchange="setE(${i},'vsmInclude',this.checked)">Incluir esta etapa no Fluxo de Valor</label><div class="piq-flow-value-grid">${field("tp", "TP (min)")}${field("te", "TE (min)")}${field("rw", "% Retrabalho")}</div></div>`;
  return `<div class="bx piq-flow-value-fields"><h4>Fluxo de Valor</h4><div class="piq-flow-value-grid">${field("tp", "TP (min)")}${field("te", "TE (min)")}${field("rw", "% Retrabalho")}</div></div>`;
}
function setMod(m) {
  if (!["painel", "mapa", "aprov", "areas", "consultor", "docs"].includes(m))
    m = "painel";
  S.mod = m;
  route();
}
function navIcon(k) {
  const paths = {
    areas:
      '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    docs:
      '<path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    painel:
      '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    aprov:
      '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    mapa:
      '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    consultor:
      '<path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  };
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[k] || '<circle cx="12" cy="12" r="9"/>'}</svg>`;
}
function rt() {
  const right = $("R");
  if (!right) return;
  right.innerHTML =
    '<div class="sc"><p class="h">Selecione uma etapa no formulário para visualizar o conteúdo correspondente.</p></div>';
}
function renderMapa() {
  if (!S.procs.length) {
    route();
    return;
  }
  const main = $("main");
  main.innerHTML =
    '<div class="grid map-grid"><section class="L"><div id="tb" class="tabs"></div><div id="pn" class="pane"></div></section><section class="R"><div id="R" class="sc"></div></section></div>';
  if (typeof tabs === "function") tabs();
  if (typeof pane === "function") pane();
  rt();
}
function route() {
  const main = $("main");
  if (!main) return;
  if (typeof side === "function") side();

  if (S.mod === "areas" && typeof renderAreas === "function") {
    renderAreas();
    return;
  }
  if (S.mod === "aprov" && typeof renderAprov === "function") {
    renderAprov();
    return;
  }
  if (S.mod === "consultor" && typeof renderHistorico === "function") {
    renderHistorico();
    return;
  }
  if (S.mod === "docs" && typeof renderDocs === "function") {
    renderDocs();
    return;
  }
  if (S.mod === "painel" && typeof renderPainel === "function") {
    renderPainel();
    return;
  }
  if (S.mod === "mapa" && S.procs.length && typeof renderMapa === "function") {
    renderMapa();
    return;
  }

  if (!S.procs.length) {
    main.innerHTML =
      '<div class="piq-empty-state"><h2>Bem-vindo ao PIQ</h2><p>Cadastre o primeiro processo para iniciar o mapeamento e o fluxo de aprovação.</p><button class="g" type="button" onclick="np()">+ Novo processo</button></div>';
    return;
  }
  if (typeof piqFilteredProcesses === "function") {
    const filtered = piqFilteredProcesses();
    main.innerHTML =
      '<div style="padding:16px 20px 0"><h2 style="margin:0;color:var(--az)">Processos</h2><p class="h">' +
      filtered.length +
      " processo(s).</p><button class=\"g\" type=\"button\" onclick=\"np()\">+ Novo processo</button></div>";
  }
}
const fl = (x) => (x || "").trim();
function save() {
  try {
    localStorage.setItem("sgq_p3", JSON.stringify(S.procs));
  } catch (e) {}
}
function msg(t) {
  $("msg").textContent = t;
  clearTimeout(msg.t);
  msg.t = setTimeout(() => ($("msg").textContent = ""), 5000);
}
const can = (k) => {
  return 1;
  const p = P();
  if (k < 1) return 1;
  if (!["codigo", "nome"].every((x) => fl(p.info[x]))) return 0;
  if (k < 3) return 1;
  return flow().filter((s) => s.t !== "term" && fl(s.txt)).length >= 2;
};
const why = [
  "",
  "Preencha o número e o nome do processo para liberar o SIPOC.",
  "Preencha o número e o nome do processo.",
  "Cadastre ao menos 2 etapas com descrição para liberar as demais abas.",
];
function go(k) {
  if (k === 5 || (k === 6 && !canVal())) return;
  if (can(k)) {
    S.tab = k;
    renderMapa();
  } else msg(why[Math.min(k, 3)]);
}
function sw(i) {
  if (!Number.isInteger(i) || i < 0 || i >= S.procs.length) return;
  S.cur = i;
  S.mod = "mapa";
  S.tab = 0;
  S.rt = 0;
  route();
}
function tabs() {
  const vis = TABS.map((t, k) => k).filter(
    (k) => ![1, 2, 5].includes(k) && (k !== 6 || canVal()),
  );
  $("tb").innerHTML = vis
    .map(
      (k) =>
        `<button class="${S.tab === k ? "on" : ""} ${can(k) ? "" : "lk"}" onclick="go(${k})" title="${can(k) ? "" : esc(why[Math.min(k, 3)])}">${TABS[k]}</button>`,
    )
    .join("");
  const o = P().ok;
  const sx = P().info.status;
  $("pill").textContent = sx + (o ? " · Completo ✔" : "");
  $("pill").style.background = CL[sx];
  $("pill").style.color = sx === "Em validação" ? "var(--a1)" : "#fff";
  if ($("trl")) $("trl").innerHTML = trilha(P().info, 1);
}
function upd() {
  if (!fl(P().info.dono) && UNM) P().info.dono = UNM;
  P().ok = false;
  logE();
  save();
  S.rep = null;
  tabs();
  rt();
}
function setI(k, v) {
  P().info[k] = v;
  upd();
  if (k === "nome" || k === "codigo") opts();
}
function setS(k, i, v) {
  P().sipoc[k][i] = v;
  upd();
}
function addS(k) {
  P().sipoc[k].push("");
  upd();
  pane();
}
function delS(k, i) {
  const a = P().sipoc[k];
  a.splice(i, 1);
  if (!a.length) a.push("");
  P().steps.forEach((s) => {
    if (!s.sp) return;
    const [kk, jj] = s.sp.split("|");
    if (kk !== k) return;
    const j = +jj;
    s.sp = j === i ? "" : j > i ? k + "|" + (j - 1) : s.sp;
  });
  upd();
  pane();
}

function nextSel(i) {
  const a = P().steps,
    s = a[i];
  if (s.t === "term" || s.t === "nota") return "";
  const dc = s.t === "dec",
    o = (v, l, k) =>
      `<option value="${v}"${k ? " selected" : ""}>${l}</option>`,
    tg = a
      .filter((x) => x.id !== s.id && x.t !== "nota")
      .map((x) =>
        o(
          x.id,
          a.indexOf(x) + 1 + ". " + esc((x.txt || "").slice(0, 40)),
          x.id === s.prox,
        ),
      )
      .join("");
  return `<label style="font-weight:400">${dc ? "Se SIM, vai para:" : "Depois desta etapa, segue para:"}<select onchange="setE(${i},'prox',this.value)">${o("", "Próxima da lista (padrão)", !s.prox)}${o("fim", "Nenhuma — termina este ramo", s.prox === "fim")}${tg}</select></label><label style="font-weight:400">Posição da caixa<select onchange="setE(${i},'stk',this.value)">${o("", "Normal (na sequência)", !s.stk)}${o("u", "Mesma coluna da etapa anterior, acima", s.stk === "u")}${o("d", "Mesma coluna da etapa anterior, abaixo", s.stk === "d")}</select></label>${s.t === "conn" ? "" : legendField(i)}`;
}
function verBox() {
  const i = P().info;
  return `<div class="bx"><h4>Versão e validade (canto do fluxograma)</h4><div class="rw"><label>Versão<input value="${esc(i.versao || "")}" placeholder="Ex.: 000" oninput="setI('versao',this.value)"></label><label>Validade<input type="date" value="${esc(i.revisao || "")}" onchange="setI('revisao',this.value)"></label></div></div>`;
}
function notasBox() {
  const i = P().info,
    n = (i.notas = i.notas || []);
  return `<div class="bx"><h4>Legendas gerais e siglas (opcional)</h4><p class="h">Digite o número e o texto de cada legenda diretamente na etapa correspondente. Use esta área para siglas ou notas gerais do fluxograma.</p><label style="font-weight:400">Siglas (uma por linha, ex.: AMO - Atendimento Médico Ocupacional)<textarea rows="3" oninput="setI('siglas',this.value)">${esc(i.siglas || "")}</textarea></label>${n.map((x, j) => `<div class="rw" style="align-items:flex-start"><b>(${j + 1})</b><div style="flex:1;display:flex;flex-direction:column;gap:3px"><input value="${esc(x.t)}" placeholder="Título da nota" oninput="setN(${j},'t',this.value)"><textarea rows="3" placeholder="Itens (um por linha)" oninput="setN(${j},'x',this.value)">${esc(x.x)}</textarea></div><button class="x" onclick="delN(${j})">✕</button></div>`).join("")}<button class="l" onclick="addN()">+ adicionar nota geral</button></div>`;
}
function setN(j, k, v) {
  P().info.notas[j][k] = v;
  upd();
}
function addN() {
  const i = P().info;
  (i.notas = i.notas || []).push({ t: "", x: "" });
  upd();
  pane();
}
function delN(j) {
  P().info.notas.splice(j, 1);
  upd();
  pane();
}
function wrapT(t, c) {
  const o = [];
  let l = "";
  t.split(" ").forEach((w) => {
    if ((l + " " + w).trim().length > c && l) {
      o.push(l);
      l = w;
    } else l = (l + " " + w).trim();
  });
  if (l) o.push(l);
  return o;
}
function notesLines(W) {
  const i = P().info,
    c = Math.max(40, Math.floor((W - 40) / 5.2)),
    o = [],
    sg = String(i.siglas || "")
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);
  if (sg.length)
    wrapT("Legenda: " + sg.join(" | "), c).forEach((t) => o.push({ t, b: 1 }));
  P().steps.forEach((s) => {
    const lines = String(s.legTxt || "")
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);
    if (!lines.length) return;
    o.push({
      t: `${fl(s.leg) ? "(" + fl(s.leg) + ") " : ""}${fl(s.txt) || "Legenda da etapa"}`,
      b: 1,
    });
    lines.forEach((line) =>
      wrapT((s.t === "sis" ? "🖥️ " : "• ") + line, c).forEach((text) =>
        o.push({ t: text }),
      ),
    );
  });
  (i.notas || []).forEach((x, j) => {
    const t = fl(x.t),
      b = String(x.x || "")
        .split("\n")
        .map((y) => y.trim())
        .filter(Boolean);
    if (!t && !b.length) return;
    o.push({ t: "(" + (j + 1) + ") " + t, b: 1 });
    b.forEach((y) => wrapT("• " + y, c).forEach((z) => o.push({ t: z })));
  });
  return o;
}
function notesSvg(L, y) {
  return `<g>${L.map((l, k) => `<text x="16" y="${y + 14 + k * 14}" style="fill:#3F4A52;font-size:9.5px;${l.b ? "font-weight:700" : ""}">${esc(l.t)}</text>`).join("")}</g>`;
}

function setNao(i, v) {
  const a = P().steps,
    s = a[i];
  if (v !== "+") {
    s.nao = v;
    upd();
    return;
  }
  const n = Object.assign(st0("proc", ""), {
    resp: s.resp,
    stk: "u",
    prox: "fim",
  });
  let k = i + 1;
  while (a[k] && a[k].stk) k++;
  a.splice(Math.min(k + 1, a.length - 1), 0, n);
  s.nao = n.id;
  S.sel = n.id;
  upd();
  pane();
  editNode(n.id);
}
function impFlux() {
  if (ro()) return msg("Somente leitura nesta fase.");
  $("md2").innerHTML =
    `<div class="mc" style="max-width:640px"><div class="rw"><b style="flex:1;color:var(--az)">Importar fluxograma (JSON)</b><button class="x" onclick="closeM2()">Cancelar</button></div><p class="h">Cole o JSON gerado pela IA. Isto substitui as etapas atuais deste processo.</p><textarea id="impT" rows="14" style="width:100%;font-family:monospace;font-size:11px"></textarea><button class="b" onclick="impOk()">Importar</button></div>`;
  $("md2").style.display = "flex";
}
function impOk() {
  let j;
  try {
    j = JSON.parse($("impT").value.replace(/^\s*```(json)?|```\s*$/g, ""));
  } catch (e) {
    return msg("JSON inválido: " + e.message);
  }
  const ar = Array.isArray(j) ? j : j.steps;
  if (!Array.isArray(ar) || ar.length < 2)
    return msg('Não encontrei a lista "steps".');
  const ty = T.map((x) => x[0]),
    st = (v) => (v == null ? "" : String(v)),
    p = P();
  p.steps = ar.map((x, k) => ({
    id: st(x.id) || "i" + k,
    t: ty.includes(x.t) ? x.t : "proc",
    txt: st(x.txt),
    resp: st(x.resp),
    nao: st(x.nao),
    prox: st(x.prox),
    stk: ["u", "d"].includes(x.stk) ? x.stk : "",
    sist: st(x.sist),
    docRef: st(x.docRef),
    leg: st(x.leg),
    tp: st(x.tp),
    te: st(x.te),
    rw: st(x.rw),
    vsmInclude: x.vsmInclude === true,
    attached: Array.isArray(x.attached)
      ? x.attached
          .filter((a) => FLOW_ATTACHED_TYPES.includes(a.t))
          .filter(
            (a) =>
              !(
                a.t === "conn" &&
                ["vc", "v.c.", "v c"].includes(
                  String(a.txt || "").trim().toLowerCase(),
                )
              ),
          )
          .map((a) => ({ id: st(a.id) || uid(), t: a.t, txt: st(a.txt).slice(0, 80) }))
      : [],
  }));
  if (j.siglas)
    p.info.siglas = Array.isArray(j.siglas)
      ? j.siglas.join("\n")
      : st(j.siglas);
  if (Array.isArray(j.notas))
    p.info.notas = j.notas.map((n) => ({
      t: st(n.t),
      x: Array.isArray(n.x) ? n.x.join("\n") : st(n.x),
    }));
  if (j.versao) p.info.versao = st(j.versao);
  if (/^\d{4}-\d{2}-\d{2}$/.test(st(j.validade))) p.info.revisao = j.validade;
  closeM2();
  upd();
  pane();
  msg("Fluxograma importado: " + p.steps.length + " etapas.");
}
function setE(i, k, v) {
  if (k === "legTxt" && P().steps[i].t === "sis")
    v = String(v).slice(0, 30);
  P().steps[i][k] = v;
  upd();
  if (k === "t" || k === "vsmInclude") pane();
}
function addE() {
  const a = P().steps,
    n = st0("proc", ""),
    l = a[a.length - 1];
  if (l && l.t === "term" && a.length > 1) a.splice(a.length - 1, 0, n);
  else a.push(n);
  S.sel = n.id;
  upd();
  pane();
}
function addEAfter(i) {
  const a = P().steps,
    n = st0("proc", "");
  a.splice(i + 1, 0, n);
  S.sel = n.id;
  upd();
  pane();
  rt();
  setTimeout(() => $("r_" + n.id)?.scrollIntoView({ block: "center" }), 0);
}
function delE(i) {
  P().steps.splice(i, 1);
  upd();
  pane();
}
function mv(i, d) {
  const a = P().steps,
    j = i + d;
  if (j < 0 || j >= a.length) return;
  [a[i], a[j]] = [a[j], a[i]];
  upd();
  pane();
}
function pick(id) {
  closeM();
  S.sel = id;
  S.tab = 2;
  renderMapa();
  const r = $("r_" + id);
  if (r) {
    r.scrollIntoView({ block: "center", behavior: "smooth" });
    const i = r.querySelector(".tx");
    if (i) i.focus();
  }
}
const inp = (v, f, ph, c) =>
  `<input class="${c || ""}" value="${esc(v)}" placeholder="${esc(ph || "")}" oninput="${f}">`;
const safeD = (d) => (/^data:/.test(d || "") ? d : "");
function anexoBlock(k) {
  const a = P().anexos[k] || [];
  return `<div class="bx" style="border-color:var(--vd)"><h4>📎 Anexos desta etapa</h4><label style="font-weight:400">Adicionar arquivo (PDF, imagem, planilha, documento)<input type="file" multiple onchange="addAnexo(${k},this.files);this.value=''"></label>${a.map((x, j) => `<div class="rw"><span class="h" style="flex:1;text-align:left">📎 ${esc(x.nome)}</span><a href="${safeD(x.data)}" download="${esc(x.nome)}" class="x" style="text-decoration:none;padding:4px 8px;border:1px solid var(--c3);border-radius:5px">Baixar</a><button class="x" onclick="delAnexo(${k},${j})">✕</button></div>`).join("")}<p class="h">Os anexos aparecem na aba “Anexos” da visualização à direita.</p></div>`;
}
function addAnexo(k, fs) {
  const p = P();
  [...fs].forEach((f) => {
    if (f.size > 2.5e6)
      return msg("“" + f.name + "” tem mais de 2,5 MB; reduza o arquivo.");
    const r = new FileReader();
    r.onload = () => {
      const l = (p.anexos[k] = p.anexos[k] || []);
      l.push({ nome: f.name, data: r.result });
      try {
        localStorage.setItem("sgq_p3", JSON.stringify(S.procs));
      } catch (e) {
        l.pop();
        return msg("O navegador não tem espaço para este anexo.");
      }
      upd();
      pane();
    };
    r.readAsDataURL(f);
  });
}
function delAnexo(k, j) {
  P().anexos[k].splice(j, 1);
  upd();
  pane();
}
function abrBox() {
  const i = P().info,
    ar = i.abrAreas || [],
    G = {};
  ESTR.forEach((x) => {
    if (x[4] === false && !ar.includes(x[1])) return;
    (G[x[0]] = G[x[0]] || []).push(x[1]);
  });
  return `<div class="bx"><h4>Abrangência</h4><p class="h">O processo é só de uma área ou envolve outras áreas?</p><div class="rw"><label style="flex-direction:row;align-items:center;gap:5px;font-weight:400"><input type="radio" name="abr" style="width:auto" value="nao"${i.abr === "nao" ? " checked" : ""} onchange="setAbr('nao')">Só a própria área</label><label style="flex-direction:row;align-items:center;gap:5px;font-weight:400"><input type="radio" name="abr" style="width:auto" value="sim"${i.abr === "sim" ? " checked" : ""} onchange="setAbr('sim')">Abrange outras áreas</label></div>${
    i.abr === "sim"
      ? `<p class="h">Selecione uma ou mais áreas:</p><div style="max-height:180px;overflow:auto;border:1px solid var(--c3);border-radius:5px;padding:6px">${Object.keys(
          G,
        )
          .map(
            (m) =>
              `<b style="font-size:11px;color:var(--vd)">${esc(m)}</b>${G[m].map((x) => `<label style="flex-direction:row;align-items:center;gap:6px;font-weight:400"><input type="checkbox" style="width:auto" data-a="${esc(x)}"${ar.includes(x) ? " checked" : ""} onchange="togAbr(this.dataset.a,this.checked)">${esc(x)}</label>`).join("")}`,
          )
          .join("")}</div>`
      : ""
  }</div>`;
}
function setAbr(v) {
  const i = P().info;
  i.abr = v;
  if (v === "nao") i.abrAreas = [];
  upd();
  pane();
}
function togAbr(a, c) {
  const i = P().info,
    q = new Set(i.abrAreas || []);
  c ? q.add(a) : q.delete(a);
  i.abrAreas = [...q];
  upd();
}
function spOpts(v) {
  const p = P();
  return (
    '<option value="">— sem vínculo —</option>' +
    SP.map(([k, l, d, c]) => {
      const it = p.sipoc[k].map((x, j) => [x, j]).filter((x) => fl(x[0]));
      return it.length
        ? `<optgroup label="${c} · ${l}">${it.map(([x, j]) => `<option value="${k}|${j}"${v === k + "|" + j ? " selected" : ""}>${esc(x.slice(0, 50))}</option>`).join("")}</optgroup>`
        : "";
    }).join("")
  );
}
const canVal = () => PFL === "qualidade" || PFL === "coord";
function acoesHTML(i) {
  const p = S.procs[i],
    s = p.info.status || "Rascunho",
    f = FLX[s],
    ok = f[0].split(",").includes(PFL);
  return ok
    ? f[1]
        .map(
          ([v, a]) =>
            `<button class="${v === "Rascunho" ? "x" : "b"}" onclick="mvAt(${i},'${v}','${a}')">${a}</button>`,
        )
        .join(" ")
    : `<p class="h">Fase atual: <b>${esc(s)}</b>. A próxima ação é de: ${f[0]
        .split(",")
        .map((x) => PF.find((y) => y[0] === x)[1])
        .join(" ou ")}.</p>`;
}
function mvAt(i, v, a) {
  S.cur = i;
  mvSt(v, a);
}
function pane() {
  const p = P(),
    k = S.tab,
    nx = (n, t) =>
      `<button class="b" onclick="go(${n})">Próximo: ${t} ›</button>`;
  let h = "";
  if (k === 0)
    h =
      areaTop() +
      INFO.map(
        ([n, l, ta]) =>
          `<label>${l}${ta === 1 ? `<textarea rows="3" oninput="setI('${n}',this.value)">${esc(p.info[n])}</textarea>` : `<input value="${esc(p.info[n])}" oninput="setI('${n}',this.value)">`}</label>` +
          (n === "nome"
            ? `<p class="h"><b>Responsável pelo processo:</b> ${esc(p.info.dono || UNM) || "<i>preenchido com quem estiver logado</i>"}</p>`
            : "") +
          (n === "objetivo" ? abrBox() : ""),
      ).join("") +
      verBox() +
      stSel() +
      nx(1, "SIPOC");
  if (k === 1)
    h =
      anexoBlock(1) +
      spPane() +
      '<button class="b" onclick="go(2)">Próximo: Etapas ›</button>';
  if (k === 2) {
    const a = p.steps,
      nn = (t) => ["term", "conn", "nota"].includes(t);
    h =
      '<p class="h">Clique em um símbolo do fluxograma (à direita) para ajustar a etapa ali mesmo. Em R, A, C e I escolha, na lista, as áreas que executam, aprovam, são consultadas e são informadas (pode escolher mais de uma). O campo Raia/responsável define a raia do fluxograma. Em “SIPOC desta etapa” marque se a etapa aparece no SIPOC e informe fornecedor, entradas, saídas e clientes. O caminho “Sim” segue para a próxima etapa da lista; a decisão pede para onde vai o “Não”.</p>' +
      a
        .map(
          (s, i) =>
            `<div class="et${S.sel === s.id ? " hl" : ""}" id="r_${s.id}"><div class="rw"><b>${i + 1}</b><select onchange="setE(${i},'t',this.value)">${flowTypeOptions(s.t)}</select><button class="l" onclick="openSubElementMenu(${i})" title="Adicionar subetapa ou elemento acoplado">+ Adicionar Subetapa</button><button class="x" onclick="mv(${i},-1)" title="Subir">↑</button><button class="x" onclick="mv(${i},1)" title="Descer">↓</button><button class="x" onclick="delE(${i})" title="Excluir">✕</button></div>${s.attached && s.attached.length ? s.attached.map((a,j)=>`<div class="rw" style="align-items:flex-end;border:1px solid var(--c3);border-radius:8px;padding:8px"><label style="flex:1">Tipo da subetapa<select onchange="setAttached(${i},${j},'t',this.value);pane()">${attachedTypeOptions(a.t)}</select></label><label style="flex:2">Texto da subetapa<input value="${esc(a.txt || "")}" maxlength="${a.t === "sis" ? 30 : 80}" oninput="setAttached(${i},${j},'txt',this.value)"></label><button type="button" class="x" onclick="removeAttachedElement(${i},${j})" title="Remover subetapa">×</button></div>`).join("") : ""}${inp(s.txt, `setE(${i},'txt',this.value)`, s.t === "conn" ? "Letra ou número (ex.: A)" : "Descrição da etapa", "tx")}<button type="button" class="l" onclick="addEAfter(${i})">+ Adicionar Etapa</button>${nn(s.t) ? "" : laneIn(i, s.resp)}${flowValueFields(i, s)}${nn(s.t) ? "" : `${spBlock(i, s)}`}${
              nn(s.t)
                ? ""
                : `<div class="rw" style="flex-wrap:wrap">${[
                    ["R", "R: executa"],
                    ["A", "A: aprova"],
                    ["C", "C: consulta"],
                    ["I", "I: informa"],
                  ]
                    .map(([q, l]) => raciSel(i, q, l, s[q]))
                    .join("")}</div>`
            }${
              s.t === "dec"
                ? `<label>Se NÃO, vai para:<select onchange="setNao(${i},this.value)"><option value="">— escolha —</option><option value="fim"${s.nao === "fim" ? " selected" : ""}>Nenhuma — termina este ramo</option><option value="+">+ Criar caixa nova que termina aqui</option>${a
                    .filter((o) => o.id !== s.id && o.t !== "nota")
                    .map(
                      (o) =>
                        `<option value="${o.id}"${o.id === s.nao ? " selected" : ""}>${a.indexOf(o) + 1}. ${esc((o.txt || "").slice(0, 40))}</option>`,
                    )
                    .join("")}</select></label>`
                : ""
            }${nextSel(i)}</div>`,
        )
        .join("") +
      notasBox() +
      '<button class="l" onclick="impFlux()">⬇ Importar fluxograma (JSON)</button><button class="l" onclick="addE()">+ adicionar etapa</button><button class="b" onclick="go(3)">Próximo: FMEA / 5W2H ›</button>';
  }
  if (k === 6) {
    h =
      '<p class="h">Conferência do processo. A Qualidade define a área; depois de validar tudo, use os botões da fase para seguir no fluxo.</p>' +
      areaBox() +
      '<button class="b" onclick="doV()">Validar tudo</button>';
    if (S.rep)
      h +=
        '<ul class="rp">' +
        S.rep
          .map(
            (r) =>
              `<li class="${r.ok ? "" : "no"}">${r.ok ? "✔" : "✖"} ${esc(r.m)}</li>`,
          )
          .join("") +
        "</ul>";
    h += `<div class="bx"><h4>Fase atual: ${esc(p.info.status)}</h4>${acoesHTML(S.cur)}</div>`;
    if (p.ok)
      h += `<div class="bx"><h4>Guardar na planilha Google</h4><p class="h">Copie cada bloco e cole na aba de mesmo nome, na primeira linha vazia (sem cabeçalho).</p>${["proc", "sipoc", "etapas", "raci", "fmea", "5w2h", "kpi", "evolucao"].map((t) => `<button class="g" onclick="cp('${t}')">Copiar tb_${t === "proc" ? "processos" : t === "kpi" ? "indicadores" : t}</button>`).join("")}<p class="h">Colunas — tb_processos: número, processo, área/setor, abrangência (Sim/Não), outras áreas, responsável, escopo início, escopo término, objetivo, status. tb_sipoc: número, tipo (S/I/P/O/C), ordem, item. tb_etapas: número, ordem, símbolo, descrição, responsável, se_não_ordem, vínculo no SIPOC. tb_fmea: número, ordem, nº da etapa, falha potencial, causa, efeito, S, O, D, NPR, ações recomendadas. tb_5w2h: número, ordem, nº do risco, o que, por quê, quem, onde, quando, como, quanto, principal resultado, projeto. tb_raci: número, nº da etapa, R, A, C, I. tb_indicadores: número, ordem, nome, meta, unidade, frequência, tipo, ficha técnica. tb_evolucao: número, data, perfil, usuário, ação, fase resultante, versão.</p><label>Endereço da planilha<input id="su" value="${esc(sheet())}" placeholder="https://docs.google.com/spreadsheets/..." oninput="try{localStorage.setItem('sgq_u',this.value)}catch(e){}"></label><button class="b" onclick="ab()">Abrir planilha Google</button></div>`;
  }
  if (k > 2 && k < 5) h = anexoBlock(k) + paneX(k);
  $("pn").innerHTML =
    (k >= 5
      ? h
      : `<fieldset class="fs"${ro() ? " disabled" : ""}>${h}</fieldset>`) +
    (ro() && k < 5
      ? `<p class="h"><b>Somente leitura:</b> com o perfil ${PFN()} e a fase ${esc(p.info.status)}, este conteúdo não pode ser editado.</p>`
      : "");
  $("pn").querySelectorAll("[data-leg-step]").forEach((input) => {
    const description = input.closest(".et").querySelector(".tx");
    if (description) description.insertAdjacentElement("afterend", input);
  });
}
const sheet = () => {
  try {
    return localStorage.getItem("sgq_u") || "";
  } catch (e) {
    return "";
  }
};
function ab() {
  const u = fl($("su").value);
  if (/^https:\/\/docs\.google\.com\/spreadsheets\//.test(u))
    window.open(u, "_blank", "noopener");
  else
    msg(
      "Cole o endereço completo da planilha (começa com https://docs.google.com/spreadsheets/).",
    );
}
const cl = (v) => String(v == null ? "" : v).replace(/[\t\r\n]+/g, " ");
function tsv(k) {
  const p = P(),
    i = p.info,
    c = i.codigo,
    r = [];
  if (k === "proc")
    r.push([
      c,
      i.nome,
      i.area,
      i.abr === "sim" ? "Sim" : i.abr === "nao" ? "Não" : "",
      (i.abrAreas || []).join("; "),
      i.dono,
      i.escopoIni,
      i.escopoFim,
      i.objetivo,
      i.status,
    ]);
  if (k === "sipoc")
    SP.forEach((s) =>
      spData(p)[s[0]].forEach((it, n) => r.push([c, s[3], n + 1, it.t])),
    );
  if (k === "etapas") {
    const f = flow(),
      spl = (v) => {
        if (!v) return "";
        const [kk, jj] = v.split("|");
        return (p.sipoc[kk] || [])[+jj] || "";
      };
    f.forEach((s, n) => {
      const t = f.findIndex((o) => o.id === s.nao);
      r.push([
        c,
        n + 1,
        TN(s.t),
        s.txt,
        s.resp,
        t >= 0 ? t + 1 : "",
        spl(s.sp),
      ]);
    });
  }
  if (k === "5w2h")
    p.w2.forEach((q, n) =>
      r.push([
        c,
        n + 1,
        riskNo(q.f),
        q.o,
        q.pq,
        q.quem,
        q.onde,
        q.quando,
        q.como,
        q.quanto,
        q.res,
        q.proj,
      ]),
    );
  if (k === "fmea") {
    const f = flow();
    p.fmea.forEach((q, n) =>
      r.push([
        c,
        n + 1,
        f.findIndex((s) => s.id === q.e) + 1,
        q.falha,
        q.causa,
        q.efeito,
        q.S,
        q.O,
        q.D,
        q.S * q.O * q.D,
        q.acoes,
      ]),
    );
  }
  if (k === "raci")
    flow()
      .filter((s) => !["term", "conn", "nota"].includes(s.t))
      .forEach((s, n) => r.push([c, n + 1, s.R, s.A, s.C, s.I]));
  if (k === "kpi")
    p.kpi.forEach((q, n) =>
      r.push([c, n + 1, q.nome, q.meta, q.un, q.freq, q.tipo, q.ficha]),
    );
  if (k === "evolucao")
    p.log.forEach((q) =>
      r.push([
        c,
        q.data,
        (PF.find((x) => x[0] === q.pf) || [0, q.pf])[1],
        q.nome,
        q.acao,
        q.st,
        q.v,
      ]),
    );
  return r.map((x) => x.map(cl).join("\t")).join("\n");
}
const TN = (t) => (T.find((x) => x[0] === t) || [0, t])[1];
function cp(k) {
  const t = tsv(k),
    ok = () =>
      msg(
        "Copiado! Cole na aba tb_" +
          (k === "proc" ? "processos" : k) +
          " da planilha.",
      );
  const fb = () => {
    const a = document.createElement("textarea");
    a.value = t;
    document.body.appendChild(a);
    a.select();
    try {
      document.execCommand("copy");
      ok();
    } catch (e) {
      msg("Não foi possível copiar automaticamente.");
    }
    a.remove();
  };
  try {
    navigator.clipboard.writeText(t).then(ok, fb);
  } catch (e) {
    fb();
  }
}
function vld() {
  const p = P(),
    R = [],
    ck = (o, m) => R.push({ ok: !!o, m });
  let m = INFO.filter((i) => REQ.includes(i[0]) && !fl(p.info[i[0]])).map(
    (i) => i[1],
  );
  ck(
    !m.length,
    m.length
      ? "Processo: falta " + m.join(", ")
      : "Processo: campos obrigatórios preenchidos",
  );
  const ab =
    p.info.abr === "sim"
      ? (p.info.abrAreas || []).length > 0
      : p.info.abr === "nao";
  ck(
    ab,
    ab
      ? "Abrangência definida"
      : "Abrangência: informe se o processo abrange outras áreas e quais",
  );
  m = SP.filter((s) => !spData(p)[s[0]].length).map((s) => s[1]);
  ck(
    !m.length,
    m.length
      ? "SIPOC: falta preencher " + m.join(", ")
      : "SIPOC: as 5 colunas têm itens",
  );
  const f = flow(),
    w = f.filter((s) => s.t !== "term");
  ck(
    w.length >= 2,
    "Etapas: ao menos 2 etapas de trabalho (" + w.length + " cadastradas)",
  );
  ck(
    f.length > 1 && f[0].t === "term" && f[f.length - 1].t === "term",
    "Fluxo: começa e termina com Início / Fim",
  );
  const sd = P()
    .steps.map((s, i) => [s, i + 1])
    .filter((x) => !fl(x[0].txt))
    .map((x) => x[1]);
  ck(
    !sd.length,
    sd.length
      ? "Etapas sem descrição: nº " + sd.join(", ")
      : "Todas as etapas têm descrição",
  );
  const sr = P()
    .steps.map((s, i) => [s, i + 1])
    .filter((x) => !["term", "conn", "nota"].includes(x[0].t) && !fl(x[0].resp))
    .map((x) => x[1]);
  ck(
    !sr.length,
    sr.length
      ? "Etapas sem responsável: nº " + sr.join(", ")
      : "Todas as etapas têm responsável",
  );
  const dc = P()
    .steps.map((s, i) => [s, i + 1])
    .filter(
      (x) =>
        x[0].t === "dec" &&
        ((x[0].nao !== "fim" && !f.some((o) => o.id === x[0].nao)) ||
          x[0].nao === x[0].id ||
          f[f.length - 1].id === x[0].id),
    )
    .map((x) => x[1]);
  ck(
    !dc.length,
    dc.length
      ? "Decisões sem caminho “Não” válido (ou sem etapa seguinte): nº " +
          dc.join(", ")
      : "Decisões com caminhos “Sim” e “Não”",
  );
  const cn = {};
  P()
    .steps.filter((s) => s.t === "conn" && fl(s.txt))
    .forEach((s) => {
      cn[fl(s.txt)] = (cn[fl(s.txt)] || 0) + 1;
    });
  const co = Object.keys(cn).filter((k) => cn[k] < 2);
  ck(
    !co.length,
    co.length
      ? "Conectores sem par: " + co.join(", ")
      : "Conectores: todos com par (ou sem conectores)",
  );
  const fm = P().fmea,
    bd = fm
      .map((r, i) => [r, i + 1])
      .filter(
        (x) =>
          !(
            f.some((s) => s.id === x[0].e) &&
            fl(x[0].falha) &&
            fl(x[0].efeito) &&
            ["S", "O", "D"].every((k) => x[0][k] >= 1 && x[0][k] <= 10)
          ),
      )
      .map((x) => x[1]);
  ck(
    !bd.length,
    bd.length
      ? "FMEA: linhas incompletas ou inválidas (S, O, D de 1 a 10): nº " +
          bd.join(", ")
      : fm.length
        ? "FMEA: " + fm.length + " linha(s) completa(s)"
        : "FMEA: nenhuma linha (opcional)",
  );
  const hb = P().hist.filter((r) => !r.ini || (r.fim && r.fim < r.ini)).length,
    kb = P().kpi.filter((r) => !fl(r.nome) || !fl(r.meta)).length;
  ck(1, "Evolução: registrada automaticamente, com a data do dia");
  ck(
    !kb,
    kb
      ? "Indicadores: indicador sem nome ou meta"
      : P().kpi.length
        ? "Indicadores: " + P().kpi.length + " indicador(es) completo(s)"
        : "Indicadores: nenhum indicador (opcional)",
  );
  ck(
    1,
    fl(p.info.area)
      ? "Área definida pela Qualidade: " + p.info.area
      : "Área: a Qualidade vai definir (não bloqueia quem cadastra)",
  );
  return R;
}
function doV() {
  S.rep = vld();
  const ok = S.rep.every((r) => r.ok);
  P().ok = ok;
  save();
  tabs();
  pane();
  msg(
    ok
      ? "Processo validado! Já pode guardar na planilha."
      : "Há itens a ajustar antes de validar.",
  );
}
const wrap = (t, n) => {
  const L = [];
  let c = "";
  String(t)
    .split(/\s+/)
    .forEach((w) => {
      if ((c + " " + w).trim().length > n && c) {
        L.push(c);
        c = w;
      } else c = (c + " " + w).trim();
    });
  if (c) L.push(c);
  return L;
};
function shp(t, x, y, w, h) {
  const c = x + w / 2,
    m = y + h / 2,
    r = x + w,
    b = y + h,
    R = `<rect x="${x}" y="${y}" width="${w}" height="${h}"`;
  switch (t) {
    case "term":
      return R + ` rx="${h / 2}"/>`;
    case "dec":
      return `<polygon points="${c},${y} ${r},${m} ${c},${b} ${x},${m}"/>`;
    case "io":
      return `<polygon points="${x + 16},${y} ${r},${y} ${r - 16},${b} ${x},${b}"/>`;
    case "man":
      return `<polygon points="${x + 30},${y} ${r},${y} ${r - 30},${b} ${x},${b}"/>`;
    case "conn":
      return `<circle cx="${c}" cy="${m}" r="${h / 2}"/>`;
    case "doc":
      return `<path d="M${x} ${y}H${r}V${b - 14}L${r - 16} ${b}H${x}Z"/><path d="M${r - 16} ${b}V${b - 14}H${r}"/>`;
    case "docs":
      return `<rect x="${x + 8}" y="${y - 8}" width="${w}" height="${h - 14}"/><path d="M${x} ${y}H${r}V${b - 14}L${r - 16} ${b}H${x}Z"/><path d="M${r - 16} ${b}V${b - 14}H${r}"/>`;
    case "db":
      return `<path d="M${x} ${y + 9}V${b - 9}A${w / 2} 9 0 0 0 ${r} ${b - 9}V${y + 9}"/><ellipse cx="${c}" cy="${y + 9}" rx="${w / 2}" ry="9"/>`;
    case "arm":
      return `<rect x="${x}" y="${y + 4}" width="${w}" height="${h - 4}" rx="2"/><path d="M${x} ${y + 4}H${r}" fill="none" stroke="#0077C8"/><path d="M${x + w * 0.18} ${y + 4}V${y}M${r - w * 0.18} ${y + 4}V${y}" fill="none" stroke="#0077C8"/><path d="M${c} ${y + 12}V${b - 8}" fill="none" stroke="#0077C8"/>`;
    case "sis":
      if (h < 28)
        return `<rect x="${x}" y="${y + 1}" width="${w}" height="${h - 2}" rx="4"/><path d="M${x + 5} ${m}H${r - 5}"/>`;
      return (
        R.replace('height="' + h + '"', 'height="' + (h - 8) + '"') +
        ` rx="8"/><rect x="${x + 8}" y="${y + 8}" width="${w - 16}" height="${h - 24}" fill="none" stroke="#0077C8"/><path d="M${c} ${b - 8}V${b - 2}M${c - 22} ${b - 2}H${c + 22}"/>`
      );
    case "sub":
      return `<path d="M${x} ${y + 9}V${b - 9}A${w / 2} 9 0 0 0 ${r} ${b - 9}V${y + 9}"/><ellipse cx="${c}" cy="${y + 9}" rx="${w / 2}" ry="9"/>`;
    case "prep":
      return `<polygon points="${x + 18},${y} ${r - 18},${y} ${r},${m} ${r - 18},${b} ${x + 18},${b} ${x},${m}"/>`;
    case "atr":
      return `<path d="M${x + 22} ${y}H${r}V${b}H${x + 22}Q${x - 8} ${m} ${x + 22} ${y}Z"/>`;
    case "par":
      return `<path d="M${c} ${y}V${b}"/><path d="M${c} ${y + h * 0.3}H${r}" fill="none" stroke="#0077C8" marker-end="url(#ar)"/><path d="M${c} ${y + h * 0.7}H${r}" fill="none" stroke="#0077C8" marker-end="url(#ar)"/>`;
    case "nota":
      return (
        R +
        `/><rect x="${r - 18}" y="${y}" width="18" height="18" fill="#41B6E6" fill-opacity=".35"/>`
      );
    default:
      return R + ' rx="3"/>';
  }
}
const LOGO =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAL4AAADBCAYAAABxAAqJAAAKeElEQVR4nO3de4gbxx0H8N/M6h5+23eSUhwaB+y61PRFA6WFPiiOSf9si3GxdOfWkWTTQjEpSd34j4b+Fdx/WpeAMZJ8wSeJxG4a6D9N3KSkhSbQF6XFBJzSltDiWI+7+Ikvp53pH/YdPp1Wt5J2ZnZ3vh8wmNXuzO/uvhrNPrRLBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQH8x0AWEw/v1XPrx+ZOTdQbadO7lX6+9w4vjrUmX7un8eUxKmCzBJdYggvKwM/tYnL17gjrPfdB1gjnXBxygPRETcdAE6IfSwxJrgb3vyN3Oma4DwsCb4zOHbTNcA4WFF8DHFgU5WBB+gU+yDv/Wpi++ZrgHCJ/bB59x5wHQNED6xDz5ANwg+WAnBBysh+GAl667VAT0mi9XvMEnHucN2DLJ9PZdRenk0gg9D2XbmzJaRxKb3TdfRLwQf+pYqzr7BuPNl03UMA8EHXyZL1a85jL1suo6gIPjQU7JUucMZHzNdR9AQfOgqXa65FOOjfgg+rJAsVm5zzteZrkO12L6joT8uyeuJ3VfJhtATYcQHIkrsvkoJos2m69AJI77lEruvmi7BCIz4lmIPNRrOuEiZrsMUBN9C90Z5a0NPhKmOdWyd2nRC8C0SldALIVuq+0DwLRGV0BMRNQvZpOo+EHwLRCn0uiD4MRe10AspFnT0g+DHWNRCT0TUzE+N6+gHwY8pZ9d7bdM19GtRiC/o6kvDcXxp9AkbUr6m+PaBun++3665hpDuzQRnGzUUExhJJOYLU3/Q1Z/yP5rp+1aq/rhvXw7f/aqiNsURJBeauayWKc4STHViJnKhd+kJ3aEnwiUL8bLx1jwRReZ26KrvpNALgh8jie03Qx96KeXPG/nsMdN1IPgx4ey6Iol4aB7VKSX9t/Hqyw/ThQuu6Vq6QfBjgnHzoRckn23msidM1+EHgh8Dpndo6+8urKMfH75jtIg+IfgwMNdt720dObT2iYUQQvAjztRob/KITBBwHB/6IqV4O+qhJ0LwI83ZdXVRZ3+LRN9s5Kf26OxTFUx1IoxxGtHVV1u6j83npy/q6k81jPiwJuHK1+diFHoiBD+ydO7UNo9kH9XWmSYIPvQUhx3ZbhB88FTPZWKbj9j+YHHGH2z8T1NXRr9LoRKCH0F8g3hQdR9xneIsQfDBSgg+rBL30Z4IwY8eKWI779YJwY8YtmP+tuka4gDBjxhnvL1BZfv15m0rnoyC4MNKx/M3TJegg/KL1OZO7jW6o6T6vj66f750uYY5fgAw4oOVEHywEoIPVkLwwUoIPlgJwQcrIfhgJQQfrITgg5UQfFhhy9nZz5iuQQcEP2KEcF9T2f6YdP6isv2wQPAjplmY3me6hjhA8GG1n85sNV2Cagg+rJLePDZvugbVEHzwEuvv3SL4ESRInlTdR7pcE6r7MAnBj6BmLvtDHf1MFGe/paMfExB88JTgzvOma1AFwY8oV9AtHf3E9auOCH5EtQqZjbr6imP4EXzwJVWuXjddQ5AQ/AgTkk7r6osR2zRZrmqZXumA4EdYM5/5rs7+HGLr4zLtQfCH8MHi4sdM1yClaOvuMw7hj/XZOSK1N5QyfbOsJaaCKEm0G7kpbU9eDBJGfBgYI55Il2syVZr9lela+hWKEUslVSN+WEb7JWGZfkTl3vp4wPMApJChu3pRSnGNMb7FdB33vwFdSa+28pmvmqzHSyTencNQMeKHbbRfEpZRPwiqPzkwx+9TWENPRMTm2trO5kYdgu+XFDLMoSciuvrUodicYFINwffBvXN929xP9kXidxWVnUvTsHPbQ9hHeC/1XIbFab6vQuyDH9XwDqst2/sTLPEL03WEVSQ+vqF/c/lDL0mSVjzPahAIfow1clkrnmA4CAQ/5rCz2x2CbwGEfzUE3xII/0oIvkXquQwjIXCYkxB869QLU1xKcdl0HaYh+BZq5Kc+Wr/pGr+S0yTM+ywX1jO8uDoTlKrnMsyV9DfTdeiGER+WhWn0x4gP2tRzGVZvJ7aarkMHBB9WOnrgWj2XYW3pPma6FJUw1YGeNj93btf4usQ7uvtVPdVB8ME3nfsACD6EUqpYEYxzZflB8CH8zpwZSSc2fRBkkwj+sGZmxofa/vDhOwFVYp9Tp8aS65PTjOQ+YvRpQbTdYdzXnSAQ/CENOy/FVY3xhMOZYCUEH6yE4IOVYn97kW4wbwcrg6/KRLH2NOdiWzM39QM/608Wq0cZo080b4kTdGw6VA9XS5Uq3ybJdpLDf914/OCbQbWbLFZ/5Ar38vzRQy8E1eYgYj/ydTuqM8iI79VOslSZ5YxPeW3X2ddEsfKNBOcv+V3fTw3eVfe3jZ8jYPVNiQQdOOD2089a7Zr4BMYcfwjpck32Cv3SOkv/T5Yrd3qFfnn9U7Na74ez5fTMw34P+6ZvtNvpYkX4arf4/CN+2k2Xa3Jz8cUJP20GBcHXIF2uyclS9QInPuZr/Y3ONdU13W9sdOzffW3Aua97c47x0T/7bXKcu62tpcqOvuoYAoKvicPY/n7W13VBmFc/UogTCwtyQkhxpNvrKqYno4z/J+g2vVi5c5sqVatrrdPIZ7N+2nJJ3m7lshvua/v3jLEv9tpmRWhOnRpLb0yF6rKIjlAX7/1bfpMMEvrObbzecOlyTeqY81sZfMZYxsdqawZfSnmllc9uv39ZI5/9Uqp47jDjibPdtln1Rz12bKFOFInbeg8SSCHoX81CZme3tpKl6lucsc8FU11/MNUZQqMj9MvLC4dmui13OfuKV1uukI3OZelS7ZnBqxtcslj9ZVBtdQv98mv57Oe7LZ8szb4SVP9eEHyNWocPvuH5WiH7QOcyyeig0oKIyBXyZ53LOGdfT5drMl2uSXrm/Oigbfv5hOi2jsMc5V97RPDDo8tUR65T3WmrkH2i1+vph9oLy2+CGLFyjo9LFlaq5zIsVaxdY5x6nj8YZuc2bDDiAxERNQqZLfVchkkp3l5r3TiM/gg+rNDIT+2p5zKsnsswKeRfvdaLevgRfPDUKGQfqecyTEg50E62nzdHqlx5v3OZkOLSIP31A8GPECFkq3NZr3B1e80V8h/99tvMZwe+kjI1c/5Dni+ePz/KiK+6a3MzP/XxQfvzC8GPkGYhm+y2vFvAvd4QrUL2k93WVTV1YaJ9JV2q/rNzeapc/V36RntBRZ9+WHlUJ44GDe792y3932XuZ1uPT/9p2LaXMbbTbxu6jhgh+BEzzFPL/V4v40jnj+lyra+2guBK9+9Bt+kFU50ICuIisUHbISISruvnWqe+SEHvtPLTnwq6XS8Y8SOqnsuwdLEiaI3b+EmSi41c1vOyg3vhZ+lyzdeXS/p5s9w9MVa9xDjbs8Z6nLqeuVYn8mfg4K5kqfYsk3KauGRS8nPNfObpQdqZKFcfdUi+yIgvfyNKCvm9RiH7XK/t1vqK46bTZz8yNjp2iRMbudum+0KjMK38WiQvCD4EIqjvNuuCOT5YCcEHKyH4YCUEH6yE4IOVEHwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAICI+z+wWD3Cvjfu2wAAAABJRU5ErkJggg==",
  dt = (v) => (v ? String(v).split("-").reverse().join("/") : "");
const LHT = 11.5,
  CWD = 5.3,
  NCH = {
    term: 20,
    dec: 18,
    io: 24,
    man: 24,
    doc: 24,
    docs: 24,
    db: 18,
    sis: 24,
    sub: 24,
    prep: 24,
    atr: 24,
    par: 16,
  };
const NMIN = {
  term: [72, 26],
  dec: [104, 60],
  io: [110, 40],
  man: [110, 40],
  doc: [100, 46],
  docs: [104, 50],
  db: [80, 50],
  sis: [104, 54],
  sub: [100, 40],
  prep: [100, 40],
  atr: [100, 40],
  par: [110, 50],
};
function nfit(s) {
  const d = s.t;
  if (d === "conn") return { w: 30, h: 30, L: [fl(s.txt).slice(0, 2) || "•"] };
  let L = wrap(
    (fl(s.txt) || "(sem descrição)") +
      (fl(s.leg) ? " (" + fl(s.leg) + ")" : ""),
    NCH[d] || 26,
  );
  if (L.length > 6) {
    L = L.slice(0, 6);
    L[5] = L[5].slice(0, -1) + "…";
  }
  const lw = Math.max(...L.map((x) => x.length)) * CWD,
    th = L.length * LHT;
  let w, h;
  switch (d) {
    case "term":
      w = lw + 38;
      h = th + 16;
      break;
    case "dec":
      w = lw * 1.9 + 20;
      h = th * 1.9 + 18;
      break;
    case "io":
    case "man":
      w = lw + 56;
      h = th + 18;
      break;
    case "doc":
      w = lw + 30;
      h = th + 30;
      break;
    case "docs":
      w = lw + 34;
      h = th + 34;
      break;
    case "db":
      w = lw + 28;
      h = th + 36;
      break;
    case "sis":
      w = lw + 30;
      h = th + 32;
      break;
    case "sub":
      w = lw + 44;
      h = th + 18;
      break;
    case "prep":
      w = lw + 56;
      h = th + 18;
      break;
    case "atr":
      w = lw + 52;
      h = th + 18;
      break;
    case "par":
      w = lw * 2 + 40;
      h = th + 26;
      break;
    default:
      w = lw + 30;
      h = th + 20;
  }
  const mn = NMIN[d] || [100, 40];
  return {
    w: Math.round(Math.max(w, mn[0])),
    h: Math.round(Math.max(h, mn[1])),
    L,
  };
}
function tx(n) {
  const d = n.s.t,
    cx = n.x + n.w / 2,
    cy = n.y + n.h / 2,
    col = d === "term" ? "#fff" : "#004F71",
    c = d === "par" ? n.x + n.w * 0.25 : cx,
    L = n.L,
    off =
      d === "db" ? 5 : d === "sis" ? -3 : d === "doc" || d === "docs" ? -4 : 0,
    y0 = cy + off - ((L.length - 1) * LHT) / 2 + 3.5;
  return `<text text-anchor="middle" style="fill:${col}">${L.map((l, i) => `<tspan x="${c}" y="${y0 + i * LHT}">${esc(l)}</tspan>`).join("")}</text>`;
}
function gOn() {
  const status = P().info.status;
  return (
    S.qd === 1 ||
    (S.qd !== 0 && (status === "Rascunho" || status === "Em revisão"))
  );
}
function setOri(value) {
  if (value !== "l" && value !== "p") return;
  P().info.ori = value;
  save();
  rt();
}
function pairOn(step) {
  if (step.t !== "conn" || !S.sel) return false;
  const selected = P().steps.find((item) => item.id === S.sel);
  return !!(
    selected &&
    selected.t === "conn" &&
    fl(selected.txt) &&
    fl(selected.txt) === fl(step.txt)
  );
}
function connInfo(step) {
  const text = fl(step.txt);
  if (!text) return "";
  const count = P().steps.filter(
    (item) => item.t === "conn" && fl(item.txt) === text,
  ).length;
  return count > 1
    ? `<p class="h">✓ Par encontrado: ${count} conectores “${esc(text)}” (destacados no desenho).</p>`
    : `<p class="h" style="color:var(--vm)">⚠ Conector sem par: não há outro conector “${esc(text)}”.</p>`;
}
function svg(big) {
  const p = P(),
    i = p.info,
    f = flow();
  if (!f.length)
    return '<p class="h">Adicione etapas para ver o fluxograma.</p>';
  const ori = i.ori === "p" ? "p" : "l",
    LB = 30,
    LX = 30,
    TP = 62,
    GAP = (a, b) => Math.max(34, Math.round((0.45 * (a + b)) / 2));
  const ln = [];
  f.forEach((s, k) => {
    let r = fl(s.resp);
    if (!r && (s.t === "term" || s.t === "conn")) {
      const q = k ? ln[k - 1] : f[1] ? fl(f[1].resp) : "";
      r = q && q !== "Sem raia" ? q : "";
    }
    ln.push(r || "Sem raia");
  });
  const LN = [...new Set(ln)];
  const N = f.map((s, k) => {
    const z = nfit(s);
    return {
      s,
      k,
      li: LN.indexOf(ln[k]),
      w: z.w,
      h: z.h,
      L: z.L,
      e: ori === "l" ? z.w : z.h,
      c: ori === "l" ? z.h : z.w,
    };
  });
  const NT = [];
  let last = 0;
  p.steps.forEach((s) => {
    if (s.t === "nota") {
      if (N[last]) NT.push({ s, q: last });
    } else {
      const q = N.findIndex((o) => o.s === s);
      if (q >= 0) last = q;
    }
  });
  const ex = LN.map((_, j) => {
    const hn = NT.some((x) => N[x.q].li === j),
      hd = N.some((n) => n.li === j && (fl(n.s.sist) || fl(n.s.docRef)));
    return ori === "l" ? (hn ? 24 : 0) + (hd ? 60 : 0) : hn || hd ? 118 : 0;
  });
  N.forEach((n) => {
    n.off = 0;
    n.gh = 0;
  });
  for (let k = 0; k < N.length; k++) {
    const b = N[k];
    if (b.s.stk && k > 0) continue;
    const g = [b];
    for (let q = k + 1; q < N.length && N[q].s.stk && N[q].li === b.li; q++)
      g.push(N[q]);
    if (g.length > 1) {
      const sq = [
          ...g.slice(1).filter((x) => x.s.stk === "u"),
          b,
          ...g.slice(1).filter((x) => x.s.stk !== "u"),
        ],
        tt = sq.reduce((a, x) => a + x.c, 0) + 16 * (sq.length - 1);
      let y = -tt / 2;
      sq.forEach((x) => {
        x.off = y + x.c / 2;
        y += x.c + 16;
      });
      b.gh = tt;
    }
  }
  let LT = LN.map(
    (_, j) =>
      Math.max(
        ori === "l" ? 76 : 110,
        Math.max(0, ...N.filter((n) => n.li === j).map((n) => n.gh || n.c)) +
          62,
      ) + ex[j],
  );
  if (ori === "p") {
    const sm = LT.reduce((a, b) => a + b, 0);
    if (sm < 520) LT = LT.map((t) => t + (520 - sm) / LT.length);
  }
  LT = LT.map(Math.round);
  const ls = [];
  let ac = 0;
  LT.forEach((t) => {
    ls.push(ac);
    ac += t;
  });
  let m = 0,
    pe = null;
  N.forEach((n, k) => {
    if (n.s.stk && k > 0) {
      n.m = N[k - 1].m;
      return;
    }
    m = pe === null ? 20 + n.e / 2 : m + pe / 2 + GAP(pe, n.e) + n.e / 2;
    pe = n.e;
    n.m = Math.round(m);
  });
  const M = N[N.length - 1].m + N[N.length - 1].e / 2 + 30;
  const pt = (a, c) => (ori === "l" ? [LX + a, TP + c] : [c, TP + LB + a]);
  const W = Math.round(ori === "l" ? Math.max(LX + M, 760) : ac),
    LGH = lgH(W),
    NL = notesLines(W),
    NH = NL.length ? NL.length * 14 + 14 : 0,
    H = Math.round(ori === "l" ? TP + ac + 4 : TP + LB + M + 4) + LGH + NH;
  N.forEach((n) => {
    n.cc = ls[n.li] + (LT[n.li] - ex[n.li]) / 2 + (n.off || 0);
    const q = pt(n.m, n.cc);
    n.cx = q[0];
    n.cy = q[1];
    n.x = n.cx - n.w / 2;
    n.y = n.cy - n.h / 2;
  });
  const B = ["#0077C8", "ab"],
    G = ["#7A9A01", "ag"],
    Rd = ["#CE0037", "ar"],
    pa = (pts, c) =>
      `<path d="M${pts.map((q) => q.join(" ")).join("L")}" stroke="${c[0]}" marker-end="url(#${c[1]})"/>`;
  let e = "";
  const CP = {};
  f.forEach((x) => {
    if (x.t === "conn" && fl(x.txt))
      (CP[fl(x.txt)] = CP[fl(x.txt)] || []).push(x.id);
  });
  const cO = (x) =>
      x.t === "conn" &&
      fl(x.txt) &&
      CP[fl(x.txt)].length > 1 &&
      CP[fl(x.txt)][0] === x.id,
    cD = (x) =>
      x.t === "conn" &&
      fl(x.txt) &&
      CP[fl(x.txt)].length > 1 &&
      CP[fl(x.txt)][0] !== x.id;
  const LH = (j) =>
      Math.max(...N.filter((q) => q.li === j).map((q) => q.c / 2), 20),
    TKS = {},
    TK = (q, a, b) => {
      const lo = Math.min(a, b) - 6,
        hi = Math.max(a, b) + 6,
        A = (TKS[q] = TKS[q] || []);
      let i = 0;
      while (A[i] && A[i].some(([x, y]) => lo < y && hi > x)) i++;
      (A[i] = A[i] || []).push([lo, hi]);
      return i;
    },
    RQ = [],
    rj = (n, t, c, lb) => {
      RQ.push([n, t, c, lb]);
    },
    rj2 = (n, t, c, lb) => {
      const dn = t.li > n.li || (t.li === n.li && t.cc >= n.cc),
        cs = n.c / 2,
        ct = t.c / 2;
      let pts;
      if (t.li === n.li && t.m > n.m && Math.abs(t.cc - n.cc) > 2) {
        pts = [
          pt(n.m, n.cc + (t.cc < n.cc ? -cs : cs)),
          pt(n.m, t.cc),
          pt(t.m - t.e / 2, t.cc),
        ];
      } else if (t.li === n.li) {
        const y =
          n.cc +
          Math.max(LH(n.li), LH(t.li)) +
          14 +
          TK(n.li + "s", n.m, t.m) * 8;
        pts = [pt(n.m, n.cc + cs), pt(n.m, y), pt(t.m, y), pt(t.m, t.cc + ct)];
      } else if (dn) {
        const y = t.cc - LH(t.li) - 12 - TK(t.li + "u", n.m, t.m) * 8;
        pts = [pt(n.m, n.cc + cs), pt(n.m, y), pt(t.m, y), pt(t.m, t.cc - ct)];
      } else {
        const y = t.cc + LH(t.li) + 12 + TK(t.li + "d", n.m, t.m) * 8;
        pts = [pt(n.m, n.cc - cs), pt(n.m, y), pt(t.m, y), pt(t.m, t.cc + ct)];
      }
      const q = pt(n.m, n.cc + (dn ? cs : -cs));
      e +=
        pa(pts, c) +
        `<text class="lb" style="fill:${lb[1]}" x="${ori === "l" ? q[0] + 4 : q[0] + (dn ? 4 : -24)}" y="${ori === "l" ? (dn ? q[1] + 11 : q[1] - 4) : q[1] + 4}">${lb[0]}</text>`;
    };
  N.forEach((n, k) => {
    const dc = n.s.t === "dec",
      px = n.s.prox;
    let kb = k + 1;
    while (N[kb] && N[kb].s.stk) kb++;
    let b = N[kb];
    if (b && cD(b.s)) {
      kb++;
      while (N[kb] && N[kb].s.stk) kb++;
      b = N[kb];
    }
    let tg = null;
    if (
      px === "fim" ||
      cO(n.s) ||
      (n.s.t === "term" && k > 0) ||
      (n.s.stk && !px)
    )
      tg = false;
    else if (px) {
      const o = N.find((q) => q.s.id === px && q !== n);
      if (o) tg = o;
    }
    if (tg === null && b) tg = b;
    if (tg) {
      if (tg === b) {
        const a1 = n.m + n.e / 2,
          a2 = tg.m - tg.e / 2,
          mid = (a1 + a2) / 2;
        e += pa(
          Math.abs(n.cc - tg.cc) < 2
            ? [pt(a1, n.cc), pt(a2, tg.cc)]
            : [pt(a1, n.cc), pt(mid, n.cc), pt(mid, tg.cc), pt(a2, tg.cc)],
          dc ? G : B,
        );
        if (dc) {
          const q = pt(a1, n.cc);
          e += `<text class="lb" style="fill:#7A9A01" x="${q[0] + (ori === "l" ? 3 : 6)}" y="${q[1] + (ori === "l" ? -4 : 12)}">Sim</text>`;
        }
      } else rj(n, tg, dc ? G : B, dc ? ["Sim", "#7A9A01"] : ["", "none"]);
    }
    if (dc && n.s.nao && n.s.nao !== "fim") {
      const t = N.find((q) => q.s.id === n.s.nao && q !== n);
      if (t) rj(n, t, Rd, ["Não", "#CE0037"]);
    }
  });
  RQ.sort(
    (a, b) => Math.abs(a[1].m - a[0].m) - Math.abs(b[1].m - b[0].m),
  ).forEach((r) => rj2(...r));
  let nt = "";
  NT.forEach(({ s, q }) => {
    const n = N[q],
      w = ori === "l" ? 100 : 108;
    let x, y;
    if (ori === "l") {
      x = Math.max(LX + 2, n.cx - w / 2);
      y = TP + ls[n.li] + LT[n.li] - 24;
    } else {
      x = n.x + n.w + 8;
      y = n.cy - 10;
    }
    nt += `<g class="nd" onclick="editNode('${s.id}')" fill="#F4DA40" stroke="#5B6770" stroke-width="1"><title>${esc(s.txt)}</title><rect x="${x}" y="${y}" width="${w}" height="20"/><text x="${x + w / 2}" y="${y + 13}" text-anchor="middle" style="font-size:8.5px;fill:#004F71">${esc((s.txt || "Anotação").slice(0, 22))}</text></g>`;
  });
  const g = N.map((n) => {
    const on = S.sel === n.s.id || pairOn(n.s);
    return `<g class="nd" ${n.s.t === "term" ? "" : 'data-sid="' + n.s.id + '"'} onclick="editNode('${n.s.id}')" fill="${n.s.t === "term" ? "#0077C8" : "#E8F4FB"}" stroke="${on ? "#004F71" : "#0077C8"}" stroke-width="${on ? 3 : 1.3}"><title>${esc(TN(n.s.t))} — clique para ajustar</title>${shp(n.s.t, n.x, n.y, n.w, n.h)}${tx(n)}</g>`;
  }).join("");
  const nm = fl(i.nome) || "Nome do processo",
    sub = [
      fl(i.codigo) && "Nº " + i.codigo,
      fl(i.area),
      fl(i.dono) && "Resp.: " + i.dono,
      mA(i.dataReg || tdy()),
    ]
      .filter(Boolean)
      .join(" | "),
    tc = Math.max(20, Math.floor((W - 330) / 9.5)),
    sc = Math.max(30, Math.floor((W - 330) / 5.8)),
    vx = W - 170;
  const hd = `<g class="nd" onclick="editTitle()"><rect x="0" y="0" width="${W}" height="${TP - 2}" fill="#fff" fill-opacity="0" stroke="none"/><image href="${LOGO}" x="8" y="6" width="48" height="49"/><text x="${W / 2}" y="26" text-anchor="middle" style="fill:#3F4A52;font-size:17px;font-weight:700">${esc(nm.slice(0, tc))}</text><line x1="${W * 0.2}" y1="34" x2="${W * 0.8 - 90}" y2="34" stroke="#A2AAAD" stroke-width=".8"/><text x="${W / 2 - 45}" y="50" text-anchor="middle" style="fill:#5B6770;font-size:11px">${esc(sub.slice(0, sc))}</text><text x="${vx}" y="30" style="fill:#5B6770;font-size:9px;font-weight:700">Versão:</text><line x1="${vx + 34}" y1="32" x2="${W - 10}" y2="32" stroke="#A2AAAD" stroke-width=".8"/><text x="${vx + 38}" y="29" style="fill:#3F4A52;font-size:9px">${esc(fl(i.versao) || "")}</text><text x="${vx}" y="48" style="fill:#5B6770;font-size:9px;font-weight:700">Validade:</text><line x1="${vx + 42}" y1="50" x2="${W - 10}" y2="50" stroke="#A2AAAD" stroke-width=".8"/><text x="${vx + 46}" y="47" style="fill:#3F4A52;font-size:9px">${mA(i.revisao)}</text></g>`;
  const lanes = LN.map((l, j) =>
    ori === "l"
      ? `<rect x="0" y="${TP + ls[j]}" width="${W}" height="${LT[j]}" fill="none" stroke="#5B6770" stroke-width="1.2"/><g class="nd" data-n="${esc(l)}" onclick="editLane(this.dataset.n)"><rect x="0" y="${TP + ls[j]}" width="${LX}" height="${LT[j]}" fill="#0077C8"/><text transform="translate(${LX / 2 + 3} ${TP + ls[j] + LT[j] / 2}) rotate(-90)" text-anchor="middle" style="fill:#fff;font-size:10px;font-weight:700">${esc(l.slice(0, Math.max(10, Math.floor(LT[j] / 5.6))))}</text></g>`
      : `<rect x="${ls[j]}" y="${TP}" width="${LT[j]}" height="${H - TP - LGH - NH}" fill="none" stroke="#5B6770" stroke-width="1.2"/><g class="nd" data-n="${esc(l)}" onclick="editLane(this.dataset.n)"><rect x="${ls[j]}" y="${TP}" width="${LT[j]}" height="${LB}" fill="#0077C8"/><text x="${ls[j] + LT[j] / 2}" y="${TP + LB / 2 + 3}" text-anchor="middle" style="fill:#fff;font-size:10px;font-weight:700">${esc(l.slice(0, Math.max(8, Math.floor(LT[j] / 6))))}</text></g>`,
  ).join("");
  const xt = extrasSvg(N, ori),
    LGS =
      (NH ? notesSvg(NL, H - LGH - NH) : "") + (LGH ? legSvg(W, H - LGH) : ""),
    LAY = {
      o: ori,
      LX,
      TP,
      LB,
      lanes: LN.map((l, j) => {
        const a = ori === "l" ? TP + ls[j] : ls[j];
        return { n: l, a, b: a + LT[j] };
      }),
      nodes: N.map((n) => ({ id: n.s.id, m: n.m })),
    };
  const mk = ([c, id]) =>
    `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="${c}" stroke="none"/></marker>`;
  const zst = big
    ? `width:${S.z * 100}%;height:auto;max-height:${ori === "l" && S.z === 1 ? "82vh" : "none"}`
    : ori === "l"
      ? "width:100%;height:auto;max-height:calc(100vh - 250px)"
      : `width:100%;max-width:${Math.round(W * 1.25)}px;height:auto;display:block;margin:0 auto`;
  return `<svg data-lay="${esc(JSON.stringify(LAY))}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fluxograma com raias" style="${zst}"><defs>${[B, G, Rd].map(mk).join("")}<pattern id="qd" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#D5DCE0" stroke-width=".6"/></pattern></defs><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" fill="#fff" stroke="#A2AAAD"/>${!gOn() ? "" : `<rect class="gridbg" x="0" y="0" width="${W}" height="${H}" fill="url(#qd)" pointer-events="none"/>`}${hd}${lanes}<g fill="none" stroke-width="1.5">${e}</g>${g}${nt}${xt}${LGS}</svg>`;
}
function editNode(id) {
  const a = P().steps,
    i = a.findIndex((s) => s.id === id);
  if (i < 0) return;
  S.sel = id;
  const s = a[i],
    nn = ["term", "conn", "nota"].includes(s.t),
    ro_ = ro();
  $("md2").innerHTML =
    `<div class="mc" style="max-width:580px"><div class="rw"><b style="flex:1;color:var(--az)">Etapa ${i + 1} — ajuste rápido</b><button class="b" onclick="closeM2()">Concluir</button></div>${ro_ ? '<p class="h"><b>Somente leitura</b> para o seu perfil nesta fase.</p>' : ""}<fieldset class="fs"${ro_ ? " disabled" : ""}><label>Tipo de símbolo<select onchange="setE(${i},'t',this.value);pane();editNode('${id}')">${flowTypeOptions(s.t)}</select></label>${s.t === "conn" ? connInfo(s) : ""}<label>${s.t === "conn" ? "Letra ou número" : "Descrição"}<textarea rows="3" oninput="setE(${i},'txt',this.value)">${esc(s.txt)}</textarea></label>${
      nn
        ? ""
        : `<label>Raia / responsável${laneIn(i, s.resp)}</label><label style="font-weight:400">Sistema / base de dados (opcional)<input value="${esc(s.sist || "")}" placeholder="Ex.: SoulMV" oninput="setE(${i},'sist',this.value)"></label><label style="font-weight:400">Documento relacionado (opcional)<input value="${esc(s.docRef || "")}" placeholder="Ex.: ROT – Corrigir Lançamentos" oninput="setE(${i},'docRef',this.value)"></label>${spBlock(i, s)}<div class="rw" style="flex-wrap:wrap">${[
            ["R", "R: executa"],
            ["A", "A: aprova"],
            ["C", "C: consulta"],
            ["I", "I: informa"],
          ]
            .map(([q, l]) => raciSel(i, q, l, s[q]))
            .join("")}</div>`
    }${
      s.t === "dec"
        ? `<label>Se NÃO, vai para:<select onchange="setNao(${i},this.value)"><option value="">— escolha —</option><option value="fim"${s.nao === "fim" ? " selected" : ""}>Nenhuma — termina este ramo</option><option value="+">+ Criar caixa nova que termina aqui</option>${a
            .filter((o) => o.id !== s.id && o.t !== "nota")
            .map(
              (o) =>
                `<option value="${o.id}"${o.id === s.nao ? " selected" : ""}>${a.indexOf(o) + 1}. ${esc((o.txt || "").slice(0, 40))}</option>`,
            )
            .join("")}</select></label>`
        : ""
    }${nextSel(i)}<div class="rw"><button class="x" onclick="mv(${i},-1);editNode('${id}')">↑ Subir</button><button class="x" onclick="mv(${i},1);editNode('${id}')">↓ Descer</button><button class="x" style="margin-left:auto" onclick="delE(${i});closeM2()">✕ Excluir etapa</button></div></fieldset></div>`;
  $("md2").style.display = "flex";
}
function editLane(nm) {
  $("md2").innerHTML =
    `<div class="mc" style="max-width:420px"><div class="rw"><b style="flex:1;color:var(--az)">Raia: ${esc(nm)}</b><button class="x" onclick="closeM2()">Cancelar</button></div><fieldset class="fs"${ro() ? " disabled" : ""}><label>Novo nome da raia<input id="lnN" value="${esc(nm === "Sem raia" ? "" : nm)}"></label><p class="h">Muda o responsável de todas as etapas desta raia.</p><button class="b" data-o="${esc(nm)}" onclick="renLane(this.dataset.o)">Aplicar</button></fieldset></div>`;
  $("md2").style.display = "flex";
}
function renLane(old) {
  const nv = fl($("lnN").value);
  if (!nv) return msg("Informe o nome da raia.");
  P().steps.forEach((s) => {
    if (["term", "conn", "nota"].includes(s.t)) return;
    if (old === "Sem raia" ? !fl(s.resp) : fl(s.resp) === old) s.resp = nv;
  });
  upd();
  pane();
  closeM2();
}
function editTitle() {
  const p = P();
  $("md2").innerHTML =
    `<div class="mc" style="max-width:480px"><div class="rw"><b style="flex:1;color:var(--az)">Título do fluxograma</b><button class="b" onclick="closeM2()">Concluir</button></div><fieldset class="fs"${ro() ? " disabled" : ""}><label>Número do Processo<input value="${esc(p.info.codigo)}" oninput="setI('codigo',this.value)"></label><label>Processo<input value="${esc(p.info.nome)}" oninput="setI('nome',this.value)"></label></fieldset></div>`;
  $("md2").style.display = "flex";
}

const ST = [
    "Rascunho",
    "Em revisão",
    "Em validação",
    "Em aprovação",
    "Aprovado",
  ],
  CL = {
    Rascunho: "#A2AAAD",
    "Em revisão": "#41B6E6",
    "Em validação": "#F1C400",
    "Em aprovação": "#009CA6",
    Aprovado: "#7A9A01",
  },
  tdy = () => {
    const d = new Date();
    return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  };
const RT = [
  "Fluxograma",
  "SIPOC",
  "FMEA / 5W2H",
  "RACI",
  "Anexos",
  "Indicadores",
  "Fluxo de Valor",
  "Análise de Pareto",
];
const fop = (v) =>
  '<option value="">—</option>' +
  flow()
    .filter((s) => !["term", "conn", "nota"].includes(s.t))
    .map(
      (s) =>
        `<option value="${s.id}"${s.id === v ? " selected" : ""}>${flow().indexOf(s) + 1}. ${esc((s.txt || "").slice(0, 28))}</option>`,
    )
    .join("");
const rpn = (r) => +r.S * +r.O * +r.D || "—",
  chg = () => {
    const p = P();
    p.ok = false;
    logE();
    save();
    S.rep = null;
    tabs();
    rt();
  };
function setF(i, k, v) {
  P().fmea[i][k] = v;
  const x = $("rpn" + i);
  if (x) x.textContent = rpn(P().fmea[i]);
  chg();
}
function addF() {
  P().fmea.push({
    id: uid(),
    e: "",
    falha: "",
    causa: "",
    efeito: "",
    S: "",
    O: "",
    D: "",
    acoes: "",
    ishi: {},
  });
  upd();
  pane();
}
function delF(i) {
  P().fmea.splice(i, 1);
  upd();
  pane();
}
function setK(i, k, v) {
  P().kpi[i][k] = v;
  chg();
  syncParetoIndicators();
}
function addK() {
  P().kpi.push({
    id: uid(),
    nome: "",
    meta: "",
    un: "",
    freq: "Mensal",
    tipo: "Eficácia",
    ficha: "",
  });
  upd();
  pane();
  syncParetoIndicators();
}
function delK(i) {
  P().kpi.splice(i, 1);
  upd();
  pane();
  syncParetoIndicators();
}
function setH(i, k, v) {
  P().hist[i][k] = v;
  chg();
}
function addH() {
  P().hist.push({
    id: uid(),
    fase: "Rascunho",
    versao: P().info.versao,
    ini: tdy(),
    fim: "",
    resp: "",
  });
  upd();
  pane();
}
function delH(i) {
  P().hist.splice(i, 1);
  upd();
  pane();
}
function setSt(v) {
  const p = P(),
    i = p.info;
  if (v === i.status) return;
  const o = p.hist.filter((r) => !r.fim).pop();
  if (o) o.fim = tdy();
  p.hist.push({
    id: uid(),
    fase: v,
    versao: i.versao,
    ini: tdy(),
    fim: "",
    resp: i.dono,
  });
  i.status = v;
  upd();
}
const stSel = () =>
  `<p class="h"><b>Fase:</b> ${esc(P().info.status)}. A fase muda pelos botões de envio e aprovação; o histórico registra as movimentações.</p>`;
const W2 = [
  ["o", "O que?"],
  ["pq", "Por quê?"],
  ["quem", "Quem?"],
  ["onde", "Onde?"],
  ["quando", "Quando?", "date"],
  ["como", "Como?"],
  ["quanto", "Quanto?"],
  ["res", "Principal resultado"],
  ["proj", "Projeto"],
];
const riskNo = (f) => {
  const n = P().fmea.findIndex((r) => r.id === f);
  return n >= 0 ? n + 1 : "—";
};
function addW(f) {
  const r = P().fmea.find((q) => q.id === f) || {};
  P().w2.push({
    id: uid(),
    f: f || "",
    o: r.acoes || "",
    pq: "",
    quem: "",
    onde: "",
    quando: "",
    como: "",
    quanto: "",
    res: "",
    proj: "",
  });
  upd();
  pane();
}
function delW(j) {
  P().w2.splice(j, 1);
  upd();
  pane();
}
function setW(j, k, v) {
  P().w2[j][k] = v;
  chg();
}
function paneX(k) {
  const p = P(),
    nx = (n, t) =>
      `<button class="b" onclick="go(${n})">Próximo: ${t} ›</button>`;
  if (k === 3) {
    const w2c = (r, j) =>
      `<div class="et"><div class="rw"><select onchange="setW(${j},'f',this.value)"><option value="">Risco relacionado (opcional)</option>${p.fmea.map((q, n) => `<option value="${q.id}"${q.id === r.f ? " selected" : ""}>${n + 1}. ${esc((q.falha || "").slice(0, 40))}</option>`).join("")}</select><button class="x" onclick="delW(${j})">✕</button></div>${[
        ["o", "O que?"],
        ["pq", "Por quê?"],
        ["quem", "Quem?"],
        ["onde", "Onde?"],
      ]
        .map(
          ([q, l]) =>
            `<label>${l}<input value="${esc(r[q])}" oninput="setW(${j},'${q}',this.value)"></label>`,
        )
        .join(
          "",
        )}<div class="rw"><label>Quando?<input type="date" value="${esc(r.quando)}" oninput="setW(${j},'quando',this.value)"></label><label>Quanto?<input value="${esc(r.quanto)}" oninput="setW(${j},'quanto',this.value)"></label></div><label>Como?<input value="${esc(r.como)}" oninput="setW(${j},'como',this.value)"></label><div class="rw"><label>Principal resultado<input value="${esc(r.res)}" oninput="setW(${j},'res',this.value)"></label><label>Projeto<input value="${esc(r.proj)}" oninput="setW(${j},'proj',this.value)"></label></div></div>`;
    return (
      '<p class="h">Segue o modelo “Controles Internos – Mapeamento de Processos”. Cada risco liga-se a uma etapa. NPR = Severidade × Ocorrência × Detecção (notas de 1 a 10). Use “Investigar” para a espinha de peixe e, depois, registre a melhoria no 5W2H.</p>' +
      p.fmea
        .map(
          (r, i) =>
            `<div class="et"><div class="rw"><select onchange="setF(${i},'e',this.value)">${fop(r.e)}</select><b>NPR <span id="rpn${i}">${rpn(r)}</span></b><button class="x" onclick="delF(${i})">✕</button></div>${inp(r.falha, `setF(${i},'falha',this.value)`, "Falha potencial")}<div class="rw">${inp(r.causa, `setF(${i},'causa',this.value)`, "Causa")}<button type="button" class="l" style="white-space:nowrap" onclick="openIshi(${i})">🐟 Investigar</button></div>${inp(r.efeito, `setF(${i},'efeito',this.value)`, "Efeito")}<div class="rw">${[
              ["S", "Severidade"],
              ["O", "Ocorrência"],
              ["D", "Detecção"],
            ]
              .map(
                ([q, l]) =>
                  `<label>${l}<input type="number" min="1" max="10" value="${esc(r[q])}" oninput="setF(${i},'${q}',this.value)"></label>`,
              )
              .join(
                "",
              )}</div>${inp(r.acoes, `setF(${i},'acoes',this.value)`, "Ações recomendadas")}<button class="l" onclick="addW('${r.id}')">＋ 5W2H desta ação</button></div>`,
        )
        .join("") +
      '<button class="l" onclick="addF()">+ adicionar risco</button><h3>5W2H de melhoria do processo</h3><p class="h">Plano de ação: o que, por quê, quem, onde, quando, como e quanto.</p>' +
      p.w2.map(w2c).join("") +
      '<button class="l" onclick="addW()">+ adicionar 5W2H</button>' +
      nx(4, "Indicadores")
    );
  }
  if (k === 4)
    return (
      '<p class="h">Indicadores para acompanhar o processo: nome, métrica (meta/unidade/frequência), tipo e ficha técnica.</p>' +
      p.kpi
        .map(
          (r, i) =>
            `<div class="et"><div class="rw">${inp(r.nome, `setK(${i},'nome',this.value)`, "Nome do indicador")}<button class="x" onclick="delK(${i})">✕</button></div><div class="rw">${inp(r.meta, `setK(${i},'meta',this.value)`, "Meta (ex.: ≥ 95)")}${inp(r.un, `setK(${i},'un',this.value)`, "Unidade")}<select onchange="setK(${i},'freq',this.value)">${["Diário", "Semanal", "Mensal"].map((f) => `<option${f === r.freq ? " selected" : ""}>${f}</option>`).join("")}</select></div><select onchange="setK(${i},'tipo',this.value)">${["Eficiência", "Eficácia", "Qualidade", "Produtividade", "Segurança"].map((t) => `<option${t === r.tipo ? " selected" : ""}>${t}</option>`).join("")}</select><textarea rows="2" placeholder="Ficha técnica (fórmula, fonte de dados, responsável pela apuração)" oninput="setK(${i},'ficha',this.value)">${esc(r.ficha)}</textarea></div>`,
        )
        .join("") +
      '<button class="l" onclick="addK()">+ adicionar indicador</button>' +
      (PFL === "usuario" || PFL === "qualidade"
        ? `<div class="bx"><h4>Concluir o cadastro</h4><p class="h">Ao enviar, o sistema confere o cadastro e registra a data do dia na Evolução.</p>${acoesHTML(S.cur)}</div>`
        : "") +
      (canVal() ? nx(6, "Validação") : "")
    );
  return "";
}
const PF = [
    ["usuario", "Usuário da área"],
    ["assessor", "Assessor"],
    ["qualidade", "Qualidade"],
    ["coord", "Coordenação"],
    ["dir", "Diretoria"],
  ],
  PFN = () => (PF.find((x) => x[0] === PFL) || [0, ""])[1];
const HOST_ORIGEM =
  ""; /* origem do site hospedeiro (ex.: 'https://intranet.exemplo.br'); vazio = aceita qualquer origem durante os testes */
const PFV = PF.map((x) => x[0]),
  QS = (() => {
    try {
      return new URLSearchParams(location.search);
    } catch (e) {
      return new URLSearchParams("");
    }
  })();
let PFL = "usuario",
  UNM = (QS.get("nome") || "").slice(0, 80),
  USA = (QS.get("area") || "").slice(0, 80);
const isQ = () => PFL === "qualidade";
let ro = () => {
  const s = P().info.status;
  return PFL === "usuario"
    ? s !== "Rascunho"
    : PFL === "assessor"
      ? s !== "Em revisão"
      : PFL === "qualidade"
        ? s === "Aprovado"
        : true;
};
function logE() {
  const p = P(),
    t = tdy(),
    l = p.log[p.log.length - 1];
  if (
    l &&
    l.data === t &&
    l.pf === PFL &&
    l.nome === UNM &&
    l.acao === "Cadastro / edição"
  )
    return;
  p.log.push({
    id: uid(),
    data: t,
    pf: PFL,
    nome: UNM,
    acao: "Cadastro / edição",
    st: p.info.status,
    v: p.info.versao,
  });
}
function setUsuario(o) {
  o = o || {};
  if (PFV.includes(o.perfil)) PFL = o.perfil;
  if (typeof o.nome === "string") UNM = o.nome.slice(0, 80);
  if (typeof o.area === "string") USA = o.area.slice(0, 80);
  S.areaEd = null;
  S.areaDel = null;
  route();
}

  /* ===== PIQ - melhorias funcionais integradas ===== */
  const PIQ_STAGES = [
    "Elaboração",
    "Acesso",
    "Qualidade",
    "Coordenação",
    "Publicação",
  ];

  function piqNow() {
    return new Date().toISOString();
  }

  function piqStatusClass(status) {
    return "piq-status-" + String(status || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[^\w]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function piqDateTime(value) {
    if (!value) return "";
    const d = new Date(value);
    return isNaN(d.getTime()) ? "" : d.toLocaleString("pt-BR");
  }

  function piqEnsureData(p) {
    if (!p || typeof p !== "object") return;
    p.subprocessos = Array.isArray(p.subprocessos) ? p.subprocessos : [];
    p.aprovacoes = Array.isArray(p.aprovacoes) ? p.aprovacoes : [];
    p.audit = Array.isArray(p.audit) ? p.audit : [];
    p.aprovacoes = PIQ_STAGES.map((nome, i) => {
      const old = p.aprovacoes[i] || {};
      return Object.assign(
        {
          nome,
          status: "Pendente",
          responsavel: "",
          data: "",
          observacao: "",
        },
        old,
        { nome },
      );
    });

    if (p.info.status === "Aprovado") {
      p.aprovacoes.forEach((e) => {
        if (e.status !== "Reprovado") e.status = "Aprovado";
      });
    } else if (!p.aprovacoes.some((e) => e.status !== "Pendente")) {
      p.aprovacoes[0].status = "Em análise";
    }
  }

  S.procs.forEach(piqEnsureData);

  function piqAudit(p, acao, descricao, anterior, atual, etapa) {
    piqEnsureData(p);
    p.audit.push({
      id: uid(),
      data: piqNow(),
      usuario: UNM || PFN(),
      perfil: PFL,
      acao,
      processo: p.info.codigo || p.info.nome || "Sem identificação",
      etapa: etapa || "",
      descricao: descricao || "",
      anterior: anterior == null ? "" : String(anterior),
      atual: atual == null ? "" : String(atual),
    });
    p.log = Array.isArray(p.log) ? p.log : [];
    p.log.push({
      id: uid(),
      data: tdy(),
      pf: PFL,
      nome: UNM || PFN(),
      acao,
      st: p.info.status,
      v: p.info.versao,
    });
    save();
  }

  function piqStageAllowed(i) {
    if (PFL === "dir") return true;
    if (i === 0) return PFL === "usuario" || PFL === "qualidade";
    if (i === 1) return PFL === "qualidade" || PFL === "assessor";
    if (i === 2) return PFL === "qualidade";
    if (i === 3) return PFL === "coord";
    return PFL === "dir" || PFL === "qualidade";
  }

  function piqCurrentStage(p) {
    piqEnsureData(p);
    const i = p.aprovacoes.findIndex((e) => e.status !== "Aprovado");
    return i < 0 ? p.aprovacoes.length - 1 : i;
  }

  function piqSetStageStatus(i, idx, status) {
    const p = S.procs[i];
    if (!p) return;
    piqEnsureData(p);
    const stage = p.aprovacoes[idx];
    if (!stage) return;
    if (!piqStageAllowed(idx))
      return msg("Seu perfil não pode executar esta etapa.");
    if (idx > 0 && p.aprovacoes[idx - 1].status !== "Aprovado")
      return msg("A etapa anterior precisa ser aprovada antes desta.");
    if (idx === 0 && p.info.status === "Aprovado")
      return msg("A versão aprovada está bloqueada para novas alterações.");

    const anterior = stage.status;
    if (status === "Aprovado") {
      stage.status = "Aprovado";
      stage.responsavel = UNM || PFN();
      stage.data = piqNow();

      if (idx < PIQ_STAGES.length - 1) {
        p.aprovacoes[idx + 1].status = "Em análise";
        const next = p.aprovacoes[idx + 1];
        next.responsavel = "";
        next.data = "";
        if (idx === 0) {
          p.info.status = "Em revisão";
          p.info.revEt = "assessor";
        } else if (idx === 1) {
          p.info.status = "Em revisão";
          p.info.revEt = "qualidade";
        } else if (idx === 2) p.info.status = "Em validação";
        else if (idx === 3) p.info.status = "Em aprovação";
      } else {
        p.info.status = "Aprovado";
        p.info.publicacao = tdy();
        pqSnap(p, "Publicação da versão final");
      }
    } else {
      stage.status = "Reprovado";
      stage.responsavel = UNM || PFN();
      stage.data = piqNow();
      p.info.status = "Rascunho";
      p.ok = false;
      p.aprovacoes.forEach((e, k) => {
        if (k > idx) {
          e.status = "Pendente";
          e.responsavel = "";
          e.data = "";
        }
      });
    }
    piqAudit(
      p,
      status === "Aprovado" ? "Etapa aprovada" : "Etapa reprovada",
      stage.nome + ": " + status,
      anterior,
      status,
      stage.nome,
    );
    save();
    route();
    msg(stage.nome + ": " + status + ".");
  }

  function piqStageStrip(p, i) {
    piqEnsureData(p);
    const current = piqCurrentStage(p);
    return `<div class="piq-stage-grid">${p.aprovacoes
      .map((e, k) => {
        const status = e.status || "Pendente";
        const canAct =
          k === current &&
          status === "Em análise" &&
          piqStageAllowed(k) &&
          p.info.status !== "Aprovado";
        return `<div class="piq-stage"><b>${k + 1}. ${esc(e.nome)}</b><span class="piq-status ${piqStatusClass(status)}">${esc(status)}</span><small>${e.responsavel ? esc(e.responsavel) : "Responsável não definido"}<br>${e.data ? dt(e.data.slice(0, 10)) : ""}</small>${canAct ? `<div class="rw" style="margin-top:7px"><button class="b" onclick="piqSetStageStatus(${i},${k},'Aprovado')">Aprovar</button><button class="x" onclick="piqSetStageStatus(${i},${k},'Reprovado')">Reprovar</button></div>` : ""}</div>`;
      })
      .join("")}</div>`;
  }

  function piqSaveContinue() {
    if (S.vv) return msg("Versão anterior: somente leitura.");
    save();
    piqAudit(P(), "Salvar alterações", "Alterações preservadas sem finalizar o processo.", P().info.status, P().info.status, "Elaboração");
    save();
    msg("Alterações salvas. Você pode continuar editando.");
  }

  /* Menu lateral com identidade do usuário e quatro módulos principais */
  side = function () {
    const n = pqPend().length;
    const modules = [
      ["painel", "📊", "Processos"],
      ["mapa", "🔄", "Mapeamento"],
      ["aprov", "✅", "Aprovações"],
      ["areas", "🏢", "Áreas"],
    ];
    $("sideItems").innerHTML = modules
      .map(
        ([k, ic, l]) =>
          `<button class="${S.mod === k ? "on" : ""}" aria-current="${S.mod === k ? "page" : "false"}" onclick="setMod('${k}')"><span class="ic">${navIcon(k)}</span><span>${l}${k === "aprov" && n ? ` <b class="pqbd">${n}</b>` : ""}</span></button>`,
      )
      .join("");
  };

  /* Salvar e continuar e vínculo com subprocessos na aba Processo */
  const _piqPane = pane;
  pane = function () {
    _piqPane();
    if (!$("pn")) return;
    if (S.tab === 0) {
      const p = P();
      piqEnsureData(p);
      const options = S.procs
        .map((x, i) => [x, i])
        .filter(([x, i]) => i !== S.cur)
        .map(
          ([x, i]) =>
            `<option value="${i}">${esc(x.info.codigo || "—")} - ${esc(x.info.nome || "(sem nome)")}</option>`,
        )
        .join("");
      const links = p.subprocessos
        .map((sp) => {
          const i = S.procs.findIndex((x) => x.info.codigo === sp.codigo);
          return `<div class="piq-subprocesso"><span><b>${esc(sp.codigo || "—")}</b> ${esc(sp.nome || "(sem nome)")}<br><small>${esc(sp.status || "Situação não informada")}</small></span>${i >= 0 ? `<button class="l" onclick="sw(${i})">Abrir</button>` : ""}<button class="x" onclick="piqRemoveSubprocesso('${esc(sp.codigo)}')">Remover</button></div>`;
        })
        .join("");
      $("pn").insertAdjacentHTML(
        "beforeend",
        `<div class="bx"><h4>Subprocessos vinculados</h4>${links || '<p class="h">Nenhum subprocesso vinculado.</p>'}${ro() ? "" : `<div class="rw"><label style="flex:1">Processo<select id="piqSubSel"><option value="">Selecione...</option>${options}</select></label><button class="b" onclick="piqAddSubprocesso()">Vincular</button></div>`}</div>`,
      );
    }
    if (!S.vv && P().info.status !== "Aprovado")
      $("pn").insertAdjacentHTML(
        "beforeend",
        '<div class="rw" style="margin-top:10px"><button class="g" onclick="piqSaveContinue()">Salvar e continuar editando</button></div>',
      );
  };

  function piqAddSubprocesso() {
    if (ro()) return msg("Somente leitura nesta fase.");
    const i = Number($("piqSubSel").value);
    if (!Number.isInteger(i) || i < 0) return msg("Selecione um subprocesso.");
    const p = P(),
      target = S.procs[i];
    if (!target || i === S.cur) return msg("Selecione outro processo.");
    if (p.subprocessos.some((x) => x.codigo === target.info.codigo))
      return msg("Este subprocesso já está vinculado.");
    const sp = {
      codigo: target.info.codigo || "",
      nome: target.info.nome || "",
      status: target.info.status || "Rascunho",
    };
    p.subprocessos.push(sp);
    piqAudit(p, "Subprocesso vinculado", "Vínculo criado.", "", sp.codigo, "Subprocessos");
    save();
    renderMapa();
  }

  function piqRemoveSubprocesso(codigo) {
    if (ro()) return msg("Somente leitura nesta fase.");
    const p = P();
    const old = p.subprocessos.find((x) => x.codigo === codigo);
    p.subprocessos = p.subprocessos.filter((x) => x.codigo !== codigo);
    piqAudit(p, "Subprocesso removido", "Vínculo removido.", codigo, "", "Subprocessos");
    save();
    renderMapa();
  }

  /* Bloqueio integral após aprovação */
  ro = function () {
    if (S.vv) return true;
    if (P().info.status === "Aprovado") return true;
    const s = P().info.status;
    return PFL === "usuario"
      ? s !== "Rascunho"
      : PFL === "assessor"
        ? s !== "Em revisão"
        : PFL === "qualidade"
          ? s === "Aprovado"
          : true;
  };

  /* Histórico completo e somente leitura */
  const _piqEvoPane = evoPane;
  evoPane = function () {
    const h = _piqEvoPane();
    const p = P();
    piqEnsureData(p);
    const rows = (p.audit || [])
      .slice()
      .reverse()
      .map(
        (r) =>
          `<tr><td>${piqDateTime(r.data)}</td><td>${esc(r.usuario || "—")}<br><small>${esc(r.perfil || "")}</small></td><td>${esc(r.acao)}</td><td>${esc(r.processo)}</td><td>${esc(r.etapa || "—")}</td><td>${esc(r.descricao || "—")}</td><td>${esc(r.anterior || "—")} → ${esc(r.atual || "—")}</td></tr>`,
      )
      .join("");
    return h + `<div class="bx"><h4>Histórico de auditoria</h4><div style="overflow-x:auto">${rows ? `<table class="piq-audit"><tr><th>Data/hora</th><th>Usuário</th><th>Ação</th><th>Processo</th><th>Etapa</th><th>Descrição</th><th>Situação</th></tr>${rows}</table>` : '<p class="h">Nenhuma movimentação registrada.</p>'}</div><p class="h">Os registros de auditoria são somente leitura para os usuários.</p></div>`;
  };

  /* Processos: área, lista, grade e Gantt com dados reais */
  S.piqView = "grade";
  S.piqArea = "";
  S.piqGantt = false;

  function piqGantt() {
    const filtered = arguments[0] || S.procs.map((p, i) => [p, i]);
    const rows = filtered
      .map(([p, i]) => {
        const hist = (p.hist || [])
          .filter((h) => h.ini)
          .sort((a, b) => a.ini.localeCompare(b.ini));
        const start = hist[0] ? hist[0].ini : null;
        const end =
          p.info.status === "Aprovado"
            ? hist.filter((h) => h.fim).map((h) => h.fim).pop() ||
              p.info.publicacao ||
              tdy()
            : p.info.revisao || tdy();
        if (!start) return "";
        const startMs = new Date(start + "T12:00:00").getTime();
        const endMs = new Date(end + "T12:00:00").getTime();
        const span = Math.max(1, endMs - startMs);
        const today = new Date(tdy() + "T12:00:00").getTime();
        let progress = endMs > startMs ? Math.max(0, Math.min(100, ((today - startMs) / span) * 100)) : 100;
        if (p.info.status === "Aprovado") progress = 100;
        const cls =
          p.info.status === "Aprovado"
            ? "concluido"
            : endMs < today
              ? "atrasado"
              : "";
        const left = 0;
        const width = Math.max(8, progress);
        return `<div class="piq-gantt-row"><div class="piq-gantt-label"><b>${esc(p.info.codigo || "—")}</b><br>${esc(p.info.nome || "(sem nome)")}</div><div class="piq-gantt-track"><div class="piq-gantt-bar ${cls}" style="left:${left}%;width:${width}%">${mA(start)} → ${mA(end)} · ${p.info.status}</div></div></div>`;
      })
      .filter(Boolean)
      .join("");
    return `<div class="piq-gantt">${rows || '<p class="h" style="padding:12px">Nenhuma data de início registrada nos processos filtrados.</p>'}</div>`;
  }

  function piqFilteredProcesses() {
    const area = S.areaFilter || "";
    return S.procs
      .map((p, i) => [p, i])
      .filter(([p]) => !area || (area === "__sem_area__" ? areasOf(p.info).length === 0 : areasOf(p.info).includes(area) || (p.info.abrAreas || []).includes(area)));
  }

  renderPainel = function () {
    const filtered = piqFilteredProcesses();
    const areas = Array.from(
      new Set([
        ...ESTR.filter((a) => a[4] !== false).map((a) => a[1]),
        ...S.procs.flatMap((p) => areasOf(p.info)),
      ].filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, "pt-BR"));
    const toolbar = `<div class="piq-toolbar"><label>Filtrar por área<select id="piqAreaFilter" onchange="S.areaFilter=this.value;renderPainel()"><option value="">Todas as áreas</option>${areas.map((a) => `<option value="${esc(a)}"${S.areaFilter === a ? " selected" : ""}>${esc(a)}</option>`).join("")}<option value="__sem_area__"${S.areaFilter === "__sem_area__" ? " selected" : ""}>Sem área definida</option></select></label><span class="seg"><button class="${S.piqView === "lista" ? "on" : ""}" onclick="S.piqView='lista';renderPainel()">☰ Lista</button><button class="${S.piqView === "grade" ? "on" : ""}" onclick="S.piqView='grade';renderPainel()">▦ Grade</button></span></div>`;
    let content = "";
    if (S.piqGantt) content = piqGantt(filtered);
    else if (S.piqView === "lista") {
      content =
        `<div class="piq-view-list"><table><tr><th>Código</th><th>Processo</th><th>Área</th><th>Responsável</th><th>Status</th><th>Publicação</th><th>Revisão</th><th>Ação</th></tr>` +
        filtered
          .map(([p, i]) => {
            const o = p.info;
            return `<tr><td>${esc(o.codigo || "—")}</td><td><b>${esc(o.nome || "(sem nome)")}</b></td><td>${esc(areasTxt(o) || "—")}</td><td>${esc(o.dono || "—")}</td><td><span class="piq-status ${piqStatusClass(o.status)}">${esc(o.status)}</span></td><td>${mA(o.publicacao) || "—"}</td><td>${mA(o.revisao) || "—"}</td><td><button class="x" onclick="sw(${i})">Detalhes</button></td></tr>`;
          })
          .join("") +
        `</table></div>`;
    } else {
      content =
        `<div class="piq-view-grid">${filtered
          .map(([p, i]) => {
            const o = p.info;
            return `<article class="pkc" onclick="sw(${i})"><h5>${esc(o.codigo || "—")}</h5><b>${esc(o.nome || "(sem nome)")}</b><div class="h" style="text-align:left;margin-top:5px">${esc(areasTxt(o) || "Sem área")}<br>Resp.: ${esc(o.dono || "—")}</div><div style="margin-top:8px"><span class="piq-status ${piqStatusClass(o.status)}">${esc(o.status)}</span></div><div class="h" style="text-align:left;margin-top:8px">${o.status === "Aprovado" ? "Publicação: " + (mA(o.publicacao) || "—") + "<br>Revisão: " + (mA(o.revisao) || "—") : "Etapa atual: " + esc(PIQ_STAGES[piqCurrentStage(p)])}</div></article>`;
          })
          .join("") || '<p class="h" style="padding:20px">Nenhum processo encontrado.</p>'}</div>`;
    }
    $("main").innerHTML =
      `<div style="padding:16px 20px 0;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><h2 style="margin:0;color:var(--az)">Processos</h2><p class="h">${filtered.length} de ${S.procs.length} processo(s). Consulte detalhes, andamento e conclusão.</p></div><div class="rw"><button class="l" onclick="bkp()">⬇ Backup completo</button><label class="l" style="cursor:pointer;padding:6px 10px;border:1px dashed var(--vd);color:var(--vd);border-radius:5px;font-weight:700;flex-direction:row">⬆ Restaurar backup<input type="file" accept=".json" hidden onchange="rbk(this.files[0]);this.value=''"></label><button class="l" onclick="restoreExamplesFromBackup(true)">↻ Trazer exemplos do backup</button><button class="g" onclick="np()">+ Novo processo</button></div></div>${toolbar}${content}`;
  };

  /* Ícone fixo de IA / Consultor. Mantém apenas o recurso local já existente. */
  if (!$("piqIa")) {
    const ia = document.createElement("button");
    ia.id = "piqIa";
    ia.className = "piq-ia";
    ia.type = "button";
    ia.title = "Abrir Consultor";
    ia.setAttribute("aria-label", "Abrir Consultor");
    ia.innerHTML = '<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8 14.3 9.7 21.2 12l-6.9 2.3L12 21.2l-2.3-6.9L2.8 12l6.9-2.3z"/><path d="m19 2 .7 2.3L22 5l-2.3.7L19 8l-.7-2.3L16 5l2.3-.7z"/></svg>';
    ia.onclick = pqPop;
    document.body.appendChild(ia);
  }

  save();
  route();
window.SGQ = {
  setUsuario,
  getUsuario: () => ({ perfil: PFL, nome: UNM }),
  perfis: PFV,
};
window.addEventListener("message", (e) => {
  const d = e.data;
  if (
    d &&
    d.tipo === "sgq:usuario" &&
    (!HOST_ORIGEM || e.origin === HOST_ORIGEM)
  )
    setUsuario(d);
});

function areaBox() {
  const p = P();
  return (
    `<div class="bx" style="border-color:var(--vd)"><h4>Área / Setor responsável</h4>` +
    (isQ()
      ? `<p class="h">Definida pela Qualidade. Quem cadastra o processo não preenche este campo.</p>${areaSel(p.info.area, `setI('area',this.value)`)}${areaExtra()}`
      : `<p class="h">${fl(p.info.area) ? "<b>" + esc(p.info.area) + "</b> (definida pela Qualidade)" : "Ainda não definida. A Qualidade define a área deste processo."}</p>`) +
    `</div>`
  );
}
const FLX = {
  Rascunho: ["usuario,qualidade", [["Em revisão", "Enviar para revisão"]]],
  "Em revisão": [
    "qualidade",
    [
      ["Em validação", "Concluir revisão e enviar à validação"],
      ["Rascunho", "Devolver ao autor"],
    ],
  ],
  "Em validação": [
    "coord",
    [
      ["Em aprovação", "Validar e enviar à aprovação"],
      ["Rascunho", "Devolver ao autor"],
    ],
  ],
  "Em aprovação": [
    "dir",
    [
      ["Aprovado", "Aprovar"],
      ["Rascunho", "Devolver ao autor"],
    ],
  ],
  Aprovado: ["qualidade", [["Rascunho", "Reabrir para nova versão"]]],
};
const FX = (p) => {
  const s = p.info.status;
  if (s === "Em revisão")
    return p.info.revEt === "qualidade"
      ? [
          "qualidade",
          [
            ["Em validação", "Concluir revisão e enviar à validação"],
            ["Rascunho", "Devolver ao autor"],
          ],
        ]
      : [
          "assessor",
          [
            ["Em revisão", "Concluir revisão do assessor e enviar à Qualidade"],
            ["Rascunho", "Devolver ao autor"],
          ],
        ];
  return FLX[s] || ["", []];
};
function showRep(R) {
  $("md2").innerHTML =
    `<div class="mc" style="max-width:560px"><div class="rw"><b style="flex:1;color:var(--vm)">Ajuste antes de enviar para revisão</b><button class="b" onclick="closeM2()">Entendi</button></div><ul class="rp">${R.filter(
      (r) => !r.ok,
    )
      .map((r) => `<li class="no">✖ ${esc(r.m)}</li>`)
      .join("")}</ul></div>`;
  $("md2").style.display = "flex";
}
function mvSt(v, a) {
  const p = P(),
    i = p.info;
  if (v === "Em aprovação" && !S.vOk) return askVal(a);
  if (v === "Rascunho" && i.status === "Aprovado" && !S.mOk) return askMot(a);
  if (v === "Em revisão" && i.status === "Em revisão") {
    i.revEt = "qualidade";
    const t0 = tdy();
    p.log.push({
      id: uid(),
      data: t0,
      pf: PFL,
      nome: UNM,
      acao: a,
      st: v,
      v: i.versao,
    });
    save();
    S.mod = "painel";
    route();
    return msg(a + ": registrado em " + dt(t0) + ".");
  }
  if (v === "Em revisão") {
    const R = vld();
    p.ok = R.every((r) => r.ok);
    S.rep = R;
    save();
    if (!p.ok) return showRep(R);
  }
  if (v === "Em validação" && !fl(i.area))
    return msg(
      "A Qualidade precisa definir a área do processo antes de concluir a revisão (aba Validação ou Processos).",
    );
  const t = tdy(),
    o = p.hist.filter((r) => !r.fim).pop();
  if (o) o.fim = t;
  if (v === "Em revisão") i.revEt = "assessor";
  p.hist.push({
    id: uid(),
    fase: v,
    versao: i.versao,
    ini: t,
    fim: "",
    resp: UNM || PFN(),
  });
  p.log.push({
    id: uid(),
    data: t,
    pf: PFL,
    nome: UNM,
    acao: a + (S.mt ? " (" + S.mt + ")" : ""),
    st: v,
    v: i.versao,
  });
  S.mt = "";
  if (v === "Aprovado") {
    i.publicacao = t;
    const y = +i.valAnos;
    if (y) {
      const d = new Date(t + "T12:00:00");
      d.setFullYear(d.getFullYear() + y);
      i.revisao = d.toISOString().slice(0, 10);
    } else if (i.valData) i.revisao = i.valData;
  }
  i.status = v;
  if (v === "Rascunho") p.ok = false;
  save();
  S.mod = "painel";
  route();
  msg(a + ": registrado em " + dt(t) + ".");
}
const logT = () => {
  const L = P().log.slice().reverse();
  return L.length
    ? `<table style="width:100%;border-collapse:collapse;margin-top:8px"><tr><th>Data</th><th>Perfil</th><th>Usuário</th><th>Ação</th><th>Fase</th></tr>${L.map((r) => `<tr><td>${dt(r.data)}</td><td>${esc((PF.find((x) => x[0] === r.pf) || [0, r.pf])[1])}</td><td>${esc(r.nome || "—")}</td><td>${esc(r.acao)}</td><td>${esc(r.st)}</td></tr>`).join("")}</table>`
    : '<p class="h">Nenhum registro ainda.</p>';
};
function evoPane() {
  const s = P().info.status,
    f = FLX[s],
    ok = f[0].split(",").includes(PFL);
  return (
    `<p class="h">A evolução registra sozinha quem entrou, o que fez e a data do dia. As datas não são digitadas.</p><div class="bx"><h4>Fase atual: ${esc(s)}</h4>` +
    (ok
      ? f[1]
          .map(
            ([v, a]) =>
              `<button class="${v === "Rascunho" ? "x" : "b"}" onclick="mvSt('${v}','${a}')">${a}</button>`,
          )
          .join("")
      : `<p class="h">Nesta fase a ação é do perfil ${f[0]
          .split(",")
          .map((x) => PF.find((y) => y[0] === x)[1])
          .join(" ou ")}. Seu perfil: ${PFN()}.</p>`) +
    `</div>` +
    logT()
  );
}
function sipT() {
  const p = P(),
    f = flow();
  return `<div class="sp">${SP.map(
    ([k, l, d, c]) =>
      `<div><h5>${c} · ${l}</h5><ul>${p.sipoc[k]
        .map((v, j) => [v, j])
        .filter((x) => fl(x[0]))
        .map(([v, j]) => {
          const ns = f
            .map((s, n) => [s, n + 1])
            .filter((x) => x[0].sp === k + "|" + j)
            .map((x) => x[1]);
          return `<li>${esc(v)}${ns.length ? ` <small style="color:var(--vd)">(etapa ${ns.join(", ")})</small>` : ""}</li>`;
        })
        .join("")}</ul></div>`,
  ).join("")}</div>`;
}
function raciT() {
  const f = flow().filter((s) => !["term", "conn", "nota"].includes(s.t)),
    K = ["R", "A", "C", "I"],
    sp = (v) =>
      String(v || "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    N = [...new Set(f.flatMap((s) => K.flatMap((k) => sp(s[k]))))];
  return N.length
    ? `<p class="h">R executa · A aprova · C é consultado · I é informado</p><table style="border-collapse:collapse;margin-top:6px"><tr><th>Etapa</th>${N.map((n) => `<th>${esc(n)}</th>`).join("")}</tr>${f.map((s) => `<tr><td>${flow().indexOf(s) + 1}. ${esc((s.txt || "").slice(0, 40))}</td>${N.map((n) => `<td style="text-align:center;font-weight:700;color:var(--az)">${K.filter((k) => sp(s[k]).includes(n)).join("")}</td>`).join("")}</tr>`).join("")}</table>`
    : '<p class="h">Preencha R, A, C e I nas etapas (aba Etapas), separando nomes por vírgula.</p>';
}
function kpT() {
  const k = P().kpi || [];
  return k.length
    ? `<div class="sp" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">${k.map((r) => `<div><h5>${esc(r.nome) || "(sem nome)"}</h5><ul style="list-style:none;padding:6px 8px"><li><b>Tipo:</b> ${esc(r.tipo)}</li><li><b>Meta:</b> ${esc(r.meta)} ${esc(r.un)}</li><li><b>Frequência:</b> ${esc(r.freq)}</li>${r.ficha ? `<li><b>Ficha:</b> ${esc(r.ficha)}</li>` : ""}</ul></div>`).join("")}</div>`
    : '<p class="h">Nenhum indicador cadastrado (aba Indicadores).</p>';
}
function fmT() {
  const p = P(),
    f = flow();
  return (
    (p.fmea.length
      ? `<table style="width:100%;border-collapse:collapse"><tr><th>Etapa</th><th>Falha</th><th>Causa</th><th>Efeito</th><th>S</th><th>O</th><th>D</th><th>NPR</th><th>Ações recomendadas</th></tr>${p.fmea.map((r) => `<tr><td>${f.findIndex((s) => s.id === r.e) + 1 || "—"}</td><td>${esc(r.falha)}</td><td>${esc(r.causa)}</td><td>${esc(r.efeito)}</td><td>${esc(r.S)}</td><td>${esc(r.O)}</td><td>${esc(r.D)}</td><td><b>${rpn(r)}</b></td><td>${esc(r.acoes)}</td></tr>`).join("")}</table>`
      : '<p class="h">Nenhum risco cadastrado (aba FMEA / 5W2H).</p>') +
    '<h4 style="color:var(--az);margin:12px 0 4px">5W2H de melhoria do processo</h4>' +
    w2T()
  );
}
function w2T() {
  const p = P();
  return p.w2.length
    ? `<table style="width:100%;border-collapse:collapse"><tr><th>Risco</th>${W2.map((x) => `<th>${x[1]}</th>`).join("")}</tr>${p.w2.map((r) => `<tr><td>${riskNo(r.f)}</td>${W2.map(([k, , t]) => `<td>${esc(t === "date" ? dt(r[k]) : r[k])}</td>`).join("")}</tr>`).join("")}</table>`
    : '<p class="h">Nenhum 5W2H cadastrado.</p>';
}
const DT = [
    ["POP", "Procedimento Operacional Padrão"],
    ["IT", "Instrução de Trabalho"],
    ["ROT", "Rotina Operacional"],
    ["FORM", "Formulário"],
    ["PRO", "Protocolo"],
    ["POL", "Política"],
    ["MAN", "Manual"],
  ],
  SEC = [
    ["obj", "OBJETIVO", "(Descrever a finalidade do procedimento)"],
    ["abr", "ABRANGÊNCIA", "(Indicar as áreas ou profissionais a que se destina)"],
    ["res", "RESPONSABILIDADES", "(Definir quem executa, supervisiona ou valida o procedimento)"],
    ["mat", "MATERIAIS E RECURSOS", "(Listar insumos, equipamentos, formulários ou sistemas utilizados)"],
    ["des", "DESCRIÇÃO DOS PROCEDIMENTOS", "(Descrever o passo a passo, em sequência lógica e objetiva)"],
    ["ind", "INDICADORES", "(Adicionar os indicadores-chave ou estratégicos do processo)"],
    ["sig", "SIGLAS", "(Listar as siglas usadas e seus significados)"],
    ["glo", "GLOSSÁRIO", "(Definir termos técnicos que possam não ser de conhecimento comum)"],
    ["rel", "DOCUMENTOS RELACIONADOS", "(Relacionar políticas, procedimentos e documentos internos relacionados)"],
    ["ref", "REFERÊNCIAS", "(Citar normativas, regulamentos, manuais e boas práticas que embasaram o documento)"],
  ],
  RM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
function setDT(value) {
  if (ro()) return msg("Somente leitura nesta fase.");
  if (!DT.some(([code]) => code === value)) return;
  P().docTipo = value;
  save();
  rt();
}
function svDoc(silent, root) {
  if (ro()) return;
  const p = P(),
    container = root || $("#R");
  if (!container) return;
  p.doc = p.doc || {};
  let changed = false;
  container.querySelectorAll("[data-dk]").forEach((element) => {
    const text = (element.innerText || element.textContent || "")
      .replace(/\n$/, "")
      .trim();
    if (text !== (element.dataset.o || "").trim()) {
      p.doc[element.dataset.dk] = text;
      element.dataset.o = text;
      changed = true;
    }
  });
  if (changed) {
    p.ok = false;
    logE();
    save();
  }
  if (!silent) msg("Documento salvo.");
}
function rsDoc() {
  if (ro()) return msg("Somente leitura nesta fase.");
  P().doc = {};
  save();
  rt();
  msg("Texto refeito a partir do cadastro.");
}
function anxF() {
  const p = P();
  const groups = [];
  if (p.fluxAnexo) groups.push({ title: "Fluxograma", files: [p.fluxAnexo], id: "fluxograma" });
  Object.keys(p.anexos || {}).forEach((k) => {
    const files = p.anexos[k] || [];
    if (files.length)
      groups.push({
        title: Number(k) === 5 ? "Outros anexos" : TABS[k] || `Documento ${k}`,
        files,
        id: `tab-${k}`,
      });
  });
  if (!groups.length)
    return '<div class="pq-attachment-empty"><strong>Nenhum arquivo anexado a este processo.</strong><p>Anexe um fluxograma na aba Fluxograma ou adicione arquivos nas abas SIPOC, FMEA / 5W2H ou Indicadores; eles aparecerão aqui.</p></div>';
  return `<div class="pq-attachment-browser"><div class="pq-file-grid">${groups.map((group) => `<section class="pq-attachment-group"><h4>${esc(group.title)}</h4>${group.files.map((file, index) => {
    const key = `${group.id}-${index}`;
    const pdf = /^data:application\/pdf/.test(file.data || "");
    const image = /^data:image\//.test(file.data || "");
    const preview = (S.pv || {})[key];
    return `<article class="pq-attachment-item">${image || (pdf && preview) ? previewHTML(file) : ""}<div class="pq-attachment-file"><a href="${safeD(file.data)}" download="${esc(file.nome)}">&#128196; ${esc(file.nome)}</a>${pdf ? `<button type="button" class="x" onclick="S.pv=S.pv||{};S.pv['${key}']=!S.pv['${key}'];rt()">${preview ? "Ocultar pr&eacute;via" : "Visualizar PDF"}</button>` : ""}</div></article>`;
  }).join("")}</section>`).join("")}</div></div>`;
}
function anxT() {
  const p = P(),
    i = p.info,
    f = flow(),
    type = p.docTipo || "POP",
    typeName = (DT.find(([code]) => code === type) || DT[0])[1],
    editable = !ro(),
    people = (key) =>
      [...new Set(f.flatMap((step) => String(step[key] || "").split(",").map(fl).filter(Boolean)))].join(", "),
    procedure = f.filter((step) => step.t !== "conn"),
    defaults = {
      obj: i.objetivo || "",
      abr:
        i.abr === "sim"
          ? "Abrange outras áreas: " + ((i.abrAreas || []).join(", ") || "—")
          : i.abr === "nao"
            ? "Somente a própria área."
            : "",
      res: [
        ["Executam", people("R")],
        ["Aprovam", people("A")],
        ["Consultados", people("C")],
        ["Informados", people("I")],
      ]
        .filter(([, names]) => names)
        .map(([label, names]) => `${label}: ${names}`)
        .join("\n"),
      mat: f
        .filter((step) => ["sis", "doc", "docs", "db"].includes(step.t) && fl(step.txt))
        .map((step) => "• " + step.txt)
        .join("\n"),
      des: procedure
        .map((step, index) => {
          const next = procedure.findIndex((candidate) => candidate.id === step.nao);
          return (
            index +
            1 +
            ". " +
            (step.txt || "") +
            (fl(step.resp) ? " (" + step.resp + ")" : "") +
            (step.t === "dec" && next >= 0
              ? " — se não, segue para a etapa " + (next + 1)
              : "")
          );
        })
        .join("\n"),
      ind: p.kpi
        .map((item) => `• ${item.nome} — meta ${item.meta} ${item.un}, ${item.freq} (${item.tipo})`)
        .join("\n"),
    },
    value = (key) => {
      const saved = p.doc || {};
      return saved[key] != null ? saved[key] : defaults[key] || "";
    },
    revisions =
      p.revs && p.revs.length
        ? p.revs
        : [{ v: i.versao || "001", data: i.publicacao, desc: "Versão inicial" }],
    log = p.log || [],
    roleName = (role) => (PF.find(([code]) => code === role) || [0, "—"])[1],
    signature = (pattern) => {
      const entry = log.slice().reverse().find((item) => pattern.test(item.acao || ""));
      return entry
        ? [dt(entry.data), entry.nome || "—", roleName(entry.pf)]
        : ["", "", ""];
    },
    signatures = [
      ["Elaboração", log[0] ? [dt(log[0].data), log[0].nome || "—", roleName(log[0].pf)] : ["", "", ""]],
      ["Verificação/Revisão", signature(/Concluir revisão/i)],
      ["Validação", signature(/Validar e enviar/i)],
      ["Aprovação/Publicação", signature(/^Aprovar/i)],
    ];
  return `<div class="np rw" style="margin:6px 0;flex-wrap:wrap"><label style="flex-direction:row;align-items:center;gap:6px">Tipo de documento<select onchange="setDT(this.value)" style="width:auto">${DT.map(([code, name]) => `<option value="${code}"${code === type ? " selected" : ""}>${code} – ${name}</option>`).join("")}</select></label>${editable ? '<button class="b" type="button" onclick="svDoc()">💾 Salvar edições</button><button class="x" type="button" onclick="rsDoc()">↻ Refazer do cadastro</button>' : '<span class="h">Somente leitura nesta fase.</span>'}</div><p class="h np">Edite o texto direto no documento. Campos sem edição vêm do cadastro do processo.</p><div class="pop" style="font-size:12.5px"><table style="width:100%;border-collapse:collapse"><tr><td colspan="2" style="text-align:center"><b>HOSPITAL DAS CLÍNICAS DA FMUSP</b></td></tr><tr><td rowspan="4" style="width:62%"><b>CeAC</b><br><br><b>${typeName.toUpperCase()}</b><br>${esc(i.nome)}</td><td><b>${type}/HC ${esc(i.codigo)}- ${esc(i.versao || "1")}</b></td></tr><tr><td><b>ÚLTIMA PUBLICAÇÃO:</b> ${dt(i.publicacao)}</td></tr><tr><td><b>PRÓXIMA REVISÃO:</b> ${dt(i.revisao)}</td></tr><tr><td><b>ÁREA:</b> ${esc(areasTxt(i))}</td></tr></table>${SEC.map(([key, title, placeholder], index) => `<h4>${RM[index]}. ${title}</h4><div class="ed" ${editable ? 'contenteditable="true"' : ""} data-dk="${key}" data-ph="${placeholder}" data-o="${esc(value(key))}" onblur="svDoc(1)">${esc(value(key))}</div>`).join("")}<h4>XI. HISTÓRICO DE REVISÕES</h4><table style="width:100%;border-collapse:collapse"><tr><th>Versão</th><th>Data</th><th>Descrição</th></tr>${revisions.map((revision) => `<tr><td>${esc(revision.v)}</td><td>${dt(revision.data)}</td><td>${esc(revision.desc)}</td></tr>`).join("")}</table>${signatures.map(([label, entry]) => `<table style="width:100%;border-collapse:collapse;margin-top:6px"><tr><th>Data da ${label}</th><th>Nome/Área</th><th>Função/Cargo</th></tr><tr><td>${esc(entry[0])}</td><td>${esc(entry[1])}</td><td>${esc(entry[2])}</td></tr></table>`).join("")}</div><div class="np"><h4 style="color:var(--az)">Arquivos anexados</h4>${anxF()}</div>`;
}
const FILE_PREVIEW_URLS = new WeakMap();
function bUrl(file) {
  const cached = FILE_PREVIEW_URLS.get(file);
  if (cached) return cached;
  const match = /^data:([^;,]+);base64,([\s\S]*)$/.exec(file.data || "");
  if (!match) return "";
  const binary = atob(match[2]),
    bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: match[1] }));
  FILE_PREVIEW_URLS.set(file, url);
  return url;
}
function revokePreview(file) {
  const url = file && typeof file === "object" && FILE_PREVIEW_URLS.get(file);
  if (!url) return;
  URL.revokeObjectURL(url);
  FILE_PREVIEW_URLS.delete(file);
}
function previewHTML(file) {
  const data = file.data || "",
    name = esc(file.nome || "Arquivo");
  if (/^data:image\//.test(data))
    return `<img src="${safeD(data)}" alt="${name}" style="max-width:100%;border:1px solid var(--c3);border-radius:5px;display:block;margin:0 auto">`;
  if (/^data:application\/pdf/.test(data)) {
    try {
      const url = bUrl(file);
      if (url)
        return `<iframe class="pvf" src="${url}" title="${name}"></iframe>`;
    } catch (e) {
      return `<p class="h">Não foi possível gerar a prévia. <a href="${safeD(data)}" download="${name}">Baixar ${name}</a></p>`;
    }
  }
  return `<p class="h">Prévia indisponível para este formato. <a href="${safeD(data)}" download="${name}">Baixar ${name}</a></p>`;
}
function delFlux() {
  if (ro()) return msg("Somente leitura nesta fase.");
  const p = P(),
    previous = p.fluxAnexo;
  if (!previous) return;
  p.fluxAnexo = null;
  try {
    localStorage.setItem("sgq_p3", JSON.stringify(S.procs));
  } catch (e) {
    p.fluxAnexo = previous;
    msg("Não foi possível remover o anexo. Libere espaço no navegador.");
    return;
  }
  revokePreview(previous);
  S.fv = "gerado";
  upd();
  msg("Anexo do fluxograma removido.");
}
/* mapa de fluxo de valor */
function setVsmU(v) {
  P().info.vsmU = v;
  upd();
}
function vsmT() {
  const p = P(),
    f = flow().filter((s) =>
      s.t === "term" ? s.vsmInclude === true : !["conn", "nota"].includes(s.t),
    ),
    u = p.info.vsmU || "min",
    e = !ro(),
    UN = { min: "min", h: "h", d: "dias" },
    nm = (v) => {
      const n = parseFloat(String(v).replace(",", "."));
      return isFinite(n) && n > 0 ? n : 0;
    },
    fm = (n) => (Math.round(n * 10) / 10).toLocaleString("pt-BR");
  if (!f.length)
    return '<p class="h">Cadastre etapas para montar o mapa de fluxo de valor.</p>';
  const TPt = f.reduce((a, s) => a + nm(s.tp), 0),
    TEt = f.reduce((a, s) => a + nm(s.te), 0),
    LT = TPt + TEt,
    va = LT ? Math.round((TPt / LT) * 100) : 0,
    mx = Math.max(...f.map((s) => nm(s.te)), 0),
    gi = mx > 0 ? f.findIndex((s) => nm(s.te) === mx) : -1,
    W = Math.max(760, f.length * 132 + 60);
  let g = `<svg viewBox="0 0 ${W} 250" style="width:100%;max-width:${W}px;font-family:Arial,sans-serif" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="250" fill="#fff"/>`;
  f.forEach((s, i) => {
    const x = 20 + i * 132,
      L = wrap(s.txt || "(sem descrição)", 17).slice(0, 3);
    g += `<rect x="${x}" y="10" width="122" height="52" rx="4" fill="#E8F4FB" stroke="${i === gi ? "#CE0037" : "#0077C8"}" stroke-width="${i === gi ? 2.5 : 1.3}"/><text text-anchor="middle" stroke="none" style="font-size:10px;fill:#004F71">${L.map((l, k) => `<tspan x="${x + 61}" y="${36 - (L.length - 1) * 6 + k * 12}">${esc(l)}</tspan>`).join("")}</text><rect x="${x}" y="62" width="122" height="44" fill="#fff" stroke="#0077C8"/><text stroke="none" style="font-size:9.5px;fill:#3F4A52"><tspan x="${x + 6}" y="76">TP: ${fm(nm(s.tp))} ${UN[u]}</tspan><tspan x="${x + 6}" y="89">TE: ${fm(nm(s.te))} ${UN[u]}</tspan><tspan x="${x + 6}" y="102">Retrabalho: ${fm(nm(s.rw))}%</tspan></text>`;
    if (i < f.length - 1)
      g += `<path d="M${x + 122} 36H${x + 132}" stroke="#0077C8" stroke-width="1.5" fill="none"/>`;
    const y1 = 150,
      y2 = 182,
      xm = x + 66;
    g += `<path d="M${x} ${y1}H${xm}V${y2}H${x + 132}V${y1}" fill="none" stroke="#5B6770" stroke-width="1.4"/><text x="${x + 33}" y="${y1 - 6}" text-anchor="middle" stroke="none" style="font-size:9.5px;font-weight:700;fill:#CE0037">${fm(nm(s.te))}</text><text x="${xm + 33}" y="${y2 + 13}" text-anchor="middle" stroke="none" style="font-size:9.5px;font-weight:700;fill:#7A9A01">${fm(nm(s.tp))}</text>`;
  });
  g += `<text x="20" y="228" stroke="none" style="font-size:11px;font-weight:700;fill:#004F71">Lead time total: ${fm(LT)} ${UN[u]}   |   Tempo de valor agregado (TP): ${fm(TPt)} ${UN[u]}   |   Espera (TE): ${fm(TEt)} ${UN[u]}   |   Valor agregado: ${va}%</text></svg>`;
  return `<div class="rw np" style="flex-wrap:wrap;margin-bottom:6px"><label style="flex-direction:row;align-items:center;gap:6px">Unidade de tempo<select ${e ? "" : "disabled"} onchange="setVsmU(this.value)">${Object.keys(
    UN,
  )
    .map(
      (k) =>
        `<option value="${k}"${k === u ? " selected" : ""}>${k === "min" ? "minutos" : k === "h" ? "horas" : "dias"}</option>`,
    )
    .join(
      "",
    )}</select></label><span class="h" style="text-align:left;flex:1">TP = tempo de processamento (trabalho efetivo); TE = tempo de espera entre etapas. Mudar a unidade não converte os números.${gi >= 0 ? ` <b style="color:var(--vm)">Maior espera: etapa ${gi + 1}.</b>` : ""}</span></div><div style="overflow-x:auto">${g}</div><table class="vsm" style="border-collapse:collapse;margin-top:8px"><tr><th>#</th><th>Etapa</th><th>Raia</th><th>TP (${UN[u]})</th><th>TE (${UN[u]})</th><th>% retrabalho</th></tr>${f
    .map((s, i) => {
      const ix = p.steps.indexOf(s),
        inp = (k) =>
          `<input ${e ? "" : "disabled"} inputmode="decimal" value="${esc(s[k] || "")}" onchange="setE(${ix},'${k}',this.value)">`;
      return `<tr><td>${i + 1}</td><td>${esc((s.txt || "").slice(0, 60))}</td><td>${esc(s.resp || "—")}</td><td>${inp("tp")}</td><td>${inp("te")}</td><td>${inp("rw")}</td></tr>`;
    })
    .join("")}</table>`;
}
function tabC(b) {
  return [
    fluxTab,
    sipT,
    fmT,
    raciT,
    anxT,
    kpT,
    vsmT,
    paretoT,
  ][S.rt](b);
}
/* setores: aviso quando a lista está vazia */
function areaBox() {
  const p = P(),
    vz = ESTR.length
      ? ""
      : '<p class="h" style="color:var(--vm)">Nenhum setor cadastrado. Peça à Qualidade para cadastrar em “Cadastro de Áreas”.</p>';
  return (
    `<div class="bx" style="border-color:var(--vd)"><h4>Área / Setor responsável</h4>` +
    (!ro()
      ? `<p class="h">Selecione o setor responsável por este processo.</p>${areaSel(p.info.area, `setI('area',this.value)`)}${vz}${isQ() ? areaExtra() : ""}`
      : `<p class="h">${fl(p.info.area) ? "<b>" + esc(p.info.area) + "</b>" : "Setor não definido."}</p>`) +
    `</div>`
  );
}
const _ab = abrBox;
abrBox = function () {
  return (
    _ab() +
    (ESTR.length
      ? ""
      : '<p class="h" style="color:var(--vm)">Nenhum setor cadastrado ainda (Cadastro de Áreas).</p>')
  );
};
/* Cadastro de Áreas: cabeçalho, paisagem/retrato, ampliar */
const _ra = renderAreas;
renderAreas = function () {
  _ra();
  areaBar();
};
function areaBar() {
  const sc = document.querySelector("#main .R .sc");
  if (!sc) return;
  const o = S.arO === "p";
  sc.insertAdjacentHTML(
    "afterbegin",
    `<div class="rw np" style="justify-content:flex-end;margin-bottom:6px;flex-wrap:wrap"><span class="seg"><button class="${o ? "" : "on"}" onclick="S.arO='l';renderAreas()">▭ Paisagem</button><button class="${o ? "on" : ""}" onclick="S.arO='p';renderAreas()">▯ Retrato</button></span><button class="g" onclick="arZoom()">⤢ Ampliar</button></div><div style="display:flex;align-items:center;gap:10px;border:1px solid var(--c3);border-radius:6px;padding:6px 10px;margin-bottom:8px"><img src="${LOGO}" alt="" style="height:38px"><div style="flex:1;text-align:center"><b style="font-size:16px;color:#3F4A52">Estrutura Organizacional – CeAC</b><div class="h">${new Date().toLocaleDateString("pt-BR")}</div></div></div>`,
  );
  const e = $("pgst");
  if (e)
    e.textContent = `@page{size:${o ? "portrait" : "landscape"};margin:30mm 20mm 20mm 30mm}`;
}
function arZoom() {
  $("md").innerHTML =
    `<div class="mc"><div class="rw"><button class="b" onclick="closeM()">✕ Fechar</button></div><div style="width:100%">${S.arT === 1 ? respT() : estSvg()}</div></div>`;
  $("md").style.display = "flex";
}
/* Pareto */
const pn = (v) => {
  v = String(v).trim().replace(/\s/g, "");
  v = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(v)
    ? v.replace(/\./g, "").replace(",", ".")
    : v.replace(",", ".");
  const n = parseFloat(v);
  return isFinite(n) ? n : 0;
};
function parseT(t) {
  t = t.replace(/^\uFEFF/, "");
  const l1 = t.split(/\r?\n/)[0] || "",
    cn = (c) => l1.split(c).length - 1,
    d = ["\t", ";", ","].sort((a, b) => cn(b) - cn(a))[0],
    R = [];
  let r = [],
    c = "",
    q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') {
        if (t[i + 1] === '"') {
          c += '"';
          i++;
        } else q = false;
      } else c += ch;
    } else if (ch === '"') q = true;
    else if (ch === d) {
      r.push(c);
      c = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      r.push(c);
      c = "";
      if (r.some((x) => x !== "")) R.push(r);
      r = [];
    } else c += ch;
  }
  if (c !== "" || r.length) {
    r.push(c);
    if (r.some((x) => x !== "")) R.push(r);
  }
  return R;
}
function setPd(R) {
  if (!R || R.length < 2)
    return msg(
      "Não encontrei linhas de dados (a primeira linha deve ser o cabeçalho).",
    );
  const cols = R[0].map((x, i) => String(x).trim() || "Coluna " + (i + 1)),
    rows = R.slice(1);
  let cat = 0;
  for (let j = 0; j < cols.length; j++) {
    const u = new Set(
      rows.slice(0, 5000).map((r) => String(r[j] ?? "").trim()),
    );
    if (u.size >= 2 && u.size <= 60) {
      cat = j;
      break;
    }
  }
  S.pd = { cols, rows };
  S.pc = { cat, val: "", fc: "", fv: "", top: 10 };
  S.pdSource = "manual";
  renderPareto();
  msg(rows.length.toLocaleString("pt-BR") + " linhas carregadas.");
}
function parPaste() {
  const t = ($("parT") || {}).value || "";
  if (!t.trim()) return msg("Cole os dados primeiro.");
  S.pdSheets = null;
  setPd(parseT(t));
}
function parFile(f) {
  if (!f) return;
  if (/\.xlsx?$/i.test(f.name)) {
    if (f.size > 8e6)
      msg(
        "Arquivo grande: pode demorar. Se travar, salve só a aba necessária em CSV.",
      );
    loadXlsx(f).catch(() =>
      msg(
        "Não consegui ler o Excel (a leitura precisa de internet). Salve a aba como CSV e carregue de novo.",
      ),
    );
    return;
  }
  const r = new FileReader();
  r.onload = () => {
    const b = r.result;
    let t;
    try {
      t = new TextDecoder("utf-8", { fatal: true }).decode(b);
    } catch (e) {
      t = new TextDecoder("windows-1252").decode(b);
    }
    S.pdSheets = null;
    setPd(parseT(t));
  };
  r.readAsArrayBuffer(f);
}
function loadXlsx(f) {
  return new Promise((res, rej) => {
    const go = () => {
      const r = new FileReader();
      r.onload = () => {
        try {
          const wb = XLSX.read(r.result, { type: "array" });
          S.pdWb = wb;
          S.pdSheets = wb.SheetNames;
          useSheet(wb.SheetNames[0]);
          res();
        } catch (e) {
          rej(e);
        }
      };
      r.readAsArrayBuffer(f);
    };
    if (window.XLSX) return go();
    const sc = document.createElement("script");
    sc.src =
      "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
    sc.onload = go;
    sc.onerror = () => rej(new Error("offline"));
    document.head.appendChild(sc);
  });
}
function useSheet(n) {
  setPd(
    XLSX.utils.sheet_to_json(S.pdWb.Sheets[n], {
      header: 1,
      raw: false,
      defval: "",
    }),
  );
  S.pdSh = n;
  renderPareto();
}
function parSet(k, v) {
  S.pc[k] = k === "fv" ? v : v === "" ? "" : +v;
  if (k === "fc") S.pc.fv = "";
  renderPareto();
}
function parCalc() {
  const d = S.pd,
    c = S.pc;
  if (!d) return null;
  let rows = d.rows;
  if (c.fc !== "" && c.fv !== "")
    rows = rows.filter((r) => String(r[c.fc] ?? "").trim() === c.fv);
  const m = new Map();
  rows.forEach((r) => {
    const k = String(r[c.cat] ?? "").trim() || "(vazio)";
    m.set(k, (m.get(k) || 0) + (c.val === "" ? 1 : pn(r[c.val])));
  });
  let a = [...m.entries()].sort((x, y) => y[1] - x[1]);
  const tot = a.reduce((s, x) => s + x[1], 0);
  if (a.length > c.top) {
    const o = a.slice(c.top).reduce((s, x) => s + x[1], 0);
    a = a.slice(0, c.top);
    a.push(["Outros (" + (m.size - c.top) + ")", o]);
  }
  let ac = 0,
    cr = false;
  const out = a.map(([k, v]) => {
    ac += v;
    const x = {
      k,
      v,
      p: tot ? (v / tot) * 100 : 0,
      a: tot ? (ac / tot) * 100 : 0,
      A: !cr,
    };
    if (x.a >= 80) cr = true;
    return x;
  });
  return { out, tot, n: rows.length, m: m.size };
}
const nf = (v) =>
  Number.isInteger(v)
    ? v.toLocaleString("pt-BR")
    : v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
function parSvg(r) {
  const o = r.out,
    W = Math.max(760, o.length * 64 + 140),
    H = 400,
    l = 60,
    t = 34,
    b = 120,
    pw = W - l - 60,
    ph = H - t - b,
    bw = Math.min(46, (pw / o.length) * 0.7),
    mx = Math.max(...o.map((x) => x.v), 1),
    sx = (i) => l + (pw / o.length) * (i + 0.5),
    yv = (v) => t + ph - (v / mx) * ph,
    yp = (p) => t + ph - (p / 100) * ph;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;max-width:${W}px;font-family:Arial,sans-serif"><rect width="${W}" height="${H}" fill="#fff"/>`;
  for (let k = 0; k <= 5; k++) {
    const y = t + (ph * k) / 5;
    s += `<line x1="${l}" x2="${W - 60}" y1="${y}" y2="${y}" stroke="#E1E5E7"/><text x="${l - 6}" y="${y + 3}" text-anchor="end" style="font-size:9px;fill:#5B6770">${nf((mx * (5 - k)) / 5)}</text><text x="${W - 54}" y="${y + 3}" style="font-size:9px;fill:#5B6770">${100 - 20 * k}%</text>`;
  }
  o.forEach((x, i) => {
    s += `<g><title>${esc(x.k)}: ${nf(x.v)} (${nf(x.p)}%)</title><rect x="${sx(i) - bw / 2}" y="${yv(x.v)}" width="${bw}" height="${t + ph - yv(x.v)}" fill="${x.A ? "#0077C8" : "#A2AAAD"}"/></g><text x="${sx(i)}" y="${yv(x.v) - 4}" text-anchor="middle" style="font-size:9.5px;fill:#3F4A52">${nf(x.v)}</text><text transform="translate(${sx(i)} ${t + ph + 14}) rotate(-35)" text-anchor="end" style="font-size:10px;fill:#3F4A52">${esc(x.k.length > 24 ? x.k.slice(0, 23) + "…" : x.k)}</text>`;
  });
  s += `<line x1="${l}" x2="${W - 60}" y1="${yp(80)}" y2="${yp(80)}" stroke="#7A9A01" stroke-dasharray="5 4"/><text x="${l + 4}" y="${yp(80) - 4}" style="font-size:9px;fill:#7A9A01;font-weight:700">80%</text><polyline fill="none" stroke="#CE0037" stroke-width="2" points="${o.map((x, i) => sx(i) + "," + yp(x.a)).join(" ")}"/>`;
  o.forEach((x, i) => {
    s += `<circle cx="${sx(i)}" cy="${yp(x.a)}" r="3.5" fill="#CE0037"/><text x="${sx(i)}" y="${yp(x.a) - 8}" text-anchor="middle" style="font-size:9px;fill:#CE0037">${Math.round(x.a)}%</text>`;
  });
  return s + "</svg>";
}
function parCopy() {
  const r = parCalc();
  if (!r) return;
  const t = ["Categoria\tQtd\t%\t% acumulado\tClasse"]
      .concat(
        r.out.map((x) =>
          [x.k, nf(x.v), nf(x.p), nf(x.a), x.A ? "A (vital)" : "B"].join("\t"),
        ),
      )
      .join("\n"),
    ok = () => msg("Tabela copiada.");
  try {
    navigator.clipboard
      .writeText(t)
      .then(ok, () => msg("Não foi possível copiar."));
  } catch (e) {
    msg("Não foi possível copiar.");
  }
}
function paretoMetaNumber(meta) {
  const match = String(meta || "").match(/\d+(?:[,.]\d+)?/);
  if (!match) return 1;
  const n = Number(match[0].replace(",", "."));
  return isFinite(n) ? n : 1;
}
function syncParetoIndicators(render = true) {
  if (S.pdSource === "manual") return;
  const indicators = (P().kpi || []).filter(
    (k) => fl(k.nome) && fl(k.meta),
  );
  if (!indicators.length) {
    S.pd = null;
    S.pc = { cat: 0, val: "", fc: "", fv: "", top: 10 };
    S.pdSource = "indicadores";
    if (render) renderPareto();
    return;
  }
  S.pd = {
    cols: ["Indicador", "Tipo", "Frequência", "Meta", "Valor da meta"],
    rows: indicators.map((k) => [
      fl(k.nome),
      fl(k.tipo),
      fl(k.freq),
      fl(k.meta),
      paretoMetaNumber(k.meta),
    ]),
  };
  S.pc = { cat: 0, val: "4", fc: "", fv: "", top: 10 };
  S.pdSource = "indicadores";
  if (render) renderPareto();
}
function paretoT() {
  if (S.pdSource !== "manual") syncParetoIndicators(false);
  const d = S.pd,
    c = S.pc || (S.pc = { cat: 0, val: "", fc: "", fv: "", top: 10 }),
    sel = (k, v, opts, fn) =>
      `<select onchange="${fn}">${opts.map(([val, l]) => `<option value="${esc(val)}"${String(val) === String(v) ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  let L =
    S.pdSource === "indicadores"
      ? `<div class="bx"><h4>1. Dados dos indicadores</h4><p class="h">Este Pareto é preenchido automaticamente pelos indicadores cadastrados neste processo. Basta informar nome e meta na aba Indicadores.</p></div>`
      : `<div class="bx"><h4>1. Dados</h4><p class="h">Carregue um CSV ou Excel, ou cole as linhas copiadas do Excel (com cabeçalho). Os dados ficam salvos neste processo (até 3.000 linhas). Prefira uma base agregada e sem nomes de pessoas (LGPD).</p><label style="font-weight:400">Arquivo (.csv, .txt, .xlsx)<input type="file" accept=".csv,.txt,.tsv,.xlsx,.xls" onchange="parFile(this.files[0]);this.value=''"></label><label style="font-weight:400">ou cole aqui<textarea id="parT" rows="3"></textarea></label><button class="l" onclick="parPaste()">Usar texto colado</button>${
    S.pdSheets && S.pdSheets.length > 1
      ? `<label>Aba do Excel${sel(
          "sh",
          S.pdSh,
          S.pdSheets.map((n) => [n, n]),
          "useSheet(this.value)",
        )}</label>`
      : ""
  }</div>`;
  if (d) {
    const cs = d.cols.map((n, i) => [i, n]),
      fvs =
        c.fc !== ""
          ? [...new Set(d.rows.map((r) => String(r[c.fc] ?? "").trim()))]
              .sort()
              .slice(0, 300)
          : [];
    L += `<div class="bx"><h4>2. Análise</h4><label>Categoria (o que contar)${sel("cat", c.cat, cs, "parSet('cat',this.value)")}</label><label>Medida${sel("val", c.val, [["", "Contagem de registros"]].concat(cs.map(([i, n]) => [i, "Soma de " + n])), "parSet('val',this.value)")}</label><label>Filtrar por (opcional)${sel("fc", c.fc, [["", "— sem filtro —"]].concat(cs), "parSet('fc',this.value)")}</label>${c.fc !== "" ? `<label>Valor${sel("fv", c.fv, [["", "— escolha —"]].concat(fvs.map((v) => [v, v || "(vazio)"])), "parSet('fv',this.value)")}</label>` : ""}<label>Categorias exibidas${sel(
      "top",
      c.top,
      [5, 8, 10, 15, 20, 30].map((n) => [n, "Top " + n]),
      "parSet('top',this.value)",
    )}</label></div>`;
  }
  let R =
    S.pdSource === "indicadores"
      ? '<p class="h" style="padding:14px">Cadastre pelo menos um indicador com nome e meta para gerar o Pareto automaticamente.</p>'
      : '<p class="h" style="padding:14px">Carregue ou cole os dados para gerar o Pareto.</p>';
  if (d) {
    const r = parCalc(),
      va = r.out.filter((x) => x.A && !/^Outros/.test(x.k)).length;
    R = `<div style="padding:10px 14px;overflow-x:auto"><div style="display:flex;align-items:center;gap:10px;border:1px solid var(--c3);border-radius:6px;padding:6px 10px;margin-bottom:8px"><img src="${LOGO}" alt="" style="height:38px"><div style="flex:1;text-align:center"><b style="font-size:16px;color:#3F4A52">Diagrama de Pareto – ${esc(d.cols[c.cat])}</b><div class="h">${c.val === "" ? "Contagem de registros" : "Soma de " + esc(d.cols[c.val])}${c.fc !== "" && c.fv !== "" ? " | " + esc(d.cols[c.fc]) + " = " + esc(c.fv) : ""} | ${r.n.toLocaleString("pt-BR")} linhas | ${new Date().toLocaleDateString("pt-BR")}</div></div></div>${r.tot ? parSvg(r) + `<p class="h" style="text-align:left"><b>${va}</b> de ${r.m} categorias concentram cerca de 80% do total (barras azuis).</p><table style="width:100%;border-collapse:collapse"><tr><th>Categoria</th><th>Qtd</th><th>%</th><th>% acum.</th><th>Classe</th></tr>${r.out.map((x) => `<tr><td>${esc(x.k)}</td><td>${nf(x.v)}</td><td>${nf(x.p)}%</td><td>${nf(x.a)}%</td><td>${x.A ? "A (vital)" : "B"}</td></tr>`).join("")}</table><div class="rw" style="margin-top:8px"><button class="l" onclick="parCopy()">Copiar tabela</button></div>` : '<p class="h">Nenhum dado para esta combinação.</p>'}</div>`;
  }
  return `<div style="display:flex;flex-direction:column;gap:10px">${L}<div class="arr">${R}</div></div>`;
}

async function restoreExamplesFromBackup(manual) {
  try {
    const response = await fetch("./backup_dados_PIQ_public.json", {
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Não foi possível acessar o arquivo de backup.");
    const backup = await response.json();
    let examples = JSON.parse(backup.sgq_p3 || "[]");
    if (!Array.isArray(examples)) throw new Error("O backup não contém uma lista de processos.");
    examples = examples.filter((p) => /^EXEMPLO-/i.test(p?.info?.codigo || ""));
    if (!examples.length) throw new Error("Nenhum exemplo no backup.");

    const fromBackup = new Map(
      normProcs(examples).map((p) => [p.info.codigo.toUpperCase(), p]),
    );
    const isPlaceholder = (p) =>
      /^Processo de exemplo \d+$/.test(p.info.nome || "") ||
      p.info.nome === "Novo processo de exemplo" ||
      (p.info.nome || "").includes("(exemplo fict");
    let restored = 0;
    S.procs = S.procs.map((p) => {
      const code = (p.info.codigo || "").toUpperCase();
      const example = fromBackup.get(code);
      if (!example) return p;
      fromBackup.delete(code);
      if (!isPlaceholder(p)) return p;
      restored++;
      return example;
    });
    const missing = Array.from(fromBackup.values());
    S.procs.push(...missing);
    restored += missing.length;
    if (restored) {
      save();
      route();
    }
    if (manual) {
      msg(
        restored
          ? restored + " exemplo(s) restaurado(s) do backup."
          : "Os exemplos do backup já estão na lista.",
      );
    }
  } catch (e) {
    console.error("Não foi possível restaurar os exemplos do backup.", e);
    msg("Não foi possível restaurar os exemplos: " + e.message);
  }
}
restoreExamplesFromBackup(false);
function np() {
  const p = blank();
  p.info.dono = UNM || "Responsável pelo processo";
  p.info.area = USA;
  S.procs.push(p);
  save();
  sw(S.procs.length - 1);
}
function lx() {
  const p = ex();
  p.info.codigo = "EXEMPLO-" + String(S.procs.length + 1).padStart(3, "0");
  p.info.nome = "Novo processo de exemplo";
  S.procs.push(normProcs([p])[0]);
  save();
  sw(S.procs.length - 1);
}
regDoc = function () {
  const i = P().info,
    val = (x) => (fl(x) ? esc(x) : "—"),
    field = (label, key, value) =>
      `<div class="doc-field" role="button" tabindex="0" aria-label="Editar ${label}" onclick="rgEdit('${key}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();rgEdit('${key}')}"><dt>${label}</dt><dd>${value}</dd></div>`,
    section = (title, key, html) =>
      `<section class="doc-section"><h3>${title}</h3><div class="doc-field doc-copy" role="button" tabindex="0" aria-label="Editar ${title}" onclick="rgEdit('${key}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();rgEdit('${key}')}">${html}</div></section>`,
    abr =
      i.abr === "sim"
        ? "Abrange outras áreas: " + ((i.abrAreas || []).join(", ") || "—")
        : i.abr === "nao"
          ? "Somente a própria área."
          : "—";
  return `<article class="record-document"><header class="record-document-head"><img src="${LOGO}" height="42" alt="HCFMUSP"><div><span>PIQ · Plataforma Integrada da Qualidade</span><h2>Documento de Registro do Processo</h2></div><div class="doc-version"><small>Versão</small><b>${val(i.versao)}</b></div></header><dl class="doc-metadata">${field("Código", "codigo", val(i.codigo))}${field("Data", "dataReg", val(mA(i.dataReg) || mA(tdy())))}${field("Processo", "nome", val(i.nome))}${field("Validade", "revisao", val(mA(i.revisao)))}${field("Área de origem", "area", val(areasTxt(i)))}${field("Responsável", "dono", val(i.dono || UNM))}</dl>${section("Objetivo", "objetivo", val(i.objetivo))}${section("Abrangência", "abr", val(abr))}${section("Escopo", "esc", `<p><b>Início:</b> ${val(i.escopoIni)}</p><p><b>Término:</b> ${val(i.escopoFim)}</p>`)}<p class="doc-hint">Clique em um campo para editar. O documento acompanha as alterações do cadastro.</p></article>`;
};
route();
try {
  if (window.parent !== window)
    window.parent.postMessage({ tipo: "sgq:pronto" }, HOST_ORIGEM || "*");
} catch (e) {}

function D() {
  if (S.arDk !== S.areaEd || !S.arD) {
    const ed = S.areaEd;
    S.arDk = ed;
    S.arD =
      ed === "new"
        ? {
            ma: "",
            se: "",
            sg: "",
            rs: "",
            cg: "",
            at: true,
            tp: S.areaTp || "area",
            vd: S.areaVd ? [S.areaVd] : [],
            pos: S.areaPos || "l",
          }
        : (() => {
            const a = aN(ESTR[ed]);
            a.vd = a.vd.slice();
            return a;
          })();
  }
  return S.arD;
}
const canArea = () => true;
function areaEdit(i, g) {
  S.areaEd = i;
  S.arDk = undefined;
  S.areaDel = null;
  S.areaTp = "";
  S.areaVd = "";
  S.areaPos = "";
  renderAreas();
}
function areaNew(tp, di, pos) {
  S.areaEd = "new";
  S.arDk = undefined;
  S.arL = 0;
  S.areaDel = null;
  S.areaTp = tp;
  S.areaVd = di >= 0 && ESTR[di] ? ESTR[di][1] : "";
  S.areaPos = pos || "l";
  renderAreas();
}
function arPick(v) {
  if (v === "new") return areaNew("area", -1, "l");
  if (v === "") return arClose();
  areaEdit(+v);
}
function arClose() {
  S.areaEd = null;
  S.arDk = undefined;
  renderAreas();
}
function arSet(k, v) {
  D()[k] = v;
}
function togVd(n, c) {
  const d = D(),
    q = new Set(d.vd);
  c ? q.add(n) : q.delete(n);
  d.vd = [...q];
}
function descOf(n) {
  const q = new Set([n]);
  let ch = true;
  while (ch) {
    ch = false;
    ESTR.forEach((x) => {
      if (!q.has(x[1]) && (x[7] || []).some((p) => q.has(p))) {
        q.add(x[1]);
        ch = true;
      }
    });
  }
  return q;
}
function saveArea() {
  if (!canArea()) return msg("Não foi possível salvar a unidade.");
  const d = D(),
    i = S.areaEd,
    se = fl(d.se),
    tp = d.tp,
    vd = (d.vd || []).slice(),
    pos = d.pos || "l",
    ma =
      fl(d.ma) ||
      (tp === "dir"
        ? "Direção"
        : tp === "transv"
          ? "Assessoria"
          : vd[0] || "Geral"),
    row = [ma, se, fl(d.sg), fl(d.rs), d.at !== false, fl(d.cg), tp, vd, pos];
  if (!se) return msg("Preencha o nome da unidade.");
  if (ESTR.some((x, j) => j !== i && x[1].toLowerCase() === se.toLowerCase()))
    return msg("Já existe uma unidade com esse nome.");
  if (i !== "new") {
    const old = ESTR[i][1];
    if (old !== se) {
      S.procs.forEach((p) => {
        if (p.info.area === old) p.info.area = se;
        if (p.info.abrAreas)
          p.info.abrAreas = p.info.abrAreas.map((a) => (a === old ? se : a));
      });
      DOCS.forEach((x) => {
        if (x.area === old) x.area = se;
      });
      ESTR.forEach((x) => {
        if (Array.isArray(x[7])) x[7] = x[7].map((n) => (n === old ? se : n));
      });
      CONEX.forEach((c) => {
        if (c.a === old) c.a = se;
        if (c.b === old) c.b = se;
      });
      saveCon();
      save();
      saveDocs();
    }
    ESTR[i] = row;
    S.areaEd = i;
  } else {
    let k = -1;
    ESTR.forEach((x, j) => {
      if (x[0] === ma) k = j;
    });
    ESTR.splice(k < 0 ? ESTR.length : k + 1, 0, row);
    S.areaEd = ESTR.indexOf(row);
  }
  saveEstr();
  S.arDk = undefined;
  renderAreas();
  msg("Unidade salva: " + se);
}
function delArea(i) {
  if (!canArea()) return;
  const a = aN(ESTR[i]);
  S.areaDel = null;
  if (ESTR.some((x) => (x[7] || []).includes(a.se))) {
    renderAreas();
    return msg(
      "Esta unidade tem outras vinculadas a ela. Mude o vínculo delas primeiro.",
    );
  }
  if (areaUso(a.se)) {
    renderAreas();
    return msg("Esta unidade está em uso. Inative em vez de excluir.");
  }
  ESTR.splice(i, 1);
  CONEX = CONEX.filter((c) => c.a !== a.se && c.b !== a.se);
  saveCon();
  saveEstr();
  S.areaEd = null;
  S.arDk = undefined;
  renderAreas();
  msg("Unidade excluída: " + a.se);
}
function estSvg() {
  const Q = canArea(),
    U = ESTR.map((x, i) => Object.assign(aN(x), { i })),
    by = {};
  U.forEach((u) => (by[u.se] = u));
  const pv = (u) => (u.vd || []).filter((n) => by[n] && n !== u.se),
    isR = (u) => !pv(u).length,
    sel =
      typeof S.areaEd === "number" && ESTR[S.areaEd] ? ESTR[S.areaEd][1] : null;
  const G = U.filter((u) => pv(u).length > 1 && pv(u).every((n) => isR(by[n]))),
    gm = new Set(G.map((u) => u.se)),
    lp = (u) => {
      const p = pv(u);
      return p.length && !gm.has(u.se) ? p[0] : null;
    };
  const seen = new Set(),
    pos = {},
    orf = [];
  let tl = "",
    bx = "",
    ln = "";
  const subs = (n, d, o) => {
    U.filter((u) => lp(u) === n).forEach((u) => {
      if (seen.has(u.se)) return;
      seen.add(u.se);
      o.push({ u, d });
      subs(u.se, d + 1, o);
    });
  };
  const build = (u, d) => {
    seen.add(u.se);
    const t = { u, d, k: [], L: [], R: [] };
    U.filter((c) => lp(c) === u.se).forEach((c) => {
      if (seen.has(c.se)) return;
      if (c.pos === "e" || c.pos === "d") {
        seen.add(c.se);
        const st = { u: c, s: [] };
        subs(c.se, 0, st.s);
        (c.pos === "e" ? t.L : t.R).push(st);
      } else t.k.push(build(c, d + 1));
    });
    return t;
  };
  const nl = (t) => t.k.length || t.L.length || t.R.length,
    dm = (t) =>
      t.d === 0 && nl(t)
        ? [260, 46, "top"]
        : t.d <= 2 && nl(t)
          ? [210, 44, "big"]
          : nl(t)
            ? [140, 42, "mid"]
            : [140, 38, "leaf"];
  const sH = (a) =>
      a.reduce(
        (q, x) => q + 30 + (x.s.length ? 8 + x.s.length * 32 : 0) + 12,
        0,
      ),
    ex = (a) => (a.length ? 182 : 0);
  const ms = (t) => {
    t.k.forEach((k) => ms(k));
    const n = t.k.length;
    t.kw = t.k.reduce((q, k) => q + k.w, 0) + 14 * Math.max(0, n - 1);
    t.w = Math.max(dm(t)[0], t.kw, 2 * Math.max(ex(t.L), ex(t.R)) + 8);
  };
  const FS = { top: 14, big: 13, mid: 11, leaf: 11, staff: 10, sub: 9 };
  function wr(text, width) {
    const value = String(text || "").trim();
    if (!value) return [];
    const limit = Math.max(8, Number(width) || 8);
    const words = value.split(/\s+/);
    const lines = [];
    let line = "";
    words.forEach((word) => {
      const next = line ? line + " " + word : word;
      if (next.length > limit && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    });
    if (line) lines.push(line);
    return lines;
  }
  const chartColors = {
    branch: "var(--az)",
    support: "#236c73",
    leaf: "#edf4f4",
    leafBorder: "#c5dada",
    leafText: "#35565c",
    connection: "#84969c",
    selected: "#c89a3c",
  };
  const bxn = (u, x, y, w, h, kd) => {
    const fs = FS[kd],
      sd = kd !== "leaf" && kd !== "sub",
      on = S.areaEd === u.i,
      L = wr(u.se, Math.max(8, Math.floor((w - 12) / (fs * 0.56)))),
      c0 = L.length,
      fill = sd
        ? chartColors.branch
        : kd === "sub"
          ? chartColors.support
          : chartColors.leaf,
      stroke = on
        ? chartColors.selected
        : sd || kd === "sub"
          ? "none"
          : chartColors.leafBorder,
      textColor = sd || kd === "sub" ? "#fff" : chartColors.leafText;
    pos[u.se] = { cx: x + w / 2, cy: y + h / 2, h, w };
    return `<g style="cursor:pointer" onclick="areaEdit(${u.i})" opacity="${u.at ? 1 : 0.55}"><title>${esc(u.se)}${u.rs ? " — " + esc(u.rs) : " — sem responsável"}</title><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${kd === "sub" ? 3 : 5}" fill="${fill}" stroke="${stroke}" stroke-width="${on ? 3 : 1}"${u.at ? "" : ' stroke-dasharray="4 3"'}/>${L.map((t, n) => `<text x="${x + w / 2}" y="${y + h / 2 + (n - (c0 - 1) / 2) * (fs + 2) + fs * 0.35}" text-anchor="middle" font-size="${fs}" font-weight="${sd ? 700 : 600}" fill="${textColor}">${esc(t)}</text>`).join("")}${!u.rs && u.at ? `<circle cx="${x + w - 6}" cy="${y + 6}" r="3.5" fill="#CE0037"/>` : ""}</g>`;
  };
  const l1 = (a, b, c, d) =>
    `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${chartColors.connection}" stroke-width="1.2"/>`;
  const place = (t, cx, y) => {
    const [w, h, kd] = dm(t);
    bx += bxn(t.u, cx - w / 2, y, w, h, kd);
    const sh = Math.max(sH(t.L), sH(t.R)),
      end = y + h + (sh ? sh + 2 : 0);
    [
      [t.L, -1],
      [t.R, 1],
    ].forEach(([arr, sd]) => {
      let sy = y + h + 14;
      arr.forEach((x) => {
        const b0 = sd < 0 ? cx - 30 - 112 : cx + 30;
        bx += bxn(x.u, b0, sy, 112, 30, "staff");
        tl += l1(cx, sy + 15, sd < 0 ? b0 + 112 : b0, sy + 15);
        if (x.s.length) {
          const bl = sd > 0 ? b0 + 10 : b0 + 102;
          tl += l1(bl, sy + 30, bl, sy + 38 + (x.s.length - 1) * 32 + 13);
          x.s.forEach((z, j) => {
            const sx = sd > 0 ? b0 + 22 : b0 - 42,
              s2 = sy + 38 + j * 32;
            bx += bxn(z.u, sx, s2, 132, 26, "sub");
            tl += l1(bl, s2 + 13, sd > 0 ? sx : sx + 132, s2 + 13);
          });
        }
        sy += 30 + (x.s.length ? 8 + x.s.length * 32 : 0) + 12;
      });
    });
    let bt = end;
    if (t.k.length) {
      const ky = y + h + (sh ? 14 + sh : 0) + 30,
        bb = ky - 14;
      tl += l1(cx, y + h, cx, bb);
      let x0 = cx - t.kw / 2;
      const cs = t.k.map((k) => {
        const kc = x0 + k.w / 2;
        x0 += k.w + 14;
        return kc;
      });
      tl += l1(cs[0], bb, cs[cs.length - 1], bb);
      t.k.forEach((k, j) => {
        tl += l1(cs[j], bb, cs[j], ky);
        bt = Math.max(bt, place(k, cs[j], ky));
      });
    } else if (sh) tl += l1(cx, y + h, cx, end);
    return bt;
  };
  const items = [];
  G.forEach((M) => {
    const ps = pv(M).map((n) => by[n]);
    if (seen.has(M.se) || ps.some((p) => seen.has(p.se))) return;
    ps.forEach((p) => seen.add(p.se));
    const t = build(M, 1);
    ms(t);
    items.push({ g: ps, t, w: Math.max(ps.length * 280 - 20, t.w) });
  });
  U.filter(isR).forEach((u) => {
    if (seen.has(u.se)) return;
    const t = build(u, 0);
    if (!nl(t)) {
      orf.push(u);
      return;
    }
    ms(t);
    items.push({ t, w: t.w });
  });
  U.forEach((u) => {
    if (!seen.has(u.se) && !orf.includes(u)) orf.push(u);
  });
  const GP = 30,
    top = 10;
  let X = 20,
    bt = top + 46;
  items.forEach((it) => {
    const cx = X + it.w / 2;
    if (it.g) {
      const n = it.g.length,
        x0 = cx - (n * 280 - 20) / 2,
        bb = top + 66;
      it.g.forEach((p, j) => {
        const pc = x0 + j * 280 + 130;
        bx += bxn(p, pc - 130, top, 260, 46, "top");
        tl += l1(pc, top + 46, pc, bb);
      });
      tl +=
        l1(x0 + 130, bb, x0 + (n - 1) * 280 + 130, bb) +
        l1(cx, bb, cx, bb + 22);
      bt = Math.max(bt, place(it.t, cx, bb + 22));
    } else bt = Math.max(bt, place(it.t, cx, top));
    X += it.w + GP;
  });
  const W = Math.max(X - GP + 20, 560);
  let H = bt + 24,
    bg = "";
  if (orf.length) {
    const per = Math.max(1, Math.floor((W - 20) / 154)),
      yb = bt + 30,
      rw = Math.ceil(orf.length / per);
    bg = `<rect x="4" y="${yb}" width="${W - 8}" height="${28 + rw * 46 + 6}" rx="8" fill="#F4F6F7" stroke="#A2AAAD" stroke-dasharray="5 4"/><text x="14" y="${yb + 18}" font-size="11" font-weight="700" fill="#5B6770">SEM VÍNCULO DEFINIDO (escolha o superior na aba Posição)</text>`;
    orf.forEach((u, k) => {
      bx += bxn(
        u,
        14 + (k % per) * 154,
        yb + 28 + Math.floor(k / per) * 46,
        140,
        38,
        "leaf",
      );
    });
    H = yb + 28 + rw * 46 + 16;
  }
  const seg = (a, b, col, dash, w, op, mk, lab) => {
    const p = pos[a],
      q = pos[b];
    if (!p || !q) return "";
    let d, mx_, my_;
    if (Math.abs(p.cy - q.cy) < 2) {
      if (Math.abs(p.cx - q.cx) < 2) return "";
      const y1 = p.cy + p.h / 2;
      d = `M${p.cx} ${y1}C${p.cx} ${y1 + 38} ${q.cx} ${y1 + 38} ${q.cx} ${y1}`;
      mx_ = (p.cx + q.cx) / 2;
      my_ = y1 + 29;
    } else if (Math.abs(p.cx - q.cx) < 2) {
      const xr = p.cx + p.w / 2;
      d = `M${xr} ${p.cy}C${xr + 30} ${p.cy} ${xr + 30} ${q.cy} ${xr} ${q.cy}`;
      mx_ = xr + 22;
      my_ = (p.cy + q.cy) / 2;
    } else {
      const dw = p.cy < q.cy,
        sy = dw ? p.cy + p.h / 2 : p.cy - p.h / 2,
        ey = dw ? q.cy - q.h / 2 : q.cy + q.h / 2,
        m = (sy + ey) / 2;
      d = `M${p.cx} ${sy}C${p.cx} ${m} ${q.cx} ${m} ${q.cx} ${ey}`;
      mx_ = (p.cx + q.cx) / 2;
      my_ = m;
    }
    return (
      `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" opacity="${op}"${dash ? ' stroke-dasharray="6 4"' : ""}${mk ? ` marker-end="url(#${mk})"` : ""}/>` +
      (lab
        ? `<text x="${mx_}" y="${my_}" text-anchor="middle" font-size="10" font-weight="700" fill="${col}" style="paint-order:stroke;stroke:#fff;stroke-width:3px">${esc(lab)}</text>`
        : "")
    );
  };
  const NC = {
      "Reporta a": ["#004F71", "ar1"],
      "Presta apoio a": ["#7A9A01", "ar2"],
      "Interage com": ["#CE0037", ""],
    },
    show = (a, b) => S.arAll || (sel && (a === sel || b === sel));
  U.filter((u) => pv(u).length > 1 && !gm.has(u.se)).forEach((u) =>
    pv(u)
      .slice(1)
      .forEach((p) => {
        ln += seg(p, u.se, "#3C4650", false, 1.2, 0.9, "", "");
      }),
  );
  CONEX.forEach((c) => {
    if (!show(c.a, c.b)) return;
    const inv = sel && (c.a === sel || c.b === sel),
      k = NC[c.nat] || NC["Interage com"];
    ln += seg(
      c.a,
      c.b,
      k[0],
      false,
      inv ? 2.4 : 1.6,
      sel ? (inv ? 1 : 0.3) : 0.8,
      k[1],
      inv ? c.nat : "",
    );
  });
  autoCon()
    .filter(
      (x) =>
        !CONEX.some(
          (c) => (c.a === x.a && c.b === x.b) || (c.a === x.b && c.b === x.a),
        ) && show(x.a, x.b),
    )
    .forEach((x) => {
      const inv = sel && (x.a === sel || x.b === sel);
      ln += seg(
        x.a,
        x.b,
        "#5B6770",
        true,
        inv ? 2 : 1.2,
        sel ? (inv ? 1 : 0.3) : 0.6,
        "",
        inv ? x.n + " proc." : "",
      );
    });
  const sc = U.filter(
      (u) =>
        u.tp === "transv" &&
        u.at &&
        !CONEX.some((c) => c.a === u.se || c.b === u.se) &&
        !autoCon().some((x) => x.a === u.se || x.b === u.se),
    ).length,
    si = typeof S.areaEd === "number" ? S.areaEd : -1;
  const tbar = Q
    ? `<div class="rw" style="flex-wrap:wrap;margin-bottom:8px"><button class="g" onclick="areaNew('dir',-1,'l')">+ Unidade no topo</button>${si >= 0 ? `<button class="l" onclick="areaNew('area',${si},'l')">+ Subordinada a «${esc((ESTR[si][1] || "").slice(0, 22))}»</button><button class="l" onclick="areaNew('transv',${si},'e')">+ Assessoria à esquerda</button><button class="l" onclick="areaNew('transv',${si},'d')">+ Assessoria à direita</button>` : ""}</div>`
    : "";
  const lg = `${tbar}<div class="rw" style="gap:12px;font-size:11px;color:var(--c1);margin-bottom:6px;flex-wrap:wrap"><span><b style="color:#004F71">━▶</b> reporta a</span><span><b style="color:#7A9A01">━▶</b> presta apoio a</span><span><b style="color:#CE0037">━</b> interage com</span><span><b style="color:#5B6770">┅</b> pelos processos</span><label style="flex-direction:row;align-items:center;gap:4px;font-weight:400"><input type="checkbox" style="width:auto"${S.arAll ? " checked" : ""} onchange="S.arAll=this.checked;renderAreas()">mostrar todas as conexões</label></div><p class="h" style="text-align:left;margin:0 0 6px">Clique em uma caixa para editar e ver as conexões dela. <span style="color:#CE0037">●</span> = sem responsável.${sc ? ` <b style="color:var(--vm)">${sc} assessoria(s) sem conexão.</b>` : ""}</p>`;
  return (
    lg +
    `<svg class="org-chart" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;max-width:${Math.round(W * 1.2)}px;font-family:Arial,sans-serif"><defs><marker id="ar1" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#004F71"/></marker><marker id="ar2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#7A9A01"/></marker></defs>${bg}<g class="org-chart-content">${tl}${ln}${bx}</g></svg>`
  );
}
function renderAreas() {
  const Q = canArea();
  let ed = S.areaEd == null ? null : S.areaEd;
  if (typeof ed === "string" && ed !== "new") {
    ed = S.areaEd = null;
  }
  if (typeof ed === "number" && !ESTR[ed]) ed = S.areaEd = null;
  S.arL = S.arL || 0;
  S.arT = S.arT || 0;
  const has = ed !== null,
    d = has ? D() : null,
    TL = ["1 · Dados", "2 · Posição", "3 · Conexões"];
  const pick = `<div class="rw" style="align-items:center;flex-wrap:wrap"><button class="g" onclick="arPick('new')">+ Novo cadastro</button>${S.arBack ? '<button class="l" onclick="S.arBack=0;setMod(\'mapa\')">‹ Voltar ao processo</button>' : ""}<span class="h" style="text-align:left;flex:1">${!has ? "" : ed === "new" ? "Preenchendo uma nova unidade." : "Editando: <b>" + esc(d.se || "—") + "</b>"}</span></div>`;
  const inp = (l, k, v) =>
    `<label>${l}<input value="${esc(v)}" oninput="arSet('${k}',this.value)"></label>`;
  const foot =
    has && Q
      ? `<div class="rw" style="flex-wrap:wrap"><button class="b" onclick="saveArea()">Salvar unidade</button><button class="l" onclick="arClose()">Cancelar</button>${ed !== "new" ? (S.areaDel === ed ? `<button class="x" style="color:var(--vm);border-color:var(--vm)" onclick="delArea(${ed})">Confirmar exclusão</button>` : `<button class="x" onclick="askDelArea(${ed})">Excluir</button>`) : ""}</div>`
      : "";
  let h;
  if (!has)
    h =
      pick +
      `<p class="h">Clique em <b>+ Novo cadastro</b> para incluir uma unidade, ou clique em uma linha da aba Responsáveis (à direita) ou em uma caixa da Estrutura para editar.${Q ? "" : ""}</p>`;
  else if (S.arL === 0) {
    const u = ed !== "new" ? areaUso(d.se) : 0;
    h =
      pick +
      `<label>1. Grupo (para agrupar nas listas)<input list="arML" value="${esc(d.ma)}" placeholder="Ex.: Assistencial" oninput="arSet('ma',this.value)"><datalist id="arML">${grps()
        .map((m) => `<option value="${esc(m)}">`)
        .join("")}</datalist></label>` +
      inp("2. Setor / Área *", "se", d.se) +
      `<label>3. Tipo<select onchange="arSet('tp',this.value)">${[
        ["dir", "Diretoria / Direção"],
        ["area", "Área / Setor"],
        ["transv", "Área transversal / Assessoria"],
      ]
        .map(
          ([v, n]) =>
            `<option value="${v}"${d.tp === v ? " selected" : ""}>${n}</option>`,
        )
        .join("")}</select></label>` +
      inp("4. Sigla (opcional)", "sg", d.sg) +
      inp("5. Responsável", "rs", d.rs) +
      inp("6. Cargo do responsável", "cg", d.cg) +
      `<label>7. Situação<select onchange="arSet('at',this.value==='1')"><option value="1"${d.at ? " selected" : ""}>Ativa</option><option value="0"${d.at ? "" : " selected"}>Inativa</option></select></label>` +
      (u
        ? `<p class="h">Em uso em ${u} item(ns). Se o nome mudar, os processos e documentos acompanham.</p>`
        : "") +
      `<button class="b" onclick="S.arL=1;renderAreas()">Próximo: Posição ›</button>`;
  } else if (S.arL === 1) {
    const ds = ed === "new" ? new Set() : descOf(ESTR[ed][1]),
      sup = ESTR.filter((x, j) => j !== ed && !ds.has(x[1]));
    h = `<label>Posição em relação ao superior<select onchange="arSet('pos',this.value)">${[
      ["l", "Abaixo do superior (linha hierárquica)"],
      ["e", "Assessoria, ao lado esquerdo do superior"],
      ["d", "Assessoria, ao lado direito do superior"],
    ]
      .map(
        ([v, n]) =>
          `<option value="${v}"${d.pos === v ? " selected" : ""}>${n}</option>`,
      )
      .join(
        "",
      )}</select></label><div class="bx"><h4>Vinculada a (superior)</h4><p class="h">Marque um superior. Marque dois quando a unidade responde a ambos (como a Chefia de Gabinete). Sem superior e sem subordinadas, ela aparece em “Sem vínculo definido”.</p><div style="max-height:240px;overflow:auto;border:1px solid var(--c3);border-radius:5px;padding:6px">${sup.map((x) => `<label style="flex-direction:row;align-items:center;gap:6px;font-weight:400"><input type="checkbox" style="width:auto" data-n="${esc(x[1])}"${d.vd.includes(x[1]) ? " checked" : ""} onchange="togVd(this.dataset.n,this.checked)">${esc(x[1])}</label>`).join("") || '<span class="h">Nenhuma outra unidade cadastrada.</span>'}</div></div><button class="b" onclick="S.arL=2;renderAreas()">Próximo: Conexões ›</button>`;
  } else h = conPanel(ed);
  if (has && S.arL < 2) h += foot;
  else if (has) h += foot;
  const pane =
    has && !Q
      ? `<p class="h" style="color:var(--vm);text-align:left"><b>Seu perfil (${esc(PFN())}) só consulta.</b> Para salvar, entre com o perfil Qualidade.</p><fieldset class="fs" disabled style="border:0;padding:0;display:flex;flex-direction:column;gap:10px">${h}</fieldset><button class="l" onclick="arClose()">Fechar</button>`
      : h;
  $("main").innerHTML =
    `<div class="tool">${Q ? '<button class="l" onclick="cpAreas()">Copiar tb_areas</button><button class="l" onclick="cpCon()">Copiar tb_conexoes</button>' : ""}<button class="l" onclick="window.print()">Imprimir / PDF</button><span class="h" style="flex:1;text-align:left">Cadastro de Áreas: unidade em uso não pode ser excluída, só inativada.</span></div><div class="grid map-grid"><section class="L"><div class="tabs">${TL.map((t, k) => `<button class="${S.arL === k ? "on" : ""}${has ? "" : " lk"}" onclick="${has ? `S.arL=${k};renderAreas()` : `msg('Selecione ou crie uma unidade primeiro.')`}">${t}</button>`).join("")}</div><div class="pane">${pane}</div></section><section class="R"><div class="tabs">${["Estrutura", "Responsáveis"].map((t, k) => `<button class="${S.arT === k ? "on" : ""}" onclick="S.arT=${k};renderAreas()">${t}</button>`).join("")}</div><div class="sc">${S.arT === 0 ? estSvg() : respT()}</div></section></div>`;
}

/* Vínculo Cadastro de Áreas <-> Abrangência do processo */
function novaAreaAbr() {
  if (!canArea()) return msg("Não foi possível salvar a unidade.");
  S.arBack = 1;
  S.mod = "areas";
  S.arL = 0;
  route();
  areaNew("area", -1, "l");
}
(function () {
  const _ab2 = abrBox;
  abrBox = function () {
    const q = canArea() && !ro();
    return (
      _ab2() +
      (q
        ? '<button type="button" class="l" style="margin:4px 0 8px;font-size:11px;padding:4px 8px" onclick="novaAreaAbr()">+ Cadastrar novo setor e incluir nesta abrangência</button>'
        : canArea()
          ? ""
          : '<p class="h">Setor não está na lista? Cadastre em Cadastro de Áreas.</p>')
    );
  };
  const _sa = saveArea;
  saveArea = function () {
    if (!canArea()) return _sa();
    const d = D(),
      n = fl(d.se),
      eraNovo = S.areaEd === "new",
      t0 = ESTR.length;
    _sa();
    if (S.arBack && n && eraNovo && ESTR.length === t0 + 1) {
      const p = P();
      p.info.abrAreas = p.info.abrAreas || [];
      if (!p.info.abrAreas.includes(n)) p.info.abrAreas.push(n);
      p.info.abr = "sim";
      save();
      msg("Setor salvo e incluído na abrangência do processo: " + n);
    }
  };
})();

/* ===== AJUSTES 15/10 (1 área no cadastro · 2 SIPOC opcional · 3/8 ampliar em popup · 4 progresso · 5 RACI por área · 6 SIPOC planilha · 7 FMEA/5W2H + Ishikawa) ===== */
document.head.insertAdjacentHTML(
  "beforeend",
  "<style>.sheet{border-collapse:collapse;width:100%;font-size:12px;background:#fff}.sheet th,.sheet td{border:1px solid #b9c4cc;padding:3px 6px;vertical-align:top}.sheet thead th{background:#e8eef2;color:#3F4A52;text-align:center;font-weight:700}.sheet thead tr.h2 th{background:var(--az);color:#fff}.sheet .rn{background:#e8eef2;color:#5B6770;text-align:center;width:28px}.sheet tr.clk{cursor:pointer}.sheet tr.clk:hover td{background:#fff7d6}</style>",
);
/* 1 · área no topo do cadastro */
function areaTop() {
  const p = P();
  return `<div class="bx" style="border-color:var(--vd)"><h4>Área do processo</h4><p class="h">Escolha a área para a qual este processo está sendo mapeado (um mesmo usuário pode cadastrar para várias áreas).</p>${areaSel(p.info.area, `setI('area',this.value)`)}${isQ() ? areaExtra() : ""}</div>`;
}
/* 5 · RACI por área (lista suspensa) */
function raciList(v) {
  return String(v || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}
function raciSel(i, q, l, v) {
  const cur = raciList(v),
    G = {};
  ESTR.forEach((x) => {
    if (x[4] === false || cur.includes(x[1])) return;
    (G[x[0]] = G[x[0]] || []).push(x[1]);
  });
  return `<div style="flex:1 1 45%;min-width:130px"><b style="font-size:12px">${l}</b><div style="display:flex;flex-wrap:wrap;gap:3px;margin:2px 0">${cur.map((a) => `<span style="background:#E8F4FB;border:1px solid var(--az);border-radius:10px;padding:1px 6px;font-size:11px">${esc(a)} <a href="#" style="text-decoration:none;color:var(--vm)" data-a="${esc(a)}" onclick="raciDel(${i},'${q}',this.dataset.a);return false">✕</a></span>`).join("")}</div><select onchange="raciAdd(${i},'${q}',this.value)"><option value="">＋ área…</option>${Object.keys(
    G,
  )
    .map(
      (m) =>
        `<optgroup label="${esc(m)}">${G[m].map((a) => `<option value="${esc(a)}">${esc(a)}</option>`).join("")}</optgroup>`,
    )
    .join("")}</select></div>`;
}
function raciAdd(i, q, a) {
  if (!a) return;
  const s = P().steps[i],
    c = raciList(s[q]);
  if (!c.includes(a)) c.push(a);
  setE(i, q, c.join(", "));
  pane();
  if ($("md2").style.display === "flex") editNode(s.id);
}
function raciDel(i, q, a) {
  const s = P().steps[i];
  setE(
    i,
    q,
    raciList(s[q])
      .filter((x) => x !== a)
      .join(", "),
  );
  pane();
  if ($("md2").style.display === "flex") editNode(s.id);
}
/* 4 · barra de progresso (sempre visível no topo da coluna de cadastro) */
function progCalc() {
  const p = P(),
    i = p.info,
    f = flow(),
    r = f.filter((s) => !["term", "conn", "nota"].includes(s.t) && fl(s.txt)),
    fm = p.fmea || [],
    kp = p.kpi || [];
  const A = [
    ["Processo", [i.codigo, i.nome, i.objetivo, i.area].filter(fl).length / 4],
    ["SIPOC", SP.filter((s) => spData(p)[s[0]].length).length / 5],
    [
      "Etapas",
      Math.min(1, r.length / 2) * 0.5 +
        (r.length ? (r.filter((s) => fl(s.resp)).length / r.length) * 0.5 : 0),
    ],
    [
      "FMEA",
      fm.length
        ? fm.filter((x) => fl(x.falha) && x.S && x.O && x.D).length / fm.length
        : 0,
    ],
    [
      "Indicadores",
      kp.length
        ? kp.filter((k) => fl(k.nome) && fl(k.meta)).length / kp.length
        : 0,
    ],
  ].map(([n, v]) => [n, Math.round(v * 100)]);
  return { A, t: Math.round(A.reduce((a, x) => a + x[1], 0) / A.length) };
}
function progUpd() {
  const e = $("prog");
  if (!e || !S.procs.length) return;
  const { A, t } = progCalc(),
    c = t >= 100 ? "#7A9A01" : t >= 50 ? "#0077C8" : "#CE0037";
  const nav = [0, 2, 1, 3, 4, 6].filter((k) => k !== 6 || canVal());
  e.innerHTML = `<div class="map-progress"><div class="map-progress-head"><b>Progresso do cadastro</b><select aria-label="Ir para seção do cadastro" onchange="go(Number(this.value))">${nav.map((k) => `<option value="${k}"${S.tab === k ? " selected" : ""}>${TABS[k]}</option>`).join("")}</select><strong>${t}%</strong></div><div class="map-progress-track"><div style="width:${t}%;background:${c}"></div></div><div class="map-progress-stats">${A.map((x) => `<span>${x[0]} <b style="color:${x[1] >= 100 ? "#7A9A01" : "inherit"}">${x[1]}%</b></span>`).join("")}</div></div>`;
}
(function () {
  const _t = tabs;
  tabs = function () {
    _t();
    try {
      progUpd();
    } catch (e) {}
  };
  const _r = rt;
  rt = function () {
    _r();
    try {
      progUpd();
      popRefresh();
    } catch (e) {}
  };
})();
/* 6 · SIPOC em formato planilha */
function sipT() {
  const p = P(),
    f = flow(),
    cols = SP.map(([k]) =>
      (p.sipoc[k] || []).map((v, j) => [v, j]).filter((x) => fl(x[0])),
    ),
    n = Math.max(1, ...cols.map((c) => c.length)),
    L = "ABCDE";
  return `<div style="overflow:auto"><table class="sheet"><thead><tr><th class="rn"></th>${SP.map((s, k) => `<th>${L[k]}</th>`).join("")}</tr><tr class="h2"><th class="rn">#</th>${SP.map(([k, l, d, c]) => `<th>${c} · ${l}</th>`).join("")}</tr></thead><tbody>${Array.from(
    { length: n },
    (_, r) =>
      `<tr><td class="rn">${r + 1}</td>${SP.map(([k], ci) => {
        const it = cols[ci][r];
        if (!it) return "<td></td>";
        const ns = f
          .map((s, q) => [s, q + 1])
          .filter((x) => x[0].sp === k + "|" + it[1])
          .map((x) => x[1]);
        return `<td>${esc(it[0])}${ns.length ? ` <small style="color:var(--vd)">(etapa ${ns.join(", ")})</small>` : ""}</td>`;
      }).join("")}</tr>`,
  ).join("")}</tbody></table></div>`;
}
/* 7 · FMEA e 5W2H em planilha; clique abre a espinha de peixe preenchida */
function fmT() {
  const p = P(),
    f = flow(),
    ic = (r) => {
      const c = Object.values(r.ishi || {})
        .flat()
        .filter(fl).length;
      return c ? "🐟 " + c : "🐟";
    };
  return (
    (p.fmea.length
      ? `<p class="h np" style="text-align:left">Clique em uma linha para ver a espinha de peixe (Ishikawa) do risco.</p><div style="overflow:auto"><table class="sheet"><thead><tr><th class="rn">#</th><th>Etapa</th><th>Falha</th><th>Causa</th><th>Efeito</th><th>S</th><th>O</th><th>D</th><th>NPR</th><th>Ações recomendadas</th><th>Ishikawa</th></tr></thead><tbody>${p.fmea.map((r, i) => `<tr class="clk" onclick="ishiClick(${i})" title="Ver espinha de peixe"><td class="rn">${i + 1}</td><td>${f.findIndex((s) => s.id === r.e) + 1 || "—"}</td><td>${esc(r.falha)}</td><td>${esc(r.causa)}</td><td>${esc(r.efeito)}</td><td>${esc(r.S)}</td><td>${esc(r.O)}</td><td>${esc(r.D)}</td><td><b>${rpn(r)}</b></td><td>${esc(r.acoes)}</td><td style="text-align:center">${ic(r)}</td></tr>`).join("")}</tbody></table></div>`
      : '<p class="h">Nenhum risco cadastrado (aba FMEA / 5W2H).</p>') +
    '<h4 style="color:var(--az);margin:12px 0 4px">5W2H de melhoria do processo</h4>' +
    w2T()
  );
}
function w2T() {
  const p = P();
  return p.w2.length
    ? `<div style="overflow:auto"><table class="sheet"><thead><tr><th class="rn">#</th><th>Risco</th>${W2.map((x) => `<th>${x[1]}</th>`).join("")}</tr></thead><tbody>${p.w2
        .map((r, j) => {
          const ix = p.fmea.findIndex((q) => q.id === r.f);
          return `<tr class="${ix >= 0 ? "clk" : ""}" ${ix >= 0 ? `onclick="ishiClick(${ix})" title="Ver espinha de peixe do risco ${ix + 1}"` : ""}><td class="rn">${j + 1}</td><td>${riskNo(r.f)}${ix >= 0 ? " 🐟" : ""}</td>${W2.map(([k, , t]) => `<td>${esc(t === "date" ? dt(r[k]) : r[k])}</td>`).join("")}</tr>`;
        })
        .join("")}</tbody></table></div>`
    : '<p class="h">Nenhum 5W2H cadastrado.</p>';
}
function ishiRO(i, cl) {
  const h = ishiHTML(i),
    b = h
      .slice(h.indexOf('<div class="fw">'))
      .replace(/<button[\s\S]*?<\/button>/g, "")
      .replace(/<input /g, "<input readonly ");
  return `<div class="rw"><b style="flex:1;color:var(--az)">🐟 Espinha de peixe (Ishikawa) — risco ${i + 1}</b><button class="b" onclick="${cl}">✕ Fechar</button></div>${b}`;
}
function ishiClick(i) {
  if (!P().fmea[i]) return;
  ishiRow(i);
  $("md2").innerHTML =
    `<div class="mc" style="max-width:1100px">${ro() ? ishiRO(i, "closeM2()") : ishiHTML(i)}</div>`;
  $("md2").style.display = "flex";
}
/* 3 e 8 · "Ampliar" abre janela popup de verdade (pode ser arrastada para a segunda tela) */
let POPW = null,
  POPRT = 0;
function popContent() {
  const o = S.rt;
  S.rt = POPRT;
  try {
    const b = POPRT === 0 ? fluxTab(1) : tabC(1);
    if (POPRT === RT.indexOf("Anexos")) return b;
    return b
      .replace(/contenteditable="true"/g, "")
      .replace(/onblur="svDoc\(1\)"/g, "");
  } finally {
    S.rt = o;
  }
}
function openM() {
  const rtn = RT[S.rt] || "Visualização",
    t = (P().info.codigo || "") + " – " + (P().info.nome || ""),
    w = window.open(
      "",
      "ceac_pop",
      "width=1280,height=860,resizable=yes,scrollbars=yes",
    );
  if (!w)
    return msg(
      "O navegador bloqueou o popup. Permita popups para este site e clique em Ampliar de novo.",
    );
  POPW = w;
  POPRT = S.rt;
  const css = [...document.querySelectorAll("style")]
    .map((s) => s.textContent)
    .join("\n");
  w.document.open();
  w.document.write(
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(rtn)} · ${esc(t)}</title><style>${css}</style><style>@page{size:A4 landscape;margin:10mm}body{margin:0;background:#fff;display:block}</style></head><body><div style="position:sticky;top:0;z-index:4;background:#fff;border-bottom:1px solid #c3ccd2;padding:6px 10px;display:flex;gap:6px;align-items:center;flex-wrap:wrap"><b style="color:#004F71;flex:1">${esc(rtn)} — ${esc(t)}</b><button class="x" onclick="pz(-.25)">−</button><b id="pzv">100%</b><button class="x" onclick="pz(.25)">+</button><button class="x" onclick="pz(0)">Ajustar</button><button class="l" onclick="opener.popRefresh()">↻ Atualizar</button><button class="l" onclick="window.print()">Imprimir</button><button class="b" onclick="window.close()">✕ Fechar</button></div><div id="pc" style="padding:12px"></div><div id="ib" style="position:fixed;inset:0;background:rgba(0,79,113,.6);padding:14px;overflow:auto;z-index:9;display:none" onclick="if(event.target===this)ishiClose()"><div class="mc" id="ibc" style="max-width:1100px;margin:auto"></div></div></body></html>`,
  );
  w.document.close();
  w.z = 1;
  w.pz = (d) => {
    w.z = d ? Math.min(3, Math.max(0.5, w.z + d)) : 1;
    w.document.getElementById("pc").style.zoom = w.z;
    w.document.getElementById("pzv").textContent = Math.round(w.z * 100) + "%";
  };
  w.S = S;
  w.rt = () => rt();
  w.setDT = (value) => setDT(value);
  w.svDoc = (silent) => svDoc(silent, w.document);
  w.rsDoc = () => rsDoc();
  w.editNode = w.editLane = w.editTitle = () => {};
  w.ishiClose = () => {
    w.document.getElementById("ib").style.display = "none";
  };
  w.ishiClick = (i) => {
    if (!P().fmea[i]) return;
    w.document.getElementById("ibc").innerHTML = ishiRO(i, "ishiClose()");
    w.document.getElementById("ib").style.display = "block";
  };
  popRefresh();
  w.focus();
}
function popRefresh() {
  const w = POPW;
  if (!w || w.closed) return;
  const c = w.document.getElementById("pc");
  if (c) {
    c.innerHTML = popContent();
    c.style.zoom = w.z || 1;
  }
}

/* ===== PIQ · ajustes 18/11 ===== */
function mA(v) {
  const m = /^(\d{4})-(\d{2})/.exec(v || "");
  return m ? m[2] + "/" + m[1] : "";
}
function maskMA(v) {
  const d = String(v).replace(/\D/g, "").slice(0, 6);
  return d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d;
}
function setMA(k, v) {
  v = maskMA(v);
  if (!v) {
    setI(k, "");
    return;
  }
  const m = /^(\d{2})\/(\d{4})$/.exec(v);
  if (m && +m[1] >= 1 && +m[1] <= 12) setI(k, m[2] + "-" + m[1] + "-01");
}
function maInp(k, l) {
  const i = P().info;
  return `<label>${l}<input value="${esc(mA(i[k]))}" placeholder="MM/AAAA" maxlength="7" inputmode="numeric" oninput="this.value=maskMA(this.value);setMA('${k}',this.value)"></label>`;
}
verBox = function () {
  const i = P().info;
  return `<div class="bx"><h4>Versão, data e validade</h4><div class="rw"><label>Versão<input value="${esc(i.versao || "")}" placeholder="Ex.: 000" oninput="setI('versao',this.value)"></label>${maInp("dataReg", "Data (mês/ano)")}${maInp("revisao", "Validade (mês/ano)")}</div></div>`;
};
if (typeof askVal !== "function") {
  askVal = function () {};
}
const _av = askVal;
askVal = function (a) {
  _av(a);
  const e = $("vD");
  if (e) {
    e.type = "text";
    e.placeholder = "MM/AAAA";
    e.maxLength = 7;
    e.oninput = () => {
      e.value = maskMA(e.value);
    };
  }
};
if (typeof okVal !== "function") {
  okVal = function () {};
}
const _ok2 = okVal;
okVal = function (a) {
  const e = $("vD");
  if (e && e.type === "text" && e.value) {
    const m = /^(\d{2})\/(\d{4})$/.exec(e.value);
    if (!m) return msg("Use o formato MM/AAAA.");
    e.value = m[2] + "-" + m[1] + "-01";
  }
  _ok2(a);
};

/* documento de registro (aba Processo) */
function regDoc() {
  const i = P().info,
    v = (x) => (fl(x) ? esc(x) : '<span style="color:#A2AAAD">—</span>'),
    td = "padding:5px 8px;border:1px solid #b9c4cc;vertical-align:top",
    th = td + ";background:#e8eef2;color:#3F4A52;font-weight:700;width:18%",
    ab =
      i.abr === "sim"
        ? "Abrange outras áreas: " + ((i.abrAreas || []).join(", ") || "—")
        : i.abr === "nao"
          ? "Somente a própria área."
          : "",
    r = (a, b, c, d) =>
      `<tr><td style="${th}">${a}</td><td style="${td}">${b}</td><td style="${th}">${c}</td><td style="${td}">${d}</td></tr>`,
    sec = (t, x) =>
      `<h4 style="color:#004F71;margin:12px 0 3px">${t}</h4><div style="white-space:pre-wrap;font-size:12.5px">${x}</div>`;
  return `<div style="background:#fff;border:1px solid #A2AAAD;border-radius:6px;padding:14px;max-width:820px;margin:0 auto"><div style="display:flex;align-items:center;gap:12px;border-bottom:2px solid #0077C8;padding-bottom:8px;margin-bottom:10px"><img src="${LOGO}" height="46" alt="HCFMUSP"><div style="flex:1;text-align:center"><div style="font-size:11px;color:#5B6770">PIQ - Plataforma Integrada da Qualidade · CeAC</div><b style="font-size:17px;color:#004F71">Documento de Registro do Processo</b></div><div style="font-size:11px;text-align:right;color:#3F4A52">Versão<br><b>${esc(fl(i.versao) || "—")}</b></div></div><table style="width:100%;border-collapse:collapse;font-size:12.5px">${r("Código", v(i.codigo), "Data (mês/ano)", esc(mA(i.dataReg) || mA(tdy())))}${r("Processo", v(i.nome), "Validade (mês/ano)", v(mA(i.revisao)))}${r("Área / setor", v(i.area), "Responsável", v(i.dono || UNM))}</table>${sec("Objetivo", v(i.objetivo))}${sec("Abrangência", v(ab))}${sec("Escopo", `<b>Início:</b> ${v(i.escopoIni)}<br><b>Término:</b> ${v(i.escopoFim)}`)}<p class="h" style="margin-top:12px">Este documento se atualiza conforme o cadastro é preenchido. Em Etapas, a visualização passa a ser o fluxograma.</p></div>`;
}
const _rt3 = rt;

/* ordem das abas: Processo → Etapas → SIPOC → FMEA → Indicadores → Validação */
tabs = function () {
  const vis = [0, 2, 1, 3, 4, 6].filter((k) => k !== 6 || canVal());
  const tb = $("tb");
  tb.innerHTML = vis
    .map(
      (k) =>
        `<button class="${S.tab === k ? "on" : ""} ${can(k) ? "" : "lk"}" onclick="go(${k})" title="${can(k) ? "" : esc(why[Math.min(k, 3)])}">${TABS[k]}</button>`,
    )
    .join("");
  const collapsed = Boolean(S.navCollapsed);
  tb.classList.toggle("nav-collapsed", collapsed);
  tb.insertAdjacentHTML("beforeend", `<button type="button" class="tabs-toggle" aria-expanded="${!collapsed}" title="${collapsed ? "Expandir navegação" : "Recolher navegação"}" onclick="S.navCollapsed=!S.navCollapsed;tabs()">${collapsed ? "Expandir ▾" : "Recolher ▴"}</button>`);
  ftUpd();
  try {
    progUpd();
  } catch (e) {}
};
const _pn = pane;
pane = function () {
  _pn();
  const el = $("pn");
  if (!el) return;
  const k = S.tab,
    nb = [...el.querySelectorAll("button.b")]
      .filter((b) => /^go\(/.test(b.getAttribute("onclick") || ""))
      .pop(),
    NX = { 0: [2, "Etapas"], 1: [3, "FMEA / 5W2H"], 2: [1, "SIPOC"] }[k];
  if (nb && NX) {
    nb.setAttribute("onclick", "go(" + NX[0] + ")");
    nb.textContent = "Próximo: " + NX[1] + " ›";
  }
  if (k === 2) {
    const bs = ["addE()", "addN()", "impFlux()"].map((f) =>
        el.querySelector('button[onclick="' + f + '"]'),
      ),
      tx = ["Adicionar etapa", "Adicionar legenda", "Importar fluxograma"];
    if (bs.every(Boolean)) {
      const r = document.createElement("div");
      r.className = "rw";
      r.style.cssText =
        "flex-wrap:wrap;gap:8px;align-items:center;position:sticky;top:0;z-index:6;background:#fff;padding:6px 0;border-bottom:1px solid var(--c3)";
      bs.forEach((b, j) => {
        b.textContent = tx[j];
        b.className = "topb";
        b.style.cssText = "";
        r.appendChild(b);
      });
      el.insertBefore(r, el.firstChild);
    }
  }
  el.querySelectorAll("input.tx").forEach((x) => (x.maxLength = 50));
};
const _en2 = editNode;
editNode = function (id) {
  _en2(id);
  const m = $("md2");
  m.querySelectorAll(
    'input[placeholder^="Ex.: SoulMV"],input[placeholder^="Ex.: ROT"]',
  ).forEach((x) => (x.maxLength = 30));
  const t = m.querySelector("textarea");
  if (t) t.maxLength = 50;
};

/* caixas padronizadas (50 caracteres) e complementos (30 caracteres) */
const STD = {
    term: [170, 44],
    proc: [170, 50],
    io: [180, 54],
    man: [180, 54],
    doc: [170, 58],
    docs: [174, 62],
    db: [170, 64],
    arm: [170, 50],
    sis: [170, 60],
    sub: [180, 54],
    prep: [180, 54],
    atr: [170, 54],
    par: [190, 54],
    dec: [210, 90],
  },
  PD = { dec: 92, io: 56, man: 56, prep: 56, atr: 52, par: 50, sub: 44 };
nfit = function (s) {
  const d = s.t;
  if (d === "conn") return { w: 30, h: 30, L: [fl(s.txt).slice(0, 2) || "•"] };
  let t =
    (fl(s.txt) || "(sem descrição)") +
    (fl(s.leg) ? " (" + fl(s.leg) + ")" : "");
  if (t.length > 50) t = t.slice(0, 49) + "…";
  const z = STD[d] || [170, 50],
    c = Math.max(10, Math.floor((z[0] - (PD[d] || 30)) / CWD));
  let L = wrap(t, c);
  if (L.length > 3) {
    L = L.slice(0, 3);
    L[2] = L[2].slice(0, -1) + "…";
  }
  return { w: z[0], h: z[1], L };
};
extrasSvg = function (N, ori) {
  let o = "";
  N.forEach((n) => {
    const s = n.s,
      sis = fl(s.sist || (s.t === "sis" ? s.legTxt : "")).slice(0, 30),
      dr = fl(s.docRef).slice(0, 30),
      attached = Array.isArray(s.attached) ? s.attached : [];
    if (!sis && !dr && !attached.length) return;
    const cl = `onclick="editNode('${s.id}')"`,
      dw = Math.round(n.w * 0.4),
      dh = 44,
      rw = Math.round(n.w * 0.56),
      rh = 44,
      tt = (L, x, y, w) =>
        `<text text-anchor="middle" stroke="none" style="font-size:8.5px;fill:#3F4A52">${L.map((l, i) => `<tspan x="${x + w / 2}" y="${y + i * 10}">${esc(l)}</tspan>`).join("")}</text>`;
    let xs, ys, xd, yd;
    if (ori === "l") {
      ys = yd = n.y + n.h + 6;
      xs = n.cx - dw / 2;
      xd = sis ? xs + dw + 6 : n.cx - rw / 2;
    } else {
      xs = xd = n.x + n.w + 8;
      ys = n.cy - dh - 2;
      yd = n.cy + 2;
    }
    if (sis) {
      const off = s.extraPos && typeof s.extraPos === "object" ? s.extraPos : {};
      xs += Number(off.x) || 0;
      ys += Number(off.y) || 0;
      const L = wrap(sis, Math.max(8, Math.floor((dw - 8) / 4.6))).slice(0, 3);
      o += `<g class="nd piq-extra-movable" data-extra-sis="${esc(s.id)}" data-extra-ori="${ori}" data-extra-node-x="${n.x}" data-extra-node-y="${n.y}" data-extra-node-w="${n.w}" data-extra-node-h="${n.h}" data-extra-node-cx="${n.cx}" data-extra-node-cy="${n.cy}" data-extra-base-x="${xs - (Number(off.x) || 0)}" data-extra-base-y="${ys - (Number(off.y) || 0)}" ${cl} fill="#E8F4FB" stroke="#0077C8" stroke-width="1.2" style="cursor:move">${shp("db", xs, ys, dw, dh)}${tt(L, xs, ys + 29 - (L.length - 1) * 5, dw)}</g>`;
    }
    if (dr) {
      const L = wrap(dr, Math.max(8, Math.floor((rw - 10) / 4.6))).slice(0, 3);
      o += `<g class="nd" ${cl} fill="#F4DA40" stroke="#5B6770" stroke-width="1">${shp("doc", xd, yd, rw, rh)}${tt(L, xd, yd + rh / 2 + 1 - (L.length - 1) * 5, rw)}</g>`;
    }
    const aw = 52,
      ah = 34;
    attached.forEach((item, j) => {
      if (!FLOW_ATTACHED_TYPES.includes(item.t)) return;
      const itemOff =
        item.pos && typeof item.pos === "object" ? item.pos : { x: 0, y: 0 };
      const ax =
          ori === "l"
            ? n.cx - aw / 2 + (j - (attached.length - 1) / 2) * (aw + 6)
            : n.x + n.w + 8,
        ay =
          ori === "l"
            ? n.y + n.h + (sis || dr ? 56 : 6)
            : n.cy - (attached.length * (ah + 6)) / 2 + j * (ah + 6);
      const px = ax + (Number(itemOff.x) || 0);
      const py = ay + (Number(itemOff.y) || 0);
      const label = fl(item.txt) || TN(item.t);
      const fill =
        item.t === "doc" || item.t === "docs"
          ? "#F4DA40"
          : item.t === "sis"
            ? "#E8F4FB"
            : "#fff";
      const stroke = item.t === "doc" || item.t === "docs" ? "#5B6770" : "#0077C8";
      const L = wrap(label, 9).slice(0, 2);
      o += `<g class="nd piq-attached-movable" data-piq-attached="1" data-piq-parent="${esc(s.id)}" data-piq-item="${esc(item.id)}" ${cl} fill="${fill}" stroke="${stroke}" stroke-width="1.1" style="cursor:move">${shp(item.t, px, py, aw, ah)}${tt(L, px, py + ah / 2 + 3 - (L.length - 1) * 5, aw)}</g>`;
    });
  });
  return o;
};

/* legenda: lista vertical ou colunas */
function legUsed() {
  const p = P(),
    used = flow()
      .map((step) => step.t)
      .filter((type) => T.some(([t]) => t === type));
  p.steps.forEach((step) => {
    (Array.isArray(step.attached) ? step.attached : []).forEach((item) => {
      if (T.some(([type]) => type === item.t)) used.push(item.t);
    });
  });
  if (p.steps.some((step) => step.t === "nota")) used.push("nota");
  if (p.steps.some((step) => fl(step.docRef)) && !used.includes("doc"))
    used.push("xdoc");
  if (p.steps.some((step) => fl(step.sist)) && !used.includes("sis"))
    used.push("xsis");
  return [...new Set(used)];
}
const lgPer = (W) =>
  P().info.lgMode === "v" ? 1 : Math.max(1, Math.floor((W - 24) / 220));
lgH = function (W) {
  const n = legUsed().length;
  return n ? 40 + Math.ceil(n / lgPer(W)) * 38 : 0;
};
legSvg = function (W, y0) {
  const u = legUsed(),
    per = lgPer(W);
  let o = `<g><rect x="8" y="${y0 + 2}" width="${W - 16}" height="${lgH(W) - 8}" rx="6" fill="#fff" fill-opacity=".96" stroke="#A2AAAD"/><text x="16" y="${y0 + 18}" stroke="none" style="fill:#004F71;font-size:11px;font-weight:700">Legenda do diagrama</text>`;
  u.forEach((t, k) => {
    const x = 16 + (k % per) * 220,
      y = y0 + 32 + Math.floor(k / per) * 38,
      fc =
        t === "term"
          ? "#0077C8"
          : t === "xdoc" || t === "doc" || t === "docs"
            ? "#F4DA40"
            : t === "sis"
              ? "#E8F4FB"
              : t === "db" || t === "sub"
                ? "#E8F4FB"
                : "#fff",
      tp = t === "xdoc" ? "doc" : t === "xsis" ? "sis" : t,
      name = t === "xdoc" ? "Documento relacionado" : t === "xsis" ? "Sistema / Aplicação" : TN(t),
      lines = wrap(name, 21);
    o += `<g fill="${fc}" stroke="${t === "xdoc" || t === "doc" || t === "docs" ? "#5B6770" : "#0077C8"}" stroke-width="1">${shp(tp, x, y, 34, 22)}</g><text x="${x + 43}" y="${y + 8}" stroke="none" style="fill:#3F4A52;font-size:9.2px;font-weight:600">${lines.slice(0, 2).map((line, i) => `<tspan x="${x + 43}" dy="${i ? 11 : 0}">${esc(line)}</tspan>`).join("")}</text>`;
  });
  return o + "</g>";
};
function setLg(v) {
  P().info.lgMode = v;
  save();
  rt();
}

/* desfazer / refazer */
const HI = { u: [], r: [], cur: null, k: -1, t: 0 },
  snap = () => {
    const p = P();
    return JSON.stringify({
      s: p.steps,
      n: p.info.notas || [],
      g: p.info.siglas || "",
    });
  };
function hSync() {
  if (!S.procs.length) return;
  if (HI.k !== S.cur || HI.cur === null) {
    HI.k = S.cur;
    HI.u = [];
    HI.r = [];
    HI.cur = snap();
  }
}
const _upd = upd;
upd = function () {
  hSync();
  const s = snap();
  if (s !== HI.cur) {
    const n = Date.now();
    if (!HI.u.length || n - HI.t > 700) HI.u.push(HI.cur);
    HI.t = n;
    HI.cur = s;
    HI.r = [];
    if (HI.u.length > 100) HI.u.shift();
  }
  _upd();
};
function hApply(s) {
  const o = JSON.parse(s),
    p = P();
  p.steps = o.s;
  p.info.notas = o.n;
  p.info.siglas = o.g;
  HI.cur = s;
  HI.t = 0;
  p.ok = false;
  S.rep = null;
  save();
  tabs();
  pane();
  rt();
  if ($("md2").style.display === "flex") closeM2();
}
function hUndo() {
  if (ro()) return msg("Somente leitura nesta fase.");
  hSync();
  if (!HI.u.length) return msg("Nada para desfazer.");
  HI.r.push(HI.cur);
  hApply(HI.u.pop());
}
function hRedo() {
  if (ro()) return msg("Somente leitura nesta fase.");
  hSync();
  if (!HI.r.length) return msg("Nada para refazer.");
  HI.u.push(HI.cur);
  hApply(HI.r.pop());
}
document.addEventListener("keydown", (e) => {
  if (
    S.mod !== "mapa" ||
    (S.tab !== 2 && $("md2").style.display !== "flex") ||
    !(e.ctrlKey || e.metaKey) ||
    e.altKey
  )
    return;
  const k = e.key.toLowerCase();
  if (k === "z" && !e.shiftKey) {
    e.preventDefault();
    hUndo();
  } else if (k === "y" || (k === "z" && e.shiftKey)) {
    e.preventDefault();
    hRedo();
  }
});
function fluxTab(b) {
  const file = P().fluxAnexo,
    editable = !ro(),
    selected = S.fv || (file ? "anexo" : "gerado"),
    showFile = !!file && selected === "anexo",
    bar = b
      ? ""
      : `<div class="rw np" style="flex-wrap:wrap;margin-bottom:6px;gap:6px">${file ? `<span class="seg"><button class="${showFile ? "" : "on"}" onclick="S.fv='gerado';rt()">Fluxograma gerado</button><button class="${showFile ? "on" : ""}" onclick="S.fv='anexo';rt()">Anexado: ${esc(String(file.nome || "arquivo").slice(0, 26))}</button></span>` : ""}${editable ? `<label class="l" style="cursor:pointer;padding:5px 9px;border:1px dashed var(--vd);color:var(--vd);border-radius:5px;font-weight:700;flex-direction:row">📎 ${file ? "Trocar" : "Anexar"} fluxograma pronto (PDF ou imagem)<input type="file" accept=".pdf,image/*" hidden onchange="addFlux(this.files[0]);this.value=''"></label>` : ""}${file && editable ? '<button class="x" onclick="delFlux()">Remover anexo</button>' : ""}</div>`;
  return bar + (showFile ? previewHTML(file) : svg(b));
}
const _ft = fluxTab;
fluxTab = function (b) {
  if (b) return _ft(b);
  const lm = P().info.lgMode === "v";
  return (
    `<div class="rw np" style="flex-wrap:wrap;margin-bottom:6px;gap:6px"><span class="seg"><button onclick="hUndo()" ${HI.u.length ? "" : "disabled"} title="Desfazer (Ctrl+Z)">↶ Desfazer</button><button onclick="hRedo()" ${HI.r.length ? "" : "disabled"} title="Refazer (Ctrl+Y)">↷ Refazer</button></span><span class="h" style="margin-left:auto">Legenda:</span><span class="seg"><button class="${lm ? "" : "on"}" onclick="setLg('h')">Lado a lado</button><button class="${lm ? "on" : ""}" onclick="setLg('v')">Um embaixo do outro</button></span></div>` +
    _ft(b)
  );
};

/* Kanban: evolução dos documentos + filtro por setor */
const DK = [
  ["cad", "Cadastro do Processo"],
  ["flux", "Fluxograma"],
  ["sipoc", "SIPOC"],
  ["fmea", "FMEA/5W2H"],
  ["kpi", "Indicadores"],
];
function docEv(p) {
  const i = p.info,
    ok = p.docOk || {},
    st = {
      cad: [i.codigo, i.nome, i.objetivo].some(fl),
      flux: (p.steps || []).some(
        (s) => !["term", "conn", "nota"].includes(s.t) && fl(s.txt),
      ),
      sipoc: SP.some((s) => spData(p)[s[0]].length),
      fmea: (p.fmea || []).length > 0 || (p.w2 || []).length > 0,
      kpi: (p.kpi || []).length > 0,
    };
  return DK.map(([k, n]) => ({
    k,
    n,
    s: ok[k] ? "ok" : st[k] ? "ini" : "nao",
  }));
}
function evHtml(p, i) {
  const E = docEv(p),
    nx = E.find((x) => x.s !== "ok"),
    L = {
      ok: ["Concluído", "#7A9A01"],
      ini: ["Iniciado (não concluído)", "#B8860B"],
      nao: ["Não iniciado", "#7B858B"],
    };
  return `<div style="margin-top:6px;border-top:1px dashed var(--c3);padding-top:5px" onclick="event.stopPropagation()"><div style="font-size:11px;font-weight:700;color:var(--az)">Evolução dos documentos (${E.filter((x) => x.s === "ok").length}/${E.length})</div>${E.map((x) => `<div style="font-size:11px;display:flex;gap:5px;align-items:center"><i style="width:8px;height:8px;border-radius:50%;background:${L[x.s][1]};flex:none"></i><span>${x.n}: <b style="color:${L[x.s][1]}">${L[x.s][0]}</b></span></div>`).join("")}${nx ? `<button class="l" style="margin-top:4px;padding:3px 8px;font-size:11px" onclick="concEtapa(${i})">✔ Concluir etapa: ${nx.n}</button>` : '<div style="font-size:11px;color:#7A9A01;font-weight:700;margin-top:3px">Documentação completa ✔</div>'}</div>`;
}
function concEtapa(i) {
  const p = S.procs[i],
    n = docEv(p).find((x) => x.s !== "ok");
  if (!n) return;
  p.docOk = p.docOk || {};
  p.docOk[n.k] = true;
  save();
  renderPainel();
  const q = docEv(p).find((x) => x.s !== "ok");
  msg(
    n.n +
      " concluído." +
      (q ? " Próximo item: " + q.n + "." : " Todos os documentos concluídos."),
  );
}
const _rp = renderPainel;
renderPainel = function () {
  _rp();
  const f = S.fSet || "";
  document.querySelectorAll("#main .pkc").forEach((c) => {
    const m = /sw\((\d+)\)/.exec(c.getAttribute("onclick") || ""),
      i = m ? +m[1] : -1,
      p = S.procs[i];
    if (!p) return;
    if (
      f &&
      !areasOf(p.info).includes(f) &&
      !(p.info.abrAreas || []).includes(f)
    ) {
      c.style.display = "none";
      return;
    }
    void 0;
  });
  document.querySelectorAll("#main .kc").forEach((k) => {
    const s = k.querySelector("h3 span");
    if (s)
      s.textContent =
        "(" +
        [...k.querySelectorAll(".pkc")].filter(
          (c) => c.style.display !== "none",
        ).length +
        ")";
  });
  if (f) {
    const kb = document.querySelector("#main .kb");
    if (kb)
      kb.insertAdjacentHTML(
        "beforebegin",
        `<div class="bx" style="margin:8px 20px 0;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>Processos do setor: <b>${esc(f)}</b></span><button class="l" onclick="S.fSet='';renderPainel()">Limpar filtro (ver todos)</button></div>`,
      );
  }
};
const _sm = setMod;
setMod = function (m) {
  if (m === "painel") S.fSet = "";
  _sm(m);
};

/* Cadastro de Áreas simplificado */
function orgClick(i) {
  S.fSet = ESTR[i][1];
  S.areaEd = null;
  S.arDk = undefined;
  S.mod = "painel";
  route();
}
const _es = estSvg;
estSvg = function () {
  const h = _es();
  return (
    '<p class="h" style="text-align:left;margin:0 0 6px">Clique em uma caixa para abrir os processos daquele setor.</p>' +
    h
      .slice(h.indexOf("<svg"))
      .replace(/onclick="areaEdit\((\d+)\)"/g, 'onclick="orgClick($1)"')
  );
};
function arSelAct(x) {
  const v = $("arSelS").value;
  if (v === "") return msg("Selecione um setor na lista.");
  areaEdit(+v);
  if (x) askDelArea(+v);
}
const _ra2 = renderAreas;
renderAreas = function () {
  S.arT = 0;
  if (S.arL > 1) S.arL = 1;
  _ra2();
  const M = $("main");
  M.querySelectorAll(".tool button").forEach((b) => b.remove());
  const a = M.querySelector(".R .tabs");
  if (a) a.remove();
  const lt = M.querySelectorAll(".L .tabs button");
  if (lt[2]) lt[2].remove();
  const bar = M.querySelector(".R .sc > .rw.np");
  if (bar) bar.remove();
  const pn = M.querySelector(".L .pane");
  if (!pn) return;
  const ed = S.areaEd,
    opts = ESTR.map(
      (x, i) =>
        `<option value="${i}"${ed === i ? " selected" : ""}>${esc(x[1])}${x[4] === false ? " (inativa)" : ""}</option>`,
    ).join("");
  const f = pn.firstElementChild;
  if (f)
    f.insertAdjacentHTML(
      "afterend",
      `<details class="area-collapse bx" style="margin:0"${S.areaBox ? " open" : ""} ontoggle="S.areaBox=this.open"><summary>Setor existente</summary><div class="area-collapse-content"><div class="rw" style="flex-wrap:wrap"><select id="arSelS" style="flex:1;min-width:150px"><option value="">— selecione o setor —</option>${opts}</select><button class="l" onclick="arSelAct(0)">Editar</button><button class="x" style="color:var(--vm);border-color:var(--vm)" onclick="arSelAct(1)">Excluir</button></div></div></details>`,
    );
  const q = [...pn.querySelectorAll("p.h")].find((e) =>
    /^Clique em/.test(e.textContent),
  );
  if (q)
    q.innerHTML =
      "Use <b>+ Nova área</b> para incluir um setor, ou escolha um setor na lista para <b>Editar</b> ou <b>Excluir</b>. Clicar em uma caixa do organograma abre os processos do setor.";
};
S.mod = "areas";
route();

/* ===== PIQ · rodada 2 ===== */
function migAreas(i) {
  if (!Array.isArray(i.areas)) i.areas = [];
  if (!Array.isArray(i.areasManuais)) i.areasManuais = [];
  if (!i.areas.length && !i.areasManuais.length && fl(i.area)) {
    ESTR.some((x) => x[1] === i.area)
      ? i.areas.push(i.area)
      : i.areasManuais.push(i.area);
  }
}
function areasOf(i) {
  const a = [...(i.areas || []), ...(i.areasManuais || [])];
  if (!a.length && fl(i.area)) a.push(i.area);
  return [...new Set(a.map((x) => String(x).trim()).filter(Boolean))];
}
function areasTxt(i) {
  return areasOf(i).join(", ");
}
function areaSync() {
  const i = P().info;
  i.area = areasOf({ areas: i.areas, areasManuais: i.areasManuais })[0] || "";
}
function togAreaI(j, c) {
  const i = P().info;
  migAreas(i);
  const s = new Set(i.areas),
    n = ESTR[j][1];
  c ? s.add(n) : s.delete(n);
  i.areas = [...s];
  areaSync();
  upd();
}
function addAreaMan() {
  const e = $("amIn");
  if (!e) return;
  const i = P().info;
  migAreas(i);
  String(e.value)
    .split(/[,;]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .forEach((x) => {
      if (!i.areasManuais.includes(x) && !i.areas.includes(x))
        i.areasManuais.push(x);
    });
  e.value = "";
  areaSync();
  upd();
  $("md2").style.display === "flex" ? rgEdit("area") : pane();
}
function delAreaMan(j) {
  const i = P().info;
  migAreas(i);
  i.areasManuais.splice(j, 1);
  areaSync();
  upd();
  $("md2").style.display === "flex" ? rgEdit("area") : pane();
}
function areaTop() {
  const p = P(),
    i = p.info;
  migAreas(i);
  const chip =
    "display:inline-flex;flex-direction:row;gap:4px;align-items:center;font-weight:400;border:1px solid var(--c3);border-radius:14px;padding:2px 9px;cursor:pointer;";
  return `<div class="bx" style="border-color:var(--vd)"><h4>Áreas do processo</h4><p class="h">Marque uma ou mais áreas cadastradas e/ou digite áreas que não existem no cadastro.</p><div style="display:flex;flex-wrap:wrap;gap:6px;max-height:150px;overflow:auto">${ESTR.map((x, j) => (x[4] === false ? "" : `<label style="${chip}background:${i.areas.includes(x[1]) ? "#E8F4FB" : "#fff"}"><input type="checkbox" ${i.areas.includes(x[1]) ? "checked" : ""} onchange="togAreaI(${j},this.checked)">${esc(x[1])}</label>`)).join("")}</div><label>Outras áreas (digitar)<div class="rw"><input id="amIn" placeholder="Digite e tecle Enter ou vírgula" onkeydown="if(event.key==='Enter'||event.key===','){event.preventDefault();addAreaMan()}"><button class="l" onclick="addAreaMan()">+ Adicionar</button></div></label><div style="display:flex;flex-wrap:wrap;gap:6px">${i.areasManuais.map((a, j) => `<span style="${chip}background:#F4DA40">${esc(a)} <b onclick="delAreaMan(${j})">✕</b></span>`).join("")}</div>${isQ() ? areaExtra() : ""}</div>`;
}
function laneIn(i, v) {
  const p = P(),
    o = [
      ...new Set([
        ...ESTR.filter((x) => x[4] !== false).map((x) => x[1]),
        ...areasOf(p.info),
        ...(p.steps || []).map((s) => fl(s.resp)).filter(Boolean),
      ]),
    ];
  return `<input list="dlRaias" value="${esc(v || "")}" placeholder="Raia: selecione ou digite" onchange="setE(${i},'resp',this.value)"><datalist id="dlRaias">${o.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>`;
}

["pd", "pc"].forEach((k) =>
  Object.defineProperty(S, k, {
    get() {
      return (P().pareto || {})[k];
    },
    set(v) {
      const p = P();
      (p.pareto = p.pareto || {})[k] = v;
    },
    enumerable: false,
    configurable: true,
  }),
);
function renderPareto() {
  if ($("R")) rt();
}
const _sp = setPd;
setPd = function (R) {
  if (R && R.length > 3001) {
    R = R.slice(0, 3001);
    msg(
      "Base limitada às primeiras 3.000 linhas para caber no armazenamento do navegador.",
    );
  }
  _sp(R);
  try {
    save();
  } catch (e) {}
};
const _pc = parSet;
parSet = function (k, v) {
  _pc(k, v);
  try {
    save();
  } catch (e) {}
};

function regDoc() {
  const i = P().info,
    v = (x) => (fl(x) ? esc(x) : '<span style="color:#A2AAAD">—</span>'),
    td = "padding:5px 8px;border:1px solid #b9c4cc;vertical-align:top",
    th = td + ";background:#e8eef2;color:#3F4A52;font-weight:700;width:18%",
    ab =
      i.abr === "sim"
        ? "Abrange outras áreas: " + ((i.abrAreas || []).join(", ") || "—")
        : i.abr === "nao"
          ? "Somente a própria área."
          : "",
    ce = (k, x) =>
      `<td style="${td};cursor:pointer" title="Clique para editar" onclick="rgEdit('${k}')">${x}</td>`,
    r = (a, k1, b, c, k2, d) =>
      `<tr><td style="${th}">${a}</td>${ce(k1, b)}<td style="${th}">${c}</td>${ce(k2, d)}</tr>`,
    sec = (t, k, x) =>
      `<h4 style="color:#004F71;margin:12px 0 3px">${t}</h4><div style="white-space:pre-wrap;font-size:12.5px;cursor:pointer;padding:4px;border:1px dashed #c9d3d9;border-radius:4px" title="Clique para editar" onclick="rgEdit('${k}')">${x}</div>`;
  return `<div style="background:#fff;border:1px solid #A2AAAD;border-radius:6px;padding:14px;max-width:820px;margin:0 auto"><div style="display:flex;align-items:center;gap:12px;border-bottom:2px solid #0077C8;padding-bottom:8px;margin-bottom:10px"><img src="${LOGO}" height="46" alt="HCFMUSP"><div style="flex:1;text-align:center"><div style="font-size:11px;color:#5B6770">PIQ - Plataforma Integrada da Qualidade</div><b style="font-size:17px;color:#004F71">Documento de Registro do Processo</b></div><div style="font-size:11px;text-align:right;color:#3F4A52;cursor:pointer" title="Clique para editar" onclick="rgEdit('versao')">Versão<br><b>${esc(fl(i.versao) || "—")}</b></div></div><table style="width:100%;border-collapse:collapse;font-size:12.5px">${r("Código", "codigo", v(i.codigo), "Data (mês/ano)", "dataReg", esc(mA(i.dataReg) || mA(tdy())))}${r("Processo", "nome", v(i.nome), "Validade (mês/ano)", "revisao", v(mA(i.revisao)))}${r("Área de origem", "area", v(areasTxt(i)), "Responsável", "dono", v(i.dono || UNM))}</table>${sec("Objetivo", "objetivo", v(i.objetivo))}${sec("Abrangência", "abr", v(ab))}${sec("Escopo", "esc", `<b>Início:</b> ${v(i.escopoIni)}<br><b>Término:</b> ${v(i.escopoFim)}`)}<p class="h" style="margin-top:12px">Clique em qualquer campo para editar. O documento se atualiza em tempo real.</p></div>`;
}
function rgEdit(k) {
  if (ro()) return msg("Somente leitura nesta fase.");
  const i = P().info,
    T = {
      codigo: "Código",
      nome: "Processo",
      dono: "Responsável",
      area: "Área de origem",
      objetivo: "Objetivo",
      abr: "Abrangência",
      esc: "Escopo",
      versao: "Versão",
      dataReg: "Data (mês/ano)",
      revisao: "Validade (mês/ano)",
    },
    tx = (c, n, l) =>
      `<label>${l || ""}${n ? `<textarea rows="${n}" oninput="setI('${c}',this.value)">${esc(i[c] || "")}</textarea>` : `<input value="${esc(i[c] || "")}" oninput="setI('${c}',this.value)">`}</label>`;
  let b = "";
  if (k === "dono")
    b = `<label>Responsável<input list="dlResp" value="${esc(i.dono || "")}" oninput="setI('dono',this.value)" onchange="rememberResp(this.value)"><datalist id="dlResp">${respList()
      .map((x) => `<option value="${esc(x)}">`)
      .join("")}</datalist></label>`;
  else if (["codigo", "nome", "versao"].includes(k)) b = tx(k, 0);
  else if (k === "objetivo") b = tx(k, 6);
  else if (k === "dataReg" || k === "revisao") b = maInp(k, "");
  else if (k === "area") {
    migAreas(i);
    b = areaTop();
  } else if (k === "abr")
    b = `<label>Abrange<select onchange="setI('abr',this.value);rgEdit('abr')"><option value="">— selecione —</option><option value="nao"${i.abr === "nao" ? " selected" : ""}>Somente a própria área</option><option value="sim"${i.abr === "sim" ? " selected" : ""}>Abrange outras áreas</option></select></label>${i.abr === "sim" ? `<label>Áreas abrangidas (separe por vírgula)<input value="${esc((i.abrAreas || []).join(", "))}" onchange="P().info.abrAreas=this.value.split(',').map(x=>x.trim()).filter(Boolean);upd()"></label>` : ""}`;
  else if (k === "esc")
    b =
      tx("escopoIni", 3, "Início do escopo") +
      tx("escopoFim", 3, "Término do escopo");
  $("md2").innerHTML =
    `<div class="mc" style="max-width:560px"><div class="rw"><b style="flex:1;color:var(--az)">Editar · ${T[k]}</b><button class="x" onclick="closeM2()">Fechar</button></div>${b}</div>`;
  $("md2").style.display = "flex";
}

let pqMapTopicReturn = null;
function pqMapRestoreTopicContext() {
  const previous = pqMapTopicReturn;
  pqMapTopicReturn = null;
  S.mapManualTopic = false;
  S.mapTopicDeselected = false;
  S.mapPreviewKey = "";
  if (previous) {
    S.tab = previous.tab;
    S.rt = previous.rt;
    S.rvReg = previous.rvReg;
    S.rvDoc = previous.rvDoc;
  } else {
    S.tab = 0;
    S.rvReg = true;
    S.rvDoc = false;
  }
  renderMapa();
}
function rtGo(k) {
  const sameTopic =
    S.rt === k &&
    !(S.tab === 0 && S.rvReg !== false) &&
    !S.rvDoc;
  if (sameTopic) {
    pqMapRestoreTopicContext();
    return;
  }
  if (!S.mapManualTopic) {
    pqMapTopicReturn = {
      tab: S.tab,
      rt: S.rt,
      rvReg: S.rvReg,
      rvDoc: S.rvDoc,
    };
  }
  S.mapTopicDeselected = false;
  S.mapManualTopic = true;
  S.mapPreviewKey = "manual:" + k;
  S.rt = k;
  S.rvReg = false;
  S.rvDoc = false;
  const m = { 0: 2, 1: 1, 2: 3, 5: 4 }[k];
  if (m !== undefined && S.tab !== m) {
    S.tab = m;
    renderMapa();
  } else rt();
}
const _go = go;
go = function (k) {
  S.mapManualTopic = false;
  S.mapPreviewKey = "";
  S.rvReg = k === 0;
  const m = { 2: 0, 1: 1, 3: 2, 4: 5 }[k];
  if (m !== undefined) S.rt = m;
  _go(k);
};
const _sw = sw;
sw = function (i) {
  S.mapManualTopic = false;
  S.mapPreviewKey = "";
  S.rvReg = true;
  S.rvDoc = false;
  _sw(i);
};
function barR() {
  const showingRegistration =
    S.mod === "mapa" && S.tab === 0 && S.rvReg !== false && !S.rvDoc;
  return `<div class="tabs">${RT.map((t, k) => {
    const active =
      !showingRegistration && !S.rvDoc && !S.mapTopicDeselected && k === S.rt;
    return `<button class="${active ? "on" : ""}" aria-current="${active ? "page" : "false"}" onclick="rtGo(${k})">${t}</button>`;
  }).join("")}${S.refDoc ? `<button class="${S.rvDoc ? "on" : ""}" aria-current="${S.rvDoc ? "page" : "false"}" onclick="S.rvDoc=true;rt()">📎 Documento</button>` : ""}</div>`;
}
rt = function () {
  if (S.procs.length) hSync();
  const R = $("R");
  if (!R) {
    _rt3();
    return;
  }
  const reg = S.mod === "mapa" && S.tab === 0 && S.rvReg !== false && !S.rvDoc;
  if (reg || S.rvDoc) {
    R.innerHTML =
      barR() + '<div class="sc">' + (S.rvDoc ? refView() : regDoc()) + "</div>";
    try {
      progUpd();
    } catch (e) {}
    fitGrid();
    return;
  }
  const info = P().info,
    portrait = info.ori === "p",
    orientationButton = (on, action, label) =>
      `<button class="${on ? "on" : ""}" onclick="${action}">${label}</button>`;
  R.innerHTML =
    barR() +
    `<div class="sc"><div class="rw" style="justify-content:flex-end;margin-bottom:6px;flex-wrap:wrap">${S.rt === 0 ? `<span class="h" style="margin-right:auto;text-align:left">Clique em um símbolo, raia ou no título para ajustar.</span><button class="x" title="O quadriculado serve só para conferir: aparece em Rascunho e Revisão, some depois e nunca sai na impressão" onclick="S.qd=gOn()?0:1;rt()">${gOn() ? "▦ Ocultar quadriculado" : "▦ Mostrar quadriculado"}</button>` : ""}<span class="seg">${orientationButton(!portrait, "setOri('l')", "▭ Paisagem")}${orientationButton(portrait, "setOri('p')", "▯ Retrato")}</span><button class="g" onclick="S.z=1;openM()">⤢ Ampliar</button></div>${tabC()}</div>`;
  try {
    progUpd();
    popRefresh();
  } catch (e) {}
  fitGrid();
};
document.addEventListener("click", (e) => {
  const R = $("R");
  if (
    !R ||
    !R.contains(e.target) ||
    S.mod !== "mapa" ||
    S.rvDoc ||
    (S.tab === 0 && S.rvReg !== false)
  )
    return;
  const c = e.target.closest("td,th");
  if (
    !c ||
    c.isContentEditable ||
    c.hasAttribute("onclick") ||
    c.closest("tr[onclick],.rgh") ||
    e.target.closest("input,textarea,select,button,a")
  )
    return;
  const m = { 1: 1, 2: 3, 5: 4 }[S.rt];
  if (m === undefined) return;
  const txt = c.textContent.trim();
  S.tab = m;
  renderMapa();
  setTimeout(() => {
    const els = [...$("pn").querySelectorAll("input,textarea,select")].filter(
      (x) => x.type !== "file" && x.type !== "checkbox",
    );
    const f =
      (txt && els.find((x) => String(x.value || "").trim() === txt)) || els[0];
    if (f) {
      f.scrollIntoView({ block: "center" });
      f.focus();
      f.style.outline = "2px solid var(--az)";
    }
  }, 40);
});

function showRef(f) {
  if (!f) return;
  if (S.refDoc) URL.revokeObjectURL(S.refDoc.url);
  S.refDoc = { name: f.name, type: f.type || "", url: URL.createObjectURL(f) };
  S.rvDoc = true;
  if ($("R")) rt();
}
function refClose() {
  if (S.refDoc) URL.revokeObjectURL(S.refDoc.url);
  S.refDoc = null;
  S.rvDoc = false;
  rt();
}
function refFile(f) {
  if (!f) return;
  showRef(f);
  closeM2();
  msg(
    'Documento exibido à direita. Use "Importar fluxograma" quando tiver o JSON.',
  );
}
function refView() {
  const d = S.refDoc;
  if (!d) return "";
  const hd = `<div class="rw" style="margin-bottom:6px"><b style="flex:1;color:var(--az)">📎 ${esc(d.name)}</b><a class="x" href="${d.url}" download="${esc(d.name)}" style="text-decoration:none;padding:4px 8px;border:1px solid var(--c3);border-radius:5px">Baixar</a><button class="x" onclick="refClose()">✕ Fechar documento</button></div>`;
  if (d.type === "application/pdf" || /\.pdf$/i.test(d.name))
    return (
      hd +
      `<iframe src="${d.url}" style="width:100%;height:calc(100vh - 330px);min-height:360px;border:1px solid var(--c3);background:#fff"></iframe>`
    );
  if (/^image\//.test(d.type))
    return (
      hd +
      `<div style="overflow:auto;max-height:calc(100vh - 330px)"><img src="${d.url}" style="max-width:100%" alt=""></div>`
    );
  return (
    hd +
    '<p class="h">Pré-visualização indisponível para este tipo de arquivo. Use Baixar para abri-lo.</p>'
  );
}
const _if = impFlux;
impFlux = function () {
  _if();
  const t = $("impT");
  if (t)
    t.insertAdjacentHTML(
      "beforebegin",
      '<label style="font-weight:400">Documento de referência (PDF ou imagem): abre à direita, lado a lado com o cadastro<input type="file" accept="application/pdf,image/*" onchange="refFile(this.files[0])"></label>',
    );
};
const _aa = addAnexo;
addAnexo = function (k, fs) {
  const f = fs && fs[0];
  if (f) showRef(f);
  _aa(k, fs);
};

const _rp2 = renderPainel;
renderPainel = function () {
  _rp2();
  const t = $("main").firstElementChild;
  if (t)
    t.style.cssText +=
      ";position:sticky;top:0;z-index:20;background:#fff;padding-bottom:8px;border-bottom:1px solid var(--c3)";
};
const _ra3 = renderAreas;
function toggleAreaPanel() {
  S.areaPanelCollapsed = !S.areaPanelCollapsed;
  renderAreas();
}
function centerOrgChart() {
  const grid = document.querySelector("#main .map-grid.area-panel-collapsed");
  if (!grid || S.arT !== 0) return;
  const sc = grid.querySelector(".R .sc"),
    svg = sc && sc.querySelector("svg.org-chart"),
    chart = svg && svg.querySelector(".org-chart-content");
  if (!sc || !svg || !chart) return;
  const bounds = chart.getBBox(),
    viewBox = svg.viewBox.baseVal,
    viewWidth = Math.max(viewBox.width, bounds.width + 48);
  if (!bounds.width || !viewBox.width) return;
  const offset = (viewWidth - bounds.width) / 2 - bounds.x;
  svg.setAttribute(
    "viewBox",
    "0 0 " + viewWidth + " " + viewBox.height,
  );
  chart.setAttribute("transform", "translate(" + offset + ",0)");
}
window.addEventListener("resize", function () {
  if (S.areaPanelCollapsed) requestAnimationFrame(centerOrgChart);
});
renderAreas = function () {
  _ra3();
  document.querySelectorAll("#main .tool").forEach((x) => x.remove());
  const grid = document.querySelector("#main .map-grid"),
    pn = grid && grid.querySelector(".L .pane");
  if (!grid || !pn) return;
  const collapsed = Boolean(S.areaPanelCollapsed),
    left = grid.querySelector(".L"),
    leftTabs = grid.querySelector(".L .tabs"),
    right = grid.querySelector(".R"),
    rightTabs = grid.querySelector(".R .tabs");
  grid.classList.toggle("area-panel-collapsed", collapsed);
  left.id = "areaEditor";
  if (collapsed) {
    const expandButton =
      '<button class="area-panel-toggle" aria-expanded="false" aria-controls="areaEditor" onclick="toggleAreaPanel()">▸ Expandir painel</button>';
    if (rightTabs) rightTabs.insertAdjacentHTML("afterbegin", expandButton);
    else right.insertAdjacentHTML("afterbegin", expandButton);
  } else if (leftTabs)
    leftTabs.insertAdjacentHTML(
      "beforeend",
      '<button class="area-panel-toggle" aria-expanded="true" aria-controls="areaEditor" onclick="toggleAreaPanel()">◂ Recolher</button>',
    );
  const f = pn.firstElementChild;
  if (f) {
    f.style.cssText +=
      ";position:sticky;top:0;z-index:6;background:#fff;padding:6px 0;border-bottom:1px solid var(--c3)";
    f.querySelectorAll("button").forEach((b) => {
      if (/Novo cadastro/.test(b.textContent)) b.textContent = "+ Nova área";
    });
  }
  centerOrgChart();
  fitGrid();
};

function gaF(p) {
  const H = (p.hist || [])
    .filter((r) => r.ini)
    .sort((a, b) => (a.ini < b.ini ? -1 : 1));
  if (!H.length) return '<span class="h">Nenhuma fase registrada ainda.</span>';
  const d = (v) => new Date(v + "T00:00:00").getTime(),
    td = tdy(),
    f = (v) => v.slice(8, 10) + "/" + v.slice(5, 7);
  return `<div style="display:flex;gap:2px;width:100%">${H.map((r) => {
    const dd = Math.max(1, Math.round((d(r.fim || td) - d(r.ini)) / 864e5));
    return `<div title="${esc(r.fase)} · ${f(r.ini)} → ${r.fim ? f(r.fim) : "em andamento"} (${dd} d)" style="flex:${Math.max(dd, 4)} 1 0;min-width:78px;background:${CL[r.fase] || "#A2AAAD"};color:${r.fase === "Em validação" ? "#3F4A52" : "#fff"};font-size:10.5px;padding:3px 6px;border-radius:3px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${esc(r.fase)} · ${dd} d${r.fim ? "" : " ▸"}</div>`;
  }).join("")}</div>`;
}
function fitGrid() {
  document.body.classList.toggle("mp", S.mod === "mapa");
  const g = document.querySelector(".grid");
  if (g && innerWidth > 900) {
    const top = g.getBoundingClientRect().top + scrollY;
    g.style.height = Math.max(420, innerHeight - top - 6) + "px";
  }
}
function ftUpd() {
  const f = $("ft");
  if (f) f.remove();
  fitGrid();
}
const _sv = save;
save = function () {
  _sv();
  ftUpd();
};
const _ro0 = route;
route = function () {
  _ro0();
  ftUpd();
};
addEventListener("resize", fitGrid);
S.mod = "areas";
route();

/* ===== PIQ · rodada 3 ===== */
/* 7. edição pela caixa do fluxograma, à prova de falha silenciosa */
const _en3 = editNode;
editNode = function (id) {
  try {
    _en3(id);
  } catch (er) {
    msg("Não foi possível abrir a edição desta etapa: " + er.message);
  }
};
document.addEventListener("click", (e) => {
  const g = e.target.closest && e.target.closest("#R g.nd");
  if (!g || S.mod !== "mapa") return;
  const sv = g.ownerSVGElement;
  if (sv && sv.dataset.drag) return;
  if (window._piqExtraDragged && Date.now() - window._piqExtraDragged < 500) return;
  if (window._piqAttachedDragged && Date.now() - window._piqAttachedDragged < 500) return;
  const m = /editNode\('([^']+)'\)/.exec(g.getAttribute("onclick") || "");
  if (!m) return;
  setTimeout(() => {
    if ($("md2").style.display !== "flex") editNode(m[1]);
  }, 0);
});
window._piqAttachedDrag = null;
document.addEventListener("pointerdown", (e) => {
  const group = e.target.closest && e.target.closest("[data-piq-attached]");
  if (!group || S.mod !== "mapa") return;
  const svg = group.ownerSVGElement;
  if (!svg) return;
  e.preventDefault();
  e.stopPropagation();
  const p = svg.createSVGPoint();
  p.x = e.clientX;
  p.y = e.clientY;
  const q = p.matrixTransform(svg.getScreenCTM().inverse());
  const parent = P().steps.find((s) => s.id === group.dataset.piqParent);
  const item = parent?.attached?.find((a) => a.id === group.dataset.piqItem);
  const off = item?.pos && typeof item.pos === "object" ? item.pos : { x: 0, y: 0 };
  window._piqAttachedDrag = {
    pointerId: e.pointerId,
    svg,
    group,
    parent,
    item,
    start: { x: q.x, y: q.y },
    off: { x: Number(off.x) || 0, y: Number(off.y) || 0 },
  };
  svg.dataset.drag = "1";
});
document.addEventListener("pointermove", (e) => {
  const d = window._piqAttachedDrag;
  if (!d || d.pointerId !== e.pointerId) return;
  const p = d.svg.createSVGPoint();
  p.x = e.clientX;
  p.y = e.clientY;
  const q = p.matrixTransform(d.svg.getScreenCTM().inverse());
  d.group.setAttribute(
    "transform",
    `translate(${q.x - d.start.x} ${q.y - d.start.y})`,
  );
});
document.addEventListener("pointerup", (e) => {
  const d = window._piqAttachedDrag;
  if (!d || d.pointerId !== e.pointerId) return;
  const p = d.svg.createSVGPoint();
  p.x = e.clientX;
  p.y = e.clientY;
  const q = p.matrixTransform(d.svg.getScreenCTM().inverse());
  if (d.item) {
    d.item.pos = {
      x: d.off.x + q.x - d.start.x,
      y: d.off.y + q.y - d.start.y,
    };
  }
  window._piqAttachedDragged = Date.now();
  delete d.svg.dataset.drag;
  window._piqAttachedDrag = null;
  save();
  rt();
});
document.addEventListener("pointercancel", () => {
  const d = window._piqAttachedDrag;
  if (d?.svg) delete d.svg.dataset.drag;
  window._piqAttachedDrag = null;
});
window._piqExtraDrag = null;
document.addEventListener("pointerdown", (e) => {
  const group = e.target.closest && e.target.closest("[data-extra-sis]");
  if (!group || S.mod !== "mapa") return;
  const svg = group.ownerSVGElement;
  if (!svg) return;
  e.preventDefault();
  const p = svg.createSVGPoint();
  p.x = e.clientX;
  p.y = e.clientY;
  const q = p.matrixTransform(svg.getScreenCTM().inverse());
  const id = group.dataset.extraSis;
  const step = P().steps.find((s) => s.id === id);
  const off = step && step.extraPos ? step.extraPos : { x: 0, y: 0 };
  window._piqExtraDrag = {
    pointerId: e.pointerId,
    svg,
    group,
    id,
    start: { x: q.x, y: q.y },
    off: { x: Number(off.x) || 0, y: Number(off.y) || 0 },
  };
  svg.dataset.drag = "1";
  [...svg.querySelectorAll("[data-extra-link]")].forEach((line) => {
    if (line.dataset.extraLink === id) {
      line.setAttribute("visibility", "hidden");
      line.style.display = "none";
      line.setAttribute("pointer-events", "none");
    }
  });
});
document.addEventListener("pointermove", (e) => {
  const d = window._piqExtraDrag;
  if (!d || d.pointerId !== e.pointerId) return;
  [...d.svg.querySelectorAll("[data-extra-link]")].forEach((line) => {
    if (line.dataset.extraLink === d.id) {
      line.setAttribute("visibility", "hidden");
      line.style.display = "none";
    }
  });
  const p = d.svg.createSVGPoint();
  p.x = e.clientX;
  p.y = e.clientY;
  const q = p.matrixTransform(d.svg.getScreenCTM().inverse());
  const dx = q.x - d.start.x;
  const dy = q.y - d.start.y;
  d.group.setAttribute("transform", `translate(${dx} ${dy})`);
});
document.addEventListener("pointerup", (e) => {
  const d = window._piqExtraDrag;
  if (!d || d.pointerId !== e.pointerId) return;
  const p = d.svg.createSVGPoint();
  p.x = e.clientX;
  p.y = e.clientY;
  const q = p.matrixTransform(d.svg.getScreenCTM().inverse());
  const step = P().steps.find((s) => s.id === d.id);
  if (step) {
    step.extraPos = {
      x: d.off.x + q.x - d.start.x,
      y: d.off.y + q.y - d.start.y,
    };
  }
  window._piqExtraDragged = Date.now();
  delete d.svg.dataset.drag;
  window._piqExtraDrag = null;
  save();
  rt();
});
document.addEventListener("pointercancel", () => {
  const d = window._piqExtraDrag;
  if (d) {
    [...d.svg.querySelectorAll("[data-extra-link]")].forEach((line) => {
      if (line.dataset.extraLink === d.id) {
        line.removeAttribute("visibility");
        line.style.display = "";
        line.removeAttribute("pointer-events");
      }
    });
  }
  if (d && d.svg) delete d.svg.dataset.drag;
  window._piqExtraDrag = null;
});

/* 9. SIPOC unificado: etapa (S, I, P, O, C) + itens avulsos */
function spData(p) {
  p = p || P();
  const f = (p.steps || []).filter((s) => s.t !== "nota"),
    el = (s) => !["term", "conn", "nota", "dec"].includes(s.t) && fl(s.txt),
    sp = (v) =>
      String(v || "")
        .split(/[;\n]/)
        .map((x) => x.trim())
        .filter(Boolean),
    D = { f: [], e: [], p: [], s: [], c: [] },
    add = (k, t, n, id) => {
      const x = D[k].find(
        (o) => !o.av && o.t.toLowerCase() === t.toLowerCase(),
      );
      x ? x.ns.push(n) : D[k].push({ t, ns: [n], id });
    };
  f.forEach((s, n) => {
    if (!el(s)) return;
    if (s.sipoc) add("p", s.txt.trim(), n + 1, s.id);
    [
      ["f", "sf"],
      ["e", "se"],
      ["s", "ss"],
      ["c", "sc"],
    ].forEach(([k, q]) => sp(s[q]).forEach((t) => add(k, t, n + 1, s.id)));
  });
  SP.forEach(([k]) =>
    ((p.sipoc || {})[k] || []).forEach((t, j) => {
      if (fl(t)) D[k].push({ av: 1, j, t: t.trim() });
    }),
  );
  return D;
}
function migSipoc(p) {
  if (p.sipV2) return false;
  p.sipV2 = 1;
  p.sipoc = p.sipoc || { f: [], e: [], p: [], s: [], c: [] };
  const rm = { f: [], e: [], p: [], s: [], c: [] },
    F = { f: "sf", e: "se", s: "ss", c: "sc" };
  (p.steps || []).forEach((s) => {
    if (!s.sp) return;
    const [k, j] = s.sp.split("|"),
      t = (p.sipoc[k] || [])[+j];
    if (fl(t) && rm[k]) {
      if (k === "p") s.sipoc = true;
      else s[F[k]] = (fl(s[F[k]]) ? s[F[k]] + "; " : "") + t.trim();
      rm[k].push(+j);
    }
    s.sp = "";
  });
  SP.forEach(([k]) => {
    p.sipoc[k] = (p.sipoc[k] || []).filter((_, j) => !rm[k].includes(j));
  });
  return true;
}
const SPF = [
  ["sf", "S · Fornecedores"],
  ["se", "I · Entradas"],
  ["ss", "O · Saídas"],
  ["sc", "C · Clientes"],
];
function spBlock(i, s) {
  const on = s.sipoc || SPF.some(([k]) => fl(s[k]));
  return `<details style="margin:4px 0"><summary style="cursor:pointer;font-weight:700;color:var(--az)">SIPOC desta etapa</summary><label style="flex-direction:row;align-items:center;gap:6px;font-weight:400"><input type="checkbox" style="width:auto"${s.sipoc ? " checked" : ""} onchange="setE(${i},'sipoc',this.checked)">Aparece no SIPOC (P · Processo)</label>${SPF.map(([k, l]) => `<label style="font-weight:400">${l}<input value="${esc(s[k] || "")}" placeholder="Separe vários por ;" oninput="setE(${i},'${k}',this.value)"></label>`).join("")}</details>`;
}
function setSp(id, k, v) {
  const s = P().steps.find((x) => x.id === id);
  if (!s) return;
  s[k] = v;
  upd();
}
function spPane() {
  const f = flow(),
    rows = f
      .map((s, n) => [s, n])
      .filter(([s]) => !["term", "conn", "nota", "dec"].includes(s.t));
  return rows.length
    ? rows
        .map(
          ([s, n]) =>
            `<div class="et"><label style="flex-direction:row;align-items:center;gap:6px;font-weight:700"><input type="checkbox" style="width:auto"${s.sipoc ? " checked" : ""} onchange="setSp('${s.id}','sipoc',this.checked)">Etapa ${n + 1}: ${esc((s.txt || "(sem descrição)").slice(0, 50))}</label><small style="color:var(--vd)">Marque para aparecer como P no SIPOC</small>${SPF.map(([k, l]) => `<label style="font-weight:400">${l}<input value="${esc(s[k] || "")}" placeholder="Separe vários por ;" oninput="setSp('${s.id}','${k}',this.value)"></label>`).join("")}</div>`,
        )
        .join("")
    : '<p class="h">Cadastre as etapas primeiro (aba Etapas).</p>';
}
function sipT() {
  const D = spData(),
    L = "ABCDE",
    n = Math.max(1, ...SP.map(([k]) => D[k].length));
  return `<div style="overflow:auto"><table class="sheet"><thead><tr><th class="rn"></th>${SP.map((s, k) => `<th>${L[k]}</th>`).join("")}</tr><tr class="h2"><th class="rn">#</th>${SP.map(([k, l, d, c]) => `<th>${c} · ${l}</th>`).join("")}</tr><tr class="np"><th class="rn"></th>${SP.map(([k]) => `<th><button class="topb" style="padding:4px 10px;font-size:11px" onclick="spAdd('${k}')">+ Incluir</button></th>`).join("")}</tr></thead><tbody>${Array.from(
    { length: n },
    (_, r) =>
      `<tr><td class="rn">${r + 1}</td>${SP.map(([k]) => {
        const it = D[k][r];
        if (!it) return "<td></td>";
        return it.av
          ? `<td style="cursor:pointer;background:#FFFBE6" onclick="spEdit('${k}',${it.j})" title="Item avulso: clique para editar">${esc(it.t)} <small style="color:var(--vd)">(avulso)</small></td>`
          : `<td style="cursor:pointer" onclick="editNode('${it.id}')" title="Vem da etapa: clique para abrir a etapa">🔗 ${esc(it.t)} <small style="color:var(--vd)">(etapa${it.ns.length > 1 ? "s" : ""} ${it.ns.join(", ")})</small></td>`;
      }).join("")}</tr>`,
  ).join("")}</tbody></table></div>`;
}
function spModal(k, j) {
  if (ro()) return msg("Somente leitura nesta fase.");
  const s = SP.find((x) => x[0] === k),
    v = j >= 0 ? esc(P().sipoc[k][j]) : "";
  $("md2").innerHTML =
    `<div class="mc" style="max-width:520px"><div class="rw"><b style="flex:1;color:var(--az)">${j < 0 ? "Incluir" : "Editar"} em ${s[3]} · ${s[1]}</b><button class="x" onclick="closeM2()">Cancelar</button></div><p class="h">Item avulso: faz parte do SIPOC, mas não altera nenhuma etapa. Separe vários por ponto e vírgula.</p><label>Descrição<textarea id="spIn" rows="3">${v}</textarea></label><div class="rw"><button class="b" onclick="spSave('${k}',${j})">${j < 0 ? "Adicionar" : "Salvar"}</button>${j >= 0 ? `<button class="x" style="color:var(--vm)" onclick="spDel('${k}',${j})">Excluir</button>` : ""}</div></div>`;
  $("md2").style.display = "flex";
  setTimeout(() => {
    const e = $("spIn");
    e && e.focus();
  }, 30);
}
function spAdd(k) {
  spModal(k, -1);
}
function spEdit(k, j) {
  spModal(k, j);
}
function spSave(k, j) {
  const p = P(),
    a = (p.sipoc[k] = p.sipoc[k] || []),
    it = String($("spIn").value)
      .split(";")
      .map((x) => x.trim())
      .filter(Boolean);
  if (j < 0) it.forEach((t) => a.push(t));
  else if (it.length) {
    a[j] = it[0];
    it.slice(1).forEach((t) => a.push(t));
  } else a.splice(j, 1);
  upd();
  closeM2();
}
function spDel(k, j) {
  P().sipoc[k].splice(j, 1);
  upd();
  closeM2();
}

/* 1. área de origem em lista suspensa (várias) */
function areaRefresh() {
  $("md2").style.display === "flex" ? rgEdit("area") : pane();
}
function areaTop() {
  const p = P(),
    i = p.info;
  migAreas(i);
  const G = {};
  ESTR.forEach((x) => {
    if (x[4] === false && !i.areas.includes(x[1])) return;
    (G[x[0]] = G[x[0]] || []).push(x[1]);
  });
  const sel = areasOf({ areas: i.areas, areasManuais: [] }),
    chip =
      "display:inline-block;border:1px solid var(--c3);border-radius:12px;padding:1px 8px;margin:2px;font-size:12px;background:#E8F4FB";
  return `<div class="bx" style="border-color:var(--vd)"><h4>Área de origem do processo</h4><p class="h">Área onde o processo nasce. Pode marcar mais de uma. As áreas afetadas ficam em Abrangência.</p><details ${S.ddA ? "open" : ""} ontoggle="S.ddA=this.open"><summary style="cursor:pointer;padding:7px 9px;border:1px solid var(--c3);border-radius:5px;background:#fff">${sel.length ? sel.map((a) => `<span style="${chip}">${esc(a)}</span>`).join("") : '<span style="color:#7B858B">Selecione uma ou mais áreas ▾</span>'}</summary><div style="max-height:200px;overflow:auto;border:1px solid var(--c3);border-radius:5px;padding:6px;margin-top:4px">${Object.keys(
    G,
  )
    .map(
      (m) =>
        `<b style="font-size:11px;color:var(--vd)">${esc(m)}</b>${G[m]
          .map((x) => {
            const j = ESTR.findIndex((e) => e[1] === x);
            return `<label style="flex-direction:row;align-items:center;gap:6px;font-weight:400"><input type="checkbox" style="width:auto"${i.areas.includes(x) ? " checked" : ""} onchange="togAreaI(${j},this.checked);S.ddA=1;areaRefresh()">${esc(x)}</label>`;
          })
          .join("")}`,
    )
    .join(
      "",
    )}<hr><label>Outra área (não cadastrada)<div class="rw"><input id="amIn" placeholder="Digite e tecle Enter" onkeydown="if(event.key==='Enter'){event.preventDefault();S.ddA=1;addAreaMan()}"><button class="l" onclick="S.ddA=1;addAreaMan()">+ Adicionar</button></div></label></div></details><div>${i.areasManuais.map((a, j) => `<span style="${chip};background:#F4DA40">${esc(a)} <b style="cursor:pointer" onclick="delAreaMan(${j})">✕</b></span>`).join("")}</div>${isQ() ? areaExtra() : ""}</div>`;
}

/* 2. responsável: livre, com lista dos já cadastrados */
function respList() {
  const s = new Set();
  try {
    JSON.parse(localStorage.getItem("piq_resp") || "[]").forEach((x) =>
      s.add(x),
    );
  } catch (e) {}
  S.procs.forEach((p) => fl(p.info.dono) && s.add(p.info.dono.trim()));
  return [...s].sort();
}
function rememberResp(v) {
  v = fl(v);
  if (!v) return;
  const l = respList();
  if (!l.includes(v)) l.push(v);
  try {
    localStorage.setItem("piq_resp", JSON.stringify(l));
  } catch (e) {}
}
verBox = function () {
  const i = P().info;
  return `<div class="bx"><h4>Versão, data, validade e responsável</h4><div class="rw"><label>Versão<input value="${esc(i.versao || "")}" placeholder="Ex.: 000" oninput="setI('versao',this.value)"></label>${maInp("dataReg", "Data (mês/ano)")}${maInp("revisao", "Validade (mês/ano)")}</div><label>Responsável pelo processo<input list="dlResp" value="${esc(i.dono || "")}" placeholder="Selecione ou digite o nome" oninput="setI('dono',this.value)" onchange="rememberResp(this.value)"><datalist id="dlResp">${respList()
    .map((x) => `<option value="${esc(x)}">`)
    .join(
      "",
    )}</datalist></label><p class="h">Por enquanto o nome é digitado; ele fica na lista para os próximos processos. No sistema final será o usuário logado.</p></div>`;
};

/* 3 e 4. botão ⓘ e botões de adicionar no topo, em cada aba */
const INFOTX = {
  0: "Preencha a identificação do processo: código, nome, objetivo, escopo, versão, data, validade e responsável. A área de origem é onde o processo nasce; a abrangência são as outras áreas afetadas. O Documento de Registro à direita se atualiza sozinho e qualquer campo dele pode ser clicado para editar.",
  2: "Cadastre as etapas do fluxograma na ordem em que acontecem. Escolha o tipo de símbolo, descreva a etapa (até 50 caracteres), a raia (selecione ou digite), quem executa, aprova, é consultado ou informado (RACI) e o SIPOC da etapa. O caminho Sim segue para a próxima etapa da lista; a decisão pede para onde vai o Não. Clique numa caixa do fluxograma à direita para ajustar ali mesmo, inclusive trocar o tipo.",
  1: "O SIPOC nasce das etapas. Aqui você marca quais etapas aparecem como P (Processo) e informa, por etapa, fornecedores (S), entradas (I), saídas (O) e clientes (C), separando vários itens por ponto e vírgula. Itens que não pertencem a nenhuma etapa entram pelo botão + Incluir, na visualização do SIPOC à direita, sem alterar as etapas.",
  3: "Registre os riscos (FMEA): etapa, falha, causa, efeito e notas de severidade (S), ocorrência (O) e detecção (D); o NPR é calculado. Depois registre as melhorias em 5W2H para os riscos priorizados.",
  4: "Cadastre os indicadores do processo: nome, tipo, meta, unidade, frequência e ficha técnica.",
  6: "Revise o processo e use as ações desta aba para enviá-lo à próxima fase do fluxo de aprovação.",
};
function infoPop() {
  $("md2").innerHTML =
    `<div class="mc" style="max-width:580px"><div class="rw"><b style="flex:1;color:var(--az)">ⓘ Como preencher esta aba</b><button class="b" onclick="closeM2()">Entendi</button></div><div style="font-size:13px;line-height:1.55">${S.infoTx || "Sem orientações para esta aba."}</div></div>`;
  $("md2").style.display = "flex";
}
const _pn4 = pane;
pane = function () {
  if (S.tab === 0) {
    const original = S.tab, sections = [];
    for (const [k, title] of [
      [0, "Processo"],
      [2, "Etapas"],
      [1, "SIPOC"],
      [3, "FMEA / 5W2H"],
      [4, "Indicadores"],
      [6, "Validação"],
    ]) {
      S.tab = k;
      _pn4();
      const fs = $("pn").querySelector("fieldset.fs"),
        content = fs ? fs.innerHTML : $("pn").innerHTML;
      if (fs)
        fs.querySelectorAll("button").forEach((b) => {
          if (/^Pr.ximo:/.test(b.textContent.trim())) b.remove();
        });
      if (content.trim())
        sections.push(`<section class="piq-form-section" data-form-stage="${k}"><h3>${title}</h3>${fs ? fs.innerHTML : content}</section>`);
    }
    S.tab = original;
    $("pn").innerHTML = `<fieldset class="fs">${sections.join("")}</fieldset>`;
  } else _pn4();
  const el = $("pn");
  if (!el) return;
  const k = S.tab;
  el.classList.toggle("process-form", k === 0);
  if (k === 0) {
    const section = el.querySelector(".piq-form-section");
    const shortFields = section && section.querySelectorAll(":scope > label");
    const responsible = section && section.querySelector('input[list="dlResp"]')?.closest("label");
    if (shortFields?.length && responsible && !section.querySelector(".piq-identification-grid")) {
      const grid = document.createElement("div");
      grid.className = "piq-identification-grid";
      shortFields[0].before(grid);
      grid.append(shortFields[0], responsible);
    }
  }
  const
    ps = [...el.querySelectorAll(":scope > p.h,:scope > fieldset > p.h")];
  S.infoTx = ps.length
    ? ps.map((x) => x.innerHTML).join("<br><br>")
    : INFOTX[k] || "";
  ps.forEach((x) => x.remove());
  let bar =
    el.firstElementChild && el.firstElementChild.style.position === "sticky"
      ? el.firstElementChild
      : null;
  if (!bar && (k === 3 || k === 4)) {
    const B =
      k === 3
        ? [
            ["+ Adicionar risco", "S.fx='fmea';addF()"],
            ["+ Adicionar 5W2H", "S.fx='w2';addW()"],
          ]
        : [["+ Adicionar indicador", "addK()"]];
    bar = document.createElement("div");
    bar.className = "rw";
    bar.style.cssText =
      "flex-wrap:wrap;gap:8px;align-items:center;position:sticky;top:0;z-index:6;background:#fff;padding:6px 0;border-bottom:1px solid var(--c3)";
    B.forEach(([t, f]) =>
      bar.insertAdjacentHTML(
        "beforeend",
        `<button class="topb" onclick="${f}">${t}</button>`,
      ),
    );
    [...el.querySelectorAll("button")]
      .filter((b) =>
        /^\+ adicionar (risco|5W2H|indicador)$/i.test(b.textContent.trim()),
      )
      .forEach((b) => b.remove());
    el.insertBefore(bar, el.firstChild);
  }
  if (!bar) {
    bar = document.createElement("div");
    bar.className = "rw";
    bar.style.cssText =
      "position:sticky;top:0;z-index:6;background:#fff;padding:6px 0";
    el.insertBefore(bar, el.firstChild);
  }
  if (S.infoTx)
    bar.insertAdjacentHTML(
      "beforeend",
      '<button class="infob" onclick="infoPop()" title="Como preencher esta aba" aria-label="Como preencher esta aba">ⓘ</button>',
    );
};

/* cabeçalho institucional nas abas da direita */
function regHead(t) {
  const i = P().info,
    v = (x) => (fl(x) ? esc(x) : "—"),
    td =
      "padding:3px 8px;border:1px solid #b9c4cc;font-size:12px;cursor:pointer",
    th = td + ";background:#e8eef2;font-weight:700;width:14%;cursor:default",
    c = (k, x) =>
      `<td style="${td}" onclick="rgEdit('${k}')" title="Clique para editar">${x}</td>`;
  return `<div class="rgh" style="background:#fff;border:1px solid #A2AAAD;border-radius:6px;padding:8px 10px;margin-bottom:10px"><div style="display:flex;align-items:center;gap:12px;border-bottom:2px solid #0077C8;padding-bottom:6px;margin-bottom:6px"><img src="${LOGO}" height="38" alt="HCFMUSP"><div style="flex:1;text-align:center"><div style="font-size:10.5px;color:#5B6770">PIQ - Plataforma Integrada da Qualidade</div><b style="font-size:15px;color:#004F71">${esc(t)}</b></div><div style="font-size:11px;text-align:right">Versão<br><b>${esc(fl(i.versao) || "—")}</b></div></div><table style="width:100%;border-collapse:collapse"><tr><td style="${th}">Código</td>${c("codigo", v(i.codigo))}<td style="${th}">Processo</td>${c("nome", v(i.nome))}<td style="${th}">Data</td>${c("dataReg", esc(mA(i.dataReg) || mA(tdy())))}</tr><tr><td style="${th}">Área de origem</td>${c("area", v(areasTxt(i)))}<td style="${th}">Responsável</td>${c("dono", v(i.dono || UNM))}<td style="${th}">Validade</td>${c("revisao", v(mA(i.revisao)))}</tr></table></div>`;
}
const _tc = tabC;
tabC = function (b) {
  const r = _tc(b);
  return [1, 2, 3, 5, 6, 7].includes(S.rt) ? regHead(RT[S.rt]) + r : r;
};

/* 5. busca no sistema (base para a futura busca com IA) */
function gsRun(q) {
  const R = $("gsRes");
  q = String(q || "")
    .toLowerCase()
    .split(/\s+/)
    .filter((x) => x.length > 1);
  if (!q.length) {
    R.style.display = "none";
    return;
  }
  const out = [];
  S.procs.forEach((p, i) => {
    const o = p.info,
      t = [
        o.codigo,
        o.nome,
        o.objetivo,
        areasTxt(o),
        o.dono,
        (p.steps || [])
          .map((s) => [s.txt, s.docRef, s.sist, s.resp].join(" "))
          .join(" "),
        (p.kpi || []).map((k) => k.nome).join(" "),
      ]
        .join(" ")
        .toLowerCase(),
      sc = q.filter((w) => t.includes(w)).length;
    if (sc) out.push([sc, i]);
  });
  out.sort((a, b) => b[0] - a[0]);
  R.innerHTML = out.length
    ? out
        .slice(0, 8)
        .map(([, i]) => {
          const o = S.procs[i].info;
          return `<div onmousedown="gsGo(${i})" style="padding:6px 10px;cursor:pointer;border-bottom:1px solid #eee"><b>${esc(o.codigo || "")}</b> ${esc(o.nome || "(sem nome)")}<br><small>${esc(areasTxt(o))}</small></div>`;
        })
        .join("")
    : '<div style="padding:8px 10px">Nada encontrado nos processos cadastrados.</div>';
  R.style.display = "block";
}
function gsGo(i) {
  $("gsRes").style.display = "none";
  $("gsIn").value = "";
  S.mod = "mapa";
  sw(i);
}
/* migração do SIPOC antigo e reinício */
const _ro3 = route;
route = function () {
  let ch = 0;
  S.procs.forEach((p) => {
    if (migSipoc(p)) ch = 1;
  });
  if (ch) save();
  _ro3();
};
S.mod = "areas";
route();

/* ===== PIQ · ajustes de rodapé ===== */
function gaF(p) {
  const H = (p.hist || [])
    .filter((r) => r.ini)
    .sort((a, b) => (a.ini < b.ini ? -1 : 1));
  if (!H.length) return '<span class="h">Nenhuma fase registrada ainda.</span>';
  const d = (v) => new Date(v + "T00:00:00").getTime(),
    td = tdy(),
    f = (v) => v.slice(8, 10) + "/" + v.slice(5, 7),
    L = H.map((r) =>
      Math.max(1, Math.round((d(r.fim || td) - d(r.ini)) / 864e5)),
    ),
    T = L.reduce((a, b) => a + b, 0);
  return `<div style="display:flex;gap:2px;width:100%;height:32px">${H.map(
    (r, i) => {
      const pc = Math.round((L[i] / T) * 100),
        lb =
          pc >= 24
            ? `${esc(r.fase)} · ${L[i]} d · ${pc}%`
            : pc >= 10
              ? `${L[i]} d · ${pc}%`
              : `${pc}%`;
      return `<div title="${esc(r.fase)}: ${f(r.ini)} → ${r.fim ? f(r.fim) : "em andamento"} · ${L[i]} dia(s) · ${pc}% do tempo total" style="flex:${L[i]} 1 0;min-width:0;display:flex;align-items:center;justify-content:center;background:${CL[r.fase] || "#A2AAAD"};color:${r.fase === "Em validação" ? "#3F4A52" : "#fff"};font-size:11px;border-radius:3px;overflow:hidden;white-space:nowrap">${lb}${r.fim ? "" : " ▸"}</div>`;
    },
  ).join("")}</div>`;
}
function ftUpd() {
  const f = $("ft");
  if (f) f.remove();
  fitGrid();
}
ftUpd();

/* ===== PIQ · 02/12d: barra única do fluxograma · versões · Aprovações · Consultor ===== */
document.head.insertAdjacentHTML(
  "beforeend",
  `<style>
.pqbd{background:#CE0037;color:#fff;border-radius:10px;padding:0 7px;font-size:11px;margin-left:4px}
.pqban{background:#FFF4CC;border:1px solid #F1C400;border-radius:6px;padding:6px 10px;margin-bottom:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12.5px}
.pqvs{margin-left:auto;display:flex;gap:6px;align-items:center;flex-wrap:wrap}.pqvs select{width:auto;max-width:230px;padding:4px 6px}
.pqst{display:inline-block;color:#fff;border-radius:9px;padding:0 8px;font-size:11px}
.pqap{padding:16px 20px}.pqap h3{margin:16px 0 6px;color:var(--az)}.pqap .pkc{cursor:default;margin-bottom:8px}
.pqc{display:flex;height:calc(100vh - 190px);min-height:440px}.pqc aside{width:240px;border-right:1px solid var(--c3);padding:10px;overflow:auto;flex:none}
.pqc aside .hi{display:flex;gap:4px;align-items:center;padding:6px 8px;border-radius:6px;cursor:pointer;font-size:12.5px}.pqc aside .hi:hover,.pqc aside .hi.on{background:#E8F4FB}.pqc aside .hi span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pqc section{flex:1;display:flex;flex-direction:column;min-width:0}.pqm{flex:1;overflow:auto;padding:16px 20px}
.pqu{margin:8px 0 8px auto;max-width:78%;background:#004F71;color:#fff;padding:8px 12px;border-radius:12px 12px 2px 12px;width:fit-content}
.pqa{margin:8px auto 8px 0;max-width:92%;background:#F3F6F8;padding:8px 12px;border-radius:12px 12px 12px 2px;font-size:13.5px}
.pqa ul{padding-left:0;list-style:none;margin:6px 0}.pqa li{padding:6px 0;border-bottom:1px solid #e3e8ec}.pqa p{margin:4px 0}
.pqi{display:flex;gap:8px;padding:10px 20px;border-top:1px solid var(--c3)}.pqi textarea{flex:1;resize:none;height:44px}
.pqh{text-align:center;margin:8% auto 12px}.pqh h2{color:var(--az);margin:0 0 4px}.pqch{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:12px}
.pqch button{border:1px solid var(--c3);background:#fff;border-radius:16px;padding:6px 12px;cursor:pointer}
</style>`,
);
const pqNz = (s) =>
  String(s == null ? "" : s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const pqCp = (o) => JSON.parse(JSON.stringify(o));

/* ---------- 1. devolução com motivo obrigatório ---------- */
const _pqMv = mvSt;
mvSt = function (v, a) {
  if (S.vv)
    return msg(
      "Você está vendo uma versão anterior (somente leitura). Volte à versão atual para agir.",
    );
  const p0 = P(),
    i0 = p0.info;
  if (
    v === "Rascunho" &&
    ["Em revisão", "Em validação", "Em aprovação"].includes(i0.status) &&
    !S.dOk
  )
    return pqAskDev(a);
  const was = i0.status;
  _pqMv(v, a);
  const q = S.procs[S.cur];
  if (!q) return;
  if (was !== "Aprovado" && q.info.status === "Aprovado")
    pqSnap(q, "Aprovação final");
  if (was === "Rascunho" && q.info.status === "Em revisão") delete q.devol;
  save();
  if (S.apBack && $("md2").style.display !== "flex") {
    S.apBack = 0;
    S.mod = "aprov";
    route();
  }
};
function pqAskDev(a) {
  $("md2").innerHTML =
    `<div class="mc" style="max-width:480px"><b style="color:var(--vm)">Devolver ao autor</b><p class="h">Explique o que precisa ser ajustado. O motivo fica registrado na Evolução e aparece para o autor.</p><label>Motivo da devolução (obrigatório)<textarea id="dM" rows="4" placeholder="Ex.: falta descrever o fluxo de exceção na etapa 4"></textarea></label><div class="rw"><button class="x" onclick="closeM2()">Cancelar</button><button class="b" onclick="pqOkDev('${a}')">Devolver</button></div></div>`;
  $("md2").style.display = "flex";
}
function pqOkDev(a) {
  const m = fl($("dM").value);
  if (m.length < 10)
    return msg("Descreva o motivo da devolução (mínimo de 10 caracteres).");
  const p = P();
  closeM2();
  p.devol = { data: tdy(), pf: PFL, nome: UNM, fase: p.info.status, motivo: m };
  S.dOk = 1;
  S.mt = "Motivo: " + m;
  mvSt("Rascunho", a);
  S.dOk = 0;
}
const _pqMa = mvAt;
mvAt = function (i, v, a) {
  S.apBack = S.mod === "aprov";
  _pqMa(i, v, a);
};

/* ---------- 2. versões ---------- */
function pqSnap(p, motivo) {
  const i = p.info;
  p.versoes = p.versoes || [];
  let n = fl(i.versao) || "—",
    lab = n,
    c = 2;
  while (p.versoes.some((v) => v.n === lab)) lab = n + " (" + c++ + ")";
  p.versoes.push({
    n: lab,
    data: tdy(),
    motivo: motivo || "",
    por: UNM || PFN(),
    snap: pqCp({
      info: i,
      steps: p.steps,
      sipoc: p.sipoc,
      fmea: p.fmea,
      w2: p.w2,
      kpi: p.kpi,
      doc: p.doc || {},
      docTipo: p.docTipo || "POP",
      revs: p.revs || [],
    }),
  });
}
function pqEnsure(p) {
  if (p && p.info.status === "Aprovado" && !(p.versoes && p.versoes.length)) {
    pqSnap(p, "Versão vigente (registrada ao ativar o controle de versões)");
    save();
  }
}
function pqEnter(k) {
  if (S.vv) pqExit(true);
  const real = S.procs[S.cur],
    v = real.versoes && real.versoes[k];
  if (!v) return;
  const s = pqCp(v.snap);
  S.vv = { i: S.cur, k, real, n: v.n, data: v.data };
  S.procs[S.cur] = Object.assign({}, real, {
    info: Object.assign(s.info, { status: "Aprovado" }),
    steps: s.steps,
    sipoc: s.sipoc,
    fmea: s.fmea,
    w2: s.w2,
    kpi: s.kpi,
    doc: s.doc,
    docTipo: s.docTipo,
    revs: s.revs,
  });
  if (S.mod === "mapa") renderMapa();
}
function pqExit(q) {
  if (!S.vv) return;
  S.procs[S.vv.i] = S.vv.real;
  S.vv = null;
  if (!q && S.mod === "mapa") renderMapa();
}
function pqVer(v) {
  v === "cur" ? pqExit() : pqEnter(+v);
}
const _pqSave = save;
save = function () {
  if (S.vv) return;
  _pqSave();
};
const _pqSw = sw;
sw = function (i) {
  pqExit(true);
  S.apBack = 0;
  _pqSw(i);
};
const _pqSm = setMod;
setMod = function (m) {
  pqExit(true);
  S.apBack = 0;
  _pqSm(m);
};
const _pqBk = bkp;
bkp = function () {
  pqExit(true);
  _pqBk();
};
const _pqAa = addAnexo;
addAnexo = function (k, f) {
  if (S.vv) return msg("Versão anterior: somente leitura.");
  _pqAa(k, f);
};
const _pqAf = addFlux;
addFlux = function (f) {
  if (S.vv) return msg("Versão anterior: somente leitura.");
  _pqAf(f);
};
function pqDiff(A, B) {
  const sa = new Map((A.steps || []).map((s) => [s.id, s])),
    sb = new Map((B.steps || []).map((s) => [s.id, s])),
    lab = (s) =>
      esc((s.txt || "(sem descrição)").slice(0, 70)) +
      " <small>(" +
      esc((T.find((x) => x[0] === s.t) || [0, s.t])[1]) +
      ")</small>",
    add = [],
    rem = [],
    chg = [];
  sb.forEach((s, id) => {
    if (!sa.has(id)) add.push(lab(s));
    else {
      const o = sa.get(id),
        f = [];
      [
        ["txt", "descrição"],
        ["t", "símbolo"],
        ["resp", "raia"],
        ["R", "Executa"],
        ["A", "Aprova"],
        ["C", "Consultado"],
        ["I", "Informado"],
        ["nao", "caminho “Não”"],
        ["prox", "próxima etapa"],
      ].forEach(([k, l]) => {
        if (String(o[k] || "") !== String(s[k] || "")) f.push(l);
      });
      if (f.length) chg.push(lab(s) + " — mudou: " + f.join(", "));
    }
  });
  sa.forEach((s, id) => {
    if (!sb.has(id)) rem.push(lab(s));
  });
  const inf = [
      ["nome", "Nome"],
      ["objetivo", "Objetivo"],
      ["escopoIni", "Escopo – início"],
      ["escopoFim", "Escopo – término"],
      ["dono", "Responsável"],
      ["area", "Área"],
    ]
      .filter(([k]) => String(A.info[k] || "") !== String(B.info[k] || ""))
      .map((x) => x[1]),
    cnt = [
      ["fmea", "riscos (FMEA)"],
      ["kpi", "indicadores"],
      ["w2", "ações 5W2H"],
    ]
      .map(([k, l]) => {
        const a = (A[k] || []).length,
          b = (B[k] || []).length;
        return a !== b ? `${l}: ${a} → ${b}` : "";
      })
      .filter(Boolean),
    sp = ["f", "e", "p", "s", "c"].some(
      (k) =>
        JSON.stringify((A.sipoc || {})[k] || []) !==
        JSON.stringify((B.sipoc || {})[k] || []),
    );
  const ul = (t, c, l) =>
    l.length
      ? `<h4 style="color:${c};margin:10px 0 2px">${t} (${l.length})</h4><ul>${l.map((x) => `<li>${x}</li>`).join("")}</ul>`
      : "";
  const h =
    ul("Etapas incluídas", "#2e7d32", add) +
    ul("Etapas removidas", "#CE0037", rem) +
    ul("Etapas alteradas", "#b26a00", chg) +
    (inf.length
      ? `<h4 style="margin:10px 0 2px">Cadastro alterado</h4><p>${inf.join(", ")}</p>`
      : "") +
    (cnt.length
      ? `<h4 style="margin:10px 0 2px">Quantidades</h4><ul>${cnt.map((x) => `<li>${x}</li>`).join("")}</ul>`
      : "") +
    (sp ? "<p>O SIPOC foi alterado.</p>" : "");
  return (
    h ||
    '<p class="h">Nenhuma diferença nos dados estruturados (cadastro, etapas, SIPOC, FMEA, indicadores).</p>'
  );
}
function pqCmp() {
  const real = S.vv ? S.vv.real : P(),
    V = real.versoes || [];
  let a, b, la, lb;
  if (S.vv) {
    const k = S.vv.k;
    if (k < 1)
      return msg(
        "Esta é a primeira versão registrada: não há versão anterior para comparar.",
      );
    a = V[k - 1].snap;
    b = V[k].snap;
    la = "v" + V[k - 1].n;
    lb = "v" + V[k].n;
  } else {
    if (!V.length)
      return msg(
        "Ainda não há versão aprovada para comparar. A primeira versão nasce na aprovação final.",
      );
    const v = V[V.length - 1];
    a = v.snap;
    b = {
      info: real.info,
      steps: real.steps,
      sipoc: real.sipoc,
      fmea: real.fmea,
      w2: real.w2,
      kpi: real.kpi,
    };
    la = "v" + v.n + " (aprovada)";
    lb = "versão atual";
  }
  $("md2").innerHTML =
    `<div class="mc" style="max-width:640px;max-height:84vh;overflow:auto"><div class="rw"><b style="flex:1;color:var(--az)">O que mudou: ${esc(la)} → ${esc(lb)}</b><button class="b" onclick="closeM2()">Fechar</button></div>${pqDiff(a, b)}</div>`;
  $("md2").style.display = "flex";
}

/* ---------- 3. barra única + seletor de versão (painel da direita) ---------- */
const _pqRt = rt;
rt = function () {
  _pqRt();
  try {
    pqBar();
  } catch (e) {
    console.error(e);
  }
};
function pqBar() {
  const R = $("R");
  if (!R || !S.procs.length || S.mod !== "mapa") return;
  const sc = R.querySelector(".sc");
  if (!sc) return;
  const real = S.vv ? S.vv.real : P();
  pqEnsure(real);
  let am = sc.querySelector('button[onclick*="openM"]'),
    host = am ? am.parentElement : null;
  if (!host) {
    host = document.createElement("div");
    host.className = "rw np";
    host.style.cssText = "margin-bottom:6px;flex-wrap:wrap";
    sc.insertBefore(host, sc.firstChild);
  }
  am?.remove();
  const rows = [...sc.children].filter(
      (e) => e.classList && e.classList.contains("rw"),
    ),
    und = rows.find(
      (r) => r !== host && r.querySelector('button[onclick="hUndo()"]'),
    );
  if (und && S.rt === 0) {
    const hint = host.querySelector("span.h");
    if (hint) {
      host.title = hint.textContent;
      hint.remove();
    }
    [...und.children].reverse().forEach((x) => {
      x.style.marginLeft = "";
      host.insertBefore(x, host.firstChild);
    });
    und.remove();
    host.style.justifyContent = "flex-start";
    host.style.gap = "6px";
  }
  const V = real.versoes || [],
    cur = S.vv ? "v" + S.vv.k : "cur",
    o = V.map(
      (v, k) =>
        `<option value="${k}"${cur === "v" + k ? " selected" : ""}>v${esc(v.n)} – aprovada em ${mA(v.data) || esc(v.data)}</option>`,
    )
      .reverse()
      .join("");
  host.insertAdjacentHTML(
    "beforeend",
    `<span class="pqvs np" title="Versões deste documento"><select aria-label="Versão do documento" onchange="pqVer(this.value)"><option value="cur"${S.vv ? "" : " selected"}>Atual · v${esc(fl(real.info.versao) || "—")} · ${esc(real.info.status)}</option>${o}</select><button class="x" onclick="pqCmp()" title="Mostra etapas incluídas, removidas ou alteradas">≠ O que mudou?</button></span>`,
  );
  if (S.vv)
    sc.insertAdjacentHTML(
      "afterbegin",
      `<div class="pqban np">🕘 Você está vendo uma <b>versão anterior</b> (v${esc(S.vv.n)}, aprovada em ${mA(S.vv.data) || esc(S.vv.data)}), somente leitura. Anexos mostram o arquivo atual.<button class="b" onclick="pqVer('cur')">Voltar à versão atual</button></div>`,
    );
}

/* ---------- 4. Aprovações ---------- */
const MODS = [
  ["areas", "🏢", "Áreas", 1],
  ["painel", "📊", "Processos", 1],
  ["mapa", "🔄", "Mapeamento de Processos", 1],
];
MODS.splice(2, 0, ["aprov", "✅", "Aprovações", 1]);
MODS.push(["consultor", "✨", "Histórico", 1]);
function pqPend() {
  const o = [];
  S.procs.forEach((p, i) => {
    const s = p.info.status;
    try {
      if (
        s !== "Rascunho" &&
        s !== "Aprovado" &&
        FX(p)[0].split(",").includes(PFL)
      )
        o.push([p, i]);
    } catch (e) {}
  });
  return o;
}
function renderHistorico() {
  const filter = S.histFilter || "all",
    all = S.procs.map((p, i) => [p, i]),
    shown = filter === "all" ? all : all.filter((x) => String(x[1]) === filter),
    dtHist = (value) => {
      if (!value) return "Data não informada";
      const raw = String(value),
        d = new Date(raw.includes("T") ? raw : raw.slice(0, 10) + "T12:00:00");
      if (Number.isNaN(d.getTime())) return esc(raw);
      return d.toLocaleString("pt-BR", raw.includes("T") ? { dateStyle: "short", timeStyle: "short" } : { dateStyle: "long" });
    },
    phaseRows = [],
    auditRows = [];
  shown.forEach(([p, i]) => {
    (p.hist || []).forEach((h) => phaseRows.push({ ...h, p, i }));
    const audit = Array.isArray(p.audit) && p.audit.length
      ? p.audit.map((a) => ({ ...a, p, i }))
      : (p.log || []).map((a) => ({
          data: a.data,
          usuario: a.nome,
          perfil: a.pf,
          acao: a.acao,
          processo: p.info.codigo || p.info.nome,
          etapa: "",
          descricao: "",
          anterior: "",
          atual: a.st || "",
          p,
          i,
        }));
    auditRows.push(...audit);
  });
  phaseRows.sort((a, b) => String(b.ini || "").localeCompare(String(a.ini || "")));
  auditRows.sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")));
  const options = all.map(([p, i]) => `<option value="${i}"${filter === String(i) ? " selected" : ""}>${esc(p.info.codigo || "Sem código")} · ${esc(p.info.nome || "Processo sem nome")}</option>`).join("");
  const phaseHtml = phaseRows.length ? phaseRows.map((h) => `<article class="hist-entry"><span class="hist-entry-mark" style="--hist-color:${CL[h.fase] || "#287887"}"></span><div class="hist-entry-body"><div class="hist-entry-top"><b>${esc(h.fase || "Fase sem nome")}</b><time>${dtHist(h.ini)}</time></div><span class="hist-process-link" onclick="sw(${h.i})">${esc(h.p.info.codigo || "—")} · ${esc(h.p.info.nome || "Processo sem nome")}</span><p>${h.fim ? `Concluída em ${dtHist(h.fim)}` : "Fase atual"}${h.resp ? ` · Responsável: ${esc(h.resp)}` : ""}${h.versao ? ` · v${esc(h.versao)}` : ""}</p></div></article>`).join("") : '<div class="hist-empty">Ainda não há fases registradas para este filtro.</div>';
  const auditHtml = auditRows.length ? auditRows.map((a) => `<article class="hist-audit-entry"><div class="hist-audit-icon">${/^aprovar|validar|concluir/i.test(a.acao || "") ? "✓" : "•"}</div><div class="hist-audit-body"><div class="hist-entry-top"><b>${esc(a.acao || "Movimentação")}</b><time>${dtHist(a.data)}</time></div><span class="hist-process-link" onclick="sw(${a.i})">${esc(a.p.info.codigo || "—")} · ${esc(a.p.info.nome || "Processo sem nome")}</span>${a.descricao ? `<p>${esc(a.descricao)}</p>` : ""}<div class="hist-audit-meta">${esc(a.usuario || "Usuário não informado")}${a.perfil ? ` · ${esc((PF.find((x) => x[0] === a.perfil) || [0, a.perfil])[1])}` : ""}${a.etapa ? ` · ${esc(a.etapa)}` : ""}${a.anterior || a.atual ? ` · ${esc(a.anterior || "—")} → ${esc(a.atual || "—")}` : ""}</div></div></article>`).join("") : '<div class="hist-empty">Ainda não há movimentações registradas para este filtro.</div>';
  const current = shown.filter(([p]) => p.info.status !== "Aprovado").length;
  $("main").innerHTML = `<div class="history-page"><header class="history-hero"><div><span class="history-eyebrow">PIQ · Acompanhamento</span><h1>Histórico</h1><p>Acompanhe a evolução das fases e as movimentações registradas nos processos.</p></div><label class="history-filter">Processo<select aria-label="Filtrar histórico por processo" onchange="S.histFilter=this.value;renderHistorico()"><option value="all"${filter === "all" ? " selected" : ""}>Todos os processos</option>${options}</select></label></header><section class="history-stats"><article><span>Processos</span><b>${shown.length}</b></article><article><span>Fases registradas</span><b>${phaseRows.length}</b></article><article><span>Movimentações</span><b>${auditRows.length}</b></article><article><span>Em andamento</span><b>${current}</b></article></section><div class="history-columns"><section class="history-panel"><header><div><h2>Evolução</h2><p>Fases e responsáveis ao longo do tempo</p></div><span class="history-count">${phaseRows.length}</span></header><div class="history-timeline">${phaseHtml}</div></section><section class="history-panel"><header><div><h2>Histórico de atividades</h2><p>Ações e alterações registradas</p></div><span class="history-count">${auditRows.length}</span></header><div class="history-activity-list">${auditHtml}</div></section></div></div>`;
  const dayMs = 86400000,
    toDay = (value) => {
      const [y, m, d] = String(value || "").slice(0, 10).split("-").map(Number);
      return y && m && d ? Math.floor(Date.UTC(y, m - 1, d) / dayMs) : NaN;
    },
    tasks = phaseRows.map((h) => ({ ...h, startDay: toDay(h.ini), endDay: toDay(h.fim || tdy()) }))
      .filter((h) => Number.isFinite(h.startDay) && Number.isFinite(h.endDay)),
    todayDay = toDay(tdy()),
    minDay = tasks.length ? Math.min(todayDay, tasks.reduce((min, h) => Math.min(min, h.startDay), Infinity)) : todayDay,
    maxDay = tasks.length ? Math.max(todayDay, tasks.reduce((max, h) => Math.max(max, h.endDay), -Infinity)) : todayDay,
    firstDate = new Date(minDay * dayMs),
    lastDate = new Date(maxDay * dayMs),
    axisStart = Math.floor(Date.UTC(firstDate.getUTCFullYear(), firstDate.getUTCMonth(), 1) / dayMs),
    axisEnd = Math.floor(Date.UTC(lastDate.getUTCFullYear(), lastDate.getUTCMonth() + 1, 1) / dayMs),
    dayCount = Math.max(1, axisEnd - axisStart),
    cell = 34,
    dateLabel = (day) => new Date(day * dayMs).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit" }),
    monthLabel = (date) => date.toLocaleDateString("pt-BR", { timeZone: "UTC", month: "long", year: "numeric" }),
    months = [];
  for (let offset = 0; offset < dayCount;) {
    const date = new Date((axisStart + offset) * dayMs),
      monthEndDay = Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) / dayMs),
      days = Math.min(monthEndDay - (axisStart + offset), dayCount - offset);
    months.push(`<div style="grid-column:span ${days}">${esc(monthLabel(date))}</div>`);
    offset += days;
  }
  const daysHtml = Array.from({ length: dayCount }, (_, offset) => {
    const day = axisStart + offset,
      date = new Date(day * dayMs),
      weekend = date.getUTCDay() === 0 || date.getUTCDay() === 6,
      today = day === todayDay,
      weekday = date.toLocaleDateString("pt-BR", { timeZone: "UTC", weekday: "short" }).replace(".", "");
    return `<div class="history-gantt-day${weekend ? " weekend" : ""}${today ? " is-today" : ""}"><span>${today ? "HOJE" : esc(weekday)}</span><b>${dateLabel(day)}</b></div>`;
  }).join("");
  const ganttRows = tasks.map((h) => {
    const left = Math.max(0, h.startDay - axisStart) * cell,
      width = Math.max(cell, (h.endDay - h.startDay + 1) * cell),
      phase = esc(h.fase || "Fase");
    return `<div class="history-gantt-task-row"><button type="button" class="history-gantt-task-label" onclick="sw(${h.i})"><b>${esc(h.p.info.nome || "Processo sem nome")}</b><span>${esc(h.p.info.codigo || "Sem código")} · ${phase}</span><small>${dateLabel(h.startDay)} → ${dateLabel(h.endDay)}${h.resp ? ` · ${esc(h.resp)}` : ""}</small></button><div class="history-gantt-lane" style="width:${dayCount * cell}px"><span class="history-gantt-today" style="left:${(todayDay - axisStart) * cell}px" aria-label="Hoje"></span><span class="history-gantt-bar" style="left:${left}px;width:${width}px;--phase-color:${CL[h.fase] || "#287887"}" title="${phase} · ${dateLabel(h.startDay)} a ${dateLabel(h.endDay)}">${phase}</span></div></div>`;
  }).join("");
  const ganttPanel = document.createElement("section");
  ganttPanel.className = "history-gantt-panel";
  ganttPanel.innerHTML = `<details class="history-gantt-details"${S.histGanttCollapsed ? "" : " open"} ontoggle="S.histGanttCollapsed=!this.open"><summary class="history-gantt-head"><div><h2>Linha do tempo</h2><p>Períodos das fases registradas por processo</p></div><span class="history-count">${tasks.length}</span><i class="history-gantt-chevron" aria-hidden="true"></i></summary><div class="history-gantt-content">${tasks.length ? `<div class="history-gantt-scroll"><div class="history-gantt-calendar" style="--day-count:${dayCount};--cell-width:${cell}px"><div class="history-gantt-month-row"><b>Processo / fase</b><div class="history-gantt-months">${months.join("")}</div></div><div class="history-gantt-day-row"><span></span><div class="history-gantt-days">${daysHtml}</div></div>${ganttRows}</div></div><div class="history-gantt-legend"><span><i class="history-gantt-today-key"></i>Hoje</span>${[...new Set(tasks.map((h) => h.fase).filter(Boolean))].map((fase) => `<span><i style="--phase-color:${CL[fase] || "#287887"}"></i>${esc(fase)}</span>`).join("")}</div>` : '<div class="history-empty">Ainda não há períodos de fase para montar o cronograma.</div>'}</div></details>`;
  const columns = $("main").querySelector(".history-columns");
  if (columns) columns.before(ganttPanel);
  const panels = [...$("main").querySelectorAll(".history-panel")];
  panels.forEach((panel, index) => {
    const header = panel.querySelector(":scope > header");
    if (!header) return;
    const content = document.createElement("div"),
      toggle = document.createElement("button"),
      collapsed = Boolean(S.histPanels && S.histPanels[index]);
    content.className = "history-panel-content";
    while (header.nextSibling) content.append(header.nextSibling);
    toggle.type = "button";
    toggle.className = "history-panel-toggle";
    toggle.setAttribute("aria-expanded", String(!collapsed));
    toggle.innerHTML = `${header.innerHTML}<span class="history-chevron" aria-hidden="true"></span>`;
    toggle.onclick = () => {
      S.histPanels = S.histPanels || {};
      S.histPanels[index] = !collapsed;
      renderHistorico();
    };
    header.replaceWith(toggle);
    panel.append(content);
    panel.classList.toggle("is-collapsed", collapsed);
  });
}
side = function () {
  const n = pqPend().length;
  $("sideItems").innerHTML = MODS.map(
      ([k, ic, l]) =>
        `<button class="${S.mod === k ? "on" : ""}" aria-label="${esc(l)}" title="${esc(l)}" aria-current="${S.mod === k ? "page" : "false"}" onclick="setMod('${k}')"><span class="ic">${navIcon(k)}</span><span>${l}${k === "aprov" && n ? ` <b class="pqbd">${n}</b>` : ""}</span></button>`,
    ).join("");
};
function ensurePiqAssistant() {
  let ia = $("piqIa");
  if (!ia) {
    ia = document.createElement("button");
    ia.id = "piqIa";
    ia.className = "piq-ia";
    ia.type = "button";
    ia.title = "Abrir Consultor";
    ia.setAttribute("aria-label", "Abrir Consultor");
    ia.innerHTML = '<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8 14.3 9.7 21.2 12l-6.9 2.3L12 21.2l-2.3-6.9L2.8 12l6.9-2.3z"/><path d="m19 2 .7 2.3L22 5l-2.3.7L19 8l-.7-2.3L16 5l2.3-.7z"/></svg>';
    ia.onclick = pqPop;
  }
  if (ia.parentElement !== document.body) document.body.appendChild(ia);
}
const _pqRo = route;
route = function () {
  if (S.vv && S.mod !== "mapa") pqExit(true);
  if (S.mod === "aprov") {
    side();
    renderAprov();
    ftUpd();
    ensurePiqAssistant();
    return;
  }
  if (S.mod === "consultor") {
    side();
    renderHistorico();
    ftUpd();
    ensurePiqAssistant();
    return;
  }
  _pqRo();
  ensurePiqAssistant();
};
const pqDias = (p) => {
  const o = (p.hist || []).filter((r) => !r.fim).pop();
  return o && o.ini
    ? Math.max(
        0,
        Math.round(
          (new Date(tdy() + "T12:00:00") - new Date(o.ini + "T12:00:00")) /
            864e5,
        ),
      )
    : null;
};
function renderAprov() {
  const openProgress = $("main").querySelector(".apdet");
  if (openProgress) S.apInProgressOpen = openProgress.open;
  const mine = pqPend(),
    isM = (i) => mine.some((x) => x[1] === i),
    dv = [],
    ou = [],
    L = [];
  S.procs.forEach((p, i) => {
    const st = p.info.status;
    if (st === "Rascunho" && p.devol) dv.push([p, i]);
    else if (st !== "Rascunho" && st !== "Aprovado" && !isM(i)) ou.push([p, i]);
    (p.log || []).forEach((l) => {
      if (/^(Aprovar|Validar e enviar|Concluir revisão|Devolver)/.test(l.acao))
        L.push([l, p]);
    });
  });
  L.sort((x, y) => (x[0].data < y[0].data ? 1 : -1));
  const card = ([p, i], a) => {
    const o = p.info, d = pqDias(p), cor = CL[o.status] || "#A2AAAD";
    const nextProfiles = FX(p)[0]
      .split(",")
      .filter(Boolean)
      .map((x) => (PF.find((y) => y[0] === x) || [x, x])[1]);
    const nx = a
      ? ""
      : o.status === "Rascunho" && FLX.Rascunho[0].split(",").includes(PFL)
        ? acoesHTML(i)
        : `<span class="apx">${
            nextProfiles.length
              ? "Próxima ação: <b>" + esc(nextProfiles.join(" ou ")) + "</b>"
              : "Fluxo de aprovação não definido para este status."
          }</span>`;
    return `<article class="apc${a ? " mine" : ""}"><div class="apc-h"><span class="apc-cod">${esc(o.codigo || "—")}</span><span class="pl" style="background:${cor};color:${o.status === "Em validação" ? "#3a2f00" : "#fff"}">${esc(o.status)}</span></div><h4 class="apc-t">${esc(o.nome || "(sem nome)")}</h4><div class="apc-m"><span>🏢 ${esc(areasTxt(o) || "Sem área")}</span><span>👤 ${esc(o.dono || "—")}</span>${d != null ? `<span>⏱ há ${d} dia(s)</span>` : ""}</div>${p.devol && o.status === "Rascunho" ? `<div class="apc-dv"><b>↩ Devolvido em ${dt(p.devol.data)} por ${esc(p.devol.nome || PF.find((x) => x[0] === p.devol.pf)[1])}</b><span>${esc(p.devol.motivo)}</span></div>` : ""}<div class="apc-a"><button class="x" onclick="sw(${i})">Abrir</button><button class="x" onclick="pqGo(${i},8)">📄 Documento</button><span class="sp1"></span>${a ? acoesHTML(i) : nx}</div></article>`;
  };
  const ic = (l) =>
    /^Aprovar/.test(l)
      ? ["ok", "✓"]
      : /^Devolver/.test(l)
        ? ["no", "↩"]
        : ["in", "→"];
  const tl = L.length
    ? `<ol class="aptl">${L.slice(0, 12)
        .map(([l, p]) => {
          const k = ic(l.acao);
          return `<li><span class="aptl-i ${k[0]}">${k[1]}</span><div><b>${esc(l.acao)}</b><span>${esc(p.info.codigo || "")} · ${esc(l.nome || (PF.find((x) => x[0] === l.pf) || [0, ""])[1])}</span></div><time>${dt(l.data)}</time></li>`;
        })
        .join("")}</ol>`
    : '<div class="apempty">Nenhuma decisão registrada ainda.</div>';
  const stat = (n, l, c) =>
    `<div class="aps ${c}"><b>${n}</b><span>${l}</span></div>`;
  const apList = S.apView === "lista";
  const apGridClass = `apgrid${apList ? " apgrid-list" : ""}`;
  const apItems = (items, pending = false) => apList
    ? `<div class="ap-table-wrap"><table class="ap-table"><thead><tr><th>Código</th><th>Processo</th><th>Área</th><th>Responsável</th><th>Status</th><th>Publicação</th><th>Revisão</th><th>Ação</th></tr></thead><tbody>${items.map(([p, i]) => { const o = p.info; return `<tr><td>${esc(o.codigo || "—")}</td><td><b>${esc(o.nome || "(sem nome)")}</b></td><td>${esc(areasTxt(o) || "—")}</td><td>${esc(o.dono || "—")}</td><td><span class="piq-status ${piqStatusClass(o.status)}">${esc(o.status || "—")}</span></td><td>${mA(o.publicacao) || "—"}</td><td>${mA(o.revisao) || "—"}</td><td><div class="ap-list-actions"><button class="x" onclick="sw(${i})">Abrir</button><button class="x" onclick="pqGo(${i},8)">Documento</button>${pending ? acoesHTML(i) : ""}</div></td></tr>`; }).join("")}</tbody></table></div>`
    : `<div class="${apGridClass}">${items.map((x) => card(x, pending ? 1 : 0)).join("") || '<div class="apempty">—</div>'}</div>`;
  $("main").innerHTML =
    `<div class="ap"><section class="aphero"><div><h2>Aprovações</h2></div><div class="apstats">${stat(mine.length, "Pendentes", "a")}${stat(dv.length, "Devolvidos", "b")}${stat(ou.length, "Em andamento", "c")}</div></section>
 <div class="ap-view-toggle" role="group" aria-label="Modo de visualização"><span>Visualização</span><button type="button" class="${!apList ? "on" : ""}" aria-pressed="${!apList}" onclick="S.apView='grade';renderAprov()">▦ Grade</button><button type="button" class="${apList ? "on" : ""}" aria-pressed="${apList}" onclick="S.apView='lista';renderAprov()">☰ Lista</button></div>
 <div class="apcols"><div class="apmain">
 <h3 class="aph">Pendentes <em>${mine.length}</em></h3>${mine.length ? apItems(mine, true) : '<div class="apempty"><span>✔</span>Nenhuma pendência</div>'}
 ${dv.length ? `<h3 class="aph">Devolvidos para ajuste <em>${dv.length}</em></h3>${apItems(dv)}` : ""}
 <details class="apdet"${S.apInProgressOpen ? " open" : ""}><summary>Em andamento <em>${ou.length}</em></summary>${apItems(ou)}</details></div>
 <aside class="apside"><details class="ap-recent"><summary class="ap-recent-summary"><h3 class="aph">Decisões recentes</h3><span aria-hidden="true"></span></summary><div class="ap-recent-content">${tl}</div></details></aside></div></div>`;
}
function pqGo(i, k) {
  if (S.cPop) closeM2();
  S.mod = "mapa";
  sw(i);
  if (k != null) rtGo(k);
}
function pqGoC(c, k) {
  const i = S.procs.findIndex((p) => p.info.codigo === c);
  if (i < 0) return msg("Processo não encontrado (pode ter sido excluído).");
  pqGo(i, k);
}
const _pqRp = renderPainel;
renderPainel = function () {
  _pqRp();
  const areas = new Set(
    ESTR.filter((a) => a[4] !== false).map((a) => a[1]),
  );
  S.procs.forEach((p) => {
    areasOf(p.info).forEach((a) => areas.add(a));
  });
  const header = $("main").firstElementChild;
  if (false && header && !$("piqAreaFilter"))
    header.insertAdjacentHTML(
      "afterend",
      `<div class="piq-toolbar"><label>Filtrar por área<select id="piqAreaFilter" onchange="S.areaFilter=this.value;renderPainel()"><option value="">Todas as áreas</option>${[...areas]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, "pt-BR"))
        .map(
          (a) =>
            `<option value="${esc(a)}"${S.areaFilter === a ? " selected" : ""}>${esc(a)}</option>`,
        )
        .join("")}<option value="__sem_area__"${S.areaFilter === "__sem_area__" ? " selected" : ""}>Sem área definida</option></select></label><span id="piqAreaCount" class="h"></span></div>`,
    );
  const areaFilter = S.areaFilter || "",
    legacyFilter = S.fSet || "";
  let visibleCount = 0;
  document.querySelectorAll("#main .pkc").forEach((c) => {
    const match = /sw\((\d+)\)/.exec(c.getAttribute("onclick") || ""),
      p = match ? S.procs[+match[1]] : null;
    if (!p) return;
    const assigned = areasOf(p.info);
    const inArea =
      !areaFilter ||
      (areaFilter === "__sem_area__"
        ? assigned.length === 0
        : assigned.includes(areaFilter) ||
          (p.info.abrAreas || []).includes(areaFilter));
    const inLegacyArea =
      !legacyFilter ||
      assigned.includes(legacyFilter) ||
      (p.info.abrAreas || []).includes(legacyFilter);
    c.style.display = inArea && inLegacyArea ? "" : "none";
    if (c.style.display !== "none") visibleCount++;
    const b = c.querySelector('button[onclick^="mvAt"]');
    if (b && b.parentElement.parentElement === c)
      b.parentElement.outerHTML =
        '<div class="h" style="text-align:left;margin-top:6px;color:var(--vm)">⚡ Aguarda sua ação — <a href="#" onclick="event.stopPropagation();setMod(\'aprov\');return false">abrir em Aprovações</a></div>';
  });
  const count = $("piqAreaCount");
  if (count)
    count.textContent =
      visibleCount + " processo(s) nesta visualização";
  const t = $("main").querySelector("p.h");
  if (t)
    t.textContent =
      S.procs.length +
      " processo(s). Painel de consulta: clique no cartão para abrir. As ações ficam em Aprovações.";
};

/* ---------- 5. Consultor (busca inteligente sobre os dados do PIQ) ---------- */
let PQH = (function () {
    try {
      const a = JSON.parse(localStorage.getItem("piq_cons") || "[]");
      return Array.isArray(a) ? a : [];
    } catch (e) {
      return [];
    }
  })(),
  pqCur = null;
const pqSv = () => {
  try {
    localStorage.setItem("piq_cons", JSON.stringify(PQH.slice(0, 40)));
  } catch (e) {}
};
const PQSTOP = new Set(
  "a o as os um uma uns de da do das dos em na no nas nos e ou que qual quais quantos quantas me mostre mostrar liste listar sobre para por com sem ha tem existe existem processo processos documento documentos pop meu minha meus minhas todos todas favor".split(
    " ",
  ),
);
function pqLk(o, k, l) {
  return `<a href="#" data-c="${esc(o.codigo || "")}" onclick="pqGoC(this.dataset.c${k == null ? "" : "," + k});return false">${l}</a>`;
}
function pqItem(i, extra) {
  const p = S.procs[i],
    o = p.info,
    d = dias(o.revisao);
  return `<li>${pqLk(o, null, "<b>" + esc(o.codigo || "—") + "</b> – " + esc(o.nome || "(sem nome)"))} <span class="pqst" style="background:${CL[o.status] || "#A2AAAD"}">${esc(o.status)}</span><br><small>${esc(areasTxt(o) || "Sem área")} · Resp.: ${esc(o.dono || "—")}${o.status === "Aprovado" && o.revisao ? " · próxima revisão " + mA(o.revisao) + (d != null ? (d < 0 ? " (vencida)" : " (em " + d + " dia(s))") : "") : ""}${extra ? " · " + extra : ""}</small><br><small>${pqLk(o, null, "📄 Documento")} · ${pqLk(o, 0, "🔀 Fluxograma")}</small></li>`;
}
function pqList(L, ini) {
  return (
    (ini ? `<p>${ini}</p>` : "") +
    (L.length
      ? "<ul>" +
        L.slice(0, 15)
          .map((i) => pqItem(i))
          .join("") +
        "</ul>" +
        (L.length > 15
          ? `<p class="h">Mostrando 15 de ${L.length}. Refine a pergunta para ver os demais.</p>`
          : "")
      : "")
  );
}
function pqAns(q) {
  const n = pqNz(q),
    has = (re) => re.test(n);
  let L = S.procs.map((p, i) => i);
  if (/^(oi|ola|bom dia|boa tarde|boa noite)\b/.test(n))
    return "<p>Olá! Pergunte sobre processos, áreas, fases, prazos de revisão ou documentos do PIQ.</p>";
  if (
    has(
      /aguard|pendenc|pendente|minha acao|minhas acoes|(preciso|devo) (aprovar|revisar|validar|fazer)/,
    )
  ) {
    const m = pqPend().map((x) => x[1]);
    return (
      pqList(
        m,
        m.length
          ? `Como <b>${esc(PFN())}</b>, você tem <b>${m.length}</b> processo(s) aguardando ação:`
          : `Nada aguarda ação do perfil ${esc(PFN())} agora.`,
      ) +
      `<p><a href="#" onclick="if(S.cPop)closeM2();setMod('aprov');return false">Ir para Aprovações →</a></p>`
    );
  }
  let due = null,
    stf = null,
    ds = [];
  if (has(/venc|a vencer|prazo|proxima revisao|validade/)) {
    const m = /(\d+)\s*(dia|mes)/.exec(n);
    due = m ? +m[1] * (m[2] === "dia" ? 1 : 30) : 30;
    L = L.filter((i) => {
      const o = S.procs[i].info,
        d = dias(o.revisao);
      return o.status === "Aprovado" && d != null && d <= due;
    }).sort(
      (a, b) => dias(S.procs[a].info.revisao) - dias(S.procs[b].info.revisao),
    );
    ds.push(`com revisão vencida ou a vencer em até ${due} dia(s)`);
  } else
    for (const [re, s] of [
      [/rascunho|elaboracao/, "Rascunho"],
      [/em revisao|na revisao/, "Em revisão"],
      [/validacao/, "Em validação"],
      [/aprovacao/, "Em aprovação"],
      [/aprovado|vigente|publicado/, "Aprovado"],
      [/revis/, "Em revisão"],
    ])
      if (re.test(n)) {
        stf = s;
        L = L.filter((i) => S.procs[i].info.status === s);
        ds.push("na fase “" + s + "”");
        break;
      }
  const wb = (s) =>
      new RegExp(
        "(^|[^a-z0-9])" +
          pqNz(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
          "($|[^a-z0-9])",
      ),
    ar = ESTR.map((x) => x[1])
      .filter((a) => a && pqNz(a).length > 2 && wb(a).test(n))
      .sort((a, b) => b.length - a.length)[0];
  if (ar) {
    L = L.filter((i) => pqNz(areasTxt(S.procs[i].info)).includes(pqNz(ar)));
    ds.push("da área " + esc(ar));
  }
  const rs = respList().filter(
    (r) => pqNz(r).length > 2 && n.includes(pqNz(r)),
  )[0];
  if (rs) {
    L = L.filter((i) => pqNz(S.procs[i].info.dono) === pqNz(rs));
    ds.push("sob responsabilidade de " + esc(rs));
  }
  if (
    (has(/quantos|quantas|total|numero de|por fase|por status|por area/) &&
      !due &&
      !ar &&
      !rs &&
      !stf) ||
    has(/por fase|por status/)
  ) {
    const c = {};
    S.procs.forEach((p) => (c[p.info.status] = (c[p.info.status] || 0) + 1));
    return `<p>Há <b>${S.procs.length}</b> processo(s) no PIQ:</p><ul>${ST.map((s) => `<li><span class="pqst" style="background:${CL[s]}">${s}</span> ${c[s] || 0}</li>`).join("")}</ul>`;
  }
  if (has(/por area/)) {
    const c = {};
    S.procs.forEach((p) => {
      const a = areasTxt(p.info) || "Sem área";
      c[a] = (c[a] || 0) + 1;
    });
    return `<p>Processos por área:</p><ul>${Object.keys(c)
      .sort()
      .map((a) => `<li>${esc(a)}: <b>${c[a]}</b></li>`)
      .join("")}</ul>`;
  }
  if (due != null || stf || ar || rs) {
    const t = ds.join(", ");
    return L.length
      ? pqList(L, `Encontrei <b>${L.length}</b> processo(s) ${t}:`)
      : `<p>Não encontrei processos ${t}.</p>`;
  }
  const w = n.split(/[^a-z0-9]+/).filter((x) => x.length > 1 && !PQSTOP.has(x));
  if (!w.length)
    return "<p>Não entendi bem. Tente, por exemplo: “quais processos vencem em 30 dias?”, “processos em revisão”, “processos da área Controles Internos” ou cite um termo, como “plantonista”.</p>";
  const sc = [];
  S.procs.forEach((p, i) => {
    const o = p.info,
      ex = (p.steps || [])
        .map((s) => [s.txt, s.docRef, s.sist, s.resp].join(" "))
        .join(" "),
      t = pqNz(
        [
          o.codigo,
          o.nome,
          o.objetivo,
          areasTxt(o),
          o.dono,
          ex,
          (p.kpi || []).map((k) => k.nome).join(" "),
          Object.values(p.sipoc || {})
            .flat()
            .join(" "),
          (p.fmea || []).map((f) => f.falha).join(" "),
        ].join(" "),
      ),
      s = w.filter((x) => t.includes(x)).length;
    if (s)
      sc.push([
        s,
        i,
        (p.steps || []).find((s) => w.some((x) => pqNz(s.txt).includes(x))),
      ]);
  });
  sc.sort((a, b) => b[0] - a[0]);
  if (!sc.length)
    return `<p>Não encontrei nada sobre “${esc(q)}” nos processos cadastrados.</p>`;
  return `<p>Encontrei <b>${sc.length}</b> processo(s) relacionados a “${esc(w.join(" "))}”:</p><ul>${sc
    .slice(0, 8)
    .map(([, i, s]) =>
      pqItem(i, s ? "etapa: " + esc((s.txt || "").slice(0, 50)) : ""),
    )
    .join("")}</ul>`;
}
function pqConv() {
  return PQH.find((x) => x.id === pqCur) || null;
}
function pqSend(t) {
  t = fl(t);
  if (!t) return;
  let c = pqConv();
  if (!c) {
    c = { id: uid(), t: t.slice(0, 48), m: [] };
    PQH.unshift(c);
    pqCur = c.id;
  }
  c.m.push({ r: "u", x: t });
  c.m.push({ r: "a", h: pqAns(t) });
  pqSv();
  pqRender();
  const m = document.querySelector(".pqm");
  if (m) m.scrollTop = m.scrollHeight;
}
function pqNew() {
  pqCur = null;
  pqRender();
}
function pqOpen(id) {
  pqCur = id;
  pqRender();
}
function pqDelC(id) {
  PQH = PQH.filter((x) => x.id !== id);
  if (pqCur === id) pqCur = null;
  pqSv();
  pqRender();
}
function pqChat(pop) {
  const c = pqConv(),
    id = pop ? "pqInP" : "pqIn",
    ms = c
      ? c.m
          .map((m) =>
            m.r === "u"
              ? `<div class="pqu">${esc(m.x)}</div>`
              : `<div class="pqa">${m.h}</div>`,
          )
          .join("")
      : `<div class="pqh"><h2>✨ Como posso ajudar?</h2><div class="h">Pergunte sobre processos, áreas, fases, prazos e documentos do PIQ.</div><div class="pqch">${["Quais processos vencem em 30 dias?", "O que aguarda minha ação?", "Quantos processos há por fase?", "Processos em revisão"].map((x) => `<button onclick="pqSend(this.textContent)">${x}</button>`).join("")}</div></div>`;
  return `<div class="pqm">${ms}</div><div class="pqi"><textarea id="${id}" placeholder="Pergunte ao Consultor…" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();pqSend(this.value)}"></textarea><button class="b" onclick="pqSend($('${id}').value)">Enviar</button></div><div class="h" style="padding:0 20px 8px;text-align:left">Consulta feita localmente sobre os dados do PIQ neste navegador, sem IA externa.</div>`;
}
function pqHist() {
  return `<aside><button class="b" style="width:100%;margin-bottom:8px" onclick="pqNew()">+ Nova conversa</button>${PQH.map((c) => `<div class="hi${c.id === pqCur ? " on" : ""}" onclick="pqOpen('${c.id}')"><span title="${esc(c.t)}">${esc(c.t)}</span><button class="x" style="padding:0 5px" onclick="event.stopPropagation();pqDelC('${c.id}')" title="Excluir">✕</button></div>`).join("") || '<p class="h">Nenhuma conversa ainda.</p>'}</aside>`;
}
function pqRender() {
  if (S.cPop && $("pqPop")) $("pqPop").innerHTML = pqChat(1);
  const m = document.querySelector(".pqm");
  if (m) m.scrollTop = m.scrollHeight;
  const t = $(S.cPop ? "pqInP" : "pqIn");
  if (t) t.focus();
}
function pqPop() {
  S.cPop = 1;
  $("md2").innerHTML =
    `<div class="mc" style="max-width:760px;width:96%;height:82vh;display:flex;flex-direction:column;padding:0"><div class="rw" style="flex:0 0 auto;padding:8px 14px;border-bottom:1px solid var(--c3)"><b style="flex:1;color:var(--az)">✨ Consultor</b><button class="l" onclick="pqNew()">+ Nova</button><button class="l" onclick="closeM2();setMod('consultor')">Abrir em aba</button><button class="x" onclick="closeM2()">✕</button></div><div id="pqPop" style="flex:1;display:flex;flex-direction:column;min-height:0">${pqChat(1)}</div></div>`;
  $("md2").style.display = "flex";
  pqRender();
}
function closeM2() {
  const modal = $("md2");
  if (modal) modal.style.display = "none";
}
const _pqCm = closeM2;
closeM2 = function () {
  S.cPop = 0;
  _pqCm();
};
(function () {
  const g = $("gsIn");
  if (g) {
    g.readOnly = true;
    g.placeholder = "Pergunte ao Consultor do PIQ…";
    g.style.cursor = "pointer";
    g.oninput = null;
    g.onblur = null;
    g.onfocus = function () {
      g.blur();
      pqPop();
    };
    g.onclick = pqPop;
  }
})();

route();
const sideToggle = $("sideToggle");
sideToggle.addEventListener("click", () => {
  const collapsed = $("side").classList.toggle("is-collapsed");
  const label = collapsed ? "Expandir menu" : "Recolher menu";
  sideToggle.setAttribute("aria-expanded", String(!collapsed));
  sideToggle.setAttribute("aria-label", label);
  sideToggle.title = label;
  sideToggle.querySelector(".side-toggle-icon").textContent = collapsed
    ? "»"
    : "«";
  sideToggle.querySelector(".side-toggle-label").textContent = label;
});

/* Layout responsivo do formulário e do documento */
let pqDocPopup = null,
  pqDocChannel = null;
function pqMapLayout(mode) {
  S.mapView = mode;
  const grid = document.querySelector("#main .map-grid");
  if (grid) {
    grid.classList.toggle("map-form-hidden", mode === "doc");
    grid.classList.toggle("map-doc-hidden", mode === "form");
  }
  pqMapLeftControls();
  pqMapRightControls();
  requestAnimationFrame(fitGrid);
}
function pqMapLeftControls() {
  const tabs = document.querySelector("#main .map-grid > .L > .tabs");
  if (!tabs) return;
  const pn = document.querySelector("#main .map-grid > .L > .pane");
  tabs.querySelectorAll("button:not(.on):not(.map-view-action):not(.map-help-action)").forEach((button) => button.remove());
  tabs.querySelector(".tabs-toggle")?.remove();
  tabs.querySelector(".map-view-action")?.remove();
  let help = pn?.querySelector(".infob") || tabs.querySelector(".map-help-action");
  const oldBar = help?.parentElement;
  tabs.querySelector(".map-help-action")?.remove();
  if (help) {
    help.className = "map-help-action infob";
    help.title = "Ajuda para preencher esta etapa";
    help.setAttribute("aria-label", "Ajuda para preencher esta etapa");
    tabs.append(help);
    if (oldBar && oldBar !== tabs && oldBar.classList.contains("rw") && !oldBar.children.length)
      oldBar.remove();
  }
  const action = document.createElement("button");
  action.type = "button";
  action.className = "map-view-action";
  if (S.mapView === "form") {
    action.innerHTML = "◫ Mostrar Documento";
    action.title = "Mostrar Documento";
    action.onclick = () => pqMapLayout("split");
  } else if (S.mapView === "doc") {
    action.innerHTML = "◧ Mostrar formulário";
    action.title = "Mostrar formulário";
    action.onclick = () => pqMapLayout("split");
  } else {
    action.innerHTML = "◧";
    action.title = "Ocultar documento";
    action.setAttribute("aria-label", "Ocultar documento");
    action.onclick = () => pqMapLayout("form");
  }
  tabs.append(action);
  pqMapUpdateContext();
}
function pqMapUpdateContext() {
  const tabs = document.querySelector("#main .map-grid > .L > .tabs"),
    pn = document.querySelector("#main .map-grid > .L > .pane");
  if (!tabs) return;
  const active = tabs.querySelector("button.on");
  if (!active) return;
  if (S.tab !== 0 || !pn) {
    active.textContent = TABS[S.tab] || "Processo";
    if (!S.mapManualTopic) pqMapSyncPreview(TABS[S.tab] || "Processo");
    return;
  }
  const sections = [...pn.querySelectorAll(".piq-form-section")],
    threshold = pn.getBoundingClientRect().top + 100;
  let current = sections[0], sub = "";
  sections.forEach((section) => {
    if (section.getBoundingClientRect().top <= threshold) current = section;
  });
  sections.forEach((section) => section.classList.toggle("is-current", section === current));
  if (current) {
    const candidates = [...current.querySelectorAll("h4,h5,legend,th,label")];
    candidates.forEach((node) => {
      const rect = node.getBoundingClientRect(),
        label = (node.innerText || node.textContent || "").replace(/\s+/g, " ").trim();
      if (rect.top <= threshold && label && label.length <= 55) sub = label;
    });
  }
  const title = current?.querySelector("h3")?.textContent || "Processo";
  active.textContent = sub && sub !== title ? `${title} > ${sub}` : title;
  if (!S.mapManualTopic) pqMapSyncPreview(title);
}
function pqMapSyncPreview(section) {
  const key = section === "Processo" ? "registro" : section;
  if (S.mapPreviewKey === key) return;
  S.mapPreviewKey = key;
  const target =
    key === "registro"
      ? null
      : {
          [TABS[2]]: 0,
          [TABS[1]]: 1,
          [TABS[3]]: 2,
          [TABS[4]]: 5,
          [TABS[6]]: null,
        }[key];
  if (target === undefined) return;
  S.rvDoc = false;
  if (target === null) {
    S.rvReg = true;
  } else {
    S.rvReg = false;
    S.rt = target;
  }
  rt();
}
function pqEnsureDocumentActions(tabs) {
  if (!tabs) return;
  const topic = pqDocumentTitle();
  let group = tabs.querySelector(":scope > .map-window-controls");
  if (!group) {
    group = document.createElement("span");
    group.className = "map-window-controls map-document-actions";
    tabs.append(group);
  }
  group.dataset.documentScreen = topic;
  group.dataset.documentLayout = S.mapView || "split";
  group.innerHTML = `<button type="button" title="Expandir ${esc(topic)}" aria-label="Expandir ${esc(topic)}" onclick="pqMapDocumentAction('expand','${esc(topic)}')">&#x2932;</button><button type="button" title="Abrir ${esc(topic)} em nova janela" aria-label="Abrir ${esc(topic)} em nova janela" onclick="pqMapDocumentAction('window','${esc(topic)}')">&#x29C9;</button><button type="button" title="Ocultar ${esc(topic)}" aria-label="Ocultar ${esc(topic)}" onclick="pqMapDocumentAction('hide','${esc(topic)}')">&#x2715;</button>` +
    (S.mapView === "doc" ? `<button type="button" class="map-form-return" title="Voltar ao formulÃ¡rio" aria-label="Voltar ao formulÃ¡rio" onclick="pqMapLayout('split')">&#x25EB; Mostrar formulÃ¡rio</button>` : "");
}
function pqMapRightControls() {
  const right = document.querySelector("#main .map-grid > .R"),
    sc = right?.querySelector(".sc");
  if (S.mod !== "mapa" || !S.procs.length || !right || !sc) return;
  let tabs = right.querySelector(":scope > .tabs");
  if (!tabs) {
    tabs = document.createElement("div");
    tabs.className = "tabs";
    right.insertBefore(tabs, sc);
  }
  let tabList = tabs.querySelector(":scope > .map-tab-list");
  if (!tabList) {
    tabList = document.createElement("div");
    tabList.className = "map-tab-list";
    [...tabs.children].filter((item) => item.tagName === "BUTTON").forEach((button) => tabList.append(button));
    tabs.insertBefore(tabList, tabs.firstChild);
  }
  const showingRegistration = S.tab === 0 && S.rvReg !== false && !S.rvDoc;
  tabList.querySelectorAll("button").forEach((button, index) => {
    if (index >= RT.length) {
      button.removeAttribute("onclick");
      button.onclick = () => {
        S.rvDoc = true;
        S.mapTopicDeselected = false;
        rt();
      };
      return;
    }
    const active =
      !showingRegistration &&
      !S.rvDoc &&
      !S.mapTopicDeselected &&
      index === S.rt;
    button.classList.toggle("on", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
    button.removeAttribute("onclick");
    button.onclick = (event) => {
      event.preventDefault();
      if (button.classList.contains("on")) {
        pqMapRestoreTopicContext();
        return;
      }
      tabList.querySelectorAll("button").forEach((tab) => {
        const selected = tab === button;
        tab.classList.toggle("on", selected);
        if (selected) tab.setAttribute("aria-current", "page");
        else tab.removeAttribute("aria-current");
      });
      rtGo(index);
    };
  });
  const toolbar = [...sc.children].find((item) => item.classList?.contains("rw")) || (() => {
    const row = document.createElement("div");
    row.className = "rw np";
    sc.insertBefore(row, sc.firstChild);
    return row;
  })();
  toolbar.classList.add("map-document-toolbar");
  toolbar.querySelector('button[onclick*="openM"]')?.remove();
  sc.querySelector(":scope > .map-document-toolbar > .map-document-actions")?.remove();
  pqEnsureDocumentActions(tabs);
}
function pqMapDocumentAction(action, topic) {
  if (topic && topic !== pqDocumentTitle()) {
    const target = RT.indexOf(topic);
    S.rvDoc = topic === "Documento de referência";
    S.rvReg = topic === "Documento de Registro do Processo";
    if (target >= 0) S.rt = target;
    rt();
  }
  if (action === "expand") pqMapLayout("doc");
  else if (action === "hide") pqMapLayout("form");
  else if (action === "window") pqOpenDocumentWindow();
}
function pqDocumentTitle() {
  return S.rvDoc
    ? "Documento de referência"
    : S.mod === "mapa" && S.tab === 0 && S.rvReg !== false
      ? "Documento de Registro do Processo"
      : RT[S.rt] || "Documento do processo";
}
function pqDocumentHTML() {
  const sc = document.querySelector("#main .map-grid .R .sc");
  if (!sc) return regDoc();
  const clone = sc.cloneNode(true),
    record = clone.querySelector(".record-document");
  if (record) {
    clone.innerHTML = record.outerHTML;
  } else {
    clone.querySelectorAll(".np,.tabs,button").forEach((node) => node.remove());
    clone.querySelectorAll("input,select,textarea").forEach((field) => {
      const value = field.tagName === "SELECT"
        ? field.selectedOptions[0]?.textContent || ""
        : field.value || field.textContent || "";
      const text = document.createElement("span");
      text.className = "pq-popup-field-value";
      text.textContent = value;
      field.replaceWith(text);
    });
    if (!clone.querySelector(".rgh")) {
      const heading = document.createElement("h1");
      heading.className = "pq-popup-heading";
      heading.textContent = pqDocumentTitle();
      clone.insertBefore(heading, clone.firstChild);
    }
  }
  clone.querySelectorAll("*").forEach((node) => {
    [...node.attributes].forEach((attribute) => {
      if (/^on/i.test(attribute.name)) node.removeAttribute(attribute.name);
    });
    node.removeAttribute("role");
    node.removeAttribute("tabindex");
  });
  return clone.outerHTML;
}
function pqBroadcastDocument() {
  if (!pqDocChannel || !pqDocPopup || pqDocPopup.closed) return;
  try { pqDocChannel.postMessage({ html: pqDocumentHTML(), title: pqDocumentTitle() }); } catch (e) {}
}
function pqOpenDocumentWindow() {
  const popup = window.open("", "piqDocumentoSegundoMonitor", "width=1100,height=900,resizable=yes,scrollbars=yes");
  if (!popup) return msg("Permita a abertura de janelas pop-up para exibir o documento em outra tela.");
  pqDocPopup = popup;
  if (pqDocChannel) pqDocChannel.close();
  pqDocChannel = new BroadcastChannel("piq-documento-processo");
  const css = [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => `<link rel="stylesheet" href="${link.href}">`).join("");
  popup.document.open();
  popup.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(pqDocumentTitle())}</title>${css}<style>body{margin:0;padding:24px;background:#eef3f5}.record-document{margin:0 auto}.pq-popup-heading{max-width:1100px;margin:0 auto 12px;color:#004f71;font:700 18px Arial,sans-serif}.pq-popup-field-value{display:inline-block;padding:3px 6px;color:#263943}</style></head><body><main id="piq-live-document">${pqDocumentHTML()}</main><script>const c=new BroadcastChannel("piq-documento-processo");c.onmessage=e=>{if(e.data&&e.data.html)document.getElementById("piq-live-document").innerHTML=e.data.html;if(e.data&&e.data.title)document.title=e.data.title};<\/script></body></html>`);
  popup.document.close();
  pqMapLayout("form");
  setTimeout(pqBroadcastDocument, 150);
}
const _pqMapTabsWindow = tabs;
tabs = function () {
  _pqMapTabsWindow();
  pqMapLeftControls();
};
const _pqMapRtWindow = rt;
rt = function () {
  _pqMapRtWindow();
  pqMapRightControls();
  pqBroadcastDocument();
};
const _pqMapRenderWindow = renderMapa;
renderMapa = function () {
  _pqMapRenderWindow();
  const grid = document.querySelector("#main .map-grid");
  if (grid) {
    grid.classList.toggle("map-form-hidden", S.mapView === "doc");
    grid.classList.toggle("map-doc-hidden", S.mapView === "form");
  }
  const pn = document.querySelector("#main .map-grid > .L > .pane");
  if (pn) {
    pn.onscroll = () => {
      S.mapManualTopic = false;
      pqMapTopicReturn = null;
      pqMapUpdateContext();
    };
    pqMapUpdateContext();
  }
  pqMapLeftControls();
  pqMapRightControls();
  pqBroadcastDocument();
};
const pqMapControlsObserver = new MutationObserver(() => {
  const right = document.querySelector("#main .map-grid > .R"),
    sc = right?.querySelector(".sc"),
    tabs = right?.querySelector(":scope > .tabs");
  if (S.mod === "mapa" && S.procs.length && right && sc && tabs && !tabs.querySelector(":scope > .map-document-actions"))
    pqMapRightControls();
});
const pqMapMain = $("main");
if (pqMapMain) pqMapControlsObserver.observe(pqMapMain, { childList: true, subtree: true });
// Re-render after installing the shared document controls so they are present
// even when Mapeamento de Processos is the first screen opened.
route();

/* ===== Clerk authentication ===== */
const PIQ_CLERK_AFTER_LOGIN_URL = "https://ellenfgomes.github.io/Piq/";

async function piqInitClerk() {
  const sideAuth = $("clerkSideAuth");
  const loginUrl = new URL("login.html", window.location.href).href;
  if (!sideAuth) return;

  if (!window.Clerk) {
    window.location.replace(loginUrl);
    return;
  }

  try {
    await window.Clerk.load();
    window.Clerk.addListener((resources) => {
      if (!resources.user) {
        const loginUrl = new URL("login.html", window.location.href).href;
        if (!window.location.pathname.endsWith("/login.html"))
          window.location.replace(loginUrl);
      }
    });
  } catch (error) {
    console.error("Clerk load failed", error);
    window.location.replace(loginUrl);
    return;
  }

  if (!window.Clerk.user) {
    window.location.replace(loginUrl);
    return;
  }

  document.body.classList.remove("piq-auth-check");
  const user = window.Clerk.user;
  const clerkName =
    (user.fullName || [user.firstName, user.lastName].filter(Boolean).join(" ") || user.primaryEmailAddress?.emailAddress || "")
      .trim();
  if (clerkName) UNM = clerkName.slice(0, 80);

  const role = String(
    user.publicMetadata?.role || user.unsafeMetadata?.role || "",
  ).toLowerCase();
  if (PFV.includes(role)) PFL = role;

  if (sideAuth) {
    sideAuth.innerHTML = "";
    if (typeof window.Clerk.mountUserButton === "function") {
      window.Clerk.mountUserButton(sideAuth, {
        afterSignOutUrl: new URL("login.html", window.location.href).href,
      });
    } else {
      sideAuth.dataset.clerkUiUnavailable = "true";
      console.error(
        "Clerk UserButton não pôde ser montado: os componentes de UI não foram carregados nesta origem.",
      );
    }
  }
  tabs();
  rt();
  upd();
}

piqInitClerk();
