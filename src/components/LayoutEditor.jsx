import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  LayoutGrid,
  Move,
  Plus,
  Trash2
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import Scene3D from './Scene3D'
import {
  Button,
  ColorSwatches,
  Field,
  Modal
} from './ui'
import {
  FURNITURE_TYPES,
  FURNITURE_TYPE_LIST,
  GRID_COLS,
  GRID_ROWS,
  ROOM_COLOR_OPTIONS
} from '../lib/house'
import { cn } from '../lib/utils'

const MIN_ROOM_SIZE = 2
const snap = (value) => Math.round(value * 2) / 2
const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

function findFreeRoom(rooms, w, h) {
  for (let y = 0; y <= GRID_ROWS - h; y += 1) {
    for (let x = 0; x <= GRID_COLS - w; x += 1) {
      const candidate = { x, y, w, h }
      if (!rooms.some((room) => overlaps(candidate, room))) return candidate
    }
  }
  return null
}

function findFreeSpot(room, pieces, w, h) {
  for (let y = 0; y <= room.h - h; y += 1) {
    for (let x = 0; x <= room.w - w; x += 1) {
      const candidate = { x, y, w, h }
      if (!pieces.some((piece) => overlaps(candidate, piece))) return candidate
    }
  }
  return null
}

export default function LayoutEditor() {
  const { data, run, confirm, refresh, setLayoutOpen, showToast } = useApp()
  const [localRooms, setLocalRooms] = useState(() => data.rooms.map((room) => ({ ...room })))
  const [localFurniture, setLocalFurniture] = useState(() =>
    data.furniture.map((piece) => ({ ...piece }))
  )
  const [selected, setSelected] = useState(null)
  const [dragInfo, setDragInfo] = useState(null)
  const svgRef = useRef(null)
  const nameBeforeRef = useRef('')
  const previewFocus = useMemo(() => ({ type: 'overview', nonce: 1 }), [])

  const roomMap = useMemo(() => new Map(localRooms.map((room) => [room.id, room])), [localRooms])
  const selectedRoom = selected?.kind === 'room' ? localRooms.find((room) => room.id === selected.id) : null
  const selectedFurniture =
    selected?.kind === 'furniture'
      ? localFurniture.find((piece) => piece.id === selected.id)
      : null

  useEffect(() => {
    if (selected?.kind === 'room' && !localRooms.some((room) => room.id === selected.id)) {
      setSelected(null)
    }
    if (selected?.kind === 'furniture' && !localFurniture.some((piece) => piece.id === selected.id)) {
      setSelected(null)
    }
  }, [localRooms, localFurniture, selected])

  const targetRoom = useMemo(() => {
    if (selected?.kind === 'room') return localRooms.find((room) => room.id === selected.id) || null
    if (selected?.kind === 'furniture') {
      const piece = localFurniture.find((entry) => entry.id === selected.id)
      return piece ? localRooms.find((room) => room.id === piece.room_id) || null : null
    }
    return null
  }, [selected, localRooms, localFurniture])

  const getGridPoint = (event) => {
    const svg = svgRef.current
    if (!svg) return null
    try {
      const point = svg.createSVGPoint()
      point.x = event.clientX
      point.y = event.clientY
      const matrix = svg.getScreenCTM()
      if (!matrix) return null
      const local = point.matrixTransform(matrix.inverse())
      return { x: local.x, y: local.y }
    } catch {
      return null
    }
  }

  const reconcile = async () => {
    try {
      const latest = await refresh()
      setLocalRooms(latest.rooms.map((room) => ({ ...room })))
      setLocalFurniture(latest.furniture.map((piece) => ({ ...piece })))
    } catch {
      // refresh already reported through the toast
    }
  }

  const startDrag = (event, info) => {
    if (event.button !== undefined && event.button !== 0) return
    event.stopPropagation()
    event.preventDefault()
    const point = getGridPoint(event)
    if (!point) return
    setSelected(info.selection)
    setDragInfo({ ...info, start: point })
  }

  useEffect(() => {
    if (!dragInfo) return undefined

    const handleMove = (event) => {
      const point = getGridPoint(event)
      if (!point) return
      const dx = snap(point.x - dragInfo.start.x)
      const dy = snap(point.y - dragInfo.start.y)
      if (dragInfo.kind === 'room-move') {
        const x = clamp(dragInfo.origin.x + dx, 0, GRID_COLS - dragInfo.origin.w)
        const y = clamp(dragInfo.origin.y + dy, 0, GRID_ROWS - dragInfo.origin.h)
        setLocalRooms((rooms) =>
          rooms.map((room) => (room.id === dragInfo.id ? { ...room, x, y } : room))
        )
      } else if (dragInfo.kind === 'room-resize') {
        const w = clamp(dragInfo.origin.w + dx, dragInfo.minW, dragInfo.maxW)
        const h = clamp(dragInfo.origin.h + dy, dragInfo.minH, dragInfo.maxH)
        setLocalRooms((rooms) =>
          rooms.map((room) => (room.id === dragInfo.id ? { ...room, w, h } : room))
        )
      } else if (dragInfo.kind === 'furniture-move') {
        const x = clamp(dragInfo.origin.x + dx, 0, dragInfo.maxX)
        const y = clamp(dragInfo.origin.y + dy, 0, dragInfo.maxY)
        setLocalFurniture((pieces) =>
          pieces.map((piece) => (piece.id === dragInfo.id ? { ...piece, x, y } : piece))
        )
      }
    }

    const handleUp = async (event) => {
      const point = getGridPoint(event)
      setDragInfo(null)
      if (!point) return
      const dx = snap(point.x - dragInfo.start.x)
      const dy = snap(point.y - dragInfo.start.y)

      if (dragInfo.kind === 'room-move') {
        const x = clamp(dragInfo.origin.x + dx, 0, GRID_COLS - dragInfo.origin.w)
        const y = clamp(dragInfo.origin.y + dy, 0, GRID_ROWS - dragInfo.origin.h)
        if (x === dragInfo.origin.x && y === dragInfo.origin.y) return
        const room = { ...dragInfo.item, x, y }
        setLocalRooms((rooms) => rooms.map((entry) => (entry.id === room.id ? room : entry)))
        try {
          await run('rooms.save', room)
        } catch {
          await reconcile()
        }
      } else if (dragInfo.kind === 'room-resize') {
        const w = clamp(dragInfo.origin.w + dx, dragInfo.minW, dragInfo.maxW)
        const h = clamp(dragInfo.origin.h + dy, dragInfo.minH, dragInfo.maxH)
        if (w === dragInfo.origin.w && h === dragInfo.origin.h) return
        const room = { ...dragInfo.item, w, h }
        setLocalRooms((rooms) => rooms.map((entry) => (entry.id === room.id ? room : entry)))
        try {
          await run('rooms.save', room)
        } catch {
          await reconcile()
        }
      } else if (dragInfo.kind === 'furniture-move') {
        const x = clamp(dragInfo.origin.x + dx, 0, dragInfo.maxX)
        const y = clamp(dragInfo.origin.y + dy, 0, dragInfo.maxY)
        if (x === dragInfo.origin.x && y === dragInfo.origin.y) return
        const piece = { ...dragInfo.item, x, y }
        setLocalFurniture((pieces) =>
          pieces.map((entry) => (entry.id === piece.id ? piece : entry))
        )
        try {
          await run('furniture.save', piece)
        } catch {
          await reconcile()
        }
      }
    }

    const handleCancel = async () => {
      setDragInfo(null)
      await reconcile()
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleCancel)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleCancel)
    }
  }, [dragInfo, run, refresh])

  const roomStartMove = (event, room) => {
    startDrag(event, {
      kind: 'room-move',
      id: room.id,
      selection: { kind: 'room', id: room.id },
      origin: { x: room.x, y: room.y, w: room.w, h: room.h },
      item: room
    })
  }

  const roomStartResize = (event, room) => {
    const pieces = localFurniture.filter((piece) => piece.room_id === room.id)
    const minW = Math.max(MIN_ROOM_SIZE, ...pieces.map((piece) => piece.x + piece.w))
    const minH = Math.max(MIN_ROOM_SIZE, ...pieces.map((piece) => piece.y + piece.h))
    startDrag(event, {
      kind: 'room-resize',
      id: room.id,
      selection: { kind: 'room', id: room.id },
      origin: { x: room.x, y: room.y, w: room.w, h: room.h },
      minW,
      minH,
      maxW: GRID_COLS - room.x,
      maxH: GRID_ROWS - room.y,
      item: room
    })
  }

  const furnitureStartMove = (event, piece) => {
    const room = roomMap.get(piece.room_id)
    if (!room) return
    startDrag(event, {
      kind: 'furniture-move',
      id: piece.id,
      selection: { kind: 'furniture', id: piece.id },
      origin: { x: piece.x, y: piece.y },
      maxX: room.w - piece.w,
      maxY: room.h - piece.h,
      item: piece
    })
  }

  const addRoom = async () => {
    let placement = null
    for (const [w, h] of [[4, 4], [3, 3], [2, 2]]) {
      const found = findFreeRoom(localRooms, w, h)
      if (found) {
        placement = found
        break
      }
    }
    if (!placement) {
      showToast('没有足够的空位添加新房间，请先缩小或移动现有房间', 'info')
      return
    }
    const color = ROOM_COLOR_OPTIONS[localRooms.length % ROOM_COLOR_OPTIONS.length].value
    const payload = {
      name: `新房间 ${localRooms.length + 1}`,
      ...placement,
      color
    }
    try {
      const id = await run('rooms.save', payload, { success: '新房间已添加' })
      setLocalRooms((rooms) => [...rooms, { ...payload, id }])
      setSelected({ kind: 'room', id })
    } catch {
      await reconcile()
    }
  }

  const addFurniture = async (type) => {
    if (!targetRoom) {
      showToast('请先在平面图中选中一个房间', 'info')
      return
    }
    const def = FURNITURE_TYPES[type]
    if (!def) return
    const spots = localFurniture.filter((piece) => piece.room_id === targetRoom.id)
    const spot = findFreeSpot(targetRoom, spots, def.w, def.h)
    if (!spot) {
      showToast('这个房间放不下这件家具了，先调整一下空间吧', 'info')
      return
    }
    const payload = {
      room_id: targetRoom.id,
      name: def.label,
      type,
      ...spot,
      color: def.color
    }
    try {
      const id = await run('furniture.save', payload, { success: '家具已添加' })
      setLocalFurniture((pieces) => [...pieces, { ...payload, id }])
      setSelected({ kind: 'furniture', id })
    } catch {
      await reconcile()
    }
  }

  const persistRoomPatch = async (room, patch) => {
    const nextRoom = { ...room, ...patch }
    setLocalRooms((rooms) => rooms.map((entry) => (entry.id === room.id ? nextRoom : entry)))
    try {
      await run('rooms.save', nextRoom)
    } catch {
      await reconcile()
    }
  }

  const persistFurniturePatch = async (piece, patch) => {
    const nextPiece = { ...piece, ...patch }
    setLocalFurniture((pieces) => pieces.map((entry) => (entry.id === piece.id ? nextPiece : entry)))
    try {
      await run('furniture.save', nextPiece)
    } catch {
      await reconcile()
    }
  }

  const deleteSelected = async () => {
    if (!selected) return
    if (selected.kind === 'room' && selectedRoom) {
      const ok = await confirm({
        title: '删除这个房间？',
        message: `将删除房间「${selectedRoom.name}」。房间有家具或物品时无法删除。`,
        confirmLabel: '删除',
        danger: true
      })
      if (!ok) return
      try {
        await run('rooms.delete', { id: selectedRoom.id }, { success: '房间已删除' })
        setLocalRooms((rooms) => rooms.filter((room) => room.id !== selectedRoom.id))
        setSelected(null)
      } catch {
        await reconcile()
      }
    } else if (selected.kind === 'furniture' && selectedFurniture) {
      const ok = await confirm({
        title: '删除这件家具？',
        message: `将删除家具「${selectedFurniture.name}」。家具上仍有物品时无法删除。`,
        confirmLabel: '删除',
        danger: true
      })
      if (!ok) return
      try {
        await run('furniture.delete', { id: selectedFurniture.id }, { success: '家具已删除' })
        setLocalFurniture((pieces) => pieces.filter((piece) => piece.id !== selectedFurniture.id))
        setSelected(null)
      } catch {
        await reconcile()
      }
    }
  }

  const finishRoomName = async (room, value) => {
    const previous = nameBeforeRef.current
    const name = value.trim()
    if (!name) {
      showToast('房间名称不能为空', 'error')
      setLocalRooms((rooms) =>
        rooms.map((entry) => (entry.id === room.id ? { ...entry, name: previous } : entry))
      )
      return
    }
    if (name === previous) return
    await persistRoomPatch(room, { name })
  }

  const finishFurnitureName = async (piece, value) => {
    const previous = nameBeforeRef.current
    const name = value.trim()
    if (!name) {
      showToast('家具名称不能为空', 'error')
      setLocalFurniture((pieces) =>
        pieces.map((entry) => (entry.id === piece.id ? { ...entry, name: previous } : entry))
      )
      return
    }
    if (name === previous) return
    await persistFurniturePatch(piece, { name })
  }

  const grid = useMemo(() => {
    const marks = []
    for (let x = 0; x <= GRID_COLS; x += 1) marks.push({ axis: 'x', value: x })
    for (let y = 0; y <= GRID_ROWS; y += 1) marks.push({ axis: 'y', value: y })
    return marks
  }, [])

  return (
    <Modal
      open
      onClose={() => setLayoutOpen(false)}
      title="编辑户型"
      subtitle="在平面图上选中、拖动和缩放，右侧会实时生成 3D 房屋。改动会自动保存。"
      size="xl"
      closeOnOverlay={false}
      footer={
        <>
          <span className="layout-footer-note">
            <LayoutGrid size={15} />
            {localRooms.length} 个房间 · {localFurniture.length} 件家具
          </span>
          <Button icon={Check} onClick={() => setLayoutOpen(false)}>完成</Button>
        </>
      }
    >
      <div className="layout-editor">
        <aside className="layout-palette">
          <div className="layout-palette-section">
            <div className="layout-palette-title">
              <span>房间</span>
              <Button variant="ghost" size="sm" icon={Plus} onClick={addRoom}>新增房间</Button>
            </div>
            <p className="layout-palette-hint">点击平面图选中房间，拖右下角可以改变大小。</p>
          </div>

          <div className="layout-palette-section">
            <div className="layout-palette-title">
              <span>添加家具</span>
            </div>
            <p className="layout-palette-hint">
              {targetRoom ? `将添加到：${targetRoom.name}` : '先在平面图中选中一个房间'}
            </p>
            <div className="layout-furniture-palette">
              {FURNITURE_TYPE_LIST.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className="palette-furniture"
                  title={`${item.label} · ${item.w * 0.5}m × ${item.h * 0.5}m`}
                  disabled={!targetRoom}
                  onClick={() => addFurniture(item.value)}
                >
                  <span>{item.icon}</span>
                  <strong>{item.label}</strong>
                </button>
              ))}
            </div>
          </div>

          <div className="layout-inspector">
            <div className="layout-palette-title"><span>选中项</span></div>
            {selectedRoom ? (
              <>
                <Field label="房间名称">
                  <input
                    type="text"
                    value={selectedRoom.name}
                    onFocus={(event) => {
                      nameBeforeRef.current = event.target.value
                    }}
                    onChange={(event) => {
                      const value = event.target.value
                      setLocalRooms((rooms) =>
                        rooms.map((entry) => (entry.id === selectedRoom.id ? { ...entry, name: value } : entry))
                      )
                    }}
                    onBlur={(event) => finishRoomName(selectedRoom, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') event.currentTarget.blur()
                    }}
                  />
                </Field>
                <div className="layout-object-meta">
                  <span>{selectedRoom.w * 0.5}m × {selectedRoom.h * 0.5}m</span>
                  <span className="layout-meta-hint">拖动移动 · 右下角缩放</span>
                </div>
                <div className="layout-color-field">
                  <span>地面颜色</span>
                  <ColorSwatches
                    colors={ROOM_COLOR_OPTIONS}
                    value={selectedRoom.color}
                    onChange={(color) => persistRoomPatch(selectedRoom, { color })}
                  />
                </div>
                <Button variant="ghost" size="sm" icon={Trash2} className="danger-text" onClick={deleteSelected}>
                  删除房间
                </Button>
              </>
            ) : selectedFurniture ? (
              <>
                <Field label="家具名称">
                  <input
                    type="text"
                    value={selectedFurniture.name}
                    onFocus={(event) => {
                      nameBeforeRef.current = event.target.value
                    }}
                    onChange={(event) => {
                      const value = event.target.value
                      setLocalFurniture((pieces) =>
                        pieces.map((entry) =>
                          entry.id === selectedFurniture.id ? { ...entry, name: value } : entry
                        )
                      )
                    }}
                    onBlur={(event) => finishFurnitureName(selectedFurniture, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') event.currentTarget.blur()
                    }}
                  />
                </Field>
                <div className="layout-object-meta">
                  <span>{FURNITURE_TYPES[selectedFurniture.type]?.label || '家具'} · {selectedFurniture.w * 0.5}m × {selectedFurniture.h * 0.5}m</span>
                  <span className="layout-meta-hint">拖动调整位置</span>
                </div>
                <Button variant="ghost" size="sm" icon={Trash2} className="danger-text" onClick={deleteSelected}>
                  删除家具
                </Button>
              </>
            ) : (
              <div className="layout-inspector-empty">
                <Move size={20} />
                <span>点击平面图中的房间或家具，查看并修改它的信息。</span>
              </div>
            )}
          </div>
        </aside>

        <section className="layout-plan-panel">
          <div className="layout-panel-head">
            <div>
              <h3>2D 平面图</h3>
              <p>1 格 = 0.5 米 · 黄色虚线区域是房屋边界</p>
            </div>
            <span className="layout-plan-badge">{localRooms.length} 个房间</span>
          </div>
          <div className="layout-plan-wrap">
            <svg
              ref={svgRef}
              className={cn('layout-plan-svg', dragInfo && 'is-dragging')}
              viewBox={`0 0 ${GRID_COLS} ${GRID_ROWS}`}
              preserveAspectRatio="xMidYMid meet"
              onPointerDown={(event) => {
                if (event.target === event.currentTarget) setSelected(null)
              }}
            >
              <defs>
                <pattern id="layout-grid-pattern" width="1" height="1" patternUnits="userSpaceOnUse">
                  <path d="M 1 0 L 0 0 0 1" fill="none" stroke="#E9E0D1" strokeWidth="0.028" />
                </pattern>
                <pattern id="layout-grid-major" width="4" height="4" patternUnits="userSpaceOnUse">
                  <path d="M 4 0 L 0 0 0 4" fill="none" stroke="#DDD0BC" strokeWidth="0.04" />
                </pattern>
              </defs>
              <rect
                x="0"
                y="0"
                width={GRID_COLS}
                height={GRID_ROWS}
                fill="#FCF9F2"
                onPointerDown={() => setSelected(null)}
              />
              <rect x="0" y="0" width={GRID_COLS} height={GRID_ROWS} fill="url(#layout-grid-major)" pointerEvents="none" />
              <rect x="0" y="0" width={GRID_COLS} height={GRID_ROWS} fill="url(#layout-grid-pattern)" pointerEvents="none" />

              {localRooms.map((room) => {
                const isSelected = selected?.kind === 'room' && selected.id === room.id
                return (
                  <g
                    key={room.id}
                    className="plan-room"
                    onPointerDown={(event) => roomStartMove(event, room)}
                  >
                    <rect
                      x={room.x}
                      y={room.y}
                      width={room.w}
                      height={room.h}
                      rx="0.22"
                      fill={room.color}
                      stroke={isSelected ? '#2F6F5E' : '#FFFFFF'}
                      strokeWidth={isSelected ? 0.12 : 0.07}
                    />
                  </g>
                )
              })}

              {localFurniture.map((piece) => {
                const room = roomMap.get(piece.room_id)
                if (!room) return null
                const isSelected = selected?.kind === 'furniture' && selected.id === piece.id
                const def = FURNITURE_TYPES[piece.type] || FURNITURE_TYPES.storage_cabinet
                const x = room.x + piece.x
                const y = room.y + piece.y
                return (
                  <g
                    key={piece.id}
                    className="plan-furniture"
                    onPointerDown={(event) => furnitureStartMove(event, piece)}
                  >
                    <title>{piece.name}</title>
                    <rect
                      x={x}
                      y={y}
                      width={piece.w}
                      height={piece.h}
                      rx="0.18"
                      fill={piece.color || def.color}
                      stroke={isSelected ? '#2F6F5E' : 'rgba(255,255,255,0.55)'}
                      strokeWidth={isSelected ? 0.09 : 0.045}
                    />
                    <text
                      x={x + piece.w / 2}
                      y={y + piece.h / 2 + 0.16}
                      textAnchor="middle"
                      fontSize={Math.min(0.62, Math.min(piece.w, piece.h) * 0.55)}
                      pointerEvents="none"
                    >
                      {def.icon}
                    </text>
                  </g>
                )
              })}

              {localRooms.map((room) => (
                <text
                  key={`label-${room.id}`}
                  x={room.x + room.w / 2}
                  y={room.y + room.h / 2 + 0.18}
                  textAnchor="middle"
                  fontSize="0.52"
                  fontWeight="700"
                  fill="#4C6057"
                  stroke="#FFFDF8"
                  strokeWidth="0.13"
                  strokeLinejoin="round"
                  paintOrder="stroke"
                  pointerEvents="none"
                >
                  {room.name}
                </text>
              ))}

              {selectedRoom ? (
                <g
                  className="plan-resize-handle"
                  onPointerDown={(event) => roomStartResize(event, selectedRoom)}
                  style={{ cursor: 'nwse-resize' }}
                >
                  <rect
                    x={selectedRoom.x + selectedRoom.w - 0.3}
                    y={selectedRoom.y + selectedRoom.h - 0.3}
                    width="0.6"
                    height="0.6"
                    rx="0.14"
                    fill="#FFFDF8"
                    stroke="#2F6F5E"
                    strokeWidth="0.08"
                  />
                  <path
                    d={`M ${selectedRoom.x + selectedRoom.w - 0.14} ${selectedRoom.y + selectedRoom.h - 0.14} L ${selectedRoom.x + selectedRoom.w - 0.4} ${selectedRoom.y + selectedRoom.h - 0.4}`}
                    stroke="#2F6F5E"
                    strokeWidth="0.04"
                  />
                </g>
              ) : null}
            </svg>
            <span className="layout-grid-caption">点击空白处取消选中 · 家具拖到其他房间请删除后重新添加</span>
          </div>
        </section>

        <section className="layout-preview-panel">
          <div className="layout-panel-head">
            <div>
              <h3>3D 实时预览</h3>
              <p>拖动旋转，滚轮缩放</p>
            </div>
            <span className="layout-plan-badge">{localRooms.length + localFurniture.length} 个对象</span>
          </div>
          <div className="layout-preview-scene">
            <Scene3D
              rooms={localRooms}
              furniture={localFurniture}
              items={data.items}
              focus={previewFocus}
              interactive={false}
              showLabels={false}
              preview
            />
          </div>
        </section>
      </div>
    </Modal>
  )
}
