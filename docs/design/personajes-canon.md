# Canon de personajes: verificación y correcciones

Documento de `game-designer`. Verifica los datos de canon de los 12 personajes de `shared/src/data/characters/`.

Fecha de la verificación inicial: 5 de diciembre de 2026. **Aplicación de correcciones de datos: 6 de diciembre de 2026** (ver sección 6). Solo se han modificado datos de personajes y el texto de `shared/src/data/haki.ts`; el motor (`shared/src/engine/`) y `balance.ts` no se han tocado.

## Convenciones de estado

| Estado | Significado |
| ------ | ----------- |
| **verificado** | Confirmado por al menos una fuente consultada (indicada en la fila). Es verificación secundaria (wiki), no de capítulo. |
| **verificado parcial** | Confirmado solo por una fuente secundaria (por ejemplo, una navbox de la wiki) o sin la página individual de la wiki. |
| **corregir** | El valor del proyecto no coincide con la fuente. Hay corrección propuesta en la sección 4. |
| **no verificado** | No encontrado en las fuentes consultadas. No se afirma como canon. |
| **juego** | Nombre o dato de adaptación de juego, no de canon. |
| **aplicado** | La corrección ya está en `shared/src/data/`; se indica la fecha de aplicación. |

## 1. Fuentes

### Consultadas

- **onepiece.fandom.com** (wiki Fandom), texto completo (infobox, categorías, secciones de Haki y de técnicas): `Monkey_D._Luffy`, `Roronoa_Zoro`, `Sanji`, `Nami`, `Trafalgar_D._Water_Law`, `Enel`, `Donquixote_Doflamingo`, `Charlotte_Katakuri`, `Shanks`.
- **Navbox "Haki Users"** dentro de la página de Roronoa Zoro (listas canon por Haki: Supreme King, Observation, Armament). Es la fuente principal de Ace, Crocodile y Kaido.
- **en.wikipedia.org**: `Monkey D. Luffy`, `Roronoa Zoro`, `Sanji (One Piece)`, `Nami (One Piece)`, `Four Emperors (One Piece)` (sección de Ace, Crocodile, Kaido y Katakuri), `List of One Piece characters` y `List of One Piece pirates` (nombres de fruta de Law, Doflamingo, Enel y Katakuri).

### No consultadas

- `onepiece.fandom.com/wiki/Portgas_D._Ace`, `/wiki/Crocodile` y `/wiki/Kaido`: respuesta **403** tanto con la herramienta web como desde Code Mode. Ace, Crocodile y Kaido quedan como verificados parcialmente.
- **Capítulos del manga y episodios del anime**: no consultados directamente. Las citas de capítulo de la wiki no se abrieron una a una. Ningún dato de este documento está verificado a nivel de capítulo.
- **Web oficial** (onepiece.com): no consultada.

## 2. Fruta del Diablo y Haki

Valores del proyecto actualizados el 6 de diciembre de 2026. Las filas marcadas **aplicado** ya reflejan el valor corregido; las demás siguen como estaban.

| Personaje | Dato | Valor del proyecto | Valor verificado | Fuente | Estado |
| --------- | ---- | ------------------ | ---------------- | ------ | ------ |
| Monkey D. Luffy | Fruta | `gomu-gomu`, `paramecia` | Gomu Gomu no Mi (Hito Hito no Mi, Modelo: Nika). La wiki la clasifica como "Paramecia (Mythical Zoan)"; Wikipedia, como "Mythical Zoan-type" | fandom Luffy (infobox); Wikipedia Monkey D. Luffy | verificado con matiz. Decisión de categoría pendiente (sección 4) |
| Monkey D. Luffy | Haki | observación, armamento, conquistador | Los tres | fandom Luffy (infobox, categorías); Wikipedia Luffy (sección Haki) | verificado |
| Roronoa Zoro | Fruta | `null` | Sin fruta del Diablo | fandom Zoro (infobox sin sección Devil Fruit) | verificado |
| Roronoa Zoro | Haki | observación, armamento, conquistador | Observación, Armamento y Conquistador (Supreme King). Wikipedia: "one of the few known characters who possesses Conqueror's Haki" | fandom Zoro (infobox, categorías, navbox); Wikipedia Roronoa Zoro (sección Haki) | **aplicado** (6 dic 2026): antes faltaba `conquistador` |
| Sanji | Fruta | `null` | Sin fruta del Diablo | fandom Sanji (infobox) | verificado |
| Sanji | Haki | observación, armamento, conquistador | Observación, Armamento y Supreme King (Conquistador). Wikipedia: Supreme King en el arco de Elbaf | fandom Sanji (infobox, categorías, navbox); Wikipedia Sanji (sección Haki) | **aplicado** (6 dic 2026): antes faltaba `conquistador` |
| Nami | Fruta | `null` | Sin fruta del Diablo | fandom Nami (infobox); Wikipedia Nami | verificado |
| Nami | Haki | `[]` | Sin Haki en las listas canon consultadas | fandom Nami (categorías); navbox de Haki | verificado (ausencia en las listas consultadas) |
| Trafalgar Law | Fruta | `ope-ope`, `paramecia` | Ope Ope no Mi, Paramecia | fandom Law (infobox); Wikipedia List of One Piece pirates ("Op-Op") | verificado |
| Trafalgar Law | Haki | observación, armamento | Observación y Armamento. Sin Conquistador en las listas | fandom Law (categorías); navbox de Haki | verificado |
| Portgas D. Ace | Fruta | `mera-mera`, `logia` | Mera Mera no Mi, Logia (Flame-Flame Fruit) | Wikipedia Four Emperors ("Logia-type ... Mera Mera no Mi") | verificado (Wikipedia; página fandom 403) |
| Portgas D. Ace | Haki | armamento, conquistador | Armamento y Supreme King (Conquistador) en las navboxes canon. Observación solo aparece en listas no canon | navbox de Haki (página fandom de Zoro) | **aplicado** (6 dic 2026; verificado parcial): antes faltaba `conquistador`. Falta confirmar en la página de Ace |
| Crocodile | Fruta | `suna-suna`, `logia` | Suna Suna no Mi, Logia (Sand-Sand Fruit) | Wikipedia Four Emperors ("Logia-type Sand-Sand Fruit") | verificado (Wikipedia; página fandom 403) |
| Crocodile | Haki | observación, armamento | Observación y Armamento en las navboxes canon. Sin Supreme King | navbox de Haki (página fandom de Zoro) | verificado parcial (página fandom 403) |
| Enel | Fruta | `goro-goro`, `logia` | Goro Goro no Mi, Logia | fandom Enel (infobox, "Type: Logia"); Wikipedia List of One Piece characters | verificado |
| Enel | Haki | observación | Observación ("extremely skilled user of Observation Haki"). Sin Armamento ni Conquistador en las listas | fandom Enel (sección Haki, categoría Observation Haki Users); navbox de Haki | **aplicado** (6 dic 2026): antes `[]` |
| Donquixote Doflamingo | Fruta | `ito-ito`, `paramecia` | Ito Ito no Mi (String-String Fruit), Paramecia | fandom Doflamingo (infobox); Wikipedia List of One Piece pirates | verificado |
| Donquixote Doflamingo | Haki | los tres | Los tres (Supreme King, Observation, Armament) | fandom Doflamingo (categorías); navbox de Haki | verificado |
| Charlotte Katakuri | Fruta | `mochi-mochi`, `paramecia` | Mochi Mochi no Mi, "Special Paramecia" | fandom Katakuri (infobox); Wikipedia Four Emperors ("Mochi-Mochi Fruit") | verificado (subtipo "Special Paramecia" lo cubre la categoría paramecia) |
| Charlotte Katakuri | Haki | observación, armamento, conquistador | Observación (en el texto, "Future Vision"), Armamento y Supreme King (Conquistador) | fandom Katakuri (categorías, texto de Observación); navbox de Haki | **aplicado** (6 dic 2026): antes faltaba `conquistador` |
| Shanks | Fruta | `null` | Sin fruta del Diablo | fandom Shanks (infobox sin Devil Fruit) | verificado |
| Shanks | Haki | los tres | Los tres (texto de Haki: Haoshoku, Busoshoku y Kenbunshoku) | fandom Shanks (sección Haki, categorías) | verificado |
| Kaido | Fruta | `uo-uo-seiryu`, `zoan` mítico | Uo Uo no Mi, Modelo: Seiryu (Wikipedia: "Fish-Fish Fruit: Model Azure Dragon"). Zoan. La subcategoría "mítico" no se confirma en las fuentes consultadas | Wikipedia Four Emperors | verificado parcial. Subcategoría pendiente |
| Kaido | Haki | observación, armamento, conquistador | Observación, Armamento y Supreme King en las navboxes canon | navbox de Haki (página fandom de Zoro). Página Kaido 403 | **aplicado** (6 dic 2026; verificado parcial): antes faltaba `conquistador`. Falta confirmar en la página de Kaido |

## 3. Técnicas

Nombre del proyecto frente a fuente. Los nombres de ataque básico son de juego salvo que se indique lo contrario.

| Personaje | Ataque | Nombre del proyecto | Nombre canon verificado | Fuente | Estado |
| --------- | ------ | ------------------- | ----------------------- | ------ | ------ |
| Luffy | Básico | Puñetazo | Juego | n/a | juego |
| Luffy | Especial 1 | Pistola Gomu Gomu | Gum-Gum Pistol (Gomu Gomu no Pistol) | Wikipedia Monkey D. Luffy ("signature attack") | verificado (traducción al español pendiente de criterio) |
| Luffy | Especial 2 | Bazooka Gomu Gomu | No encontrado | n/a | no verificado |
| Luffy | Definitiva | Gear Fourth: Boundman | Gear Fourth, forma Boundman | fandom Luffy (sección Gear) | verificado |
| Zoro | Básico | Corte Santōryū | Estilo Three Sword Style (infobox). El nombre del ataque no se verificó | fandom Zoro (infobox "Weapon Based: Three Sword Style") | verificado parcial (estilo) / no verificado (ataque) |
| Zoro | Especial 1 | Oni Giri | No encontrado | n/a | no verificado |
| Zoro | Especial 2 | Tatsumaki | No encontrado | n/a | no verificado |
| Zoro | Definitiva | Shishi Sonson | No encontrado | n/a | no verificado |
| Sanji | Básico | Patada | Juego | n/a | juego |
| Sanji | Especial 1 | Diable Jambe | Diable Jambe | Wikipedia Sanji; fandom Sanji (navbox) | verificado |
| Sanji | Especial 2 | Flambage Shot | No encontrado | n/a | no verificado |
| Sanji | Definitiva | Hell Memories | No encontrado | n/a | no verificado |
| Nami | Básico | Golpe del Clima-Tact | Clima-Tact (arma) verificada | Wikipedia Nami | verificado (el golpe concreto es juego) |
| Nami | Especial 1 | Thunderbolt Tempo | No encontrado | n/a | no verificado |
| Nami | Especial 2 | Tempo de Tormenta | No encontrado. Probable nombre de juego | n/a | no verificado (juego probable) |
| Nami | Definitiva | Cumulonimbo | No encontrado | n/a | no verificado |
| Law | Básico | Corte Kikoku | Kikoku (espada de Law) verificada. El nombre del golpe es juego | fandom Law; Wikipedia | verificado (espada) / juego (golpe) |
| Law | Especial 1 | Shambles | No encontrado | n/a | no verificado |
| Law | Especial 2 | Mes | No encontrado | n/a | no verificado |
| Law | Definitiva | Gamma Knife | No encontrado | n/a | no verificado |
| Ace | Básico | Puño de Fuego | Juego | n/a | juego |
| Ace | Especial 1 | Hiken | Hiken no Ēsu ("Fire Fist" Ace) como apodo. Técnica "Hiken" no comprobada | Wikipedia Four Emperors | verificado parcial (apodo) / no verificado (técnica) |
| Ace | Especial 2 | Entei Enjo | No encontrado | n/a | no verificado |
| Ace | Definitiva | Hiken Ardiente Definitivo | Juego | n/a | juego |
| Crocodile | Básico | Garra de Arena | Juego | n/a | juego |
| Crocodile | Especial 1 | Desert Spada | No encontrado (página fandom 403) | n/a | no verificado |
| Crocodile | Especial 2 | Tormenta de Arena | No encontrado | n/a | no verificado |
| Crocodile | Definitiva | Sable Final | No encontrado | n/a | no verificado |
| Enel | Básico | Golpe de Trueno | Juego | n/a | juego |
| Enel | Especial 1 | Raio | No encontrado | n/a | no verificado |
| Enel | Especial 2 | Ōkō | No encontrado | n/a | no verificado |
| Enel | Definitiva | Juicio | No encontrado. "200 Million Volt Amaru" sí consta como forma | fandom Enel | no verificado (forma Amaru verificada) |
| Doflamingo | Básico | Hilo Lanzado | Juego | n/a | juego |
| Doflamingo | Especial 1 | Corte de Hilo | No encontrado | n/a | no verificado |
| Doflamingo | Especial 2 | Hilo Asfixiante | No encontrado | n/a | no verificado |
| Doflamingo | Definitiva | Demonio Celestial | Traducción del apodo "Heavenly Yaksha" (verificado). No es una técnica canon | fandom Doflamingo; Wikipedia | juego basado en el apodo |
| Katakuri | Básico | Golpe de Mochi | No encontrado | n/a | no verificado |
| Katakuri | Especial 1 | Cañón de Mochi | No encontrado | n/a | no verificado |
| Katakuri | Especial 2 | Lluvia de Mochi | No encontrado | n/a | no verificado |
| Katakuri | Definitiva | Visión del Futuro | "Future Vision" (Haki de Observación) | fandom Katakuri (texto) | verificado (traducción) |
| Shanks | Básico | Espadazo | Juego | n/a | juego |
| Shanks | Especial 1 | Corte de Haki | Juego | n/a | juego |
| Shanks | Especial 2 | Sable de Haki | Juego | n/a | juego |
| Shanks | Definitiva | Golpe del Conquistador | Juego | n/a | juego |
| Kaido | Básico | Garra de Dragón | Juego | n/a | juego |
| Kaido | Especial 1 | Aliento de Fuego | No encontrado (página fandom 403) | n/a | no verificado |
| Kaido | Especial 2 | Cola de Dragón | No encontrado (página fandom 403) | n/a | no verificado |
| Kaido | Definitiva | Aliento Destructivo | No encontrado (página fandom 403) | n/a | no verificado |

**Consecuencia para el catálogo**: los nombres marcados "no verificado" deben quedar como tales en `canon.notes`. No deben presentarse como técnicas de la serie hasta confirmarlos en capítulo o episodio. Los nombres marcados "juego" deben etiquetarse como `"origen": "original del juego"` (regla de la skill `one-piece-catalog`).

## 4. Correcciones para `shared/src/data/characters/*.ts`

Todas son cambios de datos. **Estado a 6 de diciembre de 2026:** las seis correcciones de `haki` (4.1), las notas de canon (4.2) y el texto de `haki.ts` (4.4) están aplicados. La decisión sobre `gomu-gomu` (4.3) sigue pendiente.

### 4.1 Campo `haki` (afecta a la mecánica)

Se conservan los valores históricos (antes del cambio) y se añade el estado de aplicación.

| # | Archivo | Campo | Valor anterior | Valor aplicado (6 dic 2026) | Estado de la fuente | Aplicado |
| - | ------- | ----- | -------------- | --------------------------- | ------------------- | -------- |
| 1 | `roronoa-zoro.ts` | `haki` | `['observacion', 'armamento']` | `['observacion', 'armamento', 'conquistador']` | verificado | sí, 6 dic 2026 |
| 2 | `sanji.ts` | `haki` | `['observacion', 'armamento']` | `['observacion', 'armamento', 'conquistador']` | verificado | sí, 6 dic 2026 |
| 3 | `charlotte-katakuri.ts` | `haki` | `['observacion', 'armamento']` | `['observacion', 'armamento', 'conquistador']` | verificado | sí, 6 dic 2026 |
| 4 | `kaido.ts` | `haki` | `['observacion', 'armamento']` | `['observacion', 'armamento', 'conquistador']` | verificado parcial (navbox). Confirmar en página de Kaido | sí, 6 dic 2026 (verificación parcial) |
| 5 | `portgas-d-ace.ts` | `haki` | `['armamento']` | `['armamento', 'conquistador']` | verificado parcial (navbox). Confirmar en página de Ace | sí, 6 dic 2026 (verificación parcial) |
| 6 | `enel.ts` | `haki` | `[]` | `['observacion']` | verificado | sí, 6 dic 2026 |

**Impacto en el motor**: añadir `conquistador` activa el aturdimiento del 25 % en cada habilidad no básica contra rivales sin Conquistador (ver `balance-combate.md`). Con los seis cambios, la frecuencia de aturdimiento sube y hay que revisar `conquerorStunChance`; **no se ha tocado `balance.ts`**. Las pruebas actuales del motor enfrentan a Luffy (ya tenía Conquistador) contra Law (sin Conquistador), por lo que sus resultados no cambian. Enel gana además la evasión de Observación (+0,15) del motor, y Ace gana el aturdimiento en sus dos habilidades no básicas y en la definitiva.

### 4.2 Campo `canon.notes` y `canon.verified` (sin efecto en la mecánica)

**Aplicado el 6 de diciembre de 2026 en los doce archivos.** `verified` sigue en `false` en los doce personajes, porque ninguno tiene todas las técnicas verificadas. La tabla conserva la propuesta de referencia; la redacción aplicada es una versión más concisa y equivalente.

| Archivo | Nota anterior (resumen) | Nota de referencia (resumen) |
| ------- | --------------------- | ------------------------ |
| `monkey-d-luffy.ts` | "Fruta y Haki pendientes de verificación" | "Fruta y Haki verificados (wiki). Categoría: Paramecia (Mythical Zoan) según la wiki. Gum-Gum Pistol y Gear Fourth verificados. Bazooka no verificado." |
| `roronoa-zoro.ts` | "Nombres de técnicas pendientes de verificación" | "Haki verificado (wiki). Nombres de técnicas no verificados: Oni Giri, Tatsumaki, Shishi Sonson, ataque Santōryū (el estilo Three Sword Style sí consta)." |
| `sanji.ts` | "Afinidad fuego... sin fruta asignada" | "Sin fruta verificada. Haki verificado. Diable Jambe verificado. Flambage Shot y Hell Memories no verificados." |
| `nami.ts` | "Nombres de técnicas inspirados en el Clima-Tact..." | "Sin fruta ni Haki (verificado). Clima-Tact verificado. Técnicas no verificadas." |
| `trafalgar-law.ts` | "Fruta y Haki pendientes de verificación" | "Fruta (Ope Ope, Paramecia) y Haki (Observación, Armamento) verificados. Shambles, Mes y Gamma Knife no verificados. Kikoku verificado." |
| `portgas-d-ace.ts` | "Haki de Armamento pendiente de verificación" | "Fruta (Mera Mera, Logia) verificada. Haki parcial (navbox). Hiken: apodo verificado, técnica no. Entei Enjo no verificado." |
| `crocodile.ts` | "Haki pendiente de verificación" | "Fruta (Suna Suna, Logia) verificada. Haki parcial. Técnicas no verificadas (página fandom 403)." |
| `enel.ts` | "Sin Haki asignado: no se ha confirmado su uso" | "Observación verificada (wiki: 'extremely skilled user of Observation Haki'). Armamento y Conquistador no aparecen en las listas. Raio, Ōkō y Juicio no verificados. Forma Amaru verificada." |
| `donquixote-doflamingo.ts` | "Haki pendiente de verificación" | "Fruta (Ito Ito, Paramecia) y Haki (los tres) verificados. Técnicas no verificadas. 'Demonio Celestial' es traducción del apodo 'Heavenly Yaksha', no técnica canon." |
| `charlotte-katakuri.ts` | "Haki pendiente de verificación. La visión del futuro se modela como Observación" | "Fruta (Mochi Mochi, Paramecia) y Haki (los tres) verificados. Visión del Futuro = 'Future Vision' (Observación). Golpe, Cañón y Lluvia de Mochi no verificados." |
| `shanks.ts` | "Nombres de técnicas de juego inspirados en el canon" | "Sin fruta y Haki (los tres) verificados. Todas las técnicas son de juego." |
| `kaido.ts` | "Haki pendiente (Conquistador no asignado)" | "Fruta (Uo Uo, Seiryu) verificada. Haki parcial (navbox). Subcategoría mítica pendiente. Técnicas no verificadas." |

### 4.3 Campo `fruitId` / `fruits.ts`

No hay errores de categoría que cambiar, pero hay una **decisión pendiente** sobre `gomu-gomu`:

- La wiki (fandom y Wikipedia) clasifica la fruta de Luffy como Paramecia con subtipo Mythical Zoan (Nika).
- El proyecto la tiene como `paramecia`. En el motor, la categoría `zoan` activa `zoanSpeedFactor` (×1,1 de velocidad). Pasarla a `zoan` cambiaría la velocidad de Luffy.
- **Recomendación**: mantener `paramecia` para el juego (no hay bonus de velocidad) y dejar la clasificación canon en la descripción o en `canon.notes`. Si el diseñador quiere la clasificación canon, primero hay que simular el cambio.

### 4.4 Mecánica de `haki.ts` (texto)

**Aplicado el 6 de diciembre de 2026.** `shared/src/data/haki.ts`, `HAKI.conquistador.mechanic`, dice ahora: "Las habilidades especiales y definitivas pueden aturdir a rivales sin Conquistador". El texto histórico decía solo "Las habilidades especiales..." y no cubría la definitiva, aunque el código (`battle.ts`, `performAction`) aplica el aturdimiento a cualquier acción `kind !== 'basico'`, incluida la **definitiva**. Se ha corregido el texto, no el motor.

## 5. Datos no verificados (pendientes)

- Todos los nombres de técnicas marcados "no verificado" en la sección 3 (aprox. 28 nombres). Siguen pendientes.
- Subcategoría Mythical Zoan de Kaido (`uo-uo-seiryu`): pendiente de verificar.
- Haki de Ace, Crocodile y Kaido: los datos ya están aplicados con base en la navbox de Haki, pero la verificación sigue siendo **parcial**. Falta confirmarlos en la página individual de la wiki (403 en esta sesión) o en capítulo.
- Frase de `fruits.ts`/`canon` "Quien la come no puede nadar" (Gomu Gomu): regla de la serie conocida, pero no verificada en una fuente consultada en esta sesión.
- Citas de capítulo y episodio de cada dato: pendientes. Las citas de la wiki no se han abierto individualmente.

El Haki de Enel queda resuelto y aplicado (`['observacion']`): Observación verificada en su página; Armamento y Conquistador no constan en las listas consultadas.

## 6. Registro de aplicación (6 de diciembre de 2026)

Cambios aplicados en datos, sin tocar el motor ni `balance.ts`:

- **Haki** (sección 4.1): Zoro, Sanji, Katakuri y Kaido pasan a `['observacion', 'armamento', 'conquistador']`; Ace a `['armamento', 'conquistador']`; Enel a `['observacion']`.
- **`canon.notes`** (sección 4.2): actualizadas en los doce personajes. `canon.verified` sigue en `false` en los doce. No se han borrado `sources` ni se han añadido fuentes nuevas.
- **Texto de `haki.ts`** (sección 4.4): `conquistador.mechanic` menciona habilidades especiales y definitivas.
- **Sin cambios**: estadísticas, habilidades, potencias, costes, efectos, `balance.ts` y motor.

**Umbrales de progresión 25/30/40** (`shared/src/config/progression.ts`): se mantienen por decisión de producto. El catálogo tiene 12 personajes y 4 iniciales, así que los 8 desbloqueables requieren tres umbrales adicionales (25, 30 y 40) además de los cinco originales (3, 6, 10, 15 y 20). Ningún cambio de canon de este documento altera la progresión.

**Pendiente de balance (fuera de este documento)**: revisar `conquerorStunChance`. Tras estos cambios hay **8 personajes con Conquistador** (Luffy, Doflamingo y Shanks ya lo tenían; se suman Zoro, Sanji, Ace, Katakuri y Kaido). La propuesta de `balance-combate.md` es 0,15; no se ha aplicado.
