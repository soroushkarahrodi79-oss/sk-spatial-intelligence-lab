# Registro de licencias y procedencia

## Linaje de los experimentos originales

El piloto congelado está en `soroushkarahrodi79-oss/mva-isovistas-research`, commit `3764c6d61f867acc1dccf9dfa6e8fd45a52057f6`. [`references/lineage.json`](references/lineage.json) conserva hashes de reglas, plan, resultado JSON, scripts de Step 0, fuente 2A, geometría de edificios, archivo de validación de observadores y referencia de resultados 2A. Step 0 mantiene el resultado **MIXED** y `n_links = 106`; el origen de los 117 del informe sigue sin verificar. No se volvió a ejecutar Step 0 porque los términos de reutilización de la capa EMT siguen sin resolverse.

El paquete P1 no copia el código Python original. Implementa de forma independiente su método de intersección rayo-segmento, cita su SHA-256 y compara nueve medias de rayo y fracciones de horizonte publicadas en 2A. No lee ni copia `observer_validation.csv`, el GeoJSON EMT en caché, OSM, ortofotos ni archivos del modelo municipal 3D.

## Huellas 2D de edificios

- Fuente indicada por el proyecto original 2A: Ayuntamiento de Madrid, huellas de edificios derivadas de restitución de cubiertas, tabla `edificios_lavapies`, EPSG:25830.
- Archivo original: `step0/phase2a/src/phase1b/phase1a_input/inputs/buildings_25830.gpkg` en el commit `3764c6d61f867acc1dccf9dfa6e8fd45a52057f6`.
- SHA-256: `37c28d75ddee779831381787264f076a50021a257fa56f7b0d0b900b60147ea4`.
- La documentación original de 2A indica que la descarga de la fuente fue en julio de 2026, pero no conserva el identificador de la capa fuente ni su fecha de última actualización. El contenedor GeoPackage registra aparte `gpkg_contents.last_change = 2026-11-06T21:31:03.146Z`; es la marca temporal del contenedor, no evidencia de que la geometría fuente se actualizara ese día. El paquete no incluye la geometría; los diagnósticos conservan hash, marca temporal del contenedor y atribución.
- Las [condiciones generales de reutilización del Ayuntamiento](https://datos.madrid.es/pages/condiciones-generales-ayuntamiento-de-madrid) permiten copiar, adaptar y combinar datos para fines comerciales y no comerciales, con atribución de la fuente, conservación de metadatos aplicables, prohibición de distorsionar los datos y de sugerir respaldo municipal. Exigen mencionar la última actualización cuando esta figure en el documento original. El registro disponible no permite establecer la versión exacta ni la fecha de la capa, así que el paquete deja constancia del vacío y no inventa esos datos. Atribución utilizada: **Origen de los datos: Ayuntamiento de Madrid; huellas de edificio derivadas de restitución de cubiertas, descarga registrada en julio de 2026 por el experimento original; fecha exacta de actualización de la capa no conservada. Transformación geométrica y métricas direccionales propias.**

Este diagnóstico derivado y acotado se conserva con esa atribución y el hash de la fuente. Se excluye el archivo bruto de huellas. No se afirma que la geometría municipal represente los obstáculos actuales a nivel de calle.

## Código original, repositorios y nuevo código

El repositorio original MVA no tiene archivo `LICENSE` en el commit fijado. El código original no se copió en este paquete; su método y hash se citan como procedencia. La licencia de SK Spatial Intelligence Lab (MIT para código, CC BY 4.0 para texto original, véase [`LICENSING.md`](../../LICENSING.md)) se aplica a este paquete a partir de su adopción, salvo las exclusiones de `LICENSING.md` (p. ej. `references/` y `outputs/`); no se extiende a datos de terceros ni a `mva-isovistas-research`. La visibilidad del repositorio no implica por sí sola una licencia de código o resultados.

No se añadió ninguna dependencia de software. El motor y el lector GeoPackage usan APIs incorporadas en Node; el requisito de ejecución para el formato SQLite es Node 22.13+. La [historia oficial de la API SQLite de Node](https://nodejs.org/download/release/v22.13.0/docs/api/sqlite.html) indica que desde 22.13 ya no requiere la bandera experimental de CLI, aunque sigue en fase experimental. El lector es un adaptador pequeño y reemplazable; el motor de rayos/sectores es independiente de SQLite.
