# Mejoras futuras del portal

Este documento recoge ideas para mejorar el portal de proyectos en futuras versiones.

## 1. Mejoras de funcionalidad

- Anadir un buscador de proyectos por titulo o descripcion.
- Crear filtros por curso.
- Crear filtros por centro.
- Ordenar proyectos por fecha, curso o centro.
- Anadir proyectos destacados.
- Crear una pagina individual para cada proyecto.
- Anadir etiquetas o tecnologias usadas en cada proyecto.
- Anadir un boton para copiar el enlace del proyecto.

## 2. Mejoras de diseno

- Revisar las animaciones del carrusel con usuarios reales.
- Mejorar la portada con una imagen propia del centro o del proyecto.
- Anadir iconos para representar cursos y centros.
- Crear una version mas editorial para proyectos destacados.

## 3. Mejoras de base de datos

- Anadir un campo `fecha`.
- Anadir un campo `autor`.
- Anadir un campo `tecnologias`.
- Anadir un campo `estado`, por ejemplo: publicado, borrador u oculto.
- Anadir un campo `destacado`.
- Normalizar los centros en otra hoja de Google Sheets si la lista crece.
- Usar validaciones de datos en Google Sheets para evitar errores al escribir.

## 4. Mejoras de administracion

- Usar AppSheet como panel de administracion.
- Crear un formulario para anadir proyectos.
- Crear permisos para administradores.
- Automatizar la subida de proyectos.
- Crear una guia para que otros profesores o alumnos puedan anadir contenido.

## 5. Mejoras de seguridad

- No guardar credenciales en archivos del proyecto.
- Validar mejor los datos recibidos desde Apps Script.
- Evitar enlaces externos no seguros.
- Controlar los permisos del despliegue de Apps Script.
- No exponer datos privados en Google Sheets.
- Revisar que las carpetas de Drive enlazadas tengan los permisos correctos.

## 6. Mejoras de rendimiento

- Optimizar imagenes para que pesen menos.
- Usar carga diferida de imagenes.
- Reducir CSS o JavaScript que no sea necesario.
- Evitar peticiones repetidas a Apps Script.
- Anadir una cache simple para no pedir los datos constantemente.

## 7. Mejoras para la presentacion

- Anadir una seccion explicando la arquitectura del proyecto.
- Anadir un pequeno diagrama del funcionamiento.
- Incluir capturas de Google Sheets.
- Explicar el flujo de datos paso a paso.
- Anadir ejemplos de proyectos reales.
- Preparar una diapositiva con las tecnologias utilizadas.

## 8. Mejoras avanzadas

- Migrar a una base de datos real como MySQL o Firebase.
- Crear un backend propio.
- Anadir login.
- Anadir roles de usuario.
- Anadir estadisticas de visitas.
- Crear un panel de analitica.
- Permitir comentarios o valoraciones en los proyectos.

## 9. Prioridad de mejoras

Para entender mejor que mejoras hacer primero, se pueden organizar en tres fases.

### Corto plazo

Primero convendria anadir mejoras sencillas que aporten valor rapidamente. Las mas importantes serian un buscador de proyectos, filtros por curso y optimizacion de imagenes.

Estas mejoras son utiles porque hacen que la pagina sea mas facil de usar cuando haya muchos proyectos. Ademas, no obligan a cambiar toda la estructura del portal.

Tambien seria interesante anadir un campo de fecha en Google Sheets para saber cuando se publico cada proyecto.

### Medio plazo

Despues se podrian anadir mejoras que requieren algo mas de trabajo, como proyectos destacados, un campo de tecnologias usadas o un formulario para anadir proyectos.

Estas mejoras ayudarian a organizar mejor la informacion y facilitarian la administracion del portal.

Otra opcion seria usar AppSheet como panel de administracion, para que sea mas comodo gestionar los proyectos sin editar directamente la hoja de calculo.

### Largo plazo

Por ultimo quedarian las mejoras mas avanzadas, como anadir login de usuarios, crear roles de administracion, usar una base de datos real o crear un panel de analitica.

Estas mejoras no son necesarias para la primera version, pero podrian ser utiles si el portal crece mucho o si se quiere convertir en una plataforma mas completa.

En resumen, lo mas recomendable seria empezar por el buscador, los filtros por curso y la optimizacion de imagenes. Son mejoras faciles de explicar, utiles para el usuario y realistas para una siguiente version.

## 10. Conclusion

Estas mejoras permitirian convertir el portal en una herramienta mas completa, profesional y escalable.

La primera version ya permite mostrar proyectos desde Google Sheets, pero en el futuro se podria mejorar la busqueda, la administracion, la seguridad y el rendimiento.
