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

function topTres(titulo, nota) {
  const items = pelis.filter(p => nota(p) > 0)
    .sort((a, b) => nota(b) - nota(a) || alfabetico(a, b))
    .slice(0, 3)
    .map(p => `<li>${limpio(p.titulo)} <b>${nota(p)}★</b></li>`).join("");
  return `<div class="top"><h3>${titulo}</h3>${items ? `<ol>${items}</ol>` : "<p>Aún no hay notas.</p>"}</div>`;
}

function resumen() {
  const minutos = pelis.reduce((s, p) => s + (p.duracion || 0), 0);
  const cuantas = e => pelis.filter(p => estado(p) === e).length;
  const generos = {};
  pelis.forEach(p => (p.generos || "").split(", ").filter(Boolean)
    .forEach(g => generos[g] = (generos[g] || 0) + 1));
  const lista = Object.entries(generos).sort((a, b) => b[1] - a[1])
    .map(([g, n]) => `<span>${limpio(g)}: ${n}</span>`).join("");
  const datos = [
    ["Películas", pelis.length],
    ["Tiempo en el cine", `${Math.floor(minutos / 60)} h ${minutos % 60} min`],
    ["Coincidimos", cuantas("igual")],
    ["Opinamos distinto", cuantas("distinto")],
    ["Por calificar", cuantas("falta")]
  ];
  document.getElementById("resumen").innerHTML = `
    <div class="datos">${datos.map(([t, v]) => `<div><strong>${v}</strong>${t}</div>`).join("")}</div>
    <h3>Géneros que vimos</h3>
    <div class="generos">${lista || "Aún no hay películas."}</div>
    <div class="tops">
      ${topTres("Top 3 de Julio", p => p.notas.Julio || 0)}
      ${topTres("Top 3 de Toshita", p => p.notas.Tamara || 0)}
      ${topTres("Top 3 en que coincidimos", comun)}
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
document.getElementById("orden").onchange = e => {
  orden = e.target.value;
  pintar();
};