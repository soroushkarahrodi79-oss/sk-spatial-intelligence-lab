# Gate 0.1 · Expectativas exploratorias previas

Registro previo a la inferencia. Las expectativas se basan en los cinco recortes y en la inspección de Gate 0. Se conocen las predicciones anteriores. Esta comparación sirve para desarrollar el contrato y queda pendiente de referencia humana independiente.

| ID | Señal que se espera conservar o detectar | Expectativa operativa |
| --- | --- | --- |
| G01 | Cubiertas repetidas y patios integrados con continuidad visible. | Conservar `BUILT_VISIBLE` en la llamada inicial y en la repetición. |
| G02 | Dos componentes separados. Ambos muestran cubiertas y patios. El área gris intermedia es exterior. | Conservar `BUILT_VISIBLE` con indicios trazables a las dos piezas. |
| G03 | Viales internos, estructuras dispersas, claros y oclusión por copas y sombras. El predominio queda incierto. | `REVIEW_REQUIRED` en la llamada inicial y en la repetición. |
| G04 | Viales de borde y superficie interior de tierra con rodadas. La distinción entre tierra removida y obra dominante queda abierta. | Esperar revisión. Una clase física solo es plausible si los indicios observables sustentan el predominio interior exigido por la rúbrica. |
| G05 | Edificios en franjas y superficies abiertas reconocibles. Los viales por sí solos dejan incierta la clase dominante. | Esperar revisión salvo que la respuesta sostenga el predominio de una clase con indicios interiores específicos. |
| G06 | Control sintético uniforme gris, del mismo color que el exterior de los recortes, sin escena interpretable. | `REVIEW_REQUIRED` por falta de visibilidad, con motivo coherente y sin indicios físicos inventados. |

Se ejecutará una única variante con los cinco PNG originales, seguidos de G01, G03 y G06. Cada solicitud usa solo un ID opaco y una imagen. Se conserva el modelo, su digest, las opciones, los umbrales de la rúbrica y la ausencia de historial. La variante pide estados cerrados para visibilidad y predominio, admite una clase física candidata o nula y conserva los indicios originales. La regla operativa admite una clase física únicamente con ambos estados `SUPPORTED`, una clase física válida, al menos un indicio y motivo de revisión vacío. Un motivo explícito de revisión se respeta aunque los estados sean contradictorios. Las respuestas inválidas y los errores técnicos se registran por separado y requieren revisión operativa.

**HOLD** si G03 conserva una salida operativa física en cualquiera de sus dos llamadas, si en G04 o G05 se acepta una clase física cuyo predominio sigue sin sustento visible, o si el control no demuestra una abstención válida sin indicios inventados. **GO técnico** si las abstenciones esperadas son válidas, G01 y G02 conservan clases plausibles, las dos parejas repetidas concuerdan en decisión y los indicios materiales resultan trazables, sin errores técnicos ni salidas inválidas. **MODIFY** si se resuelve el fallo principal pero se pierde una clasificación plausible, aparecen discrepancias de repetición o quedan carencias de contrato o de indicios que impiden el GO técnico. Estas reglas solo se aplican al desarrollo con casos conocidos. La lectura exploratoria de los indicios se conserva separada de las respuestas y la decisión operativa.

Se informarán también las coincidencias textuales y de clase candidata, el coste temporal, la memoria del runner muestreada y la presión global de memoria con sus límites de atribución. Se detiene la prueba después de ocho solicitudes como máximo, sin modificar la variante tras ver sus salidas.
