from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings

MESES_DETALLE = 12


def _filas(db: Session, sql: str, params: dict) -> list[dict]:
    return [dict(f) for f in db.execute(text(sql), params).mappings().all()]


def exportar(db: Session, usuario_id: str) -> dict:
    """Todo lo que el sistema guarda de esta familia. Solo filtra por padre_id; nunca mezcla familias."""
    p = {"u": usuario_id, "k": get_settings().condicion_key}
    usuario = _filas(db, """SELECT email::text AS email, email_verificado, creado_en FROM usuarios
                            WHERE id = CAST(:u AS uuid)""", p)[0]
    consentimientos = _filas(db, """SELECT tipo, version, aceptado, fecha FROM consentimientos
                                    WHERE usuario_id = CAST(:u AS uuid) ORDER BY fecha""", p)
    ninos = _filas(db, """SELECT id::text AS id, nombre, edad,
                                 pgp_sym_decrypt(condicion_cifrada, CAST(:k AS text)) AS condicion,
                                 perfil, dominio, creado_en
                          FROM ninos WHERE padre_id = CAST(:u AS uuid) ORDER BY creado_en""", p)
    for n in ninos:
        n["condiciones"] = [c for c in (n["condicion"] or "").split(",") if c]  # «tdah,dislexia» → lista
        q = {"n": n["id"]}
        n["sesiones"] = _filas(db, """SELECT id::text AS id, inicio, fin, ajustes, kpi, detalle, nota
                                      FROM sesiones WHERE nino_id = CAST(:n AS uuid) ORDER BY inicio""", q)
        for s in n["sesiones"]:
            s["respuestas"] = _filas(db, """SELECT r.ejercicio_id::text AS ejercicio_id, e.codigo,
                                                    r.correcta, r.intentos, r.ms, r.creado
                                            FROM respuestas r JOIN ejercicios e ON e.id = r.ejercicio_id
                                            WHERE r.sesion_id = CAST(:s AS uuid) ORDER BY r.id""",
                                     {"s": s["id"]})
        n["accesos_especialista"] = _filas(db, """SELECT a.alcance, a.creado_en, a.expira_en, a.revocado_en
                                                  FROM accesos_especialista a
                                                  WHERE a.nino_id = CAST(:n AS uuid) ORDER BY a.creado_en""", q)
        n["alertas"] = _filas(db, """SELECT motivo, accion, t, creado_en FROM alertas_padres
                                     WHERE nino_id = CAST(:n AS uuid) ORDER BY creado_en""", q)
        n["auditoria_accesos"] = _filas(db, """SELECT accion, alcance, fecha FROM auditoria_accesos
                                               WHERE nino_id = CAST(:n AS uuid) ORDER BY fecha""", q)
    return {"cuenta": usuario, "consentimientos": consentimientos, "ninos": ninos}


def eliminar_cuenta(db: Session, usuario_id: str) -> bool:
    """Borrado definitivo. Las claves foráneas ON DELETE CASCADE eliminan niños, sesiones,
    respuestas, consentimientos, accesos, auditoría de sus niños y códigos de correo."""
    borrada = db.execute(text("DELETE FROM usuarios WHERE id = CAST(:u AS uuid) AND rol = 'padre' RETURNING 1"),
                         {"u": usuario_id}).first()
    db.commit()
    return borrada is not None


def purgar_detalle(db: Session, meses: int = MESES_DETALLE) -> int:
    """Vacía `detalle` de sesiones más antiguas que `meses`. `kpi`, `nota` y `respuestas` se conservan."""
    r = db.execute(text("""UPDATE sesiones SET detalle = '{}'::jsonb
                           WHERE inicio < now() - make_interval(months => :m) AND detalle <> '{}'::jsonb"""),
                   {"m": meses})
    db.commit()
    return r.rowcount


def limpiar_codigos(db: Session) -> int:
    r = db.execute(text("DELETE FROM codigos_email WHERE expira_en < now() - INTERVAL '1 day'"))
    db.commit()
    return r.rowcount


def cerrar_abandonadas(db: Session, horas: int = 12) -> int:
    """Sesiones que quedaron abiertas (pestaña cerrada) se cierran sin nota ni KPI inventados."""
    r = db.execute(text("""UPDATE sesiones SET fin = inicio
                           WHERE fin IS NULL AND inicio < now() - make_interval(hours => :h)"""),
                   {"h": horas})
    db.commit()
    return r.rowcount

def purgar_alertas(db: Session, dias: int = 90) -> int:
    """Las alertas son avisos del momento: se conservan 90 días. El resumen queda en el kpi de la sesión."""
    r = db.execute(text("DELETE FROM alertas_padres WHERE creado_en < now() - make_interval(days => :d)"),
                   {"d": dias})
    db.commit()
    return r.rowcount