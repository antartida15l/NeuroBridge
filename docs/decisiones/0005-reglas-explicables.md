# 0005 · Motor adaptativo y conclusiones con reglas explicables

**Contexto.** La familia y el especialista tienen que entender por qué el sistema propone algo.
Además, la regla es que ni el nombre ni la condición del niño salgan hacia una IA.

**Decisión.** El estilo, la cantidad de preguntas, el nivel y las conclusiones del historial salen de
reglas simples con umbrales documentados (`adaptativo.py`, `aprendizaje/service.py`,
`dominio/estimador.py`). Cada decisión trae su motivo en palabras.

**Alternativas.** Un modelo de ML necesita datos que una demo no tiene y no se puede explicar.

**Consecuencias.** Las reglas se pueden auditar y probar, y los umbrales se ajustan con datos reales
del piloto.
