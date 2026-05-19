// Fuente de datos del portal: el endpoint devuelve los proyectos en formato JSON.
const URL_PROYECTOS = "https://script.google.com/macros/s/AKfycbxs8noCHi1IpGh14EdBx6RtNdDsGU7xnCw3qph0ElYseuoSunAzo7u8Yg4r0TeQd5UR/exec?accion=proyectos";

// Configuracion de la experiencia: imagen segura, tiempos y sensibilidad gestual.
const IMAGEN_POR_DEFECTO = "img/proyecto-default.jpg";
const TIEMPO_MAXIMO_CARGA = 15000;
const UMBRAL_CLICK_CARRUSEL = 8;
const TOLERANCIA_LIMITE_CARRUSEL = 2;
const FACTOR_DESPLAZAMIENTO_BOTON = 1.08;
const FACTOR_DESPLAZAMIENTO_ARRASTRE = 1.45;
const FACTOR_DESPLAZAMIENTO_RUEDA = 1.18;
const UMBRAL_GESTO_RUEDA = 2;
const RATIO_GESTO_HORIZONTAL_RUEDA = 1.15;
const DURACION_CIERRE_MODAL = 320;
const DURACION_FEEDBACK_TARJETA = 180;
const CLASE_ENLACE_OCULTO = "is-hidden";
const CLASE_PISTA_MENSAJE = "carrusel-pista--mensaje";
const HOSTS_DESARROLLO = new Set(["localhost", "127.0.0.1", ""]);
const RUTAS_IMAGEN_CORREGIDAS = new Map([
    ["img/gigantes.png", "img/Gigantes.png"]
]);

// Referencias del DOM. Si cambia index.html, registrarEventos valida que sigan existiendo.
const contenedorProyectos = document.querySelector("#contenedor-proyectos");
const carruselProyectos = document.querySelector(".carrusel-proyectos");
const viewportCarrusel = document.querySelector(".carrusel-viewport");
const botonAnteriorCarrusel = document.querySelector(".carrusel-boton-prev");
const botonSiguienteCarrusel = document.querySelector(".carrusel-boton-next");
const totalProyectos = document.querySelector("#total-proyectos");
const botonTema = document.querySelector("#boton-tema");
const logoFooterFp = document.querySelector("#logo-footer-fp");

const modalProyecto = document.querySelector("#project-modal");
const modalFoto = document.querySelector("#modal-image");
const modalTitulo = document.querySelector("#modal-title");
const modalDescripcion = document.querySelector("#modal-description");
const modalCentro = document.querySelector("#modal-center");
const modalCurso = document.querySelector("#modal-course");
const modalEnlace = document.querySelector("#modal-link");
const botonCerrarModalPrincipal = document.querySelector(".project-modal__close");
const botonesCerrarModal = [...document.querySelectorAll("[data-modal-close]")];
const elementosFondoModal = [...document.querySelectorAll("header, main, footer")];
const LOGO_FOOTER_CLARO = "img/logos/Logo%20FP.PNG";
const LOGO_FOOTER_OSCURO = "img/logos/logo_fp_letras_blancas_fondo_transparente.png";

// Estado compartido entre carrusel, tarjetas y modal.
let proyectosVisibles = [];
let arrastrandoConRaton = false;
let punteroCarruselActivo = false;
let punteroCarruselCapturado = false;
let punteroCarruselId = null;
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
let temporizadorCierreModal = null;
let temporizadorFeedbackTarjeta = null;
let frameActualizacionCarrusel = null;
let modalCerrandose = false;
let cargaEnCurso = false;
let tarjetaFeedbackActual = null;
let ultimoElementoConFoco = null;

function registrarIncidenciaDesarrollo(mensaje, error = null, nivel = "error") {
    if (!HOSTS_DESARROLLO.has(window.location.hostname)) {
        return;
    }

    const registrar = nivel === "warn" ? console.warn : console.error;
    if (error) {
        registrar(mensaje, error);
        return;
    }

    registrar(mensaje);
}

// Limpia el estado interno del arrastre sin tocar la posicion del scroll.
function limpiarEstadoArrastreCarrusel() {
    arrastrandoConRaton = false;
    punteroCarruselActivo = false;
    punteroCarruselCapturado = false;
    punteroCarruselId = null;

    if (viewportCarrusel) {
        viewportCarrusel.classList.remove("arrastrando");
    }
}

// Tema visual: se guarda localmente, pero la pagina sigue funcionando si falla.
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

    if (logoFooterFp) {
        logoFooterFp.src = tema === "dark" ? LOGO_FOOTER_OSCURO : LOGO_FOOTER_CLARO;
    }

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
        registrarIncidenciaDesarrollo("No se pudo guardar el tema en localStorage.", error, "warn");
    }

    aplicarTema(nuevoTema);
}

// Normalizacion de datos: protege la interfaz frente a celdas vacias o tipos inesperados.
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

function obtenerRutaImagenSegura(valor) {
    const rutaOriginal = obtenerTexto(valor, IMAGEN_POR_DEFECTO);
    const rutaNormalizada = rutaOriginal.replace(/\\/g, "/").replace(/^\.\/+/, "");
    const rutaCorregida = RUTAS_IMAGEN_CORREGIDAS.get(rutaNormalizada.toLowerCase()) || rutaNormalizada;

    if (/^https?:\/\//i.test(rutaCorregida)) {
        return obtenerUrlSegura(rutaCorregida) || IMAGEN_POR_DEFECTO;
    }

    const esImagenLocalPermitida = /^img\/[\w.%+-]+\.(png|jpe?g|webp|gif)$/i.test(rutaCorregida) &&
        !rutaCorregida.includes("..");

    return esImagenLocalPermitida ? rutaCorregida : IMAGEN_POR_DEFECTO;
}

function normalizarProyecto(proyecto) {
    const datosProyecto = proyecto && typeof proyecto === "object" ? proyecto : {};
    const descripcionProyecto = datosProyecto.descripcion_larga ?? datosProyecto.descripcion;

    return {
        id: obtenerTexto(datosProyecto.id, "") || null,
        titulo: obtenerTexto(datosProyecto.titulo, "Proyecto sin t\u00edtulo"),
        centro: obtenerTexto(datosProyecto.centro, "Centro no indicado"),
        descripcion_larga: obtenerTexto(descripcionProyecto, "Sin descripci\u00f3n disponible."),
        foto: obtenerRutaImagenSegura(datosProyecto.foto),
        curso: obtenerTexto(datosProyecto.curso, "Curso no indicado"),
        url: obtenerUrlSegura(datosProyecto.url)
    };
}

function obtenerListaProyectos(datos) {
    if (Array.isArray(datos)) {
        return datos;
    }

    if (datos && Array.isArray(datos.value)) {
        return datos.value;
    }

    if (datos && Array.isArray(datos.proyectos)) {
        return datos.proyectos;
    }

    return null;
}

// Controles y limites del carrusel.
function actualizarEstadoControlesCarrusel() {
    if (!viewportCarrusel || !carruselProyectos || !botonAnteriorCarrusel || !botonSiguienteCarrusel) {
        return;
    }

    const scrollMaximo = obtenerScrollMaximoCarrusel();
    const hayDesplazamiento = scrollMaximo > TOLERANCIA_LIMITE_CARRUSEL;
    const posicionActual = limitarScrollCarrusel(viewportCarrusel.scrollLeft);

    if (Math.abs(viewportCarrusel.scrollLeft - posicionActual) > 0.5) {
        viewportCarrusel.scrollLeft = posicionActual;
    }

    carruselProyectos.classList.toggle("carrusel-sin-movimiento", !hayDesplazamiento);
    botonAnteriorCarrusel.disabled = !hayDesplazamiento || posicionActual <= TOLERANCIA_LIMITE_CARRUSEL;
    botonSiguienteCarrusel.disabled = !hayDesplazamiento || posicionActual >= scrollMaximo - TOLERANCIA_LIMITE_CARRUSEL;
}

function reiniciarCarrusel() {
    limpiarEstadoArrastreCarrusel();
    arrastreSuperoUmbral = false;
    bloqueoClickCarrusel = false;
    punteroTarjetaActivo = null;
    bloquearClickTarjeta = false;
    scrollInicioCarrusel = 0;
    inicioArrastreX = 0;
    inicioArrastreY = 0;
    clearTimeout(temporizadorClickCarrusel);
    clearTimeout(temporizadorClickTarjeta);

    if (frameActualizacionCarrusel !== null) {
        cancelAnimationFrame(frameActualizacionCarrusel);
        frameActualizacionCarrusel = null;
    }

    if (viewportCarrusel) {
        viewportCarrusel.scrollLeft = 0;
    }

    actualizarEstadoControlesCarrusel();
}

// Mensajes reutilizables para carga, vacio y error.
function mostrarMensaje(texto, tipo = "info", mostrarBarra = false, accion = null) {
    proyectosVisibles = [];
    reiniciarCarrusel();
    contenedorProyectos.classList.add(CLASE_PISTA_MENSAJE);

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

    const textoAccion = accion ? obtenerTexto(accion.texto, "") : "";
    const accionValida = textoAccion !== "" && typeof accion?.manejador === "function";

    if (accionValida) {
        const botonAccion = document.createElement("button");
        botonAccion.classList.add("mensaje-proyectos__accion");
        botonAccion.type = "button";
        botonAccion.textContent = textoAccion;
        botonAccion.addEventListener("click", accion.manejador);
        mensaje.appendChild(botonAccion);
    }

    contenedorProyectos.replaceChildren(mensaje);
    actualizarEstadoControlesCarrusel();
}

function calcularDesplazamientoCarrusel() {
    return Math.max(320, viewportCarrusel.clientWidth * FACTOR_DESPLAZAMIENTO_BOTON);
}

function obtenerScrollMaximoCarrusel() {
    if (!viewportCarrusel) {
        return 0;
    }

    return Math.max(0, viewportCarrusel.scrollWidth - viewportCarrusel.clientWidth);
}

function limitarScrollCarrusel(posicion) {
    return Math.min(Math.max(posicion, 0), obtenerScrollMaximoCarrusel());
}

function corregirScrollCarrusel() {
    if (!viewportCarrusel) {
        return;
    }

    const scrollLimitado = limitarScrollCarrusel(viewportCarrusel.scrollLeft);

    if (Math.abs(viewportCarrusel.scrollLeft - scrollLimitado) > 0.5) {
        viewportCarrusel.scrollLeft = scrollLimitado;
    }
}

function desplazarCarrusel(direccion) {
    const scrollActual = limitarScrollCarrusel(viewportCarrusel.scrollLeft);
    const siguienteScroll = limitarScrollCarrusel(
        scrollActual + direccion * calcularDesplazamientoCarrusel()
    );

    if (Math.abs(siguienteScroll - scrollActual) <= 0.5) {
        viewportCarrusel.scrollLeft = siguienteScroll;
        actualizarEstadoControlesCarrusel();
        return;
    }

    viewportCarrusel.scrollTo({
        left: siguienteScroll,
        behavior: prefiereMovimientoReducido() ? "auto" : "smooth"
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

// Arrastre del carrusel: diferencia un gesto horizontal de un clic sobre tarjeta.
function iniciarArrastreCarrusel(evento) {
    if (!evento.isPrimary) {
        return;
    }

    if (evento.pointerType === "mouse" && evento.button !== 0) {
        return;
    }

    punteroCarruselActivo = true;
    punteroCarruselCapturado = false;
    punteroCarruselId = evento.pointerId;
    arrastreSuperoUmbral = false;
    inicioArrastreX = evento.clientX;
    inicioArrastreY = evento.clientY;
    scrollInicioCarrusel = viewportCarrusel.scrollLeft;
    arrastrandoConRaton = false;
}

function moverArrastreCarrusel(evento) {
    if (!punteroCarruselActivo || evento.pointerId !== punteroCarruselId) {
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
        viewportCarrusel.scrollLeft = limitarScrollCarrusel(
            scrollInicioCarrusel - desplazamientoX * FACTOR_DESPLAZAMIENTO_ARRASTRE
        );
    }
}

function terminarArrastreCarrusel(evento) {
    if (!punteroCarruselActivo || evento.pointerId !== punteroCarruselId) {
        return;
    }

    const arrastreDetectado = arrastreSuperoUmbral;
    const punteroCapturado = punteroCarruselCapturado;

    limpiarEstadoArrastreCarrusel();

    if (punteroCapturado && viewportCarrusel.releasePointerCapture) {
        try {
            viewportCarrusel.releasePointerCapture(evento.pointerId);
        } catch (error) {
            // Algunos navegadores liberan el puntero automaticamente.
        }
    }

    if (arrastreDetectado) {
        bloquearClickTemporalmente();
    }

    corregirScrollCarrusel();
}

function cancelarArrastreCarrusel(evento) {
    if (!punteroCarruselActivo || (evento && evento.pointerId !== punteroCarruselId)) {
        return;
    }

    limpiarEstadoArrastreCarrusel();
    arrastreSuperoUmbral = false;
    punteroTarjetaActivo = null;
}

function abandonarArrastreCarrusel(evento) {
    if (!punteroCarruselCapturado) {
        cancelarArrastreCarrusel(evento);
    }
}

// Rueda/trackpad: solo intercepta gestos realmente horizontales.
function normalizarDeltaRueda(valor, evento) {
    if (evento.deltaMode === WheelEvent.DOM_DELTA_LINE) {
        return valor * 16;
    }

    if (evento.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
        return valor * viewportCarrusel.clientWidth;
    }

    return valor;
}

function manejarRuedaCarrusel(evento) {
    const deltaX = normalizarDeltaRueda(evento.deltaX, evento);
    const deltaY = normalizarDeltaRueda(evento.deltaY, evento);
    const desplazamientoX = Math.abs(deltaX);
    const desplazamientoY = Math.abs(deltaY);
    const gestoHorizontal = desplazamientoX > UMBRAL_GESTO_RUEDA &&
        desplazamientoX > desplazamientoY * RATIO_GESTO_HORIZONTAL_RUEDA;
    const gestoShiftHorizontal = evento.shiftKey &&
        desplazamientoY > UMBRAL_GESTO_RUEDA &&
        desplazamientoY > desplazamientoX * RATIO_GESTO_HORIZONTAL_RUEDA;

    if (!gestoHorizontal && !gestoShiftHorizontal) {
        return;
    }

    const scrollMaximo = obtenerScrollMaximoCarrusel();

    if (scrollMaximo <= TOLERANCIA_LIMITE_CARRUSEL) {
        return;
    }

    const deltaCarrusel = gestoHorizontal ? deltaX : deltaY;
    const scrollActual = limitarScrollCarrusel(viewportCarrusel.scrollLeft);
    const scrollSiguiente = limitarScrollCarrusel(
        scrollActual + deltaCarrusel * FACTOR_DESPLAZAMIENTO_RUEDA
    );
    const puedeMoverse = Math.abs(scrollSiguiente - scrollActual) > 0.5;

    evento.preventDefault();

    if (!puedeMoverse) {
        viewportCarrusel.scrollLeft = scrollSiguiente;
        actualizarEstadoControlesCarrusel();
        return;
    }

    bloquearClickTemporalmente();
    viewportCarrusel.scrollLeft = scrollSiguiente;
    actualizarEstadoControlesCarrusel();
}

function manejarScrollCarrusel() {
    if (frameActualizacionCarrusel !== null) {
        return;
    }

    frameActualizacionCarrusel = requestAnimationFrame(() => {
        frameActualizacionCarrusel = null;
        actualizarEstadoControlesCarrusel();
    });
}

function recalcularCarrusel() {
    clearTimeout(temporizadorResizeCarrusel);
    temporizadorResizeCarrusel = setTimeout(() => {
        corregirScrollCarrusel();
        actualizarEstadoControlesCarrusel();
    }, 120);
}

function actualizarContadores(listaProyectos) {
    if (!totalProyectos) {
        return;
    }

    totalProyectos.textContent = listaProyectos.length;
}

// Imagenes seguras: si la ruta falla, se cambia una sola vez al fallback.
function asignarImagenConFallback(imagen, src, textoAlternativo) {
    imagen.alt = obtenerTexto(textoAlternativo, "Imagen del proyecto");
    imagen.referrerPolicy = "no-referrer";
    imagen.onerror = () => {
        imagen.onerror = null;
        imagen.src = IMAGEN_POR_DEFECTO;
    };
    imagen.src = src || IMAGEN_POR_DEFECTO;
}

// Renderizado de tarjetas del carrusel.
function prepararImagen(src, titulo) {
    const imagen = document.createElement("img");
    imagen.loading = "lazy";
    imagen.decoding = "async";
    asignarImagenConFallback(imagen, src, `Imagen del proyecto ${titulo}`);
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
    tarjeta.setAttribute("aria-haspopup", "dialog");
    tarjeta.setAttribute("aria-controls", "project-modal");

    const imagen = prepararImagen(proyecto.foto, proyecto.titulo);

    const contenido = document.createElement("div");
    contenido.classList.add("contenido-proyecto");

    const meta = document.createElement("div");
    meta.classList.add("meta-proyecto");

    const centro = document.createElement("span");
    centro.classList.add("centro-proyecto");
    centro.textContent = proyecto.centro;
    centro.title = proyecto.centro;

    const curso = document.createElement("span");
    curso.classList.add("curso-proyecto");
    curso.textContent = proyecto.curso;
    curso.title = proyecto.curso;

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
    reiniciarCarrusel();
    contenedorProyectos.classList.remove(CLASE_PISTA_MENSAJE);

    const fragmento = document.createDocumentFragment();

    listaProyectos.forEach((proyecto, indice) => {
        fragmento.appendChild(crearTarjetaProyecto(proyecto, indice));
    });

    contenedorProyectos.replaceChildren(fragmento);
    requestAnimationFrame(actualizarEstadoControlesCarrusel);
}

function obtenerTarjetaDesdeEvento(evento) {
    const objetivo = evento.target instanceof Element ? evento.target : null;
    const tarjeta = objetivo?.closest(".tarjeta-proyecto");
    return tarjeta && contenedorProyectos.contains(tarjeta) ? tarjeta : null;
}

function obtenerProyectoDesdeTarjeta(tarjeta) {
    const indiceProyecto = Number(tarjeta.dataset.proyectoIndice);
    const indiceValido = Number.isInteger(indiceProyecto) &&
        indiceProyecto >= 0 &&
        indiceProyecto < proyectosVisibles.length;

    return indiceValido ? proyectosVisibles[indiceProyecto] : null;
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

// Gestion de tarjetas: evita abrir el modal cuando el usuario solo estaba arrastrando.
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
        if (movido) {
            bloquearClickTarjetaTemporalmente();
        }

        return;
    }

    if (obtenerTarjetaDesdeEvento(evento) !== tarjeta) {
        return;
    }

    bloquearClickTarjetaTemporalmente();
    activarTarjetaProyecto(tarjeta);
}

function cancelarPunteroTarjeta(evento) {
    if (!punteroTarjetaActivo || (evento && punteroTarjetaActivo.id !== evento.pointerId)) {
        return;
    }

    if (punteroTarjetaActivo.movido) {
        bloquearClickTarjetaTemporalmente();
    }

    punteroTarjetaActivo = null;
}

function prefiereMovimientoReducido() {
    if (!window.matchMedia) {
        return false;
    }

    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function animarTarjetaApertura(tarjeta) {
    if (!(tarjeta instanceof HTMLElement) || prefiereMovimientoReducido()) {
        return;
    }

    clearTimeout(temporizadorFeedbackTarjeta);
    tarjetaFeedbackActual?.classList.remove("is-opening");
    tarjetaFeedbackActual = tarjeta;
    tarjeta.classList.add("is-opening");

    temporizadorFeedbackTarjeta = setTimeout(() => {
        tarjeta.classList.remove("is-opening");
        tarjetaFeedbackActual = null;
    }, DURACION_FEEDBACK_TARJETA);
}

// El enlace del modal se muestra solo si el proyecto trae una URL http/https valida.
function actualizarEnlaceModal(urlProyecto) {
    if (!modalEnlace) {
        return;
    }

    if (urlProyecto) {
        modalEnlace.href = urlProyecto;
        modalEnlace.textContent = "Ir al proyecto";
        modalEnlace.title = "Abrir proyecto en una nueva pesta\u00f1a";
        modalEnlace.hidden = false;
        modalEnlace.classList.remove(CLASE_ENLACE_OCULTO);
        modalEnlace.removeAttribute("aria-disabled");
        modalEnlace.setAttribute("target", "_blank");
        modalEnlace.setAttribute("rel", "noopener noreferrer");
        return;
    }

    modalEnlace.removeAttribute("href");
    modalEnlace.removeAttribute("target");
    modalEnlace.removeAttribute("rel");
    modalEnlace.removeAttribute("title");
    modalEnlace.setAttribute("aria-disabled", "true");
    modalEnlace.hidden = true;
    modalEnlace.classList.add(CLASE_ENLACE_OCULTO);
}

function actualizarFondoModal(modalAbierto) {
    elementosFondoModal.forEach((elemento) => {
        if ("inert" in elemento) {
            elemento.inert = modalAbierto;
        }

        if (modalAbierto) {
            elemento.setAttribute("aria-hidden", "true");
        } else {
            elemento.removeAttribute("aria-hidden");
        }
    });
}

// Modal de detalle: reutiliza la misma estructura HTML para cualquier proyecto.
function abrirModal(proyecto, elementoActivador = document.activeElement) {
    if (!modalProyecto || !modalFoto || !modalTitulo || !modalDescripcion || !modalCentro || !modalCurso || !modalEnlace) {
        return;
    }

    clearTimeout(temporizadorCierreModal);
    modalCerrandose = false;
    modalProyecto.classList.remove("is-closing");

    if (elementoActivador instanceof HTMLElement) {
        ultimoElementoConFoco = elementoActivador;
        animarTarjetaApertura(elementoActivador);
    }

    asignarImagenConFallback(modalFoto, proyecto.foto, `Imagen del proyecto ${proyecto.titulo}`);
    modalTitulo.textContent = proyecto.titulo;
    modalDescripcion.textContent = proyecto.descripcion_larga;
    modalCentro.textContent = proyecto.centro;
    modalCurso.textContent = proyecto.curso;
    actualizarEnlaceModal(proyecto.url);

    modalProyecto.classList.add("is-open");
    modalProyecto.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-abierto");
    if (botonCerrarModalPrincipal instanceof HTMLElement) {
        botonCerrarModalPrincipal.focus();
    }
    actualizarFondoModal(true);
}

// Cierre animado del modal y devolucion del foco a la tarjeta activadora.
function cerrarModal() {
    if (!modalProyecto.classList.contains("is-open") || modalCerrandose) {
        return;
    }

    modalCerrandose = true;
    modalProyecto.classList.add("is-closing");

    const finalizarCierre = () => {
        clearTimeout(temporizadorCierreModal);
        modalProyecto.classList.remove("is-open", "is-closing");
        modalProyecto.setAttribute("aria-hidden", "true");
        document.body.classList.remove("modal-abierto");
        actualizarFondoModal(false);
        modalCerrandose = false;

        if (ultimoElementoConFoco && document.contains(ultimoElementoConFoco)) {
            ultimoElementoConFoco.focus();
        }

        ultimoElementoConFoco = null;
    };

    if (prefiereMovimientoReducido()) {
        finalizarCierre();
        return;
    }

    const contenidoModal = modalProyecto.querySelector(".project-modal__content");

    temporizadorCierreModal = setTimeout(finalizarCierre, DURACION_CIERRE_MODAL);

    if (contenidoModal) {
        const manejarFinTransicion = (evento) => {
            if (evento.target === contenidoModal && evento.propertyName === "transform") {
                contenidoModal.removeEventListener("transitionend", manejarFinTransicion);

                if (modalCerrandose) {
                    finalizarCierre();
                }
            }
        };

        contenidoModal.addEventListener("transitionend", manejarFinTransicion);
    }
}

// Carga remota con limite de tiempo para evitar que la interfaz quede esperando.
async function cargarProyectos() {
    if (cargaEnCurso) {
        return;
    }

    cargaEnCurso = true;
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
        const listaProyectos = obtenerListaProyectos(datos);

        if (!listaProyectos) {
            throw new Error("El JSON recibido no es una lista de proyectos.");
        }

        const proyectosNormalizados = listaProyectos.map((proyecto) => normalizarProyecto(proyecto));
        actualizarContadores(proyectosNormalizados);
        mostrarProyectos(proyectosNormalizados);
    } catch (error) {
        registrarIncidenciaDesarrollo("Error al cargar proyectos.", error);
        actualizarContadores([]);
        const mensajeError = error.name === "AbortError" ?
            "La carga est\u00e1 tardando demasiado. Int\u00e9ntalo de nuevo." :
            "No se han podido cargar los proyectos. Int\u00e9ntalo m\u00e1s tarde.";

        mostrarMensaje(mensajeError, "error", false, {
            texto: "Reintentar",
            manejador: cargarProyectos
        });
    } finally {
        cargaEnCurso = false;
        clearTimeout(temporizadorCarga);
        contenedorProyectos.setAttribute("aria-busy", "false");
    }
}

// Registro centralizado de eventos: mantiene la interfaz sincronizada despues de validar el DOM.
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
        registrarIncidenciaDesarrollo("Faltan elementos esenciales del DOM. Revisa index.html.");
        return false;
    }

    botonAnteriorCarrusel.addEventListener("click", anteriorProyecto);
    botonSiguienteCarrusel.addEventListener("click", siguienteProyecto);

    viewportCarrusel.addEventListener("pointerdown", iniciarArrastreCarrusel);
    viewportCarrusel.addEventListener("pointermove", moverArrastreCarrusel);
    viewportCarrusel.addEventListener("pointerup", terminarArrastreCarrusel);
    viewportCarrusel.addEventListener("pointercancel", cancelarArrastreCarrusel);
    viewportCarrusel.addEventListener("pointerleave", abandonarArrastreCarrusel);
    viewportCarrusel.addEventListener("lostpointercapture", cancelarArrastreCarrusel);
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

        if (evento.key === "Home") {
            evento.preventDefault();
            viewportCarrusel.scrollTo({ left: 0, behavior: prefiereMovimientoReducido() ? "auto" : "smooth" });
        }

        if (evento.key === "End") {
            evento.preventDefault();
            viewportCarrusel.scrollTo({
                left: obtenerScrollMaximoCarrusel(),
                behavior: prefiereMovimientoReducido() ? "auto" : "smooth"
            });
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
        if (!modalProyecto.classList.contains("is-open") || modalProyecto.classList.contains("is-closing")) {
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

// Arranque: primero pinta el tema para evitar parpadeos y luego pide los datos.
aplicarTema(obtenerTemaGuardado());

if (registrarEventos()) {
    cargarProyectos();
}
