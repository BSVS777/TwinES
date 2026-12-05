"""Builds the Plan de Pruebas."""
from __future__ import annotations

from common import *  # noqa: F401,F403
from docx_kit import Doc

TEMPLATE_CASE = ["Código", "Hardware y software", "Sistema operativo", "Navegador", "Resolución", "Comentarios", "Nombre", "Descripción",
                 "Encargado", "Precondiciones", "Pasos", "Resultados esperados", "Éxito", "Fracaso", "Prioridad", "Notas"]
TEMPLATE_DEFECT = ["Código", "Hardware y software", "Sistema operativo", "Navegador", "Resolución", "Comentarios", "Nombre", "Descripción",
                   "Encargado", "Precondiciones", "Pasos", "Resultado esperado", "Resultado obtenido", "Prioridad", "Severidad", "Notas"]


def front_matter(d: Doc, title: str, with_members: bool) -> None:
    d.cover(title, [(COORD, "Coordinador"), (DEV, "integrante")], PROFESSOR, DELIVERY, PROJECT, GROUP)
    d.h1("Datos generales")
    pairs = [("Nombre del proyecto", PROJECT), ("Nombre del grupo", GROUP)]
    if with_members:
        pairs.append(("Nombres de los integrantes del grupo", MEMBER_LINE))
    pairs.append(("Objetivo del sistema", SYSTEM_OBJECTIVE))
    d.kv_table(pairs, label_w=4.6, caption="Datos generales del proyecto")
    d.p(f"Curso: {COURSE}, Ingeniería en Software, Universidad Técnica Nacional. Profesor: {PROFESSOR}. Fecha de entrega y defensa: {DELIVERY}.", size=10)
    d.h1("Equipo de trabajo")
    rows = [(f"{n} (Coordinador)" if r else n, e, t) for n, r, e, t in MEMBERS]
    d.table(["Nombre del alumno", "E-mail UTN", "Teléfono de contacto"], rows, [6.2, 6.2, 4.2], caption="Equipo de trabajo")
    d.page_break()
    d.toc()


def build(ev: dict) -> Doc:
    d = Doc(PLAN_HEADER)
    front_matter(d, PLAN_TITLE, True)
    vt = ev["vitest"]
    pw = ev["pw"]

    # ------------------------------------------------------------------ 3 Introducción
    d.h1("3. Introducción")
    d.h2("3.1 Propósito")
    d.p("Este Plan de Pruebas define cómo se verificará la calidad del MVP de TwinES: qué se prueba, con qué técnicas y herramientas, quién lo hace, "
        "en qué plazos y con qué criterios se decide que una prueba es exitosa. Se redactó al cierre del ciclo de desarrollo, con el código de la aplicación "
        "ya congelado funcionalmente, y por eso las cifras de ejecución que aparecen aquí (duraciones de las suites, cantidad de escenarios) son mediciones "
        "reales y no estimaciones; los resultados detallados de cada corrida se reportan en el Informe de Pruebas.")
    d.p("**Objetivos del plan.**", keep_next=True)
    d.bullets([
        "Verificar que los 172 escenarios de las especificaciones (módulos AUTH, VEH, HLT, MNT, VIEW, THEME y ASSET) tienen al menos una prueba automatizada o una verificación manual.",
        "Comprobar que los controles de seguridad implementados (contraseñas, sesiones, bloqueo, CSRF, autorización por rol y aislamiento de propiedad) se comportan como se diseñaron y que las dependencias no introducen vulnerabilidades conocidas en producción.",
        "Evaluar la usabilidad y la accesibilidad de los flujos principales del propietario y del técnico.",
        "Registrar los defectos con una plantilla uniforme, clasificarlos por severidad y prioridad, y demostrar su corrección con pruebas de regresión.",
        "Dejar evidencia reproducible (comandos, versiones, resultados y capturas) para cada afirmación del Informe de Pruebas.",
    ])
    d.p("**Requisitos de documentación.** El proyecto entrega este Plan de Pruebas y el Informe de Pruebas con sus anexos: formato de defectos, listas de chequeo, casos de prueba representativos e índice de evidencias. "
        "Los casos de prueba y los defectos usan las dos plantillas del curso (apartado 4.6, «Plantillas»). Las pruebas automatizadas se identifican con el código del escenario de la especificación en su título (por ejemplo `AUTH-10`), "
        "y la matriz `docs/testing/traceability.md` relaciona cada escenario con las pruebas que lo demuestran.")
    d.p("**Definición de la estrategia.** Se aplica una estrategia por capas: la mayor parte de las reglas se prueba en el nivel más bajo y rápido posible (unitarias, integración con SQLite y componentes), "
        "los flujos críticos se recorren de extremo a extremo en un navegador real con Playwright, y lo que una aserción no puede juzgar (aspecto del modelo 3D, movimiento, comprensión del usuario) se cubre con "
        "verificaciones manuales, inspección heurística y, cuando se ejecuten, sesiones con usuarios. La seguridad se verifica con pruebas de la API, revisión del código y `npm audit`.")
    d.p("**Identificación de recursos.** Dos integrantes, un equipo Windows 11 con Node 24, Vitest, Playwright (Chromium) y las demás herramientas del apartado 4.4. El detalle está en el apartado 3.2.")
    d.p("**Estimación de plazos.** El ciclo de pruebas se planifica entre el 2026-11-15 y el 2026-12-04 (apartado 4.5). La entrega y defensa es el sábado 5 de diciembre de 2026.")
    d.p("**Proyección de entregables.**", keep_next=True)
    d.table(["Entregable", "Contenido", "Momento previsto"],
            [("Plan de Pruebas (este documento)", "Estrategia, alcance, roles, herramientas, calendario y criterios de evaluación", "Entrega del 2026-12-05"),
             ("Suites automatizadas", "Pruebas unitarias, de integración, de componentes y E2E, versionadas en `twines/tests/`", "Construidas entre el 2026-11-19 y el 2026-11-28"),
             ("Evidencia de ejecución", "Salidas de Vitest, cobertura, ESLint, TypeScript, npm audit y Playwright", "Corrida completa del 2026-12-04"),
             ("Registro de defectos y revisión de seguridad", "26 defectos con plantilla del curso y hallazgos SEC-01 a SEC-12", "Ciclo 4 y cierre"),
             ("Evidencia de usabilidad", "Inspección heurística, indicadores de accesibilidad y capturas", "Inspección del 2026-12-04"),
             ("Informe de Pruebas con anexos", "Resultados, evaluación frente a los criterios del apartado 4.6, recomendaciones, defectos, listas de chequeo y casos", "Entrega del 2026-12-05")],
            [4.2, 8.2, 4.2], caption="Proyección de entregables")

    d.h2("3.2 Alcance")
    d.p("**Recursos que el plan requiere.**", keep_next=True)
    d.table(["Recurso", "Descripción"],
            [("Personas", f"{COORD} (coordinador y líder de pruebas) y {DEV} (desarrollador e ingeniero de automatización)."),
             ("Equipo", "Estación de trabajo con Windows 11 Pro (10.0.26200) y Node v24.21.0."),
             ("Software de prueba", "Vitest 5.1.1, Testing Library, cobertura v8, Playwright 1.65.1 (Chromium), ESLint 9.39.5, TypeScript 5.9.3 y `npm audit` (apartado 4.4)."),
             ("Aplicación bajo prueba", "TwinES MVP: Next.js 16.4.6, React 19.3.0, Prisma 7.10.1 con SQLite (adaptador better-sqlite3) y three.js; código en `twines/`."),
             ("Datos de prueba", "Siembra de datos de la aplicación (`npm run db:seed`): cuentas de propietario y técnico y seis vehículos de demostración; las contraseñas provienen del entorno, no del repositorio."),
             ("Especificaciones", "`openspec/specs/*/spec.md` y `openspec/changes/visual-polish-3d-brand/specs/*/spec.md`, con 172 escenarios identificados.")],
            [3.6, 13.0], caption="Recursos requeridos")
    d.p("**Áreas de responsabilidad.** El Líder de pruebas planifica, diseña los casos, ejecuta las pruebas funcionales manuales y exploratorias, evalúa la usabilidad, gestiona los defectos y redacta el informe. "
        "El Ingeniero de automatización construye y mantiene las pruebas unitarias, de integración, de componentes y E2E, realiza la revisión de seguridad, corrige los defectos y ejecuta la regresión (apartado 4.1).")
    d.p("**Etapas.** Planificación; preparación del entorno y las herramientas; revisión estática de especificaciones; ciclo 1 (unitarias e integración); ciclo 2 (componentes y E2E); ciclo 3 (vista 3D, temas y activos); "
        "ciclo 4 (exploratorias, usabilidad y seguridad); regresión final, cierre e informe. Las fechas están en el apartado 4.5.")
    d.p("**Alcance por módulo.**", keep_next=True)
    rows = []
    scope = {
        "AUTH": ("Sí: registro, inicio y cierre de sesión, cookie, bloqueo por fallos, redirección, API sin sesión, acceso por rol.", "Recuperación de contraseña, autenticación multifactor, cuentas de técnico autoservicio (no existen en el MVP)."),
        "VEH": ("Sí: registro, validación, líneas base, aislamiento por propietario, kilometraje, eliminación, búsqueda por placa y registro de servicio del técnico.", "Importación masiva y fotos del vehículo (no existen en el MVP)."),
        "HLT": ("Sí: catálogo de 8 piezas, razón de uso, umbrales, restante y vencido, peor estado y estimador por reglas.", "Predicciones con inteligencia artificial (trabajo futuro)."),
        "MNT": ("Sí: fecha y kilometraje de vencimiento, piezas solo por tiempo, próximo mantenimiento y recálculo tras un servicio.", "Intervalos específicos del fabricante y catálogo de piezas (trabajo futuro)."),
        "VIEW": ("Sí: resumen, lista, vista 3D, diagrama 2D, respaldo sin WebGL, movimiento reducido, drill-down por sistema y accesibilidad del visor.", "Reparaciones guiadas (trabajo futuro); calidad en GPU reales (se usó renderizado de software)."),
        "THEME": ("Sí: logotipo, tema claro, oscuro y del sistema, persistencia, ausencia de parpadeo, contraste, tipografía autoalojada.", "Otros idiomas o temas adicionales."),
        "ASSET": ("Sí: contrato de los GLB, manifiesto, resolución de carrocerías, carga sin terceros y respaldo ante fallos.", "Regeneración con Blender 5.2.x (ASSET-36): verificación manual M-10, no automatizada."),
    }
    for code, desc, n in MODULES:
        rows.append((code, desc, str(n), scope[code][0], scope[code][1]))
    d.table(["Módulo", "Descripción", "Escenarios", "Dentro del alcance", "Fuera del alcance"], rows, [1.6, 4.0, 1.6, 5.2, 4.2],
            caption="Alcance por módulo", size=8.5, align_center_cols=(2,))
    d.p("**Fuera del alcance en general:** pruebas de carga y rendimiento (la inspección de usabilidad usó el servidor de desarrollo, por lo que la velocidad de carga no se evaluó), navegadores distintos de Chromium, "
        "dispositivos táctiles reales, lectores de pantalla, despliegue a producción y envío de correos.")
    d.p("**Riesgos potenciales.**", keep_next=True)
    d.table(["#", "Riesgo", "Probabilidad", "Impacto", "Mitigación"],
            [("R1", "El aspecto y el movimiento del modelo 3D no pueden juzgarse con aserciones automáticas.", "Alta", "Medio", "Verificaciones manuales M-1 a M-12, capturas de firma e inspección de usabilidad."),
             ("R2", "Equipo de solo dos personas y ventana de tres semanas: poco margen para repetir ciclos.", "Alta", "Alto", "Automatizar lo repetible, priorizar flujos críticos y congelar funcionalidades el 2026-11-28."),
             ("R3", "Pruebas E2E inestables por tiempos de carga del 3D.", "Media", "Medio", "Esperas por condición en lugar de tiempos fijos, repeticiones con `--repeat-each` y reporte de pruebas inestables (la corrida del 2026-12-04 registra 0)."),
             ("R4", "Dependencias con vulnerabilidades conocidas (`npm audit`).", "Media", "Alto", "Ejecutar `npm audit` en el cierre, analizar la exposición real (producción o desarrollo) y registrar los hallazgos como SEC-12."),
             ("R5", "Dependencia de la fecha actual en las reglas de estado y vencimiento.", "Media", "Medio", "Reloj inyectable y `TWINES_FIXED_TODAY` solo en desarrollo y pruebas; la siembra mide las líneas base respecto de la fecha de ejecución."),
             ("R6", "La inspección heurística la realiza un solo evaluador, con severidades provisionales.", "Alta", "Medio", "Declarar la limitación, planificar sesiones con usuarios y confirmar o ajustar cada hallazgo tras ellas."),
             ("R7", "Base SQLite de un solo archivo compartida por las pruebas de integración y E2E.", "Media", "Medio", "Integración sin paralelismo entre archivos y `e2e.db` recreada, migrada y sembrada en cada corrida."),
             ("R8", "La regeneración de modelos requiere Blender 5.2.x, ausente en otros equipos.", "Baja", "Medio", "Verificación manual M-10 y contrato de activos verificado en `npm test` sobre los GLB versionados."),
             ("R9", "Defectos hallados al final del ciclo sin tiempo de corrección.", "Media", "Alto", "Clasificar por severidad y prioridad, corregir primero Crítica y Mayor, y documentar los abiertos con su decisión.")],
            [0.9, 5.6, 1.9, 1.6, 6.6], caption="Matriz de riesgos del plan de pruebas", size=8.5, align_center_cols=(0, 2, 3))

    # ------------------------------------------------------------------ 4 Estrategia
    d.h1("4. Estrategia de pruebas", page_break_before=True)
    d.p("Esta sección describe cómo se alcanzarán los objetivos de la prueba: quién participa, qué tipos de prueba se aplican y con qué técnica, herramienta, nivel y criterios, qué se entrega, "
        "con qué herramientas, en qué calendario y con qué criterios de evaluación.")
    d.h2("4.1 Roles y responsabilidades del equipo de pruebas")
    d.p("R: responsable de ejecutar; A: responsable final (rinde cuentas); C: consultado; I: informado.", size=10)
    d.table(["Actividad", f"{COORD} (Líder de pruebas, Coordinador)", f"{DEV} (Desarrollador e ingeniero de automatización)", f"{PROFESSOR} (profesor)"],
            [("Planificación y estrategia de pruebas", "A / R", "C", "I"),
             ("Diseño de casos de prueba y plantillas", "A / R", "C", "I"),
             ("Entorno y herramientas de prueba", "C", "A / R", "I"),
             ("Pruebas unitarias, de integración y de componentes", "C", "A / R", "I"),
             ("Pruebas funcionales E2E (Playwright)", "C", "A / R", "I"),
             ("Pruebas funcionales manuales y exploratorias", "A / R", "C", "I"),
             ("Pruebas de seguridad (API y revisión del código)", "C", "A / R", "I"),
             ("Pruebas de usabilidad y accesibilidad", "A / R", "C", "I"),
             ("Gestión de defectos (registro, clasificación, seguimiento)", "A / R", "C", "I"),
             ("Corrección de defectos", "C", "A / R", "I"),
             ("Pruebas de regresión", "C", "A / R", "I"),
             ("Informe de pruebas y evaluación", "A / R", "C", "I"),
             ("Entrega y defensa", "A / R", "R", "Evalúa")],
            [6.0, 3.8, 4.2, 2.6], caption="Roles y responsabilidades (matriz RACI)", size=9, align_center_cols=(1, 2, 3))
    d.p("El control de versiones muestra una única cuenta de autor (`BSVS777`); la asignación de actividades de esta matriz sigue los roles acordados por el grupo y no se deriva de la autoría de los commits.", size=10)

    d.h2("4.2 Tipos de pruebas a aplicar")
    d.p("Cada tipo de prueba se describe con su objetivo, las técnicas de diseño de casos que realmente usan las pruebas existentes, ejemplos reales por nombre de prueba, nivel, herramienta, responsable y criterios de entrada y salida. "
        "Los criterios numéricos de aceptación están en el apartado 4.6.")
    types = [
        ("Revisión estática", [
            ("Objetivo", "Detectar defectos sin ejecutar el sistema: ambigüedades en las especificaciones, incumplimiento de reglas de estilo y errores de tipos."),
            ("Técnica", "Revisión de especificaciones y diseño con OpenSpec (escenarios identificados con código); análisis estático con ESLint y verificación de tipos con TypeScript (`tsc --noEmit`); lectura del código para la revisión de seguridad."),
            ("Ejemplos reales", "Escenario `HLT-06 Threshold boundaries` revisado antes de su implementación; `npm run lint` y `npx tsc --noEmit` en el cierre."),
            ("Nivel y herramienta", "Código fuente y especificaciones. ESLint 9.39.5, TypeScript 5.9.3, revisión manual."),
            ("Responsable", "Ambos (revisión de especificaciones); Bernal (ESLint, TypeScript y revisión de seguridad)."),
            ("Criterio de entrada", "Especificación o código disponible en el repositorio."),
            ("Criterio de salida", "ESLint sin problemas y TypeScript sin errores; observaciones de la revisión registradas."),
        ]),
        ("Pruebas unitarias", [
            ("Objetivo", "Verificar las reglas del dominio, los casos de uso y los manejadores HTTP de forma aislada, con dobles en memoria."),
            ("Técnica", "Análisis de valores límite, partición de equivalencia, transición de estados y tabla de decisión."),
            ("Ejemplos reales", "Valores límite: `HLT-06 maps ratio 0.4999 to green` y `maps ratio 0.5 to yellow` (`status.test.ts`); `VEH-03 accepts 0 and 1,000,000, rejects -1 and 1,000,001` (`vehicle.test.ts`). "
                                "Partición de equivalencia: placas inválidas `ABC;--`, `<b>`, `AB C` en `plateSearchSchema`. Transición de estados: `VIEW-29 walks the whole cycle: open, arrive, close, arrive back` (`focus-machine.test.ts`). "
                                "Tabla de decisión: rol y operación en `VEH-17 refuses a technician with Forbidden` y `AUTH-15 refuses an owner with Forbidden`."),
            ("Nivel y herramienta", "Unidad (proyecto `unit`, entorno node). Vitest 5.1.1 y cobertura v8."),
            ("Responsable", "Bernal Santiago Vargas Solís."),
            ("Criterio de entrada", "Escenario especificado; según la práctica del proyecto, la prueba se escribe primero y se observa fallar antes de implementar."),
            ("Criterio de salida", "100 % de las pruebas aprobadas y cobertura de al menos 80 % en sentencias, ramas, funciones y líneas de las capas medidas."),
        ]),
        ("Pruebas de integración", [
            ("Objetivo", "Verificar los repositorios de Prisma contra una base SQLite real: operaciones CRUD, transacciones y comportamiento ante concurrencia."),
            ("Técnica", "Partición de equivalencia y pruebas de concurrencia (condiciones de carrera) con datos preparados por prueba."),
            ("Ejemplos reales", "`does not lose any of 10 concurrent failures for one email`; `VEH-09 refuses a value below the stored one even when the caller read the old value earlier`."),
            ("Nivel y herramienta", "Integración (proyecto `integration`, SQLite `file:./test-integration.db`, sin paralelismo entre archivos). Vitest."),
            ("Responsable", "Bernal Santiago Vargas Solís."),
            ("Criterio de entrada", "Esquema migrado en la base de pruebas mediante la preparación global de la suite."),
            ("Criterio de salida", "100 % de las pruebas aprobadas."),
        ]),
        ("Pruebas de componentes", [
            ("Objetivo", "Verificar los componentes de React (formularios, lista de piezas, visor 3D simulado, diagrama 2D) y su accesibilidad en jsdom."),
            ("Técnica", "Partición de equivalencia (entradas válidas e inválidas de formularios), transición de estados (confirmación de eliminación en dos pasos) y verificación de contraste (WCAG AA)."),
            ("Ejemplos reales", "`AUTH-10 shows the lockout message from a 429 response` (`sign-in-form.test.tsx`); `VEH-10 asks for confirmation before anything is deleted`; `VIEW-02 never relies on color alone: every item pairs the status text with a color swatch`."),
            ("Nivel y herramienta", "Componente (proyecto `component`, jsdom). Vitest y Testing Library."),
            ("Responsable", "Bernal Santiago Vargas Solís."),
            ("Criterio de entrada", "Componente implementado y escenario identificado."),
            ("Criterio de salida", "100 % de las pruebas aprobadas."),
        ]),
        ("Pruebas funcionales E2E", [
            ("Objetivo", "Comprobar los flujos críticos en el navegador real contra el build de producción: autenticación, registro y gestión de vehículos, vista de salud, flujo del técnico, temas y seguridad de la API."),
            ("Técnica", "Pruebas basadas en escenarios, valores límite (5.º y 6.º intento de inicio de sesión), tabla de decisión (método y ruta frente a sesión y rol) y pruebas exploratorias manuales."),
            ("Ejemplos reales", "`AUTH-10 the sixth sign-in is locked out after five failures, even with the correct password`; `VEH-16 a technician records a serviced part: mileage and baseline update and the part turns green`; "
                                "`VIEW-06 and ASSET-17 without WebGL a 2D diagram with 8 colored zones is shown…`."),
            ("Nivel y herramienta", "Sistema (navegador). Playwright 1.65.1, Chromium con el perfil Desktop Chrome (1280x720), un trabajador, build de producción servido con `next start` en el puerto 3200 sobre `e2e.db`."),
            ("Responsable", "Bernal (automatización); Josué David (exploración manual y reporte de defectos)."),
            ("Criterio de entrada", "Pruebas de nivel inferior en verde; `e2e.db` recreada, migrada y sembrada con contraseñas aleatorias de la corrida."),
            ("Criterio de salida", "100 % de los casos críticos y de prioridad alta y al menos 95 % del total; ningún defecto abierto de severidad Crítica o Mayor."),
        ]),
        ("Pruebas de regresión", [
            ("Objetivo", "Asegurar que cada corrección no rompe lo ya probado y que cada defecto cerrado queda protegido por una prueba."),
            ("Técnica", "Reejecución de la suite completa tras las correcciones y prueba de regresión dedicada por defecto (se escribe o se conserva en el mismo commit de la corrección)."),
            ("Ejemplos reales", "DEF-05 (cierre de sesión con 500): `reads from its cookies instead of building a second request from it` y el E2E `AUTH-12 after sign-out the old session cookie…`; "
                                "DEF-26 (página raíz): `sends a visitor without a session straight to the styled sign-in page`."),
            ("Nivel y herramienta", "Todos los niveles. Vitest y Playwright."),
            ("Responsable", "Bernal Santiago Vargas Solís (corrección y regresión); Josué David (verificación del defecto)."),
            ("Criterio de entrada", "Defecto corregido en un commit con su prueba."),
            ("Criterio de salida", "100 % de la suite anterior aprobada tras cada corrección y 100 % de los defectos cerrados con prueba de regresión."),
        ]),
        ("Pruebas de seguridad", [
            ("Objetivo", "Verificar autenticación, autorización, aislamiento de propiedad, defensa CSRF, protección de sesión, validación de entradas y exposición a vulnerabilidades de dependencias."),
            ("Técnica", "Pruebas de la API a nivel HTTP (E2E y manejadores unitarios), revisión del código contra OWASP Top 10 (2021), tabla de decisión (rol contra endpoint) y `npm audit`."),
            ("Ejemplos reales", "`AUTH-14 anonymous calls to the vehicle and technician APIs are answered with 401`; `VEH-12 and VEH-13 an owner cannot read, edit or delete another owner's vehicle (404)…`; "
                                "`origin check: a foreign or missing Origin on a mutating call is refused with 403 and changes nothing`."),
            ("Nivel y herramienta", "Sistema y revisión de código. Playwright (solicitudes HTTP), Vitest, `npm audit`."),
            ("Responsable", "Bernal Santiago Vargas Solís (revisión y pruebas); Josué David (registro de hallazgos)."),
            ("Criterio de entrada", "Aplicación compilada y revisión del código disponible."),
            ("Criterio de salida", "100 % de las pruebas de seguridad de la API aprobadas, ningún hallazgo abierto de riesgo Alto y ninguna vulnerabilidad crítica o alta en `npm audit` para las dependencias de producción."),
        ]),
        ("Pruebas de usabilidad y accesibilidad", [
            ("Objetivo", "Detectar problemas de uso en los flujos del propietario y del técnico, y medir indicadores de accesibilidad."),
            ("Técnica", "Evaluación heurística de Nielsen (10 heurísticas, severidad 0 a 4), análisis de tareas (acciones, vistas de pantalla, completitud con teclado), verificaciones automáticas de accesibilidad con axe-core y Playwright, "
                        "y sesiones con usuarios (tareas, SEQ y SUS) preparadas con un protocolo."),
            ("Ejemplos reales", "Tarea «Averiguar qué pieza necesita atención primero»; indicador «Tarea 1 completada solo con Tab/Enter»; regla `label-content-name-mismatch` de axe-core."),
            ("Nivel y herramienta", "Sistema (interfaz). Chromium 159.0.8154.6 con Playwright 1.65.1 y axe-core 4.14.1; cuestionario SUS y pregunta SEQ en las sesiones."),
            ("Responsable", "Josué David Solís Gamboa (evaluación y sesiones); Bernal (medición automatizada)."),
            ("Criterio de entrada", "Aplicación con datos de demostración y pantallas del propietario disponibles."),
            ("Criterio de salida", "Al menos 80 % de éxito en las tareas y SUS de al menos 68 cuando se ejecuten las sesiones; ningún hallazgo heurístico abierto de severidad 3 o 4; 100 % de las tareas completables con teclado y contraste AA de al menos 4,5:1."),
        ]),
    ]
    for title, rows in types:
        d.h3(title)
        d.kv_table(rows, label_w=3.6, size=9, caption=f"Ficha del tipo de prueba: {title}")

    d.h3("Gestión de defectos")
    d.p("Cada defecto se registra con la plantilla «Defectos» del curso (apartado 4.6). Ciclo de vida: **Nuevo** (reportado con pasos reproducibles) → **Asignado** (a un encargado) → **En corrección** → "
        "**Corregido** (commit con su prueba de regresión) → **Verificado** (la suite completa se reejecuta) → **Cerrado**. Un defecto que no se corrige queda **Abierto** con su decisión documentada (aceptado, diferido o pendiente).")
    d.table(["Severidad", "Definición"],
            [("Crítica", "Pérdida o corrupción de datos, caída del sistema o falla de seguridad explotable sin alternativa."),
             ("Mayor", "Una función principal falla o hay un riesgo de seguridad significativo, pero existe una alternativa o el alcance es limitado."),
             ("Menor", "Una función secundaria se ve afectada o el comportamiento es incorrecto sin impedir el flujo principal."),
             ("Cosmética", "Problema de apariencia, redacción o presentación sin efecto funcional.")],
            [2.6, 14.0], caption="Escala de severidad de los defectos")
    d.table(["Prioridad", "Definición"],
            [("Alta", "Se corrige antes de continuar con el ciclo o antes de la entrega; bloquea la confianza en otras pruebas."),
             ("Media", "Se corrige dentro del ciclo actual."),
             ("Baja", "Puede diferirse; se corrige si hay tiempo o se documenta como limitación.")],
            [2.6, 14.0], caption="Escala de prioridad de los defectos")
    d.p("Los hallazgos de usabilidad usan además la escala de Nielsen: 0 no es un problema, 1 cosmético, 2 menor, 3 mayor (importante de corregir) y 4 catástrofe. Los hallazgos de seguridad se califican por riesgo (impacto por probabilidad): Alta, Media o Baja.")

    d.h3("Ambientes de prueba")
    d.table(["Ambiente", "Descripción", "Uso"],
            [("Desarrollo", "Estación Windows 11 Pro con Node v24.21.0, servidor `next dev` y base `dev.db` sembrada.", "Desarrollo, verificaciones manuales e inspección de usabilidad."),
             ("Pruebas unitarias y de componentes", "Vitest en entornos node y jsdom, sin base de datos ni navegador.", "Reglas, casos de uso y componentes."),
             ("Pruebas de integración", "Vitest con SQLite `test-integration.db` migrada una vez por corrida.", "Repositorios de Prisma."),
             ("Pruebas E2E", "Build de producción (`next build` y `next start`, puerto 3200) con `e2e.db` eliminada, migrada y sembrada en cada corrida, con contraseñas aleatorias.", "Flujos de extremo a extremo y seguridad de la API."),
             ("Navegador", "Chromium mediante Playwright (perfil Desktop Chrome, 1280x720); la inspección de usabilidad usó Chromium 159.0.8154.6 con 1366x768 y 390x844.", "E2E y usabilidad.")],
            [3.4, 8.8, 4.4], caption="Ambientes de prueba")

    d.h2("4.3 Entregables de las pruebas")
    d.table(["Entregable", "Descripción", "Ubicación", "Responsable"],
            [("Plan de Pruebas", "Este documento", "`docs/qa/deliverables/Plan-de-Pruebas-TwinES.docx`", "Josué David"),
             ("Informe de Pruebas", "Resultados, evaluación, recomendaciones y anexos", "`docs/qa/deliverables/Informe-de-Pruebas-TwinES.docx`", "Josué David"),
             ("Casos de prueba automatizados", "Suites unitarias, de integración, de componentes y E2E con el código del escenario en cada título", "`twines/tests/`", "Bernal"),
             ("Matriz de trazabilidad", "Escenario contra pruebas por nivel", "`docs/testing/traceability.md`", "Ambos"),
             ("Pruebas manuales", "Verificaciones M-1 a M-12 y tareas de usabilidad", "`docs/testing/manual-tests.md`", "Josué David"),
             ("Evidencia de ejecución", "Salidas de Vitest, cobertura, ESLint, tsc, npm audit y Playwright", "`docs/qa/evidence/2026-12-04/`", "Bernal"),
             ("Registro de defectos", "26 defectos con la plantilla del curso", "Anexo 7.1 del Informe y `docs/qa/source/defects.md`", "Josué David"),
             ("Revisión de seguridad", "Controles y hallazgos SEC-01 a SEC-12", "Apartado 4.4 del Informe y `docs/qa/source/security.md`", "Bernal"),
             ("Evidencia de usabilidad", "Hallazgos, indicadores, capturas y protocolo de sesiones", "`docs/qa/source/usability.md` y `docs/qa/evidence/usability/`", "Josué David"),
             ("Listas de chequeo", "Salida de la versión, seguridad, usabilidad y revisión de casos", "Anexo 7.2 del Informe", "Ambos")],
            [3.4, 5.4, 5.6, 2.2], caption="Entregables de las pruebas", size=8.5)

    d.h2("4.4 Herramientas a utilizar para las pruebas")
    d.table(["Herramienta", "Versión", "Uso"],
            [("Node.js", "v24.21.0", "Entorno de ejecución de la aplicación y de las suites."),
             ("Vitest", "5.1.1", "Ejecutor de pruebas unitarias, de integración y de componentes (tres proyectos)."),
             ("Testing Library (`@testing-library/react`, `dom`, `jest-dom`) y jsdom", "16.3.3, 10.4.2, 8.0.0 y 31.0.1", "Pruebas de componentes y de accesibilidad en jsdom."),
             ("Cobertura v8 (`@vitest/coverage-v8`)", "5.1.1", "Cobertura de sentencias, ramas, funciones y líneas con umbral de 80 %."),
             ("Playwright (Chromium)", "1.65.1", "Pruebas E2E, pruebas de la API por HTTP y sondeos de accesibilidad."),
             ("axe-core", "4.14.1", "Verificación automática de accesibilidad en la inspección de usabilidad."),
             ("ESLint (con `eslint-config-next`)", "9.39.5 (16.4.6)", "Análisis estático del código."),
             ("TypeScript", "5.9.3", "Verificación de tipos con `tsc --noEmit`."),
             ("npm audit", "Incluido con npm (versión no registrada en la evidencia)", "Auditoría de vulnerabilidades de dependencias."),
             ("Prisma y SQLite (adaptador better-sqlite3)", "7.10.1", "Acceso a datos y base de pruebas."),
             ("Git y GitHub", "Versión no registrada en la evidencia", "Control de versiones, historial de defectos y evidencia."),
             ("OpenSpec (matriz de trazabilidad)", "Especificaciones y `docs/testing/traceability.md`", "Escenarios identificados y su relación con las pruebas.")],
            [5.6, 3.6, 7.4], caption="Herramientas de prueba y versiones registradas", size=9)

    d.h2("4.5 Calendario y plazos")
    d.p("La aplicación estuvo disponible para pruebas de forma incremental desde el 2026-11-19, fecha del primer commit, y quedó congelada funcionalmente el 2026-11-28 (firma de congelamiento de funcionalidades). "
        "La versión sometida a la corrida final es la rama `feat/visual-polish-3d-brand` en el commit `1682b68`. La tabla siguiente es el calendario planificado; las fechas de ejecución reales se informan en el Informe de Pruebas.")
    rows = []
    total = 0
    for window, days, people, act, who, ground in CALENDAR:
        pd = days * people
        total += pd
        rows.append((window, act, who, f"{days} día(s) x {people} = {pd}", ground))
    rows.append(("**Total**", "", "", f"**{total}**", ""))
    d.table(["Ventana", "Actividad", "Responsable", "Esfuerzo estimado (días-persona)", "Fundamento"], rows, [3.3, 6.4, 2.2, 2.6, 2.2],
            caption="Calendario planificado del ciclo de pruebas (2026-11-15 a 2026-12-04)", size=8.5)
    d.p("El esfuerzo estimado es una cota superior de planificación: días calendario de la ventana multiplicados por las personas asignadas. No son horas registradas.", size=10)
    d.p("**Tiempo estimado de ejecución de los casos de prueba.** Se usan las duraciones medidas en la corrida completa del 2026-12-04:", keep_next=True)
    d.table(["Suite o actividad", "Duración", "Fuente"],
            [("Vitest (unitarias, integración y componentes, con cobertura)", f"aprox. {vt['duration_s']:.0f} s ({vt['duration_s']:.2f} s medidos)", "`docs/qa/evidence/2026-12-04/01-vitest.txt`"),
             ("Playwright E2E (Chromium, un trabajador)", f"aprox. {pw['duration_s']/60:.1f} min ({pw['duration_s']:.0f} s medidos)", "`05-playwright-results.json` (`stats.duration`)"),
             ("ESLint y TypeScript", "No se midió su duración (ambos terminaron con código de salida 0)", "`99-exit-codes.txt`"),
             ("Verificaciones manuales y exploratorias, inspección de usabilidad", "Dentro de la ventana planificada del 2026-11-29 al 2026-12-02; no se registró la duración", "Calendario planificado")],
            [6.4, 5.4, 4.8], caption="Tiempos de ejecución medidos", size=9)

    d.h2("4.6 Criterios de evaluación")
    d.p("Los criterios son independientes para cada tipo de prueba. Para cada uno se fija el porcentaje mínimo que debe cumplir el software para que la prueba sea exitosa. "
        "El Informe de Pruebas (apartado 5) compara los resultados con esta tabla.")
    d.table(["Tipo de prueba", "Criterio y porcentaje mínimo para que la prueba sea exitosa"],
            [("Unitarias", "100 % de las pruebas aprobadas y cobertura de al menos 80 % en cada métrica (sentencias, ramas, funciones y líneas) de las capas medidas."),
             ("Integración", "100 % de las pruebas aprobadas."),
             ("Componentes", "100 % de las pruebas aprobadas."),
             ("Funcionales E2E", "100 % de los casos críticos y de prioridad alta aprobados, al menos 95 % del total aprobado y 0 defectos abiertos de severidad Crítica o Mayor."),
             ("Regresión", "100 % de la suite anterior aprobada tras cada corrección y 100 % de los defectos cerrados con una prueba de regresión."),
             ("Seguridad", "100 % de los casos de seguridad de la API aprobados, 0 hallazgos abiertos de riesgo Alto y 0 vulnerabilidades críticas o altas en `npm audit` para las dependencias de producción."),
             ("Usabilidad", "Al menos 80 % de éxito en las tareas y SUS de al menos 68 cuando se ejecuten las sesiones con usuarios, y 0 hallazgos heurísticos abiertos de severidad 3 a 4."),
             ("Accesibilidad", "100 % de las tareas completables con teclado y contraste WCAG AA de al menos 4,5:1 en el texto.")],
            [3.4, 13.2], caption="Criterios de evaluación por tipo de prueba", size=9.5, bold_first_col=True)

    d.h3("Plantillas")
    d.p("Plantillas del curso, sin completar. Los anexos 7.1 y 7.3 del Informe de Pruebas las usan con los datos reales.")
    d.kv_table([(f, "") for f in TEMPLATE_CASE], label_w=4.4, caption="Plantilla «Caso de prueba»")
    d.kv_table([(f, "") for f in TEMPLATE_DEFECT], label_w=4.4, caption="Plantilla «Defectos»")
    return d
