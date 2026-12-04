# Tourism Data Guard — puerta de evidencia científica

**Consulta:** 2026-12-04 (Europe/Madrid). **Base:** `origin/main` `dd2a6ba` (PR #26 integrado). **Rama:** `codex/tourism-guard-scientific-evidence`. Los resultados siguientes son una auditoría de fuentes y archivos; no validan científicamente las estimaciones del productor. Ninguna ficha de `data/sources/` se modificó: el titular seleccionó `mitms-estudios-basicos`, pero aún no aprobó formulaciones y extractos concretos para sus campos (§10 del [diseño](../../docs/tourism-data-guard-v0.1.md)).

**Procedencia y publicación.** [`input_manifest.csv`](input_manifest.csv) registra URL, SHA-256 y tamaño de los 26 insumos puntuales consultados, sin incluir sus bytes. Estos artefactos publicados son scripts, resultados derivados y metadatos de disponibilidad; no incorporan shapefiles, GeoJSON, PDF ni CSV originales. **Basado en datos abiertos MITMA**, con fuente y fecha de consulta indicadas; la [licencia MITMA, §§1–3](https://movilidad-opendata.mitma.es/LICENCIA%20de%20datos%20abiertos%20del%20MITMA%2020201203.pdf) permite la reutilización y exige distinguir el dato explotado, citar y enlazar la fuente, conservar metadatos de actualización y condiciones, no desnaturalizar la información ni sugerir apoyo ministerial. También limita garantías: el productor puede cambiar el servicio, no garantiza continuidad ni ausencia de errores y el uso corresponde al reutilizador. La geometría Lens deriva de los [distritos del Ayuntamiento de Madrid, versión v3.2.1, CC BY 4.0](https://datos.madrid.es/dataset/300497-0-distritos-municipales-madrid); atribución: © Ayuntamiento de Madrid, transformación y cruce espacial propios. El informe y los CSV describen **la instantánea del 2026-12-04**, no un servicio de actualización continua. No se incluyen datos del dashboard SIT.

## 1. Correspondencia espacial

Se cruzó **una vez** el [shapefile oficial de zonas MITMS](https://movilidad-opendata.mitma.es/zonificacion/zonificacion_distritos/) con los 21 distritos del [GeoJSON de Lens en el pin `7dd6413`](https://raw.githubusercontent.com/soroushkarahrodi79-oss/madrid-tourism-intelligence-lens/7dd641361ff4a13634c01cee30fc30b0422837a2/data/geography/madrid_admin.geojson). Sus SHA-256 constan en [`spatial_summary.json`](spatial_summary.json). El GeoJSON del pin coincide byte a byte con el de `main` de Lens consultado hoy; el pin es la referencia de esta auditoría. El cálculo usa los polígonos, sin simplificación, en metros cuadrados ETRS89/UTM 30N (EPSG:25830). Lens se transforma desde EPSG:4326; GDAL declara el shapefile MITMS como EPSG:3042, con ejes E/N que al usar `always_xy` coinciden numéricamente con EPSG:25830. No se modificó Lens.

Los códigos MITMS `2807901`–`2807921` corresponden uno a uno a `28079` + `01`–`21` de Lens. Los 42 polígonos leídos son válidos topológicamente y las 21 piezas de cada colección no se solapan apreciablemente entre sí. **Advertencia:** GDAL corrigió el orden de los anillos del shapefile al leerlo; esto no acredita que el archivo original tenga orientación correcta. El código y las áreas por distrito están en [`spatial_overlay.py`](spatial_overlay.py) y [`spatial_districts.csv`](spatial_districts.csv).

| Medida | Resultado |
|---|---:|
| Unión MITMS | 604,455 km² |
| Unión Lens | 603,979 km² |
| Intersección de las uniones | 603,174 km² |
| Diferencia simétrica de las uniones | 2,087 km² (0,346 % del área Lens) |
| Área solo MITMS / solo Lens | 1,281 / 0,806 km² |
| MITMS en un distrito Lens de **otro** código | 2,180 km² |

La diferencia de las uniones mide el contorno municipal, mientras que los 2,180 km² miden reasignaciones **internas** de códigos de distrito. Las mayores diferencias simétricas por distrito son `2807919` (1,724 km²; 4,95 % de Lens), `2807916` (1,312 km²; 4,75 %) y `2807921` (1,281 km²; 3,07 %). Las cifras son áreas geométricas, no errores de población o de pernoctaciones. La [metodología oficial v3, §1.2.1, p. 4 del documento / PDF p. 5](https://cdn.transportes.gob.es/portal-web-transportes/ministerio/bigdata/a3_informe_metodologico_resumen_v3.pdf) describe la zonificación base como agregaciones de distritos censales; los códigos coincidentes no prueban identidad de polígonos administrativos. Un emparejamiento por ID puede identificar la categoría territorial publicada, pero una intersección con barrios, buffers o denominadores de área de Lens exige conservar la geometría fuente o evaluar explícitamente la sensibilidad de una pasarela geométrica.

**Reproducción.** Obtener los cinco componentes `zonificacion_distritos.{shp,shx,dbf,prj,cpg}` de la URL oficial anterior y el GeoJSON del pin. Ejecutar `spatial_overlay.py --mitms-shp <archivo.shp> --lens-geojson <archivo.geojson> --output <directorio>` con Python, `pyogrio`, `shapely` y `pyproj` ya disponibles. La ejecución usó Python 3.12.16, pyogrio 0.13.0 / GDAL 3.12.4, Shapely 2.2.0 / GEOS 3.14.1 y pyproj 3.8.0 / PROJ 9.8.1 de la caché local, sin instalarlos ni añadir dependencias al proyecto. Verificar los SHA-256 del manifiesto antes de comparar resultados; las URLs de archivos sin pin pueden cambiar.

## 2. Cobertura temporal y estados de observación

[`temporal_inventory.py`](temporal_inventory.py) consulta solo la lista de claves del [bucket oficial de pernoctaciones por distritos](https://mitma-movilidad-v2.s3.eu-west-1.amazonaws.com/?list-type=2&prefix=estudios_basicos%2Fpor-distritos%2Fpernoctaciones%2Fficheros-diarios%2F), sin descargar la serie. [`temporal_daily.csv`](temporal_daily.csv) contiene cada fecha del 2022-01-01 al 2025-12-31, estado, clave, tamaño y última modificación UTC. Inventario consultado el 2026-12-04; repetir `python3 temporal_inventory.py --output temporal_daily.csv` para actualizarlo.

| Intervalo | Archivos / días | Fechas ausentes |
|---|---:|---:|
| 2022-01-01 a 2025-06-30 | 1.264 / 1.277 | 13 |
| 2025-07-01 a 2025-12-31 | 17 / 184 | 167 |
| Total 2022–2025 | 1.281 / 1.461 | 180 |

Las 13 ausencias del primer bloque son: 2023-10-26, 27, 30, 31; 2023-11-01, 02, 03; 2024-04-18; 2024-11-09, 10, 26; 2025-04-28, 29. En el segundo bloque solo aparecen 2025-08-08–10, 14–17; 2025-10-13–19; 2025-12-06–08. **Un archivo ausente significa únicamente que no aparece en la lista pública consultada**, no que no se procesó o que su valor sea cero. Tampoco se presupone continuidad diaria a partir de la fecha de inicio anunciada por la [metodología v3, §1.2.1, PDF p. 5](https://cdn.transportes.gob.es/portal-web-transportes/ministerio/bigdata/a3_informe_metodologico_resumen_v3.pdf).

La inspección de **dos** archivos publicados, [2022-01-01](https://mitma-movilidad-v2.s3.eu-west-1.amazonaws.com/estudios_basicos/por-distritos/pernoctaciones/ficheros-diarios/2022-01/20220101_Pernoctaciones_distritos.csv.gz) y [2025-08-08](https://mitma-movilidad-v2.s3.eu-west-1.amazonaws.com/estudios_basicos/por-distritos/pernoctaciones/ficheros-diarios/2025-08/20250808_Pernoctaciones_distritos.csv.gz), confirma las columnas `fecha`, `zona_residencia`, `zona_pernoctacion`, `personas`; los 21 destinos de Madrid aparecen en ambos. La [metodología v3, §4.2.3–4.2.4, PDF p. 21](https://cdn.transportes.gob.es/portal-web-transportes/ministerio/bigdata/a3_informe_metodologico_resumen_v3.pdf) define estos campos y el archivo de zonas descartadas. Los [descartes de 2022-01-01](https://movilidad-opendata.mitma.es/estudios_basicos/calidad/ficheros-diarios/2022-01/20220101_distritos_descartados.csv) registran siete zonas nacionales y los [de 2025-08-08](https://movilidad-opendata.mitma.es/estudios_basicos/calidad/ficheros-diarios/2025-08/20250808_distritos_descartados.csv), 62; ninguna tiene código `28079xx`. Esa constatación solo vale para las dos fechas examinadas.

| Estado | Ejemplo/comprobación | Interpretación |
|---|---|---|
| Archivo disponible | 2022-01-01 | Existe clave diaria; no garantiza cada combinación. |
| Archivo ausente | 2023-10-26 | No consta clave diaria; no imputar. |
| Zona descartada | 2022-01-01 `19086_AM` en archivo de calidad | El productor marca una zona sin indicadores por muestra insuficiente; no equivale a cero. No se halló descarte de distrito de Madrid en las dos fechas probadas. |
| Registro suprimido | Ninguna marca individual identificada en las dos muestras | Estado no comprobable con la lista de claves; `[X]` para una pareja concreta sin indicación del productor. No deducirlo de una fila ausente. |
| Combinación sin fila | `20220101`, residencia `01001`, pernoctación `2807901` | Ausencia de par en el CSV; causa desconocida, no equivale a cero ni prueba supresión. |
| Cero explícito | `20220101`, residencia `37172_AM`, pernoctación `0808901`, `personas=0.000` | Cifra publicada igual a cero con tres decimales; no asegura cero real antes de redondeo. |

La [metodología v3, §3.2, PDF p. 17](https://cdn.transportes.gob.es/portal-web-transportes/ministerio/bigdata/a3_informe_metodologico_resumen_v3.pdf) documenta descarte cuando más del 20 % del marco muestral de una zona se elimina y admite criterios adicionales de privacidad. El inventario de claves **no** determina supresiones de fila, combinaciones sin fila ni ceros; requieren los archivos de datos/calidad de cada fecha analizada.

## 3. Registro de cambios metodológicos

La [nota oficial sobre 2025-07-01, §§1–6, PDF pp. 2–4](https://movilidad-opendata.mitma.es/LEEME_CambioMetodolog%C3%ADa_IndicadoresBigdata_posteriores_a_20250701.pdf), SHA-256 `fe21e1a7ac95175e4c73189dde84fb58b6bb6bb9c4aeb7597c59b51dbdd2359d`, confirma un nuevo filtrado de dispositivos IoT estáticos desde esa fecha. La nota sitúa dos bloques 2022-01-01–2025-06-30 y desde 2025-07-01. Documenta para **viajes** un aumento ligero de la estimación y efecto espacial desigual, sin factor único de conversión para pares origen–destino. Recomienda priorizar comparaciones estructurales entre bloques y cautela con volúmenes; también menciona la actualización de población cada 1 de abril. **No cuantifica ni da dirección de efecto para `pernoctaciones`.** La carpeta oficial de [seis días recalculados de pernoctaciones](https://mitma-movilidad-v2.s3.eu-west-1.amazonaws.com/?list-type=2&prefix=estudios_basicos%2Fcambio_metodol%C3%B3gico_2025%2Fpor_distritos%2Fpernoctaciones%2F) demuestra que ese producto se reprocesó para esas fechas, pero no convierte el efecto de viajes en un efecto documentado de pernoctaciones.

[`six_day_probe.py`](six_day_probe.py) compara los seis pares originales/recalculados ya disponibles; [`six_day_pairs.csv`](six_day_pairs.csv) deja recuentos de filas y sumas de `personas` hacia los 21 códigos Madrid. Las fechas son 2024-10-15, 18, 19; 2025-01-13, 19; 2025-02-08. En las seis, los 21 destinos aparecen en ambas versiones. La variación de suma de todos los orígenes es +0,24 % a +0,45 % según día, con distritos que aumentan y otros que disminuyen en **cada** día. Para residencias con código ajeno al prefijo provincial `28`, las sumas también cambian, pero esta subserie es una **clasificación operativa de origen**, no una medición validada de turistas. Las diferencias entre pares son resultados exploratorios de seis días; no se atribuyen causalmente por indicador ni se extrapolan como factor de corrección.

**Resultado exploratorio adicional: filas.** En los seis pares, el archivo recalculado tiene entre un 36,4 % y un 41,2 % menos de filas nacionales que el archivo diario público (−39,8; −38,3; −36,4; −41,2; −38,1; −38,2 %, en el orden de `six_day_pairs.csv`), y menos filas con valor cero. Es un recuento de filas de dos archivos por fecha. **No se atribuye una causa**, no se concluye que haya cambiado necesariamente un mecanismo de supresión y no se cuantifica ningún efecto sobre pernoctaciones. Consecuencia para la ficha: **la comparabilidad de las ausencias de fila entre los dos bloques metodológicos no está establecida**; una fila ausente no puede leerse igual antes y después.

Una prueba de sensibilidad posterior podría comparar los seis pares al mismo nivel de distrito: volumen, proporciones por origen, rangos de distritos y patrones espaciales, con seguimiento explícito de filas, ceros y descartes. Estas fechas no bastan para reconstruir toda la ruptura de 2025-07-01 ni llenar huecos de la serie.

La [metodología v3, registro de revisiones, PDF p. 3](https://cdn.transportes.gob.es/portal-web-transportes/ministerio/bigdata/a3_informe_metodologico_resumen_v3.pdf) también registra que la versión de 2023-07-26 pasó `zona_residencia` de pernoctaciones a distrito censal INE. Es una **fecha de revisión documental**; sin evidencia de la fecha efectiva en los datos no se registra como ruptura de la serie.

## 4. SIT Madrid y petición técnica preparada

La [página oficial de SIT Madrid, sección «Flujo de visitantes»](https://data.madridcitytourism.com/) presenta movilidad a partir de redes móviles. El [pliego de Madrid Destino, §3.6.1.5, PDF p. 25](https://contratacion.madrid-destino.com/licitacion/documento?idDoc=R0484191&numExpediente=SP24-00164-00167-00168#page=25) describe el **alcance exigido en la contratación**: turistas y excursionistas, distribución diurna y nocturna, llegadas/salidas, áreas de pernoctación y zonas visitadas. Enumera operadores posibles, sin identificar el proveedor efectivamente contratado del dato. Un pliego no certifica la metodología del módulo desplegado.

Las [condiciones de uso de SIT Madrid, §§1, 3–4](https://data.madridcitytourism.com/condiciones-uso-datos) atribuyen a los proveedores la metodología de datos de terceros y sujetan la reutilización a los derechos y condiciones de cada fuente; el acceso o la descarga no ceden automáticamente derechos sobre los datos originales. No se localizó documento público específico del módulo que fije proveedor real, unidad y umbrales de estancia, expansión, serie, zonificación, supresiones, incertidumbre, descarga reproducible o licencia concreta. Por ello la ficha SIT permanece `[X]` donde esos datos son necesarios. No se sortearon controles de acceso del dashboard.

La [solicitud técnica para Madrid Destino](email-madrid-destino.md) fue enviada por el titular el 2026-12-04 a las 13:53 (Europa/Madrid), según informa el titular y comprobó ChatGPT en Gmail; este repositorio conserva el borrador, que puede diferir del texto enviado. Sin respuesta registrada.

## 5. Formulaciones para aprobación

La [matriz final bilingüe](mitms-formulations.md) separa las afirmaciones del productor de los resultados de esta auditoría. Incluye texto propuesto, extracto oficial, URL, sección, fecha de consulta y límite por campo del esquema. `device-presence` permanece como categoría interna amplia y provisional; no equipara presencia diurna con pernoctación. La selección de `mitms-estudios-basicos` está confirmada; **ningún campo se ha pasado a `checked`** porque falta la aprobación definitiva de cada formulación y extracto. La cobertura temporal completa y la revisión exhaustiva de rupturas conservan `[X]` por las limitaciones señaladas.

## 6. Dictamen y bloqueos

- **MITMS estudios básicos: MODIFY.** Base documental y geométrica suficiente para proponer campos al titular, pero hay huecos de archivos, límites distintos de Lens y efecto propio de pernoctaciones no documentado. Falta aprobación expresa de las formulaciones y extractos; hasta entonces permanece `[X]`.
- **SIT Flujo de visitantes: HOLD.** Se conoce el alcance público general, pero faltan método, proveedor de datos efectivo, unidad, zonas, serie y licencia de reutilización concreta. La solicitud técnica ya está enviada; el siguiente paso depende de la respuesta de Madrid Destino.
- **MITMS estudios completos: HOLD complementario.** No seleccionado para v0.1; no se traslada ningún campo de básicos.

Ni el validador ya integrado ni esta auditoría satisfacen la puerta documental `--release --cards sit-madrid-flujo-visitantes,mitms-estudios-basicos`. Tourism Data Guard v0.1 sigue incompleto. No se implementaron los pasos C, D o E.
