const USUARIOS = { Toshita: "Nina123", Julio: "Nino123" };
const $ = id => document.getElementById(id);
const nube = Boolean(SUPABASE_URL && SUPABASE_KEY);
let yo = null, pelis = [], espera, filtro = "todas", seccion = "cine";
const estado = ({ notas: { Julio: j, Tamara: t } }) => !j || !t ? "falta" : j === t ? "igual" : "distinto";

// Dónde se vio: cine, discord o casa (las registradas antes como "otras" se acomodan solas)
const lugarDe = p => p.lugar === "otras" ? (p.donde === "Discord" ? "discord" : "casa") : (p.lugar || "cine");
const enSeccion = p => seccion === "total" || lugarDe(p) === seccion;
const NOMBRES = { cine: "Cine", discord: "Discord", casa: "En casa" };
const lugarTxt = p => NOMBRES[lugarDe(p)];

const temas = {
  cine: {
    titulo: "🎬 Nuestro cine 2026",
    bienvenida: "Butacas, canchita y buenas historias: aquí guardamos cada salida al cine.",
    agregar: "Registrar una función",
    intro: "Busca la película que vimos en el cine y ponle tus estrellas.",
    buscar: "¿Qué película vimos en el cine?",
    lista: "Películas en el cine",
    resumen: "Resumen del cine",
    vacio: "Aún no hay películas del cine. ¡Que empiece la función!"
  },
  discord: {
    titulo: "🎮 Noches de Discord",
    bienvenida: "Pantalla compartida, micrófonos abiertos y película en la pantalla.",
    agregar: "Registrar una película de Discord",
    intro: "Busca la película que vimos por Discord y califícala.",
    buscar: "¿Qué vimos por Discord?",
    lista: "Películas por Discord",
    resumen: "Resumen de Discord",
    vacio: "Aún no vimos nada por Discord. ¡Prendan la transmisión!"
  },
  casa: {
    titulo: "🏠 Cine en casa",
    bienvenida: "Manta, snacks y sofá: las películas que vimos juntos en casa.",
    agregar: "Registrar una película en casa",
    intro: "Busca la película que vimos en casa y ponle tus estrellas.",
    buscar: "¿Qué vimos en casa?",
    lista: "Películas en casa",
    resumen: "Resumen en casa",
    vacio: "Aún no hay películas en casa. ¡Hora de preparar la manta!"
  },
  total: {
    titulo: "Nuestro cine 2026",
    bienvenida: "Todo lo que hemos visto juntos, sumando cine, Discord y casa.",
    agregar: "",
    intro: "",
    buscar: "",
    lista: "Todas las películas",
    resumen: "Resumen total",
    vacio: "Aún no hay películas registradas."
  }
};

// Evita que un texto externo se interprete como HTML
const limpio = t => String(t ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const poster = (p, w = 342) => p ? `https://image.tmdb.org/t/p/w${w}${p}` : "";

/* ---------- Guardado ---------- */
async function supa(ruta, opciones = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
    ...opciones,
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" }
  });
  if (!r.ok) throw new Error("No se pudo conectar con la base de datos");
  return opciones.method ? null : r.json();
}
async function cargar() {
  pelis = nube ? (await supa("peliculas?select=data")).map(f => f.data)
               : JSON.parse(localStorage.getItem("pelis") || "[]");
  pintar();
}
async function guardar(p) {
  if (nube) await supa("peliculas", { method: "POST", body: JSON.stringify({ id: p.id, data: p }) });
  else {
    pelis = [...pelis.filter(x => x.id !== p.id), p];
    localStorage.setItem("pelis", JSON.stringify(pelis));
  }
  await cargar();
}
async function eliminar(id) {
  if (nube) await supa(`peliculas?id=eq.${id}`, { method: "DELETE" });
  else localStorage.setItem("pelis", JSON.stringify(pelis.filter(p => p.id !== id)));
  await cargar();
  if (pelis.some(p => p.id === id)) throw new Error("No se pudo eliminar. Revisa el permiso de borrado en Supabase.");
}

/* ---------- Búsqueda en TMDB ---------- */
async function tmdb(ruta, extra = "") {
  const r = await fetch(`https://api.themoviedb.org/3/${ruta}?api_key=${TMDB_KEY}&language=es-PE${extra}`);
  if (!r.ok) throw new Error("Revisa tu TMDB_KEY en config.js");
  return r.json();
}
async function buscar() {
  const q = $("buscar").value.trim();
  if (q.length < 2) return $("resultados").replaceChildren();
  const { results } = await tmdb("search/movie", `&query=${encodeURIComponent(q)}`);
  if (q !== $("buscar").value.trim()) return; // llegó tarde
  $("resultados").innerHTML = results.slice(0, 5).map(m =>
    `<button data-id="${m.id}">${m.poster_path ? `<img src="${poster(m.poster_path, 92)}" alt="">` : ""}
     ${limpio(m.title)} (${limpio(m.release_date?.slice(0, 4))})</button>`).join("") || "<p>Sin resultados</p>";
}
async function agregar(id) {
  await cargar();
  const existente = pelis.find(p => p.id === id);
  if (existente && lugarDe(existente) !== seccion) {
    $("resultados").replaceChildren();
    $("buscar").value = "";
    throw new Error(`Esa película ya está registrada en: ${lugarTxt(existente)}.`);
  }
  if (!existente) {
    const m = await tmdb(`movie/${id}`, "&append_to_response=credits");
    await guardar({
      id, titulo: m.title, original: m.original_title, poster: m.poster_path,
      estreno: m.release_date, duracion: m.runtime, sinopsis: m.overview,
      director: m.credits.crew.filter(c => c.job === "Director").map(c => c.name).join(", "),
      generos: m.genres.map(g => g.name).join(", "), notas: {},
      lugar: seccion
    });
  }
  $("buscar").value = "";
  $("resultados").replaceChildren();
  abrir(id);
}

/* ---------- Pantalla ---------- */
function veredicto({ notas }) {
  const { Julio: j, Tamara: t } = notas;
  if (!j || !t) return "Falta calificar";
  return j === t ? "💛 ¡Coincidimos!" : `<span class="distinto">Opinamos distinto</span>`;
}
// Aplica colores y textos de la sección (no necesita esperar a las películas)
function aplicarTema() {
  const t = temas[seccion];
  document.body.dataset.tema = seccion;
  $("titulo").textContent = t.titulo;
  $("bienvenida").textContent = t.bienvenida;
  $("tituloAgregar").textContent = t.agregar;
  $("intro").textContent = t.intro;
  $("buscar").placeholder = t.buscar;
  $("tituloSec").textContent = t.lista;
  $("tituloResumen").textContent = t.resumen;
  $("bloqueAgregar").hidden = seccion === "total";
}
function pintar() {
  aplicarTema();
  const t = temas[seccion];
  const deSeccion = pelis.filter(enSeccion);
  const visibles = deSeccion.filter(p => filtro === "todas" || estado(p) === filtro);
  $("aviso").textContent = deSeccion.length ? `Llevamos ${deSeccion.length} película(s)` : t.vacio;
  if (deSeccion.length && !visibles.length) $("aviso").textContent = "No hay películas en este grupo todavía.";
  $("lista").innerHTML = visibles.map(p =>
    `<button class="peli" data-id="${p.id}"><img src="${poster(p.poster)}" alt="">
     <strong>${limpio(p.titulo)}</strong><small>${veredicto(p)}</small>
     ${seccion === "total" ? `<small class="etiqueta">${limpio(lugarTxt(p))}</small>` : ""}</button>`).join("");
}
function abrir(id) {
  const p = pelis.find(x => x.id === id);
  const estrellas = n => "★".repeat(n || 0) + "☆".repeat(5 - (n || 0));
  const otro = yo === "Julio" ? "Tamara" : "Julio";
  $("modal").innerHTML = `<button id="cerrar">Cerrar</button>
   <div class="detalle"><img src="${poster(p.poster, 500)}" alt=""><div>
   <h2>${limpio(p.titulo)}</h2>
   <p>Visto en: ${limpio(lugarTxt(p))}<br>Título original: ${limpio(p.original)}<br>Director: ${limpio(p.director)}<br>
   Estreno: ${limpio(p.estreno)}<br>Duración: ${limpio(p.duracion)} min<br>Género: ${limpio(p.generos)}</p>
   <p>${limpio(p.sinopsis)}</p>
   <p>Tu nota</p><div class="estrellas">${[1,2,3,4,5].map(n =>
     `<button data-nota="${n}" data-id="${id}" aria-label="${n} estrellas">${n <= (p.notas[yo] || 0) ? "★" : "☆"}</button>`).join("")}</div>
   <p>${otro === "Tamara" ? "Toshita" : otro}: ${p.notas[otro] ? estrellas(p.notas[otro]) : "aún no califica"}</p>
   <p>${veredicto(p)}</p>
   <button id="eliminar" data-id="${id}">Eliminar película</button></div></div>`;
  if (!$("modal").open) $("modal").showModal();
}

/* ---------- Eventos ---------- */
const avisar = e => alert(e.message);
async function iniciar(nombre) {
  yo = nombre;
  $("login").hidden = true;
  $("app").hidden = false;
  $("quien").textContent = `Hola, ${yo === "Tamara" ? "Toshita" : yo}`;
  aplicarTema(); // colores de Cine desde el primer momento
  $("aviso").textContent = "Cargando nuestras películas…";
  await cargar().catch(avisar);
}
$("entrar").onclick = () => {
  const u = $("user").value.trim(), c = $("pass").value;
  if (USUARIOS[u] !== c || !c) {
    $("error").textContent = "Usuario o contraseña incorrectos. Inténtalo otra vez.";
    $("user").value = $("pass").value = "";
    $("user").focus();
    return;
  }
  // Toshita se guarda como "Tamara" para conservar sus notas anteriores
  iniciar(u === "Toshita" ? "Tamara" : u);
};
$("pass").onkeydown = e => { if (e.key === "Enter") $("entrar").click(); };
$("ver").onchange = e => { $("pass").type = e.target.checked ? "text" : "password"; };
$("refrescar").onclick = async e => {
  e.target.textContent = "Actualizando…";
  await cargar().catch(avisar);
  e.target.textContent = "Actualizar";
};
$("secciones").onclick = e => {
  if (!e.target.dataset.s) return;
  seccion = e.target.dataset.s;
  [...$("secciones").children].forEach(b => b.classList.toggle("activo", b === e.target));
  $("buscar").value = "";
  $("resultados").replaceChildren();
  pintar();
};
$("filtros").onclick = e => {
  if (!e.target.dataset.f) return;
  filtro = e.target.dataset.f;
  [...$("filtros").children].forEach(b => b.classList.toggle("activo", b === e.target));
  pintar();
};
$("salir").onclick = () => location.reload();
$("buscar").oninput = () => { clearTimeout(espera); espera = setTimeout(() => buscar().catch(avisar), 400); };
$("resultados").onclick = e => {
  const b = e.target.closest("button");
  if (b) agregar(Number(b.dataset.id)).catch(avisar);
};
$("lista").onclick = e => {
  const b = e.target.closest("button");
  if (b) abrir(Number(b.dataset.id));
};
$("modal").onclick = async e => {
  if (e.target.id === "cerrar") return $("modal").close();
  const { nota, id } = e.target.dataset;
  if (e.target.id === "eliminar") {
    if (!confirm("¿Eliminar esta película y las notas de los dos?")) return;
    try {
      await eliminar(Number(id));
      $("modal").close();
    } catch (err) { avisar(err); }
    return;
  }
  if (!nota) return;
  try {
    await cargar(); // trae la última versión para no pisar la nota del otro
    const p = pelis.find(x => x.id === Number(id));
    p.notas[yo] = Number(nota);
    await guardar(p);
    abrir(p.id);
  } catch (err) { avisar(err); }
};