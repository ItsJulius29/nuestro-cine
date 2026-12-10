let orden = "recientes";
const alfabetico = (a, b) => a.titulo.localeCompare(b.titulo, "es");
// Nota compartida: solo cuenta si ambos pusieron lo mismo
const comun = p => estado(p) === "igual" ? p.notas.Julio : 0;
const promedio = p => ((p.notas.Julio || 0) + (p.notas.Tamara || 0)) / 2;

const criterios = {
  recientes: () => 0,
  az: alfabetico,
  estreno: (a, b) => (b.estreno || "").localeCompare(a.estreno || ""),
  mejores: (a, b) => comun(b) - comun(a) || promedio(b) - promedio(a) || alfabetico(a, b)
};

function topTres(titulo, nota, ps) {
  const items = ps.filter(p => nota(p) > 0)
    .sort((a, b) => nota(b) - nota(a) || alfabetico(a, b))
    .slice(0, 3)
    .map(p => `<li>${limpio(p.titulo)} <b>${nota(p)}★</b></li>`).join("");
  return `<div class="top"><h3>${titulo}</h3>${items ? `<ol>${items}</ol>` : "<p>Aún no hay notas.</p>"}</div>`;
}

function media(ps, quien) {
  const notas = ps.map(p => p.notas[quien]).filter(Boolean);
  return notas.length ? (notas.reduce((s, n) => s + n, 0) / notas.length).toFixed(1) + " ★" : "—";
}

function resumen() {
  const ps = pelis.filter(enSeccion);
  const minutos = ps.reduce((s, p) => s + (p.duracion || 0), 0);
  const cuantas = e => ps.filter(p => estado(p) === e).length;
  const generos = {};
  ps.forEach(p => (p.generos || "").split(", ").filter(Boolean)
    .forEach(g => generos[g] = (generos[g] || 0) + 1));
  const lista = Object.entries(generos).sort((a, b) => b[1] - a[1])
    .map(([g, n]) => `<span>${limpio(g)}: ${n}</span>`).join("");
  const etiquetaTiempo = { cine: "Tiempo en el cine", discord: "Tiempo en Discord", casa: "Tiempo en casa", total: "Tiempo viendo películas" };
  const datos = [
    ["Películas", ps.length],
    [etiquetaTiempo[seccion], `${Math.floor(minutos / 60)} h ${minutos % 60} min`],
    ["Coincidimos", cuantas("igual")],
    ["Opinamos distinto", cuantas("distinto")],
    ["Por calificar", cuantas("falta")],
    ["Promedio de Julio", media(ps, "Julio")],
    ["Promedio de Toshita", media(ps, "Tamara")]
  ];
  if (seccion === "total") {
    const por = l => ps.filter(p => lugarDe(p) === l).length;
    datos.splice(1, 0, ["En el cine", por("cine")], ["Por Discord", por("discord")], ["En casa", por("casa")]);
  }
  $("resumen").innerHTML = `
    <div class="datos">${datos.map(([t, v]) => `<div><strong>${v}</strong>${t}</div>`).join("")}</div>
    <h3>Géneros que vimos</h3>
    <div class="generos">${lista || "Aún no hay películas."}</div>
    <div class="tops">
      ${topTres("Top 3 de Julio", p => p.notas.Julio || 0, ps)}
      ${topTres("Top 3 de Toshita", p => p.notas.Tamara || 0, ps)}
      ${topTres("Top 3 en que coincidimos", comun, ps)}
    </div>`;
}

const pintarBase = pintar;
let originales = [], ultima;
pintar = () => {
  if (pelis !== ultima) originales = [...pelis];
  pelis = [...originales].sort(criterios[orden]);
  ultima = pelis;
  pintarBase();
  resumen();
};
$("orden").onchange = e => {
  orden = e.target.value;
  pintar();
};