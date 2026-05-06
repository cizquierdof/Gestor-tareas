# Planificador Kanban

Planificador de tareas tipo Kanban, autónomo, sin dependencias ni servidor.
Los datos se guardan en `localStorage` del navegador.

## Estructura

```
planificador-proyecto/
├── index.html      Marcado: cabecera, tablero, modales
├── styles.css      Estilos (tema claro/oscuro vía variables CSS)
├── app.js          Lógica: estado, renderizado, eventos, editor enriquecido
├── README.md       Este archivo
└── .gitignore      Archivos ignorados por git
```

## Funcionalidades

- **Tablero Kanban** con tres columnas (Por hacer / En curso / Hecho) y arrastrar y soltar.
- **Tareas** con título, descripción enriquecida (negrita, listas, código, enlaces, color…), prioridad, fecha de vencimiento, etiquetas y subtareas.
- **Subtareas** con sus propios título, descripción enriquecida y vencimiento (mini-tareas).
- **Historial completo** de tareas terminadas: nunca se pierden, son consultables y restaurables.
- **Avisos** visuales y notificaciones del navegador para vencimientos.
- **Búsqueda y filtros** por texto, prioridad y etiqueta.
- **Exportar / Importar** en JSON para backup o trasladar datos.
- **Tema claro / oscuro** persistente.

## Atajos de teclado

| Atajo                  | Acción                       |
|------------------------|------------------------------|
| `Ctrl + +`             | Nueva tarea                  |
| `Ctrl + K`             | Enfocar la barra de búsqueda |
| `Ctrl + Enter`         | Guardar (con el modal abierto) |
| `Esc`                  | Cerrar modal                 |

## Cómo ejecutarlo

### Opción 1 — Doble clic
Abre `index.html` directamente en el navegador. Funciona tal cual al ser todo estático.

### Opción 2 — Servidor local (recomendado durante el desarrollo)
Algunas funciones (notificaciones del navegador) son más estables servidas por HTTP que abiertas como `file://`.

Con Python:
```bash
python -m http.server 8000
# luego abre http://localhost:8000
```

Con Node:
```bash
npx serve .
```

## Cómo iterarlo

1. Abre el proyecto en tu editor (VS Code, Sublime, etc).
2. Edita `index.html` / `styles.css` / `app.js`.
3. Recarga el navegador con `F5` para ver los cambios.

Sugerencias de organización dentro de `app.js` cuando crezca:
- Estado y persistencia (`loadState`, `saveState`, `state`).
- Utilidades (`uid`, `escapeHtml`, `daysBetween`…).
- Renderizado del tablero (`render`, `renderCard`, `attachBoardEvents`).
- Modales de tarea / subtarea / historial.
- Editor enriquecido (`setupRichText`).
- Notificaciones y avisos de vencimiento.
- Inicialización y bindings (final del archivo).

Cuando una sección supere ~150 líneas o se sienta ajena al resto, considera moverla a su propio archivo y cargarla con `<script src="modulo.js"></script>` antes de `app.js` (los módulos ES con `import/export` requieren servidor HTTP).

## Backups

- En la app, pulsa **⬇ Exportar** para descargar `planificador-backup-YYYY-MM-DD.json`.
- Guárdalo en otra carpeta o servicio (Drive, Dropbox, etc).
- Para restaurar, pulsa **⬆ Importar** y selecciona el JSON.

## Versionado con git

Este proyecto está pensado para iterarse con git en local:

```bash
cd planificador-proyecto
git init
git add .
git commit -m "Versión inicial"

# después de cambios:
git add -A
git commit -m "Añade vista de calendario"
```

`localStorage` no es parte del repositorio: tus tareas viven solo en el navegador.

## Limitaciones conocidas

- `document.execCommand` (motor del editor enriquecido) está marcado como obsoleto pero todos los navegadores lo siguen soportando. Si en el futuro se rompe, conviene migrar a [Lexical](https://lexical.dev) o [TipTap](https://tiptap.dev).
- Los datos están solo en el navegador donde abres el archivo. Para sincronizar entre dispositivos, exporta/importa manualmente o más adelante añade backend.
- Las notificaciones del navegador requieren tener la pestaña abierta y haber concedido permiso.

## Ideas para el futuro

- Vista de calendario.
- Tareas recurrentes.
- Subtareas anidadas a más niveles.
- Plantillas de tareas.
- Sincronización con un archivo en disco vía File System Access API (Chrome/Edge).
- PWA instalable con icono propio y modo offline.
