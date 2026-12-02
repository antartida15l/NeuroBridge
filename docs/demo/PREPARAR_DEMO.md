# NeuroBridge · Preparar la demo con varias ventanas

Esta guía es la preparación. El guion de 5 minutos está en [`GUION_DEMO.md`](GUION_DEMO.md).
Todo corre **en local**. Las cuentas son de demo (`@example.com`) y no son cuentas de Google.

---

## 1. Cuentas

La contraseña es la misma para las tres: **`Demo-NeuroBridge-1`**

| Rol | Correo | PIN | Qué muestra |
|---|---|---|---|
| Familia (padre) | `demo.padre@example.com` | `1234` | Zona de padres, reportes, avisos en vivo y permisos |
| Niño | la misma cuenta del padre | — | El niño juega desde la cuenta de su familia y elige su perfil (**Luis**, Sofía o Mateo) |
| Especialista | `demo.especialista@example.com` | — | Solo ve a **Luis**, porque la familia le dio acceso. Tiene conversación, recomendación y videollamada |
| Admin | `demo.admin@example.com` | — | Solo ve datos agregados, cuentas, ejercicios y pistas |

> El niño no tiene una cuenta propia. Entra con la cuenta del padre y elige su perfil.
> El PIN `1234` abre la zona de adultos.

Si una contraseña no funciona, vuelve a correr la demo (paso 3). Así se recrean las tres cuentas.

---

## 2. Organizar Chrome: un perfil por rol

Cada rol va en un **perfil de Chrome** distinto (el ícono de tu foto, arriba a la derecha → *Agregar*).
Así las sesiones no se mezclan. El perfil puede tener una cuenta de Google o ninguna, da igual. Dentro de la app siempre se entra con **correo y contraseña de la tabla**, no con *Continuar con Google*.

| Perfil de Chrome | Ventana | Dirección | Entra como |
|---|---|---|---|
| **1 · Familia** | Ventana A: padre | `http://localhost:5173/?sinintro` | `demo.padre@example.com` → **Zona de padres** (PIN `1234`) → **En vivo** |
| **1 · Familia** | Ventana B: niño | `http://localhost:5173/?sinintro` | La misma cuenta → **Luis** → **Sumas** |
| **2 · Especialista** | una ventana | `http://localhost:5173/?sinintro` | `demo.especialista@example.com` |
| **3 · Admin** | una ventana | `http://localhost:5173/?sinintro` | `demo.admin@example.com` |

Consejos:
- Las ventanas A y B van en el **mismo perfil**, porque es la misma familia. Abre la B con `Ctrl+N` desde la A.
  - Pon la A a la izquierda y la B a la derecha (`Win + ←` / `Win + →`).
  - Mientras Luis juega en la B, la A muestra en **En vivo** que está jugando, su atención y los avisos.
- **Cámara:** dale *Permitir* en el perfil **Familia**, porque es donde juega el niño (candado de la barra → Cámara → Permitir). Los demás perfiles no la necesitan.
- **Aviso de demo:** en cada ventana nueva sale la ventana *Antes de empezar*. Marca la casilla y pulsa **Continuar**.
- **Sesión:** la sesión vive en memoria. Si recargas la página, puede pedirte entrar otra vez.
- `?sinintro` salta el video de la intro. Quítalo en la ventana donde empiezas la presentación si quieres mostrarlo.
- Pon cada perfil con su nombre y un color distinto: Familia, Especialista y Admin. Así no te confundes en el escenario.

---

## 3. Qué correr y en qué orden

Abre **Git Bash** en `C:\proyectos\NeuroBridge`. Usarás tres terminales.

### Terminal 1: base de datos y datos de la demo
```bash
cd /c/proyectos/NeuroBridge
docker compose up -d db                      # 1. enciende PostgreSQL
unset DATABASE_URL DATABASE_URL_TEST         # 2. evita que Windows cuelgue la conexión
cd backend
python -m app.scripts.demo --revisar         # 3a. solo revisa (BD, migraciones, ejercicios)
python -m app.scripts.demo --cita-en 20      # 3b. borra la demo anterior, carga las 3 cuentas y 6 semanas de historial,
                                             #     y agenda una videollamada que empieza en 20 min
```
Si `--revisar` marca migraciones pendientes, corre `alembic upgrade head` y repite.

### Terminal 2: backend
```bash
cd /c/proyectos/NeuroBridge/backend
unset DATABASE_URL DATABASE_URL_TEST
uvicorn app.main:app --reload                # http://localhost:8000
```

### Terminal 3: frontend
```bash
cd /c/proyectos/NeuroBridge/frontend
npm run dev                                  # http://localhost:5173
```

### Comprobar (opcional)
```bash
cd /c/proyectos/NeuroBridge/backend
python -m app.scripts.diagnostico            # revisa que todo responda
python -m app.scripts.cuentas                # lista los admins y cuántas cuentas hay de cada tipo
```

---

## 4. Lista final (10 minutos antes)

- [ ] Las tres terminales están abiertas y sin errores.
- [ ] Perfil **Familia**, ventana A: zona de padres abierta en **En vivo**.
- [ ] Perfil **Familia**, ventana B: sesión iniciada y Luis listo para elegir **Sumas**. La cámara está permitida.
- [ ] Perfil **Especialista**: sesión iniciada y Luis visible.
- [ ] Perfil **Admin**: sesión iniciada en el panel.
- [ ] Volumen arriba, zoom al 100 % y `F11` en la ventana que proyectas.
- [ ] Internet: solo hace falta para la guía con IA (Gemini) y para **Unirme** a la videollamada. Lo demás funciona sin red.

### Para repetir entre exposiciones
```bash
cd /c/proyectos/NeuroBridge/backend
python -m app.scripts.demo --cita-en 20      # ~20 s, deja todo como nuevo
```
Después vuelve a entrar en cada ventana. Las cuentas se recrean, así que las sesiones anteriores se cierran.

### Borrar la demo por completo
```bash
python -m app.scripts.limpiar_demo
```

---

## 5. Qué mostrar con cada ventana (resumen)

| Ventana | Momento del guion | Qué enseñar |
|---|---|---|
| Familia B (niño) | 1:30 – 2:45 | Jugar **Sumas**, el altavoz, **Dame una pista** y el candado con el PIN |
| Familia A (padre) | 2:45 – 3:45 | Mientras el niño juega, **En vivo**. Después, **Reporte** de 90 días, **Avisos** y **Permisos** |
| Especialista | 3:45 – 4:30 | Luis → **Reporte** (solo lectura), **Conversación** y **Llamadas** (**Unirme**) |
| Admin | extra, si sobra tiempo | **Resumen**, **Estadísticas** (solo datos agregados, sin nombres) y **Ejercicios** / pistas |

Con las ventanas ya abiertas no hace falta cerrar sesión durante la demo. Solo cambias de ventana.
