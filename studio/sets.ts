/**
 * The sets of the page, as data: what stands where, in which colour, and which lamps are on. The page draws them and
 * Blender works out their light from the same numbers. One unit is the width of a phone. x runs to the right, y up and
 * z towards the viewer, as in packages/films.
 */
import type { DeviceId } from '../src/devices/kinds'

export type V3 = [number, number, number]
export interface Place {
  x?: number
  y?: number
  z?: number
  yaw?: number
  pitch?: number
  spin?: number
}
/** The grain that src/stage/surfaces.ts lays over the light. */
export type MadeOf = 'plaster' | 'concrete' | 'stone' | 'marble' | 'wood' | 'cloth'
export interface Letter extends Place {
  kind: 'letter'
  id: string
  char: string
  color: string
  made: MadeOf
  deep?: number
}
export interface Prop {
  kind: 'box' | 'cylinder' | 'curtain' | 'cup' | 'sector' | 'window' | 'leaves'
  id: string
  /** Width, height and depth. The lowest point stands at `at`. */
  size: V3
  /** For leaves: the middle of the branch. They always face their lamp. */
  at: V3
  /** Plaster when absent. */
  made?: MadeOf
  yaw?: number
  pitch?: number
  roll?: number
  color: string
  /** Seen by the light but not part of the page: a flag or a window frame. */
  unseen?: boolean
  /** The only lamp it stands in front of. */
  lamp?: string
}
export interface Device extends Place {
  id: string
  device: DeviceId
  /** Width / height of what it shows. */
  aspect: number
  body?: string
  /** Colour that its screen throws back. */
  tone?: string
  /** Size next to a real one. */
  scale?: number
  /** How far a folding phone is open, in degrees. */
  fold?: number
}
export interface Lamp {
  id: string
  at: V3
  to: V3
  /** Width and height of a panel, or the width of a round lamp with a `cone` in degrees. */
  size: [number, number] | number
  cone?: number
  /** How brightly it lights white paper that it points at. 1 is white. */
  power: number
  color?: string
}
export interface Layer {
  id: string
  /** Lamps that are on. All when absent. */
  lamps?: string[]
  /** Things that are not there: ids, or `letters` and `devices`. */
  without?: string[]
  /** Light from everywhere. */
  sky?: number
}
export interface StageSet {
  id: string
  /** `made` of one thing, or its floor of one and its wall of another. */
  ground: {
    floor: string
    wall: string
    made: MadeOf | [MadeOf, MadeOf]
    back: number
    bend: number
    wide: number
    front: number
    high: number
  }
  /** How strongly the brightest part shows: raise it for a set that should glow. */
  expose?: number
  things: (Letter | Prop)[]
  devices: Device[]
  lamps: Lamp[]
  sky: { color: string; power: number }
  layers: Layer[]
  /** Where the trial picture is taken from. */
  view?: { from: V3; to: V3 }
  /** Pixels of the pictures that hold the light. */
  pixels?: { ground: number; things: number }
}

export const PHONE = 0.45
const GAP = 0.12
/** Letters in a row from `x`. An "I" is left open for a device; its middle is in `seats`. */
export function word(
  text: string,
  options: { x?: number; y?: number; z?: number; color: string; id?: string; made?: MadeOf },
) {
  const { x = 0, y = 0, z = 0, color, id = '', made = 'concrete' } = options
  const deep = 0.42
  const space = 0.5
  const wide = [...text].map((c) => (c === ' ' ? space : c === 'M' ? 1.5 : 1))
  const all = wide.reduce((n, w) => n + w + GAP, -GAP)
  const letters: Letter[] = []
  const seats: Required<Pick<Place, 'x' | 'y' | 'z'>>[] = []
  let at = x - all / 2
  ;[...text].forEach((char, i) => {
    const w = wide[i]!
    const middle = at + w / 2
    if (char === 'I') seats.push({ x: middle, y, z })
    else if (char !== ' ') letters.push({ kind: 'letter', id: `${id}${char}${i}`, char, x: middle, y, z, color, made, deep })
    at += w + GAP
  })
  return { letters, seats, wide: all }
}

/** Cast stone, as most letters are. */
const BONE = '#e9e4da'
const cyc = { wide: 90, front: 26, high: 30 }

/** The opening. Blue limewash in a low sun that comes through leaves, and one disc of ochre. */
function ship(tall: boolean): StageSet {
  const blue = '#3358b4'
  const ochre = '#d8982f'
  const a = tall ? word('SHIP', { y: 2.95, z: -1.1, color: BONE, id: 'a' }) : word('SHIP IT', { color: BONE, id: 'a' })
  const b = tall ? word('IT', { x: 1.12, z: 0.9, color: BONE, id: 'b' }) : undefined
  const seats = [...a.seats, ...(b?.seats ?? [])]
  const props: Prop[] = tall
    ? [
        { kind: 'box', id: 'step', size: [5.6, 2.95, 1.9], at: [0, 0, -1.2], color: blue, made: 'concrete' },
        { kind: 'cylinder', id: 'disc', size: [4.6, 0.16, 4.6], at: [1, 3.1, -3.4], pitch: 90, color: ochre },
        { kind: 'leaves', id: 'branch', size: [6, 5, 0], at: [-4.6, 7.4, 1.9], color: '#111111', unseen: true, lamp: 'key' },
      ]
    : [
        { kind: 'cylinder', id: 'disc', size: [4.7, 0.16, 4.7], at: [2.6, 0, -3.1], pitch: 90, color: ochre },
        { kind: 'leaves', id: 'branch', size: [5, 4.6, 0], at: [-6.3, 6.7, 2.6], color: '#111111', unseen: true, lamp: 'key' },
      ]
  return {
    id: tall ? 'ship-tall' : 'ship',
    ground: { ...cyc, floor: blue, wall: blue, made: 'plaster', back: -9, bend: 5 },
    things: [...a.letters, ...(b?.letters ?? []), ...props],
    devices: seats.map((s, i) => ({
      id: `i${i}`,
      device: 'android-round',
      aspect: PHONE,
      ...s,
      z: s.z + 0.1,
      tone: '#d9e0c8',
    })),
    lamps: [
      { id: 'key', at: [-10, 9.5, 7.5], to: [0, tall ? 0 : 1, tall ? 1.5 : 0], size: 0.17, cone: tall ? 66 : 42, power: 1.45, color: '#ffe2bd' },
      { id: 'fill', at: [10, 5, 10], to: [0, 1.5, 0], size: [8, 8], power: 0.1, color: '#dfe6ff' },
      { id: 'halo', at: [1, 8, -1], to: [1, 3, -9], size: 3, cone: 50, power: 0.4, color: '#dfe8ff' },
    ],
    sky: { color: '#d5dff5', power: 0.17 },
    layers: [{ id: 'full' }, { id: 'open', without: ['devices'] }, { id: 'empty', without: ['devices', 'letters'] }],
  }
}

/** The wall of pictures in the second set: eight upright ones on a plinth, and the wide one above them. */
export const WALL = {
  z: -2.4,
  y: 0.5,
  w: 1.55,
  h: 1.55 / 0.5625,
  gap: 0.18,
  count: 8,
  wide: { w: 5.6, h: 5.6 / 2.048, y: 3.5 },
}

/** Painted grey: the page gives it the colours of the style on show. */
function kits(): StageSet {
  const paint = '#cfcfcf'
  const { letters, seats } = word('KITS', { z: 1.3, color: paint, id: 'k' })
  const all = WALL.count * (WALL.w + WALL.gap) - WALL.gap
  return {
    id: 'kits',
    ground: { ...cyc, floor: paint, wall: paint, made: 'plaster', back: -8, bend: 4.5 },
    things: [
      ...letters,
      { kind: 'box', id: 'plinth', size: [all + 0.7, WALL.y, 1.2], at: [0, 0, WALL.z], color: paint, made: 'concrete' },
      { kind: 'box', id: 'board', size: [all + 0.2, WALL.h + 0.1, 0.12], at: [0, WALL.y, WALL.z - 0.42], color: paint },
      {
        kind: 'box',
        id: 'board-wide',
        size: [WALL.wide.w + 0.2, WALL.wide.h + 0.1, 0.12],
        at: [0, WALL.wide.y, WALL.z - 0.42],
        color: paint,
      },
      { kind: 'cylinder', id: 'pole-a', size: [0.16, 6.2, 0.16], at: [-2.3, 0, WALL.z - 0.62], color: paint },
      { kind: 'cylinder', id: 'pole-b', size: [0.16, 6.2, 0.16], at: [2.3, 0, WALL.z - 0.62], color: paint },
    ],
    devices: seats.map((s, i) => ({
      id: `i${i}`,
      device: 'android-round',
      aspect: PHONE,
      ...s,
      z: s.z + 0.1,
      tone: '#888888',
    })),
    lamps: [
      { id: 'key', at: [8, 11, 9], to: [0, 1.5, -1], size: 0.9, cone: 46, power: 0.9 },
      { id: 'fill', at: [-10, 5, 10], to: [0, 1.5, 0], size: [8, 8], power: 0.1 },
      { id: 'halo', at: [0, 9, -2], to: [0, 4, -8], size: 4, cone: 62, power: 0.5 },
    ],
    sky: { color: '#ffffff', power: 0.3 },
    layers: [
      { id: 'full' },
      { id: 'open', without: ['devices'] },
      { id: 'empty', without: ['devices', 'letters'] },
    ],
  }
}

const turned = ([x, y, z]: V3, degrees: number): V3 => {
  const a = (degrees * Math.PI) / 180
  return [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)]
}
/** The revolving stage of the third set: a round floor with four quarters, open to the outside. Three are rooms. */
export const REVOLVE = { r: 7.4, h: 0.36, rooms: 4 }
interface Room {
  floor: string
  /** The floor. Walls are plaster. */
  made: MadeOf
  left: string
  right: string
  things: (Letter | Prop)[]
  devices: Device[]
  lamps: Lamp[]
}
/** Every room is described as if it faced the viewer. */
export const rooms: Room[] = (() => {
  const y = REVOLVE.h
  const { letters, seats } = word('STILLS', { y, z: 4.5, color: '#eee5d5', id: 's' })
  const lamp = (id: string, at: V3, to: V3, power: number, cone: number, color = '#ffffff', size = 0.7): Lamp => ({
    id,
    at,
    to,
    size,
    cone,
    power,
    color,
  })
  return [
    // Oak and sage limewash. The sun comes in through a window.
    {
      floor: '#b07a4a',
      made: 'wood',
      left: '#82967f',
      right: '#8fa28a',
      things: [
        ...letters,
        // Panes far in front of the lamp, so that a window falls on the walls.
        {
          kind: 'window',
          id: 'panes',
          size: [2.5, 3.1, 0.05],
          at: [-5.1, 5.4, 9.3],
          yaw: -46,
          pitch: -24,
          color: '#111111',
          unseen: true,
          lamp: 'sun-0',
        },
      ],
      devices: seats.map((s, i) => ({
        id: `s${i}`,
        device: 'android-round',
        aspect: PHONE,
        ...s,
        z: s.z + 0.1,
        tone: '#d9e0c8',
      })),
      lamps: [
        lamp('sun-0', [-12, 11, 16], [1.8, 2.6, 2.6], 2, 24, '#ffe2b8', 0.16),
        lamp('fill-0', [5, 6, 13], [0, 1.5, 3], 0.3, 40, '#eef0ff', 4),
      ],
    },
    // Marble before burnt clay.
    {
      floor: '#e2ddd3',
      made: 'marble',
      left: '#94432c',
      right: '#a34d33',
      things: [
        { kind: 'box', id: 'cube', size: [1.5, 0.62, 1.5], at: [-2.95, y, 3.7], yaw: 24, color: '#5b3825', made: 'wood' },
      ],
      devices: [
        {
          id: 'flat-0',
          device: 'android-square',
          aspect: PHONE,
          x: -1.45,
          y,
          z: 3.9,
          yaw: 24,
          pitch: 90,
          tone: '#cfe0c9',
        },
        {
          id: 'flat-1',
          device: 'android-round',
          aspect: PHONE,
          x: 0.05,
          y,
          z: 4.35,
          yaw: 24,
          pitch: 90,
          tone: '#f3efe2',
        },
        {
          id: 'flat-2',
          device: 'android-square',
          aspect: PHONE,
          x: 1.55,
          y,
          z: 4.8,
          yaw: 24,
          pitch: 90,
          tone: '#24493a',
        },
      ],
      lamps: [
        lamp('key-1', [-6, 10, 10], [0, 0.4, 4], 1.1, 30, '#fff0da'),
        lamp('fill-1', [6, 7, 12], [0, 1.5, 3], 0.2, 40, '#ffe9df', 4),
      ],
    },
    // A folding phone on dark stone. Its shadow is followed twice, and the page goes from one to the other as it opens.
    {
      floor: '#343a4c',
      made: 'stone',
      left: '#3b4763',
      right: '#465374',
      things: [
        { kind: 'box', id: 'slab', size: [3.7, 0.42, 1.9], at: [0, y, 4.5], color: '#8a8b8d', made: 'stone' },
        { kind: 'leaves', id: 'branch', size: [5, 4, 0], at: [-3.4, 6, 8.2], color: '#111111', unseen: true, lamp: 'key-2' },
      ],
      devices: [0, 180].map((fold) => ({
        id: fold ? 'fold-flat' : 'fold-shut',
        device: 'android-fold',
        aspect: 1248 / 1972,
        x: 0,
        y: y + 0.42,
        z: 4.6,
        yaw: 0,
        pitch: 0,
        fold,
        tone: '#f3efe2',
      })),
      lamps: [
        lamp('key-2', [-6.5, 9.5, 11], [0, 1.6, 3], 1.5, 32, '#ffe6c6', 0.16),
        lamp('fill-2', [6, 5, 12], [0, 1.5, 3], 0.22, 40, '#cfdcff', 4),
      ],
    },
    // Never turned to the viewer.
    { floor: '#b07a4a', made: 'wood', left: '#3b4763', right: '#82967f', things: [], devices: [], lamps: [] },
  ]
})()

/** Stills: a stage that turns from room to room. */
function stills(): StageSet {
  const things: (Letter | Prop)[] = []
  const devices: Device[] = []
  const lamps: Lamp[] = [
    { id: 'hall', at: [-7, 14, 15], to: [0, 0, 6], size: 5, cone: 50, power: 0.5, color: '#fff4e4' },
    { id: 'halo', at: [0, 10, -12], to: [0, 4, -18], size: 5, cone: 62, power: 0.6, color: '#fff4e4' },
  ]
  rooms.forEach((room, i) => {
    const turn = i * 90
    const move = <T extends Place>(o: T): T => {
      const [x, y, z] = turned([o.x ?? 0, o.y ?? 0, o.z ?? 0], turn)
      return { ...o, x, y, z, yaw: (o.yaw ?? 0) + turn }
    }
    const wall = (id: string, side: 1 | -1, color: string): Prop => {
      // Along the edge of the quarter, just inside it.
      const long = REVOLVE.r - 0.25
      const a = side * 45
      const [x, , z] = turned([-side * 0.08, 0, long / 2 + 0.12], a)
      return {
        kind: 'box',
        id: `${id}-${i}`,
        size: [0.14, 5.6, long],
        at: turned([x, REVOLVE.h, z], turn),
        yaw: a + turn,
        color,
      }
    }
    things.push(
      {
        kind: 'sector',
        id: `floor-${i}`,
        size: [REVOLVE.r, REVOLVE.h, REVOLVE.r],
        at: [0, 0, 0],
        yaw: turn,
        color: room.floor,
        made: room.made,
      },
      wall('left', -1, room.left),
      wall('right', 1, room.right),
      ...room.things.map((t) =>
        t.kind === 'letter' ? move(t) : { ...t, at: turned(t.at, turn), yaw: (t.yaw ?? 0) + turn },
      ),
    )
    devices.push(...room.devices.map(move))
    lamps.push(...room.lamps.map((l) => ({ ...l, at: turned(l.at, turn), to: turned(l.to, turn) })))
  })
  return {
    id: 'stills',
    ground: { ...cyc, floor: '#20242e', wall: '#20242e', made: 'plaster', back: -18, bend: 7 },
    things,
    devices,
    lamps,
    sky: { color: '#fff1e2', power: 0.3 },
    // Two that are never seen together: without the phone that has yet to arrive, and with the folding one open.
    layers: [
      { id: 'full', without: ['fold-flat'] },
      { id: 'open', without: ['s0', 'fold-shut'] },
    ],
    pixels: { ground: 1024, things: 4096 },
    view: { from: [0, 3.6, 21], to: [0, 2.3, 3] },
  }
}

/** Where the film camera and the screens stand in the fourth set. */
export const CREW = { rail: 4.4, monitor: { x: -3.5, y: 0.95, z: 6.1, yaw: 16, scale: 0.4 }, stage: 0.5 }

/** Film: a dark theatre with its crew in front. */
function film(): StageSet {
  const y = CREW.stage
  const { letters, seats } = word('FILM', { y, z: 0, color: '#eadfcd', id: 'f' })
  const velvet = '#7d1f22'
  const steel = '#a5a29c'
  return {
    id: 'film',
    ground: { ...cyc, floor: '#3c2219', wall: '#4a1517', made: ['wood', 'plaster'], back: -8, bend: 4 },
    things: [
      ...letters,
      { kind: 'box', id: 'stage', size: [7, y, 2.6], at: [0, 0, -0.2], color: '#6b3f27', made: 'wood' },
      { kind: 'box', id: 'step', size: [7.8, y / 2, 3.6], at: [0, 0, -0.1], color: '#59331f', made: 'wood' },
      { kind: 'curtain', id: 'cloth', size: [13, 9, 0.9], at: [0, 0, -2.9], color: velvet, made: 'cloth' },
      {
        kind: 'box',
        id: 'case',
        size: [1.9, CREW.monitor.y, 0.95],
        at: [CREW.monitor.x, 0, CREW.monitor.z],
        yaw: CREW.monitor.yaw,
        color: '#262220',
        made: 'stone',
      },
      { kind: 'curtain', id: 'drape-a', size: [4.6, 9, 0.8], at: [-7, 0, 1.2], color: velvet, made: 'cloth' },
      { kind: 'curtain', id: 'drape-b', size: [4.6, 9, 0.8], at: [7, 0, 1.2], color: velvet, made: 'cloth' },
      { kind: 'box', id: 'rail-a', size: [9, 0.09, 0.1], at: [0.9, 0.08, CREW.rail - 0.42], color: steel },
      { kind: 'box', id: 'rail-b', size: [9, 0.09, 0.1], at: [0.9, 0.08, CREW.rail + 0.42], color: steel },
      ...Array.from(
        { length: 10 },
        (_, i): Prop => ({
          kind: 'box',
          id: `tie-${i}`,
          size: [0.16, 0.08, 1.15],
          at: [-3.3 + i * 0.93, 0, CREW.rail],
          color: '#2c1a12',
          made: 'wood',
        }),
      ),
    ],
    devices: [
      ...seats.map(
        (s, i): Device => ({
          id: `i${i}`,
          device: 'android-round',
          aspect: PHONE,
          ...s,
          z: s.z + 0.1,
          tone: '#d9e0c8',
        }),
      ),
      { id: 'mon', device: 'monitor', aspect: 16 / 9, ...CREW.monitor, tone: '#7e2a2c' },
    ],
    lamps: [
      { id: 'key', at: [3.5, 11, 6.5], to: [0, 1.4, 0], size: 0.6, cone: 24, power: 1.7, color: '#ffe0bd' },
      { id: 'rim-a', at: [-6.4, 7, -4.4], to: [0, 1.4, 0], size: [0.6, 4], power: 0.9, color: '#ffb489' },
      { id: 'halo', at: [0, 1.4, -4.4], to: [0, 4, -8], size: 2, cone: 66, power: 0.35, color: '#ffc7a6' },
      { id: 'floor', at: [-4, 9, 9], to: [0.5, 0, 5], size: 2, cone: 34, power: 0.5, color: '#ffd9c0' },
      { id: 'drapes', at: [0, 9, 11], to: [0, 4, 0], size: 5, cone: 50, power: 0.22, color: '#ffc9b0' },
    ],
    sky: { color: '#ffc4ae', power: 0.05 },
    layers: [{ id: 'full' }, { id: 'open', without: ['i0'] }],
    view: { from: [1.4, 2.6, 15.5], to: [0, 1.9, 0] },
  }
}

/** Light: a dark room whose lamps the page turns on one by one. */
function light(): StageSet {
  const { letters, seats } = word('LIGHT', { color: '#d2cbc0', id: 'l' })
  const s = seats[0]!
  return {
    id: 'light',
    ground: { ...cyc, floor: '#3b393a', wall: '#403d3f', made: ['concrete', 'plaster'], back: -7.5, bend: 4 },
    things: [
      ...letters,
    ],
    devices: [{ id: 'i0', device: 'android-round', aspect: PHONE, ...s, z: s.z + 0.1, tone: '#d9e0c8' }],
    lamps: [
      { id: 'screen', at: [s.x, 1.1, 0.26], to: [s.x, 0.9, 4], size: [0.95, 2], power: 0.05, color: '#fff2cf' },
      { id: 'spill', at: [s.x, 1.3, 3], to: [s.x, 0.4, 0], size: 1.2, cone: 60, power: 0.09, color: '#fff2cf' },
      { id: 'left', at: [-6.4, 3.4, -1.6], to: [0, 1.1, 0.1], size: [0.4, 4.4], power: 1.4, color: '#ffae78' },
      { id: 'right', at: [6.4, 3.4, -1.9], to: [0, 1.1, 0.1], size: [0.4, 4.4], power: 1.2, color: '#9db9ff' },
      { id: 'key', at: [-4.5, 9, 8], to: [0, 1, 0], size: 1, cone: 40, power: 1.05, color: '#fff0dc' },
      { id: 'halo', at: [0, 7, -1], to: [0, 3, -7.5], size: 3, cone: 58, power: 1.1, color: '#fff2e2' },
    ],
    sky: { color: '#ffffff', power: 0 },
    layers: [
      { id: 'glow', lamps: ['screen', 'spill'], sky: 0.002 },
      { id: 'left', lamps: ['left'], sky: 0 },
      { id: 'right', lamps: ['right'], sky: 0 },
      { id: 'key', lamps: ['key', 'halo'], sky: 0.1 },
    ],
    view: { from: [0.6, 2, 13], to: [0, 1.3, 0] },
  }
}

/** The desk where an agent works: pale oak before a pale wall, in a morning sun through leaves. */
function desk(): StageSet {
  const lime = '#d9d2c7'
  return {
    id: 'desk',
    ground: { ...cyc, floor: lime, wall: lime, made: 'plaster', back: -9, bend: 5 },
    things: [
      { kind: 'box', id: 'table', size: [10.4, 0.55, 5.2], at: [0.2, 0, 0], color: '#c39a6c', made: 'wood' },
      { kind: 'cup', id: 'cup', size: [0.66, 0.62, 0.66], at: [3.15, 0.55, 0.35], color: '#e4ddd0' },
      { kind: 'leaves', id: 'branch', size: [6, 4.6, 0], at: [4.7, 6.4, 3.4], color: '#111111', unseen: true, lamp: 'key' },
    ],
    devices: [
      { id: 'lap', device: 'laptop-dark', aspect: 1.6, x: 0, y: 0.55, z: -0.75, pitch: 20, tone: '#15161b' },
      {
        id: 'lead',
        device: 'android-round',
        aspect: PHONE,
        x: -2.95,
        y: 0.55,
        z: 0.6,
        yaw: 16,
        pitch: 7,
        tone: '#d9e0c8',
      },
    ],
    lamps: [
      { id: 'key', at: [8, 10, 8], to: [0, 1, 0], size: 0.17, cone: 42, power: 1.15, color: '#fff1e0' },
      { id: 'fill', at: [-9, 5, 10], to: [0, 1.5, 0], size: [8, 8], power: 0.12, color: '#e6ecff' },
      { id: 'halo', at: [0, 8, -2], to: [0, 4, -9], size: 4, cone: 60, power: 0.55, color: '#fff6ec' },
    ],
    sky: { color: '#eef1f6', power: 0.24 },
    layers: [{ id: 'full' }, { id: 'open', without: ['lead'] }],
    view: { from: [0, 3.2, 15], to: [0, 1.8, 0] },
  }
}

export const sets: StageSet[] = [ship(false), ship(true), kits(), stills(), film(), light(), desk()]
