"""Usability content (Spanish), translated from docs/qa/source/usability.md. The inspection of 2026-12-04 was an expert
heuristic evaluation plus automated checks; it was NOT a study with real users."""

ENV = [
    ("Fecha", "2026-12-04"),
    ("Equipo", "Windows 11 Pro, Node 24.21.0"),
    ("Aplicación", "TwinES MVP, servidor de desarrollo de Next.js 16.4.6 (Turbopack) en el puerto 3300, base `dev.db` existente, `APP_ORIGIN` fijado en `http://localhost:3300` solo para ese proceso"),
    ("Navegador", "Chromium 159.0.8154.6, sin interfaz gráfica, Playwright 1.65.1; WebGL por renderizado de software (SwiftShader)"),
    ("Motor de accesibilidad", "axe-core 4.14.1 (la copia ya presente en `node_modules`), etiquetas wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa y best-practice"),
    ("Ventana de escritorio", "1366x768"),
    ("Ventana móvil", "390x844, factor de escala 2, táctil habilitado. Solo se cambia el tamaño de la ventana (sin emulación de dispositivo móvil), por lo que el viewport de diseño mide 390 px y el desbordamiento horizontal aparece como `scrollWidth > clientWidth`"),
    ("Temas", "Claro y oscuro, fijados con la clave `twines.theme` de `localStorage`"),
    ("Cuenta de prueba", "Un propietario creado por la página de registro con un correo desechable `@example.test`; la contraseña se generó al azar por el script y no se registró"),
    ("Vehículos de prueba", "`UBV-328` Toyota Corolla 2018 (sedán) y `UYH-652` Hyundai Tucson 2020 (SUV)"),
]

TEST_DATA = [
    ("`UBV-328` sedán", "62.000 km, 1.000 km/mes", "Aceite de motor amarillo (59 %), filtro de aceite naranja (90 %), filtro de aire naranja (77 %), pastillas de freno **rojo** (107 %), neumáticos verde (38 %), batería amarillo (57 %), refrigerante verde (26 %), bujías verde (31 %)", "Rojo", "2026-12-04, **vencido**; piezas: filtro de aceite y pastillas de freno"),
    ("`UYH-652` SUV", "48.000 km, 1.500 km/mes", "Aceite de motor amarillo (70 %), filtro de aceite verde (30 %), filtro de aire naranja (85 %), pastillas de freno naranja (93 %), neumáticos verde (36 %), batería naranja (93 %), refrigerante verde (30 %), bujías verde (20 %)", "Naranja", "2027-01-03, no vencido; piezas: aceite de motor, filtro de aire y pastillas de freno"),
]

TASKS_MEASURED = [
    ("1", "Crear una cuenta y registrar un primer vehículo", "Página de registro",
     "**12 acciones** (13 si se llena el kilometraje mensual opcional): correo, contraseña y «Create account» (3); enlace «Register vehicle» (1); placa, marca, modelo, año, tipo de carrocería, kilometraje y fecha de compra (7 entradas obligatorias); botón «Register vehicle» (1)",
     "4 vistas de pantalla (registro, lista vacía, formulario, lista con el vehículo)",
     "Sí, completada sin pérdida de foco: 17 pulsaciones de Tab y 3 de Enter",
     "Un vehículo registrado así muestra las 8 piezas en rojo (USA-02). Ingresar líneas base reales cuesta 4 acciones por pieza, es decir **32 acciones por vehículo**"),
    ("2", "Averiguar qué pieza necesita atención primero", "Página de un vehículo (`UBV-328`)",
     "**0 acciones** para verlo (el resumen indica «Overall status: Red» y las piezas; la lista muestra «Brake pads - Red - Overdue - 107% used - 2,000 km overdue»); 1 clic abre el detalle",
     "1 vista de pantalla",
     "Sí: 11 pulsaciones de Tab hasta el botón «Brake pads» y 1 de Enter; el panel mostró «Brake pads»",
     "A 1366x768 la primera fila roja (la 4.ª de 8) queda completa sobre el borde inferior de la pantalla; a 390x844 ninguna de las 8 filas queda completa sin desplazarse. La lista sigue el orden del catálogo, no el de gravedad (USA-08 y USA-09)"),
    ("3", "Leer el próximo mantenimiento recomendado", "Página de un vehículo",
     "**0 acciones**", "1 vista de pantalla", "No aplica (texto estático)",
     "La sección «Next maintenance» queda completa sobre el borde inferior a 1366x768 y a 390x844; indica la fecha (formato ISO, con insignia «Overdue» si venció), el kilometraje estimado y las piezas agrupadas"),
    ("4", "Registrar una pieza atendida como técnico", "Página de búsqueda del técnico",
     "**No medida** (las pantallas de técnico no se inspeccionaron en esta sesión)", "-", "-", "-"),
]

# id, heuristic, description (observed), severity, recommendation
FINDINGS = [
    ("USA-01", "H7 Flexibilidad y eficiencia; H4 Consistencia (nueva verificación de la observación 1)",
     "La nota original dice que los marcadores del vano del motor se superponen. Con las carrocerías actuales la vista general muestra solo dos botones de sistema («Engine bay», «Wheels and brakes»; sin superposición en 6 muestras tomadas mientras giraba el modelo). Al abrir Engine bay hay 6 marcadores de pieza y **0 de 15 pares se superponen** a 1366x768 y a 390x844 (los centros más cercanos están a 32,8 px y 31,7 px). Persiste que los marcadores son puntos de 20x20 px sin texto visible y que los botones de sistema se mueven mientras el modelo gira. Un clic automatizado sobre el botón «Engine bay» agotó el tiempo a 390x844 («element is not stable» durante 30 s) y funcionó a 1366x768; foco más Enter funcionó en ambos. No se probó a mano si una persona puede alcanzar el botón en movimiento en un teléfono.",
     2, "Pausar la rotación mientras el puntero está sobre el escenario o un botón; considerar un área de pulsación mayor para los marcadores; mantener la lista y Tab como camino equivalente; confirmar con un dispositivo táctil real."),
    ("USA-02", "H1 Visibilidad del estado del sistema; H10 Ayuda y documentación (observación 2)",
     "Reproducido. Un vehículo registrado sin líneas base muestra **las 8 piezas en rojo y vencidas** con cifras como «1778% used», «57,000 km overdue», «3,020 days overdue» y fechas de vencimiento de 2018. Nada en la página indica que esto proviene de la línea base por defecto (kilometraje 0 en la fecha de compra) ni remite a la sección «Service baselines». Corregirlo cuesta 32 acciones por vehículo (4 por pieza, medido), una pieza a la vez.",
     3, "En un vehículo sin líneas base, mostrar un aviso con enlace al formulario de líneas base; ofrecer una acción única «todo atendido en la compra / al kilometraje actual» o un solo formulario para las 8 piezas; considerar un estado neutro «Sin definir» en lugar de rojo."),
    ("USA-03", "H9 Ayudar a reconocer, diagnosticar y recuperarse de errores (observación 3, ampliada)",
     "Reproducido y ampliado. Un tipo de carrocería vacío informa «Body type must be sedan, hatchback, suv or pickup». Otros campos vacíos dicen «Plate is required», pero un correo vacío dice «Enter a valid email address» y una fecha de compra vacía dice «Purchase date must be a real date written as YYYY-MM-DD» (el campo es un selector de fecha). Los mensajes están junto al campo, indican qué está mal y son legibles (todos cumplen contraste).",
     1, "Usar «X is required» para valores vacíos y reservar los mensajes de formato para valores incorrectos."),
    ("USA-04", "H3 Control y libertad del usuario; H4 Consistencia (observación 4, ampliada)",
     "Reproducido. La página 403 (estado 403 confirmado) no tiene `<header>`, ni botón de cierre de sesión, y tiene un único enlace «Back to start» hacia `/vehicles`. Nuevo: su `<title>` es «Find a vehicle | TwinES» (el título de la página del técnico) mientras el encabezado dice «Access denied».",
     1, "Renderizar la página dentro de la estructura de la aplicación o agregar un control de cierre de sesión; darle su propio título («Access denied»)."),
    ("USA-05", "H7 Flexibilidad y eficiencia (diseño adaptable)",
     "A 390 px el encabezado (grupo de tema, correo y «Sign out») es más ancho que la pantalla: `scrollWidth` 456 frente a `clientWidth` 390 (**66 px de desbordamiento horizontal**) en 8 de los 9 estados con sesión medidos (todos menos la página 403); el botón «Sign out» termina en x=456 y se parte en dos líneas. Los elementos que desbordan son `div.account` y `button.signOut`. El correo de prueba tiene 31 caracteres; correos más cortos desbordarían menos, lo cual no se midió. El inicio de sesión, el registro y la página 403 no desbordan.",
     3, "Permitir que el bloque de cuenta se ajuste o mover correo y selector de tema a un menú en pantallas angostas; truncar el correo con puntos suspensivos."),
    ("USA-06", "H9 Recuperación de errores; H1 Visibilidad",
     "Cuando se activa un **botón** de envío y el servidor (o la validación) responde con errores, el botón se deshabilita mientras corre la solicitud y el foco cae en `<body>` («BODY (focus lost)» en el formulario de registro de vehículo y tras el inicio de sesión con contraseña incorrecta). Pulsar Enter dentro de un campo mantiene el foco en ese campo. Los errores se exponen bien (7 de 7 campos inválidos tienen `aria-describedby` hacia su mensaje; los mensajes están en regiones `aria-live`; el error del formulario es `role=\"alert\"`), pero el foco no se mueve al primer error.",
     2, "Tras un envío fallido, devolver el foco al botón de envío o moverlo al primer campo inválido."),
    ("USA-07", "H5 Prevención de errores; soporte de teclado",
     "El flujo de eliminación es bueno (dos pasos, nombra la placa, dice «This cannot be undone», tiene Cancel). Pero al activar «Delete vehicle» el botón se reemplaza por el grupo de confirmación y el foco cae en `<body>`; un usuario de teclado o lector de pantalla debe volver a recorrer con Tab desde el inicio de la página.",
     2, "Mover el foco a la confirmación (por ejemplo a «Cancel», la opción segura) al abrirse y de vuelta a «Delete vehicle» al cancelar."),
    ("USA-08", "H1 Visibilidad del estado del sistema",
     "El panel «Part details» está bajo el escenario 3D, lejos de la lista usada para seleccionar. A 1366x768, con la página arriba, seleccionar Engine oil o Brake pads en la lista deja el panel en y=741-1051 con un viewport de 768 px, por lo que solo se ven unos 27 px. A 390x844 el panel está sobre la lista: tras pulsar «Brake pads» queda en y=-263 a 50 (fuera de pantalla hacia arriba). La fila seleccionada se resalta, pero el detalle solicitado no está a la vista.",
     2, "Desplazar el panel a la vista al seleccionar, o ubicar el detalle junto o dentro del elemento de la lista, o mostrar el dato clave en la fila seleccionada."),
    ("USA-09", "H7 Eficiencia; H6 Reconocimiento antes que recuerdo",
     "La lista de piezas sigue el orden del catálogo. En un teléfono ninguna fila es completamente visible sin desplazarse (primero van el escenario 3D y el marcador del detalle); la fila roja es la 4.ª. El resumen sí nombra las piezas del próximo mantenimiento, lo que ayuda a la tarea 2, pero la lista no muestra primero la peor pieza.",
     2, "Ordenar o agrupar la lista por gravedad (o agregar un grupo «Needs attention» arriba)."),
    ("USA-10", "H2 Correspondencia con el mundo real; H4 Consistencia",
     "Una fila dice «107% used», «2,000 km overdue», «18 days left» y «Due 2026-10-06» cuando hoy es 2026-12-04. La fecha mostrada es la anterior entre la basada en kilómetros y la basada en tiempo, por eso está en el pasado mientras la dimensión de tiempo aún tiene 18 días. Leídas juntas, las cifras parecen contradictorias.",
     2, "Rotular cada cifra con su dimensión («por distancia: vencido», «por tiempo: faltan 18 días») o indicar «Vencido por distancia» y mostrar la fecha de la dimensión vencida."),
    ("USA-11", "H4 Consistencia y estándares (WCAG 2.5.3 Etiqueta en el nombre)",
     "axe-core reporta `label-content-name-mismatch` (impacto serio, 2 nodos) en ambos temas: el texto visible de cada botón de sistema es «Engine bay Orange» mientras su nombre accesible es «Engine bay, attention: Orange». Los usuarios de control por voz que dicen lo que ven podrían no activarlo.",
     2, "Hacer que el nombre accesible comience con el texto visible (por ejemplo «Engine bay Orange, attention»)."),
    ("USA-12", "H8 Diseño estético y minimalista; H7 (legibilidad, áreas táctiles)",
     "Las etiquetas de zona del diagrama 2D se renderizan a 7,4 px (escritorio) y 5,3 px (viewport de 390 px). La zona de pastillas de freno mide 24x24 px en escritorio y 17x17 px a 390 px; seis mosaicos del vano del motor miden 52x27 px (escritorio) y 37x19 px (móvil). Las zonas son botones reales con el estado en su nombre accesible, y los mismos datos están en la lista.",
     2, "Agrandar el texto del diagrama y las zonas de las ruedas, o usar la lista como vista principal en pantallas angostas."),
    ("USA-13", "H4 Consistencia; accesibilidad del estado (WCAG 1.4.1, 1.4.11)",
     "En 3D los marcadores de pieza (puntos de 20x20 px) muestran el estado solo por color; su nombre accesible lleva el estado («Engine oil: Yellow») y la lista lo muestra como texto. El cuadro de estado junto al texto tiene un relleno débil sobre su superficie en algunos casos (amarillo 1,43:1 y naranja 2,61:1 en claro, rojo 2,96:1 en oscuro) pero un anillo oscuro (7,59:1 claro, 13,62:1 oscuro) y la palabra al lado.",
     1, "Agregar una forma o letra a los marcadores; no se requiere cambio para los cuadros de la lista."),
    ("USA-14", "H4 Consistencia y estándares",
     "Los campos de fecha usan el selector según la configuración regional del navegador (mm/dd/aaaa en el navegador de prueba) mientras la aplicación muestra y exige el formato ISO `AAAA-MM-DD` (fechas de vencimiento, texto de errores).",
     1, "Mostrar las fechas en un solo formato en todas partes o agregar el formato esperado como texto de ayuda."),
    ("USA-15", "H10 Ayuda y documentación",
     "Ninguna leyenda ni ayuda explica qué significan Green, Yellow, Orange y Red (los umbrales de 50 %, 75 % y 100 %) ni cómo funcionan las líneas base; el único texto de ayuda es «Maintenance intervals are generic estimates, not manufacturer data.» (una fortaleza, pero no una leyenda). No se encontró página de ayuda.",
     2, "Agregar una leyenda breve (umbrales y qué es una línea base), por ejemplo como un desplegable junto a la lista."),
    ("USA-16", "H8 Diseño estético y minimalista",
     "El escenario 3D mide 476x298 px con 1366 px de ancho y el vehículo ocupa una parte pequeña; el escenario no es el elemento dominante de la página.",
     1, "Considerar un escenario más alto o un encuadre de cámara más ajustado (criterio experto, no medido con usuarios)."),
]

STRENGTHS = [
    ("H1 Visibilidad del estado", "Cada estado es una palabra junto a un cuadro de color; el estado general y la insignia «Overdue» están en el resumen; el escenario 3D expone `aria-busy` mientras carga y un estado de listo; los botones muestran «Signing in...», «Saving...», «Deleting...» mientras están pendientes; «Baseline saved» aparece como mensaje de estado."),
    ("H2 Correspondencia con el mundo real", "Palabras simples («3,500 km left», «74 days left», «Overdue»); las piezas tienen nombres cotidianos; el aviso indica que los intervalos son estimaciones genéricas."),
    ("H3 Control y libertad", "El botón «Back to overview» y Escape salen de un sistema enfocado (verificado); «Cancel» en el paso de eliminación; enlaces «Back to my vehicles» y «Edit vehicle»; respaldo 2D cuando WebGL está desactivado."),
    ("H4 Consistencia y estándares", "Mismos estilos de campo, error y botón en todos los formularios; mismo vocabulario de estados en lista, panel, resumen y diagrama; los temas claro y oscuro comparten tokens (todas las páginas cumplen contraste en ambos)."),
    ("H5 Prevención de errores", "Eliminación en dos pasos que nombra la placa y la consecuencia; validación en el servidor de todos los campos; el error de inicio de sesión es genérico («Invalid email or password»)."),
    ("H6 Reconocimiento antes que recuerdo", "Las 8 piezas y sus cifras se ven en una lista junto al modelo; ninguna entrada usa un marcador de posición como etiqueta (0 encontradas)."),
    ("H7 Flexibilidad y eficiencia", "La primera tarea se completa solo con teclado (17 Tab, 3 Enter); la lista de piezas es una alternativa a los marcadores 3D; el selector de tema ofrece System, Light y Dark; el envío implícito con Enter funciona."),
    ("H8 Diseño estético y minimalista", "Pocas pantallas por tarea (tarea 1: 4 vistas; tareas 2 y 3: 1); la primera pantalla tras el registro tiene una acción clara; nada compite con la lista."),
    ("H9 Recuperación de errores", "Los mensajes están junto al campo, en lenguaje simple y expuestos a tecnologías de apoyo (7 de 7 campos inválidos enlazados a su mensaje); el estado vacío dice «You have no vehicles yet» con una acción «Register vehicle»."),
    ("H10 Ayuda y documentación", "Ayuda persistente para la regla de contraseña y el valor por defecto del kilometraje mensual («Defaults to 1,000 km»); el aviso de estimaciones genéricas en la página del vehículo."),
]

# n, metric, measured, target, result
INDICATORS = [
    (1, "Tarea 1 completada solo con Tab/Enter", "Sí: 17 Tab, 3 Enter, 0 pérdidas de foco en el camino feliz", "Completable", "Cumple"),
    (2, "Tarea 2 alcanzable solo con Tab/Enter", "Sí: pieza roja alcanzada en 11 pulsaciones de Tab, panel abierto con Enter", "Completable", "Cumple"),
    (3, "Foco conservado tras un envío fallido con botón", "El foco se pierde hacia `<body>` (formulario de registro de vehículo, inicio de sesión)", "El foco permanece en el formulario o pasa al error", "No cumple"),
    (4, "Foco al abrir la confirmación de eliminación", "El foco se pierde hacia `<body>`", "El foco pasa al contenido nuevo", "No cumple"),
    (5, "Indicador de foco visible", "65 de 65 paradas de foco por tema tenían contorno (8 tipos de página, elemento de herramientas de desarrollo excluido); todas coincidían con `:focus-visible`", "Todas las paradas", "Cumple"),
    (6, "Contraste del indicador de foco con su entorno", "Mínimo 5,69:1 (claro), 6,54:1 (oscuro); los botones del escenario 3D se miden contra el color plano del ancestro del escenario, por lo que esos valores son aproximados", "3:1 (WCAG 1.4.11)", "Cumple"),
    (7, "Controles alcanzables con `getByLabel`", "Inicio de sesión 2/2, registro 2/2, registro de vehículo 8/8, edición 11/11; radios de tema 3/3", "100 %", "Cumple"),
    (8, "Mensajes de error enlazados a su campo (`aria-describedby`)", "7 de 7 campos inválidos del formulario de registro de vehículo", "100 %", "Cumple"),
    (9, "Estado transmitido por más que el color: lista, panel, resumen, botones de sistema 3D", "El estado también es texto en todos (8 de 8 filas de la lista)", "Texto o ícono además del color", "Cumple"),
    (10, "Estado transmitido por más que el color: marcadores de pieza 3D y zonas de ruedas 2D", "8 de 8 marcadores 3D (6 del vano del motor y 2 de rueda) sin texto visible; las zonas 2D de neumáticos y pastillas sin etiqueta dentro de la forma. Todos llevan el estado en su nombre accesible", "Texto o forma visible", "Parcial"),
    (11, "Contraste del texto de cuerpo, tema claro", "Mínimo 5,69:1 sobre 456 verificaciones de elementos; 0 por debajo del umbral", "4,5:1 (3:1 para texto grande)", "Cumple"),
    (12, "Contraste del texto de cuerpo, tema oscuro", "Mínimo 6,32:1 sobre 456 verificaciones; 0 por debajo del umbral", "4,5:1", "Cumple"),
    (13, "Contraste del texto de estado («Yellow», «Orange»...)", "16,40:1 claro, 17,87:1 oscuro (igual para los cuatro estados)", "4,5:1", "Cumple"),
    (14, "Contraste del texto de la insignia «Overdue»", "6,47:1 en ambos temas", "4,5:1", "Cumple"),
    (15, "Contraste del texto de los botones de sistema 3D", "17,61:1 claro, 16,40:1 oscuro", "4,5:1", "Cumple"),
    (16, "Relleno del cuadro de estado frente a la superficie (no texto)", "Claro: verde 4,78, amarillo 1,43, naranja 2,61, rojo 6,03. Oscuro: verde 3,74, amarillo 12,52, naranja 6,84, rojo 2,96. Anillo: 7,59 claro, 13,62 oscuro", "3:1", "Parcial: el relleno solo falla en amarillo y naranja (claro) y rojo (oscuro); el anillo cumple y hay una palabra junto a cada cuadro"),
    (17, "Contraste de las etiquetas de los mosaicos 2D del vano del motor", "Mínimo 5,13:1 (6 de 8 zonas; las etiquetas de las dos zonas de rueda no se midieron). axe-core no pudo decidir `color-contrast` en 8 nodos SVG (reportado como incompleto)", "4,5:1", "Cumple (zonas medidas)"),
    (18, "Tamaño de la etiqueta del diagrama 2D renderizada", "7,4 px (1366) y 5,3 px (390)", "Al menos 12 px es una regla práctica, no un criterio WCAG", "No cumple (informativo)"),
    (19, "Violaciones de axe-core, 13 estados x 2 temas", "1 regla distinta: `label-content-name-mismatch` (seria, 2 nodos) en los dos estados 3D en ambos temas; 0 violaciones en las otras 22 corridas estado-tema", "0", "No cumple (1 regla)"),
    (20, "Desbordamiento horizontal a 390 px (`scrollWidth` frente a `clientWidth`)", "0 px en 4 estados, 66 px en 8 estados (véase la tabla de desbordamiento)", "0 px", "No cumple (8 de 12 estados)"),
    (21, "Tamaño del área táctil a 390 px (WCAG 2.2 SC 2.5.8, mínimo 24x24 px CSS)", "Inicio de sesión y registro: ningún objetivo menor de 24 px. Página 3D del vehículo: «Back to my vehicles» 143x22. Página 2D: ese enlace más 7 zonas del diagrama con un lado menor de 24 px (37x19, 17x17). Página 403: «Back to start» 93x22. No se evaluaron las excepciones de espaciado; enlaces en línea excluidos", "24x24", "No cumple"),
    (22, "Idioma del documento, título y estructura", "`lang=\"en\"`; título en cada página; exactamente un `<h1>` y un `<main>` en cada uno de los 13 estados; meta viewport `width=device-width, initial-scale=1` (el zoom no se bloquea)", "Presentes", "Cumple"),
]

OVERFLOW = [
    ("Inicio de sesión", "390 / 390", "0 px"), ("Registro", "390 / 390", "0 px"), ("Registro con errores", "390 / 390", "0 px"),
    ("Lista de vehículos", "456 / 390", "66 px"), ("Formulario de registro de vehículo", "456 / 390", "66 px"),
    ("Formulario de registro de vehículo con errores", "456 / 390", "66 px"), ("Página del vehículo, 3D", "456 / 390", "66 px"),
    ("Página del vehículo, 3D, pieza seleccionada", "456 / 390", "66 px"), ("Página del vehículo, 2D", "456 / 390", "66 px"),
    ("Página de edición", "456 / 390", "66 px"), ("Página de edición, confirmación de eliminación abierta", "456 / 390", "66 px"),
    ("Página 403", "390 / 390", "0 px"),
]

REVERIFY = [
    ("Las piezas del vano del motor se agrupan en 3D", "No reproducido tal como está escrito; queda un problema residual en USA-01", "6 marcadores, 0 de 15 pares superpuestos en ambos viewports tras abrir Engine bay"),
    ("Un vehículo sin líneas base muestra todas las piezas en rojo", "Reproducido (USA-02)", "8 de 8 piezas «Red Overdue», de 222 % a 1778 % usado"),
    ("El tipo de carrocería sin seleccionar informa «must be sedan, hatchback, suv or pickup»", "Reproducido (USA-03)", "Texto leído de la página"),
    ("La página 403 no tiene encabezado ni cierre de sesión; «Back to start» lleva a la página de inicio del usuario", "Reproducido (USA-04)", "0 elementos `<header>`; un único enlace a `/vehicles`; estado 403"),
]

PROTOCOL_TASKS = [
    ("1", "«Cree una cuenta y agregue su automóvil a la aplicación.»", "Página de registro", "El vehículo aparece en la lista de vehículos", "12 acciones, 4 vistas de pantalla"),
    ("2", "«Este automóvil es suyo. ¿Qué pieza necesita atención primero y cómo lo sabe?»", "Página de un vehículo de demostración con piezas rojas (por ejemplo `TWN-RED`)", "Nombra una pieza roja o vencida **y** da una razón correcta tomada de la pantalla (porcentaje usado, distancia o tiempo vencido, o fecha de vencimiento)", "0 acciones para verlo; 1 clic para abrir el detalle"),
    ("3", "«¿Cuándo debería llevar el automóvil al taller la próxima vez y para qué?»", "Página de un vehículo", "Indica la fecha que muestra «Next maintenance» y las piezas listadas allí", "0 acciones"),
    ("4", "«Usted es el técnico. Acaba de cambiar el aceite de motor de este automóvil. Regístrelo en la aplicación.»", "Página de búsqueda del técnico", "La pieza aparece en verde y el kilometraje del vehículo se actualiza al valor indicado en la tarjeta", "Aún no medido"),
]

SUS_ITEMS = [
    "Creo que me gustaría usar este sistema con frecuencia.",
    "Encontré el sistema innecesariamente complejo.",
    "Pensé que el sistema era fácil de usar.",
    "Creo que necesitaría el apoyo de un técnico para poder usar este sistema.",
    "Encontré que las diversas funciones de este sistema estaban bien integradas.",
    "Pensé que había demasiada inconsistencia en este sistema.",
    "Imagino que la mayoría de las personas aprenderían a usar este sistema muy rápidamente.",
    "Encontré el sistema muy incómodo de usar.",
    "Me sentí muy seguro(a) al usar el sistema.",
    "Necesité aprender muchas cosas antes de poder empezar a usar el sistema.",
]

CONSENT = ("«Vamos a probar una aplicación, no a evaluarte a ti. Puedes parar en cualquier momento sin dar explicaciones. Anotaremos lo que haces y dices, "
           "y grabaremos la pantalla solo si estás de acuerdo; los datos se usan únicamente para mejorar la aplicación y no se asocian a tu nombre. "
           "¿Estás de acuerdo en participar?»")

SEV_COUNTS = {4: [], 3: ["USA-02", "USA-05"], 2: ["USA-01", "USA-06", "USA-07", "USA-08", "USA-09", "USA-10", "USA-11", "USA-12", "USA-15"],
              1: ["USA-03", "USA-04", "USA-13", "USA-14", "USA-16"]}
