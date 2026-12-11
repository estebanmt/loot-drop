/**
 * Editorial choices about which categories the daily puzzles may use (D39), from the review of
 * `docs/categories/normal.md` after step 13 (two passes). The category engine leaves these out of the mode entirely.
 *
 * - `excludedTemplates`: every category of a template ("platformYear" = "Games released on the PlayStation 2
 *   in 2004").
 * - `excludedKeys`: single categories, by key (`npm run categories:list` shows the keys). A key that no longer
 *   exists (the catalogue changed) is ignored; `categories:list` reports it.
 */
export interface CategoryCuration {
  excludedTemplates: readonly string[];
  excludedKeys: readonly string[];
}

export const CATEGORY_CURATION: Record<"normal" | "hardcore", CategoryCuration> = {
  normal: {
    excludedTemplates: ["platformYear"],
    excludedKeys: [
      // Platform: games released on a console or computer
      "platform:acpc", // Amstrad CPC games
      "platform:amiga", // Amiga games
      "platform:appleii", // Apple II games
      "platform:atari-st", // Atari ST games
      "platform:atari2600", // Atari 2600 games
      "platform:atari5200", // Atari 5200 games
      "platform:atari8bit", // Atari 8-bit games
      "platform:browser", // Browser games
      "platform:c64", // Commodore 64 games
      "platform:fm-towns", // FM Towns games
      "platform:game-gear", // Game Gear games
      "platform:master-system", // Master System games
      "platform:msx", // MSX games
      "platform:pc-8800-series", // PC-8800 Series games
      "platform:pc-98", // PC-98 games
      "platform:sharp-x68000", // Sharp X68000 games
      "platform:x1", // Sharp X1 games
      "platform:zxs", // ZX Spectrum games
      // Genre and decade
      "genre:hack-and-slash-beat-em-up+decade:1980", // Beat 'em ups and hack and slash games released in the 1980s
      "genre:tactical+decade:1990", // Tactical games released in the 1990s
      "genre:visual-novel+decade:2010", // Visual novels released in the 2010s
      "genre:visual-novel+decade:2020", // Visual novels released in the 2020s
      // Theme
      "theme:business", // Business games
      "theme:drama", // Drama games
      "theme:educational", // Educational games
      "theme:party", // Party games
      "theme:romance", // Romance games
      "theme:thriller", // Thriller games
      // Theme and decade
      "theme:business+decade:2010", // Business games released in the 2010s
      "theme:comedy+decade:1990", // Comedy games released in the 1990s
      "theme:comedy+decade:2000", // Comedy games released in the 2000s
      "theme:comedy+decade:2020", // Comedy games released in the 2020s
      "theme:drama+decade:2000", // Drama games released in the 2000s
      "theme:drama+decade:2010", // Drama games released in the 2010s
      "theme:drama+decade:2020", // Drama games released in the 2020s
      "theme:educational+decade:2010", // Educational games released in the 2010s
      "theme:historical+decade:1990", // Historical games released in the 1990s
      "theme:historical+decade:2000", // Historical games released in the 2000s
      "theme:historical+decade:2010", // Historical games released in the 2010s
      "theme:historical+decade:2020", // Historical games released in the 2020s
      "theme:kids+decade:1990", // Kids' games released in the 1990s
      "theme:kids+decade:2000", // Kids' games released in the 2000s
      "theme:kids+decade:2010", // Kids' games released in the 2010s
      "theme:kids+decade:2020", // Kids' games released in the 2020s
      "theme:mystery+decade:2000", // Mystery games released in the 2000s
      "theme:mystery+decade:2010", // Mystery games released in the 2010s
      "theme:mystery+decade:2020", // Mystery games released in the 2020s
      "theme:open-world+decade:1990", // Open-world games released in the 1990s
      "theme:romance+decade:2010", // Romance games released in the 2010s
      "theme:sandbox+decade:2000", // Sandbox games released in the 2000s
      "theme:sandbox+decade:2010", // Sandbox games released in the 2010s
      "theme:sandbox+decade:2020", // Sandbox games released in the 2020s
      "theme:stealth+decade:2000", // Stealth games released in the 2000s
      "theme:stealth+decade:2010", // Stealth games released in the 2010s
      "theme:stealth+decade:2020", // Stealth games released in the 2020s
      "theme:survival+decade:1990", // Survival games released in the 1990s
      "theme:survival+decade:2000", // Survival games released in the 2000s
      "theme:survival+decade:2010", // Survival games released in the 2010s
      "theme:survival+decade:2020", // Survival games released in the 2020s
      "theme:thriller+decade:2010", // Thriller games released in the 2010s
      "theme:thriller+decade:2020", // Thriller games released in the 2020s
      "theme:warfare+decade:1990", // War games released in the 1990s
      "theme:warfare+decade:2000", // War games released in the 2000s
      "theme:warfare+decade:2010", // War games released in the 2010s
      "theme:warfare+decade:2020", // War games released in the 2020s
      // Keyword (curated IGDB keywords)
      "keyword:based-on-tv-show", // Games based on TV shows
      "keyword:cyberpunk", // Cyberpunk games
      "keyword:dinosaurs", // Dinosaur games
      "keyword:ghosts", // Ghost games
      "keyword:mechs", // Mecha games
      "keyword:samurai", // Samurai games
      "keyword:shoot-em-up", // Shoot 'em ups
      "keyword:tower-defense", // Tower defense games
      "keyword:vampires", // Vampire games
      // Game engine
      "engine:cryengine", // Games made with CryEngine
      "engine:frostbite", // Games made with Frostbite
      "engine:gamemaker", // Games made with GameMaker
      "engine:id-tech", // Games made with id Tech
      "engine:renderware", // Games made with RenderWare
      "engine:rpg-maker", // Games made with RPG Maker
      "engine:source", // Games made with Source
      "engine:unreal-engine-3", // Games made with Unreal Engine 3
      "engine:unreal-engine-5", // Games made with Unreal Engine 5
      // Release year
      "year:1986", // Games released in 1986
      "year:1987", // Games released in 1987
      "year:1989", // Games released in 1989
      "year:1990", // Games released in 1990
      "year:1991", // Games released in 1991
      "year:1992", // Games released in 1992
      "year:1993", // Games released in 1993
      "year:1994", // Games released in 1994
      "year:1995", // Games released in 1995
      "year:1996", // Games released in 1996
      "year:1997", // Games released in 1997
      "year:1998", // Games released in 1998
      "year:1999", // Games released in 1999
      "year:2000", // Games released in 2000
      "year:2001", // Games released in 2001
      "year:2002", // Games released in 2002
      "year:2003", // Games released in 2003
      "year:2004", // Games released in 2004
      "year:2005", // Games released in 2005
      "year:2006", // Games released in 2006
      "year:2007", // Games released in 2007
      "year:2008", // Games released in 2008
      "year:2009", // Games released in 2009
      "year:2010", // Games released in 2010
      "year:2011", // Games released in 2011
      "year:2012", // Games released in 2012
      "year:2022", // Games released in 2022
      "year:2023", // Games released in 2023
      "year:2024", // Games released in 2024
      // Critic score
      "score:90-plus", // Games with a score of 90 or more
      "score:below-50", // Games with a score below 50
      // Age rating
      "ageRating:cero-z", // Games rated CERO Z
      // ── Second review ──
      // Developer
      "developer:activision", // Games developed by Activision
      "developer:bandai-namco", // Games developed by Bandai Namco
      "developer:bioware", // Games developed by BioWare
      "developer:blizzard-entertainment", // Games developed by Blizzard Entertainment
      "developer:codemasters", // Games developed by Codemasters
      "developer:dimps", // Games developed by Dimps
      "developer:ea-canada", // Games developed by EA Canada
      "developer:ea-digital-illusions-ce", // Games developed by EA Digital Illusions CE
      "developer:electronic-arts", // Games developed by EA
      "developer:firaxis-games", // Games developed by Firaxis Games
      "developer:hal-laboratory", // Games developed by HAL Laboratory
      "developer:hudson-soft", // Games developed by Hudson Soft
      "developer:id-software", // Games developed by id Software
      "developer:insomniac-games", // Games developed by Insomniac Games
      "developer:intelligent-systems", // Games developed by Intelligent Systems
      "developer:koei-tecmo", // Games developed by Koei Tecmo
      "developer:lucasarts", // Games developed by LucasArts
      "developer:nintendo-entertainment-analysis-and-development", // Games developed by Nintendo Entertainment Analysis & Development
      "developer:nintendo-r-d1", // Games developed by Nintendo R&D1
      "developer:sonic-team", // Games developed by Sonic Team
      "developer:spike-chunsoft", // Games developed by Spike Chunsoft
      "developer:traveller-s-tales", // Games developed by Traveller's Tales
      "developer:ubisoft-montreal", // Games developed by Ubisoft Montreal
      "developer:westwood", // Games developed by Westwood
      "developer:xbox-game-studios", // Games developed by Xbox Game Studios
      // Publisher
      "publisher:2k-games", // Games published by 2K Games
      "publisher:505-games", // Games published by 505 Games
      "publisher:acclaim", // Games published by Acclaim
      "publisher:acclaim-entertainment", // Games published by Acclaim Entertainment
      "publisher:activision", // Games published by Activision
      "publisher:aspyr-media", // Games published by Aspyr Media
      "publisher:atari", // Games published by Atari
      "publisher:atari-corporation", // Games published by Atari Corporation
      "publisher:atari-inc", // Games published by Atari, Inc.
      "publisher:atlus", // Games published by Atlus
      "publisher:bandai", // Games published by Bandai
      "publisher:bandai-namco", // Games published by Bandai Namco
      "publisher:bandai-namco-entertainment", // Games published by Bandai Namco Entertainment
      "publisher:capcom", // Games published by Capcom
      "publisher:codemasters", // Games published by Codemasters
      "publisher:daedalic-entertainment", // Games published by Daedalic Entertainment
      "publisher:deep-silver", // Games published by Deep Silver
      "publisher:devolver-digital", // Games published by Devolver Digital
      "publisher:disney-interactive-studios", // Games published by Disney Interactive Studios
      "publisher:ea-sports", // Games published by EA Sports
      "publisher:eidos-interactive", // Games published by Eidos Interactive
      "publisher:feral-interactive", // Games published by Feral Interactive
      "publisher:focus-entertainment", // Games published by Focus Entertainment
      "publisher:gradiente", // Games published by Gradiente
      "publisher:hamster-corporation--1", // Games published by Hamster Corporation
      "publisher:hudson-soft", // Games published by Hudson Soft
      "publisher:infogrames", // Games published by Infogrames
      "publisher:interplay-entertainment", // Games published by Interplay Entertainment
      "publisher:koei-tecmo", // Games published by Koei Tecmo
      "publisher:lucasarts", // Games published by LucasArts
      "publisher:microsoft", // Games published by Microsoft
      "publisher:microsoft-game-studios", // Games published by Microsoft Game Studios
      "publisher:microsoft-studios", // Games published by Microsoft Studios
      "publisher:midway", // Games published by Midway
      "publisher:midway-games", // Games published by Midway Games
      "publisher:namco", // Games published by Namco
      "publisher:namco-bandai-games", // Games published by Namco Bandai Games
      "publisher:ocean-software", // Games published by Ocean Software
      "publisher:paradox-interactive", // Games published by Paradox Interactive
      "publisher:playtronic", // Games published by Playtronic
      "publisher:sega-corporation", // Games published by Sega Corporation
      "publisher:sega-enterprises-ltd", // Games published by Sega Enterprises, Ltd.
      "publisher:sega-games", // Games published by Sega Games
      "publisher:sierra-entertainment", // Games published by Sierra Entertainment
      "publisher:sony-computer-entertainment", // Games published by Sony Computer Entertainment
      "publisher:sony-interactive-entertainment", // Games published by Sony Interactive Entertainment
      "publisher:square", // Games published by Square
      "publisher:square-enix", // Games published by Square Enix
      "publisher:taito", // Games published by Taito
      "publisher:take-two", // Games published by Take-Two
      "publisher:take-two-interactive", // Games published by Take-Two Interactive
      "publisher:team17", // Games published by Team17
      "publisher:tec-toy", // Games published by Tec Toy
      "publisher:thq", // Games published by THQ
      "publisher:thq-nordic", // Games published by THQ Nordic
      "publisher:tiger-electronics", // Games published by Tiger Electronics
      "publisher:u-s-gold", // Games published by U.S. Gold
      "publisher:ubisoft", // Games published by Ubisoft
      "publisher:ubisoft-entertainment", // Games published by Ubisoft Entertainment
      "publisher:warner-bros", // Games published by Warner Bros.
      "publisher:wb-games", // Games published by WB Games
      "publisher:xbox-game-studios", // Games published by Xbox Game Studios
      // Genre and decade
      "genre:arcade+decade:1980", // Arcade-style games released in the 1980s
      "genre:arcade+decade:1990", // Arcade-style games released in the 1990s
      "genre:arcade+decade:2000", // Arcade-style games released in the 2000s
      "genre:arcade+decade:2020", // Arcade-style games released in the 2020s
      "genre:indie+decade:2000", // Indie games released in the 2000s
      "genre:music+decade:2000", // Music games released in the 2000s
      "genre:music+decade:2010", // Music games released in the 2010s
      "genre:point-and-click+decade:1990", // Point-and-click games released in the 1990s
      "genre:point-and-click+decade:2000", // Point-and-click games released in the 2000s
      "genre:point-and-click+decade:2010", // Point-and-click games released in the 2010s
      "genre:point-and-click+decade:2020", // Point-and-click games released in the 2020s
      "genre:puzzle+decade:1990", // Puzzle games released in the 1990s
      "genre:puzzle+decade:2000", // Puzzle games released in the 2000s
      "genre:simulator+decade:1990", // Simulation games released in the 1990s
      "genre:simulator+decade:2000", // Simulation games released in the 2000s
    ],
  },
  hardcore: { excludedTemplates: [], excludedKeys: [] },
};

/**
 * Facet values a player reads as one subject although IGDB keeps them apart, and that share too few games for the
 * overlap rule (D31) to notice: "Juegos de Mario Bros." and "Juegos de Super Mario" share 38 % of their games. A
 * franchise and a collection with the same slug ("Sonic the Hedgehog" twice) are one subject without being listed.
 * The run rules (`fitsRun`) and the generator's cooldown treat a subject as one facet value.
 */
export const SAME_SUBJECT_VALUES: readonly (readonly string[])[] = [
  ["franchise:mario", "franchise:mario-bros", "collection:super-mario", "titleWord:mario"],
];
