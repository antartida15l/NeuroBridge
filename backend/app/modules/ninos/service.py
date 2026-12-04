import json

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings

# Hipótesis de diseño, no diagnóstico: la condición declarada solo elige un perfil
# interno de ajustes. Lo que no esté aquí usa el perfil base.
PERFIL_POR_CONDICION = {
    "tdah": "tdah",
    "tea": "tea",
    "dislexia": "dislexia",
    "discalculia": "discalculia",
}

# Filtro de la cámara (preferencias del niño, ver frontend/src/avisos/condiciones.ts y camara_para()).
# Solo TDAH y TEA cambian cómo mira o cómo se expresa; el resto usa el filtro estándar. En TEA,
# animaciones calmadas.

_COLS = "id::text AS id, nombre, edad, perfil, dominio, creado_en"


def _ajustar_camara(db: Session, padre_id: str, nino_id: str, condiciones: list[str]) -> None:
    """Pone el filtro de la cámara que corresponde a las condiciones en las preferencias del niño.
    Solo toca «perfil» (y «animaciones» en TEA): el resto de sus ajustes se conserva. No hace commit."""
    ajuste = {"perfil": camara_para(condiciones)}
    if "tea" in condiciones:
        ajuste["animaciones"] = "calmadas"
    db.execute(
        text("""INSERT INTO preferencias_avisos (padre_id, datos)
                VALUES (CAST(:p AS uuid), jsonb_build_object('ninos', jsonb_build_object(CAST(:n AS text), CAST(:a AS jsonb))))
                ON CONFLICT (padre_id) DO UPDATE SET
                  datos = preferencias_avisos.datos || jsonb_build_object('ninos',
                            COALESCE(preferencias_avisos.datos->'ninos', '{}'::jsonb)
                            || jsonb_build_object(CAST(:n AS text),
                                 COALESCE(preferencias_avisos.datos->'ninos'->CAST(:n AS text), '{}'::jsonb) || CAST(:a AS jsonb))),
                  actualizado_en = now()"""),
        {"p": padre_id, "n": nino_id, "a": json.dumps(ajuste)},
    )


# Ritmo de cada perfil de apoyo (minutos de sesión, pausa cada; igual que perfiles_apoyo, migración 0001).
# Con varias condiciones se usa el ritmo más corto: es el que más cuida al niño.
RITMO = {"tdah": (10, 5), "tea": (15, 10), "dislexia": (15, 8), "discalculia": (15, 8), "general": (15, 10)}
ORDEN = ("tdah", "tea", "dislexia", "discalculia", "otra", "ninguna", "prefiero_no_decir")
ESPECIFICAS = {"tdah", "tea", "dislexia", "discalculia", "otra"}


def normalizar(condiciones: list[str] | str | None) -> list[str]:
    """Sin repetir y en orden fijo. «Ninguna» y «prefiero no decirlo» no se combinan con otras."""
    lista = [condiciones] if isinstance(condiciones, str) else list(condiciones or [])
    lista = [c for c in ORDEN if c in set(lista)]
    if any(c in ESPECIFICAS for c in lista):
        lista = [c for c in lista if c in ESPECIFICAS]
    return lista[:1] if lista and lista[0] in ("ninguna", "prefiero_no_decir") else (lista or ["ninguna"])


def separar(texto: str | None) -> list[str]:
    """El texto guardado («tdah» o «tdah,dislexia») como lista."""
    return normalizar([c for c in (texto or "").split(",") if c])


def perfil_para(condiciones: list[str] | str) -> str:
    """Perfil de apoyo (ritmo) para una o varias condiciones: el de ritmo más corto."""
    perfiles = [PERFIL_POR_CONDICION[c] for c in normalizar(condiciones) if c in PERFIL_POR_CONDICION] or ["general"]
    return min(perfiles, key=lambda p: RITMO[p])


def camara_para(condiciones: list[str] | str) -> str:
    """Filtro de la cámara: TEA manda sobre TDAH (es el más prudente); el resto, estándar."""
    lista = normalizar(condiciones)
    return "tea" if "tea" in lista else "tdah" if "tdah" in lista else "estandar"


def _clave() -> str:
    return get_settings().condicion_key


def crear(db: Session, padre_id: str, nombre: str, edad: int, condicion: str | list[str]) -> dict:
    condiciones = normalizar(condicion)
    fila = db.execute(
        text(f"""INSERT INTO ninos (padre_id, nombre, edad, condicion_cifrada, perfil)
                 VALUES (CAST(:p AS uuid), :n, :e,
                         pgp_sym_encrypt(CAST(:c AS text), CAST(:k AS text)), :perfil)
                 RETURNING {_COLS}"""),
        {"p": padre_id, "n": nombre, "e": edad, "c": ",".join(condiciones),
         "k": _clave(), "perfil": perfil_para(condiciones)},
    ).mappings().one()
    # Sin esto, un niño con TDAH o TEA quedaba con el filtro «estándar» hasta que la familia lo cambiara
    if camara_para(condiciones) != "estandar":
        _ajustar_camara(db, padre_id, fila["id"], condiciones)
    db.commit()
    return dict(fila)


def listar(db: Session, padre_id: str) -> list[dict]:
    filas = db.execute(
        text(f"""SELECT {_COLS} FROM ninos
                 WHERE padre_id = CAST(:p AS uuid) ORDER BY creado_en"""),
        {"p": padre_id},
    ).mappings().all()
    return [dict(f) for f in filas]


def obtener(db: Session, padre_id: str, nino_id: str) -> dict | None:
    fila = db.execute(
        text(f"""SELECT {_COLS} FROM ninos
                 WHERE id = CAST(:id AS uuid) AND padre_id = CAST(:p AS uuid)"""),
        {"id": nino_id, "p": padre_id},
    ).mappings().first()
    return dict(fila) if fila else None


def actualizar(db: Session, padre_id: str, nino_id: str, datos: dict) -> dict | None:
    pedidas = datos.get("condiciones") or datos.get("condicion")
    condiciones = normalizar(pedidas) if pedidas else None
    condicion = ",".join(condiciones) if condiciones else None
    fila = db.execute(
        text(f"""UPDATE ninos SET
                   nombre = COALESCE(CAST(:n AS text), nombre),
                   edad   = COALESCE(CAST(:e AS smallint), edad),
                   condicion_cifrada = CASE WHEN CAST(:c AS text) IS NULL
                        THEN condicion_cifrada
                        ELSE pgp_sym_encrypt(CAST(:c AS text), CAST(:k AS text)) END,
                   perfil = COALESCE(CAST(:perfil AS text), perfil)
                 WHERE id = CAST(:id AS uuid) AND padre_id = CAST(:p AS uuid)
                 RETURNING {_COLS}"""),
        {"id": nino_id, "p": padre_id, "n": datos.get("nombre"), "e": datos.get("edad"),
         "c": condicion, "k": _clave(),
         "perfil": perfil_para(condiciones) if condiciones else None},
    ).mappings().first()
    if fila and condiciones:
        _ajustar_camara(db, padre_id, fila["id"], condiciones)
    db.commit()
    return dict(fila) if fila else None


def leer_condicion(db: Session, padre_id: str, nino_id: str) -> str | None:
    fila = db.execute(
        text("""SELECT pgp_sym_decrypt(condicion_cifrada, CAST(:k AS text)) AS condicion
                FROM ninos
                WHERE id = CAST(:id AS uuid) AND padre_id = CAST(:p AS uuid)"""),
        {"id": nino_id, "p": padre_id, "k": _clave()},
    ).mappings().first()
    return fila["condicion"] if fila else None


def eliminar(db: Session, padre_id: str, nino_id: str) -> bool:
    """Borrado definitivo. Las sesiones y respuestas caen en cascada."""
    fila = db.execute(
        text("""DELETE FROM ninos
                WHERE id = CAST(:id AS uuid) AND padre_id = CAST(:p AS uuid)
                RETURNING id"""),
        {"id": nino_id, "p": padre_id},
    ).first()
    db.commit()
    return fila is not None