# Octavià

Un joc de món obert al centre de Sant Cugat del Vallès, del Monestir al passeig de la Torre Blanca, fet per [/mehillana](https://github.com/mehillana).

Passeja a peu pel barri, parla amb els veïns i ajuda’ls amb els seus encàrrecs… o fica’t en embolics: si empenys la gent, l’enrenou puja i la Guàrdia Urbana et busca.

## Com es juga

| Tecla | Acció |
| --- | --- |
| W A S D | caminar |
| Maj | córrer |
| ratolí / roda | mirar / zoom |
| E | parlar o agafar |
| F | empènyer |
| Espai | saltar |
| T | xat (multijugador) |
| M | activa o silencia el so |
| Esc | pausa |

Al mòbil hi ha un joystick i botons a la pantalla.

També es pot jugar amb comandament (stick esquerre per caminar, A parlar, X empènyer, B saltar, RT córrer) i al mòbil. Al menú hi ha opcions de sensibilitat, eix invertit, càmera automàtica i qualitat.

## Missions

- **La gorra de l’avi**: l’avi Ramon, a la plaça d’Octavià.
- **Coca calenta**: la Montse del forn necessita que portis una coca a la plaça d’en Coll.
- **La bici de la Laia**: el Txema li ha pres la bici.
- **Les torres de la muralla**: la Núria, guia de turisme, et proposa un repte.
- I el germà Benet, al Monestir, té l’última paraula.

## Embolics

Mentre passeges, de tant en tant passa alguna cosa a prop teu: un lladre de bosses, un gos escapat, una turista perduda, un repartidor amb els paquets per terra o dos veïns barallant-se per aparcar. Surten marcats en taronja al minimapa.

## Partida desada

El joc desa sol, cada pocs segons, els diners, els encàrrecs acabats i el capítol de les dues històries. En tornar, el botó diu «Continua la partida» i cada capítol es reprèn des del començament (la fuga del capítol 4 es torna a fer des de la reunió). «Comença de zero» ho esborra tot.

## Multijugador

Octavià té multijugador preparat: quan el servidor de la Raspberry Pi de /mehillana estigui obert a internet (l'adreça es posa a `https://mehillana.github.io/servidor.json`), al menú apareixerà l'opció de jugar amb altra gent i veuràs els altres jugadors passejant pel barri, amb el seu nom a sobre i en verd al minimapa. Amb la tecla T (o el botó Xat al mòbil) pots parlar amb els que tens a prop: el xat amaga paraulotes, telèfons, correus i enllaços, i pots silenciar qualsevol jugador. Mentrestant, el joc es juga sol.

## Com està fet

- El barri es construeix a partir de les dades d’[OpenStreetMap](https://www.openstreetmap.org/copyright) (edificis amb el nombre de plantes, carrers, places, arbres, fonts i comerços amb el seu nom) a `dades/barri.json`.
- Les façanes segueixen com són de veritat: al nucli antic, cases de 2-4 plantes d’estuc de colors càlids, marcs de pedra, persianes de fusta, balcons de ferro i ràfecs de teula; als blocs, balcons correguts i cornisa. Cada casa té el seu color i la seva alçada, i les mitgeres no tenen finestres, perquè es vegi on acaba cada edifici.
- Llocs per orientar-se: el Monestir i el campanar, la Creu de terme, el monòlit a Clavé, el Mercat de Sant Pere, la Casa de Cultura, el Palau Abacial, l’Oficina de Turisme, Cal Gerrer, la Sala Rusiñol i el Museu del còmic. Surten al minimapa i a la pantalla quan hi passes a prop. Les botigues tenen rètol del que venen, sense noms comercials.

## La història: «El capbreu desaparegut»

Algú ha robat del Monestir el capbreu de 1350, el llibre que diu de qui són les terres de la plaça d’Octavià. Comença parlant amb el germà Benet. Són cinc capítols:

1. **Robatori a l’arxiu**: persegueix el noi del patinet groc.
2. **La xarxa del forn**: reparteix les comandes de Nadal de la Montse abans que es refredin.
3. **La reunió**: descobreix què amaga l’empresari Ferran Puig i persegueix el seu cotxe negre.
4. **Fuga**: la Guàrdia Urbana es pensa que el lladre ets tu. Porta el capbreu al Monestir a temps.
5. **Nadal a la plaça**: convida els veïns i decideix què fer amb el capbreu (hi ha dos finals).

Tots els personatges i l’empresa de la història són inventats.

## La història de la Naget

La Naget és aprenent de la Guàrdia Urbana: bona agent, però massa rebel per al sergent Roca. La trobaràs al centre (punt blau fosc al minimapa). Cinc capítols: el walkie perdut, els lladres de bicis, l’avís anònim, la suspensió i la jura, amb dos finals.

## Amor

Pots sortir amb la Jana (cambrera, 24 anys), en Marc (llibreter, 27) o l’Ona (il·lustradora, 25). Xerra-hi, fes-los regals i convida’ls a cites (porta’ls caminant fins al lloc). Amb prou afecte, els pots demanar per sortir. Pots tenir més d’una parella, però si una et veu en una cita amb una altra, es posa gelosa i potser ho deixa. Tot és blanc: passejos, regals i abraçades. L’afecte es desa al navegador.

## Edat recomanada

**+15.** Violència lleu i sense sang (empentes, atropellaments, persecucions), relacions de parella sense contingut sexual i personatges que desobeeixen l’autoritat. El joc ho avisa abans de començar.

## Vehicles, missions i minijocs

- **Vehicles**: bicis i patinets de lloguer (1 €) i cotxes compartits (2 €) repartits pel barri. `E` per pujar i baixar, `W`/`S` accelerar i frenar, `Maj` turbo. Si atropelles algú o xoques amb un cotxe, l’enrenou puja.
- **Guàrdia Urbana**: amb l’enrenou alt, a més dels agents a peu surt un cotxe patrulla amb sirena que et persegueix.
- **Missions contrarellotge**: repartiment exprés per a la Montse i la volta al Monestir amb la Laia, amb rècords.
- **Minijocs a la fira de Nadal**: «Fes cagar el tió» (pica al moment just) i «La castanyera» (recull castanyes i evita les brases).
- **Embolics nous**: un carterista que fuig en patinet i les caixes escampades d’una furgoneta.
- Totes les textures (façanes, panot, asfalt, llambordes, pedra del Monestir…) es dibuixen al navegador.
- Al barri hi ha cotxes que circulen respectant els sentits únics (i frenen si et posen davant), cotxes aparcats, plaques amb el nom de cada carrer, llums de Nadal, l’arbre de la plaça d’Octavià, terrasses, coloms i so ambiental (passos, brogit, motors i campanes del Monestir).
- Motor: [three.js](https://threejs.org). El codi és a `src/` i s’empaqueta a `joc/octavia.min.js`.

## Crèdits i llicències

- Codi: MIT, © Eichi (Etienne González Zárate).
- Dades del mapa: © col·laboradors d’OpenStreetMap, sota llicència ODbL.
- Personatges i animacions: Mixamo (Adobe) i Ready Player Me, a partir dels exemples de three.js.
- Tipografies: Mona Sans i JetBrains Mono (SIL Open Font License).
