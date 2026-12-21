# Event Sessions · tienda de inscripciones

Sitio público de la ticketera de Event Sessions (GitHub Pages → sessions.fonzievents.com).

- `index.html`: tienda. `orden.html`: estado de la compra. `consola.html`: consola con clave para cargar los links de Meet.
- `config.js`: única configuración, la URL del API (Apps Script, termina en `/exec`).
- `motor/Codigo.gs`: código de la planilla (se pega en Extensiones → Apps Script). No se usa desde el sitio.
- Vista de ejemplo sin planilla: `index.html?demo=1`.

No tocar `CNAME` ni `config.js` al subir cambios.
