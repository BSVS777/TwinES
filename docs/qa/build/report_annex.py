"""Annexes of the Informe de Pruebas (section 7)."""
from __future__ import annotations

import collections

import data_cases as dc
import data_defects as dd
import evidence
from common import *  # noqa: F401,F403
from docx_kit import Doc


def numbered(steps) -> str:
    return "\n".join(f"{i}. {s}" for i, s in enumerate(steps, 1))


def fix_text(d: dict) -> str:
    if d.get("fix_text"):
        return d["fix_text"]
    return f"`{d['fix_hash']}` {d['fix_when']}"


# ---------------------------------------------------------------------------------------------- 7.1
def defects_annex(d: Doc) -> None:
    d.h2("7.1 Formato de defectos")
    d.p("Los 26 defectos del proyecto se presentan con la plantilla «Defectos» del curso. Los campos Notas incluyen la fecha de detección, el commit de corrección, la prueba de regresión y el estado. "
        "Los defectos se reconstruyeron del historial de git y de la evidencia del repositorio (véase el apartado 3.3): la severidad y la prioridad son una valoración del equipo, y los datos de entorno corresponden al lugar donde se reproduce el defecto. "
        "Severidad: Crítica, Mayor, Menor o Cosmética; prioridad: Alta, Media o Baja (Plan de Pruebas, apartado 4.2).")
    for x in dd.DEFECTS:
        hw, so, nav, res = x["env"]
        notes = (f"Capa de detección: {dd.LAYER_LABEL[x['layer']]}. Fecha de detección: {x['date']} ({x['detected_note']}).\n"
                 f"Commit de corrección: {fix_text(x)}\n"
                 f"Prueba de regresión: {x['regression']}\n"
                 f"Estado: {x['status']}.")
        d.kv_table([("Código", x["code"]), ("Hardware y software", hw), ("Sistema operativo", so), ("Navegador", nav), ("Resolución", res),
                    ("Comentarios", x["comments"]), ("Nombre", x["name"]), ("Descripción", x["description"]), ("Encargado", x["owner"]),
                    ("Precondiciones", x["pre"]), ("Pasos", numbered(x["steps"])), ("Resultado esperado", x["expected"]), ("Resultado obtenido", x["obtained"]),
                    ("Prioridad", x["priority"]), ("Severidad", x["severity"]), ("Notas", notes)],
                   label_w=3.6, size=8.5, caption=f"Defecto {x['code']}: {x['name']}")
    d.h3("Resumen de defectos")
    rows = []
    for x in dd.DEFECTS:
        fix = x["fix_hash"] if x["fix_hash"] != "ninguno" else "Sin corrección"
        rows.append((x["code"], x["name"], dd.LAYER_LABEL[x["layer"]].split(" (")[0], x["severity"], x["priority"], x["date"], fix, x["status"]))
    d.table(["Código", "Nombre", "Detectado por", "Severidad", "Prioridad", "Fecha", "Commit", "Estado"], rows, [1.4, 5.6, 2.6, 1.6, 1.4, 1.8, 1.6, 1.5],
            caption="Resumen de los 26 defectos", size=7.5, align_center_cols=(0, 3, 4, 5, 6, 7))
    c_sev = collections.Counter(x["severity"] for x in dd.DEFECTS)
    c_pri = collections.Counter(x["priority"] for x in dd.DEFECTS)
    c_st = collections.Counter(x["status"] for x in dd.DEFECTS)
    d.p(f"Por severidad: Crítica {c_sev['Crítica']}, Mayor {c_sev['Mayor']}, Menor {c_sev['Menor']}, Cosmética {c_sev['Cosmética']}. "
        f"Por prioridad: Alta {c_pri['Alta']}, Media {c_pri['Media']}, Baja {c_pri['Baja']}. Por estado: Cerrado {c_st['Cerrado']}, Abierto {c_st['Abierto']}.")


# ---------------------------------------------------------------------------------------------- 7.2
def checklist(d: Doc, title: str, intro: str, items, caption: str) -> None:
    d.h3(title)
    d.p(intro, size=10)
    rows = [(str(i), it[0], it[1], it[2]) for i, it in enumerate(items, 1)]
    for r in rows:
        assert r[2] in ("Sí", "No", "N/A"), r
    d.table(["#", "Elemento verificado", "Sí / No / N/A", "Evidencia o comentario"], rows, [0.8, 6.4, 1.9, 7.5], caption=caption, size=8.5, align_center_cols=(0, 2))
    c = collections.Counter(r[2] for r in rows)
    d.p(f"Total: Sí {c['Sí']}, No {c['No']}, N/A {c['N/A']}.", size=9.5)


def checklists_annex(d: Doc, ev: dict) -> None:
    vt, pw, au = ev["vitest"], ev["pw"], ev["audit"]
    cov = ev["coverage"]["total"]
    d.h2("7.2 Listas de chequeo")
    d.p("Cada elemento se marcó Sí, No o N/A (no aplica) a partir de la evidencia del ciclo; ninguna respuesta es una suposición. Donde la evidencia no permite afirmar, la respuesta es No y el comentario lo explica.")
    tot_ids = sum(len(v) for v in ev["ids"].values())
    checklist(d, "Lista de chequeo de salida de la versión", "Estado del build `feat/visual-polish-3d-brand` (commit `1682b68`) frente a los criterios de salida del plan.", [
        ("La versión probada está identificada (rama y commit)", "Sí", "Rama `feat/visual-polish-3d-brand`, commit `1682b68`."),
        ("Todas las pruebas de Vitest se aprobaron", "Sí", f"{vt['passed']} de {vt['tests']}; {vt['failed']} fallidas, {vt['skipped']} omitidas."),
        ("Todas las pruebas E2E se aprobaron", "Sí", f"{pw['passed']} de {pw['total']}; {pw['unexpected']} inesperadas, {pw['skipped']} omitidas, {pw['flaky']} inestables."),
        ("La cobertura alcanza el umbral de 80 % en las cuatro métricas", "Sí", f"Sentencias {cov['statements']['pct']} %, ramas {cov['branches']['pct']} %, funciones {cov['functions']['pct']} %, líneas {cov['lines']['pct']} %.".replace(".", ",")),
        ("ESLint no reporta problemas", "Sí", "`02-eslint.txt` vacío; código de salida 0."),
        ("TypeScript no reporta errores", "Sí", "`03-tsc.txt` vacío; código de salida 0."),
        ("Las pruebas E2E se ejecutan sobre el build de producción", "Sí", "`next start` en el puerto 3200 con `e2e.db` recreada."),
        ("Cada escenario de la especificación tiene una prueba automatizada o una verificación manual", "Sí", f"{tot_ids} de 172 escenarios con prueba automatizada; ASSET-36 se verifica con el procedimiento manual M-10."),
        ("No hay defectos abiertos de severidad Crítica o Mayor", "Sí", "Los 4 defectos abiertos son Menor o Cosmética."),
        ("Todos los defectos abiertos tienen una decisión documentada", "Sí", "DEF-11, DEF-12, DEF-13 y DEF-25 con su decisión en el anexo 7.1."),
        ("Todos los defectos cerrados tienen una prueba de regresión automatizada", "No", "DEF-18 (parcial) y DEF-20 no la tienen; véase el apartado 4.3."),
        ("`npm audit` no reporta vulnerabilidades críticas o altas en dependencias de producción", "No", "1 crítica y 3 altas en el árbol de producción (apartado 4.4)."),
        ("Las verificaciones manuales M-1 a M-12 se ejecutaron y se registró su resultado", "No", "No existe un registro de ejecución en el repositorio."),
        ("Se ejecutaron sesiones de usabilidad con usuarios reales", "No", "Solo hay una inspección heurística; el protocolo está pendiente."),
        ("La evidencia de la corrida está archivada con fecha", "Sí", "`docs/qa/evidence/2026-12-04/`."),
        ("Se registró la reejecución completa tras cada corrección individual", "No", "Solo consta la corrida completa del 2026-12-04."),
    ], "Lista de chequeo de salida de la versión")

    checklist(d, "Lista de chequeo de seguridad", "Controles de la revisión de seguridad (apartado 4.4) y su verificación.", [
        ("Las contraseñas se guardan con un hash lento y sal", "Sí", "bcrypt (`bcryptjs`), costo 12."),
        ("La contraseña de más de 72 bytes no se trunca silenciosamente", "Sí", "Rechazada en el registro (DEF-04 corregido; prueba `still checks a password of exactly 72 bytes`)."),
        ("Un correo incorrecto y una contraseña incorrecta dan el mismo mensaje", "Sí", "AUTH-08 (E2E, caso CP-02)."),
        ("Se bloquea el inicio de sesión tras fallos repetidos", "Sí", "5 fallos, 15 minutos de bloqueo; AUTH-10 (CP-03); el bloqueo concurrente se corrigió en DEF-02."),
        ("El token de sesión es aleatorio y solo se guarda su resumen", "Sí", "32 bytes aleatorios; se guarda SHA-256."),
        ("La cookie de sesión es `HttpOnly` y `SameSite`", "Sí", "`HttpOnly`; `SameSite=Lax`; `Secure` según `NODE_ENV` (límite en SEC-06)."),
        ("El cierre de sesión invalida la sesión en el servidor", "Sí", "AUTH-12 (CP-04); defecto DEF-05 corregido."),
        ("Toda operación que modifica datos verifica el encabezado `Origin`", "Sí", "CP-18 (E2E): `Origin` ajeno o ausente responde 403."),
        ("Los endpoints rechazan las llamadas sin sesión con 401", "Sí", "AUTH-14 (CP-16)."),
        ("El rol se verifica en el servidor (403)", "Sí", "AUTH-15 y VEH-17 (CP-19); el rol no se puede inyectar en el registro."),
        ("Un propietario no accede a vehículos de otro (sin IDOR)", "Sí", "VEH-12 y VEH-13 (CP-17), respuesta 404."),
        ("Las entradas se validan en el servidor con esquemas", "Sí", "zod en cada cuerpo; VEH-03 (CP-06)."),
        ("No se expone el hash de contraseña en las respuestas", "Sí", "Defecto DEF-03 corregido con prueba."),
        ("No se descargan modelos ni fuentes de terceros", "Sí", "ASSET-38 (CP-15)."),
        ("Los secretos están fuera del repositorio", "Sí", "`.env` ignorado; las contraseñas de la siembra provienen del entorno (el contenido de `.env.example` no se revisó para este informe)."),
        ("Existe limitación de tasa por IP", "No", "SEC-01 y SEC-04 (abiertos o aceptados para el MVP)."),
        ("Hay encabezados de seguridad HTTP", "No", "SEC-05 (abierto)."),
        ("Se registran los eventos de seguridad", "No", "SEC-09 (abierto)."),
        ("Se limita el tamaño del correo y de los cuerpos de solicitud", "No", "SEC-10 (abierto)."),
        ("Las dependencias de producción no tienen vulnerabilidades críticas o altas", "No", "SEC-12: 1 crítica y 3 altas; exposición en ejecución baja."),
    ], "Lista de chequeo de seguridad")

    checklist(d, "Lista de chequeo de usabilidad y accesibilidad", "Verificaciones del apartado 4.5 (inspección heurística y mediciones automatizadas del 2026-12-04).", [
        ("El flujo de la tarea 1 se completa solo con teclado", "Sí", "17 pulsaciones de Tab y 3 de Enter."),
        ("El flujo de la tarea 2 se completa solo con teclado", "Sí", "Indicador 2 de la tabla de indicadores."),
        ("La tarea 4 (técnico) se completa solo con teclado", "N/A", "No se midió: no se dispuso de una cuenta de técnico."),
        ("Hay un indicador de foco visible", "Sí", "Indicadores 5 y 6."),
        ("El foco se conserva tras un envío fallido", "No", "Indicador 3; USA-06."),
        ("El foco se gestiona al abrir la confirmación de eliminación", "No", "Indicador 4; USA-07."),
        ("Los mensajes de error están enlazados con su campo", "Sí", "Indicador 8 (`aria-describedby`)."),
        ("El estado no depende solo del color en lista, panel y resumen", "Sí", "Indicador 9."),
        ("El estado no depende solo del color en los marcadores 3D", "No", "Indicador 10 (parcial); USA-13."),
        ("El contraste del texto es de al menos 4,5:1 en ambos temas", "Sí", "Mínimo 5,69:1 (claro) y 6,32:1 (oscuro)."),
        ("El texto de estado y la insignia «Overdue» cumplen el contraste", "Sí", "Indicadores 13 y 14."),
        ("axe-core no reporta violaciones", "No", "Una regla, `label-content-name-mismatch`; USA-11."),
        ("No hay desbordamiento horizontal a 390 px", "No", "8 de 12 estados; USA-05."),
        ("Las áreas táctiles alcanzan el mínimo de 24 px (WCAG 2.2)", "No", "Indicador 21."),
        ("El idioma, el título y la estructura de la página son correctos", "Sí", "Indicador 22."),
        ("Existe un respaldo accesible sin WebGL", "Sí", "VIEW-06 (CP-12): diagrama 2D con 8 zonas."),
        ("Se evaluó con lectores de pantalla", "No", "Fuera del alcance de la inspección."),
        ("Se evaluó con usuarios reales (tareas, SEQ y SUS)", "No", "Pendiente (apartado 4.5)."),
    ], "Lista de chequeo de usabilidad y accesibilidad")

    # test-case review: computed from the real case records
    cases = dc.CASES
    required = ("code", "module", "scenario", "kind", "file", "name", "description", "pre", "steps", "expected", "success", "failure", "priority", "comments")
    complete = all(all(c.get(k) for k in required) for c in cases)
    modules = {c["module"].split(" ")[0] for c in cases}
    kinds = collections.Counter(c["kind"] for c in cases)
    checklist(d, "Lista de chequeo de revisión de los casos de prueba", "Revisión de los casos del anexo 7.3.", [
        (f"Cada caso tiene todos los campos de la plantilla del curso ({len(cases)} casos)", "Sí" if complete else "No", "Código, entorno, nombre, descripción, encargado, precondiciones, pasos, resultados esperados, éxito, fracaso, prioridad y notas."),
        ("Cada caso tiene un código único", "Sí" if len({c['code'] for c in cases}) == len(cases) else "No", f"{cases[0]['code']} a {cases[-1]['code']}."),
        ("Cada caso se deriva de una prueba automatizada real, con su archivo y nombre", "Sí", "Campo Notas; los nombres se buscan en la evidencia de la corrida al generar el documento."),
        ("Cada caso tiene el resultado real de la corrida del 2026-12-04", "Sí", "Campo Notas."),
        ("Cada caso se relaciona con un escenario de la especificación", "Sí", "Campo Notas."),
        ("Los casos cubren todos los módulos", "Sí" if modules >= {m[0] for m in MODULES} else "No", ", ".join(m for m in [x[0] for x in MODULES] if m in modules) + "; además seguridad de la API, flujo del técnico y regresión."),
        ("Los casos incluyen pruebas de nivel unitario, integración, componente y E2E", "Sí" if len(kinds) == 4 else "No", ", ".join(f"{k} {v}" for k, v in sorted(kinds.items())) + "."),
        ("Hay casos negativos (entradas inválidas o acceso denegado)", "Sí", "CP-02, CP-03, CP-06, CP-16, CP-17 y CP-18."),
        ("Hay casos de valores límite", "Sí", "CP-03, CP-06, CP-09 y CP-10."),
        ("Hay casos de regresión de defectos", "Sí", "CP-04 (DEF-05), CP-07 (DEF-08) y CP-20 (DEF-26)."),
        ("Hay casos de seguridad y de accesibilidad", "Sí", "CP-16 a CP-19 (seguridad); CP-11 y CP-12 (accesibilidad)."),
        ("Los casos incluyen pasos manuales ejecutados por una persona", "N/A", "Los casos son automatizados; las verificaciones manuales M-1 a M-12 no tienen registro de ejecución."),
        ("Un segundo revisor aprobó los casos", "No", "No hay registro de una revisión por pares independiente de los casos."),
    ], "Lista de chequeo de revisión de los casos de prueba")


# ---------------------------------------------------------------------------------------------- 7.3
def case_result(ev: dict, c: dict) -> str:
    out = []
    if c["kind"] == "e2e":
        fname = c["file"].split("/")[-1]
        for t in c["titles"]:
            hits = [n for n in ev["pw"]["names"] if n[0] == fname and t in n[1]]
            assert hits, (c["code"], t)
            st = collections.Counter(h[2] for h in hits)
            assert set(st) == {"expected"}, (c["code"], st)
            ms = sum(h[3] for h in hits)
            out.append(f"`{t}`: Aprobado ({len(hits)} {"ejecución" if len(hits) == 1 else "ejecuciones"}, {ms} ms)")
    else:
        names = ev["vitest"]["names"][c["file"]]
        for t in c["titles"]:
            hits = [n for n in names if t in n[0]]
            assert hits, (c["code"], t)
            assert {h[1] for h in hits} == {"passed"}, (c["code"], t)
            ms = sum(h[2] for h in hits)
            out.append(f"`{t}`: Aprobado ({len(hits)} {"ejecución" if len(hits) == 1 else "ejecuciones"}, {ms:.0f} ms)")
    return "\n".join(f"- {o}" for o in out)


def cases_annex(d: Doc, ev: dict) -> None:
    d.h2("7.3 Casos de prueba")
    d.p("Veinte casos representativos con la plantilla «Caso de prueba» del curso. Cada caso se derivó de una prueba automatizada real; el campo Notas indica el archivo, la prueba, el escenario de la especificación y el resultado real de la corrida del 2026-12-04, "
        "tomado de `01-vitest-results.json` o `05-playwright-results.json` al generar este documento. Los pasos describen lo que la prueba hace.")
    added = {r["path"]: r["added"] for r in ev["inventory"]}
    for c in dc.CASES:
        hw, so, nav, res = dc.ENV[c["kind"]]
        owner = dc.OWNER_E2E if c["kind"] == "e2e" else dc.OWNER_UNIT
        notes = (f"Escenario: {c['scenario']}.\nArchivo: `twines/{c['file']}` (agregado al repositorio el {added[c['file']]}).\n"
                 f"Resultado de la corrida del 2026-12-04:\n{case_result(ev, c)}")
        d.kv_table([("Código", c["code"]), ("Hardware y software", hw), ("Sistema operativo", so), ("Navegador", nav), ("Resolución", res),
                    ("Comentarios", c["comments"]), ("Nombre", c["name"]), ("Descripción", c["description"]), ("Encargado", owner),
                    ("Precondiciones", c["pre"]), ("Pasos", numbered(c["steps"])), ("Resultados esperados", c["expected"]),
                    ("Éxito", c["success"]), ("Fracaso", c["failure"]), ("Prioridad", c["priority"]), ("Notas", notes)],
                   label_w=3.6, size=8.5, caption=f"Caso {c['code']}: {c['name']}")
    rows = [(c["code"], c["module"], c["scenario"], {"e2e": "E2E", "unit": "Unitaria", "integration": "Integración", "component": "Componente"}[c["kind"]], c["priority"], "Aprobado") for c in dc.CASES]
    d.table(["Caso", "Módulo", "Escenario", "Nivel", "Prioridad", "Resultado"], rows, [1.4, 2.6, 6.2, 2.0, 1.6, 2.8], caption="Resumen de los casos de prueba", size=8.5, align_center_cols=(0, 1, 3, 4, 5))


# ---------------------------------------------------------------------------------------------- 7.4
def evidence_annex(d: Doc, ev: dict) -> None:
    d.h2("7.4 Índice de evidencias")
    shots = sorted(p.name for p in evidence.SHOTS.glob("*.png"))
    rows = [
        ("`docs/qa/evidence/2026-12-04/00-environment.txt`", "Versiones y entorno de la corrida", "3.2"),
        ("`docs/qa/evidence/2026-12-04/01-vitest.txt` y `01-vitest-results.json`", "Salida y resultado JSON de Vitest con cobertura", "4.1, 5.1, 7.3"),
        ("`docs/qa/evidence/2026-12-04/coverage/coverage-summary.json`", "Resumen de cobertura por archivo y total", "4.1"),
        ("`docs/qa/evidence/2026-12-04/02-eslint.txt`", "Salida de ESLint (vacía)", "4.1"),
        ("`docs/qa/evidence/2026-12-04/03-tsc.txt`", "Salida de TypeScript (vacía)", "4.1"),
        ("`docs/qa/evidence/2026-12-04/04-npm-audit.txt` y `.json`", "Resultado de `npm audit`", "4.4"),
        ("`docs/qa/evidence/2026-12-04/05-playwright.txt`, `05-playwright-results.json` y `playwright-report/index.html`", "Salida, resultado JSON e informe HTML de Playwright", "4.2, 7.3"),
        ("`docs/qa/evidence/2026-12-04/99-exit-codes.txt`", "Códigos de salida de cada comando", "3.2"),
        ("`docs/qa/evidence/usability/screenshots/`", f"{len(shots)} capturas de la inspección de usabilidad (8 se incluyen en el apartado 4.5)", "4.5"),
        ("`docs/qa/source/test-inventory.md`", "Inventario de las pruebas por archivo, con escenarios, fecha y commit de incorporación", "4.1, 4.2"),
        ("`docs/qa/source/defects.md`", "Registro original de defectos y su resumen", "4.2, 4.3, 7.1"),
        ("`docs/qa/source/security.md`", "Revisión de seguridad original", "4.4"),
        ("`docs/qa/source/usability.md`", "Inspección heurística original, indicadores y protocolo", "4.5"),
        ("`docs/testing/manual-tests.md` y `docs/testing/traceability.md`", "Verificaciones manuales M-1 a M-12 y matriz de trazabilidad", "4.5, 7.2"),
        ("`openspec/specs/*/spec.md` y `openspec/changes/visual-polish-3d-brand/`", "Especificaciones con los 172 escenarios, tareas y registro de corridas E2E del 2026-11-28", "3.2, 4.3"),
        ("`twines/tests/`", "Código de las pruebas unitarias, de integración, de componentes y E2E", "4, 7.3"),
        ("`odd/tasks/qa-deliverables.md`", "Documento de seguimiento del trabajo de QA y calendario planificado", "Plan, 4.5"),
        ("`docs/qa/build/build_docs.py`", "Generador de ambos documentos a partir de la evidencia", "Todo el informe"),
    ]
    d.table(["Ubicación", "Contenido", "Apartados"], rows, [7.6, 7.0, 2.0], caption="Índice de evidencias", size=8.5, align_center_cols=(2,))
    d.p("Para regenerar los documentos: `python docs/qa/build/build_docs.py` desde la raíz del repositorio.", size=10)


def annex(d: Doc, ev: dict) -> None:
    d.h1("7. Anexos", page_break_before=True)
    defects_annex(d)
    checklists_annex(d, ev)
    cases_annex(d, ev)
    evidence_annex(d, ev)
