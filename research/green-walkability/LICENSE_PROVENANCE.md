# Registro de licencias y procedencia

## PNOA-LiDAR, 3ª cobertura (CNIG / IGN)

- **Producto:** nube de puntos LiDAR, 3ª cobertura. Identificador `LiDAR-PNOA-cob3`, fecha de producto `2022-2025`, según la tabla de productos oficial en [scne.es](http://www.scne.es/tablaProductos.php).
- **Teselas usadas:** 440-4475, 441-4474 y 441-4475, hoja H30, EPSG:25830. SHA-256 en [`references/lineage.json`](references/lineage.json).
- **Captura efectiva en el área piloto:** 17 y 18 de marzo de 2024, en dos pasadas. La contribucion de cada fecha a la mascara no se ha cuantificado: el registro por bloque no cruza fecha y clase. La fecha `2022-2025` es la del producto en la tabla oficial, no la del vuelo; ambas se declaran por separado en la lámina y en el linaje.
- **Marco legal:** el uso de los productos de información geográfica del IGN definidos en el ámbito de la Orden FOM/2807/2015 conlleva la aceptación de una licencia CC-BY 4.0. El documento de condiciones del IGN fija, para obra derivada, la expresión «Obra derivada de \<identificador del producto\> \<fecha\> CC-BY 4.0 \<atribución de productores\>», y admite la dirección web como atribución de productores.

**Atribución obligatoria utilizada, en la lámina y en este paquete:**

> **Obra derivada de LiDAR-PNOA-cob3 2022-2025 CC-BY 4.0 scne.es**

La licencia exige que la mención se muestre visible junto a los datos y a pie de mapa. La lámina la lleva bajo el mapa y repetida en el bloque de fuentes.

Fuentes consultadas y comprobadas el 20 de diciembre de 2026: el documento de condiciones de licencia del IGN en [`Condiciones_licenciaUso_IGN.pdf`](https://www.ign.es/resources/licencia/Condiciones_licenciaUso_IGN.pdf) (HTTP 200), la tabla de productos en [scne.es](http://www.scne.es/tablaProductos.php) (HTTP 200) y el [aviso legal del Centro de Descargas del CNIG](https://centrodedescargas.cnig.es/CentroDescargas/aviso-legal) (HTTP 200). La URL `scne.es/licencia.html` devuelve 404 y no se cita.

Las teselas no se incorporan al repositorio. Son 240 MB de dato bruto y su reutilización está cubierta por la licencia del CNIG, no por la de este repositorio.

## Red peatonal (OpenStreetMap)

- **Origen:** trayectorias peatonales explícitas de OpenStreetMap, extracción local del 20 de diciembre de 2026, congelada en Gate 2A.1 con 1 012 tramos.
- **Licencia de los datos:** ODbL 1.0.
- **Atribución obligatoria:** © OpenStreetMap contributors, ODbL 1.0. La lámina la lleva a pie de mapa.

La geometría de la red **no se incorpora al repositorio**: se registra su SHA-256 en el linaje. La lámina es una obra producida a partir de esos datos y lleva su atribución; no redistribuye la base de datos.

## Referencia manual sobre ortofotografía de 2025

150 puntos fotointerpretados en tres parcelas, 142 de ellos inequívocos. La ortofotografía de base es de 2025. El archivo no se incorpora; se registra su SHA-256.

La interpretación es trabajo propio y queda bajo la licencia de este repositorio. La ortofotografía subyacente conserva los términos de su fuente, que el registro de este estudio no documenta con precisión: esa laguna se declara y no se rellena por conjetura.

## Método descartado en Gate 2B.1 (TerraLab)

La segmentación automática de TerraLab se ejecutó sobre la ortofotografía de Madrid 2025 (capa WMS `ORTO_2025_10_20` del Ayuntamiento de Madrid). El campo de metadatos de esa capa indica «Fuente no verificada» y **no se verificó licencia ni condición de reutilización**, de modo que no se redistribuye ningún recorte ni derivado de esa imagen. El motor es un servicio de terceros con modelos propios cuyo identificador y versión no se revelan; no hay pesos que incorporar ni que excluir. Su salida (`canopy_terralab_2b.gpkg`) queda fuera del paquete. La decisión está en [`DECISIONS.md`](DECISIONS.md).

## Modelos descartados en Gate 2C.1

DeepForest y SAM 3 se evaluaron y la línea se cerró con NO-GO. **Los pesos de ambos modelos no se incorporan.** El código de la evaluación sí, en [`src/gate2c1/`](src/gate2c1/), como registro del método descartado. Las condiciones de uso de los pesos de SAM 3 se verificaron antes de ejecutar la evaluación, como exigía el enunciado de la puerta; sus términos son los de su proveedor y no los de este repositorio.

## Licencias de este paquete

El código original es MIT y el texto original CC BY 4.0, conforme a [`LICENSING.md`](../../LICENSING.md), con las exclusiones que ese archivo establece. Esa licencia **no se extiende** a los datos de terceros descritos arriba: PNOA-LiDAR conserva los términos del CNIG, la red peatonal los de ODbL y la ortofotografía los de su fuente.

Los valores derivados que aparecen en [`results/`](results/) y en la lámina proceden de datos abiertos de terceros: el análisis es original, el dato subyacente mantiene la atribución de su fuente.

## Revisión previa a la publicación (20 de diciembre de 2026)

Se revisaron los 50 archivos del cambio antes de publicar la rama.

- **Credenciales y tokens:** ninguno. La búsqueda de claves de API, tokens de acceso, contraseñas, cabeceras de autorización y cabeceras de clave privada no encontró coincidencias.
- **Datos personales:** ninguno. La única coincidencia con un patrón de correo electrónico estaba dentro del flujo comprimido de fuentes del PDF (`0F@a.gp`) y es ruido binario, no una dirección.
- **Rutas con el nombre de usuario:** los manifiestos (`references/lineage.json` y `results/verificacion_integridad.json`) usan ahora rutas relativas al directorio personal (`~/`), que `verify_integrity.py` resuelve. **Los scripts de `src/` conservan sus rutas absolutas**, por decisión expresa de no alterarlos: el código registrado debe ser el que produjo los resultados y sus hashes. Esas rutas revelan la disposición local de archivos del autor y su nombre de usuario de macOS; no contienen credenciales. Están listadas en [`REPRODUCTION.md`](REPRODUCTION.md).
- **Restricciones de redistribución:** no se incorpora ningún archivo sujeto a ellas. Fuera quedan las tres teselas LAZ, los pesos de DeepForest y de SAM 3, los GeoPackages de red, referencia y rutas, y los rásteres de máscara. De lo que sí se incorpora: la lámina es obra producida a partir de PNOA-LiDAR y OpenStreetMap y lleva ambas atribuciones obligatorias; los resultados contienen valores derivados e identificadores de vía de OSM, **sin geometría ni coordenadas** (se comprobó: ninguna entrada contiene WKT ni listas de coordenadas).

## Dependencias

No se añade ninguna dependencia al repositorio. Los scripts de investigación se ejecutaron en un entorno Python externo con numpy, scipy, rasterio, geopandas, pandas, networkx, shapely y matplotlib, más `pdal_wrench` de la distribución de QGIS para recortar las teselas. [`src/verify_integrity.py`](src/verify_integrity.py) usa únicamente la biblioteca estándar y no requiere ese entorno.
