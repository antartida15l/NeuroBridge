# 0001 · La cámara y la IA de visión corren en el navegador

**Contexto.** Son datos de menores con TDAH o TEA. Una imagen de la cara es un dato biométrico.

**Decisión.** MediaPipe FaceLandmarker y el clasificador de emociones (ONNX) corren en el navegador,
con los modelos servidos desde `frontend/public`. Al servidor solo llegan números: atención,
porcentajes de emociones y eventos.

**Alternativas.** Procesar en el servidor daría modelos más grandes, pero obligaría a enviar video.

**Consecuencias.** Ninguna imagen se guarda ni se envía. Necesita un equipo con WebAssembly y una CPU
razonable. La CSP permite `'wasm-unsafe-eval'` solo por esto.
