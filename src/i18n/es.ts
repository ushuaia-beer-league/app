/**
 * Every string the site can say, listed once, in the language it was written in.
 *
 * **The Spanish text is the key, and it is also the Spanish translation.** There is no
 * Spanish catalogue mapping keys to values, because it would map every string to
 * itself: a list of keys is the same information without the second copy, and without
 * the chance of the two copies drifting apart. It also matters for the long prose in
 * Historia, where a paragraph written twice is a paragraph that can disagree with
 * itself.
 *
 * That choice is the whole design, so it is worth defending. The usual approach is
 * to invent a key per string (`fixture.upcoming.title`) and keep the Spanish
 * somewhere else. It means naming two hundred things, it makes every component
 * unreadable until you go and look up what `fixture.upcoming.title` says, and a
 * renamed key silently falls back. Here `t('Próximos partidos')` reads as what it
 * renders, a typo is a compile error because the key must exist in this object, and
 * `en.ts` is typed against it so a missing translation is also a compile error.
 *
 * Which is what makes the languages the league asked for next cheap: Italian, French
 * and Portuguese each become one file, and `tsc` lists every string it is missing.
 *
 * Two rules about what does **not** belong here:
 *
 * - **The league's rulebook is never translated.** `CLAUDE.md` has said so since the
 *   first commit: a verbatim quote of the ten commandments stays in the words the
 *   league wrote, in every language. Those strings live where they are quoted and do
 *   not pass through `t`. In English the page says it is quoting the original.
 * - **The back office is not here either.** It is read by three administrators who
 *   speak Spanish, and `docs/ADMIN.md` is Spanish for the same reason. Translating a
 *   panel nobody reads in English would be a lot of work for no reader; if that
 *   changes, the machinery is the same and the strings get added.
 */

export const STRINGS = [
  // Player account.
  'Principiante',
  'Intermedio',
  'Avanzado',
  'Defensa',
  'Ala',
  'Center',
  'Completar mis datos',
  'Completá todos los datos del registro.',
  'Correo electrónico',
  'Documento',
  'Fecha de nacimiento',
  'Teléfono',
  'Posición deportiva (hasta dos)',
  'Me anoto como',
  'Si no hay cupo, quiero quedar como suplente',
  'También quiero colaborar (opcional)',
  'Quiero ser árbitro',
  'Quiero ser mesa',
  'Nivel deportivo',
  'Torneo en el que participás',
  'Elegí una opción',
  'Ambos torneos',
  'Ningún torneo',
  '¿Ya sos socio activo de la liga?',
  'Sí',
  'No',
  'Crear una cuenta en la web no te hace socio. La liga verifica tu condición de socio.',
  'Guardar mis datos',
  'Cancelar',
  'Entrar como jugador de prueba',
  'Mi cuenta',
  'Cerrar sesión',
  'No pudimos iniciar sesión.',
  'No pudimos cerrar la sesión.',
  'Verificando tu sesión…',
  'El acceso a las cuentas no está disponible.',
  'Entrá para vincular tu ficha y ver tu historial en la liga.',
  'Ingresar con Google',
  'No pudimos cargar la información.',
  'Reintentar',
  'Cargando tu cuenta…',
  'Solicitud pendiente',
  'La liga está revisando tu solicitud para {name}.',
  'La liga está revisando tu solicitud.',
  'Actualizar estado',
  'Tu última solicitud fue rechazada. Podés buscar otra ficha.',
  'Tu cuenta está lista. La liga también puede vincular tu ficha desde administración.',
  'Buscar mi ficha',
  'Revisá el nombre completo y el nombre de usuario.',
  'Ese nombre de usuario ya está en uso.',
  'No pudimos crear tu cuenta.',
  'Creá tu cuenta',
  'Nombre completo',
  'Nombre de usuario',
  'Usá entre 3 y 30 letras sin tildes, números, guiones o guiones bajos.',
  'Crear cuenta',
  'Esta ficha ya no está disponible.',
  'No pudimos enviar la solicitud.',
  'Buscá tu ficha',
  'Buscando fichas…',
  'Ficha elegida: {name}',
  'Esta ficha es mía',
  'Elegir otra ficha',
  'Seguir sin vincular',
  'Nombre en la ficha',
  'No encontramos fichas con ese nombre.',
  'Escribí un nombre más completo para ver menos resultados.',
  'Cargando tu historial…',
  'Temporada',
  'Todavía no hay temporadas y competencias para consultar.',
  'Estadísticas',
  'Los totales pueden incluir partidos sin planilla individual disponible.',
  'No hay equipos registrados para esta selección.',
  'Plantel anterior',
  'Tu plantel no tiene próximos partidos publicados.',
  'Partidos jugados',
  'No hay participaciones registradas en las planillas de esta selección.',
  'Tu equipo: {name}',
  'Suplente',
  'Franquicia',
  'Goles',
  'Asistencias',
  'Tiros recibidos',
  'Goles recibidos',
  'Por confirmar',
  'Todavía no hay estadísticas individuales para esta selección.',
  'Puntos',
  'Partidos como arquero',
  'Porcentaje de atajadas',
  // Player account: the avatar.
  'Tu foto',
  'No pudimos cargar tu avatar.',
  'Cambiar avatar',
  'Elegí un avatar',
  'Cargando avatares…',
  'La liga todavía no cargó avatares. Podés subir tu foto.',
  'Subir mi foto',
  'Elegí tu foto',
  'Quitar avatar',
  'Listo',
  'Tu foto la ven solo vos y la administración de la liga. Se guarda recortada en un cuadrado chico.',
  'Guardando tu avatar…',
  'Tu avatar quedó guardado.',
  'Quitamos tu avatar.',
  'Ese avatar ya no está disponible. Elegí otro.',
  'No pudimos guardar tu avatar. Probá de nuevo.',
  'No pudimos quitar tu avatar. Probá de nuevo.',
  'La foto tiene que ser JPG, PNG o WEBP.',
  'La foto pesa más de 25 MB. Elegí una más liviana.',
  'No pudimos preparar la foto. Probá con otra.',
  'La foto sigue pesando demasiado después de reducirla. Probá con otra.',
  'No pudimos subir la foto. Tu avatar anterior sigue igual.',
  'Tu foto anterior sigue guardada en privado: no pudimos borrarla.',
  'Borrar mi foto',
  // Navigation and the shell.
  'Inicio',
  'Historia',
  'Equipos',
  'Fotos',
  'Sponsors',
  'Contacto',
  'Ligas & Estadísticas',
  'Menú',
  'Cerrar menú',
  'Navegación principal',
  'Ligas',
  'Saltar al contenido',
  'Cambiar idioma',

  // Competitions and the selector.
  'Todas',
  'Competencia',

  // The tabs.
  'Fixture',
  'Posiciones',
  'Goleadores',
  'Arqueros',
  'Playoffs',

  // The fixture.
  'Próximos partidos',
  'Cargando la temporada…',

  // Teams.
  'Plantel',
  'Escudos de jugadores',
  'Escudos que la liga hizo para cada jugador',
  'El plantel de este equipo no está publicado en las planillas de la liga.',
  // Historia, the league's own account of itself.
  'Sobre nosotros',
  'Historia de la UBL',
  'Escudo de la Ushuaia Beer League',
  'Cómo nació la UBL',
  'Toda gran historia arranca más o menos igual: cuatro amigos, muchas ganas de jugar y una pregunta simple:',
  '"¿Y si armamos algo para competir... pero pasándola bien?"',
  'Así nació la Ushuaia Beer League. Un grupo de apasionados por el deporte que buscaba un espacio donde lo importante no fuera solo ganar, sino también divertirse, reencontrarse, mover el cuerpo, quemar algunas calorías y compartir buenos momentos dentro y fuera de la cancha.',
  '¿Qué significa Beer League?',
  'El concepto viene de la cultura del hockey sobre hielo. En muchas partes del mundo, las Beer Leagues son ligas recreativas pensadas para quienes aman competir, pero ya no viven el deporte desde la exigencia profesional: jugadores fuera del circuito competitivo, madres y padres con agenda completa, ex deportistas, gente que vuelve después de años, amateurs con hambre de juego y sí... también algún que otro gordito cervecero 😎🍺',
  'Es competencia con otra energía: menos presión, más comunidad.',
  'El comienzo',
  'En 2023, esa idea tomó forma en Ushuaia. Lo que arrancó como una prueba entre amigos empezó a crecer fecha tras fecha, temporada tras temporada. Más jugadores. Más equipos. Más historias. Más ganas de participar.',
  'Siempre con algo que valoramos muchísimo: la buena predisposición de quienes se suman, colaboran y hacen que cada edición salga adelante.',
  'El primer gran apoyo',
  'Si hablamos de comienzos, hay que nombrar a quienes confiaron desde el día uno. Nuestro primer sponsor fue',
  ', acompañando el proyecto desde sus primeros pasos y entendiendo perfecto el espíritu de esta locura organizada. Porque si había Beer League... tenía que haber buena birra cerca.',
  'Lo que somos hoy',
  'La UBL es mucho más que un torneo. Es una comunidad. Es deporte con identidad fueguina. Es competencia sana. Es gente que se encuentra para jugar, reírse y compartir.',
  'Y lo mejor de todo es que esto recién empieza.',
  'Fin del mundo. Comienzo de todo... tercer tiempo.',
  'Los diez mandamientos',
  'El reglamento de la liga, citado tal como lo escribió. No se traduce.',
  // Section headings.
  'Galería',
  'Fotos & Momentos',
  'Gracias a ellos es posible',
  'Escribinos',
  'Temporada {year}',
  'Tablas de la competencia',
  // Tables, fixture, playoffs and the empty states.
  'Tabla de posiciones',
  'Tabla de goleadores',
  'Tabla de arqueros',
  'Jugador',
  'Equipo',
  'Arquero',
  'Sin equipo',
  'Deslizá la tabla para ver todas las columnas.',
  'Todavía no hay partidos jugados en esta competencia.',
  'Todavía no hay goleadores publicados en esta competencia.',
  'Todavía no hay arqueros publicados en esta competencia.',
  'Sin registrar',
  'Sin resultado',
  'Todavía no hay fechas cargadas para esta competencia.',
  'Ver la fecha ya jugada',
  'Ver las {n} fechas ya jugadas',
  'Repechaje',
  'Cuartos de final',
  // The fixture names one match; the bracket above names a whole round.
  'Cuartos',
  'Semifinal',
  'Juego de estrellas',
  'Semifinales',
  'Final',
  'Tercer puesto',
  'Quinto puesto',
  'Penales',
  'Empate',
  'Por definir',
  'por posición',
  'Todavía no hay llaves publicadas para esta competencia.',
  '1 jugador en el plantel',
  '{n} jugadores en el plantel',
  'Todavía no hay equipos cargados en esta competencia.',
  'Cada equipo toma jugadoras de varios equipos de la Beer League, así que tampoco se pueden deducir de los planteles de arriba.',
  'Todavía no hay sponsors publicados.',
  'Todavía no hay canales de contacto publicados.',
  'Estás viendo la última copia guardada de la temporada.',
  'Ninguna planilla de la liga publica los planteles de la {competition}.',
  // The gallery's lightbox.
  'Ampliar la foto',
  'Foto anterior',
  'Foto siguiente',
  'Cerrar',

  // Sharing a table, a team or a round as an image.
  'Compartir',
  'Compartir {que} como imagen',
  'Goleadoras',
  'Arqueras',
  'y {n} más en ubl.com.ar',
  'No se pudo armar la imagen para compartir.',

  // When the page is older than the site.
  'Hay una versión nueva del sitio.',
  'Actualizar',

  // The tournament calls on the home, and the season they fold away.
  'Se viene',
  'Próximos torneos',
  'Comienza',
  'Dónde',
  'Inscripción hasta',
  'Fecha a confirmar',
  'Lugar a confirmar',
  'Inscripción abierta',
  'Inscripción cerrada',
  'En curso',
  'Lo que ya se jugó',
  'Torneos anteriores',
  'Fixture, tablas y equipos',
  // The conditions a call publishes.
  'Modalidad',
  'Mixto',
  'Femenino',
  'Cupo',
  '{n} jugadores',
  'Seña',

  // The hero.
  'Hockey sobre Hielo',
  'Hockey',
  'Birra',
  'Fin del Mundo · Desde 2023',
  'Historia UBL',
] as const

/** Every string the site can say. */
export type StringKey = (typeof STRINGS)[number]

/**
 * What a language other than Spanish has to provide: all of it. Spanish needs no
 * catalogue at all, because the key is the Spanish.
 */
export type Catalogue = Readonly<Record<StringKey, string>>
