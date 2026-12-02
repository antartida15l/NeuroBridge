"""Descarga fotos reales de dominio público (CC0 / Public Domain Mark) para los mundos del niño.

Uso (desde la raíz):  python scripts/imagenes_libres.py [--solo tema] [--rehacer clave]
Fuente: Openverse (api.openverse.org), que indexa Wikimedia Commons, Flickr (NASA, NOAA…) y otros.
Solo se aceptan licencias cc0 y pdm, así que no hay derechos de autor que respetar, pero se
guarda el autor y la fuente en catalogo.json por transparencia.

Cada foto se recorta al centro, se reduce a 320×320 y se guarda en WebP en
frontend/public/imagenes/<tema>/<clave>.webp. Sale del equipo solo la palabra buscada (en inglés),
nunca datos de nadie. Revisa siempre la hoja de contactos (hoja.jpg) antes de usarlas con niños.
"""
import argparse
import io
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parents[1]
DESTINO = RAIZ / "frontend" / "public" / "imagenes"
API = "https://api.openverse.org/v1/images/?"
UA = {"User-Agent": "NeuroBridge-demo/1.0 (imagenes educativas de dominio publico)"}
TAM = 320
# Palabras que delatan una foto inadecuada para niños
PROHIBIDAS = ("dead", "death", "necropsy", "blood", "hunt", "kill", "meat", "butcher", "skull", "war", "gun",
              "weapon", "injur", "sick", "disease", "carcass", "roadkill", "nude", "fight", "attack", "cage",
              "zoo keeper", "x-ray", "surgery", "slaughter", "fur trade", "trophy hunt", "spider", "snake")

# tema -> [(clave, nombre en español singular, plural, búsqueda en inglés)]
TEMAS = {
    "oceano": [("pez", "pez", "peces", "tropical fish"), ("delfin", "delfín", "delfines", "dolphin jumping"),
               ("tortuga", "tortuga", "tortugas", "green sea turtle"), ("pulpo", "pulpo", "pulpos", "octopus"),
               ("estrella", "estrella de mar", "estrellas de mar", "starfish")],
    "granja": [("perrito", "perrito", "perritos", "puppy"), ("gatito", "gatito", "gatitos", "kitten"),
               ("pollito", "pollito", "pollitos", "chick yellow"), ("conejo", "conejo", "conejos", "rabbit bunny"),
               ("vaca", "vaca", "vacas", "cow pasture")],
    "frutas": [("manzana", "manzana", "manzanas", "red apple fruit"), ("platano", "plátano", "plátanos", "banana fruit"),
               ("fresa", "fresa", "fresas", "strawberry"), ("naranja", "naranja", "naranjas", "orange fruit"),
               ("uvas", "racimo de uvas", "racimos de uvas", "grapes bunch")],
    "espacio": [("astronauta", "astronauta", "astronautas", "astronaut spacewalk"), ("cohete", "cohete", "cohetes", "rocket launch"),
                ("luna", "luna", "lunas", "full moon"), ("tierra", "planeta Tierra", "planetas", "earth from space"),
                ("saturno", "Saturno", "Saturnos", "saturn planet")],
    "dinos": [("trex", "tiranosaurio", "tiranosaurios", "tyrannosaurus rex model"), ("triceratops", "triceratops", "triceratops", "triceratops model"),
              ("estegosaurio", "estegosaurio", "estegosaurios", "stegosaurus model"), ("diplodocus", "cuello largo", "cuellos largos", "brachiosaurus model"),
              ("huevo", "huevo de dino", "huevos de dino", "dinosaur egg")],
    "vehiculos": [("auto", "auto", "autos", "red car"), ("tren", "tren", "trenes", "steam train"),
                  ("avion", "avión", "aviones", "airplane sky"), ("bus", "bus escolar", "buses escolares", "yellow school bus"),
                  ("velero", "velero", "veleros", "sailboat")],
    "selva": [("leon", "león", "leones", "lion"), ("elefante", "elefante", "elefantes", "elephant"),
              ("jirafa", "jirafa", "jirafas", "giraffe"), ("mono", "mono", "monos", "monkey"),
              ("tigre", "tigre", "tigres", "tiger")],
    "heroes": [("bombero", "casco de bombero", "cascos de bombero", "firefighter helmet"), ("camion", "camión de bomberos", "camiones de bomberos", "fire truck"),
               ("astronauta2", "transbordador", "transbordadores", "space shuttle launch"), ("rescate", "helicóptero", "helicópteros", "rescue helicopter"),
               ("robot", "robot", "robots", "robot toy")],
    "deportes": [("futbol", "pelota de fútbol", "pelotas de fútbol", "soccer ball"), ("basquet", "pelota de básquet", "pelotas de básquet", "basketball ball"),
                 ("bici", "bicicleta", "bicicletas", "bicycle"), ("cometa", "cometa", "cometas", "kite flying"),
                 ("trofeo", "trofeo", "trofeos", "trophy cup")],
}
# Compañeros que el niño puede elegir (fotos de crías: crecen con él)
COMPANEROS = [("perrito", "puppy"), ("gatito", "kitten"), ("conejo", "bunny"), ("panda", "panda"),
              ("buho", "owl"), ("pinguino", "penguin"), ("zorro", "fox"), ("tortuga", "tortoise")]


def buscar(q: str) -> list[dict]:
    params = urllib.parse.urlencode({"q": q, "license": "cc0,pdm", "page_size": 20, "mature": "false"})
    with urllib.request.urlopen(urllib.request.Request(API + params, headers=UA), timeout=30) as r:
        return json.load(r)["results"]


def apta(r: dict) -> bool:
    t = f"{r.get('title', '')} {' '.join(x.get('name', '') for x in r.get('tags') or [])}".lower()
    return (not any(re.search(rf"{re.escape(p)}", t) for p in PROHIBIDAS) and (r.get("width") or 0) >= 400 and (r.get("height") or 0) >= 300
            and not r["url"].lower().endswith((".svg", ".gif", ".tif", ".tiff")))


def descargar(url: str) -> Image.Image:
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
        datos = r.read(15_000_000)
    img = Image.open(io.BytesIO(datos))
    img.load()
    return img.convert("RGB")


def cuadrar(img: Image.Image) -> Image.Image:
    w, h = img.size
    lado = min(w, h)
    caja = ((w - lado) // 2, (h - lado) // 2, (w + lado) // 2, (h + lado) // 2)
    return img.crop(caja).resize((TAM, TAM), Image.LANCZOS)


def obtener(carpeta: Path, clave: str, q: str, saltar: int = 0) -> dict | None:
    for intento in range(3):
        try:
            candidatas = [r for r in buscar(q) if apta(r)]
            break
        except Exception as e:  # noqa: BLE001
            print("   reintento", q, type(e).__name__)
            time.sleep(3 * (intento + 1))
    else:
        return None
    for r in candidatas[saltar:]:
        try:
            img = cuadrar(descargar(r["url"]))
        except Exception:  # noqa: BLE001
            continue
        carpeta.mkdir(parents=True, exist_ok=True)
        img.save(carpeta / f"{clave}.webp", "WEBP", quality=80)
        return {"autor": r.get("creator") or "desconocido", "licencia": r["license"], "fuente": r.get("foreign_landing_url") or r["url"]}
    return None


def hoja(catalogo: dict) -> None:
    """Hoja de contactos para revisar todas las fotos de un vistazo."""
    items = [(t, i["clave"]) for t, d in catalogo["temas"].items() for i in d["items"]]
    items += [("companeros", c["clave"]) for c in catalogo["companeros"]]
    cols, celda = 10, 130
    filas = (len(items) + cols - 1) // cols
    lienzo = Image.new("RGB", (cols * celda, filas * (celda + 18)), "white")
    dib = ImageDraw.Draw(lienzo)
    for k, (t, c) in enumerate(items):
        x, y = (k % cols) * celda, (k // cols) * (celda + 18)
        p = DESTINO / t / f"{c}.webp"
        if p.exists():
            lienzo.paste(Image.open(p).resize((celda - 6, celda - 6)), (x + 3, y + 3))
        dib.text((x + 4, y + celda - 2), f"{t[:6]}/{c}", fill="black")
    lienzo.save(RAIZ / "scripts" / "hoja_imagenes.jpg", quality=70)


def creditos(catalogo: dict) -> None:
    """Lista pública de autores y fuentes (no es obligatoria en dominio público, pero es lo correcto)."""
    lineas = ["# Créditos de las imágenes", "",
              "Todas son de dominio público (CC0 o Public Domain Mark), obtenidas con `scripts/imagenes_libres.py`.", "",
              "| Imagen | Autor | Licencia | Fuente |", "|---|---|---|---|"]
    for tema, d in catalogo["temas"].items():
        for i in d["items"]:
            lineas.append(f"| {tema}/{i['clave']} | {i['autor']} | {i['licencia']} | {i['fuente']} |")
    for c in catalogo["companeros"]:
        lineas.append(f"| companeros/{c['clave']} | {c['autor']} | {c['licencia']} | {c['fuente']} |")
    (RAIZ / "docs" / "legal" / "creditos_imagenes.md").write_text(chr(10).join(lineas) + chr(10), encoding="utf-8")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--solo")
    ap.add_argument("--rehacer", action="append", default=[], help="tema/clave[:saltar] para cambiar una foto")
    a = ap.parse_args()
    ruta_cat = DESTINO / "catalogo.json"
    catalogo = json.loads(ruta_cat.read_text(encoding="utf-8")) if ruta_cat.exists() else {"temas": {}, "companeros": []}
    rehacer = {x.split(":")[0]: int(x.split(":")[1]) if ":" in x else 1 for x in a.rehacer}

    for tema, items in TEMAS.items():
        if a.solo and a.solo != tema:
            continue
        previo = {i["clave"]: i for i in catalogo["temas"].get(tema, {}).get("items", [])}
        salida = []
        for clave, sing, plur, q in items:
            ident = f"{tema}/{clave}"
            if clave in previo and (DESTINO / tema / f"{clave}.webp").exists() and ident not in rehacer:
                salida.append(previo[clave])
                continue
            credito = obtener(DESTINO / tema, clave, q, rehacer.get(ident, 0))
            print(("OK " if credito else "-- ") + ident)
            if credito:
                salida.append({"clave": clave, "singular": sing, "plural": plur, "src": f"imagenes/{tema}/{clave}.webp", **credito})
        catalogo["temas"][tema] = {"items": salida}

    if not a.solo:
        previo = {c["clave"]: c for c in catalogo.get("companeros", [])}
        salida = []
        for clave, q in COMPANEROS:
            ident = f"companeros/{clave}"
            if clave in previo and (DESTINO / "companeros" / f"{clave}.webp").exists() and ident not in rehacer:
                salida.append(previo[clave])
                continue
            credito = obtener(DESTINO / "companeros", clave, q, rehacer.get(ident, 0))
            print(("OK " if credito else "-- ") + ident)
            if credito:
                salida.append({"clave": clave, "src": f"imagenes/companeros/{clave}.webp", **credito})
        catalogo["companeros"] = salida

    ruta_cat.write_text(json.dumps(catalogo, ensure_ascii=False, indent=1), encoding="utf-8")
    hoja(catalogo)
    creditos(catalogo)
    print("Listo. Revisa", RAIZ / "scripts" / "hoja_imagenes.jpg")


if __name__ == "__main__":
    main()
