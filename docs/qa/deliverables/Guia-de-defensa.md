# Guía de defensa — TwinES (ISW-622)

Defensa: sábado 5 de diciembre de 2026. Grupo TwinES: Josué David Solís Gamboa (coordinador, líder de pruebas) y Bernal Santiago Vargas Solís (desarrollo y automatización).

## Antes de salir

- [ ] Laptop cargada, cargador, adaptador HDMI/USB-C.
- [ ] `cd twines && npm ci` ya ejecutado; `twines/.env` presente; `npx playwright install chromium` hecho.
- [ ] Corrida de ensayo completa sin errores (`npm test`, `npm run test:e2e`).
- [ ] Abrir de antemano: el Plan, el Informe, `docs/qa/evidence/2026-12-04/playwright-report/index.html` y `docs/qa/evidence/2026-12-04/01-vitest.txt` (tabla de cobertura al final).
- [ ] Sin conexión a internet también funciona: la suite no depende de servicios externos.

## Demostración en vivo (orden sugerido, ~12 min)

| Paso | Quién | Comando o acción | Qué se debe ver |
|------|-------|------------------|-----------------|
| 1 | David | Presentar objetivo, alcance y estrategia (Plan, secciones 3 y 4) | — |
| 2 | Bernal | `cd twines && npm test` | 99 archivos, 1556 pruebas aprobadas, ~15 s |
| 3 | Bernal | `npm run test:coverage` | Sentencias 99,57 %, ramas 96,98 %, funciones 100 %, líneas 99,63 % (umbral 80 %) |
| 4 | Bernal | Abrir una prueba unitaria con particiones de equivalencia y valores límite (p. ej. `tests/unit/domain/part-health/`) | Explicar la técnica, no solo el resultado |
| 5 | Bernal | `npm run test:e2e` (3–4 min; mientras corre, David sigue con el paso 6) | 103 pruebas aprobadas en Chromium |
| 6 | David | Informe 4.2–4.4: defectos (26), regresión y seguridad (SEC-01…SEC-12, `npm audit`) | — |
| 7 | David | Informe 4.5: usabilidad, capturas y protocolo SUS | — |
| 8 | Ambos | Informe 5 y 6: qué criterios no se cumplen y el plan de acción | — |

Si el E2E falla por un problema del entorno (puerto ocupado), mostrar el reporte HTML guardado de la corrida del 4 de diciembre y explicar que la suite se niega a reutilizar un servidor ajeno a propósito.

## Preguntas probables

- **¿Por qué 1556 pruebas si el inventario cuenta menos casos?** El inventario cuenta llamadas estáticas `it(`/`test(`; los casos parametrizados con `it.each` se expanden al ejecutarse.
- **¿Por qué la cobertura solo mide algunas capas?** Se miden las capas sin framework (dominio, aplicación y módulos puros); la interfaz y los adaptadores se cubren con pruebas de componentes y E2E. Está declarado en `twines/vitest.config.ts`.
- **¿Cómo garantizan la regresión?** Cada corrección de defecto agregó o conservó una prueba que lo reproduce, y la suite completa se vuelve a ejecutar en cada cambio. Tabla DEF → prueba en el Informe 4.3.
- **¿Hicieron pruebas con usuarios reales?** Se hizo una evaluación heurística experta y verificaciones automáticas de accesibilidad. El protocolo con usuarios (tareas, SEQ, SUS) está preparado y pendiente; no se reportan métricas que no se midieron.
- **¿Qué tan grave es lo de `npm audit`?** Son dependencias transitivas, pero están en el árbol de producción: `cross-spawn` llega por `@react-three/drei` → `cross-env` y por `prisma` → `@prisma/dev`; `effect` por `prisma` → `@prisma/config`. La vulnerabilidad crítica de `cross-spawn` requiere que la aplicación lance procesos con argumentos controlados por un atacante, y la app no lanza procesos al atender peticiones (solo las herramientas de línea de comandos lo hacen), así que la explotación en tiempo de ejecución es poco probable; aun así, el criterio de 0 críticas/altas no se cumple. Ver SEC-12 en el Informe; la acción recomendada es actualizar Prisma y ejecutar `npm audit fix` con la suite como red de seguridad.
- **¿Por qué no hay límite de intentos global en el inicio de sesión?** Existe un bloqueo por correo (SEC-01/SEC-02); un límite por IP queda como recomendación para producción.
- **¿Qué defectos siguen abiertos y por qué?** Ver la tabla resumen del Anexo 7.1; ninguno es de severidad crítica.

## Entrega en la plataforma

Subir `entrega/TwinES-Grupo-QA.zip` (se regenera con `python docs/qa/build/package_submission.py`): contiene el Plan, el Informe, la evidencia y el código fuente sin `node_modules`, `.env`, bases de datos ni artefactos de compilación.
