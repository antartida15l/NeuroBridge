# NeuroBridge · ml

Herramientas para el modelo de emociones que corre en el navegador. **Nada de esta carpeta se usa
durante la demo**: el frontend ya trae el modelo listo en `frontend/public/models/`.

## El modelo actual

| | |
|---|---|
| Archivo | `frontend/public/models/enet_b0_8_best_vgaf.onnx` (no se sube a Git) |
| Origen | HSEmotion, EfficientNet-B0, 8 clases, ~16 MB |
| Entrada | `[N, 3, 224, 224]` float32, RGB, normalizado con la media y la desviación de ImageNet |
| Clases | 0 Anger, 1 Contempt, 2 Disgust, 3 Fear, 4 Happiness, 5 Neutral, 6 Sadness, 7 Surprise |
| Dónde corre | `frontend/src/ia/ia.worker.ts` con onnxruntime-web (WASM), en un Web Worker |
| Suavizado | EMA 0,4 en el navegador; por debajo del 45 % de confianza se registra «sin dato» |

El recorte de la cara (224×224) lo hace MediaPipe FaceLandmarker en `frontend/src/ia/vision.ts`.

## Scripts

| Script | Qué hace |
|---|---|
| `comun.py` | Preprocesado idéntico al del navegador (`emociones.ts`), clases, umbral de confianza del 45 % |
| `cuantizacion/cuantizar_int8.py` | Pasa el modelo a INT8 en `ml/salida/` (nunca toca el de la app) y lo compara con el original |
| `evaluacion/evaluar_por_edad.py` | Exactitud, F1 y tasa de «sin dato» por franja de edad (4-5, 6-7, 8-10, 11+) y por grupo |

Los resultados van a `ml/salida/`, que Git ignora.

### Cuantización

```bash
python ml/cuantizacion/cuantizar_int8.py --caras CARPETA_CON_CARAS_RECORTADAS
```

Cuantización dinámica con `onnxruntime.quantization`. Muestra tamaño, tiempo por cara, tasa de «sin
dato» y el acuerdo con el original. **Solo se acepta si la emoción ganadora coincide en al menos el
97 %** de las caras (sale con código 1 si no). Sin `--caras` usa entradas al azar: sirve para probar
que el script funciona, no para decidir. Si pasa, pruébalo en `/laboratorio` antes de cambiar el
archivo en `frontend/public/models/` y su nombre en `src/config.ts` (`modeloEmociones`).

Prueba del 04/12/2026 con entradas al azar: pasa de 16,0 MB a 4,2 MB y el acuerdo es del 100 %,
pero en CPU es unas 5 veces más lento (16 ms → 80 ms por cara). Ahorra descarga, no tiempo:
hay que medirlo en el navegador antes de decidir.

### Evaluación por edad

```bash
python ml/evaluacion/evaluar_por_edad.py --csv datos/caras.csv
```

El CSV lleva `ruta,emocion,edad` y, opcional, `grupo` (por ejemplo `atipica`). Las emociones pueden
ir en español o en inglés. Las imágenes deben ser caras ya recortadas. Genera `resumen.csv`, una
matriz de confusión por franja y `predicciones.csv`.

Usa solo datasets con licencia que lo permita. Nunca fotos de los niños de la demo ni del piloto: el
sistema no guarda imágenes.

## Entorno

```bash
cd ml
python -m venv .venv
source .venv/Scripts/activate
pip install -r requirements.txt            # numpy, pillow, onnx, onnxruntime, torch, timm, scikit-learn, pandas
```

## Pendiente antes de abrirlo al público

- Revisar la licencia de los pesos de HSEmotion, que se entrenaron con datasets de uso investigativo.
- Evaluar el modelo con niños y con expresiones atípicas (frecuentes en TEA). Por eso, con el perfil
  TEA, la expresión nunca decide avisos (ver [`revision_perfiles_internos.md`](../docs/pedagogia/revision_perfiles_internos.md)).
- Usar el dataset de investigación (`backend/app/modules/admin/investigacion.py`) solo con el
  consentimiento `investigacion`: trae números con seudónimos, nunca imágenes.
