/**
 * The league's own manual, as data, in Spanish.
 *
 * **This is the only copy.** The panel renders it at `/admin/manual`, every
 * screen links to the section that explains it, and
 * `scripts/build-manual.ts` writes `docs/COMO-FUNCIONA.md` from exactly this
 * so the file people share on GitHub cannot drift from the one operators read
 * while they work. `manual.test.ts` fails when the committed file stops
 * matching, which is the only thing that keeps two copies honest.
 *
 * Spanish, like `docs/ADMIN.md`, and for the same reason: the people who read
 * it run the league. It is written for somebody who knows hockey and not code,
 * so there is no stack in here, no table names and no file paths.
 *
 * Every claim was checked against the code rather than remembered. When
 * behaviour changes, this changes with it: a manual that lies is worse than no
 * manual, and the sections are linked from the screens, so a wrong sentence is
 * read at exactly the moment somebody trusts it.
 */

/** A run of text, bold where the writer marked it with `**`. */
export interface InlinePart {
  text: string
  strong: boolean
}

/**
 * Splits `**` pairs into parts, which is the one inline mark the manual uses.
 *
 * Deliberately not a markdown parser: the panel would need a dependency to
 * render one and the generated file would need it to survive a round trip.
 * One mark, split on the delimiter, and an odd number of delimiters leaves the
 * text as it was typed rather than eating half a paragraph.
 */
export function inlineParts(text: string): InlinePart[] {
  const pieces = text.split('**')
  if (pieces.length % 2 === 0) return [{ text, strong: false }]

  return pieces
    .map((piece, index) => ({ text: piece, strong: index % 2 === 1 }))
    .filter((part) => part.text !== '')
}

export type ManualBlock =
  | { kind: 'text'; text: string }
  /** Set apart, for the one or two sentences a reader has to leave with. */
  | { kind: 'note'; text: string }
  | { kind: 'list'; items: readonly string[] }
  | {
      kind: 'table'
      headings: readonly string[]
      rows: readonly (readonly string[])[]
    }
  | { kind: 'subtitle'; text: string }

export interface ManualSection {
  /**
   * The address of this section, used by `/admin/manual#<id>` and by the help
   * link on the screen it explains. Renaming one is renaming a link.
   */
  id: string
  title: string
  blocks: readonly ManualBlock[]
}

export const MANUAL_TITLE = 'Cómo funciona el sistema de la Ushuaia Beer League'

export const MANUAL_INTRO: readonly ManualBlock[] = [
  {
    kind: 'text',
    text: 'Esto explica **qué hace el sistema, de dónde saca cada número y por qué a veces dice que no sabe**. No hay nada de programación acá: si sabés de hockey, alcanza.',
  },
  {
    kind: 'text',
    text: 'Cada pantalla del panel tiene un link «¿Cómo funciona?» que trae directo a la sección que le corresponde. Si algo no se entiende, está mal escrito: avisá y lo arreglamos.',
  },
  {
    kind: 'text',
    text: 'El menú está agrupado en **Partidos** (lista de partidos, equipos, fixture y categorías), **Marketing** (sponsors, fotos, textos, contacto, avatares y visitas) y **Administración** (vinculaciones, temporadas, convocatorias, plantillas, cuentas corrientes, administradores y este manual). Cada grupo se abre al pasar el mouse o al tocarlo, y cada rol ve solo lo que puede usar.',
  },
  {
    kind: 'text',
    text: 'Arriba a la derecha está la temporada con la que trabaja el panel. Partidos, equipos, fixture, sponsors y fotos muestran y guardan los datos de esa temporada. El panel abre en la temporada en curso y recuerda la última que elegiste en este navegador. Administración general ve además **Cargar próxima temporada**, que lleva a Temporadas para crearla. El sitio público sigue mostrando la temporada 2026.',
  },
]

export const MANUAL: readonly ManualSection[] = [
  {
    id: 'cuentas-corrientes',
    title: 'Cómo se revisan las cuentas corrientes',
    blocks: [
      {
        kind: 'text',
        text: 'En **Cuentas corrientes**, Administración general ve los pagos registrados y el saldo de cada inscripción por temporada y competencia. Un saldo sin confirmar corresponde a un casillero que quedó vacío en la planilla.',
      },
      {
        kind: 'text',
        text: 'Para asignar un registro, buscá el nombre de la planilla y elegí la ficha deportiva. Asignar la ficha no le muestra nada al jugador: los jugadores no ven su cuenta corriente en **Mi cuenta**, ni siquiera con un usuario vinculado. Solo Administración general la consulta.',
      },
      {
        kind: 'text',
        text: 'En **Gestionar socios** se confirma si la persona es socia y se registra su cuota. Registrarse en el sitio solo crea una cuenta. En **Editar pagos y membresía** se puede completar el medio, la fecha de cada pago y el vencimiento cuando se conocen.',
      },
      {
        kind: 'note',
        text: '**Exportar CSV** incluye datos personales y financieros, y también cómo se anotó cada jugador y si quiere ser árbitro o mesa. Usalo solo para tareas de administración de la liga. Los campos vacíos corresponden a datos que todavía no se registraron: quien se registró antes de que existieran esas preguntas las tiene vacías, no en «No».',
      },
    ],
  },
  {
    id: 'vinculaciones',
    title: 'Cómo se vincula una cuenta con una ficha',
    blocks: [
      {
        kind: 'text',
        text: 'En **Mi cuenta**, el jugador entra con Google, elige un usuario y puede pedir que le vinculen su ficha. Cuando llegan dos fichas con nombres parecidos, el equipo y la temporada ayudan a distinguirlas.',
      },
      {
        kind: 'list',
        items: [
          'En **Vinculaciones**, Administración general y Gestión deportiva pueden revisar las solicitudes, comprobar los datos de la ficha y aprobar o rechazar.',
          'Si el jugador salteó la búsqueda, buscá su cuenta por nombre o usuario en **Cuentas sin vincular**, elegí la ficha y confirmá.',
          'Para corregir una asignación, buscá la cuenta en **Cuentas vinculadas**, elegí **Desvincular** y confirmá antes de asignar la ficha correcta.',
        ],
      },
      {
        kind: 'note',
        text: 'El historial deportivo sigue asociado a la ficha de la liga. Los partidos jugados salen de las planillas disponibles. Los totales publicados pueden incluir partidos cuyo detalle individual todavía falta.',
      },
    ],
  },
  {
    id: 'categorias',
    title: 'Cómo se usan los niveles y las categorías',
    blocks: [
      {
        kind: 'text',
        text: 'El **nivel** lo declara cada jugador al registrarse y es uno de tres: Principiante, Intermedio o Avanzado. La **categoría** es un número entero mayor que 0 que pone la organización; el jugador no la ve ni la puede cambiar.',
      },
      {
        kind: 'list',
        items: [
          'En **Categorías**, Administración general y Gestión deportiva ven a todos los jugadores con ficha y también las cuentas registradas que todavía no tienen ficha vinculada.',
          'Los filtros de nombre, nivel y categoría se combinan. **Sin nivel** y **Sin categoría** muestran a quienes todavía no tienen ese dato.',
          'La categoría se guarda en la ficha. Una cuenta sin ficha no puede tener categoría: primero hay que vincularla en **Vinculaciones**.',
          'Para quitar una categoría, elegí **Editar categoría** y después **Quitar categoría**.',
        ],
      },
      {
        kind: 'note',
        text: '**Exportar CSV** en esta pantalla baja solo lo que muestran los filtros: nombre, nivel, categoría y si tiene ficha. No incluye datos personales.',
      },
    ],
  },
  {
    id: 'avatares',
    title: 'Cómo se eligen los avatares',
    blocks: [
      {
        kind: 'text',
        text: 'En **Mi cuenta**, cada jugador puede elegir un avatar de la lista que carga la liga o subir su propia foto. Si no elige nada, se muestran sus iniciales.',
      },
      {
        kind: 'list',
        items: [
          'En **Avatares** (Marketing), Comunicación y la Administración general cargan cada avatar con un nombre y una imagen. Conviene que la imagen sea cuadrada y con el dibujo centrado: se muestra entera dentro de un círculo.',
          '**Subir** y **Bajar** cambian el orden en que los ven los jugadores. Cada cambio se guarda en el momento.',
          '**Dejar de ofrecer** saca un avatar de la lista. Quien ya lo tenía pasa a ver sus iniciales hasta que elija otro, o hasta que lo vuelvas a ofrecer.',
          '**Borrar** solo funciona con un avatar que nadie eligió. Si alguien lo eligió, la base no deja borrarlo: dejalo de ofrecer.',
        ],
      },
      {
        kind: 'note',
        text: 'La foto propia de un jugador es un dato personal. Solo la ven el jugador, Gestión deportiva y la Administración general (por ejemplo en **Vinculaciones**). No aparece en el sitio público ni en ninguna exportación. Se guarda recortada en un cuadrado chico, y cuando el jugador la quita o elige un avatar de la lista, la foto se borra.',
      },
    ],
  },
  {
    id: 'la-idea',
    title: 'La idea de fondo, en una frase',
    blocks: [
      {
        kind: 'text',
        text: 'El sistema **no guarda tablas: guarda partidos**. Las posiciones, los goleadores, los arqueros y el cuadro de playoffs se calculan cada vez que alguien abre la página, a partir de los partidos cargados.',
      },
      {
        kind: 'note',
        text: 'Si cargás un resultado, **todas** las tablas cambian solas. Nadie actualiza la tabla de posiciones a mano, y no puede pasar que el resultado diga una cosa y la tabla diga otra.',
      },
      {
        kind: 'note',
        text: 'Y al revés: si un partido no está cargado, **nada** lo puede adivinar. La final no sabe quién la juega hasta que la semifinal tenga resultado.',
      },
    ],
  },
  {
    id: 'puntos',
    title: 'Cómo se cuentan los puntos',
    blocks: [
      {
        kind: 'text',
        text: 'Estas son las reglas de **esta** liga, que no son las del hockey federado. El sistema usa exactamente estas:',
      },
      {
        kind: 'table',
        headings: ['Cómo terminó', 'Puntos'],
        rows: [
          ['Ganó en tiempo', '2'],
          ['Ganó por penales', '2'],
          ['Perdió por penales', '1'],
          ['Empató', '1'],
          ['Perdió en tiempo', '0'],
        ],
      },
      {
        kind: 'text',
        text: 'Ganar en tiempo y ganar por penales pagan lo mismo, **pero se guardan aparte**, porque el primer desempate es **PGR**: los partidos ganados fuera de penales.',
      },
      {
        kind: 'text',
        text: 'El orden de la tabla es: puntos, después PGR, después diferencia de gol. No hay tabla auxiliar entre los equipos empatados. Por eso Rock Choppers puede estar arriba de Blanco con los mismos puntos y peor diferencia de gol: tiene más PGR.',
      },
      {
        kind: 'text',
        text: '**Los empates existen.** Hay uno en la historia de la liga (Mujeres Birra del Fuego 4 a 4 Mujeres Tipo Nine, 28 de junio de 2026), así que el sistema nunca trata un empate como un error de carga.',
      },
    ],
  },
  {
    id: 'de-donde-sale',
    title: 'Qué se muestra y de dónde sale',
    blocks: [
      {
        kind: 'table',
        headings: ['En el sitio', 'De dónde sale'],
        rows: [
          ['Fixture', 'Los partidos cargados, con fecha, hora y cabecera'],
          ['Posiciones', 'Se calcula de los resultados'],
          [
            'Goleadores y arqueras/os',
            'Los totales que publicó la liga, no calculados',
          ],
          ['Playoffs', 'Se deduce de las posiciones y de los resultados'],
          ['Equipos y planteles', 'Lo que se carga en el panel'],
          ['Fotos, sponsors, contacto', 'Lo que se carga en el panel'],
        ],
      },
      { kind: 'subtitle', text: 'Lo de goleadores y arqueros' },
      {
        kind: 'text',
        text: 'Las planillas de la liga traen **totales por jugador de toda la temporada**, no gol por gol. Como no hay registro de cada gol, esa tabla no se puede calcular: se transcribe tal como la liga la publicó, y lo dice arriba con la fecha.',
      },
      {
        kind: 'text',
        text: 'A esos totales **se les suma cada planilla que se carga en el sitio**, y arriba de la tabla dice cuántos partidos se sumaron: «Totales publicados por la liga el 4 de julio, más 3 partidos cargados en el sitio desde entonces». Es una sola tabla.',
      },
      {
        kind: 'note',
        text: 'Solo se suman los partidos **posteriores** a la fecha de publicación. Un partido de junio ya está dentro de esos totales, así que sumarlo contaría los goles dos veces. Por eso, si cargás una planilla de la fase regular para completar el historial, no infla a nadie: entra cuando se reemplace la tabla publicada, no antes.',
      },
      {
        kind: 'text',
        text: 'El **porcentaje de atajadas** es (tiros recibidos menos goles recibidos) dividido tiros recibidos. Se calcula al mostrarlo y nunca se guarda. Un arquero que no recibió tiros no tiene 100%: no tiene porcentaje, y se muestra un guion.',
      },
    ],
  },
  {
    id: 'huecos',
    title: 'Por qué a veces dice «Por determinar» o «Sin registrar»',
    blocks: [
      {
        kind: 'note',
        text: 'Un dato que la liga no tiene **no se inventa**. Se muestra el hueco.',
      },
      { kind: 'text', text: 'Lo que significa cada uno:' },
      {
        kind: 'list',
        items: [
          '**Sin resultado**: el partido no se jugó, o se jugó y nadie cargó el marcador. No es 0 a 0. Un 0 a 0 es un resultado de verdad.',
          '**Por determinar** o **Sin registrar** en una final: la semifinal todavía no tiene resultado cargado, así que el sistema no sabe quién ganó. Cargá la semi y la final se completa sola.',
          '**Un asterisco** al lado de un nombre: ese nombre es el que imprime la planilla, que a veces lo corta («Beltrami Ramir»), y nadie lo confirmó todavía.',
          '**Sup**: esa línea es de un suplente, alguien que jugó ese partido sin ser del plantel.',
          '**Una fecha con hora y cabecera y sin equipos**: la planilla original está así. Se publica como está en vez de borrarla.',
        ],
      },
      {
        kind: 'text',
        text: 'Si algo de esto molesta, la solución nunca es tapar el hueco: es cargar el dato que falta.',
      },
    ],
  },
  {
    id: 'reglas-propias',
    title: 'Las reglas propias de esta liga que el sistema ya conoce',
    blocks: [
      {
        kind: 'list',
        items: [
          '**Dos partidos a la misma hora**, en Bahía y en Poli. Ningún cálculo asume un partido por horario.',
          '**No hay minutos de penalización.** La disciplina es tiro penal o irse del partido, así que no existe acumulación de sanciones.',
          '**Los planteles son mixtos**: las mujeres juegan en la Beer League. La Women’s Beer League es un torneo aparte, y sus cuatro equipos toman jugadoras de varios equipos de la Beer League. Por eso una misma persona puede estar en las dos competencias, con equipos distintos y hasta número distinto, y eso no es un error.',
          '**Un suplente no es jugador del plantel.** Se carga en la planilla del partido y queda marcado como suplente, sin entrar a ningún plantel.',
          '**Jugador franquicia**: se marca en la planilla y no tiene tope. Esta edición hubo equipos con dos y equipos con uno. Lo que importa es que no quede desparejo, así que la planilla dice cuántos tiene cada lado y avisa cuando quedan distintos. No rechaza nada.',
          '**En playoffs** solo se puede pedir suplentes si el equipo tiene cinco jugadores o menos.',
        ],
      },
    ],
  },
  {
    id: 'planilla',
    title: 'Cargar una planilla de partido',
    blocks: [
      {
        kind: 'text',
        text: 'La planilla tiene cuatro partes y ninguna depende de las otras: podés cargar el resultado hoy y los goles mañana. Arriba te dice qué le falta.',
      },
      {
        kind: 'list',
        items: [
          '**Resultado**: los dos goles o ninguno. Después el panel te ofrece cómo terminó, y solo lo que el marcador permite: si quedó igualado, solo empate.',
          '**Quiénes jugaron**: el botón «Cargar el plantel» mete al equipo entero de una, y después saqués a los que no jugaron, que son siempre menos. Si el suplente no está en la liga, hay un campo para crearlo ahí mismo, y no entra a ningún plantel. Si el nombre que escribís ya existe en la liga, el campo lo avisa: buscalo en la lista en lugar de crearlo de nuevo, porque si no la misma persona queda dos veces y las estadísticas la muestran en dos filas.',
          '**Goles**: si la planilla no dice quién lo hizo, cargá el gol igual y dejá el goleador sin registrar. El hueco publicado es mejor que un nombre inventado.',
          '**Arqueros**: tiros recibidos y goles recibidos. El porcentaje lo calcula el sistema. Si el equipo jugó con arquero prestado, el selector ofrece al resto de la liga y queda marcado como suplente.',
        ],
      },
      {
        kind: 'text',
        text: 'Si el partido todavía no tiene los dos equipos, no hay planilla que cargar: los equipos se definen en el fixture, y la pantalla te da el link para ir a esa fila.',
      },
    ],
  },
  {
    id: 'playoffs',
    title: 'Cómo se define el cuadro de playoffs',
    blocks: [
      {
        kind: 'text',
        text: 'El sistema conoce los dos cuadros de 2026 y deduce los cruces solo, a partir de las posiciones y de los resultados que ya están cargados.',
      },
      {
        kind: 'text',
        text: '**Masculino** (siete equipos, seis al playoff): el 6º juega con el 7º en el play-in y el ganador entra. Después el 3º juega con el ganador del play-in y el 4º con el 5º. El 1º y el 2º esperan en semifinales. Los dos perdedores de cuartos definen el 5º puesto; el perdedor del play-in queda 7º.',
      },
      {
        kind: 'text',
        text: '**Femenino** (cuatro equipos): derecho a semifinales, 1º con 4º y 2º con 3º, después tercer puesto y final.',
      },
      {
        kind: 'note',
        text: 'Lo único que el sistema **no** puede deducir: qué ganador de cuartos va a qué semifinal en el masculino. La liga nunca publicó ese cruce, así que esas dos filas hay que completarlas a mano en el fixture. Todo lo demás sale del resultado anterior.',
      },
      { kind: 'subtitle', text: 'Un triangular' },
      {
        kind: 'text',
        text: 'Cuando un puesto se define entre tres equipos, como el quinto puesto de 2026 (tres partidos de 15 minutos), se cargan **tres filas** en el fixture: misma fecha, misma hora, misma cabecera y misma instancia, cada una con sus dos equipos. Varios partidos en un mismo horario y cabecera se pueden; lo único que el sistema rechaza es el mismo cruce dos veces.',
      },
      {
        kind: 'note',
        text: 'Lo que el sistema **no** hace en ese caso es decir quién salió quinto: con tres equipos hace falta un criterio de desempate (puntos, diferencia de gol, quién le ganó a quién) y la liga no lo definió. Antes que coronar a alguien con una regla inventada, no dice nada. Si nos pasan el criterio, lo calculamos.',
      },
    ],
  },
  {
    id: 'equipos',
    title: 'Equipos y planteles',
    blocks: [
      {
        kind: 'text',
        text: 'Cada equipo tiene su propia pantalla: entrás desde la lista y ahí están su nombre, su escudo y su plantel de la temporada.',
      },
      {
        kind: 'list',
        items: [
          '**Los equipos no se borran, se dan de baja.** Las temporadas que ya se jugaron los siguen nombrando, y el sistema no deja borrar algo que otra fila necesita.',
          '**La competencia se elige al crear el equipo y después no se cambia.** El fixture y los planteles apuntan al par equipo más competencia; mover un equipo dejaría huérfana cada fila que lo nombra.',
          '**El nombre de una persona se corrige en el plantel.** Las planillas cortan los nombres, y ahí se arregla para todo el sitio.',
          '**El número puede repetirse dentro de un equipo y puede faltar.** Las dos cosas pasan en las planillas reales de la liga, así que el sistema avisa y no las rechaza.',
          '**Una persona no puede estar dos veces en la misma competencia.** En la otra sí, con otro equipo y otro número.',
          '**El escudo se sube como archivo** y se publica al guardar el equipo.',
        ],
      },
    ],
  },
  {
    id: 'fixture',
    title: 'El fixture',
    blocks: [
      {
        kind: 'text',
        text: 'Acá se crean y se editan los partidos: fecha, hora, cabecera, los dos equipos y la instancia (fecha regular, play-in, cuartos, semifinal, tercer puesto, quinto puesto, final).',
      },
      {
        kind: 'list',
        items: [
          '**Solo la fecha regular suma puntos** en la tabla de posiciones.',
          '**Un partido puede quedar sin equipos y sin cabecera**, y se publica igual: es un horario reservado, y así están varias filas de la planilla original.',
          '**El resultado no se carga acá**, se carga en la planilla del partido.',
        ],
      },
    ],
  },
  {
    id: 'convocatorias',
    title: 'Convocatorias: anunciar el próximo torneo',
    blocks: [
      {
        kind: 'text',
        text: 'Una **convocatoria** anuncia un torneo que viene: su nombre, cuándo empieza, dónde se juega y, si ya se sabe, hasta cuándo hay inscripción. Es independiente de la temporada: en un mismo año puede haber varias.',
      },
      {
        kind: 'list',
        items: [
          '**Se crea como borrador.** Un borrador no lo ve nadie fuera de la administración general: ni el sitio público ni los otros roles del panel.',
          '**Con «Publicar» se hace pública** y la inscripción queda abierta. Desde ese momento el inicio del sitio cambia: muestra los **próximos torneos** con su fecha, nombre y lugar, y la temporada actual queda plegada en una caja bajo **«Torneos anteriores»**, que se abre para llegar a su fixture, sus tablas y sus equipos.',
          '**La fecha y el lugar pueden faltar.** El sitio dice «Fecha a confirmar» o «Lugar a confirmar» en lugar de inventar nada. El lugar es Bahía, Poli u otro sitio escrito a mano, y se muestra tal cual se escribió.',
          '**Después se puede cerrar la inscripción, marcar que el torneo empezó y marcar que terminó.** Mientras el torneo está en curso, la temporada anterior sigue plegada. Cuando termina, el inicio vuelve a verse como siempre. Ojo: si pasa la fecha de comienzo y nadie marcó que empezó, el sitio deja de anunciarlo y la temporada anterior se despliega de nuevo.',
          '**Un torneo que no se va a jugar se cancela, no se borra.** Deja de anunciarse en el sitio y desde el panel no se puede volver atrás, por eso el panel pregunta antes. Un borrador no se cancela: se corrige.',
          '**Los links de siempre siguen funcionando.** Plegar la temporada cambia solo el inicio; el fixture, las tablas y los equipos siguen en las mismas direcciones.',
        ],
      },
      {
        kind: 'subtitle',
        text: 'Estructura, condiciones y cupos',
      },
      {
        kind: 'list',
        items: [
          '**Tamaño:** cada torneo tiene un total fijo de jugadores y una cantidad de equipos; los equipos se arman a partir de ese total.',
          '**Arqueros:** hace falta uno por equipo, y cada equipo puede sumar arqueros suplentes hasta el número que se configure.',
          '**Condiciones:** el torneo es mixto o de mujeres, y tiene su propia **seña** para anotarse; el resto se paga cuando empieza el torneo.',
          '**Cupos:** se cargan por torneo, por categoría o por posición, con un mínimo, un máximo o ambos. Nadie queda afuera por pasarse de un cupo: cuando exista la inscripción a cada torneo, quien se pase podrá quedar como suplente o en lista de espera.',
          'El sitio público muestra de cada próximo torneo si es mixto o de mujeres, el total de jugadores y la seña. Los cupos no se publican.',
        ],
      },
      {
        kind: 'text',
        text: 'En **Plantillas** se guarda un torneo tipo con todo lo anterior. **Lanzar convocatoria desde plantilla** crea una convocatoria en borrador con una copia de esos datos: cambiar la plantilla después no modifica las convocatorias ya creadas.',
      },
      {
        kind: 'note',
        text: 'Solo la administración general crea, edita, publica y cancela convocatorias y plantillas. Si no hay ninguna convocatoria publicada, el sitio se ve exactamente igual que antes.',
      },
    ],
  },
  {
    id: 'compartir',
    title: 'Compartir una tabla, un equipo o una foto',
    blocks: [
      {
        kind: 'text',
        text: 'Cada tabla, cada equipo, cada fecha del fixture y cada foto tienen un botón **Compartir**. Desde el teléfono abre el menú de compartir con una imagen ya armada con los colores de la liga; desde la computadora la descarga.',
      },
      {
        kind: 'text',
        text: 'Es una imagen y no un link por dos razones prácticas: WhatsApp se queda con la miniatura de un link durante días aunque el sitio cambie, e Instagram no tiene dónde poner un link. La imagen se dibuja en el momento, así que siempre está al día.',
      },
      {
        kind: 'text',
        text: 'Además cada página tiene su propia miniatura cuando pegás el link, y esas miniaturas **nunca dicen un resultado**: si dijeran quién va ganando, quedarían mintiendo hasta la próxima actualización.',
      },
    ],
  },
  {
    id: 'version-nueva',
    title: 'Cuando el sitio se actualiza mientras lo tenés abierto',
    blocks: [
      {
        kind: 'text',
        text: 'El sitio es una sola página: si lo dejás abierto, el navegador no vuelve a pedir nada y podés estar viendo la versión de ayer sin darte cuenta. Pasó, y varias veces: se arreglaba algo, se publicaba, y del otro lado seguía apareciendo el problema viejo.',
      },
      {
        kind: 'text',
        text: 'Ahora el propio sitio se da cuenta. Cuando hay una versión nueva aparece abajo un aviso que dice **«Hay una versión nueva del sitio»** con un botón **Actualizar**. Lo tocás y listo.',
      },
      {
        kind: 'note',
        text: 'Si algo que te dijimos que arreglamos no lo ves, y no aparece ese aviso, recargá igual (en el celular: mantené apretado el botón de recargar y elegí la recarga completa). Y si después de eso sigue igual, ahí sí es un problema nuestro: mandá captura.',
      },
    ],
  },
  {
    id: 'cuando-falla',
    title: 'Qué pasa si algo falla',
    blocks: [
      {
        kind: 'list',
        items: [
          '**La base se duerme** cuando nadie la usa por unos días, porque el plan es gratuito. El sitio sigue funcionando con la última copia guardada de la temporada y lo dice en pantalla. No se cae.',
          '**El panel sí necesita la base**, porque escribe. Si no responde, avisa por qué y lo que cargaste queda en pantalla para reintentar sin volver a tipear.',
          '**Los permisos son de la base, no de la pantalla.** Si tu rol no puede editar algo, el sistema no te esconde el botón: te dice que la base no lo permite y quién sí puede. Esconder un botón no es seguridad.',
        ],
      },
    ],
  },
  {
    id: 'roles',
    title: 'Quién puede hacer qué',
    blocks: [
      {
        kind: 'table',
        headings: ['Rol', 'Puede'],
        rows: [
          ['Administración general', 'Todo'],
          [
            'Gestión deportiva',
            'Equipos, planteles, fixture, planillas de partido, categorías y vinculaciones',
          ],
          [
            'Comunicación',
            'Textos, fotos, sponsors, avatares y canales de contacto',
          ],
        ],
      },
      {
        kind: 'text',
        text: 'Este manual lo ve cualquiera que entre al panel, sin importar el rol.',
      },
    ],
  },
  {
    id: 'privacidad',
    title: 'Qué datos no se guardan, a propósito',
    blocks: [
      {
        kind: 'text',
        text: 'El **domicilio** no se guarda nunca. Los datos deportivos públicos (tablas, planteles, planillas) llevan **el nombre y nada más**.',
      },
      {
        kind: 'text',
        text: 'Cuando un jugador se registra en **Mi cuenta** deja su documento, fecha de nacimiento, teléfono, posición y nivel. También declara si se anota como **jugador** o como **suplente**, si un jugador prefiere quedar como suplente cuando no hay cupo, y si quiere ser **árbitro** o **mesa**. Esas respuestas son solo lo que la persona declara: no la suman a ningún plantel. Esos datos y las cuentas corrientes son privados: no aparecen en el sitio público y solo Administración general puede exportarlos. Los jugadores no ven su cuenta corriente: solo Administración general la consulta.',
      },
      {
        kind: 'text',
        text: 'Sobre las visitas: el contador propio de la liga no guarda ningún identificador de nadie. Además está Google Analytics, que la liga pidió sumar, y **ese sí identifica**. El panel lo dice con esas palabras para que nadie prometa lo contrario.',
      },
    ],
  },
  {
    id: 'preguntas',
    title: 'Preguntas que ya nos hicieron',
    blocks: [
      { kind: 'subtitle', text: '¿Por qué la final no muestra los equipos?' },
      {
        kind: 'text',
        text: 'Porque la semifinal no tiene resultado cargado. Cargalo y aparece sola.',
      },
      { kind: 'subtitle', text: 'Cargué algo y no lo veo en el sitio' },
      {
        kind: 'text',
        text: 'Refrescá con recarga completa. Si sigue igual, avisá: pasó una vez que el sitio leía una copia vieja en lugar de la base, y se arregló.',
      },
      { kind: 'subtitle', text: '¿Puedo borrar un equipo o un jugador?' },
      {
        kind: 'text',
        text: 'No, se dan de baja. Las temporadas jugadas los siguen nombrando.',
      },
      {
        kind: 'subtitle',
        text: 'Los goleadores no coinciden con lo que tengo',
      },
      {
        kind: 'text',
        text: 'Esa tabla es la que publicó la liga, transcripta, con su fecha arriba. Si el número está mal, está mal en la planilla original: se corrige ahí y se importa de nuevo.',
      },
      { kind: 'subtitle', text: '¿Anda si se cae internet en la pista?' },
      {
        kind: 'text',
        text: 'El sitio sí, con la última copia. El panel necesita conexión para guardar.',
      },
    ],
  },
]

/** The section a screen's «¿Cómo funciona?» link points at. */
export function manualLink(sectionId: string): string {
  return `/admin/manual#${sectionId}`
}
