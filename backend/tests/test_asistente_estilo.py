"""Guía: «¿qué estilo de aprendizaje le funciona?» con sus datos reales, contexto completo para la IA
y formato de las respuestas (cortas, con viñetas y sin saludos)."""
import json

import pytest
from sqlalchemy import text

from app.modules.asistente import formato, perfil
from test_asistente import _dar_permiso, modelo, padre, preguntar  # noqa: F401  (fixtures)
from test_reportes import insertar_sesion


def sesion_con_estilo(db, nino_id, dias_atras, estilo, correctas, respondidas=10, habilidad="matematica_suma"):
    kpi = {"respondidas": respondidas, "correctas": correctas, "duracion_s": 480, "aprendizaje": {"estilo": estilo}}
    db.execute(text("""
        INSERT INTO sesiones (nino_id, inicio, fin, ajustes, kpi, detalle, nota)
        VALUES (CAST(:n AS uuid), now() - (:d * INTERVAL '1 day'), now() - (:d * INTERVAL '1 day') + INTERVAL '8 minutes',
                CAST(:aj AS jsonb), CAST(:k AS jsonb), '{}'::jsonb, :nota)"""),
        {"n": nino_id, "d": dias_atras, "aj": json.dumps({"habilidad": habilidad, "estilo": estilo}),
         "k": json.dumps(kpi), "nota": round(20 * correctas / respondidas, 1)})
    db.commit()


@pytest.mark.parametrize("texto, es", [
    ("QUE TIPO DE APRENDISAJE SE ADAPTA A EL", True), ("¿Qué estilo de aprendizaje le funciona?", True),
    ("¿Cómo aprende mejor?", True), ("tipo de aprendizaje", True),
    ("Se distrae mucho", False), ("¿Cómo se calcula la nota?", False), ("¿Cuánto tiempo debería jugar?", False),
])
def test_reconoce_preguntas_de_estilo_aunque_tengan_faltas(texto, es):
    assert perfil.es_pregunta(texto) is es


def test_estilo_sin_nino_explica_los_cinco_estilos(client, padre, modelo):
    _dar_permiso(client, padre)
    r = preguntar(client, padre, "¿Qué estilo de aprendizaje le conviene?").json()
    assert r["origen"] == "guia" and "**5 formas**" in r["respuesta"] and "Sobre…" in r["respuesta"]
    assert modelo == []


def test_estilo_con_pocos_datos_no_inventa(client, padre, modelo, nino_de, db):
    nino = nino_de(padre["base"])
    sesion_con_estilo(db, nino, 2, "mixto", 7)
    _dar_permiso(client, padre)
    r = preguntar(client, padre, "que tipo de aprendisaje le sirve", nino_id=nino).json()
    t = r["respuesta"]
    assert r["origen"] == "datos" and modelo == []  # con IA activada igual responde con datos, al instante
    assert "Cómo aprende Luis" in t and "Aún no hay datos suficientes" in t
    assert "Que el sistema elija el estilo" in t and "Zona de padres → Aprendizaje" in t


def test_estilo_compara_y_sugiere_el_que_mejor_le_funciona(client, padre, modelo, nino_de, db):
    nino = nino_de(padre["base"], condicion="tdah")
    for d in (6, 5):
        sesion_con_estilo(db, nino, d, "visual", 9)
    for d in (4, 3):
        sesion_con_estilo(db, nino, d, "mixto", 5)
    r = preguntar(client, padre, "¿Qué estilo le funciona?", nino_id=nino).json()
    t = r["respuesta"].replace("**", "")
    assert "Le funciona mejor: estilo visual (escenas e imágenes) (90 % de aciertos)" in t
    assert "Comparación: visual 90 % · mixto 50 %" in t
    assert "Ahora usa: estilo mixto (lo eligió la familia)" in t
    assert "prueben unas sesiones con el estilo visual" in t
    assert "tdah" not in t.lower()


def test_pregunta_doble_responde_progreso_y_estilo(client, padre, modelo, nino_de, db):
    nino = nino_de(padre["base"])
    insertar_sesion(db, nino, 2, 16)
    r = preguntar(client, padre, "COMO ESTA MI HIJO QUE TIPO DE APRENDISAJE SE ADAPTA A EL", nino_id=nino).json()
    assert r["origen"] == "datos"
    assert "Así le fue a Luis" in r["respuesta"] and "Cómo aprende Luis" in r["respuesta"]


def test_hola_con_pregunta_no_se_queda_en_el_saludo(client, padre, modelo, nino_de, db):
    nino = nino_de(padre["base"])
    insertar_sesion(db, nino, 1, 15)
    r = preguntar(client, padre, "Hola, ¿cómo le va?", nino_id=nino).json()
    assert r["origen"] == "datos" and "Así le fue" in r["respuesta"]


def test_una_diferencia_pequena_no_se_llama_le_cuesta(client, padre, modelo, nino_de, db):
    nino = nino_de(padre["base"])
    insertar_sesion(db, nino, 2, 17, habilidad="matematica_suma")
    insertar_sesion(db, nino, 3, 17.4, habilidad="matematica_resta")
    t = preguntar(client, padre, "¿Cómo le va?", nino_id=nino).json()["respuesta"]
    assert "Le va parecido en todo" in t and "le cuesta" not in t.lower()


def test_la_ia_recibe_el_perfil_completo_y_anonimo(client, padre, modelo, nino_de, db):
    nino = nino_de(padre["base"], nombre="Luciana", condicion="tdah")
    for d in (6, 5):
        sesion_con_estilo(db, nino, d, "visual", 9)
    for d in (4, 3):
        sesion_con_estilo(db, nino, d, "movimiento", 6, habilidad="matematica_resta")
    _dar_permiso(client, padre)
    r = preguntar(client, padre, "Dame ideas para practicar en casa con Luciana", nino_id=nino).json()
    assert r["origen"] == "ia"
    ctx = modelo[0]["contexto"]
    assert "Estilo que mejor le funciona según sus datos: visual (90 % de aciertos)" in ctx
    assert "Aciertos por estilo: visual 90 % en 2 sesiones, movimiento 60 % en 2 sesiones" in ctx
    assert "Últimos 7 días: 4 sesiones" in ctx and "Estilo que usa ahora: mixto" in ctx
    assert "Luciana" not in ctx and "tdah" not in ctx.lower() and "perfil parecido" not in ctx
    assert "Luciana" not in modelo[0]["pregunta"]


@pytest.mark.parametrize("entrada, salida", [
    ("¡Hola! Qué gusto saludarte. Tu hijo va muy bien.", "Tu hijo va muy bien."),
    ("Hola, tu hijo va bien en sumas.", "Tu hijo va bien en sumas."),
    ("Ideas:\n* una\n* dos", "Ideas:\n- una\n- dos"),
    ("## Qué hacer\n\n\n\n• pausa corta", "**Qué hacer**\n\n- pausa corta"),
    ("Usa __pausas__ cortas.", "Usa **pausas** cortas."),
    ("En su última sesión respondió bien.", "En su última sesión respondió bien."),
    ("Holanda no es un saludo.", "Holanda no es un saludo."),
])
def test_formato_limpia_lo_que_manda_la_ia(entrada, salida):
    assert formato.limpiar(entrada) == salida


def test_el_prompt_pide_respuestas_cortas_y_con_datos():
    from app.modules.asistente.proveedores import SISTEMA
    assert "Máximo 90 palabras" in SISTEMA and "«- »" in SISTEMA
    assert "Nunca deduzcas un estilo" in SISTEMA and "Zona de padres → Aprendizaje" in SISTEMA
