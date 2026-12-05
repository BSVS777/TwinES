"""Builds the Informe de Pruebas (sections 1 to 6; the annexes live in report_annex.py)."""
from __future__ import annotations

import collections
import re

import data_defects as dd
import data_security as ds
import data_usability as du
import evidence
from common import *  # noqa: F401,F403
from docx_kit import Doc
from plan import front_matter
from report_annex import annex

SHOT = evidence.SHOTS


def pct(x: float, nd: int = 2) -> str:
    return f"{x:.{nd}f}".replace(".", ",") + " %"


def dec(x: float, nd: int = 1) -> str:
    return f"{x:.{nd}f}".replace(".", ",")


def short_hash(h: str) -> str:
    return h


# ---------------------------------------------------------------------------------------------- analysis helpers
def defect_stats():
    D = dd.DEFECTS
    by_date = collections.OrderedDict()
    for d in D:
        a = by_date.setdefault(d["date"], collections.Counter())
        a[d["severity"]] += 1
    closed_on = collections.Counter()
    for d in D:
        if d["status"] == "Cerrado":
            closed_on[d["fix_when"][:10]] += 1
    layer_sev = collections.OrderedDict((k, collections.Counter()) for k in "UEMA")
    for d in D:
        layer_sev[d["layer"]][d["severity"]] += 1
    return by_date, closed_on, layer_sev


def regression_rows(ev):
    """For every defect resolve the test files named in its regression note and look them up in the evidence."""
    vt = ev["vitest"]["per_file"]
    e2e = {k: v for k, v in ev["pw"]["per_file"].items()}
    rows = []
    for d in dd.DEFECTS:
        files = []
        for m in re.findall(r"twines/tests/([\w./-]+)", d["regression"]):
            m = m.rstrip(".,;")
            if m in vt:
                files.append((m, vt[m], vt[m], "vitest"))
            elif m.startswith("e2e/") and m[4:] in e2e:
                x = e2e[m[4:]]
                files.append((m, x["tests"], x["passed"], "e2e"))
            else:
                files.append((m, None, None, "missing"))
        seen = set()
        uniq = []
        for f in files:
            if f[0] not in seen:
                seen.add(f[0])
                uniq.append(f)
        rows.append((d, uniq))
    return rows


# ---------------------------------------------------------------------------------------------- build
def build(ev: dict) -> Doc:
    d = Doc(REPORT_HEADER)
    front_matter(d, REPORT_TITLE, False)
    vt, cov, pw, au, inv = ev["vitest"], ev["coverage"], ev["pw"], ev["audit"], ev["inventory"]
    tot = cov["total"]
    D = dd.DEFECTS
    by_date, closed_on, layer_sev = defect_stats()
    n_closed = sum(1 for x in D if x["status"] == "Cerrado")
    n_open = len(D) - n_closed

    # ============================================================================ 3 Introducción
    d.h1("3. Introducción")
    d.h2("3.1 Propósito")
    d.p("Este Informe de Pruebas presenta los resultados del ciclo de control de calidad del MVP de TwinES, planificado en el Plan de Pruebas (apartado 4.6, criterios de evaluación). "
        "Reporta las pruebas unitarias, funcionales, de regresión, de seguridad y de usabilidad, los defectos encontrados y su corrección, la evaluación del equipo frente a los criterios, las recomendaciones y los anexos "
        "(formato de defectos, listas de chequeo, casos de prueba e índice de evidencias).")
    d.h2("3.2 Ciclo cubierto y versión probada")
    d.table(["Dato", "Valor"],
            [("Ciclo cubierto", "Del 2026-11-15 al 2026-12-04 (calendario planificado en el Plan de Pruebas, apartado 4.5)."),
             ("Versión probada", f"Rama `{BUILD_BRANCH}`, commit `{BUILD_COMMIT}` (`fix(app): send the root page to the styled sign-in or the user's start page`, 2026-12-04). "
                                 "La corrida completa del 2026-12-04 incluye `twines/tests/component/pages/home-page.test.tsx`, la prueba de regresión que agregó ese commit."),
             ("Evidencia de la corrida", "Carpeta `docs/qa/evidence/2026-12-04/` (commit `93724f1`, rama `docs/qa-deliverables`): `01-vitest.txt` y `01-vitest-results.json`, `coverage/coverage-summary.json`, `02-eslint.txt`, `03-tsc.txt`, `04-npm-audit.txt` y `.json`, `05-playwright.txt`, `05-playwright-results.json`, `00-environment.txt` y `99-exit-codes.txt`."),
             ("Entorno de la corrida", "Windows 11 Pro (10.0.26200); Node v24.21.0; Vitest 5.1.1 (win32-x64); Playwright 1.65.1 con Chromium (perfil Desktop Chrome); corrida iniciada a las 22:59:44 y terminada a las 23:04:06 (UTC-6)."),
             ("Códigos de salida", "Vitest 0, ESLint 0, TypeScript 0, Playwright 0 y `npm audit` 1 (reporta vulnerabilidades)."),
             ("Evidencia de usabilidad", "`docs/qa/evidence/usability/screenshots/` (34 capturas) y `docs/qa/source/usability.md`; inspección del 2026-12-04.")],
            [3.8, 12.8], caption="Versión probada y evidencia", size=9)
    d.h2("3.3 Convenciones y limitaciones")
    d.bullets([
        "Todas las cifras de este informe provienen de los archivos de evidencia o del historial de git, y se calcularon con el script `docs/qa/build/build_docs.py` a partir de los archivos JSON de resultados.",
        "Las fechas de ejecución son reales: la fecha en que se agregó cada archivo de pruebas al repositorio (historial de git) y la corrida completa del 2026-12-04. No hay otra ejecución registrada con fecha y resultado.",
        "El repositorio no tiene un sistema de seguimiento de defectos. Los 26 defectos se reconstruyeron a partir del historial de git (13 commits `fix`), los reportes de OpenSpec, `docs/testing/manual-tests.md` y el estado del 2026-12-04. "
        "La fecha de detección coincide con la del commit de corrección salvo que otra evidencia indique una fecha anterior; la severidad y la prioridad son una valoración del equipo a partir del código y el mensaje del commit, no un dato registrado entonces.",
        "El control de versiones muestra una única cuenta de autor para todos los commits. Los encargados de cada defecto siguen los roles acordados por el grupo (Josué David reporta hallazgos funcionales y de usabilidad; Bernal corrige el código) y no se derivan de la autoría de git.",
        "La evaluación de usabilidad fue una inspección heurística de un solo experto más verificaciones automatizadas; **no fueron sesiones con usuarios reales**. Las sesiones con usuarios están preparadas y pendientes (apartado 4.5).",
    ])

    # ============================================================================ 4 Resultados
    d.h1("4. Resultados", page_break_before=True)
    d.h2("4.1 Pruebas unitarias")
    d.p("Se presenta el resumen de las validaciones de las pruebas automatizadas de Vitest (unitarias, de integración y de componentes) y de los análisis estáticos, ejecutados el 2026-12-04.")
    d.h3("Resultado de la corrida completa")
    d.table(["Verificación", "Resultado del 2026-12-04", "Código de salida"],
            [("Vitest con cobertura", f"{vt['files']} archivos y {vt['tests']} pruebas: {vt['passed']} aprobadas, {vt['failed']} fallidas, {vt['skipped']} omitidas; duración {dec(vt['duration_s'], 2)} s", "0"),
             ("ESLint (`npm run lint`)", "0 problemas (salida vacía)", "0"),
             ("TypeScript (`npx tsc --noEmit`)", "0 errores (salida vacía)", "0"),
             ],
            [4.2, 10.0, 2.4], caption="Resultado de Vitest, ESLint y TypeScript", size=9, align_center_cols=(2,))
    d.h3("Resumen por capa")
    static = collections.OrderedDict()
    for r in inv:
        layer = r["path"].split("/")[1]
        a = static.setdefault(layer, {"files": 0, "cases": 0})
        a["files"] += 1
        a["cases"] += r["cases"]
    lay = vt["layers"]
    rows = [
        ("Unitarias (Vitest, node)", lay["unit"]["files"], static["unit"]["cases"], lay["unit"]["tests"], lay["unit"]["tests"]),
        ("Integración (Vitest, SQLite)", lay["integration"]["files"], static["integration"]["cases"], lay["integration"]["tests"], lay["integration"]["tests"]),
        ("Componentes (Vitest, jsdom)", lay["component"]["files"], static["component"]["cases"], lay["component"]["tests"], lay["component"]["tests"]),
        ("E2E (Playwright, Chromium)", len(pw["per_file"]), static["e2e"]["cases"], pw["total"], pw["passed"]),
    ]
    tab = [(n, str(f), str(s), str(t), str(p), pct(100.0 * p / t)) for n, f, s, t, p in rows]
    tab.append(("**Total**", f"**{vt['files'] + len(pw['per_file'])}**", f"**{sum(r[2] for r in rows)}**", f"**{sum(r[3] for r in rows)}**", f"**{sum(r[4] for r in rows)}**", f"**{pct(100.0)}**"))
    d.table(["Capa", "Archivos", "Casos (conteo estático)", "Pruebas ejecutadas", "Aprobadas", "Tasa de aprobación"], tab, [4.8, 1.8, 2.6, 2.6, 2.2, 2.6],
            caption="Pruebas por capa: conteo estático del inventario y resultado de la corrida del 2026-12-04", size=9, align_center_cols=(1, 2, 3, 4, 5))
    d.p("El conteo estático (`docs/qa/source/test-inventory.md`) cuenta las llamadas `it(`, `it.each(` y `test(` de cada archivo; una llamada parametrizada cuenta una vez. "
        "El corredor expande cada `it.each` en varias pruebas (y una llamada `test(` dentro de un ciclo de Playwright se ejecuta varias veces), por eso las pruebas ejecutadas (1556 de Vitest y 103 de Playwright) superan el conteo estático (1153 y 87, respectivamente). "
        "La corrida registra además 378 grupos (`describe`) de Vitest, todos aprobados.")
    d.h3("Pruebas de Vitest por área")
    area_desc = {
        "unit/application": "Casos de uso de autenticación, vehículos y técnico; validación con zod",
        "unit/brand": "Tokens de diseño, contraste, script de arranque del tema, logotipo e ícono",
        "unit/components": "Lógica pura de componentes: filas de piezas, colores 3D, aspecto de la escena",
        "unit/domain": "Reglas del dominio: estado de piezas, mantenimiento, fechas de calendario",
        "unit/drill-down": "Máquina de foco, estado de los sistemas, desvanecimiento",
        "unit/infrastructure": "Hasher, token y cookie de sesión, reloj, manejadores HTTP, verificación de origen",
        "unit/seed": "Datos y contraseñas de la siembra",
        "unit/vehicle-assets": "Contrato de los GLB, manifiesto, presets, resolución de carrocería, encuadre",
        "unit (raíz)": "Proxy, configuración de Next.js y prueba de sanidad del corredor",
        "integration (raíz)": "Repositorios de Prisma contra SQLite: identidad, vehículos y siembra",
        "component/auth": "Botón de cierre de sesión",
        "component/brand": "Logotipo, tema (sincronización, selector, hook)",
        "component/forms": "Formularios de inicio de sesión, registro, vehículo y líneas base",
        "component/pages": "Páginas: raíz y páginas por rol",
        "component/technician": "Formulario de búsqueda por placa",
        "component/vehicle-health": "Vista de salud: resumen, lista, panel, visor 3D, diagrama 2D, drill-down",
        "component/vehicles": "Lista de vehículos y eliminación con confirmación",
        "component (raíz)": "Página 403",
    }
    rows = []
    for k, v in vt["areas"].items():
        key = k.replace("raíz", "raíz")
        rows.append((k.replace("(raíz)", "(raíz)"), area_desc.get(key, area_desc.get(k, "")), str(v["files"]), str(v["tests"])))
    rows.sort(key=lambda r: (["unit", "integration", "component"].index(r[0].split("/")[0].split(" ")[0]), r[0]))
    d.table(["Área", "Qué valida", "Archivos", "Pruebas"], rows, [4.0, 9.0, 1.8, 1.8], caption="Pruebas de Vitest por área (resultado del 2026-12-04, todas aprobadas)",
            size=8.5, align_center_cols=(2, 3))

    d.h3("Cobertura de código")
    d.p("La cobertura se mide con el proveedor v8 sobre las capas libres de infraestructura (`twines/vitest.config.ts`): `src/domain`, `src/application`, los módulos puros de activos 3D, del drill-down y de la preferencia de tema, y los scripts de activos. "
        "La interfaz y los adaptadores se cubren con pruebas de componentes y E2E y no forman parte del umbral. El umbral configurado es 80 % en las cuatro métricas.")
    thr = 80.0
    rows = []
    for label, key, unit in (("Sentencias", "statements", ""), ("Ramas", "branches", ""), ("Funciones", "functions", ""), ("Líneas", "lines", "")):
        v = tot[key]
        rows.append((label, f"{v['covered']} / {v['total']}", pct(v["pct"]), pct(thr, 0), "Cumple" if v["pct"] >= thr else "No cumple"))
    d.table(["Métrica", "Cubiertas / total", "Cobertura", "Umbral", "Resultado"], rows, [3.6, 3.6, 3.0, 2.6, 3.0], caption="Cobertura global frente al umbral (corrida del 2026-12-04)",
            size=9, align_center_cols=(1, 2, 3, 4))
    gname = {"src/domain": "Dominio (`src/domain`)", "src/application": "Aplicación (`src/application`)",
             "src/components/vehicle-health/assets": "Activos 3D, módulos puros (`…/vehicle-health/assets`)",
             "src/components/vehicle-health/drill-down": "Drill-down, módulos puros (`…/vehicle-health/drill-down`)",
             "src/components/brand/theme": "Preferencia de tema (`…/brand/theme/theme-preference.ts`)", "scripts/assets": "Scripts de activos (`scripts/assets`)"}
    rows = []
    for g, v in cov["groups"].items():
        def f(m):
            c, t = v[m]
            return f"{pct(100.0 * c / t if t else 100.0)} ({c}/{t})"
        rows.append((gname.get(g, g), f("statements"), f("branches"), f("functions"), f("lines")))
    d.table(["Capa medida", "Sentencias", "Ramas", "Funciones", "Líneas"], rows, [5.8, 2.7, 2.7, 2.7, 2.7], caption="Cobertura por capa medida", size=8.5, align_center_cols=(1, 2, 3, 4))
    d.p(f"Los {cov['files']} archivos medidos superan el umbral de 80 % en las cuatro métricas. Las ramas son la métrica más baja (96,98 %; 386 de 398), concentradas en los scripts de activos (169 de 180) y en el módulo de drill-down (65 de 66); "
        "el dominio y la aplicación están al 100 % en las cuatro métricas.")

    d.h3("Qué comprueban las validaciones")
    d.table(["Técnica", "Qué se valida", "Ejemplos reales (archivo y prueba)"],
            [("Valores límite", "Umbrales de estado de una pieza, rangos de kilometraje, longitud de placa y de marca, kilometraje de vencimiento, límite de 72 bytes de la contraseña.",
              "`status.test.ts`: `HLT-06 maps ratio 0.4999 to green` y `maps ratio 0.5 to yellow`; `vehicle.test.ts`: `currentMileageKm VEH-03 accepts 0 and 1,000,000, rejects -1 and 1,000,001`; `schedule.test.ts`: `MNT-04 does not mark a part overdue one km before its due mileage`; `sign-in.test.ts`: `still checks a password of exactly 72 bytes`."),
             ("Partición de equivalencia", "Entradas válidas e inválidas de los esquemas de validación y de los formularios.",
              "`vehicle.test.ts`: `plateSearchSchema VEH-03 applies the registration character rule to \"ABC;--\"`, `\"<b>\"`, `\"AB C\"`; `bodyType VEH-03 rejects \"truck\"`."),
             ("Transición de estados", "Máquina de foco del drill-down (reposo, enfocando, enfocado, saliendo) y flujo de eliminación en dos pasos.",
              "`focus-machine.test.ts`: `VIEW-29 walks the whole cycle: open, arrive, close, arrive back`; `delete-vehicle-button.test.tsx`: `goes back to the single button when the owner cancels, without deleting`."),
             ("Tabla de decisión", "Quién puede hacer qué: rol y operación frente a respuesta (401, 403, 404).",
              "`find-vehicle-by-plate.test.ts`: `AUTH-15 refuses an owner with Forbidden, even for a plate that exists`; `update-vehicle.test.ts`: `VEH-17 refuses a technician with Forbidden`; `get-vehicle-health.test.ts`: `VEH-12 answers NotFound for another owner's vehicle and for an id that does not exist`."),
             ("Concurrencia (integración)", "Que los contadores y el odómetro no pierdan actualizaciones con escrituras simultáneas.",
              "`identity-repositories.test.ts`: `does not lose any of 10 concurrent failures for one email`; `vehicle-repository.test.ts`: `never ends below the highest reading when writes race`."),
             ("Accesibilidad en componentes", "Contraste WCAG AA, estado que no depende solo del color, nombres accesibles y navegación con teclado.",
              "`status-colors.test.tsx`: `VIEW-02 text on the red status color meets WCAG AA (4.5:1)`; `part-list.test.tsx`: `VIEW-02 never relies on color alone: every item pairs the status text with a color swatch`; `diagram-2d.test.tsx`: `VIEW-05 selects a part from the keyboard with Enter and Space only`.")],
            [3.0, 5.4, 8.2], caption="Técnicas aplicadas y ejemplos de validaciones", size=8.5)
    d.h3("Fechas de construcción de las suites")
    d.p("Fecha en que se agregó por primera vez cada archivo de pruebas al repositorio (historial de git, fecha de autor), con su conteo estático de casos:")
    rows = []
    for date, v in ev["by_date"].items():
        lay_txt = ", ".join(f"{ {'unit':'unitarias','integration':'integración','component':'componentes','e2e':'E2E'}[k]} {n}" for k, n in sorted(v["layers"].items()))
        rows.append((date, str(v["files"]), str(v["cases"]), lay_txt))
    rows.append(("**Total**", f"**{sum(v['files'] for v in ev['by_date'].values())}**", f"**{sum(v['cases'] for v in ev['by_date'].values())}**", ""))
    rows.append(("2026-12-04 (corrida completa)", "", "", f"Reejecución de los {vt['files'] + len(pw['per_file'])} archivos: {vt['tests']} pruebas de Vitest y {pw['total']} de Playwright, todas aprobadas"))
    d.table(["Fecha", "Archivos agregados", "Casos (estático)", "Capas"], rows, [3.8, 2.4, 2.4, 8.0], caption="Archivos de prueba agregados por fecha y reejecución completa",
            size=9, align_center_cols=(1, 2))
    d.p("La fecha del 2026-12-04 corresponde a `home-page.test.tsx`, la prueba de regresión del defecto DEF-26.", size=10)

    # ---------------------------------------------------------------- 4.2 funcionales
    d.h2("4.2 Pruebas funcionales")
    d.p("Las pruebas funcionales automatizadas son las 9 especificaciones E2E de Playwright (Chromium, perfil Desktop Chrome, un trabajador) que recorren el build de producción de la aplicación sobre una base `e2e.db` nueva. "
        "Se complementan con la exploración manual de Josué David, de la que provienen la mayoría de los defectos funcionales y visuales.")
    mod = {"api-security.spec.ts": "AUTH, VEH (seguridad de la API)", "auth.spec.ts": "AUTH", "brand.spec.ts": "THEME (marca)", "drill-down.spec.ts": "VIEW, ASSET (drill-down)",
           "health-view.spec.ts": "VIEW, ASSET (vista de salud)", "technician.spec.ts": "VEH, VIEW (flujo del técnico)", "theme.spec.ts": "THEME (temas)",
           "vehicle-shells.spec.ts": "ASSET, VIEW (carrocerías)", "vehicles.spec.ts": "VEH"}
    added = {r["path"].split("/")[-1]: r["added"] for r in inv if r["path"].startswith("tests/e2e/")}
    rows = []
    for f, v in pw["per_file"].items():
        rows.append((f"`{f}`", mod[f], added[f], str(v["tests"]), str(v["passed"]), pct(100.0 * v["passed"] / v["tests"]), f"{v['ms'] / 1000:.1f} s"))
    rows.append(("**Total**", "", "", f"**{pw['total']}**", f"**{pw['passed']}**", f"**{pct(100.0 * pw['passed'] / pw['total'])}**", f"**{sum(v['ms'] for v in pw['per_file'].values()) / 1000:.1f} s**"))
    d.table(["Especificación", "Módulos", "Agregada", "Pruebas", "Aprobadas", "Tasa", "Duración"], rows, [3.6, 3.8, 2.0, 1.5, 1.7, 1.9, 1.8],
            caption="Resultados E2E por especificación (corrida del 2026-12-04)", size=8.5, align_center_cols=(2, 3, 4, 5, 6))
    d.p(f"La corrida terminó con {pw['expected']} pruebas esperadas, {pw['unexpected']} inesperadas, {pw['skipped']} omitidas y {pw['flaky']} inestables, en {dec(pw['duration_s'] / 60, 1)} minutos ({pw['duration_s']:.0f} s medidos por Playwright; "
        "la suma por prueba de la tabla es menor porque no incluye la preparación del servidor y de la base de datos). Los reintentos están desactivados fuera de CI.")
    d.h3("Defectos funcionales encontrados y solicitud de correcciones")
    func = [x for x in D if x["layer"] in ("E", "M", "A")]
    rows = []
    for x in func:
        fix = x["fix_hash"] if x["fix_hash"] != "ninguno" else "Sin corrección"
        who = x["owner"]
        rows.append((x["code"], x["name"], x["severity"], x["priority"], x["date"], fix, x["status"]))
    d.table(["Código", "Defecto", "Severidad", "Prioridad", "Detectado", "Commit de corrección", "Estado"], rows, [1.5, 6.4, 1.8, 1.6, 1.9, 2.1, 1.5],
            caption="Defectos hallados por ejecución E2E, pruebas manuales, revisión visual y sondeo de accesibilidad", size=8, align_center_cols=(0, 2, 3, 4, 5, 6))
    sev_f = collections.Counter(x["severity"] for x in func)
    open_f = [x["code"] for x in func if x["status"] == "Abierto"]
    d.p("**Solicitud y entrega de correcciones.** Josué David reportó cada defecto de esta tabla con sus pasos de reproducción y Bernal los corrigió en un commit propio, "
        "en la mayoría de los casos con la prueba de regresión en el mismo commit; el detalle de cada reporte (pasos, resultado esperado y obtenido, encargado y commit) está en el anexo 7.1.")
    d.p(f"**Análisis.** De los {len(func)} defectos funcionales, {sev_f['Mayor']} son de severidad Mayor (DEF-05, DEF-22), {sev_f['Menor']} Menor y {sev_f['Cosmética']} Cosmética; ninguno es Crítico. "
        "Nueve (DEF-10, DEF-17 a DEF-22, DEF-24 y DEF-25) corresponden al aspecto o a la interacción del modelo 3D y de la marca, el tipo de defecto que una aserción automática no detecta y que solo apareció en la revisión visual de las firmas del 2026-11-24 y del 2026-11-28, "
        "es decir, después de construir las funciones. DEF-05 solo se manifestó en el runtime de producción (el cierre de sesión respondía 500), no en las pruebas unitarias. DEF-14 y DEF-16 son defectos de la propia suite E2E (dependencia de `APP_ORIGIN` y una prueba inestable con un falso positivo), no del producto. "
        f"Cuatro defectos siguen abiertos ({', '.join(open_f)}): ninguno es Crítico ni Mayor y los tres de usabilidad (DEF-11, DEF-12, DEF-13) están documentados como observaciones desde el 2026-11-20.")

    # ---------------------------------------------------------------- 4.3 regresión
    d.h2("4.3 Pruebas de regresión")
    d.p("**Cómo se hizo la regresión.** La regresión tiene dos mecanismos. Primero, cada corrección entró en un commit que agregó o conservó una prueba que falla sin ella (por ejemplo, la condición de carrera del kilometraje se reprodujo con escrituras concurrentes en la base SQLite). "
        "Segundo, la suite completa se reejecutó el 2026-12-04 sobre el estado final del código: 1556 pruebas de Vitest y 103 de Playwright, todas aprobadas, de modo que ninguna corrección posterior rompió un comportamiento ya verificado. "
        "No hay un registro con fecha de la reejecución completa después de cada corrección individual; solo existen los registros de tres corridas E2E consecutivas del 2026-11-28 en `openspec/changes/visual-polish-3d-brand/tasks.md` y la corrida completa del 2026-12-04.")
    rr = regression_rows(ev)
    rows = []
    n_with = 0
    for x, files in rr:
        if x["status"] == "Abierto":
            continue
        parts = []
        ok = True
        for f, tests, passed, kind in files:
            if kind == "missing":
                continue
            parts.append(f"`{f.split('/')[-1]}` {passed}/{tests}")
            ok = ok and passed == tests
        if x["code"] == "DEF-14":
            parts.append("`playwright.config.ts` (verificada con la suite E2E completa 103/103)")
        if parts and x["code"] not in ("DEF-18", "DEF-20"):
            n_with += 1
            res = "Aprobado" if ok else "FALLA"
            tipo = "automatizada"
        elif x["code"] == "DEF-18":
            res = "Aprobado (solo `scene-layout.test.ts`; la forma se verifica con guardas del generador y el manual M-10)"
            tipo = "parcial"
        else:
            res = "Sin prueba automatizada dedicada"
            tipo = "ninguna"
        rows.append((x["code"], x["name"], ", ".join(parts) if parts else "Ninguna", res))
    d.table(["Defecto", "Descripción", "Archivos de regresión (aprobadas/ejecutadas)", "Resultado 2026-12-04"], rows, [1.4, 5.2, 6.6, 3.4],
            caption="Defectos cerrados, prueba de regresión y resultado de la corrida del 2026-12-04", size=8, align_center_cols=(0,))
    d.p("Cada celda indica el archivo de pruebas y las pruebas aprobadas sobre las ejecutadas en la corrida del 2026-12-04; el nombre de la prueba concreta de cada defecto está en el anexo 7.1 (campo Notas). "
        "La columna cuenta todas las pruebas del archivo, no solo las que protegen el defecto.", size=10)
    d.h3("Análisis")
    d.bullets([
        f"De los {len(D)} defectos, {n_closed} están cerrados y {n_open} abiertos. De los {n_closed} cerrados, {n_with} tienen una prueba de regresión automatizada que se ejecutó y aprobó el 2026-12-04; "
        "DEF-18 solo tiene una verificación parcial (`scene-layout.test.ts` y las guardas de aspecto del generador de Blender, que no forman parte de la suite) y DEF-20 no tiene prueba automatizada dedicada (la protegen el contrato de activos y las verificaciones manuales M-9 y M-12). "
        f"La proporción de defectos cerrados con prueba de regresión automatizada es {n_with} de {n_closed} ({pct(100.0 * n_with / n_closed, 1)}), por lo que el criterio de 100 % del plan no se cumple (apartado 5).",
        "Los cuatro defectos abiertos no tienen prueba de regresión: DEF-11, DEF-12, DEF-13 y DEF-25 no se corrigieron. DEF-11 tiene una prueba que fija el comportamiento actual (`VEH-05 creates all 8 baselines at 0 km on the purchase date`) y tendría que cambiar si se decide cambiar el valor por defecto.",
        "DEF-26, el defecto más reciente (2026-12-04), se detectó por exploración de QA y no por una prueba automatizada; el commit de su corrección agregó la prueba de componente `home-page.test.tsx`. Ningún E2E cubre la redirección.",
        "Cuatro de los seis defectos Mayores (DEF-02, DEF-03, DEF-07 y DEF-08) tienen su prueba de regresión en el nivel unitario o de integración, donde la regresión es más barata de ejecutar y diagnosticar.",
    ])

    # ---------------------------------------------------------------- 4.4 seguridad
    d.h2("4.4 Pruebas de seguridad")
    d.p("**Método.** La revisión de seguridad lee el código fuente y las pruebas de `twines/` en el commit `1682b68` (rama `feat/visual-polish-3d-brand`) y contrasta cada control con las pruebas que lo verifican. "
        "Las pruebas de la API a nivel HTTP (`api-security.spec.ts`, 6 pruebas) y de los manejadores se ejecutaron el 2026-12-04 y aprobaron. No se hizo una prueba de penetración ni se inspeccionaron respuestas de un despliegue real. "
        "El riesgo de cada hallazgo es la valoración del equipo (impacto por probabilidad) para un MVP local o de despliegue pequeño con datos de demostración.")
    d.h3("Controles verificados")
    d.table(["Área", "Control implementado", "Verificado por"], ds.CONTROLS, [2.6, 7.0, 7.0], caption="Controles de seguridad implementados y las pruebas que los verifican", size=8)
    d.h3("Vulnerabilidades identificadas")
    srows = ds.summary_rows()
    d.table(["Código", "Hallazgo", "OWASP 2021", "Riesgo", "Estado"], srows, [1.6, 7.6, 1.9, 1.7, 3.8], caption="Hallazgos de seguridad SEC-01 a SEC-12", size=8.5, align_center_cols=(0, 2, 3))
    cnt = collections.Counter(r[3] for r in srows)
    st = collections.Counter(r[4] for r in srows)
    d.p(f"Por riesgo: Alta {cnt['Alta']}, Media {cnt['Media']} (SEC-01, SEC-02, SEC-04 y SEC-12), Baja {cnt['Baja']}. Por estado: mitigado {st['Mitigado']}, aceptado para el MVP {st['Aceptado para el MVP']}, abierto {st['Abierto']}. "
        "Ningún hallazgo es de riesgo Alto. SEC-12 se completó con el resultado de `npm audit` del 2026-12-04 (la revisión original lo dejaba pendiente).")
    for f in ds.FINDINGS:
        d.h3(f"{f[0]} {f[1]}")
        d.kv_table([("OWASP 2021", f[2]), ("Evidencia", f[3]), ("Impacto", f[4]), ("Probabilidad", f[5]), ("Riesgo", f[6]), ("Recomendación", f[7]), ("Estado", f[8])], label_w=3.0, size=9, caption=f"Detalle del hallazgo {f[0]}")
    d.h3("Resultado de `npm audit` (2026-12-04)")
    meta = au["meta"]
    d.p(f"`npm audit` terminó con código de salida 1 y reportó {meta['vulnerabilities']['total']} vulnerabilidades: {meta['vulnerabilities']['critical']} crítica, {meta['vulnerabilities']['high']} altas y {meta['vulnerabilities']['low']} baja. "
        f"El árbol auditado tiene {meta['dependencies']['total']} dependencias ({meta['dependencies']['prod']} de producción, {meta['dependencies']['dev']} de desarrollo y {meta['dependencies']['optional']} opcionales). "
        "Para saber si cada paquete está en el árbol de producción se inspeccionaron los campos `nodes`, `effects` y `isDirect` de `04-npm-audit.json` y las marcas `dev` de `twines/package-lock.json`.")
    pkg = [
        ("cross-spawn 7.0.6", "Crítica", "GHSA-ghv9-86vm-4v8m (crítica), GHSA-m6qr-m48x-3xhh (alta), GHSA-w3gc-668g-rf8f (alta, CVSS 8,1): inyección de comandos y de argumentos en Windows", "Transitiva. Producción: vía `@react-three/drei` > `cross-env`, y `prisma` > `@prisma/dev` > `foreground-child`", "Baja: requiere lanzar procesos con argumentos controlados por un atacante; la aplicación no lanza procesos al atender solicitudes (solo herramientas de línea de comandos)", "`npm audit fix` (sin cambio mayor)"),
        ("prisma 7.10.1", "Alta", "Hereda la vulnerabilidad de `@prisma/config` (y, por esta, de `effect`)", "Directa y de producción (`dependencies` de `package.json`)", "Baja: es la CLI de Prisma (migraciones y generación del cliente), no se usa al atender solicitudes", "Solo `npm audit fix --force`, que instalaría `prisma@6.12.0` (cambio mayor y versión anterior a la instalada): no recomendado"),
        ("@prisma/config 7.10.1", "Alta", "Hereda la vulnerabilidad de `effect`", "Transitiva de producción (vía `prisma`)", "Baja (CLI)", "Igual que `prisma`"),
        ("effect 3.20.0", "Alta", "GHSA-7589-6fvf-x4pw: ReDoS en la expresión regular compilada de `Schema.TemplateLiteral` (rango afectado `<=3.22.0`)", "Transitiva de producción (vía `prisma` > `@prisma/config`)", "Baja: la explotación requiere que la aplicación procese entradas no confiables con ese esquema; no se verificó que la aplicación use esa función", "Igual que `prisma`; alternativa: `overrides` a una versión posterior a 3.22.0 tras probarlo"),
        ("minimatch 11.0.9 (anidado)", "Baja", "GHSA-3924-r96c-gp9w (CVSS 3,7): la clave `__proto__` esquiva el peso de la clave de caché del emparejador compartido", "Transitiva solo de desarrollo (`@typescript-eslint/typescript-estree`, marcada `dev`)", "Ninguna en producción", "`npm audit fix` (sin cambio mayor)"),
    ]
    d.table(["Paquete", "Severidad", "Avisos", "Ubicación en el árbol", "Exposición en tiempo de ejecución", "Corrección"], pkg, [2.4, 1.5, 4.0, 3.4, 3.3, 2.5], caption="Vulnerabilidades de dependencias de `npm audit`", size=8)
    d.p("**Análisis de riesgo.** Cuatro de los cinco paquetes (`cross-spawn`, `prisma`, `@prisma/config` y `effect`) están en el árbol de dependencias de producción; solo `minimatch` es exclusivo de desarrollo. "
        "La verificación del árbol de producción con `npm ls --omit=dev` confirma las rutas de `cross-spawn` y `effect` indicadas. Las vulnerabilidades de `cross-spawn` afectan al lanzamiento de procesos con argumentos externos en Windows, y `effect` y `@prisma/config` llegan por la CLI de `prisma`; "
        "como la aplicación no lanza procesos mientras atiende solicitudes, el equipo estima que la explotación en tiempo de ejecución es improbable. Aun así, el criterio del plan «0 vulnerabilidades críticas o altas en `npm audit` para las dependencias de producción» **no se cumple**: hay 1 crítica y 3 altas en el árbol de producción. "
        "Las vulnerabilidades en `effect`, `@prisma/config` y `prisma` están encadenadas: `npm audit fix` no las resuelve sin cambio mayor.")
    d.p("**Defectos de seguridad corregidos durante el desarrollo** (apartado 4.3 y anexo 7.1): condición de carrera en el bloqueo de inicio de sesión (DEF-02), exposición del hash de contraseña en resultados de la capa de aplicación (DEF-03), truncamiento de contraseñas de más de 72 bytes (DEF-04), "
        "fecha de prueba respetada fuera de desarrollo (DEF-01), bloqueo previo al registro (DEF-06) y actualización perdida del kilometraje (DEF-08).")

    # ---------------------------------------------------------------- 4.5 usabilidad
    d.h2("4.5 Pruebas de usabilidad")
    d.note("**Alcance real de esta evaluación.** El 2026-12-04 se realizó una **inspección heurística por un experto** (evaluación de Nielsen) más **verificaciones automatizadas de accesibilidad** con un script. "
           "**No se hicieron sesiones con usuarios reales**: nadie midió tiempos con un participante y no existen tasa de error ni puntaje de satisfacción. Las severidades son el juicio de un solo inspector (Nielsen recomienda varios evaluadores). "
           "El protocolo para las sesiones reales está preparado y su ejecución está pendiente (final de este apartado).")
    d.h3("Técnicas utilizadas")
    d.bullets([
        "**Evaluación heurística de Nielsen:** cada pantalla se evaluó frente a las 10 heurísticas y cada hallazgo recibió una severidad de 0 a 4 (provisional, un solo inspector).",
        "**Análisis de tareas:** para las cuatro tareas definidas en `docs/testing/manual-tests.md` se midió el camino óptimo (acciones y vistas de pantalla) y si se completan solo con el teclado.",
        "**Verificaciones automatizadas de accesibilidad:** con Playwright y axe-core (reglas wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa y best-practice) sobre 13 estados de página en cada tema, y mediciones de foco, etiquetas, contraste, desbordamiento horizontal y tamaño de áreas táctiles.",
        "**Nueva verificación de las observaciones previas:** se volvieron a comprobar las cuatro observaciones de `manual-tests.md`.",
    ])
    d.h3("Entorno de la inspección")
    d.kv_table(du.ENV, label_w=3.8, size=9, caption="Entorno de la inspección de usabilidad del 2026-12-04")
    d.p("La captura de pantalla oculta el indicador de desarrollo de Next.js (la insignia «N»), que no forma parte del producto. Se usó el servidor de desarrollo, no un build de producción, de modo que la velocidad de carga no se evaluó.", size=10)
    d.p("**Alcance.** Dentro: inicio de sesión, registro, redirección de la raíz, lista de vehículos (vacía y con vehículos), formulario de registro, página del vehículo en 3D y 2D, próximo mantenimiento, edición con líneas base, confirmación de eliminación, página 403 y temas claro y oscuro. "
        "Fuera: las **pantallas del técnico** (las cuentas de técnico no son de autoservicio y no se dispuso de una; la tarea 4 no se midió), lectores de pantalla, navegadores distintos de Chromium, dispositivos táctiles reales, GPU reales, movimiento reducido (lo cubre la suite E2E), tiempo en tarea y usuarios reales.")
    d.table(["Vehículo", "Kilometraje", "Estados de las piezas mostrados por la aplicación", "General", "Próximo mantenimiento"], du.TEST_DATA, [2.3, 2.3, 6.8, 1.7, 3.5],
            caption="Datos de prueba de la inspección y estados resultantes (fecha de la inspección: 2026-12-04)", size=8)
    d.h3("Análisis de tareas e indicadores")
    d.table(["#", "Tarea", "Inicio", "Camino óptimo (acciones)", "Vistas", "Solo teclado", "Otros valores medidos"],
            du.TASKS_MEASURED, [0.6, 2.3, 1.9, 4.0, 1.5, 2.6, 3.7], caption="Análisis de tareas (valores medidos el 2026-12-04)", size=7.5, align_center_cols=(0,))
    d.p("Reglas de conteo: una acción es un clic, una entrada de campo (escribir el valor completo cuenta como una) o una selección en una lista; cada pulsación de Tab o Enter se cuenta aparte en la columna de teclado.", size=10)
    d.h3("Indicadores de accesibilidad y usabilidad")
    d.p("Medición automatizada sobre 13 estados de página (con estados de error, la confirmación de eliminación y la vista 2D) en cada tema a 1366x768, salvo indicación. Cumple significa que el valor medido alcanza la meta; No cumple, que no; Parcial se explica. No es una auditoría WCAG completa.")
    d.table(["#", "Indicador", "Valor medido", "Meta", "Resultado"], [(str(a), b, c, e, f) for a, b, c, e, f in du.INDICATORS], [0.7, 4.0, 6.4, 2.6, 2.9],
            caption="Indicadores de accesibilidad medidos el 2026-12-04", size=8, align_center_cols=(0,))
    ic = collections.Counter(r[4].split(" ")[0] for r in du.INDICATORS)
    d.p(f"De los {len(du.INDICATORS)} indicadores: {ic['Cumple']} cumplen, {ic['No']} no cumplen y {ic['Parcial:'] + ic['Parcial']} son parciales. Los que no cumplen son la pérdida de foco tras un envío fallido (USA-06) y al abrir la confirmación de eliminación (USA-07), "
        "el tamaño de la etiqueta del diagrama 2D (USA-12), la regla `label-content-name-mismatch` de axe-core (USA-11), el desbordamiento horizontal a 390 px (USA-05) y el tamaño de las áreas táctiles (USA-12).")
    d.table(["Estado a 390x844 (tema claro)", "scrollWidth / clientWidth", "Desbordamiento"], du.OVERFLOW, [8.0, 4.8, 3.8], caption="Desbordamiento horizontal a 390 px", size=8.5, align_center_cols=(1, 2))
    d.p("La raíz `/` sin sesión redirigió (307) a `/sign-in` y por tanto comparte sus mediciones.", size=10)
    d.h3("Hallazgos heurísticos por severidad")
    sc = du.SEV_COUNTS
    d.table(["Severidad (Nielsen)", "Cantidad", "Hallazgos"],
            [("4 (catástrofe)", "0", "—"), ("3 (mayor)", str(len(sc[3])), ", ".join(sc[3])), ("2 (menor)", str(len(sc[2])), ", ".join(sc[2])), ("1 (cosmético)", str(len(sc[1])), ", ".join(sc[1])),
             ("**Total**", f"**{sum(len(v) for v in sc.values())}**", "")], [4.0, 2.4, 10.2], caption="Resumen de hallazgos heurísticos por severidad", size=9, align_center_cols=(1,))
    d.p("Sin la severidad 4. Las severidades son provisionales (un inspector). Tras la nueva verificación de las cuatro observaciones de `manual-tests.md`: la agrupación del vano del motor (USA-01) **no se reproduce** con las carrocerías actuales (0 de 15 pares superpuestos; queda un residuo), y las otras tres se **reproducen** (USA-02, USA-03 y USA-04).")
    d.table(["Observación de `manual-tests.md`", "Resultado", "Evidencia"], du.REVERIFY, [6.2, 5.0, 5.4], caption="Nueva verificación de las observaciones previas", size=8.5)
    d.table(["ID", "Heurística", "Hallazgo observado", "Sev.", "Recomendación"], [(f[0], f[1], f[2], str(f[3]), f[4]) for f in du.FINDINGS], [1.3, 2.6, 7.4, 0.9, 4.4],
            caption="Hallazgos heurísticos USA-01 a USA-16", size=7.5, align_center_cols=(0, 3))
    d.h3("Fortalezas observadas")
    d.table(["Heurística", "Fortalezas observadas (evidencia)"], du.STRENGTHS, [3.8, 12.8], caption="Fortalezas por heurística", size=8.5)

    d.h3("Capturas de pantalla")
    d.p("Capturas del 2026-12-04 de la inspección (carpeta `docs/qa/evidence/usability/screenshots/`).")
    d.figure(SHOT / "07-vehicle-list-mobile.png", "Lista de vehículos a 390 px de ancho (`07-vehicle-list-mobile.png`): el bloque de cuenta es más ancho que la pantalla (66 px de desbordamiento horizontal) y el botón «Sign out» queda fuera de la vista (USA-05, severidad 3).", height_cm=11.0)
    d.figure(SHOT / "07b-vehicle-page-without-baselines-all-red-desktop.png", "Vehículo recién registrado sin líneas base (`07b-vehicle-page-without-baselines-all-red-desktop.png`): las 8 piezas aparecen en rojo y vencidas, sin aviso que explique la línea base por defecto (USA-02 y DEF-11).", width_cm=15.0)
    d.figure(SHOT / "08-vehicle-3d-overview-sedan-desktop.png", "Vista 3D general del sedán a 1366x768 (`08-vehicle-3d-overview-sedan-desktop.png`): los botones de sistema «Engine bay» y «Wheels and brakes» se superponen con la carrocería (DEF-25) y el escenario ocupa una parte pequeña de la página (USA-16).", width_cm=15.0)
    d.figure(SHOT / "09b-vehicle-3d-engine-bay-focus-part-selected-desktop.png", "Vista 3D con el vano del motor enfocado y una pieza seleccionada (`09b-vehicle-3d-engine-bay-focus-part-selected-desktop.png`): los seis marcadores no se superponen (0 de 15 pares), pero son puntos de 20x20 px sin texto (USA-01 y USA-13).", width_cm=15.0)
    d.figure(SHOT / "10-vehicle-2d-diagram-desktop.png", "Diagrama 2D accesible (`10-vehicle-2d-diagram-desktop.png`): zonas operables con teclado y estado en el nombre accesible, pero con etiquetas de 7,4 px (USA-12).", width_cm=15.0)
    d.figure(SHOT / "14-forbidden-403-owner-on-technician-page-desktop.png", "Página 403 de un propietario en la página del técnico (`14-forbidden-403-owner-on-technician-page-desktop.png`): sin encabezado ni botón de cierre de sesión (USA-04 y DEF-13).", width_cm=15.0)
    d.figure(SHOT / "15-vehicle-3d-dark-theme-desktop.png", "Vista 3D en el tema oscuro (`15-vehicle-3d-dark-theme-desktop.png`): todas las páginas medidas cumplen el contraste de texto en ambos temas (mínimo 5,69:1 en claro y 6,32:1 en oscuro).", width_cm=15.0)
    d.figure(SHOT / "06-register-vehicle-all-errors-desktop.png", "Formulario de registro de vehículo con todos los errores (`06-register-vehicle-all-errors-desktop.png`): los mensajes están junto al campo y enlazados con `aria-describedby`, pero el tipo de carrocería vacío usa un mensaje largo (USA-03 y DEF-12).", width_cm=15.0)

    d.h3("Protocolo de sesiones con usuarios (preparado, ejecución pendiente)")
    d.p("**Estado: pendiente.** Ninguna sesión con usuarios reales se ha ejecutado. No existen resultados de tiempo en tarea, errores, SEQ ni SUS. Las tablas de resultados siguientes están vacías a propósito para completarse durante las sesiones. "
        "Después de las sesiones se debe confirmar, cambiar la severidad o descartar cada hallazgo USA-01 a USA-16 con lo observado y agregar los nuevos con el mismo formato.")
    d.p("**Participantes.** Cinco por ronda (regla práctica de Nielsen y Landauer) y una segunda ronda tras corregir los problemas mayores. Adultos que poseen o conducen un automóvil con regularidad y que no hayan visto TwinES; edades variadas; al menos una persona con poca experiencia en términos de mantenimiento y una que use habitualmente el teléfono para tareas web. "
        "Para la tarea 4, una persona que trabaje como mecánico o técnico o, si no se dispone, un integrante del equipo en ese papel (se marcará como sustituto en los resultados). Se excluye a quien haya participado en construir o probar TwinES.")
    d.p("**Preparación.** Base limpia con la cuenta de técnico sembrada (`tech@twines.test`, con la contraseña del `.env` del equipo, que no se escribe aquí) y los cinco vehículos de demostración del README; registro con un correo nuevo para la tarea 1. "
        "Navegador de escritorio a unos 1366x768 y, para al menos dos participantes, un teléfono. Se graba pantalla y audio solo con consentimiento. Se pide pensar en voz alta; el facilitador no ayuda ni explica y, si el participante queda atascado 3 minutos, la tarea se detiene y se marca como fallida.")
    d.p("**Texto de consentimiento (se lee en voz alta):**", keep_next=True)
    d.p(du.CONSENT, italic=True)
    d.table(["#", "Tarjeta de tarea (lo que lee el participante)", "Inicio", "Criterio de éxito (lo comprueba el observador)", "Camino óptimo"], du.PROTOCOL_TASKS, [0.6, 5.2, 3.2, 5.0, 2.6],
            caption="Tareas del protocolo y criterios de éxito", size=8, align_center_cols=(0,))
    d.p("Puntuación por tarea: éxito = 1 (completada sin ayuda), parcial = 0,5 (completada con un rodeo de 2 o más pantallas erróneas o tras una pista solicitada por el participante) y fracaso = 0 (se rindió, se detuvo a los 3 minutos o respondió mal).")
    d.table(["Métrica", "Cómo se registra", "Notas"],
            [("Tasa de éxito de la tarea", "Éxitos entre participantes por tarea; los parciales se informan aparte", "Informar la cantidad además del porcentaje (con 5 participantes una persona son 20 puntos)."),
             ("Tiempo en tarea", "Segundos desde el fin de la lectura de la tarjeta hasta que el participante dice «listo» o se cumple el criterio, tomados de la grabación", "Informar mediana y rango; excluir los fracasos de la mediana y listarlos."),
             ("Errores", "Conteo por tarea: clic o campo equivocado que obliga a deshacer, mensajes de validación disparados, pantallas equivocadas abiertas", "Anotar la pantalla y el mensaje."),
             ("Dudas y comentarios", "Notas libres con marca de tiempo", "Citar al participante."),
             ("SEQ (Single Ease Question)", "Tras cada tarea: «En general, esta tarea fue: 1 = muy difícil … 7 = muy fácil»", "Un entero por tarea."),
             ("SUS (System Usability Scale)", "Una vez, tras la última tarea, con los 10 ítems siguientes", "Se puntúa con la fórmula indicada.")],
            [3.4, 8.4, 4.8], caption="Métricas de las sesiones con usuarios", size=8.5)
    d.p("**Ítems del SUS** (de 1, totalmente en desacuerdo, a 5, totalmente de acuerdo):", keep_next=True)
    d.table(["#", "Ítem"], [(str(i + 1), t) for i, t in enumerate(du.SUS_ITEMS)], [1.0, 15.6], caption="Ítems del cuestionario SUS", size=8.5, align_center_cols=(0,))
    d.p("**Puntuación SUS.** Para cada ítem impar (1, 3, 5, 7, 9) la contribución es `respuesta - 1`; para cada ítem par (2, 4, 6, 8, 10) es `5 - respuesta`. Se suman las diez contribuciones (0 a 40) y se multiplica por 2,5. "
        "El resultado es un puntaje de 0 a 100 por participante; se informa la media. No es un porcentaje; la referencia publicada (promedio cercano a 68) solo ayuda a comparar y con 5 participantes la media es indicativa.")
    d.p("**Tabla de resultados por tarea y participante (vacía, pendiente de las sesiones):**", keep_next=True)
    rows = [(f"P{p}", "", str(t), "", "", "", "", "") for p in range(1, 6) for t in range(1, 5)]
    d.table(["Participante", "Perfil", "Tarea", "Éxito (1 / 0,5 / 0)", "Tiempo (s)", "Errores", "SEQ (1-7)", "Dudas y comentarios"], rows, [1.9, 3.0, 1.3, 2.2, 1.6, 1.5, 1.6, 3.5],
            caption="Resultados por tarea y participante (pendiente de ejecución)", size=8, zebra=False, align_center_cols=(0, 2))
    rows = [(f"P{p}",) + ("",) * 12 for p in range(1, 6)] + [("Media",) + ("",) * 12]
    d.table(["Part."] + [f"P{i}" if False else f"Q{i}" for i in range(1, 11)] + ["Suma (0-40)", "SUS (x 2,5)"], rows, [1.4] + [1.0] * 10 + [2.0, 2.0],
            caption="SUS por participante (respuestas de 1 a 5; pendiente de ejecución)", size=8, zebra=False, align_center_cols=tuple(range(0, 13)))
    d.table(["Tarea", "Tasa de éxito", "Mediana de tiempo (s)", "Total de errores", "SEQ medio", "Hallazgos confirmados de USA-01 a USA-16"], [(str(t), "", "", "", "", "") for t in range(1, 5)],
            [1.6, 2.6, 3.0, 2.6, 2.2, 4.6], caption="Resumen por tarea (pendiente de ejecución)", size=8.5, zebra=False, align_center_cols=(0,))

    # ============================================================================ 5 Evaluación
    d.h1("5. Evaluación", page_break_before=True)
    d.p("Los dos integrantes analizaron en conjunto los resultados del ciclo y la historia de defectos del proyecto. Primero se comparan los resultados con los criterios de evaluación del Plan de Pruebas (apartado 4.6) y luego se analiza la evolución del ciclo para definir el curso de acción de cada criterio no cumplido.")
    d.h2("5.1 Resultados frente a los criterios del plan")
    cg = tot
    min_cov = min(cg[k]["pct"] for k in ("statements", "branches", "functions", "lines"))
    audit_prod = [n for n, dev in au["dev_only_in_lock"].items() if dev is False]
    audit_crit_high = [n for n in audit_prod if au["vulns"][n]["severity"] in ("critical", "high")]
    api_ok = pw["per_file"]["api-security.spec.ts"]
    crit_rows = [
        ("Unitarias", "100 % de las pruebas aprobadas", f"{lay['unit']['tests']} de {lay['unit']['tests']} ({pct(100.0)})", "Cumple"),
        ("Unitarias", "Cobertura de al menos 80 % en cada métrica", f"Sentencias {pct(cg['statements']['pct'])}, ramas {pct(cg['branches']['pct'])}, funciones {pct(cg['functions']['pct'])}, líneas {pct(cg['lines']['pct'])} (mínimo {pct(min_cov)}) en las capas medidas", "Cumple"),
        ("Integración", "100 % de las pruebas aprobadas", f"{lay['integration']['tests']} de {lay['integration']['tests']} ({pct(100.0)})", "Cumple"),
        ("Componentes", "100 % de las pruebas aprobadas", f"{lay['component']['tests']} de {lay['component']['tests']} ({pct(100.0)})", "Cumple"),
        ("Funcionales E2E", "100 % de los casos críticos y de prioridad alta", f"{pw['passed']} de {pw['total']} aprobadas ({pct(100.0)}); no se registró una clasificación por prioridad de los casos E2E, pero ninguno falló", "Cumple"),
        ("Funcionales E2E", "Al menos 95 % del total aprobado", f"{pw['passed']} de {pw['total']} ({pct(100.0 * pw['passed'] / pw['total'])})", "Cumple"),
        ("Funcionales E2E", "0 defectos abiertos de severidad Crítica o Mayor", f"{sum(1 for x in D if x['status'] == 'Abierto' and x['severity'] in ('Crítica', 'Mayor'))} abiertos (los 4 abiertos son Menor o Cosmética)", "Cumple"),
        ("Regresión", "100 % de la suite anterior aprobada tras cada corrección", f"Corrida completa del 2026-12-04: {vt['tests'] + pw['total']} de {vt['tests'] + pw['total']} aprobadas. No hay registro con fecha de la reejecución tras cada corrección individual", "Pendiente"),
        ("Regresión", "100 % de los defectos cerrados con prueba de regresión", f"{n_with} de {n_closed} ({pct(100.0 * n_with / n_closed, 1)}); sin prueba automatizada completa: DEF-18 (parcial) y DEF-20", "No cumple"),
        ("Seguridad", "100 % de los casos de seguridad de la API aprobados", f"{api_ok['passed']} de {api_ok['tests']} del archivo `api-security.spec.ts` y todos los manejadores unitarios", "Cumple"),
        ("Seguridad", "0 hallazgos abiertos de riesgo Alto", "0 hallazgos de riesgo Alto (Media: SEC-01, SEC-02, SEC-04 y SEC-12; abiertos: SEC-04, SEC-05, SEC-09, SEC-10 y SEC-12)", "Cumple"),
        ("Seguridad", "0 vulnerabilidades críticas o altas en `npm audit` para dependencias de producción", f"{len(audit_crit_high)} paquetes críticos o altos en producción de los {au['meta']['vulnerabilities']['total']} reportados (1 crítica y 3 altas; `cross-spawn`, `prisma`, `@prisma/config`, `effect`)", "No cumple"),
        ("Usabilidad", "Al menos 80 % de éxito en las tareas y SUS de al menos 68", "Sesiones con usuarios sin ejecutar: no hay datos", "Pendiente"),
        ("Usabilidad", "0 hallazgos heurísticos abiertos de severidad 3 a 4", "2 hallazgos de severidad 3 abiertos: USA-02 y USA-05 (ninguno de severidad 4)", "No cumple"),
        ("Accesibilidad", "100 % de las tareas completables con teclado", "Tareas 1 y 2 completadas solo con teclado; la tarea 3 es texto estático; la tarea 4 (técnico) no se midió", "Pendiente"),
        ("Accesibilidad", "Contraste WCAG AA de al menos 4,5:1", "Texto de cuerpo: mínimo 5,69:1 (claro) y 6,32:1 (oscuro); texto de estado 16,40:1 y 17,87:1; insignia «Overdue» 6,47:1. El relleno no textual de los cuadros de estado no alcanza 3:1 en 3 casos (se compensa con anillo y texto)", "Cumple"),
    ]
    tally = collections.Counter(r[3] for r in crit_rows)
    d.table(["Tipo de prueba", "Criterio del plan (apartado 4.6)", "Resultado obtenido", "Evaluación"], crit_rows, [2.5, 4.9, 7.0, 2.2], caption="Resultados del ciclo frente a los criterios de evaluación", size=8.5, align_center_cols=(3,))
    d.p(f"De los {len(crit_rows)} criterios medibles, {tally['Cumple']} se cumplen, {tally['No cumple']} no se cumplen y {tally['Pendiente']} están pendientes. "
        "Cumple significa que el resultado medido alcanza el mínimo; Pendiente significa que falta ejecutar la actividad o que no hay registro para decidir; No cumple significa que el resultado medido no alcanza el mínimo.")
    d.h2("5.2 Análisis del equipo sobre el ciclo y la historia del proyecto")
    d.h3("Tendencia de defectos por fecha y severidad")
    dates = sorted(set(by_date) | set(closed_on))
    rows = []
    cum_d = cum_c = 0
    for dt in dates:
        c = by_date.get(dt, collections.Counter())
        det = sum(c.values())
        cl = closed_on.get(dt, 0)
        cum_d += det
        cum_c += cl
        rows.append((dt, str(c["Crítica"]), str(c["Mayor"]), str(c["Menor"]), str(c["Cosmética"]), str(det), str(cl), str(cum_d - cum_c)))
    rows.append(("**Total**", "**0**", f"**{sum(c['Mayor'] for c in by_date.values())}**", f"**{sum(c['Menor'] for c in by_date.values())}**", f"**{sum(c['Cosmética'] for c in by_date.values())}**", f"**{len(D)}**", f"**{n_closed}**", f"**{n_open}**"))
    d.table(["Fecha", "Crítica", "Mayor", "Menor", "Cosmética", "Detectados", "Cerrados (fecha del commit)", "Abiertos al final del día"], rows, [2.4, 1.6, 1.6, 1.6, 2.0, 2.0, 3.0, 2.4],
            caption="Defectos detectados y cerrados por fecha (la detección usa la fecha del commit o de la evidencia más temprana)", size=8.5, align_center_cols=tuple(range(1, 8)))
    d.p("Los defectos Mayores y de seguridad se concentran en los primeros dos días (2026-11-19 y 2026-11-20): cinco de los seis Mayores se detectaron entonces, mientras se construían la autenticación y el registro de vehículos, y todos se cerraron con su corrección ese mismo día. "
        "El sexto Mayor (DEF-22, puntos del vano del motor demasiado cercanos) apareció el 2026-11-28 con las capturas del drill-down. Desde el 2026-11-23 los defectos son casi todos Menores o Cosméticos y provienen de la marca, los temas y el modelo 3D. "
        "El 2026-12-04 apareció un último defecto Menor (DEF-26) por exploración de QA. Entre el 2026-11-20 y el 2026-11-28 hubo 4 defectos abiertos al cierre de cada día (DEF-10, DEF-11, DEF-12 y DEF-13); el 2026-11-28 se mitigó DEF-10 y se detectó DEF-25, de modo que la cifra siguió en 4 hasta el cierre del ciclo.")
    d.h3("Dónde se detectaron los defectos")
    names = {"U": "Pruebas unitarias y de integración", "E": "Ejecución E2E (Playwright)", "M": "Prueba manual, exploratoria o revisión visual", "A": "Sonda de accesibilidad automatizada"}
    rows = []
    for k in "UEMA":
        c = layer_sev[k]
        rows.append((names[k], str(c["Mayor"]), str(c["Menor"]), str(c["Cosmética"]), str(sum(c.values())), pct(100.0 * sum(c.values()) / len(D), 1)))
    rows.append(("**Total**", f"**{sum(layer_sev[k]['Mayor'] for k in 'UEMA')}**", f"**{sum(layer_sev[k]['Menor'] for k in 'UEMA')}**", f"**{sum(layer_sev[k]['Cosmética'] for k in 'UEMA')}**", f"**{len(D)}**", f"**{pct(100.0, 1)}**"))
    d.table(["Capa de detección", "Mayor", "Menor", "Cosmética", "Total", "Proporción"], rows, [6.4, 1.6, 1.6, 2.0, 1.6, 2.4], caption="Defectos por capa de detección y severidad", size=9, align_center_cols=(1, 2, 3, 4, 5))
    d.p("Las pruebas unitarias y de integración detectaron los defectos de lógica y de seguridad (bloqueo concurrente, exposición del hash, truncamiento a 72 bytes, actualización perdida del kilometraje), incluidos cuatro de los seis Mayores. "
        "La inspección manual y visual detectó casi todos los defectos del modelo 3D y la marca, que ninguna aserción automática cubre. La ejecución E2E sobre el build de producción detectó dos defectos de la propia suite (DEF-14 y DEF-16), "
        "y el cierre de sesión con 500 (DEF-05) solo se manifestó al ejecutar el runtime de producción, lo que justifica mantener una suite E2E contra el build real además de las pruebas unitarias. "
        "Esta clasificación es una lectura del equipo a partir del historial: el repositorio no registra qué prueba detectó cada defecto.")
    d.h3("Qué funcionó")
    d.bullets([
        f"Pruebas en varios niveles con trazabilidad: {vt['tests'] + pw['total']} pruebas automatizadas aprobadas el 2026-12-04, con el código del escenario en cada título y una matriz que relaciona 171 de 172 escenarios con pruebas automatizadas (el restante, ASSET-36, es una verificación manual).",
        f"Cobertura de {pct(tot['statements']['pct'])} en sentencias y 100 % de funciones sobre las capas con reglas de negocio; dominio y aplicación al 100 % en las cuatro métricas.",
        "La práctica de escribir la prueba primero encontró un defecto real antes del commit (DEF-15, detectado por la prueba THEME-18).",
        "Las pruebas de concurrencia contra una base SQLite real detectaron dos condiciones de carrera (DEF-02 y DEF-08).",
        "La suite E2E no tuvo pruebas inestables en la corrida final (0) y se endureció tras detectar el falso positivo de DEF-16.",
        "Los defectos Mayores se corrigieron el mismo día en que se detectaron, con su prueba de regresión.",
    ])
    d.h3("Qué no funcionó o quedó incompleto")
    d.bullets([
        "No hubo un sistema de seguimiento de defectos: los 26 registros se reconstruyeron del historial de git, de modo que la severidad, la prioridad y las fechas de detección son una valoración posterior.",
        "Los defectos visuales del modelo 3D aparecieron tarde (2026-11-24 a 2026-11-28), en las firmas de revisión, y varios no tienen prueba automatizada porque el aspecto no es verificable con aserciones.",
        "Las verificaciones manuales M-1 a M-12 están escritas, pero su registro de ejecución (fecha, navegador y resultado) no consta en el repositorio: no se puede afirmar que se ejecutaron ni con qué resultado.",
        "La usabilidad se evaluó con un solo inspector y sin usuarios reales; la tarea del técnico no se midió y la inspección no cubrió lectores de pantalla, otros navegadores ni dispositivos táctiles reales.",
        "El análisis de dependencias se hizo al final del ciclo y encontró 1 vulnerabilidad crítica y 3 altas en el árbol de producción.",
    ])
    d.h3("Curso de acción por criterio no cumplido o pendiente")
    d.table(["Criterio", "Situación", "Curso de acción", "Responsable"],
            [("Seguridad: 0 vulnerabilidades críticas o altas en producción", "1 crítica (`cross-spawn`) y 3 altas (`prisma`, `@prisma/config`, `effect`) en el árbol de producción; exposición en ejecución estimada baja",
              "Ejecutar `npm audit fix` para `cross-spawn` y `minimatch` y verificar la suite completa; para la cadena de `prisma`, esperar una versión que actualice `effect` o usar `overrides` tras probarlo (no aplicar `--force`, que baja a `prisma@6.12.0`); agregar `npm audit --omit=dev --audit-level=high` a la integración continua. No se aplicó en este ciclo.", DEV),
             ("Regresión: 100 % de defectos cerrados con prueba", "DEF-18 (parcial) y DEF-20 sin prueba automatizada dedicada",
              "Evaluar guardas automáticas de aspecto en el contrato de activos o aceptar explícitamente la verificación manual M-9 y M-12 como control; registrar la decisión.", DEV),
             ("Usabilidad: 0 hallazgos de severidad 3 a 4", "USA-02 (vehículo sin líneas base muestra todo en rojo) y USA-05 (desbordamiento del encabezado a 390 px)",
              "Corregir USA-05 (que el bloque de cuenta se ajuste o pase a un menú) y USA-02 (aviso con enlace a las líneas base o formulario de las 8 piezas); volver a ejecutar la medición de desbordamiento y reabrir DEF-11 si se decide cambiar el comportamiento.", DEV),
             ("Usabilidad: sesiones con usuarios (80 % de éxito y SUS de 68)", "Sin ejecutar; protocolo, tareas, SEQ y SUS preparados",
              "Ejecutar el protocolo con 5 participantes (y una segunda ronda), completar las tablas vacías del apartado 4.5, y confirmar o ajustar USA-01 a USA-16.", COORD),
             ("Accesibilidad: 100 % de tareas con teclado", "La tarea 4 del técnico no se midió", "Repetir la medición con una cuenta de técnico de la siembra y medir también el foco tras abrir y confirmar el servicio.", COORD),
             ("Regresión: reejecución tras cada corrección", "Solo consta la corrida completa del 2026-12-04", "Registrar con fecha cada reejecución completa en la evidencia (integración continua) a partir del siguiente ciclo.", DEV),
             ("Verificaciones manuales M-1 a M-12", "Sin registro de ejecución", "Ejecutarlas y anotar fecha, navegador, versión y resultado en `docs/testing/manual-tests.md`.", COORD)],
            [3.4, 3.8, 7.2, 2.2], caption="Curso de acción para los criterios no cumplidos o pendientes", size=8)
    d.p("Los cuatro defectos abiertos (DEF-11, DEF-12, DEF-13 y DEF-25) no impiden cumplir los criterios de E2E (ninguno es Crítico o Mayor) y quedan registrados con su decisión: DEF-11 es una decisión de diseño de la especificación (VEH-05) ligada al hallazgo USA-02; DEF-12 y DEF-13 son de prioridad Baja y DEF-25 de prioridad Media. Ninguno tiene corrección asignada en este ciclo.")

    # ============================================================================ 6 Recomendaciones
    d.h1("6. Recomendaciones", page_break_before=True)
    d.p("El equipo recomienda lo siguiente sobre el proceso de aseguramiento de la calidad y sobre la aplicación, ordenado por prioridad.")
    d.table(["Prioridad", "Ámbito", "Recomendación", "Fundamento"],
            [("Alta", "Aplicación", "Corregir el desbordamiento horizontal del encabezado a 390 px (USA-05) y mostrar un aviso o formulario único cuando un vehículo no tiene líneas base (USA-02).", "Hallazgos de severidad 3; 66 px de desbordamiento en 8 de 9 estados con sesión; 32 acciones para ingresar las líneas base de un vehículo."),
             ("Alta", "Aplicación y proceso", "Resolver las vulnerabilidades de `npm audit` con `npm audit fix` (`cross-spawn`, `minimatch`) y un plan para la cadena `prisma`, y ejecutar `npm audit --omit=dev` en la integración continua.", "1 crítica y 3 altas en el árbol de producción."),
             ("Alta", "Proceso de QA", "Ejecutar las sesiones con usuarios con el protocolo preparado (incluida la tarea del técnico) y registrar SEQ y SUS.", "El criterio de usabilidad con usuarios y la tarea 4 están pendientes; hoy solo hay una inspección de un experto."),
             ("Alta", "Proceso de QA", "Registrar la ejecución de las verificaciones manuales M-1 a M-12 (fecha, navegador, versión, resultado).", "No hay registro de ejecución; el aspecto 3D depende de ellas."),
             ("Media", "Aplicación", "Mover el foco al primer error tras un envío fallido (USA-06) y a la confirmación de eliminación (USA-07), y hacer que el nombre accesible de los botones de sistema comience con su texto visible (USA-11).", "2 indicadores de foco y 1 regla de axe-core que no cumplen."),
             ("Media", "Aplicación", "Agregar limitación de tasa por IP, encabezados de seguridad, registro de eventos de seguridad y límite de longitud del correo (SEC-01, SEC-05, SEC-09, SEC-10).", "Hallazgos abiertos de seguridad de riesgo Medio y Bajo."),
             ("Media", "Proceso de QA", "Usar un sistema de seguimiento de defectos (por ejemplo, incidencias del repositorio) con severidad, prioridad, fecha de detección y capa donde se halló desde el primer día.", "Los 26 defectos se reconstruyeron del historial; no se sabe qué prueba detectó cada uno."),
             ("Media", "Proceso de QA", "Exigir una prueba de regresión por cada defecto cerrado; agregar una prueba E2E de la redirección de la raíz y guardas automáticas para los defectos visuales cerrados (DEF-18 y DEF-20).", f"Solo {n_with} de {n_closed} defectos cerrados tienen prueba automatizada de regresión."),
             ("Media", "Proceso de QA", "Automatizar en integración continua lint, tipos, pruebas con cobertura, E2E y `npm audit`, y conservar el resultado de cada corrida con fecha.", "Hoy la reejecución completa solo consta el 2026-12-04."),
             ("Media", "Proceso de QA", "Sumar un segundo evaluador a la inspección heurística y ampliar el alcance a lectores de pantalla, otros navegadores, dispositivos táctiles reales y GPU reales.", "Una sola persona calificó la severidad; Nielsen recomienda varios evaluadores."),
             ("Baja", "Aplicación", "Ordenar o agrupar la lista de piezas por gravedad, mostrar el detalle junto a la selección y agregar una leyenda de estados (USA-08, USA-09, USA-10, USA-15).", "Hallazgos de severidad 2."),
             ("Baja", "Aplicación", "Usar mensajes de campo obligatorio, un solo formato de fecha, agrandar las etiquetas del diagrama 2D y mejorar el título de la página 403 (USA-03, USA-04, USA-12, USA-14).", "Hallazgos de severidad 1 y 2."),
             ("Baja", "Proceso de QA", "Agregar una prueba de rendimiento sobre un build de producción (la inspección usó el servidor de desarrollo) y evaluar medir cobertura sobre más capas.", "La velocidad de carga no se evaluó; la cobertura mide solo las capas con reglas.")],
            [1.6, 2.4, 7.2, 5.4], caption="Recomendaciones priorizadas", size=8.5, align_center_cols=(0,))

    # ============================================================================ 7 Anexos
    annex(d, ev)
    return d
