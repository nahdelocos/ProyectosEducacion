# Funcionalidades del portal de proyectos

## 1. Introduccion del proyecto

Este proyecto es una pagina web tipo portal para mostrar proyectos relacionados con Educacion Navarra.

El objetivo principal es tener una web sencilla, visual y facil de mantener, donde los proyectos se puedan consultar desde un carrusel de tarjetas. La informacion no esta escrita a mano en el HTML, sino que se carga desde una hoja de Google Sheets.

Esto permite actualizar los proyectos desde la hoja de calculo sin tener que modificar directamente el codigo de la pagina.

## 2. Tecnologias utilizadas

- **HTML**: se usa para crear la estructura de la pagina.
- **CSS**: se usa para el diseno visual, la version responsive y los temas claro y oscuro.
- **JavaScript**: se encarga de cargar los datos, crear las tarjetas, abrir el modal y controlar los errores.
- **Google Sheets**: funciona como una base de datos sencilla donde se guardan los proyectos.
- **Apps Script**: actua como intermediario entre Google Sheets y la pagina web.
- **JSON**: es el formato en el que Apps Script envia los datos a JavaScript.
- **Carrusel propio con scroll nativo**: usa el desplazamiento horizontal del navegador, flechas y gestos tactiles.

## 3. Funcionamiento general

El flujo general del proyecto es:

```text
Google Sheets -> Apps Script -> JSON -> JavaScript -> Carrusel de proyectos
```

1. Los proyectos se guardan en Google Sheets.
2. Apps Script lee la hoja de calculo.
3. Apps Script devuelve los datos en formato JSON.
4. JavaScript recibe esos datos usando `fetch`.
5. JavaScript crea las tarjetas de proyectos.
6. El carrusel propio muestra las tarjetas en una fila horizontal.

## 4. Base de datos en Google Sheets

Google Sheets se usa como una base de datos sencilla. Cada fila representa un proyecto y cada columna representa un campo.

Campos usados actualmente:

- **id**: identificador del proyecto.
- **titulo**: nombre del proyecto.
- **centro**: centro educativo donde se ha realizado el proyecto.
- **descripcion_larga**: texto completo que aparece en el modal de detalle.
- **foto**: ruta o URL de la imagen del proyecto.
- **curso**: curso al que pertenece el proyecto.
- **url**: enlace externo asociado al proyecto, por ejemplo una carpeta de Drive.

## 5. Carga dinamica de proyectos

JavaScript carga los proyectos desde Apps Script usando `fetch`.

Cuando la pagina se abre, se hace una peticion a la URL de Apps Script. Si la respuesta es correcta, los datos se convierten en objetos JavaScript y se usan para generar el carrusel.

Esto evita tener que escribir las tarjetas manualmente en `index.html`.

## 6. Carrusel de proyectos

Los proyectos se muestran en un carrusel horizontal creado con JavaScript propio y scroll nativo del navegador.

El carrusel permite:

- Desplazarse entre proyectos con flechas.
- Moverse con gesto tactil en movil.
- Avanzar con el desplazamiento horizontal del panel tactil de un portatil.
- Volver al inicio o al final usando las flechas cuando se alcanza un extremo.
- Ver varias tarjetas a la vez en pantallas grandes.
- Adaptarse a movil, tablet y ordenador.

## 7. Tarjetas de proyectos

Cada proyecto se muestra como una tarjeta dentro del carrusel.

Cada tarjeta incluye:

- Imagen del proyecto.
- Titulo.
- Centro educativo.
- Curso.

La tarjeta tiene una capa oscura con degradado para que el texto se pueda leer bien sobre la imagen.

## 8. Modal de detalle

Al hacer clic en una tarjeta se abre una ventana modal con mas informacion.

El modal muestra:

- Imagen del proyecto.
- Titulo.
- Centro educativo.
- Descripcion larga.
- Curso.
- Boton para abrir el enlace externo si existe.
- Boton para cerrar el modal.

El modal se puede cerrar de tres formas:

- Pulsando el boton de cerrar.
- Haciendo clic fuera de la ventana.
- Pulsando la tecla `Escape`.

## 9. Enlace externo

Cada proyecto puede tener una URL externa.

Si existe, el modal muestra un boton para abrir ese recurso en una nueva pestana. El enlace se abre con buenas practicas de seguridad:

```html
target="_blank"
rel="noopener noreferrer"
```

Si el proyecto no tiene URL, el boton no se muestra.

## 10. Contador de proyectos

La pagina calcula automaticamente:

- Total de proyectos.
- Total de centros.
- Total de cursos.

Estos datos no estan escritos a mano. Se calculan a partir del JSON recibido desde Google Sheets.

## 11. Estado de carga

Mientras se reciben los datos desde Apps Script, la pagina muestra un mensaje de carga y una barra animada.

Esto ayuda a que el usuario entienda que la pagina esta esperando la respuesta del servidor.

## 12. Control de errores

La pagina tiene varios controles para evitar fallos:

- Si falla la conexion con Apps Script, se muestra un mensaje de error.
- Si falta una imagen, se usa una imagen por defecto.
- Si una imagen no carga correctamente, se cambia automaticamente por la imagen por defecto.
- Si falta centro, se muestra `Centro no indicado`.
- Si falta `descripcion_larga`, se muestra `Sin descripcion disponible`.
- Si falta curso, se muestra `Curso no indicado`.
- Si falta URL, no se muestra el boton externo.

## 13. Imagen por defecto

La imagen por defecto se encuentra en:

```text
img/proyecto-default.jpg
```

Se usa cuando:

- El campo `foto` esta vacio.
- La ruta de la imagen no existe.
- La imagen falla al cargar.

Esto evita que las tarjetas o el modal queden rotos visualmente.

## 14. Diseno responsive

La pagina esta adaptada para distintos tamanos de pantalla.

En ordenador se muestran varias tarjetas del carrusel. En tablet y movil se ajusta el numero de tarjetas visibles para que la lectura sea comoda.

El modal tambien se adapta para verse correctamente en pantallas pequenas.

## 15. Resumen final

Este portal es util porque permite mostrar proyectos educativos de forma visual y ordenada. La informacion se gestiona desde Google Sheets, por lo que es facil actualizar el contenido sin tocar el codigo.

La web es sencilla de mantener, tiene un diseno moderno y permite explicar claramente el flujo entre base de datos, API y frontend.
