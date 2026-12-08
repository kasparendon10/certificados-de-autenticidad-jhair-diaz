/* =========================================================
   app.js · Certificados de autenticidad listos para imprimir + códigos QR
   Lee la pestaña "Certificados" de Google Sheets y arma, por cada obra:
   portada, página de datos (con QR) y reverso (memoria y respaldo legal).
   ========================================================= */
const SHEET_ID = "1mS1oetrdEQTokduHrWbUBykyolA8r8Q6AW0NbyOWBBw";   // ID de la hoja (texto entre /d/ y /edit)
const GID = "155708808";                       // número de la pestaña Certificados (lo que va después de gid= en la dirección). Si lo dejas vacío, se usa el nombre:
const HOJA = "Certificados";
const SITIO = "https://jhairdiaz.com";    // dirección pública del sitio, SIN barra final. Usa un DOMINIO PROPIO
const NIVEL_QR = "H";                      // corrección de errores: H = resiste hasta ~30% de daño
const MOSTRAR_QR = true;                   // false = deja un recuadro vacío para pegar el QR descargado desde Google Sheets
const SELLO = "img/sellojhair.jpg";             // sello del artista (PNG con fondo transparente). La firma la pone el artista a mano

/* Textos del reverso. Revísalos con un abogado antes de imprimir. */
const TEXTO_LEGAL = [
  "Este certificado acredita que la obra descrita es una creación original de {artista}, registrada con el número indicado en el anverso. Su autenticidad puede verificarse en línea escaneando el código QR o escribiendo el número de registro en {sitio}.",
  "Los derechos morales y patrimoniales de autor sobre la obra pertenecen al artista, conforme a la Ley 23 de 1982. La adquisición del objeto físico no transfiere derechos de reproducción, comunicación pública ni transformación, salvo pacto escrito."
];
const TEXTO_CONSERVACION = "Evite la exposición directa a la luz solar y a fuentes de calor. Mantenga la obra en un ambiente seco y ventilado, lejos de la humedad. Limpie solo con un paño seco y suave, sin agua ni productos químicos. No la almacene enrollada ni apoyada sobre superficies húmedas. Ante cualquier daño, consulte a un restaurador profesional.";

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/*TEST_START*/
function parseGviz(txt) {
  const j = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1));
  if (j.status === "error") throw new Error("gviz");
  const val = c => !c ? "" : typeof c.v === "number" ? String(c.v) : String(c.f ?? c.v ?? "");
  let cols = j.table.cols.map(c => (c.label || "").trim().toLowerCase());
  const rows = j.table.rows.map(r => r.c.map(val));
  if (!cols.some(Boolean)) cols = (rows.shift() || []).map(s => s.trim().toLowerCase());
  return rows.map(r => Object.fromEntries(cols.map((k, i) => [k, (r[i] || "").trim()]))).filter(o => o.codigo);
}
/*TEST_END*/
function imagen(u) {
  u = (u || "").trim();
  const m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?.*?id=)([\w-]+)/);
  if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1600`;
  return /^https:\/\//.test(u) ? u : "";
}

/* ----- QR ----- */
const urlCertificado = cod => `${SITIO}/certificado.html?id=${encodeURIComponent(cod)}`;
const qrSVG = cod => QR.svg(QR.make(urlCertificado(cod), NIVEL_QR));

/* ----- Una obra = 3 hojas ----- */
function hojas(o) {
  const copia = o.edicion && !/original|[uú]nic[ao]/i.test(o.edicion);   // "Obra original única" = original; "12/50" = copia seriada
  const artista = o.artista || "el artista";
  const filas = [["Registro N.º", o.codigo], ["Título", o.titulo], ["Año", o.anio], ["Técnica", o.tecnica], ["Dimensiones", o.medidas],
                 ["Edición", o.edicion], ["Radicado DNDA", o.dnda], ["Fecha de emisión", o.fecha_emision]].filter(([, v]) => v);
  const src = imagen(o.imagen_url);
  const expos = String(o.exposiciones || "").split(";").map(s => s.trim()).filter(Boolean);
  const sello = `<img class="sello" src="${esc(SELLO)}" alt="" onerror="this.outerHTML='<div class=&quot;sello-fb&quot;>JD</div>'">`;
  const parrafos = t => String(t || "").split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join("");
  const legal = TEXTO_LEGAL.map(t => `<p>${esc(t.replace("{artista}", artista).replace("{sitio}", SITIO.replace(/^https?:\/\//, "") + "/certificado.html"))}</p>`).join("");
  return `
  <section class="hoja portada">${sello}<h2>Certificado de autenticidad</h2><p>${copia ? "Copia seriada" : "Obra original"} de ${esc(artista)}</p></section>
  <section class="hoja datos">
    <h2>Certificado de autenticidad</h2>
    <div class="cuerpo">
      <div>${src ? `<div class="obra"><img src="${esc(src)}" alt="${esc(o.titulo)}"></div>` : ""}
        <div class="qr">${MOSTRAR_QR ? qrSVG(o.codigo) : '<div class="qr-vacio"></div>'}<b>Verifica este certificado</b><small>${esc(SITIO.replace(/^https?:\/\//, ""))}/certificado.html<br>Registro ${esc(o.codigo)}</small></div></div>
      <ul class="lista">${filas.map(([k, v]) => `<li>${esc(k)}: <span>${esc(v)}</span></li>`).join("")}</ul>
    </div>
    <div class="pie">${sello}<div class="firma"><div>${esc(artista)}${o.fecha_emision ? "<br>" + esc(o.fecha_emision) : ""}</div></div></div>
  </section>
  <section class="hoja reverso">
    <div class="bloque"><h3>Memoria de la obra</h3>${parrafos(o.descripcion) || "<p>—</p>"}</div>
    ${expos.length ? `<div class="bloque"><h3>Historial de exposiciones</h3><ul>${expos.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
    <div class="bloque legal"><h3>Respaldo legal y conservación</h3>${legal}<p>${esc(TEXTO_CONSERVACION)}</p></div>
  </section>`;
}

/* ----- Descargas ----- */
function bajar(nombre, blob) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nombre;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const bajarSVG = cod => bajar(`QR-${cod}.svg`, new Blob([qrSVG(cod)], { type: "image/svg+xml" }));
function bajarPNG(cod) {
  const q = QR.make(urlCertificado(cod), NIVEL_QR), n = q.size + 8, px = n * Math.ceil(1200 / n);   // píxeles enteros por módulo = bordes nítidos
  const svg = QR.svg(q).replace("<svg ", `<svg width="${px}" height="${px}" `), u = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })), im = new Image();
  im.onload = () => { const c = document.createElement("canvas"); c.width = c.height = px; const g = c.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, px, px); URL.revokeObjectURL(u); c.toBlob(b => bajar(`QR-${cod}.png`, b), "image/png"); };
  im.src = u;
}

/* ----- Pantalla ----- */
let lista = [];
function mostrar() {
  const cods = $("#todos").checked ? lista : lista.filter(o => o.codigo === $("#sel").value);
  $("#hojas").innerHTML = cods.map(hojas).join("");
}
async function iniciar() {
  const aviso = $("#aviso"), bloquear = (txt, mal) => { aviso.hidden = false; aviso.className = "aviso no-print" + (mal ? " mal" : ""); aviso.textContent = txt; };
  if (/TU-DOMINIO/.test(SITIO)) { bloquear("Falta configurar SITIO en certificados-imprimir.js con la dirección pública de tu web. Sin eso, los QR no apuntan a ningún lugar.", true); $("#msg").textContent = "Configuración pendiente"; return; }
  if (/netlify\.app|vercel\.app|github\.io/.test(SITIO)) bloquear("Atención: esta dirección es de la plataforma de alojamiento. Si algún día cambias de plataforma, los QR ya impresos dejarán de funcionar. Para QR duraderos, usa un dominio propio.");
  try {
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=1&${GID ? "gid=" + GID : "sheet=" + encodeURIComponent(HOJA)}`);
    if (!r.ok) throw new Error("http " + r.status);
    lista = parseGviz(await r.text());
  } catch (e) { console.error(e); $("#msg").textContent = "No se pudo leer la hoja. Revisa SHEET_ID, el nombre de la pestaña y que esté compartida como lector."; return; }
  if (!lista.length) { $("#msg").textContent = "La pestaña no tiene certificados todavía."; return; }
  $("#sel").innerHTML = lista.map(o => `<option value="${esc(o.codigo)}">${esc(o.codigo)} · ${esc(o.titulo)}</option>`).join("");
  $("#msg").textContent = `${lista.length} certificado(s). El QR apunta a: ${urlCertificado("CÓDIGO")}`;
  $("#sel").onchange = $("#todos").onchange = mostrar;
  $("#imp").onclick = () => window.print();
  $("#svg").onclick = () => bajarSVG($("#sel").value);
  $("#png").onclick = () => bajarPNG($("#sel").value);
  $("#todosqr").onclick = () => lista.forEach((o, i) => setTimeout(() => bajarSVG(o.codigo), i * 400));
  mostrar();
}
if (typeof document !== "undefined" && document.getElementById("hojas")) iniciar();