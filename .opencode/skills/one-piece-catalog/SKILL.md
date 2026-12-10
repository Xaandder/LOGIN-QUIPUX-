---
description: "Representación fiel del universo de One Piece en One Piece: Battle Arena (personajes, frutas del Diablo, Haki, técnicas y características), separando canon verificado de adaptación de juego. Cárgala al crear o revisar datos de personajes."
---

# One Piece catalog

Usa esta skill para crear o revisar datos de personajes, frutas del Diablo, Haki, técnicas y afiliaciones. El objetivo es que el juego sea fiel a la serie y que nada inventado se presente como canon.

## Regla principal: canon frente a adaptación

Cada dato del catálogo pertenece a una de estas dos categorías y debe marcarse como tal:

| Categoría | Qué incluye | Fuente |
| --------- | ----------- | ------ |
| **Canon** | Nombre, afiliación, origen de poderes, tipo de fruta, tipos de Haki que usa, técnicas con su nombre original | Manga o anime, con la fuente citada |
| **Adaptación de juego** | Estadísticas, costes de energía, potencia, efectividades, enfriamientos, balance | Decisión de `game-designer` en `docs/design/` |

Si un dato de canon no puedes verificarlo, escribe `"verificado": false` y deja una nota `pendiente de verificar`. Nunca lo presentes como cierto.

## Fuentes

- Manga y anime oficiales de Eiichiro Oda y Toei Animation.
- Wiki de One Piece (fandom) como índice, contrastado con el capítulo o episodio concreto cuando sea posible.
- Cita siempre la fuente en el campo `fuente` de cada entrada (capítulo, episodio o página).

## Ficha de personaje (formato recomendado)

```ts
export interface CharacterCatalogEntry {
  id: string;                    // kebab-case, único, por ejemplo "monkey-d-luffy"
  name: string;                  // nombre romanizado
  japaneseName?: string;
  affiliation: string;           // tripulación, marina, revolucionarios, etc.
  devilFruitId: string | null;   // null si no tiene fruta
  hakiTypes: HakiType[];         // puede estar vacío
  combatStyle: string;           // descripción breve de su forma de pelear
  sources: string[];             // capítulos, episodios o páginas
  verified: boolean;
  notes?: string;
}
```

## Frutas del Diablo

Categorías canónicas que debes respetar:

- **Paramecia**: fruta con un poder concreto y variable (por ejemplo, manipulación de un tipo de materia o de cuerpo).
- **Zoan**: permite transformarse en un animal o en una forma híbrida.
- **Logia**: otorga el control de un elemento natural y el cuerpo se vuelve intangible a ataques físicos ordinarios. Sus usuarios son vulnerables al Haki de Armamento.
- **Ancient Zoan** y **Mythical Zoan**: subcategorías de Zoan que aparecen en la serie.

Reglas de canon que puedes usar como base (verifícalas antes de fijarlas):

- Los usuarios de una fruta del Diablo no saben nadar.
- Una fruta del Diablo solo puede comerla una persona y no se puede transferir de forma sencilla.

Para el juego, cada fruta define un `FruitCatalogEntry` con: `id`, `name`, `category` (una de las anteriores), `power` (descripción canon), `gameEffects` (adaptación, sin canon) y `sources`.

## Haki

Tres tipos canónicos:

| Tipo | Nombre japonés | Función en la serie |
| ---- | -------------- | ------------------- |
| Observación | Kenbunshoku | Percibir la presencia y las intenciones de otros |
| Armamento | Busoshoku | Endurecer el cuerpo o las armas y dañar a usuarios de Logia |
| Conquistador | Haoshoku | Influencia sobre la voluntad de otros; es raro |

Todos los personajes pueden despertar Haki, pero no todos lo usan o dominan los tres tipos. Para el juego, cada tipo se modela como una mecánica de adaptación (por ejemplo, energía o resistencia). Regístralo como adaptación, no como canon.

## Técnicas y estilos de combate

- Usa el nombre original de cada técnica en japonés romanizado y, si existe, su nombre en español oficial.
- Describe el efecto canon de la técnica y su mecánica de juego por separado.
- No inventes técnicas "de canon" para personajes que no las tienen. Las técnicas originales del juego se marcan como `"origen": "original del juego"`.

## Afiliaciones

Usa nombres de la serie: Piratas de Sombrero de Paja, Marina, Gobierno Mundial, Revolucionarios, Cuatro Emperadores, etc. Para personajes originales del juego, marca `"origen": "original del juego"` y no los presentes como miembros canónicos de ninguna tripulación.

## Imágenes y assets

- No incluyas imágenes, sprites ni retratos de la serie sin licencia. Usa placeholders y deja el campo `image` vacío o apuntando a un placeholder propio.
- Los nombres de archivo de assets van en kebab-case, por ejemplo `assets/characters/monkey-d-luffy.webp`, cuando el usuario los aporte.

## Procedimiento de trabajo

1. Confirma con el orquestador qué personajes, frutas o técnicas son necesarios para la fase actual.
2. Verifica cada dato de canon en la fuente y anota la referencia.
3. Escribe el catálogo como datos (por ejemplo JSON o TypeScript tipado) en la ubicación que indique `backend-engineer`.
4. Revisa el resultado con `game-designer` para el equilibrio y con `qa-security` para la validez de los datos.

## Checklist antes de informar

1. Cada entrada tiene `id` único y `sources`.
2. Ningún dato de canon está sin verificar sin marcarlo como pendiente.
3. Las mecánicas de juego están separadas del canon.
4. No hay imágenes ni assets de la serie sin licencia.
5. Los nombres de personajes, frutas y técnicas coinciden con la fuente citada.
