/**
 * Consoles and handhelds of generation ≤ 7 whose libraries Loot Drop includes completely (D4, complete
 * tier), with the last year of their commercial life. A game qualifies through an official full release on
 * one of these platforms dated no later than `endYear`; later releases are mostly homebrew or unofficial
 * re-releases. End years are deliberately a little generous: the cut-off only has to separate the official
 * library from the post-era homebrew scene.
 *
 * Slugs are IGDB platform slugs; the sync fails if one no longer exists. Left out on purpose: accessories
 * and add-ons without their own library (PocketStation, VMU, e-Reader), systems that never shipped (Super
 * NES CD-ROM), and educational systems (Pico, Beena, Leapster, V.Smile), whose catalogues would only add
 * autocomplete noise.
 */
export const COMPLETE_TIER_PLATFORMS: Readonly<Record<string, { endYear: number }>> = {
  // Generation 2
  atari2600: { endYear: 1992 },
  atari5200: { endYear: 1988 },
  intellivision: { endYear: 1991 },
  colecovision: { endYear: 1986 },
  vectrex: { endYear: 1984 },
  "g-and-w": { endYear: 1991 },
  // Generation 3
  nes: { endYear: 1995 },
  famicom: { endYear: 1995 },
  fds: { endYear: 1993 },
  atari7800: { endYear: 1991 },
  sms: { endYear: 1998 },
  sg1000: { endYear: 1988 },
  // Generation 4
  snes: { endYear: 1998 },
  sfam: { endYear: 2001 },
  satellaview: { endYear: 2000 },
  "genesis-slash-megadrive": { endYear: 1998 },
  sega32: { endYear: 1996 },
  "sega-cd": { endYear: 1997 },
  "sega-cd-32x": { endYear: 1996 },
  gb: { endYear: 2002 },
  gamegear: { endYear: 1997 },
  lynx: { endYear: 1996 },
  neogeoaes: { endYear: 2005 },
  "turbografx16--1": { endYear: 1999 },
  supergrafx: { endYear: 1991 },
  "neo-geo-cd": { endYear: 1999 },
  // Generation 5
  n64: { endYear: 2002 },
  "64dd": { endYear: 2001 },
  ps: { endYear: 2006 },
  gbc: { endYear: 2003 },
  saturn: { endYear: 2000 },
  "3do": { endYear: 1997 },
  wonderswan: { endYear: 2001 },
  "wonderswan-color": { endYear: 2003 },
  jaguar: { endYear: 1998 },
  "atari-jaguar-cd": { endYear: 1996 },
  virtualboy: { endYear: 1996 },
  "amiga-cd32": { endYear: 1996 },
  "neo-geo-pocket": { endYear: 1999 },
  "neo-geo-pocket-color": { endYear: 2001 },
  "pc-fx": { endYear: 1998 },
  "game-dot-com": { endYear: 2000 },
  // Generation 6
  ps2: { endYear: 2014 },
  xbox: { endYear: 2008 },
  ngc: { endYear: 2007 },
  dc: { endYear: 2007 },
  gba: { endYear: 2009 },
  ngage: { endYear: 2006 },
  // Generation 7
  wii: { endYear: 2020 },
  ps3: { endYear: 2020 },
  xbox360: { endYear: 2019 },
  nds: { endYear: 2014 },
  "nintendo-dsi": { endYear: 2014 },
  psp: { endYear: 2016 },
};

/** IGDB release_date_statuses that count as an official release. Absent status (most older data) counts too. */
export const OFFICIAL_RELEASE_STATUSES: ReadonlySet<number> = new Set([
  6, // Full Release
  4, // Offline (released, later delisted)
  34, // Advanced Access (released to pre-order buyers)
]);
