// Google Sheets funciona como una base de datos sencilla para guardar los proyectos.
// Apps Script actua como API: lee la hoja y devuelve los datos en formato JSON.
// Cada fila de la hoja representa un proyecto y cada columna representa un campo.
const URL_PROYECTOS = "https://script.google.com/macros/s/AKfycbxs8noCHi1IpGh14EdBx6RtNdDsGU7xnCw3qph0ElYseuoSunAzo7u8Yg4r0TeQd5UR/exec?accion=proyectos";

// Imagen por defecto: evita huecos visuales si falta una foto o falla la ruta.
const IMAGEN_POR_DEFECTO = "img/proyecto-default.jpg";
const TIEMPO_MAXIMO_CARGA = 15000;
const UMBRAL_CLICK_CARRUSEL = 8;

const contenedorProyectos = document.querySelector("#contenedor-proyectos");
const carruselProyectos = document.querySelector(".carrusel-proyectos");
const viewportCarrusel = document.querySelector(".carrusel-viewport");
const botonAnteriorCarrusel = document.querySelector(".carrusel-boton-prev");
const botonSiguienteCarrusel = document.querySelector(".carrusel-boton-next");
const totalProyectos = document.querySelector("#total-proyectos");
const botonTema = document.querySelector("#boton-tema");

const modalProyecto = document.querySelector("#project-modal");
const modalFoto = document.querySelector("#modal-image");
const modalTitulo = document.querySelector("#modal-title");
const modalDescripcion = document.querySelector("#modal-description");
const modalCentro = document.querySelector("#modal-center");
const modalCurso = document.querySelector("#modal-course");
const modalEnlace = document.querySelector("#modal-link");
const botonCerrarModalPrincipal = document.querySelector(".project-modal__close");
const botonesCerrarModal = [...document.querySelectorAll("[data-modal-close]")];

let proyectosVisibles = [];
let arrastrandoConRaton = false;
let punteroCarruselActivo = false;
let punteroCarruselCapturado = false;
let arrastreSuperoUmbral = false;
let bloqueoClickCarrusel = false;
let punteroTarjetaActivo = null;
let bloquearClickTarjeta = false;
let inicioArrastreX = 0;
let inicioArrastreY = 0;
let scrollInicioCarrusel = 0;
let temporizadorResizeCarrusel = null;
let temporizadorClickCarrusel = null;
let temporizadorClickTarjeta = null;
let ultimoElementoConFoco = null;

function obtenerTemaGuardado() {
    try {
        const temaGuardado = localStorage.getItem("theme");
        return temaGuardado === "light" || temaGuardado === "dark" ? temaGuardado : "dark";
    } catch (error) {
        return "dark";
    }
}

function aplicarTema(tema) {
    document.documentElement.setAttribute("data-theme", tema);

    if (!botonTema) {
        return;
    }

    if (tema === "light") {
        botonTema.textContent = "\u{1F319}";
        botonTema.setAttribute("aria-label", "Cambiar a tema oscuro");
        return;
    }

    botonTema.textContent = "\u2600\uFE0F";
    botonTema.setAttribute("aria-label", "Cambiar a tema claro");
}

function cambiarTema() {
    const temaActual = document.documentElement.getAttribute("data-theme") || "dark";
    const nuevoTema = temaActual === "dark" ? "light" : "dark";

    try {
        localStorage.setItem("theme", nuevoTema);
    } catch (error) {
        console.warn("No se pudo guardar el tema en localStorage:", error);
    }

    aplicarTema(nuevoTema);
}

function obtenerTexto(valor, textoPorDefecto) {
    if (valor === undefined || valor === null || typeof valor === "object") {
        return textoPorDefecto;
    }

    const texto = String(valor).trim();
    return texto === "" ? textoPorDefecto : texto;
}

function obtenerUrlSegura(url) {
    if (!url || String(url).trim() === "") {
        return "";
    }

    try {
        const urlComprobada = new URL(String(url).trim());
        const protocoloPermitido = urlComprobada.protocol === "http:" || urlComprobada.protocol === "https:";
        return protocoloPermitido ? urlComprobada.href : "";
    } catch (error) {
        return "";
    }
}

function normalizarProyecto(proyecto) {
    const datosProyecto = proyecto && typeof proyecto === "object" ? proyecto : {};

    return {
        id: datosProyecto.id,
        titulo: obtenerTexto(datosProyecto.titulo, "Proyecto sin t\u00edtulo"),
        centro: obtenerTexto(datosProyecto.centro, "Centro no indicado"),
        descripcion_larga: obtenerTexto(datosProyecto.descripcion_larga, "Sin descripci\u00f3n disponible."),
        foto: obtenerTexto(datosProyecto.foto, IMAGEN_POR_DEFECTO),
        curso: obtenerTexto(datosProyecto.curso, "Curso no indicado"),
        url: obtenerUrlSegura(datosProyecto.url)
    };
}

function actualizarEstadoControlesCarrusel() {
    if (!viewportCarrusel || !carruselProyectos || !botonAnteriorCarrusel || !botonSiguienteCarrusel) {
        return;
    }

    const scrollMaximo = obtenerScrollMaximoCarrusel();
    const hayDesplazamiento = scrollMaximo > 2;
    const posicionActual = Math.min(viewportCarrusel.scrollLeft, scrollMaximo);

    carruselProyectos.classList.toggle("carrusel-sin-movimiento", !hayDesplazamiento);
    botonAnteriorCarrusel.disabled = !hayDesplazamiento || posicionActual <= 2;
    botonSiguienteCarrusel.disabled = !hayDesplazamiento || posicionActual >= scrollMaximo - 2;
}

function reiniciarCarrusel() {
    arrastrandoConRaton = false;
    punteroCarruselActivo = false;
    punteroCarruselCapturado = false;
    arrastreSuperoUmbral = false;
    bloqueoClickCarrusel = false;
    punteroTarjetaActivo = null;
    bloquearClickTarjeta = false;
    scrollInicioCarrusel = 0;
    inicioArrastreX = 0;
    inicioArrastreY = 0;
    clearTimeout(temporizadorClickCarrusel);
    clearTimeout(temporizadorClickTarjeta);
    viewportCarrusel.classList.remove("arrastrando");
    viewportCarrusel.scrollLeft = 0;
    actualizarEstadoControlesCarrusel();
}

function mostrarMensaje(texto, tipo = "info", mostrarBarra = false) {
    proyectosVisibles = [];
    contenedorProyectos.innerHTML = "";
    reiniciarCarrusel();

    const mensaje = document.createElement("div");
    mensaje.classList.add("mensaje-proyectos", `mensaje-proyectos--${tipo}`);
    mensaje.setAttribute("role", tipo === "error" ? "alert" : "status");
    mensaje.setAttribute("aria-live", tipo === "error" ? "assertive" : "polite");

    const textoMensaje = document.createElement("p");
    textoMensaje.classList.add("mensaje-proyectos__texto");
    textoMensaje.textContent = texto;
    mensaje.appendChild(textoMensaje);

    if (mostrarBarra) {
        const barraCarga = document.createElement("div");
        barraCarga.classList.add("barra-carga");
        barraCarga.setAttribute("aria-hidden", "true");
        mensaje.appendChild(barraCarga);
    }

    contenedorProyectos.appendChild(mensaje);
    actualizarEstadoControlesCarrusel();
}

function calcularDesplazamientoCarrusel() {
    return Math.max(260, viewportCarrusel.clientWidth * 0.82);
}

function obtenerScrollMaximoCarrusel() {
    if (!viewportCarrusel) {
        return 0;
    }

    const scrollMaximoNativo = Math.max(0, viewportCarrusel.scrollWidth - viewportCarrusel.clientWidth);
    const ultimaTarjeta = contenedorProyectos?.querySelector(".tarjeta-proyecto:last-child");

    if (!ultimaTarjeta) {
        return scrollMaximoNativo;
    }

    const rectViewport = viewportCarrusel.getBoundingClientRect();
    const rectUltimaTarjeta = ultimaTarjeta.getBoundingClientRect();
    const scrollMaximoPorTarjeta = Math.max(
        0,
        viewportCarrusel.scrollLeft + rectUltimaTarjeta.right - rectViewport.right
    );

    return Math.min(scrollMaximoNativo, scrollMaximoPorTarjeta);
}

function limitarScrollCarrusel(posicion) {
    return Math.min(Math.max(posicion, 0), obtenerScrollMaximoCarrusel());
}

function corregirScrollCarrusel() {
    if (!viewportCarrusel) {
        return;
    }

    const scrollLimitado = limitarScrollCarrusel(viewportCarrusel.scrollLeft);

    if (Math.abs(viewportCarrusel.scrollLeft - scrollLimitado) > 1) {
        viewportCarrusel.scrollLeft = scrollLimitado;
    }
}

function desplazarCarrusel(direccion) {
    const siguienteScroll = limitarScrollCarrusel(
        viewportCarrusel.scrollLeft + direccion * calcularDesplazamientoCarrusel()
    );

    viewportCarrusel.scrollTo({
        left: siguienteScroll,
        behavior: "smooth"
    });
}

function siguienteProyecto() {
    desplazarCarrusel(1);
}

function anteriorProyecto() {
    desplazarCarrusel(-1);
}

function bloquearClickTemporalmente() {
    clearTimeout(temporizadorClickCarrusel);
    bloqueoClickCarrusel = true;
    temporizadorClickCarrusel = setTimeout(() => {
        bloqueoClickCarrusel = false;
        arrastreSuperoUmbral = false;
    }, 240);
}

function bloquearClickTarjetaTemporalmente() {
    clearTimeout(temporizadorClickTarjeta);
    bloquearClickTarjeta = true;
    temporizadorClickTarjeta = setTimeout(() => {
        bloquearClickTarjeta = false;
    }, 80);
}

function iniciarArrastreCarrusel(evento) {
    if (evento.pointerType === "mouse" && evento.button !== 0) {
        return;
    }

    punteroCarruselActivo = true;
    punteroCarruselCapturado = false;
    arrastreSuperoUmbral = false;
    inicioArrastreX = evento.clientX;
    inicioArrastreY = evento.clientY;
    scrollInicioCarrusel = viewportCarrusel.scrollLeft;
    arrastrandoConRaton = false;
}

function moverArrastreCarrusel(evento) {
    if (!punteroCarruselActivo) {
        return;
    }

    const desplazamientoX = evento.clientX - inicioArrastreX;
    const desplazamientoY = evento.clientY - inicioArrastreY;
    const movimientoHorizontal = Math.abs(desplazamientoX) > UMBRAL_CLICK_CARRUSEL &&
        Math.abs(desplazamientoX) > Math.abs(desplazamientoY);

    if (!movimientoHorizontal) {
        return;
    }

    arrastreSuperoUmbral = true;
    arrastrandoConRaton = evento.pointerType === "mouse";

    if (arrastrandoConRaton) {
        if (!punteroCarruselCapturado && viewportCarrusel.setPointerCapture) {
            viewportCarrusel.setPointerCapture(evento.pointerId);
            punteroCarruselCapturado = true;
        }

        evento.preventDefault();
        viewportCarrusel.classList.add("arrastrando");
        viewportCarrusel.scrollLeft = limitarScrollCarrusel(scrollInicioCarrusel - desplazamientoX);
    }
}

function terminarArrastreCarrusel(evento) {
    if (punteroCarruselCapturado && viewportCarrusel.releasePointerCapture) {
        try {
            viewportCarrusel.releasePointerCapture(evento.pointerId);
        } catch (error) {
            // Algunos navegadores liberan el puntero automaticamente.
        }
    }

    punteroCarruselActivo = false;
    punteroCarruselCapturado = false;
    arrastrandoConRaton = false;
    viewportCarrusel.classList.remove("arrastrando");

    if (arrastreSuperoUmbral) {
        bloquearClickTemporalmente();
    }

    corregirScrollCarrusel();
}

function cancelarArrastreCarrusel() {
    punteroCarruselActivo = false;
    punteroCarruselCapturado = false;
    arrastrandoConRaton = false;
    arrastreSuperoUmbral = false;
    punteroTarjetaActivo = null;
    viewportCarrusel.classList.remove("arrastrando");
}

function manejarRuedaCarrusel(evento) {
    const gestoHorizontal = Math.abs(evento.deltaX) > Math.abs(evento.deltaY);
    const gestoShiftHorizontal = evento.shiftKey && Math.abs(evento.deltaY) > 0;

    if (!gestoHorizontal && !gestoShiftHorizontal) {
        return;
    }

    bloquearClickTemporalmente();

    if (gestoHorizontal) {
        evento.preventDefault();
        viewportCarrusel.scrollLeft = limitarScrollCarrusel(viewportCarrusel.scrollLeft + evento.deltaX);
        return;
    }

    if (gestoShiftHorizontal) {
        evento.preventDefault();
        viewportCarrusel.scrollLeft = limitarScrollCarrusel(viewportCarrusel.scrollLeft + evento.deltaY);
    }
}

function manejarScrollCarrusel() {
    corregirScrollCarrusel();
    actualizarEstadoControlesCarrusel();
}

function recalcularCarrusel() {
    clearTimeout(temporizadorResizeCarrusel);
    temporizadorResizeCarrusel = setTimeout(() => {
        corregirScrollCarrusel();
        actualizarEstadoControlesCarrusel();
    }, 120);
}

function actualizarContadores(listaProyectos) {
    totalProyectos.textContent = listaProyectos.length;
}

function prepararImagen(src, titulo) {
    const imagen = document.createElement("img");
    imagen.alt = `Imagen del proyecto ${titulo}`;
    imagen.loading = "lazy";
    imagen.decoding = "async";

    imagen.addEventListener("error", () => {
        imagen.src = IMAGEN_POR_DEFECTO;
    }, { once: true });

    imagen.src = src || IMAGEN_POR_DEFECTO;
    return imagen;
}

function crearTarjetaProyecto(proyecto, indiceProyecto) {
    const tarjeta = document.createElement("article");
    tarjeta.classList.add("tarjeta-proyecto");
    tarjeta.tabIndex = 0;
    tarjeta.setAttribute("role", "button");
    tarjeta.dataset.proyectoIndice = String(indiceProyecto);
    tarjeta.dataset.proyectoId = String(proyecto.id ?? indiceProyecto);
    tarjeta.setAttribute("aria-label", `Ver detalle: ${proyecto.titulo}`);

    const imagen = prepararImagen(proyecto.foto, proyecto.titulo);

    const contenido = document.createElement("div");
    contenido.classList.add("contenido-proyecto");

    const meta = document.createElement("div");
    meta.classList.add("meta-proyecto");

    const centro = document.createElement("span");
    centro.classList.add("centro-proyecto");
    centro.textContent = proyecto.centro;

    const curso = document.createElement("span");
    curso.classList.add("curso-proyecto");
    curso.textContent = proyecto.curso;

    const titulo = document.createElement("h3");
    titulo.textContent = proyecto.titulo;

    meta.append(centro, curso);
    contenido.append(meta, titulo);
    tarjeta.append(imagen, contenido);

    return tarjeta;
}

function mostrarProyectos(listaProyectos) {
    if (listaProyectos.length === 0) {
        mostrarMensaje("No hay proyectos disponibles.", "vacio");
        return;
    }

    proyectosVisibles = listaProyectos;
    contenedorProyectos.innerHTML = "";
    reiniciarCarrusel();

    const fragmento = document.createDocumentFragment();

    listaProyectos.forEach((proyecto, indice) => {
        fragmento.appendChild(crearTarjetaProyecto(proyecto, indice));
    });

    contenedorProyectos.appendChild(fragmento);
    requestAnimationFrame(actualizarEstadoControlesCarrusel);
}

function obtenerTarjetaDesdeEvento(evento) {
    const tarjeta = evento.target.closest(".tarjeta-proyecto");
    return tarjeta && contenedorProyectos.contains(tarjeta) ? tarjeta : null;
}

function obtenerProyectoDesdeTarjeta(tarjeta) {
    const indiceProyecto = Number(tarjeta.dataset.proyectoIndice);
    return Number.isInteger(indiceProyecto) ? proyectosVisibles[indiceProyecto] : null;
}

function activarTarjetaProyecto(tarjeta) {
    if (bloqueoClickCarrusel || arrastreSuperoUmbral) {
        return;
    }

    const proyecto = obtenerProyectoDesdeTarjeta(tarjeta);

    if (proyecto) {
        abrirModal(proyecto, tarjeta);
    }
}

function iniciarPunteroTarjeta(evento) {
    if (!evento.isPrimary || (evento.pointerType === "mouse" && evento.button !== 0)) {
        return;
    }

    const tarjeta = obtenerTarjetaDesdeEvento(evento);

    if (!tarjeta) {
        return;
    }

    punteroTarjetaActivo = {
        id: evento.pointerId,
        tarjeta,
        inicioX: evento.clientX,
        inicioY: evento.clientY,
        movido: false
    };
}

function moverPunteroTarjeta(evento) {
    if (!punteroTarjetaActivo || punteroTarjetaActivo.id !== evento.pointerId) {
        return;
    }

    const desplazamientoX = Math.abs(evento.clientX - punteroTarjetaActivo.inicioX);
    const desplazamientoY = Math.abs(evento.clientY - punteroTarjetaActivo.inicioY);

    if (desplazamientoX > UMBRAL_CLICK_CARRUSEL || desplazamientoY > UMBRAL_CLICK_CARRUSEL) {
        punteroTarjetaActivo.movido = true;
    }
}

function terminarPunteroTarjeta(evento) {
    if (!punteroTarjetaActivo || punteroTarjetaActivo.id !== evento.pointerId) {
        return;
    }

    const { tarjeta, movido } = punteroTarjetaActivo;
    punteroTarjetaActivo = null;

    if (movido || bloqueoClickCarrusel || arrastreSuperoUmbral) {
        return;
    }

    if (obtenerTarjetaDesdeEvento(evento) !== tarjeta) {
        return;
    }

    bloquearClickTarjetaTemporalmente();
    activarTarjetaProyecto(tarjeta);
}

function cancelarPunteroTarjeta(evento) {
    if (punteroTarjetaActivo && punteroTarjetaActivo.id === evento.pointerId) {
        punteroTarjetaActivo = null;
    }
}

function abrirModal(proyecto, elementoActivador = document.activeElement) {
    if (!modalProyecto || !modalFoto || !modalTitulo || !modalDescripcion || !modalCentro || !modalCurso || !modalEnlace) {
        return;
    }

    if (elementoActivador instanceof HTMLElement) {
        ultimoElementoConFoco = elementoActivador;
    }

    modalFoto.onerror = () => {
        modalFoto.src = IMAGEN_POR_DEFECTO;
        modalFoto.onerror = null;
    };
    modalFoto.src = proyecto.foto || IMAGEN_POR_DEFECTO;
    modalFoto.alt = `Imagen del proyecto ${proyecto.titulo}`;
    modalTitulo.textContent = proyecto.titulo;
    modalDescripcion.textContent = proyecto.descripcion_larga;
    modalCentro.textContent = proyecto.centro;
    modalCurso.textContent = proyecto.curso;

    if (proyecto.url) {
        modalEnlace.href = proyecto.url;
        modalEnlace.textContent = "Ir al proyecto";
        modalEnlace.title = "Abrir proyecto en una nueva pesta\u00f1a";
        modalEnlace.hidden = false;
        modalEnlace.classList.remove("is-hidden");
        modalEnlace.removeAttribute("aria-disabled");
        modalEnlace.setAttribute("target", "_blank");
        modalEnlace.setAttribute("rel", "noopener noreferrer");
    } else {
        modalEnlace.removeAttribute("href");
        modalEnlace.removeAttribute("target");
        modalEnlace.removeAttribute("rel");
        modalEnlace.removeAttribute("title");
        modalEnlace.setAttribute("aria-disabled", "true");
        modalEnlace.hidden = true;
        modalEnlace.classList.add("is-hidden");
    }

    modalProyecto.classList.add("is-open");
    modalProyecto.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-abierto");
    botonCerrarModalPrincipal.focus();
}

function cerrarModal() {
    if (!modalProyecto.classList.contains("is-open")) {
        return;
    }

    modalProyecto.classList.remove("is-open");
    modalProyecto.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-abierto");

    if (ultimoElementoConFoco && document.contains(ultimoElementoConFoco)) {
        ultimoElementoConFoco.focus();
    }

    ultimoElementoConFoco = null;
}

async function cargarProyectos() {
    contenedorProyectos.setAttribute("aria-busy", "true");
    mostrarMensaje("Cargando proyectos...", "cargando", true);
    const controlador = new AbortController();
    const temporizadorCarga = setTimeout(() => controlador.abort(), TIEMPO_MAXIMO_CARGA);

    try {
        const respuesta = await fetch(URL_PROYECTOS, { signal: controlador.signal });

        if (!respuesta.ok) {
            throw new Error("La respuesta del servidor no es correcta.");
        }

        const datos = await respuesta.json();

        if (!Array.isArray(datos)) {
            throw new Error("El JSON recibido no es una lista de proyectos.");
        }

        const proyectosNormalizados = datos.map((proyecto) => normalizarProyecto(proyecto));
        actualizarContadores(proyectosNormalizados);
        mostrarProyectos(proyectosNormalizados);
    } catch (error) {
        console.error("Error al cargar proyectos:", error);
        actualizarContadores([]);
        mostrarMensaje("No se han podido cargar los proyectos. Intentalo mas tarde.", "error");
    } finally {
        clearTimeout(temporizadorCarga);
        contenedorProyectos.setAttribute("aria-busy", "false");
    }
}

function registrarEventos() {
    const elementosNecesarios = [
        contenedorProyectos,
        carruselProyectos,
        viewportCarrusel,
        botonAnteriorCarrusel,
        botonSiguienteCarrusel,
        totalProyectos,
        botonTema,
        modalProyecto,
        modalFoto,
        modalTitulo,
        modalDescripcion,
        modalCentro,
        modalCurso,
        modalEnlace,
        botonCerrarModalPrincipal
    ];

    if (elementosNecesarios.some((elemento) => !elemento)) {
        console.error("Faltan elementos esenciales del DOM. Revisa index.html.");
        return false;
    }

    botonAnteriorCarrusel.addEventListener("click", anteriorProyecto);
    botonSiguienteCarrusel.addEventListener("click", siguienteProyecto);

    viewportCarrusel.addEventListener("pointerdown", iniciarArrastreCarrusel);
    viewportCarrusel.addEventListener("pointermove", moverArrastreCarrusel);
    viewportCarrusel.addEventListener("pointerup", terminarArrastreCarrusel);
    viewportCarrusel.addEventListener("pointercancel", cancelarArrastreCarrusel);
    viewportCarrusel.addEventListener("wheel", manejarRuedaCarrusel, { passive: false });
    viewportCarrusel.addEventListener("scroll", manejarScrollCarrusel, { passive: true });
    viewportCarrusel.addEventListener("keydown", (evento) => {
        if (evento.key === "ArrowRight") {
            evento.preventDefault();
            siguienteProyecto();
        }

        if (evento.key === "ArrowLeft") {
            evento.preventDefault();
            anteriorProyecto();
        }
    });

    contenedorProyectos.addEventListener("pointerdown", iniciarPunteroTarjeta);
    contenedorProyectos.addEventListener("pointermove", moverPunteroTarjeta);
    contenedorProyectos.addEventListener("pointerup", terminarPunteroTarjeta);
    contenedorProyectos.addEventListener("pointercancel", cancelarPunteroTarjeta);
    contenedorProyectos.addEventListener("lostpointercapture", cancelarPunteroTarjeta);
    contenedorProyectos.addEventListener("click", (evento) => {
        if (bloquearClickTarjeta || bloqueoClickCarrusel || arrastreSuperoUmbral) {
            evento.preventDefault();
            evento.stopPropagation();
            return;
        }

        const tarjetaPulsada = obtenerTarjetaDesdeEvento(evento);

        if (!tarjetaPulsada) {
            return;
        }

        activarTarjetaProyecto(tarjetaPulsada);
    });

    contenedorProyectos.addEventListener("keydown", (evento) => {
        if (evento.key !== "Enter" && evento.key !== " ") {
            return;
        }

        const tarjetaPulsada = obtenerTarjetaDesdeEvento(evento);

        if (!tarjetaPulsada) {
            return;
        }

        evento.preventDefault();
        activarTarjetaProyecto(tarjetaPulsada);
    });

    botonTema.addEventListener("click", cambiarTema);
    botonesCerrarModal.forEach((boton) => boton.addEventListener("click", cerrarModal));
    window.addEventListener("resize", recalcularCarrusel);

    document.addEventListener("keydown", (evento) => {
        if (!modalProyecto.classList.contains("is-open")) {
            return;
        }

        if (evento.key === "Escape") {
            cerrarModal();
        }

        if (evento.key === "Tab") {
            const elementosEnfocables = modalProyecto.querySelectorAll(
                'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
            );

            if (elementosEnfocables.length === 0) {
                return;
            }

            const primerElemento = elementosEnfocables[0];
            const ultimoElemento = elementosEnfocables[elementosEnfocables.length - 1];

            if (evento.shiftKey && document.activeElement === primerElemento) {
                evento.preventDefault();
                ultimoElemento.focus();
            } else if (!evento.shiftKey && document.activeElement === ultimoElemento) {
                evento.preventDefault();
                primerElemento.focus();
            }
        }
    });
    return true;
}

aplicarTema(obtenerTemaGuardado());

if (registrarEventos()) {
    cargarProyectos();
}
