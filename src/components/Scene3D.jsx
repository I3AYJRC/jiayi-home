import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import {
  FURNITURE_TYPES,
  GRID_COLS,
  GRID_ROWS,
  GRID_CELL_METERS,
  itemCategoryColor
} from '../lib/house'

const UNIT = GRID_CELL_METERS
const HOUSE_W = GRID_COLS * UNIT
const HOUSE_D = GRID_ROWS * UNIT
const HALF_W = HOUSE_W / 2
const HALF_D = HOUSE_D / 2
const WALL_HEIGHT = 1.22
const WALL_THICKNESS = 0.07

const FURNITURE_HEIGHTS = {
  sofa: 0.84,
  coffee_table: 0.53,
  tv_cabinet: 1.18,
  shoe_cabinet: 0.92,
  fridge: 1.72,
  cabinet: 0.9,
  dining_table: 0.82,
  chair: 0.95,
  bed: 0.72,
  single_bed: 0.72,
  wardrobe: 1.86,
  nightstand: 0.58,
  washing_machine: 0.88,
  bath_cabinet: 0.85,
  desk: 0.83,
  bookcase: 1.36,
  storage_cabinet: 1.45,
  medicine_box: 0.6
}

function ux(gridX) {
  return gridX * UNIT - HALF_W
}

function uz(gridY) {
  return gridY * UNIT - HALF_D
}

function shade(hex, percent) {
  const value = String(hex || '#C7A883').replace('#', '')
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value.padEnd(6, '0').slice(0, 6)
  const num = Number.parseInt(full, 16)
  const amount = percent < 0 ? 0 : 255
  const factor = Math.abs(percent)
  const r = Math.round(((num >> 16) & 255) * (1 - factor) + amount * factor)
  const g = Math.round(((num >> 8) & 255) * (1 - factor) + amount * factor)
  const b = Math.round((num & 255) * (1 - factor) + amount * factor)
  return `rgb(${r}, ${g}, ${b})`
}

function Block({ args, position, color, roughness = 0.82, metalness = 0 }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={args} />
      <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
    </mesh>
  )
}

function Legs({ w, d, height, color, inset = 0.1, thickness = 0.08 }) {
  const positions = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ]
  return (
    <>
      {positions.map(([sx, sz]) => (
        <Block
          key={`${sx}-${sz}`}
          args={[thickness, height, thickness]}
          position={[sx * (w / 2 - inset), height / 2, sz * (d / 2 - inset)]}
          color={color}
        />
      ))}
    </>
  )
}

function FurnitureShape({ type, w, d, color }) {
  const light = shade(color, 0.24)
  const lighter = shade(color, 0.46)
  const dark = shade(color, -0.22)
  const cream = '#FFF6E6'
  const darkWood = '#5D4635'

  switch (type) {
    case 'sofa':
      return (
        <>
          <Block args={[w, 0.34, d]} position={[0, 0.17, 0]} color={color} />
          <Block args={[w * 0.98, 0.18, d * 0.92]} position={[0, 0.42, 0.03]} color={light} />
          <Block args={[w, 0.55, 0.22]} position={[0, 0.63, -d / 2 + 0.11]} color={light} />
          <Block args={[0.22, 0.34, d]} position={[-w / 2 + 0.11, 0.5, 0]} color={light} />
          <Block args={[0.22, 0.34, d]} position={[w / 2 - 0.11, 0.5, 0]} color={light} />
          <Block args={[w * 0.34, 0.08, d * 0.74]} position={[-w * 0.23, 0.52, 0.04]} color={lighter} />
          <Block args={[w * 0.34, 0.08, d * 0.74]} position={[w * 0.23, 0.52, 0.04]} color={lighter} />
        </>
      )
    case 'coffee_table':
      return (
        <>
          <Block args={[w, 0.07, d]} position={[0, 0.46, 0]} color={color} />
          <Legs w={w} d={d} height={0.44} color={dark} inset={0.08} thickness={0.06} />
          <Block args={[w * 0.28, 0.025, d * 0.34]} position={[w * 0.2, 0.505, -d * 0.12]} color="#E8D9BC" />
        </>
      )
    case 'tv_cabinet':
      return (
        <>
          <Block args={[w, 0.42, d]} position={[0, 0.21, 0]} color={color} />
          <Block args={[w * 0.85, 0.02, d * 0.86]} position={[0, 0.43, 0]} color={light} />
          <Block args={[w * 0.72, 0.5, 0.055]} position={[0, 0.85, -d / 2 + 0.04]} color="#27312E" roughness={0.35} metalness={0.15} />
          <Block args={[w * 0.34, 0.05, 0.16]} position={[0, 0.54, -d / 2 + 0.04]} color={darkWood} />
          <Block args={[w * 0.08, 0.025, 0.04]} position={[0, 0.86, -d / 2 + 0.075]} color="#6B8A82" />
        </>
      )
    case 'shoe_cabinet':
      return (
        <>
          <Block args={[w, 0.82, d]} position={[0, 0.41, 0]} color={color} />
          <Block args={[w * 0.98, 0.035, d * 0.96]} position={[0, 0.84, 0]} color={light} />
          <Block args={[w * 0.44, 0.5, 0.02]} position={[-w * 0.23, 0.42, d / 2 + 0.012]} color={dark} />
          <Block args={[w * 0.44, 0.5, 0.02]} position={[w * 0.23, 0.42, d / 2 + 0.012]} color={dark} />
          <Block args={[0.035, 0.035, 0.055]} position={[-w * 0.08, 0.55, d / 2 + 0.025]} color={cream} />
          <Block args={[0.035, 0.035, 0.055]} position={[w * 0.08, 0.55, d / 2 + 0.025]} color={cream} />
        </>
      )
    case 'fridge':
      return (
        <>
          <Block args={[w, 0.82, d]} position={[0, 0.41, 0]} color={color} />
          <Block args={[w, 0.86, d]} position={[0, 1.26, 0]} color="#E8ECEA" />
          <Block args={[w * 0.94, 0.02, 0.04]} position={[0, 0.84, d / 2 + 0.02]} color="#B9C4C0" />
          <Block args={[0.035, 0.26, 0.04]} position={[w * 0.37, 1.1, d / 2 + 0.04]} color="#9DA9A4" />
          <Block args={[0.035, 0.2, 0.04]} position={[w * 0.37, 0.58, d / 2 + 0.04]} color="#9DA9A4" />
        </>
      )
    case 'cabinet':
      return (
        <>
          <Block args={[w, 0.8, d]} position={[0, 0.4, 0]} color={color} />
          <Block args={[w + 0.05, 0.06, d + 0.05]} position={[0, 0.83, 0]} color="#EEE5D4" />
          <Block args={[w * 0.4, 0.44, 0.02]} position={[-w * 0.22, 0.4, d / 2 + 0.012]} color={dark} />
          <Block args={[w * 0.4, 0.44, 0.02]} position={[w * 0.22, 0.4, d / 2 + 0.012]} color={dark} />
          <Block args={[0.035, 0.04, 0.055]} position={[0, 0.5, d / 2 + 0.03]} color={cream} />
        </>
      )
    case 'dining_table':
      return (
        <>
          <Block args={[w, 0.08, d]} position={[0, 0.78, 0]} color={color} />
          <Legs w={w} d={d} height={0.74} color={dark} inset={0.16} thickness={0.1} />
          <Block args={[w * 0.28, 0.02, d * 0.28]} position={[-w * 0.2, 0.835, 0]} color="#EEE5D4" />
          <Block args={[w * 0.28, 0.02, d * 0.28]} position={[w * 0.2, 0.835, 0]} color="#EEE5D4" />
        </>
      )
    case 'chair':
      return (
        <>
          <Block args={[w * 0.78, 0.06, d * 0.78]} position={[0, 0.45, 0]} color={color} />
          <Block args={[w * 0.78, 0.46, 0.06]} position={[0, 0.7, -d * 0.36]} color={dark} />
          <Legs w={w * 0.7} d={d * 0.7} height={0.43} color={darkWood} inset={0.06} thickness={0.055} />
        </>
      )
    case 'bed':
    case 'single_bed': {
      const pillowCount = type === 'bed' ? 2 : 1
      const pillowWidth = type === 'bed' ? w * 0.34 : w * 0.62
      return (
        <>
          <Block args={[w, 0.32, d]} position={[0, 0.16, 0]} color={dark} />
          <Block args={[w * 0.96, 0.2, d * 0.97]} position={[0, 0.42, 0]} color="#F1E7D6" />
          {Array.from({ length: pillowCount }).map((_, index) => (
            <Block
              key={`pillow-${index}`}
              args={[pillowWidth, 0.12, d * 0.2]}
              position={[
                pillowCount === 2 ? (index === 0 ? -w * 0.21 : w * 0.21) : 0,
                0.59,
                -d / 2 + d * 0.21
              ]}
              color="#FFF9EF"
            />
          ))}
          <Block
            args={[w * 0.94, 0.06, d * 0.52]}
            position={[0, 0.54, d * 0.16]}
            color={light}
          />
          <Block args={[w * 0.08, 0.08, d * 0.05]} position={[0, 0.6, d * 0.18]} color={lighter} />
        </>
      )
    }
    case 'wardrobe':
      return (
        <>
          <Block args={[w, 1.86, d]} position={[0, 0.93, 0]} color={color} />
          <Block args={[w * 0.46, 1.7, 0.02]} position={[-w * 0.235, 0.93, d / 2 + 0.012]} color={light} />
          <Block args={[w * 0.46, 1.7, 0.02]} position={[w * 0.235, 0.93, d / 2 + 0.012]} color={light} />
          <Block args={[0.035, 0.22, 0.045]} position={[-0.08, 0.95, d / 2 + 0.03]} color={cream} />
          <Block args={[0.035, 0.22, 0.045]} position={[0.08, 0.95, d / 2 + 0.03]} color={cream} />
        </>
      )
    case 'nightstand':
      return (
        <>
          <Block args={[w, 0.52, d]} position={[0, 0.26, 0]} color={color} />
          <Block args={[w * 0.98, 0.035, d * 0.98]} position={[0, 0.54, 0]} color={light} />
          <Block args={[w * 0.72, 0.16, 0.02]} position={[0, 0.35, d / 2 + 0.012]} color={light} />
          <Block args={[0.07, 0.035, 0.035]} position={[0, 0.35, d / 2 + 0.03]} color={darkWood} />
        </>
      )
    case 'washing_machine':
      return (
        <>
          <Block args={[w, 0.86, d]} position={[0, 0.43, 0]} color={color} />
          <mesh position={[0, 0.47, d / 2 + 0.025]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[w * 0.27, w * 0.27, 0.035, 28]} />
            <meshStandardMaterial color="#B5C2BF" roughness={0.4} metalness={0.1} />
          </mesh>
          <mesh position={[0, 0.47, d / 2 + 0.048]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[w * 0.19, w * 0.19, 0.02, 28]} />
            <meshStandardMaterial color="#4F7771" roughness={0.25} />
          </mesh>
          <Block args={[w * 0.22, 0.03, 0.025]} position={[w * 0.28, 0.79, d / 2 + 0.02]} color="#93A29E" />
        </>
      )
    case 'bath_cabinet':
      return (
        <>
          <Block args={[w, 0.78, d]} position={[0, 0.39, 0]} color="#C3D3CE" />
          <Block args={[w + 0.04, 0.06, d + 0.04]} position={[0, 0.8, 0]} color="#EEF3EE" />
          <mesh position={[0, 0.87, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[w * 0.28, w * 0.28, 0.07, 28]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.35} />
          </mesh>
          <Block args={[0.035, 0.12, 0.035]} position={[0, 0.93, -d * 0.18]} color="#A6B5B0" />
          <Block args={[w * 0.3, 0.03, 0.03]} position={[0, 0.94, -d * 0.15]} color="#A6B5B0" />
        </>
      )
    case 'desk':
      return (
        <>
          <Block args={[w, 0.075, d]} position={[0, 0.77, 0]} color={color} />
          <Legs w={w} d={d} height={0.74} color={dark} inset={0.12} thickness={0.075} />
          <Block args={[w * 0.3, 0.025, d * 0.5]} position={[-w * 0.22, 0.82, 0]} color="#E9DCC6" />
          <Block args={[w * 0.36, 0.32, 0.04]} position={[w * 0.18, 0.99, -d * 0.2]} color="#3B4A45" roughness={0.5} />
          <Block args={[w * 0.32, 0.22, 0.015]} position={[w * 0.18, 0.99, -d * 0.17]} color="#A9BDB6" roughness={0.25} />
          <Block args={[w * 0.1, 0.04, d * 0.16]} position={[w * 0.18, 0.83, 0.06]} color="#B7A99A" />
        </>
      )
    case 'bookcase':
      return (
        <>
          <Block args={[w, 1.36, d]} position={[0, 0.68, 0]} color={color} />
          {[0.32, 0.66, 1.0].map((height) => (
            <Block key={height} args={[w * 0.82, 0.025, 0.025]} position={[0, height, d / 2 + 0.02]} color={light} />
          ))}
          <Block args={[0.07, 0.24, 0.05]} position={[-w * 0.27, 0.48, d / 2 + 0.045]} color="#D7B18B" />
          <Block args={[0.08, 0.28, 0.05]} position={[-w * 0.18, 0.46, d / 2 + 0.045]} color="#7A998A" />
          <Block args={[0.07, 0.2, 0.05]} position={[w * 0.2, 0.45, d / 2 + 0.045]} color="#C78C83" />
        </>
      )
    case 'storage_cabinet':
      return (
        <>
          <Block args={[w, 1.45, d]} position={[0, 0.725, 0]} color={color} />
          <Block args={[w * 0.94, 0.04, 0.025]} position={[0, 0.73, d / 2 + 0.015]} color={light} />
          <Block args={[w * 0.42, 1.28, 0.02]} position={[-w * 0.24, 0.73, d / 2 + 0.018]} color={light} />
          <Block args={[w * 0.42, 1.28, 0.02]} position={[w * 0.24, 0.73, d / 2 + 0.018]} color={light} />
          <Block args={[0.035, 0.18, 0.045]} position={[-0.08, 0.85, d / 2 + 0.04]} color={cream} />
          <Block args={[0.035, 0.18, 0.045]} position={[0.08, 0.85, d / 2 + 0.04]} color={cream} />
        </>
      )
    case 'medicine_box':
      return (
        <>
          <Block args={[w, 0.5, d]} position={[0, 0.27, 0]} color={color} />
          <Block args={[w * 0.98, 0.035, d * 0.96]} position={[0, 0.53, 0]} color="#F1EDE5" />
          <Block args={[w * 0.26, 0.11, 0.018]} position={[0, 0.32, d / 2 + 0.018]} color="#D4827B" />
          <Block args={[0.08, 0.25, 0.018]} position={[0, 0.32, d / 2 + 0.026]} color="#D4827B" />
        </>
      )
    default:
      return <Block args={[w, 0.6, d]} position={[0, 0.3, 0]} color={color} />
  }
}

function buildWalls(rooms) {
  const segments = new Map()
  const add = (key, data) => {
    if (!segments.has(key)) segments.set(key, data)
  }
  for (const room of rooms) {
    const x0 = ux(room.x)
    const x1 = ux(room.x + room.w)
    const z0 = uz(room.y)
    const z1 = uz(room.y + room.h)
    const keyH = (z, xa, xb) => `H:${z.toFixed(3)}:${xa.toFixed(3)}:${xb.toFixed(3)}`
    const keyV = (x, za, zb) => `V:${x.toFixed(3)}:${za.toFixed(3)}:${zb.toFixed(3)}`
    add(keyH(z0, x0, x1), { orientation: 'h', a: x0, b: x1, c: z0, roomId: room.id })
    add(keyH(z1, x0, x1), { orientation: 'h', a: x0, b: x1, c: z1, roomId: room.id })
    add(keyV(x0, z0, z1), { orientation: 'v', a: z0, b: z1, c: x0, roomId: room.id })
    add(keyV(x1, z0, z1), { orientation: 'v', a: z0, b: z1, c: x1, roomId: room.id })
  }
  return [...segments.values()]
}

function RoomLabel({ room }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 160
    const context = canvas.getContext('2d')
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.beginPath()
    context.roundRect(8, 14, 496, 132, 66)
    context.fillStyle = 'rgba(255, 253, 248, 0.92)'
    context.fill()
    context.strokeStyle = 'rgba(75, 103, 91, 0.16)'
    context.lineWidth = 4
    context.stroke()
    const fontSize = Math.min(74, Math.floor(430 / Math.max(room.name.length, 1)))
    context.font = `700 ${fontSize}px "Microsoft YaHei UI", "Microsoft YaHei", sans-serif`
    context.fillStyle = '#40594f'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(room.name, 256, 84)
    const canvasTexture = new THREE.CanvasTexture(canvas)
    canvasTexture.colorSpace = THREE.SRGBColorSpace
    canvasTexture.minFilter = THREE.LinearFilter
    canvasTexture.magFilter = THREE.LinearFilter
    return canvasTexture
  }, [room.name])

  useEffect(() => () => texture.dispose(), [texture])

  return (
    <sprite
      position={[ux(room.x + room.w / 2), 0.58, uz(room.y + room.h / 2)]}
      scale={[1.35, 0.43, 1]}
      renderOrder={10}
      raycast={() => null}
    >
      <spriteMaterial
        map={texture}
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        opacity={0.96}
      />
    </sprite>
  )
}

function RoomFloor({ room, onSelect, interactive }) {
  const cx = ux(room.x + room.w / 2)
  const cz = uz(room.y + room.h / 2)
  return (
    <>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[cx, 0.006, cz]}
        receiveShadow
        onClick={(event) => {
          if (!interactive) return
          event.stopPropagation()
          onSelect?.(room)
        }}
      >
        <planeGeometry args={[room.w * UNIT - 0.02, room.h * UNIT - 0.02]} />
        <meshStandardMaterial color={room.color || '#F1DCC2'} roughness={0.95} />
      </mesh>
      <RoomLabel room={room} />
    </>
  )
}

function FurnitureModel({ piece, room, onSelect, interactive }) {
  const [hovered, setHovered] = useState(false)
  const def = FURNITURE_TYPES[piece.type] || FURNITURE_TYPES.storage_cabinet
  const color = piece.color || def.color
  const w = piece.w * UNIT
  const d = piece.h * UNIT
  const height = FURNITURE_HEIGHTS[piece.type] || 0.8
  const cx = ux(room.x + piece.x + piece.w / 2)
  const cz = uz(room.y + piece.y + piece.h / 2)

  return (
    <group
      position={[cx, 0, cz]}
      onClick={(event) => {
        if (!interactive) return
        event.stopPropagation()
        onSelect?.(piece)
      }}
      onPointerOver={(event) => {
        if (!interactive) return
        event.stopPropagation()
        setHovered(true)
      }}
      onPointerOut={() => setHovered(false)}
    >
      <FurnitureShape type={piece.type} w={w} d={d} color={color} />
      {interactive && hovered ? (
        <Html
          position={[0, height + 0.28, 0]}
          center
          style={{ pointerEvents: 'none' }}
          zIndexRange={[15, 0]}
        >
          <span className="scene-furniture-label">{piece.name}</span>
        </Html>
      ) : null}
    </group>
  )
}

function ItemMarker({ marker, selected, highlighted, dimmed, onSelect, showLabel }) {
  const [hovered, setHovered] = useState(false)
  const color = itemCategoryColor(marker.item.category)
  const show = showLabel && (selected || hovered)
  const size = selected ? 1.25 : highlighted ? 1.1 : 1

  return (
    <group
      position={[marker.x, marker.y, marker.z]}
      onClick={(event) => {
        event.stopPropagation()
        onSelect?.(marker.item)
      }}
      onPointerOver={(event) => {
        event.stopPropagation()
        setHovered(true)
      }}
      onPointerOut={() => setHovered(false)}
    >
      <mesh scale={size}>
        <sphereGeometry args={[0.11, 18, 18]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={selected || highlighted ? 0.8 : 0.35}
          roughness={0.32}
          transparent={dimmed}
          opacity={dimmed ? 0.28 : 1}
        />
      </mesh>
      {selected ? (
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.09, 0]}>
          <torusGeometry args={[0.18, 0.018, 8, 28]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} transparent opacity={0.9} />
        </mesh>
      ) : null}
      <mesh position={[0, -0.34, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.52, 8]} />
        <meshStandardMaterial color={color} transparent opacity={dimmed ? 0.16 : 0.5} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.24, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {show ? (
        <Html position={[0, 0.42, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[25, 0]}>
          <div className={selected ? 'scene-item-label selected' : 'scene-item-label'}>
            <strong>{marker.item.name}</strong>
            <span>{marker.room.name}{marker.piece ? ` · ${marker.piece.name}` : ''}</span>
          </div>
        </Html>
      ) : null}
    </group>
  )
}

function CameraRig({ target, position, nonce, controlsRef }) {
  const { camera } = useThree()
  const targetRef = useRef(target)
  const positionRef = useRef(position)
  const lastNonce = useRef(null)
  const animation = useRef({
    active: false,
    progress: 0,
    fromPosition: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    toPosition: new THREE.Vector3(),
    toTarget: new THREE.Vector3()
  })

  targetRef.current = target
  positionRef.current = position

  useEffect(() => {
    if (lastNonce.current === nonce) return
    lastNonce.current = nonce
    if (!targetRef.current || !positionRef.current || !controlsRef.current) return
    const animationState = animation.current
    animationState.fromPosition.copy(camera.position)
    animationState.fromTarget.copy(controlsRef.current.target)
    animationState.toPosition.set(positionRef.current[0], positionRef.current[1], positionRef.current[2])
    animationState.toTarget.set(targetRef.current[0], targetRef.current[1], targetRef.current[2])
    animationState.progress = 0
    animationState.active = true
  }, [nonce, camera, controlsRef])

  useFrame((_state, delta) => {
    const animationState = animation.current
    if (!animationState.active || !controlsRef.current) return
    animationState.progress = Math.min(1, animationState.progress + delta / 0.8)
    const eased = 1 - Math.pow(1 - animationState.progress, 3)
    camera.position.lerpVectors(animationState.fromPosition, animationState.toPosition, eased)
    controlsRef.current.target.lerpVectors(animationState.fromTarget, animationState.toTarget, eased)
    controlsRef.current.update()
    if (animationState.progress >= 1) animationState.active = false
  })

  return null
}

function HouseScene({ rooms, furniture, itemMarkers, focusPoint, nonce, selectedItemId, highlightIds, onSelectItem, onSelectRoom, onSelectFurniture, showLabels, interactive }) {
  const controlsRef = useRef(null)
  const roomMap = useMemo(() => new Map(rooms.map((room) => [room.id, room])), [rooms])
  const walls = useMemo(() => buildWalls(rooms), [rooms])
  const highlightSet = useMemo(() => new Set(highlightIds || []), [highlightIds])
  const hasHighlights = highlightSet.size > 0

  return (
    <>
      <ambientLight intensity={1.12} />
      <hemisphereLight args={['#fff8e9', '#d9c9ae', 0.65]} />
      <directionalLight
        position={[8, 16, 10]}
        intensity={2.1}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-near={1}
        shadow-camera-far={35}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-8, 6, -8]} intensity={0.5} color="#ffe7c9" />

      {rooms.length ? (
        <>
          <mesh position={[0, -0.075, 0]} receiveShadow>
            <boxGeometry args={[HOUSE_W + 0.55, 0.15, HOUSE_D + 0.55]} />
            <meshStandardMaterial color="#D8C8AF" roughness={1} />
          </mesh>
          <mesh position={[0, -0.18, 0]} receiveShadow>
            <boxGeometry args={[HOUSE_W + 1.2, 0.12, HOUSE_D + 1.2]} />
            <meshStandardMaterial color="#E9DDC8" roughness={1} />
          </mesh>
        </>
      ) : null}

      {rooms.map((room) => (
        <RoomFloor
          key={room.id}
          room={room}
          onSelect={onSelectRoom}
          interactive={interactive}
        />
      ))}

      {walls.map((wall) => {
        const length = wall.b - wall.a
        return (
          <mesh
            key={`${wall.orientation}-${wall.c}-${wall.a}`}
            position={
              wall.orientation === 'h'
                ? [(wall.a + wall.b) / 2, WALL_HEIGHT / 2, wall.c]
                : [wall.c, WALL_HEIGHT / 2, (wall.a + wall.b) / 2]
            }
            castShadow
            receiveShadow
          >
            <boxGeometry
              args={
                wall.orientation === 'h'
                  ? [length, WALL_HEIGHT, WALL_THICKNESS]
                  : [WALL_THICKNESS, WALL_HEIGHT, length]
              }
            />
            <meshStandardMaterial color="#FFF9EE" roughness={0.95} />
          </mesh>
        )
      })}

      {furniture.map((piece) => {
        const room = roomMap.get(piece.room_id)
        if (!room) return null
        return (
          <FurnitureModel
            key={piece.id}
            piece={piece}
            room={room}
            onSelect={onSelectFurniture}
            interactive={interactive}
          />
        )
      })}

      {itemMarkers.map((marker) => {
        const highlighted = highlightSet.has(marker.item.id)
        const selected = selectedItemId === marker.item.id
        const dimmed = hasHighlights && !highlighted && !selected
        return (
          <ItemMarker
            key={marker.item.id}
            marker={marker}
            selected={selected}
            highlighted={highlighted}
            dimmed={dimmed}
            onSelect={onSelectItem}
            showLabel={showLabels}
          />
        )
      })}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={3.2}
        maxDistance={30}
        minPolarAngle={0.32}
        maxPolarAngle={Math.PI / 2 - 0.08}
        target={[0, 0.45, 0]}
      />
      <CameraRig
        target={focusPoint?.target}
        position={focusPoint?.position}
        nonce={nonce}
        controlsRef={controlsRef}
      />
    </>
  )
}

export default function Scene3D({
  rooms = [],
  furniture = [],
  items = [],
  selectedItemId = null,
  highlightIds = [],
  focus = null,
  onSelectItem,
  onSelectRoom,
  onSelectFurniture,
  showLabels = true,
  interactive = true,
  preview = false,
  className = ''
}) {
  const roomMap = useMemo(() => new Map(rooms.map((room) => [room.id, room])), [rooms])
  const furnitureMap = useMemo(() => new Map(furniture.map((piece) => [piece.id, piece])), [furniture])

  const itemsByFurniture = useMemo(() => {
    const map = new Map()
    for (const item of items) {
      if (!item.furniture_id) continue
      const list = map.get(item.furniture_id) || []
      list.push(item)
      map.set(item.furniture_id, list)
    }
    return map
  }, [items])

  const freeItemsByRoom = useMemo(() => {
    const map = new Map()
    for (const item of items) {
      if (item.furniture_id) continue
      const list = map.get(item.room_id) || []
      list.push(item)
      map.set(item.room_id, list)
    }
    return map
  }, [items])

  const itemMarkers = useMemo(() => {
    return items
      .map((item) => {
        const piece = item.furniture_id ? furnitureMap.get(item.furniture_id) : null
        const room = roomMap.get(piece ? piece.room_id : item.room_id)
        if (!room) return null
        let x
        let z
        let y
        if (piece) {
          const list = itemsByFurniture.get(piece.id) || [item]
          const index = Math.max(0, list.findIndex((entry) => entry.id === item.id))
          const angle = (index / Math.max(list.length, 1)) * Math.PI * 2 - Math.PI / 2
          const radius = list.length > 1 ? 0.17 : 0
          x = ux(room.x + piece.x + piece.w / 2) + Math.cos(angle) * radius
          z = uz(room.y + piece.y + piece.h / 2) + Math.sin(angle) * radius
          y = (FURNITURE_HEIGHTS[piece.type] || 0.75) + 0.38
        } else {
          const list = freeItemsByRoom.get(item.room_id) || [item]
          const index = Math.max(0, list.findIndex((entry) => entry.id === item.id))
          const angle = (index / Math.max(list.length, 1)) * Math.PI * 2
          const radius = list.length > 1 ? 0.22 : 0
          x = ux(room.x + room.w / 2) + Math.cos(angle) * radius
          z = uz(room.y + room.h / 2) + Math.sin(angle) * radius
          y = 1.0
        }
        return { item, room, piece, x, y, z }
      })
      .filter(Boolean)
  }, [items, rooms, furniture, roomMap, furnitureMap, itemsByFurniture, freeItemsByRoom])

  const focusPoint = useMemo(() => {
    if (!focus) return null
    if (focus.type === 'item') {
      const marker = itemMarkers.find((entry) => entry.item.id === focus.id)
      if (!marker) return null
      return {
        target: [marker.x, 0.65, marker.z],
        position: [marker.x + 3.8, 4.9, marker.z + 4.6]
      }
    }
    if (focus.type === 'room') {
      const room = roomMap.get(focus.id)
      if (!room) return null
      const cx = ux(room.x + room.w / 2)
      const cz = uz(room.y + room.h / 2)
      return {
        target: [cx, 0.35, cz],
        position: [cx + 5.7, 6.6, cz + 6.6]
      }
    }
    const fit = preview ? 1.36 : 1
    return {
      target: [0, 0.48, 0],
      position: [11.5 * fit, 0.48 + 12.32 * fit, 14.5 * fit]
    }
  }, [focus, itemMarkers, roomMap, preview])

  return (
    <div className={`scene3d ${className}`}>
      <Canvas
        shadows
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        camera={{ position: [11.5, 12.8, 14.5], fov: 34, near: 0.1, far: 100 }}
      >
        <HouseScene
          rooms={rooms}
          furniture={furniture}
          itemMarkers={itemMarkers}
          focusPoint={focusPoint}
          nonce={focus?.nonce || 0}
          selectedItemId={selectedItemId}
          highlightIds={highlightIds}
          onSelectItem={onSelectItem}
          onSelectRoom={onSelectRoom}
          onSelectFurniture={onSelectFurniture}
          showLabels={showLabels}
          interactive={interactive}
        />
      </Canvas>
    </div>
  )
}
