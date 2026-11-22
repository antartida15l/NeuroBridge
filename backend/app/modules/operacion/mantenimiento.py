"""Tareas periódicas. Ejecutar una vez al día:  python -m app.modules.operacion.mantenimiento
Solo imprime conteos: nunca ids, correos ni contenido."""
from app.db import SessionLocal
from app.modules.operacion import service


def main() -> None:
    with SessionLocal() as db:
        print(f"detalle purgado en {service.purgar_detalle(db)} sesiones")
        print(f"sesiones abandonadas cerradas: {service.cerrar_abandonadas(db)}")
        print(f"códigos de correo vencidos borrados: {service.limpiar_codigos(db)}")
        print(f"alertas antiguas borradas: {service.purgar_alertas(db)}")


if __name__ == "__main__":
    main()