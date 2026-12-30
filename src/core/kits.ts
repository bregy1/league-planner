// What Riot's client says about every champion, as it comes with the app. A newer answer of the source takes its place. spec: SCOUT-028.S4, A-138
import type { Kit } from './traits'

/** The patch of the list. Later patches are asked for in the background. */
export const KITS_PATCH = '16.24'

/** Champion, damage, durability, crowd control, ranged, tags. */
const ROWS: [number, number, number, number, boolean, string[]][] = [
  [1, 3, 1, 3, true, ['Summon', 'Burst']], // Annie
  [2, 2, 2, 2, false, ['Duelist', 'Self Healing']], // Olaf
  [3, 2, 3, 3, false, ['Battlecaster', 'Crowd Control']], // Galio
  [4, 3, 1, 2, true, ['Burst', 'Auto-attack']], // Twisted Fate
  [5, 2, 2, 2, false, []], // Xin Zhao
  [6, 2, 2, 2, true, ['Duelist', 'Sustained Damage']], // Urgot
  [7, 3, 1, 2, true, ['Burst', 'Mobile']], // LeBlanc
  [8, 3, 2, 1, true, ['Self Healing', 'Battlecaster']], // Vladimir
  [9, 3, 1, 3, true, ['Self Healing', 'AoE']], // Fiddlesticks
  [10, 3, 1, 1, false, ['Hypercarry', 'Auto-attack']], // Kayle
  [11, 3, 1, 1, false, ['Auto-attack', 'Hypercarry']], // Master Yi
  [12, 1, 3, 3, false, ['Crowd Control', 'Initiator']], // Alistar
  [13, 3, 1, 2, true, ['Battlecaster', 'Sustained Damage']], // Ryze
  [14, 2, 3, 3, false, ['Durable', 'Crowd Control']], // Sion
  [15, 3, 1, 1, true, ['AoE', 'Auto-attack']], // Sivir
  [16, 1, 1, 2, true, ['Ally Protection', 'Crowd Control']], // Soraka
  [17, 3, 1, 2, true, ['Damage-over-Time', 'Stealth']], // Teemo
  [18, 3, 1, 2, true, ['Mobile', 'Auto-attack']], // Tristana
  [19, 2, 2, 2, false, ['Self Healing', 'Duelist']], // Warwick
  [20, 1, 3, 2, false, ['Initiator', 'Battlecaster']], // Nunu & Willump
  [21, 3, 1, 1, true, ['AoE', 'Burst']], // Miss Fortune
  [22, 2, 1, 3, true, ['Auto-attack', 'Crowd Control']], // Ashe
  [23, 3, 2, 1, false, ['Duelist', 'Auto-attack']], // Tryndamere
  [24, 3, 2, 2, false, ['Duelist', 'Auto-attack']], // Jax
  [25, 2, 1, 3, true, ['Crowd Control', 'Ally Protection']], // Morgana
  [26, 2, 1, 2, true, ['Crowd Control', 'Ally Protection']], // Zilean
  [27, 2, 3, 2, false, ['Battlecaster', 'Damage-over-Time']], // Singed
  [28, 2, 2, 1, false, ['Stealth', 'Burst']], // Evelynn
  [29, 3, 1, 1, true, ['Hypercarry', 'Stealth']], // Twitch
  [30, 3, 1, 1, true, ['AoE', 'Sustained Damage']], // Karthus
  [31, 2, 3, 2, false, ['Durable', 'Crowd Control']], // Cho'Gath
  [32, 2, 3, 3, false, ['Crowd Control', 'Initiator']], // Amumu
  [33, 2, 3, 3, false, ['Mobile', 'Crowd Control']], // Rammus
  [34, 3, 1, 3, true, ['AoE', 'Crowd Control']], // Anivia
  [35, 3, 1, 2, false, ['Stealth', 'Summon']], // Shaco
  [36, 2, 3, 1, false, ['Durable', 'Self Healing']], // Dr. Mundo
  [37, 2, 1, 2, true, ['Ally Protection', 'Crowd Control']], // Sona
  [38, 3, 2, 1, false, ['Hypercarry', 'Mobile']], // Kassadin
  [39, 2, 2, 2, false, ['Mobile', 'Duelist']], // Irelia
  [40, 1, 1, 3, true, ['Crowd Control', 'Ally Protection']], // Janna
  [41, 3, 1, 1, false, ['AoE', 'Burst']], // Gangplank
  [42, 3, 1, 1, true, ['Auto-attack', 'AoE']], // Corki
  [43, 2, 1, 2, true, ['Ally Protection', 'AoE']], // Karma
  [44, 1, 2, 2, false, ['Durable', 'Ally Protection']], // Taric
  [45, 3, 1, 3, true, ['Hypercarry', 'Burst']], // Veigar
  [48, 2, 3, 1, false, ['Duelist', 'Self Healing']], // Trundle
  [50, 2, 2, 2, true, ['Battlecaster', 'Self Healing']], // Swain
  [51, 3, 1, 2, true, ['Auto-attack', 'Burst']], // Caitlyn
  [53, 1, 2, 3, false, ['Initiator', 'Crowd Control']], // Blitzcrank
  [54, 1, 3, 3, false, ['Initiator', 'Crowd Control']], // Malphite
  [55, 3, 1, 1, false, ['Mobile', 'Burst']], // Katarina
  [56, 3, 1, 2, false, ['Dive', 'Duelist']], // Nocturne
  [57, 1, 3, 3, false, ['Initiator', 'Crowd Control']], // Maokai
  [58, 2, 2, 2, false, ['Duelist', 'Durable']], // Renekton
  [59, 2, 2, 2, false, ['Dive', 'Crowd Control']], // Jarvan IV
  [60, 2, 2, 2, true, ['Shapeshift', 'Burst']], // Elise
  [61, 2, 1, 2, true, ['AoE', 'Long Range']], // Orianna
  [62, 2, 2, 2, false, ['Dive', 'AoE']], // Wukong
  [63, 3, 1, 2, true, ['Damage-over-Time', 'AoE']], // Brand
  [64, 3, 2, 2, false, ['Mobile', 'Duelist']], // Lee Sin
  [67, 3, 1, 2, true, ['Hypercarry', 'Stealth']], // Vayne
  [68, 3, 2, 2, false, ['Damage-over-Time', 'Battlecaster']], // Rumble
  [69, 3, 1, 3, true, ['Crowd Control', 'Sustained Damage']], // Cassiopeia
  [72, 2, 3, 3, false, ['Crowd Control', 'Initiator']], // Skarner
  [74, 3, 1, 2, true, ['Summon', 'Sustained Damage']], // Heimerdinger
  [75, 2, 3, 2, false, ['Durable', 'Hypercarry']], // Nasus
  [76, 3, 1, 1, true, ['Shapeshift', 'Mobile']], // Nidalee
  [77, 2, 3, 2, false, ['Auto-attack', 'Durable']], // Udyr
  [78, 2, 3, 3, false, ['Durable', 'Dive']], // Poppy
  [79, 2, 3, 3, false, ['Burst', 'Crowd Control']], // Gragas
  [80, 3, 2, 2, false, ['Dive', 'Duelist']], // Pantheon
  [81, 1, 1, 1, true, ['Long Range', 'Mobile']], // Ezreal
  [82, 3, 2, 1, false, ['Duelist', 'Sustained Damage']], // Mordekaiser
  [83, 2, 2, 2, false, ['Summon', 'Duelist']], // Yorick
  [84, 3, 1, 1, false, ['Mobile', 'Burst']], // Akali
  [85, 3, 1, 3, true, ['Burst', 'AoE']], // Kennen
  [86, 2, 3, 1, false, ['Durable', 'Sustained Damage']], // Garen
  [89, 1, 3, 3, false, ['Initiator', 'Crowd Control']], // Leona
  [90, 3, 1, 3, true, ['Damage-over-Time', 'Summon']], // Malzahar
  [91, 3, 1, 1, false, ['Mobile', 'Burst']], // Talon
  [92, 3, 2, 2, false, ['Mobile', 'Duelist']], // Riven
  [96, 3, 1, 1, true, ['Hypercarry', 'Auto-attack']], // Kog'Maw
  [98, 2, 3, 2, false, ['Ally Protection', 'Duelist']], // Shen
  [99, 3, 1, 2, true, ['Burst', 'Long Range']], // Lux
  [101, 3, 1, 2, true, ['Long Range', 'AoE']], // Xerath
  [102, 2, 2, 1, false, []], // Shyvana
  [103, 3, 1, 2, true, ['Mobile', 'Burst']], // Ahri
  [104, 3, 2, 1, true, ['Burst', 'Auto-attack']], // Graves
  [105, 3, 1, 2, false, ['Burst', 'Mobile']], // Fizz
  [106, 2, 3, 2, false, ['Duelist', 'Durable']], // Volibear
  [107, 3, 1, 2, false, ['Stealth', 'Burst']], // Rengar
  [110, 3, 1, 2, true, ['Long Range', 'Auto-attack']], // Varus
  [111, 1, 3, 3, false, ['Initiator', 'Crowd Control']], // Nautilus
  [112, 3, 1, 2, true, ['Sustained Damage', 'AoE']], // Viktor
  [113, 2, 2, 3, false, ['Crowd Control', 'Initiator']], // Sejuani
  [114, 3, 2, 2, false, ['Duelist', 'Mobile']], // Fiora
  [115, 3, 1, 2, true, ['Long Range', 'AoE']], // Ziggs
  [117, 2, 1, 2, true, ['Ally Protection', 'Crowd Control']], // Lulu
  [119, 3, 1, 1, true, ['Auto-attack', 'Burst']], // Draven
  [120, 2, 2, 2, false, ['Mobile', 'Dive']], // Hecarim
  [121, 3, 1, 1, false, ['Burst', 'Stealth']], // Kha'Zix
  [122, 3, 2, 2, false, ['Duelist', 'Self Healing']], // Darius
  [126, 3, 1, 1, true, ['Shapeshift', 'Long Range']], // Jayce
  [127, 3, 1, 3, true, ['Crowd Control', 'Burst']], // Lissandra
  [131, 3, 2, 2, false, ['Burst', 'Dive']], // Diana
  [133, 3, 1, 2, true, ['Mobile', 'Duelist']], // Quinn
  [134, 3, 1, 2, true, ['Burst', 'Long Range']], // Syndra
  [136, 3, 1, 2, true, ['Hypercarry', 'AoE']], // Aurelion Sol
  [141, 3, 1, 1, false, ['Mobile', 'Dive']], // Kayn
  [142, 3, 1, 2, true, ['Burst', 'Long Range']], // Zoe
  [143, 3, 1, 3, true, ['Summon', 'Crowd Control']], // Zyra
  [145, 3, 1, 0, true, ['Dive', 'Auto-attack']], // Kai'Sa
  [147, 3, 1, 3, true, ['AoE', 'Ally Protection']], // Seraphine
  [150, 2, 3, 2, true, ['Shapeshift', 'Crowd Control']], // Gnar
  [154, 2, 3, 3, false, ['Initiator', 'Self Healing']], // Zac
  [157, 3, 1, 2, false, ['Duelist', 'Mobile']], // Yasuo
  [161, 3, 1, 2, true, ['Long Range', 'AoE']], // Vel'Koz
  [163, 3, 1, 2, true, ['Crowd Control', 'AoE']], // Taliyah
  [164, 3, 2, 2, false, ['Dive', 'Duelist']], // Camille
  [166, 3, 1, 1, true, ['Mobile', 'Stealth']], // Akshan
  [200, 3, 1, 2, false, ['Auto-attack', 'Mobile']], // Bel'Veth
  [201, 1, 2, 3, false, ['Durable', 'Crowd Control']], // Braum
  [202, 3, 1, 2, true, ['Long Range', 'Burst']], // Jhin
  [203, 3, 1, 2, true, ['Auto-attack', 'Mobile']], // Kindred
  [221, 2, 1, 2, true, ['Mobile', 'Burst']], // Zeri
  [222, 3, 1, 2, true, ['Auto-attack', 'Hypercarry']], // Jinx
  [223, 2, 3, 2, false, ['Crowd Control', 'Ally Protection']], // Tahm Kench
  [233, 2, 2, 3, false, ['Self Healing', 'Dive']], // Briar
  [234, 3, 1, 2, false, ['Shapeshift', 'Duelist']], // Viego
  [235, 2, 1, 2, true, ['Auto-attack', 'Ally Protection']], // Senna
  [236, 3, 1, 1, true, ['Mobile', 'Burst']], // Lucian
  [238, 3, 1, 1, false, ['Burst', 'Mobile']], // Zed
  [240, 3, 2, 1, false, ['Dive', 'Duelist']], // Kled
  [245, 3, 2, 2, false, ['Burst', 'Mobile']], // Ekko
  [246, 3, 1, 2, false, ['Burst', 'Mobile']], // Qiyana
  [254, 2, 2, 3, false, ['Dive', 'Auto-attack']], // Vi
  [266, 3, 3, 2, false, ['Sustained Damage', 'Self Healing']], // Aatrox
  [267, 1, 1, 3, true, ['Ally Protection', 'Crowd Control']], // Nami
  [268, 3, 1, 2, true, ['Hypercarry', 'Auto-attack']], // Azir
  [350, 1, 1, 1, true, ['Ally Protection', 'AoE']], // Yuumi
  [360, 3, 2, 1, true, ['AoE', 'Dive']], // Samira
  [412, 1, 2, 3, true, ['Initiator', 'Ally Protection']], // Thresh
  [420, 3, 2, 1, false, ['Self Healing', 'Duelist']], // Illaoi
  [421, 2, 2, 2, false, ['Mobile', 'Dive']], // Rek'Sai
  [427, 1, 1, 3, true, ['Summon', 'Ally Protection']], // Ivern
  [429, 3, 1, 1, true, ['Mobile', 'Auto-attack']], // Kalista
  [432, 1, 1, 3, true, ['Crowd Control', 'Mobile']], // Bard
  [497, 1, 2, 3, false, ['Mobile', 'Crowd Control']], // Rakan
  [498, 3, 2, 3, true, ['AoE', 'Auto-attack']], // Xayah
  [516, 1, 3, 3, false, ['Initiator', 'Crowd Control']], // Ornn
  [517, 2, 2, 1, false, ['Duelist', 'Battlecaster']], // Sylas
  [518, 3, 1, 3, true, ['AoE', 'Burst']], // Neeko
  [523, 3, 1, 2, true, ['Hypercarry', 'Auto-attack']], // Aphelios
  [526, 1, 3, 3, false, ['Crowd Control', 'Initiator']], // Rell
  [555, 2, 1, 3, false, ['Mobile', 'Stealth']], // Pyke
  [711, 3, 2, 2, true, ['Burst', 'Crowd Control']], // Vex
  [777, 3, 1, 2, false, ['Mobile', 'Duelist']], // Yone
  [799, 3, 2, 1, false, ['Mobile', 'Dive']], // Ambessa
  [800, 3, 1, 2, true, ['Long Range', 'AoE']], // Mel
  [804, 3, 1, 1, true, ['Auto-attack', 'Sustained Damage']], // Yunara
  [805, 3, 2, 1, false, ['Burst', 'Mobile']], // Locke
  [875, 2, 2, 2, false, ['Duelist', 'Durable']], // Sett
  [876, 3, 1, 2, false, ['Mobile', 'Damage-over-Time']], // Lillia
  [887, 3, 2, 1, false, ['Sustained Damage', 'Duelist']], // Gwen
  [888, 2, 1, 3, true, ['Crowd Control', 'Ally Protection']], // Renata Glasc
  [893, 3, 1, 2, true, ['Burst', 'Stealth']], // Aurora
  [895, 3, 1, 1, false, ['Auto-attack', 'AoE']], // Nilah
  [897, 2, 3, 3, false, ['Durable', 'Duelist']], // K'Sante
  [901, 3, 1, 1, true, ['Hypercarry', 'AoE']], // Smolder
  [902, 1, 1, 2, true, ['Ally Protection', 'AoE']], // Milio
  [904, 2, 2, 2, false, []], // Zaahen
  [910, 3, 1, 3, true, ['AoE', 'Long Range']], // Hwei
  [950, 3, 1, 1, false, ['Summon', 'Mobile']], // Naafiri
]

/** With the patch it is from. */
export type DatedKit = Kit & { patch: string }

export const KITS: DatedKit[] = ROWS.map(([championId, damage, durability, crowdControl, ranged, tags]) => ({ championId, damage, durability, crowdControl, ranged, tags, patch: KITS_PATCH }))

/** "16.9" comes before "16.24". */
function isNewer(one: string, other: string): boolean {
  const [a, b] = [one, other].map((patch) => patch.split('.').map(Number)) as [number[], number[]]
  return a[0] !== b[0] ? a[0]! > b[0]! : a[1]! > b[1]!
}

/** What is known about each champion: what the source has said, unless the list of the app is from a later patch. */
export function newestKits(stored: DatedKit[], shipped: DatedKit[]): DatedKit[] {
  const newest = new Map(shipped.map((kit) => [kit.championId, kit]))
  for (const kit of stored) {
    const known = newest.get(kit.championId)
    if (!known || !isNewer(known.patch, kit.patch)) newest.set(kit.championId, kit)
  }
  return [...newest.values()]
}
