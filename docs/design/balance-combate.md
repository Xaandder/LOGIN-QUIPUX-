# Balance del combate

Documento de `game-designer`. Describe las reglas reales del motor (`shared/src/engine/`, `shared/src/config/`), explica los cambios aplicados por el orquestador y mantiene las propuestas pendientes separadas de lo ya medido.

Fecha: 5 de diciembre de 2026. Actualizado el 6 de diciembre de 2026 con la simulación sobre el motor real (sección 3.6), la decisión sobre P2 y la segunda ronda de balance de datos (sección 3.7).

## 1. Reglas reales del motor

Valores tomados de `shared/src/config/balance.ts`, `elements.ts`, `statuses.ts` y del código de `engine/`.

### 1.1 Constantes de `BALANCE`

| Constante | Valor | Uso |
| --------- | ----- | --- |
| `maxEnergy` | 100 | Tope de energía |
| `startingEnergy` | 30 | Energía inicial |
| `passiveEnergyRegen` | 5 | Regeneración al terminar cada turno propio |
| `basicAttackEnergyGain` | 10 | Energía ganada por ataque básico |
| `ultimateEnergyCost` | 100 | Coste de la definitiva |
| `maxTurns` | 60 | Límite de turnos (ver 1.6) |
| `maxActiveStatuses` | 3 | Estados simultáneos por combatiente |
| `damageRandomMin` / `Max` | 0,9 / 1,1 | Variación aleatoria del daño |
| `defenseConstant` | **120** | Constante de la fórmula de daño (cambiada desde 50) |
| `maxEvasionFromSpeed` | 0,25 | Evasión máxima por velocidad |
| `speedEvasionDivisor` | 400 | Diferencia de velocidad necesaria para la evasión máxima |
| `observationEvasion` | 0,15 | Evasión extra de Observación |
| `paralysisFailChance` | 0,25 | Probabilidad de fallar la acción bajo parálisis |
| `paralysisSpeedFactor` | 0,5 | Velocidad bajo parálisis |
| `statusStatFactor` | 0,7 | Ataque o defensa bajo `attack_down` / `defense_down` |
| `armamentAttackFactor` | 1,15 | Ataque extra de Armamento |
| `logiaPhysicalFactor` | 0,5 | Daño físico contra Logia sin Armamento |
| `zoanSpeedFactor` | 1,1 | Velocidad de Zoan |
| `conquerorStunChance` | 0,25 | Aturdimiento de Conquistador (se mantiene; ver 3.6) |
| `stunImmuneTurns` | 2 | Inmunidad al aturdimiento tras un aturdimiento |

### 1.2 Efectividad de elementos (`elements.ts`)

- Ciclo: **fuego > hielo > arena > rayo > fuego**. `fisico` y `oscuridad` son neutrales.
- Atacante fuerte contra el elemento del defensor: **×1,5** (`SUPER_EFFECTIVE_MULTIPLIER`).
- Atacante débil contra el elemento del defensor: **×0,75** (`NOT_VERY_EFFECTIVE_MULTIPLIER`).
- Debilidad declarada del defensor (`weaknesses`): **×1,25**.
- Resistencia declarada (`resistances`): **×0,8**.
- Logia sin Armamento recibe daño `fisico` ×0,5.
- Efectos de multiplicador: son multiplicativos entre sí.
- Actualmente no hay personajes con `hielo` ni `oscuridad`: son elementos disponibles sin uso.

### 1.3 Fórmula de daño (`damage.ts`)

```
multiplicador = efectividad_elemental × (1,25 si debilidad) × (0,8 si resistencia) × (0,5 si Logia y fisico sin Armamento)
crudo   = poder × ataque_efectivo / (defensa_efectiva + 120)
daño    = max(1, floor(crudo × multiplicador × aleatorio))     aleatorio ∈ [0,9; 1,1]
```

- `ataque_efectivo` = ataque × 0,7 si `attack_down` × 1,15 si Armamento.
- `defensa_efectiva` = defensa × 0,7 si `defense_down`.
- Un impacto siempre hace al menos 1 de daño.

### 1.4 Orden de turno y acciones

- Al crear la batalla, el primer turno lo decide la semilla (50 %).
- Por cada acción: se gasta la energía del coste; se comprueba parálisis; si es básica, +10 de energía; luego precisión, esquiva, daño y efectos.
- Después de cada acción, el combatiente que actuó termina su turno: +5 de energía, se reducen las duraciones de sus estados y se decrementa la inmunidad a aturdimiento.
- Luego comienza el turno del rival: aplica quemadura o envenenamiento (6 % o 5 % de la vida máxima, mínimo 1) y comprueba aturdimiento.

### 1.5 Precisión, esquiva y efectos

- **Precisión**: la acción falla si `aleatorio × 100 ≥ precisión`. Un fallo sigue gastando la energía y el turno.
- **Esquiva**: `min(0,25, max(0, (velocidad_defensor − velocidad_atacante) / 400))`, más **+0,15** si el defensor tiene Observación. No se limita el total.
- **Efectos**: cada efecto de la habilidad se aplica con su probabilidad solo si el defensor sigue vivo.
- **Conquistador**: en cada habilidad no básica que impacta a un rival sin Conquistador hay un **25 %** de aturdimiento. Medido con el motor real: 0,1395 aturdimientos por batalla y 0,1494 por oportunidad (sección 3.6).

### 1.6 Estados alterados (`statuses.ts`)

| Estado | Duración (turnos propios) | Efecto |
| ------ | -------------------------- | ------ |
| `burn` (quemadura) | 3 | 6 % de vida máxima al inicio de cada turno propio |
| `poison` (envenenamiento) | 4 | 5 % de vida máxima al inicio de cada turno propio (no se aplica desde ninguna habilidad actual) |
| `stun` (aturdimiento) | 1 | Pierde el turno. Tras aturdir, inmunidad durante el siguiente turno del rival |
| `paralysis` (parálisis) | 3 | Velocidad ×0,5 y 25 % de fallar cada acción |
| `attack_down` | 2 | Ataque ×0,7 |
| `defense_down` | 2 | Defensa ×0,7 |

- **Apilamiento**: no se apilan. Un estado repetido renueva la duración (la mayor). Un segundo aturdimiento mientras está aturdido se bloquea.
- **Máximo**: 3 estados activos por combatiente. Un cuarto se bloquea.
- **Eliminación**: al expirar, o al aturdirse (el aturdimiento se consume).

### 1.7 Límite de turnos y victoria

- **Turno**: el contador `turn` aumenta en cada acción (de cualquiera de los dos jugadores). **60 turnos = 60 acciones en total, es decir, unas 30 por jugador.**
- Al llegar a 60, la batalla termina por tiempo. Gana el jugador con mayor porcentaje de vida. Si empatan, es empate (`winnerSeat: null`).
- Victoria por KO: cuando la vida de un combatiente llega a 0, por daño directo o por quemadura o envenenamiento al inicio de su turno.
- Abandono o desconexión: `forfeit` da la victoria al rival.

### 1.8 Energía

- Empieza en 30. Las habilidades cuestan 30 (especial 1), 40 (especial 2) o 100 (definitiva). El básico es gratis.
- Por turno: +5 de regeneración. Por básico: +10 adicionales. Si el básico falla o es esquivado, la ganancia igualmente se aplica.
- La parálisis que impide actuar **sí consume** el coste de la habilidad elegida y no da energía básica. Ver hallazgo E1.

## 2. Cambios ya aplicados por el orquestador

### 2.1 Constante de defensa: 50 → 120

**Problema con 50.** Con la constante anterior, la defensa pesaba poco en la fórmula: una habilidad de poder 66 con ataque 80 contra defensa 56 hacía `66 × 80 / (56 + 50) ≈ 49` de daño base. Un personaje de 120 de vida moría en tres golpes, y la batalla duraba unas 6 acciones (3 por jugador). Las simulaciones (sección 3) lo confirman: con 50 y multiplicadores 2/0,5, el 97 % de las batallas acababa en 10 acciones o menos.

**Razonamiento del cambio.** Con 120, la misma habilidad hace `66 × 80 / 176 ≈ 30`, que es un golpe de 25 % de la vida de un personaje típico. Eso alarga el combate sin hacerlo infinito.

**Límite.** Con 120, la batalla media sigue siendo corta: unas 11 acciones (unas 5-6 por jugador). Ver sección 3.

### 2.2 Multiplicadores de efectividad: 2 y 0,5 → 1,5 y 0,75

**Problema con 2 y 0,5.** Una habilidad con efectividad 2 contra un defensor de vida 120 hacía el doble de daño base. Con `66 × 80 / 176 ≈ 30` de base, `×2 × 1,1` (aleatorio alto) da 66, que son **dos golpes** para derribar a un personaje de 124 de vida. Un solo acierto de tipo decidía la partida. Con `×1,5 × 1,1` da 49, que son tres golpes.

**Razonamiento del cambio.** Con 1,5 la ventaja de tipo es clara (un golpe menos en el caso típico) sin ser decisiva. Con 0,75, la desventaja es proporcional y el defensor no queda inutilizado.

## 3. Resultados de simulación

### 3.1 Método y limitaciones

- **Histórico (secciones 3.2–3.4)**: esas cifras vienen de una réplica en JavaScript del motor, con un jugador voraz y N entre 60 y 150 por pareja. Se conservan como referencia; las diferencias de 2–3 puntos no eran significativas.
- **Validación real (sección 3.6)**: el 6 de diciembre de 2026 se ejecutó el **motor real compilado** (`shared/dist/index.js`) con `createBattle`, `getLegalActions` y `applyAction`, N = 1 000 por pareja (66 000 batallas por configuración) y semillas fijas. Comando: `node shared/scripts/simulate-balance.mjs --n=1000 --stun=both`.
- La IA del simulador es determinista: elige al azar entre las acciones habilitadas con un PRNG propio sembrado por batalla y usa la definitiva el 50 % de las veces que está habilitada. **No usa `Math.random`**.
- La simulación alterna asientos (una batalla cada personaje en el asiento 0 y la siguiente en el 1) y usa la semilla `pairIndex * 100000 + i` en ambas configuraciones. Un jugador aleatorio no representa a un humano: sirve para detectar desequilibrios grandes, no para fijar cifras finas.
- Determinismo comprobado con `--check`: dos ejecuciones con las mismas semillas y configuración dan las mismas cifras (N = 200 por pareja, ambas configuraciones).

### 3.2 Tabla de configuraciones

| Configuración | Constante | Multiplicadores | Datos | Acciones medias | ≤10 acciones | Victorias mín.–máx. |
| ------------- | --------: | :-------------: | ----- | --------------: | -----------: | ------------------: |
| A (actual) | 120 | 1,5 / 0,75 | Actuales | 10,7 | 49 % | 0 % (Nami) – 89 % (Kaido) |
| B (anterior) | 50 | 2 / 0,5 | Actuales | 6,4 | 97 % | 6 % – 84 % |
| C | 120 | 1,5 / 0,75 | Canon de Haki (sección 4 de `personajes-canon.md`) | 10,8 | 47 % | 0 % – 90 % |
| D | 160 | 1,5 / 0,75 | Canon de Haki | 13,4 | 19 % | 0 % – 92 % |
| E | 200 | 1,5 / 0,75 | Canon de Haki | 15,9 | 10 % | 0 % – 93 % |

Lectura: la constante 120 deja las batallas en ~11 acciones. La 200 las lleva a ~16 (unas 8 por jugador). La constante 50 con multiplicadores 2/0,5 hace batallas de ~6 acciones: es el problema que motivó el cambio.

### 3.3 Política de ahorro para la definitiva

- Con la política voraz, la definitiva **nunca se alcanza** (0 usos en todas las pruebas). Cada especial cuesta 30 o 40, y la energía neta por turno con especial es negativa.
- Con una política que **ahorra** (solo básicos hasta tener 100 de energía, y luego la definitiva), la definitiva se usa ~1,9 veces por batalla, la primera hacia la acción 11,5. Con `basicAttackEnergyGain` = 15, ~2,2 usos y primera hacia la acción 9,6.
- **Conclusión**: la definitiva solo es accesible si el jugador renuncia a las especiales. Ver propuesta P4.

### 3.4 Dispersión de victorias

| Prueba | Acciones medias | Aturdimientos por batalla | Victorias mín.–máx. | Comentario |
| ------ | --------------: | ------------------------: | ------------------: | ---------- |
| Actual, 120 | 10,7 | 0,16 | 0–89 | Nami 0 %, Kaido 89 % |
| Canon de Haki, 200 | 15,9 | 0,25 | 0–93 | El aturdimiento sube al añadir Conquistador a cinco personajes |
| Canon + ajustes de estadísticas (sección 5), 200 | 16,8 | 0,27 | 6–87 | Dispersión 81 puntos |
| Igual, con aturdimiento 15 % | 16,7 | 0,17 | 6–87 | El aturdimiento baja sin cambiar la dispersión |
| Igual, con constante 220 | 18,0 | 0,24 | 6–85 | Sin mejora de dispersión |

**Lo que dice la simulación**: la dispersión se mantiene entre 77 y 81 puntos con cualquier combinación de constantes globales probada (Armamento 1,08–1,15, Observación 0,08–0,15, defensa 200–240). **El problema está en las estadísticas y en la combinación de kit de cada personaje**, no en las constantes globales. La simulación real con el motor actual (3.6) lo confirma: 0,25 vs 0,15 deja la dispersión en 90,07 vs 90,00 pp.

### 3.5 Hallazgos sobre personajes (réplica histórica; superados por 3.7)

> Estas cifras vienen de la réplica anterior. La segunda ronda con el motor real (3.7) sustituye las conclusiones sobre Nami y Kaido.

**Nami: 0–6 % de victorias, en todas las configuraciones.** Causas identificadas:

1. **Presupuesto de estadísticas bajo.** Suma de HP + ataque + defensa + velocidad: 276. Los demás personajes están entre 312 y 364.
2. **Sin Armamento ni Observación.** Armamento da +15 % de ataque efectivo y Observación da +15 % de evasión. Ninguno de estos bonus está en el presupuesto de estadísticas. Nami pierde aproximadamente un 30 % de potencia respecto a un personaje con ambos.
3. **Debilidad a `fisico`.** La mayoría de los ataques de la serie son `fisico`. Con `weaknesses: ['fisico']`, Nami recibe ×1,25 de la mayoría de los golpes.
4. **Prueba de cambios de estadísticas**: con HP 120, ataque 80–86, defensa 50 y sin debilidad, Nami gana entre el 2 % y el 37 % según el rival (Sanji 37 %, Ace 21 %, Zoro 2 %, Kaido 1 %). Solo con estadísticas no llega al 35 %.

**Kaido: 77–88 % de victorias en todas las pruebas.** Causas identificadas:

1. Es el único con la combinación más alta de **vida (150), defensa (66) y ataque (88)**. Su básico (44) es el más fuerte de la plantilla, y su especial de poder 70 también.
2. La quemadura no es la causa principal: sin quemadura gana el 77 %; con quemadura reducida, el 83 %.
3. Velocidad baja (60 × 1,1 de Zoan = 66) no le penaliza lo suficiente.
4. Ajustes probados (HP 142, ataque 84, defensa 62, básico 40, especial 64, definitiva 110) lo dejan en el 85 %. **Hace falta un recorte mayor o un coste mayor en las habilidades**, no probado aún.

**Otros personajes fuera de rango (30–45 % o más de 65 %)**

| Personaje | Victorias (actual) | Victorias (propuesta, sección 5) | Motivo probable |
| --------- | -----------------: | ------------------------------: | --------------- |
| Kaido | 89 % | 85–88 % | Ver arriba |
| Shanks | 79 % | 70 % | Kit fuerte + Conquistador (aturdimiento en cada especial) |
| Katakuri | 66 % | 63–65 % | Defensa 64 y vida 138 (la más alta de la plantilla) |
| Zoro, Doflamingo | 60–64 % | 55–60 % | Dentro de rango, algo altos |
| Law, Ace, Crocodile | 30–37 % | 30–40 % | Bajo presupuesto de ataque o velocidad |
| Enel | 33–43 % | 40–45 % | Sin Armamento; Observación nueva en el canon |

### 3.6 Simulación con el motor real (6 de diciembre de 2026)

Comando (desde la raíz, con `shared` compilado):

```bash
node shared/scripts/simulate-balance.mjs --n=1000 --stun=both
```

También está disponible desde `shared/` como `npm run sim:balance -- --n=1000 --stun=both`.

- 66 parejas no ordenadas × 1 000 batallas = **66 000 batallas por configuración** (132 000 en total). Semillas idénticas en ambas pasadas; asientos alternados.
- Motor real: `shared/dist/index.js` (`createBattle`, `getLegalActions`, `applyAction`). El script muta `BALANCE.conquerorStunChance` **solo en memoria** entre pasadas; no edita el archivo. Se comprobó que la mutación surte efecto: con las mismas acciones, los aturdimientos cambian y el script imprime el valor leído en `BALANCE`.
- IA: elección aleatoria determinista entre acciones habilitadas; la definitiva se usa con probabilidad 50 % cuando está habilitada.

| Métrica | `conquerorStunChance` 0,25 | `conquerorStunChance` 0,15 | Diferencia |
| ------- | -------------------------: | -------------------------: | ---------- |
| Batallas / terminadas | 66 000 / 66 000 | 66 000 / 66 000 | — |
| Aturdimientos aplicados | 9 204 | 5 510 | −40,1 % |
| Aturdimientos por batalla | **0,1395** | **0,0835** | −0,0560 |
| Aturdimientos por oportunidad de Conquistador | 0,1494 | 0,0896 | −0,0598 |
| Acciones no básicas de usuarios con Conquistador | 173 067 (61 562 vs. sin Conquistador) | 172 915 (61 410 vs. sin Conquistador) | ~0 |
| Acciones medias | 11,00 | 11,05 | +0,05 |
| Victorias mín.–máx. | 0,02 % (Nami) – 90,09 % (Kaido) | 0,02 % (Nami) – 90,02 % (Kaido) | −0,07 pp |
| Dispersión (máx. − mín.) | 90,07 pp | 90,00 pp | −0,07 pp |

**Lectura**:

- Con 0,25 el aturdimiento real es **0,1395 por batalla**, por debajo del ~0,25 que estimó la réplica. La referencia se midió con `defenseConstant` 200 (P2, no aplicado); el motor actual usa 120 y las batallas duran ~11 acciones, con menos habilidades no básicas por partida.
- Bajar a 0,15 reduce los aturdimientos un **40,1 %** (0,1395 → 0,0835), pero no corrige ningún problema medido: la dispersión de victorias queda igual (90,07 → 90,00 pp) y Nami/Kaido siguen en los extremos. El desequilibrio es de estadísticas y kit, no de la constante de Conquistador.
- Los aturdimientos contados son casi todos de Conquistador: 9 197 de 9 204 (0,25) y 5 503 de 5 510 (0,15) ocurren en acciones no básicas de un usuario con Conquistador contra un rival sin él y con una habilidad sin efecto `stun`. Solo 7 en cada configuración son de otras fuentes.

**Victorias por personaje** (11 000 batallas por personaje en cada configuración):

| Personaje | 0,25 | 0,15 |
| --------- | ---: | ---: |
| Monkey D. Luffy | 52,99 % | 52,54 % |
| Roronoa Zoro | 63,08 % | 62,75 % |
| Sanji | 47,29 % | 46,67 % |
| Nami | 0,02 % | 0,02 % |
| Trafalgar Law | 35,35 % | 36,24 % |
| Portgas D. Ace | 33,10 % | 32,64 % |
| Crocodile | 35,64 % | 36,58 % |
| Enel | 41,30 % | 42,45 % |
| Donquixote Doflamingo | 57,25 % | 56,94 % |
| Charlotte Katakuri | 68,00 % | 67,58 % |
| Shanks | 75,89 % | 75,57 % |
| Kaido | 90,09 % | 90,02 % |

Tras esta validación se aprobó una segunda ronda de datos (sección 3.7), que rebalancea a Nami, Kaido, Shanks, Katakuri y Ace. El reparto final queda en 29,65 %–66,35 % con una dispersión de 36,70 pp.

### 3.7 Segunda ronda: ajuste de datos de personaje (6 de diciembre de 2026) — APLICADA

Con aprobación del orquestador se ajustaron solo datos de `shared/src/data/characters/*.ts`. No se tocaron el motor, `balance.ts`, tipos, backend, frontend ni los metadatos de canon (`haki`, `fruitId`, `affinity`, `canon.*`, nombres/descripciones, número de habilidades ni `kind`).

Comando (desde `shared/`, con `dist` compilado):

```bash
node scripts/simulate-balance.mjs --n=1000 --stun=current
```

- N = 1 000 por pareja (66 000 batallas), mismas semillas, asientos alternados y misma IA que 3.6; `--stun=current` usa el 0,25 del archivo.
- Metodología: N = 300 para iterar (19 800 batallas) y N = 1 000 para la candidata final.
- Dos ejecuciones finales en procesos separados dieron el mismo `RESULT_JSON` (determinismo).

| Personaje | Antes (N=1000) | Después (N=1000) | Δ |
| --------- | --------------: | ----------------: | ---: |
| Nami | 0,02 % | **29,65 %** | +29,63 pp |
| Portgas D. Ace | 33,10 % | 39,82 % | +6,72 pp |
| Trafalgar Law | 35,35 % | 34,04 % | −1,31 pp |
| Crocodile | 35,64 % | 37,02 % | +1,38 pp |
| Enel | 41,30 % | 44,20 % | +2,90 pp |
| Sanji | 47,29 % | 45,05 % | −2,24 pp |
| Monkey D. Luffy | 52,99 % | 55,17 % | +2,18 pp |
| Donquixote Doflamingo | 57,25 % | 59,74 % | +2,49 pp |
| Shanks | 75,89 % | 60,11 % | −15,78 pp |
| Kaido | 90,09 % | 63,62 % | −26,47 pp |
| Charlotte Katakuri | 68,00 % | 65,25 % | −2,75 pp |
| Roronoa Zoro | 63,08 % | 66,35 % | +3,27 pp |
| **Dispersión (máx. − mín.)** | **90,07 pp** | **36,70 pp** | **−53,37 pp** |

**Criterios de aceptación** (N = 1 000):

| # | Criterio | Resultado |
| - | -------- | --------- |
| 1 | Nadie < 20 % ni > 72 % | Cumple: mínimo Nami 29,65 %, máximo Zoro 66,35 % |
| 2 | Dispersión ≤ 45 pp | Cumple: 36,70 pp |
| 3 | Nami ≥ 25 % y Kaido ≤ 72 % | Cumple: 29,65 % y 63,62 % |
| 4 | Resto dentro de 30–70 % | Cumple: los otros 11 están entre Law 34,04 % y Zoro 66,35 % |

**Cambios exactos por archivo** (todos en `shared/src/data/characters/`):

| Archivo | Campo | Antes | Después |
| ------- | ----- | ----: | ------: |
| `nami.ts` | `stats` (HP/atk/def/spd) | 96 / 52 / 40 / 88 | **114 / 98 / 46 / 98** |
| `nami.ts` | `basicAttack.power` | 36 | **44** |
| `nami.ts` | `skills[0].power` (thunderbolt-tempo) | 60 | **80** |
| `nami.ts` | `skills[1].power` (tempo-de-tormenta) | 58 | **78** |
| `nami.ts` | `ultimate.power` | 100 | **118** |
| `kaido.ts` | `stats` | 150 / 88 / 66 / 60 | **134 / 82 / 58 / 56** |
| `kaido.ts` | `basicAttack.power` | 44 | **38** |
| `kaido.ts` | `skills[0].power` (aliento-fuego) | 66 | **62** |
| `kaido.ts` | `skills[1].power` (cola-dragon) | 70 | **60** |
| `kaido.ts` | `ultimate.power` | 116 | **104** |
| `shanks.ts` | `stats` | 136 / 84 / 60 / 70 | **124 / 80 / 54 / 64** |
| `charlotte-katakuri.ts` | `stats` | 138 / 78 / 64 / 66 | **132 / 78 / 62 / 66** |
| `portgas-d-ace.ts` | `stats` | 122 / 82 / 50 / 72 | **130 / 84 / 52 / 72** |

Sin cambios: `monkey-d-luffy.ts`, `roronoa-zoro.ts`, `sanji.ts`, `trafalgar-law.ts`, `crocodile.ts`, `enel.ts`, `donquixote-doflamingo.ts`. No se modificaron `accuracy`, `energyCost`, `weaknesses`, `resistances`, elementos ni efectos.

**Razonamiento por personaje**:

- **Nami (0,02 % → 29,65 %)**: sin Haki pierde el +15 % de ataque de Armamento y el +15 % de evasión de Observación, y sigue con `weaknesses: ['fisico']`. Se compensa con ataque y potencia manteniendo la identidad frágil: es la de **menor HP (114)** y **menor defensa (46)** de la plantilla, y la más rápida (98). Su ataque visible (98) supera al de Zoro porque el de Zoro se multiplica por 1,15 con Armamento; en daño efectivo sigue por debajo.
- **Kaido (90,09 % → 63,62 %)**: conserva el **mayor HP (134)** y un ataque alto, pero baja defensa, velocidad y potencia. Sigue siendo un tanque de élite, ya no domina.
- **Shanks (75,89 % → 60,11 %)**: recorte de estadísticas; su kit con Conquistador lo mantenía por encima del rango.
- **Katakuri (68,00 % → 65,25 %)**: ajuste mínimo de HP y defensa para dejar margen al resto.
- **Ace (33,10 % → 39,82 %)**: buff pequeño (HP, ataque y defensa) para que no quedara por debajo del 30 %.

**Lectura**: el problema era de presupuesto de estadísticas, como anticipaba 3.5. Ningún cambio de constantes globales ni del motor. La dispersión cae de 90,07 a 36,70 pp. Los aturdimientos de Conquistador suben algo (0,1473 por batalla; 11,41 acciones medias frente a 11,00) porque las partidas son más largas y ajustadas, no porque haya cambiado la constante (sigue en 0,25).

## 4. Propuestas y estado

Ordenadas por prioridad. **P1 está aplicada desde el 6 de diciembre de 2026. P2 se rechaza en su parte de aturdimiento con la evidencia de 3.6; la parte de `defenseConstant` sigue sin aplicar. P3 está aplicada con valores medidos (3.7). P5 queda resuelta sin mecanismo nuevo. P4 y P6 siguen sin aplicar.**

### P1. Correcciones de canon de Haki (alta prioridad, bajo riesgo de diseño) — APLICADA

Aplicada la lista de `personajes-canon.md`, sección 4.1. Efecto real: Conquistador añadido a Zoro, Sanji, Katakuri, Kaido y Ace; Observación añadida a Enel. Con Luffy, Doflamingo y Shanks, hay **8 personajes con Conquistador** (dos más de los que estimaba la simulación original de seis).

**Consecuencia**: con esos cambios, la réplica estimó un aturdimiento por partida de 0,16 a 0,25 con la constante 200. Ya se ha re-simulado con los 8 usuarios reales (sección 3.6): la parte de aturdimiento de P2 se rechaza y `defenseConstant` sigue pendiente.

### P2. Constante de defensa y aturdimiento de Conquistador (alta prioridad) — RECHAZADA EN PARTE

**Decisión del 6 de diciembre de 2026:** se mantiene `conquerorStunChance` en **0,25**. La propuesta de bajarlo a 0,15 se rechaza con la simulación real (3.6): con 0,25 el aturdimiento es 0,1395 por batalla (no es "alto" frente a la referencia ~0,25) y bajarlo reduce un 40 % sin mejorar la dispersión (90,07 → 90,00 pp). La parte de `defenseConstant` sigue **sin aplicar** y fuera de esta decisión; si se aplicara 200, habría que repetir la simulación, porque la referencia ~0,25 se midió con esa constante.

| Parámetro | Actual | Propuesta | Estado |
| --------- | -----: | --------: | ------ |
| `defenseConstant` | 120 | **200** | No aplicada; requiere simulación con el motor real a 200 |
| `conquerorStunChance` | 0,25 | 0,15 | **Rechazada** (6 dic 2026): sin beneficio medido; ver 3.6 |

### P3. Ajustes de estadísticas (prioridad media) — APLICADA CON VALORES MEDIDOS

La propuesta original de la réplica no se aplicó literalmente. La segunda ronda real (sección 3.7) aplicó valores distintos, medidos con el motor y validados a N = 1 000. La tabla siguiente se conserva como histórico de la ronda `PROP` (sección 3.4).

| Personaje | Campo | Actual | Propuesta | Victorias simuladas |
| --------- | ----- | -----: | --------: | ------------------: |
| Nami | `maxHp` | 96 | 120 | 6 % (sigue por debajo) |
| Nami | `attack` | 52 | 80 | |
| Nami | `defense` | 40 | 50 | |
| Nami | `weaknesses` | `['fisico']` | `[]` | |
| Kaido | `maxHp` | 150 | 142 | 85–88 % (sigue por encima) |
| Kaido | `attack` | 88 | 84 | |
| Kaido | `defense` | 66 | 62 | |
| Kaido | `basicAttack.power` | 44 | 40 | |
| Kaido | `skills[1].power` (cola-dragon) | 70 | 64 | |
| Kaido | `ultimate.power` | 116 | 110 | |
| Shanks | `maxHp` | 136 | 132 | 70–74 % |
| Shanks | `basicAttack.power` | 42 | 40 | |
| Shanks | `skills[1].power` (sable-de-haki) | 70 | 66 | |
| Shanks | `ultimate.power` | 112 | 108 | |
| Katakuri | `maxHp` | 138 | 134 | 63–65 % |
| Katakuri | `defense` | 64 | 60 | |
| Zoro | `attack` | 86 | 84 | 55–60 % |
| Croc | `maxHp` | 120 | 124 | 35–40 % |
| Croc | `attack` | 70 | 74 | |
| Croc | `speed` | 62 | 68 | |
| Law | `attack` | 74 | 78 | 30–35 % |
| Ace | `attack` | 82 | 84 | 35–40 % |
| Ace | `defense` | 50 | 52 | |
| Sanji, Luffy, Doflamingo | `basicAttack.power` | 38 / 38 / 38 | 40 | Sin cambio neto esperado |

**Lectura (histórica, ronda `PROP`)**: estos ajustes bajaban la dispersión de 91 a 77–81 puntos, pero **no la cerraban**: Kaido y Nami seguían fuera de rango. La segunda ronda real (sección 3.7) resolvió ambos casos sin llegar a los valores de esta tabla: Nami 29,65 % y Kaido 63,62 %, con una dispersión de 36,7 pp.

### P4. Energía del básico (opcional; decisión de diseño)

`basicAttackEnergyGain`: de 10 a **15**. Sin cambio, la definitiva casi nunca se usa. Con 15 y política de ahorro, ~2,2 definitivas por batalla. **Coste**: el ritmo de batalla se acelera un poco (16 → 16,4 acciones, dentro del ruido). Recomiendo probarlo en partidas reales antes de decidir.

### P5. Nami: mecanismo propio — RESUELTA SIN MECANISMO NUEVO

La segunda ronda real (sección 3.7) lleva a Nami al **29,65 %** solo con datos de personaje (estadísticas y potencia de habilidades), sin energía inicial extra ni regla pasiva. No fue necesario cambiar la lista de iniciales (opción B). La debilidad a `fisico` se mantiene como parte de su identidad frágil.

### P6. Efectividad elemental

Mantener 1,5 / 0,75. Justificado en la sección 2.2. Sin prueba de cambio.

## 5. Hallazgos del motor (para `backend-engineer`)

Estos no son cambios de balance. Son comportamientos observados en `battle.ts` que conviene confirmar o documentar.

| # | Hallazgo | Ubicación | Propuesta |
| - | -------- | --------- | --------- |
| E1 | **Parálisis consume energía**: si un combatiente paralizado falla la acción, la energía de la habilidad elegida ya se ha gastado y no recibe la ganancia del básico. | `performAction`, orden de `changeEnergy` y comprobación de parálisis | Comprobar parálisis antes de gastar energía, o documentarlo como penalización intencionada |
| E2 | **Conquistador aturde también con la definitiva**: el código aplica el aturdimiento a `kind !== 'basico'` (especiales y definitivas). El texto de `haki.ts` decía "especiales". | `performAction`; `haki.ts` | **Resuelto** (6 dic 2026): el texto de `haki.ts` ya menciona especiales y definitivas. El comportamiento del motor se mantiene. |
| E3 | **"Turno" cuenta acciones**: el contador aumenta en cada acción, no en cada ronda. 60 turnos = 60 acciones = 30 por jugador. | `endTurn` | Documentarlo en la UI y en las reglas visibles |
| E4 | **Inmunidad al aturdimiento**: tras aturdirse, el combatiente no puede volver a ser aturdido durante el siguiente turno del rival (la inmunidad se decrementa al terminar su turno). | `startTurn`, `endTurn` | Documentar la duración exacta |
| E5 | **Básico: energía aun si falla**: +10 de energía aunque el básico falle o sea esquivado. | `performAction` | Confirmar que es intencionado |
| E6 | **Estados en `poison`**: definido en `statuses.ts`, pero ninguna habilidad lo aplica actualmente. | `statuses.ts` | Eliminar o asignar a alguna habilidad |
| E7 | **Elementos sin uso**: `hielo` y `oscuridad` no los usa ningún personaje. | `elements.ts` | Aceptar o asignar en una segunda fase |

## 6. Pendientes y próximos pasos

1. **Motor real (hecho, 6 dic 2026)**: `shared/scripts/simulate-balance.mjs` ejecuta el motor compilado con N = 1 000 por pareja; resultados en 3.6. Las cifras históricas de 3.2–3.4 quedan como referencia de la réplica.
2. **Segunda ronda (hecha, 6 dic 2026)**: aplicados los ajustes de datos de la sección 3.7 (Nami, Kaido, Shanks, Katakuri, Ace); criterios 1–4 cumplidos a N = 1 000. Si se cambia `defenseConstant`, repetir la simulación. **No rebalancear más sin aprobación.**
3. **Prueba con jugadores**: validar el ritmo (8 acciones por jugador) y la sensación de la definitiva.
4. **Tests de reglas**: los tests del motor (`testing-quality`) deben cubrir los hallazgos E1–E4 antes de cambiar nada.
