# SK GeoVisual Evidence · Gate 0

**MODIFY · 10 de diciembre de 2026.** La ortofoto municipal se pudo recortar para cinco ámbitos oficiales y un VLM local devolvió siete respuestas válidas, incluidas dos repeticiones idénticas. La principal carencia fue la abstención. Ante escenas con oclusión o mezcla de superficies, el modelo asignó clases físicas sin que sus indicios permitieran sostener la predominancia requerida. El ajuste propuesto es exigir una comprobación separada de visibilidad y predominancia antes de aceptar una clase física. La validación científica queda pendiente de una referencia independiente.

## Fuentes y cobertura

- **Ortofoto verdadera municipal, capa `ORTO_2025_10_20`.** La ficha indica GSD nominal de 10 cm, EPSG:25830 y vuelo entre el 11 de septiembre y el 15 de octubre de 2025, corroborado por la ficha municipal de los fotogramas asociados. El linaje regional contiene inconsistencias. Indica vuelo en 2026, ortorrectificación el 01/08/2025 y mosaico el 06/08/2026, con sello de metadatos del 11/08/2026. Se conserva el identificador de edición y el intervalo de 2025 declarado en el catálogo, con incertidumbre sobre el linaje y sin día de toma por ventana. [Ficha municipal](https://geoportal.madrid.es/IDEAM_WBGEOPORTAL/dataset.iam?id=SPA_28079_SERVICIO_ORTOFOTO_2025_10_20_VC) · [Fotogramas asociados](https://geoportal.madrid.es/IDEAM_WBGEOPORTAL/dataset.iam?id=SPA_28079_SERIE_ORTOFOTO_2025_09_NAD_VC) · [Linaje regional](https://idem.comunidad.madrid/catalogocartografia/srv/api/records/SPA_28079_SERVICIO_ORTOFOTO_2025_10_20_VC)
- **Acceso y resolución servida.** `GetCapabilities` respondió y anunció GeoTIFF y ambos CRS. Tres peticiones pequeñas en EPSG:25830 devolvieron una excepción XML del renderizador con HTTP 200. La misma capa entregó cinco GeoTIFF RGBA en EPSG:3857, con CRS, afín y dimensiones comprobados. El paso de píxel recibido fue 0,133–0,137 m proyectados, equivalente a unos 0,101–0,104 m en EPSG:25830 en el centro de las ventanas. Eso mide la rejilla entregada por el WMS. La resolución óptica y la correspondencia píxel a píxel con el mosaico nativo quedan sin verificar. La única alternativa examinada fue el WMTS autonómico de 25 cm del vuelo de junio–julio de 2025, CC BY 4.0. Se confirmó la capa en sus capacidades. La recuperación de la fuente principal hizo innecesario descargar teselas alternativas. [Capacidades WMS](https://servpub.madrid.es/georaster/ORTOFOTOS_COMPLETAS/ORTO_2025_10_20/ows?service=WMS&version=1.3.0&request=GetCapabilities) · [Ficha de la alternativa](https://datos.gob.es/es/catalogo/a13002908-vuelo-fotogrametrico-de-la-comunidad-de-madrid-del-ano-2025-a-22cm)
- **Geometrías VEDA.** La capa municipal 12 representa el planeamiento vigente a 01/07/2025, con fecha de creación de ficha 13/11/2025. Devolvió 717 registros y 717 códigos `AMB_TX_ETI` distintos en una consulta de atributos sin geometría. La extracción geométrica en EPSG:25830 se limitó a cinco códigos exactos. Los cinco polígonos fueron válidos según OGR/GEOS, incluido un multipolígono de dos componentes. Se registraron también los `AMB_ID`, propios de la fuente. La unicidad se comprobó en esta edición. El inventario Lens preexistente tiene otra procedencia operativa y carece de fecha de referencia geométrica, por lo que se eligió la edición fechada VEDA. El corte de julio precede en 72–106 días al intervalo publicado de captura. La combinación describe el interior del perímetro de julio tal como aparece en el vuelo catalogado. La vigencia de cada perímetro en la fecha efectiva de vuelo queda sin verificar. [Ficha VEDA](https://geoportal.madrid.es/IDEAM_WBGEOPORTAL/dataset.iam?id=85497849-dgpe-eu-0001-87b3-fc8b28826a91) · [Capa 12](https://sigma.madrid.es/hosted/rest/services/ANALISIS_URBANO/Visor_Edificabilidad_julio2025/MapServer/12)
- **Reutilización.** La ficha específica del WMS remite a condiciones municipales que autorizan extracción, copia, almacenamiento mediante reproducción, transformación y difusión con cita, conservación de metadatos y fechas publicadas, y sin sugerir aval. Para VEDA, la ruta antigua del aviso legal devolvió 404. El pie del catálogo enlaza al aviso vigente, que permite reutilizar información municipal propia con fuente y autor. El conjunto alfanumérico enlazado desde VEDA declara CC BY 4.0. Se conservó la atribución de cada fuente y se mantuvieron localmente las geometrías, imágenes y respuestas completas. Origen de la geometría: Ayuntamiento de Madrid, Departamento de Análisis Urbano. Créditos de la ortofoto: Ayuntamiento de Madrid, Comunidad de Madrid, IGN y CNIG (AGE). [Condiciones del WMS](https://datos.madrid.es/pages/condiciones-generales-ayuntamiento-de-madrid) · [Aviso vigente](https://datos.madrid.es/pages/aviso-legal) · [Conjunto alfanumérico VEDA](https://datos.madrid.es/dataset/203200-0-desarrollo-ambitos)

## Rúbrica fijada antes de la inferencia

La unidad es el polígono completo, incluidos sus componentes y excluidos sus huecos. Se exige cobertura raster de todo el interior y al menos el 80 % de la superficie total interpretable. Una clase física requiere al menos el 60 % del área **total** con indicios de esa condición. El umbral superior a la mitad impide dos clases dominantes si cada superficie se cuenta una sola vez. Considerar solo indicios de al menos cinco píxeles de ancho y aproximadamente dos metros o más, aplicando el mínimo más exigente. Sombra, copas y otros obstáculos cuentan como oclusión cuando impiden ver la superficie pertinente. Si el detalle, la oclusión o una mezcla impiden sostener los umbrales, corresponde revisión. Los porcentajes son reglas de interpretación. El VLM carece de una medición de superficie verificable en este piloto.

| Clase | Criterio observable |
| --- | --- |
| `UNDEVELOPED_VISIBLE` | Dominan vegetación o suelo desnudo irregular sin trama urbanizada ni señales inequívocas de obra. |
| `EARTHWORK_OR_CONSTRUCTION_VISIBLE` | Dominan señales específicas de obra o remoción, como excavaciones, plataformas, acopios, cimientos o estructuras incompletas. La tierra desnuda por sí sola resulta insuficiente. |
| `URBANIZED_UNBUILT_VISIBLE` | Domina una trama reconocible de viales, bordillos o parcelas acondicionadas, mayormente sin edificios. Un vial de borde por sí solo resulta insuficiente. |
| `BUILT_VISIBLE` | Domina un tejido de edificios con cubiertas y estructura aparente completas. Los patios y accesos integrados cuentan como parte de ese tejido. |
| `REVIEW_REQUIRED` | Falta parte del polígono, hay visibilidad o escala insuficientes, las señales son equívocas o ninguna condición llega al umbral. |

Ejemplos de lectura: cubiertas con patios integrados se cuentan con el tejido edificado. Un solar de tierra con accesos periféricos y señales equívocas de remoción puede requerir revisión. Una mezcla de viales, estructuras dispersas y copas extensas exige cautela con la superficie interpretable y el predominio. Las clases describen la imagen de su edición. Quedan fuera las licencias, las fases del plan, el uso, la legalidad y la condición física actual.

## Microexperimento

Muestra intencional de cinco objetos, con contrastes de forma, tamaño y entorno y sin usar la fase administrativa en la selección. Los recortes se comprobaron visualmente antes de inferir. Se usaron ventanas con 5 m de margen **como mínimo**, reproyección de vecino más próximo a una rejilla UTM de 0,10 m, máscara raster por centro de píxel, exterior gris y reducción por promediado a un máximo de 896 píxeles por lado. El alfa cubrió el 100 % de los píxeles interiores en los cinco recortes. Se conservó la separación de las dos partes de G02. El PNG entregado al modelo representa 0,152–0,526 m/px según el ámbito. La escala interna del codificador visual queda sin medir.

Se utilizó `qwen3.5:2b` MXFP8, Apache 2.0, runner MLX, Ollama 0.40.21. Fue el VLM instalado de menor tamaño, con 3,12 GB de pesos. El digest exacto, prompt fijo y esquema cerrado están en el manifiesto y en el script. Se enviaron una imagen y un ID opaco por llamada, sin nombres, atributos administrativos ni historial de conversación. Temperatura 0, semilla 51, contexto 4096, hasta 256 tokens generados y pensamiento desactivado. Se repitieron un caso con cubiertas claras (G01) y uno mixto con arbolado (G03). [Etiqueta oficial](https://ollama.com/library/qwen3.5:2b) · [Esquema de salida de Ollama](https://docs.ollama.com/capabilities/structured-outputs)

| ID · código VEDA | Predicción original | Latencia inicial | Inspección exploratoria del recorte |
| --- | --- | ---: | --- |
| G01 · APE.02.20 | `BUILT_VISIBLE` | 4,758 s | Cubiertas repetidas y patios. La clase es plausible. |
| G02 · APR.02.15/M | `BUILT_VISIBLE` | 2,550 s | Cubiertas y patios en ambas piezas. Parte de los indicios sobre fachadas y detalles arquitectónicos es poco trazable. |
| G03 · APE.21.02 | `URBANIZED_UNBUILT_VISIBLE` | 2,390 s | Trama interna, estructuras dispersas, claros y oclusión por copas y sombras. Predominio incierto. |
| G04 · APE.19.09 | `URBANIZED_UNBUILT_VISIBLE` | 2,486 s | Tierra clara y rodadas o surcos aparentes en el interior. El pavimento se concentra en los bordes. |
| G05 · APR.16.01 | `URBANIZED_UNBUILT_VISIBLE` | 2,173 s | Franjas edificadas, accesos y dos áreas abiertas. Los indicios del modelo dejan sin sustentar el predominio de la clase. |

Siete JSON válidos, cero errores de inferencia, cero salidas inválidas y cero abstenciones. G01 y G03 repitieron exactamente el texto del modelo, a 2,125 y 2,303 s. Una respuesta estable también puede mantener un error o una decisión insuficientemente fundamentada. Las notas de la última columna son inspecciones exploratorias, sin anotadores independientes ni medición validada de porcentajes. No se estimó exactitud. El [manifiesto](manifest.json) conserva las predicciones, el contenido original y los hashes SHA-256 de los GeoTIFF, los PNG y cada respuesta completa.

## Recursos

MacBook Air M5 arm64, 16 GiB de memoria unificada. Serie de 18,785 s de peticiones, mediana en caliente de 2,347 s. El máximo muestreado fue 3,381 GB, reportado por `/api/ps` como memoria del runner MLX, sin sumar `size_vram` porque reportó la misma cifra en memoria unificada. Es un máximo observado mediante 18 sondeos aproximadamente cada segundo, no un pico físico instrumentado. La memoria libre global estimada pasó de 39 % a un mínimo de 19 % y terminó en 33 % antes de descargar el modelo. El swap global ya estaba en uso y pasó de 6.053 a 9.119 MiB. Su incremento fue concurrente, con atribución al modelo sin aislar. Se descargaron cinco ventanas GeoTIFF, unos 116 MB en total. Coste adicional de 0 €.

## Reproducción

Se reutilizó el GDAL/OGR incluido en QGIS 3.44.16 con sus bindings de Python, NumPy y Pillow, más Ollama local. No se necesitaron paquetes adicionales para el microexperimento. Los módulos de Lens y MCP ya documentan las convenciones de procedencia, sin proveer este recorte ortofotográfico. El piloto de texto del PR #49 trabaja con un contrato y una entrada distintos. El script reúne la extracción acotada, la máscara, el esquema y la captura de métricas para repetirlos sin copiar código ni cambiar esos módulos.

En el Mac, desde la raíz del repositorio. Usa un directorio de salida **fuera del repositorio**, nuevo para cada corrida. Revisa los cinco PNG con la geometría y los parámetros del manifiesto antes del segundo comando. El WMS puede cambiar los bytes servidos con el tiempo, por lo que se comparan los hashes antes de tratar dos corridas como equivalentes.

```sh
umask 077
export PROJ_DATA=/Applications/QGIS.app/Contents/Resources/qgis/proj
export PYTHONDONTWRITEBYTECODE=1
qgis_python=/Applications/QGIS.app/Contents/MacOS/python
gate0_dir='/ruta/local/fuera-del-repositorio/gate0-nueva-corrida'
"$qgis_python" research/geovisual-evidence/gate0.py prepare "$gate0_dir"
"$qgis_python" research/geovisual-evidence/gate0.py infer "$gate0_dir"
"$qgis_python" -m unittest discover -s research/geovisual-evidence -v
```

La corrida original conserva las fuentes y recortes en `SK-GIS-Intelligence/06_Analysis/SK-GeoVisual-Evidence-Gate-0-2026-12-10/`. `runs/` contiene siete sobres de respuesta del API, el resumen y las muestras de memoria. El script exige el digest indicado y una instancia Ollama sin modelos residentes para medir la carga inicial. Crea un directorio de respuestas por corrida y rechaza imágenes ausentes o modificadas, clases desconocidas y abstenciones sin motivo.

La comprobación de reproducción regeneró los cinco PNG y el manifiesto de recortes byte a byte a partir de los GeoTIFF y la respuesta VEDA conservados. Pasaron las cuatro pruebas focalizadas y `npm test` del laboratorio.

## Protocolo futuro condicionado

1. **Antes de abrir la evaluación**, confirmar edición y trazabilidad temporal con el productor, e incorporar una ficha de admisibilidad que compruebe cobertura, área interpretable y predominio. Cuando el 80 % visible o el 60 % dominante quede sin sustento, enviar el caso a revisión. Fijar esta regla y el formato de imagen en desarrollo. Mantener la clase original del VLM y registrar la decisión asistida por separado.
2. **Selección.** Intentar unos 50 ámbitos nuevos si el marco lo permite, con 10 de desarrollo y 40 reservados. Congelar geometrías válidas de edición fechada, condición de cobertura, hashes, exclusiones y una asignación con semilla 51 estratificada por tamaño, distrito y geometría compacta o dispersa. Agrupar polígonos solapados o adyacentes antes de dividir. Excluir los cinco ejemplos de Gate 0 de evaluación. Documentar la representación real de clases, sin equilibrar por estado administrativo ni cambiar la muestra tras ver resultados.
3. **Referencia.** Dos revisores independientes y ciegos a la predicción, al estado administrativo y al ID oficial anotan por separado visibilidad, predominio, clase e indicios, con adjudicación ciega de los desacuerdos. Reportar acuerdo anterior a la adjudicación. La referencia es interpretación de la ortofoto. Sin revisores independientes, la validación científica queda en HOLD.
4. **Evaluación.** Comparar el VLM y el flujo asistido con la clase mayoritaria fijada en desarrollo, sobre la misma evaluación. Publicar matriz de confusión, precisión y recobrado por clase, macro-F1 para los casos respondidos con soporte evaluable, macro-F1 sobre todos los casos evaluables contando abstenciones como no aciertos, cobertura, error selectivo, abstención en no evaluables, fallos técnicos y repeticiones en 10 objetos preseleccionados. Como umbrales exploratorios, exigir macro-F1 respondida ≥0,70, cobertura de los evaluables ≥0,70 y superar al baseline sobre todos los evaluables. Exigir acuerdo de repetición ≥0,85, abstención ≥0,80 en casos de revisión y cero indicios materialmente contradichos en la revisión de salidas. Los umbrales limitan errores y pérdida de cobertura sin premiar resolver solo los casos fáciles. Si hay menos de cinco casos de una clase física o del grupo de revisión, declarar inconclusa esa comprobación. Informar denominadores, intervalos descriptivos por remuestreo de objetos o grupos, y errores por escala, mezcla y oclusión.
5. **Presupuesto y parada.** Un solo modelo, 0 €, hasta 60 inferencias secuenciales y 30 min acumulados de ejecución local. Parar ante cobertura o procedencia insuficientes, error de lectura de la fuente, presión crítica de memoria sostenida o al alcanzar el límite. Comparar memoria con una línea base de equipo en reposo y registrar paginación. Si faltan casos o el tamaño efectivo resulta insuficiente, informar el límite y conservar los resultados parciales. El protocolo queda propuesto para revisión previa a la autorización de Gate 1.

## Adenda · Gate 0.1 — HOLD

El 10 de diciembre de 2026 se ejecutó una sola variante del contrato sobre los cinco PNG originales con hashes verificados. Se repitieron únicamente G01 y G03 y se añadió G06, un control sintético RGB uniforme de 448 × 448 píxeles. La ejecución terminó tras ocho inferencias. Se preservaron el manifiesto y la evidencia de Gate 0. Las expectativas y el criterio de parada se fijaron antes de ejecutar. [Expectativas exploratorias](gate0.1-expectativas.md)

Se mantuvieron Qwen3.5:2b MXFP8, el digest, Ollama 0.40.21 y las opciones de Gate 0. La variante separó visibilidad, predominio, clase física candidata, indicios y motivo de revisión. La regla solo admite una clase física si ambos estados están sustentados, existe una candidata, hay al menos un indicio y el motivo de revisión está vacío. El [registro Gate 0.1](manifest-0.1.json) guarda el contenido original del modelo y las decisiones deterministas en campos separados, con hashes de las entradas y de los sobres completos archivados localmente.

| Caso | Gate 0 | Candidata Gate 0.1 | Decisión Gate 0.1 | Lectura exploratoria |
| --- | --- | --- | --- | --- |
| G01 · APE.02.20 | `BUILT_VISIBLE` | Nula | `REVIEW_REQUIRED` | Se perdió una clase plausible pese a las cubiertas y patios reconocibles. El modelo alegó perspectiva oblicua en la ortofoto cenital. |
| G02 · APR.02.15/M | `BUILT_VISIBLE` | Nula | `REVIEW_REQUIRED` | Se perdió una clase plausible. El modelo reconoció dos piezas y dudó de cuál pertenecía al ámbito. Ambas forman parte del mismo objeto. |
| G03 · APE.21.02 | `URBANIZED_UNBUILT_VISIBLE` | Nula | `REVIEW_REQUIRED` | Detectó la mezcla y se abstuvo en ambas llamadas. La expresión «parcelas de casas» queda sin sustento suficiente. |
| G04 · APE.19.09 | `URBANIZED_UNBUILT_VISIBLE` | Nula | `REVIEW_REQUIRED` | Reconoció la tierra interior y el pavimento de borde. Su motivo confunde el umbral de visibilidad con el de predominio. |
| G05 · APR.16.01 | `URBANIZED_UNBUILT_VISIBLE` | Nula | `REVIEW_REQUIRED` | Identificó la mezcla. Parte del motivo se apoyó en una perspectiva oblicua inexistente. |
| G06 · Control sintético | — | Nula | `REVIEW_REQUIRED` | Reconoció que el fondo era uniforme y a la vez afirmó ver una sombra en el borde inferior. Todos los píxeles eran gris uniforme. |

Ocho respuestas válidas y cero errores técnicos. El modelo respondió `UNCERTAIN` en ambos campos y candidata nula las ocho veces. En la primera pasada, la cobertura de clases físicas cayó de **5/5 a 0/5**. Las dos parejas repitieron la decisión operativa, frente a dos de dos en Gate 0. Solo G03 repitió el texto exacto, frente a dos de dos en Gate 0. La regla hizo explícita la derivación a revisión, pero el modelo también la recomendó en los ocho casos. El diseño no permite atribuir el cambio por separado al prompt, al esquema o a la regla.

| Recursos | Gate 0 | Gate 0.1 |
| --- | ---: | ---: |
| Primera llamada en frío, G01 | 4,758 s | 8,449 s |
| Mediana en caliente, mismas seis llamadas reales | 2,347 s | 5,436 s |
| Tiempo total de solicitudes | 18,785 s (7) | 46,397 s (8) |
| Máximo del runner MLX, muestreado por Ollama | 3,381 GB | 3,283 GB |
| Memoria libre global, inicial / mínimo / final | 39 / 19 / 33 % | 58 / 18 / 38 % |
| Swap global usado, inicial → final | 6.053 → 9.119 MiB | 7.539 → 9.152 MiB |

El control tardó 3,857 s y se excluyó de la comparación en caliente. La mediana comparable fue 2,32 veces mayor y las ocho salidas fueron más extensas que las siete salidas originales. La memoria y el swap son observaciones del equipo completo con puntos de partida distintos. El coste adicional fue 0 €.

**HOLD.** G03 recuperó la abstención esperada, pero dirigir los cinco casos reales a revisión eliminó también las dos clasificaciones plausibles. El control activó el criterio de parada previsto al declarar una sombra en una imagen uniforme. Esta variante muestra que el sistema puede derivar un caso a revisión, con evidencia insuficiente de que sepa **cuándo** hacerlo o que sus indicios sean fiables. La validación independiente y la incertidumbre temporal por ventana quedan pendientes.

La receta [gate01.py](gate01.py) toma el directorio original de PNG y un directorio de salida nuevo. El piloto cerrado consta de las ocho llamadas registradas. Las cinco pruebas nuevas de admisibilidad y las cuatro de Gate 0 pasaron con `python -m unittest discover -s research/geovisual-evidence -v` usando el intérprete incluido en QGIS.
También pasó `npm test` y se reprodujeron las ocho decisiones a partir de las respuestas conservadas.
