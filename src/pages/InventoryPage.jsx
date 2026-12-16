import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Boxes,
  ImagePlus,
  LayoutGrid,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import Scene3D from '../components/Scene3D'
import {
  Button,
  Card,
  EmptyState,
  Field,
  IconButton,
  Modal,
  PageHeader,
  Tag
} from '../components/ui'
import {
  ITEM_CATEGORY_OPTIONS,
  ITEM_UNIT_OPTIONS,
  itemCategoryColor,
  itemCategoryIcon
} from '../lib/house'
import { cn, compressImageFile } from '../lib/utils'

function ItemModal({ open, onClose, editing, initial, data, run }) {
  const { rooms, furniture, members } = data
  const [form, setForm] = useState(() => {
    const base = editing || initial || {}
    return {
      name: base.name || '',
      category: base.category || '日用品',
      quantity: base.quantity ?? 1,
      unit: base.unit || '件',
      member_id: base.member_id || '',
      room_id: base.room_id || rooms[0]?.id || '',
      furniture_id: base.furniture_id || '',
      sublocation: base.sublocation || '',
      note: base.note || '',
      photo: base.photo || null
    }
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [photoLoading, setPhotoLoading] = useState(false)
  const fileInputRef = useRef(null)

  const availableFurniture = furniture.filter((piece) => piece.room_id === Number(form.room_id))

  useEffect(() => {
    if (!form.furniture_id) return
    if (!availableFurniture.some((piece) => piece.id === Number(form.furniture_id))) {
      setForm((current) => ({ ...current, furniture_id: '' }))
    }
  }, [form.room_id, availableFurniture, form.furniture_id])

  const update = (patch) => setForm((current) => ({ ...current, ...patch }))

  const choosePhoto = async (file) => {
    if (!file) return
    setPhotoLoading(true)
    try {
      const photo = await compressImageFile(file, 1000)
      update({ photo })
    } catch (photoError) {
      setError(photoError.message || '图片处理失败')
    } finally {
      setPhotoLoading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const submit = async () => {
    setError('')
    if (!form.name.trim()) {
      setError('请填写物品名称')
      return
    }
    if (!form.room_id) {
      setError('请选择物品所在房间')
      return
    }
    const quantity = Number(form.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('数量必须大于 0')
      return
    }
    setSaving(true)
    try {
      const id = await run(
        'items.save',
        {
          id: editing?.id,
          name: form.name.trim(),
          category: form.category,
          quantity,
          unit: form.unit,
          member_id: form.member_id ? Number(form.member_id) : null,
          room_id: Number(form.room_id),
          furniture_id: form.furniture_id ? Number(form.furniture_id) : null,
          sublocation: form.sublocation.trim(),
          note: form.note.trim(),
          photo: form.photo,
          source: editing?.source || initial?.source || 'manual'
        },
        { success: editing ? '物品已更新' : '物品已登记' }
      )
      onClose(id)
    } catch (submitError) {
      setError(submitError.message || '保存失败，请稍后重试')
    } finally {
      setSaving(false)
    }
  }

  const categoryOptions = ITEM_CATEGORY_OPTIONS.includes(form.category)
    ? ITEM_CATEGORY_OPTIONS
    : [form.category, ...ITEM_CATEGORY_OPTIONS]
  const unitOptions = ITEM_UNIT_OPTIONS.includes(form.unit) ? ITEM_UNIT_OPTIONS : [form.unit, ...ITEM_UNIT_OPTIONS]

  return (
    <Modal
      open={open}
      onClose={() => onClose()}
      title={editing ? '编辑物品' : '添加物品'}
      subtitle="记清它在哪个房间、哪件家具，需要时就能找到。"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={() => onClose()} disabled={saving}>
            取消
          </Button>
          <Button onClick={submit} loading={saving}>
            {editing ? '保存修改' : '添加物品'}
          </Button>
        </>
      }
    >
      <div className="form-stack">
        <div className="item-photo-row">
          {form.photo ? (
            <div className="item-photo-preview">
              <img src={form.photo} alt="物品照片" />
              <button type="button" aria-label="移除照片" onClick={() => update({ photo: null })}>
                <X size={14} />
              </button>
            </div>
          ) : (
            <div className="item-photo-placeholder">
              <span>{itemCategoryIcon(form.category)}</span>
            </div>
          )}
          <div className="item-photo-text">
            <strong>物品照片</strong>
            <span>可选，帮你更直观地认出它。</span>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(event) => choosePhoto(event.target.files?.[0])}
              />
              <Button
                variant="secondary"
                size="sm"
                icon={ImagePlus}
                loading={photoLoading}
                onClick={() => fileInputRef.current?.click()}
              >
                选择图片
              </Button>
            </div>
          </div>
        </div>

        <div className="form-grid">
          <Field label="物品名称" required>
            <input
              type="text"
              placeholder="例如：黑色充电宝"
              value={form.name}
              onChange={(event) => update({ name: event.target.value })}
              autoFocus
            />
          </Field>
          <Field label="分类">
            <select value={form.category} onChange={(event) => update({ category: event.target.value })}>
              {categoryOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="form-grid three">
          <Field label="数量" required>
            <input
              type="number"
              min="0"
              step="0.5"
              value={form.quantity}
              onChange={(event) => update({ quantity: event.target.value })}
            />
          </Field>
          <Field label="单位">
            <select value={form.unit} onChange={(event) => update({ unit: event.target.value })}>
              {unitOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </Field>
          <Field label="所属成员">
            <select
              value={form.member_id}
              onChange={(event) => update({ member_id: event.target.value })}
            >
              <option value="">家庭公共</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="form-grid">
          <Field label="所在房间" required>
            <select
              value={form.room_id}
              onChange={(event) => update({ room_id: event.target.value, furniture_id: '' })}
            >
              <option value="">请选择房间</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>{room.name}</option>
              ))}
            </select>
          </Field>
          <Field label="放在哪件家具上">
            <select
              value={form.furniture_id}
              onChange={(event) => update({ furniture_id: event.target.value })}
            >
              <option value="">不指定家具（房间中）</option>
              {availableFurniture.map((piece) => (
                <option key={piece.id} value={piece.id}>{piece.name}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="form-grid">
          <Field label="具体位置" hint="例如：第二层抽屉、柜顶、右侧">
            <input
              type="text"
              placeholder="第二层抽屉"
              value={form.sublocation}
              onChange={(event) => update({ sublocation: event.target.value })}
            />
          </Field>
          <Field label="备注">
            <input
              type="text"
              placeholder="例如：黑色，10000mAh"
              value={form.note}
              onChange={(event) => update({ note: event.target.value })}
            />
          </Field>
        </div>
        {error ? <div className="form-error">{error}</div> : null}
      </div>
    </Modal>
  )
}

export default function InventoryPage() {
  const {
    data,
    run,
    confirm,
    setLayoutOpen,
    focusItemRequest,
    prefillRequest,
    clearPrefill,
    showToast
  } = useApp()
  const { rooms, furniture, items, members } = data
  const [selectedItemId, setSelectedItemId] = useState(null)
  const [search, setSearch] = useState('')
  const [roomFilter, setRoomFilter] = useState(null)
  const [furnitureFilter, setFurnitureFilter] = useState(null)
  const [focus, setFocus] = useState({ type: 'overview', id: null, nonce: 1 })
  const [modal, setModal] = useState({ open: false, editing: null, initial: null, key: 0 })
  const [pendingCreatedId, setPendingCreatedId] = useState(null)
  const focusNonce = useRef(1)
  const processedFocus = useRef(null)

  const memberMap = useMemo(() => new Map(members.map((member) => [member.id, member])), [members])
  const roomMap = useMemo(() => new Map(rooms.map((room) => [room.id, room])), [rooms])
  const furnitureMap = useMemo(() => new Map(furniture.map((piece) => [piece.id, piece])), [furniture])

  useEffect(() => {
    if (!focusItemRequest) return
    if (processedFocus.current === focusItemRequest.nonce) return
    const item = items.find((entry) => entry.id === focusItemRequest.itemId)
    if (!item) return
    processedFocus.current = focusItemRequest.nonce
    setSearch('')
    setRoomFilter(null)
    setFurnitureFilter(null)
    setSelectedItemId(item.id)
    setFocus({ type: 'item', id: item.id, nonce: ++focusNonce.current })
  }, [focusItemRequest, items])

  useEffect(() => {
    if (prefillRequest?.kind === 'item') {
      setModal({
        open: true,
        editing: null,
        initial: prefillRequest.data || {},
        key: prefillRequest.nonce
      })
      clearPrefill()
    }
  }, [prefillRequest, clearPrefill])

  useEffect(() => {
    if (selectedItemId && !items.some((item) => item.id === selectedItemId)) {
      setSelectedItemId(null)
    }
  }, [items, selectedItemId])

  useEffect(() => {
    if (!pendingCreatedId) return
    const item = items.find((entry) => entry.id === pendingCreatedId)
    if (!item) return
    setPendingCreatedId(null)
    clearFilters()
    setSelectedItemId(item.id)
    setFocus({ type: 'item', id: item.id, nonce: ++focusNonce.current })
  }, [pendingCreatedId, items])

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedItemId) || null,
    [items, selectedItemId]
  )

  const filteredItems = useMemo(() => {
    const lower = search.trim().toLowerCase()
    return items.filter((item) => {
      if (roomFilter && item.room_id !== roomFilter) return false
      if (furnitureFilter && item.furniture_id !== furnitureFilter) return false
      if (!lower) return true
      const room = roomMap.get(item.room_id)
      const piece = furnitureMap.get(item.furniture_id)
      const member = memberMap.get(item.member_id)
      const haystack = [
        item.name,
        item.category,
        item.note,
        item.sublocation,
        room?.name,
        piece?.name,
        member?.name
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(lower)
    })
  }, [items, roomMap, furnitureMap, memberMap, search, roomFilter, furnitureFilter])

  const hasFilters = !!search.trim() || !!roomFilter || !!furnitureFilter
  const highlightIds = useMemo(
    () => (hasFilters ? filteredItems.map((item) => item.id) : []),
    [hasFilters, filteredItems]
  )

  const clearFilters = () => {
    setSearch('')
    setRoomFilter(null)
    setFurnitureFilter(null)
  }

  const nextFocus = (type, id = null) => {
    setFocus({ type, id, nonce: ++focusNonce.current })
  }

  const selectItem = (item, shouldFocus = true) => {
    setSelectedItemId(item.id)
    if (shouldFocus) nextFocus('item', item.id)
  }

  const handleSceneItemSelect = (item) => {
    if (hasFilters) clearFilters()
    setSelectedItemId(item.id)
    nextFocus('item', item.id)
  }

  const handleSelectRoom = (room) => {
    setRoomFilter(room.id)
    setFurnitureFilter(null)
    setSelectedItemId(null)
  }

  const handleSelectFurniture = (piece) => {
    setRoomFilter(piece.room_id)
    setFurnitureFilter(piece.id)
    setSelectedItemId(null)
  }

  const submitSearch = () => {
    if (!filteredItems.length) {
      showToast('没有找到相关物品，换个关键词试试', 'info')
      return
    }
    const first = filteredItems[0]
    setSelectedItemId(first.id)
    nextFocus('item', first.id)
  }

  const openAdd = () => {
    if (!rooms.length) {
      showToast('请先编辑户型，添加至少一个房间', 'info')
      setLayoutOpen(true)
      return
    }
    setModal({ open: true, editing: null, initial: null, key: Date.now() })
  }
  const openEdit = (item) => setModal({ open: true, editing: item, initial: null, key: Date.now() })
  const closeModal = (createdId) => {
    const wasEditing = !!modal.editing
    setModal((current) => ({ ...current, open: false }))
    if (createdId && !wasEditing) setPendingCreatedId(createdId)
  }

  const deleteItem = async (item) => {
    const confirmed = await confirm({
      title: '删除这个物品？',
      message: `将从物品清单中删除「${item.name}」。`,
      confirmLabel: '删除',
      danger: true
    })
    if (!confirmed) return
    try {
      await run('items.delete', { id: item.id }, { success: '物品已删除' })
    } catch {
      // toast already shown
    }
  }

  const activeRoom = roomFilter ? roomMap.get(roomFilter) : null
  const activeFurniture = furnitureFilter ? furnitureMap.get(furnitureFilter) : null

  return (
    <div className="page inventory-page">
      <PageHeader
        eyebrow="HOME MEMORY"
        title="物品清单"
        subtitle="把家里的东西放进看得见的 3D 房屋里。"
        actions={
          <>
            <Button variant="secondary" icon={LayoutGrid} onClick={() => setLayoutOpen(true)}>
              编辑户型
            </Button>
            <Button icon={Plus} onClick={openAdd}>添加物品</Button>
          </>
        }
      />

      <div className="inventory-toolbar">
        <div className="inventory-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') submitSearch()
              if (event.key === 'Escape') setSearch('')
            }}
            placeholder="搜索物品名、分类、房间或存放位置…"
            aria-label="搜索物品"
          />
          {search ? (
            <button type="button" aria-label="清空搜索" onClick={() => setSearch('')}>
              <X size={15} />
            </button>
          ) : null}
          <Button variant="secondary" size="sm" onClick={submitSearch}>
            在 3D 中定位
          </Button>
        </div>
        <div className="inventory-room-filter">
          <button
            type="button"
            className={cn('room-chip', !roomFilter && 'active')}
            onClick={() => {
              setRoomFilter(null)
              setFurnitureFilter(null)
            }}
          >
            全部房间
          </button>
          {rooms.map((room) => (
            <button
              key={room.id}
              type="button"
              className={cn('room-chip', roomFilter === room.id && 'active')}
              onClick={() => {
                setRoomFilter(room.id)
                setFurnitureFilter(null)
              }}
            >
              {room.name}
            </button>
          ))}
          {activeFurniture ? (
            <button type="button" className="filter-pill" onClick={() => setFurnitureFilter(null)}>
              {activeRoom?.name} · {activeFurniture.name}
              <X size={12} />
            </button>
          ) : null}
          {hasFilters ? (
            <button type="button" className="filter-clear" onClick={clearFilters}>
              清除筛选
            </button>
          ) : null}
        </div>
      </div>

      <div className="inventory-layout">
        <Card className="inventory-stage-card">
          {rooms.length ? (
            <>
              <Scene3D
                rooms={rooms}
                furniture={furniture}
                items={items}
                selectedItemId={selectedItemId}
                highlightIds={highlightIds}
                focus={focus}
                onSelectItem={handleSceneItemSelect}
                onSelectRoom={handleSelectRoom}
                onSelectFurniture={handleSelectFurniture}
              />
              <div className="scene-toolbar">
                <span className="scene-hint">拖动旋转 · 滚轮缩放 · 点击家具查看</span>
                <button
                  type="button"
                  className="scene-reset"
                  onClick={() => {
                    setSelectedItemId(null)
                    nextFocus('overview')
                  }}
                >
                  <RotateCcw size={14} />
                  回到全景
                </button>
              </div>
              {hasFilters ? (
                <div className="scene-search-badge">
                  <MapPin size={14} />
                  已高亮 {filteredItems.length} 件物品
                </div>
              ) : null}
            </>
          ) : (
            <div className="inventory-empty-stage">
              <EmptyState
                icon={LayoutGrid}
                title="先搭一个家"
                description="添加房间和家具后，这里会生成你的 3D 房屋。"
                action={<Button icon={LayoutGrid} onClick={() => setLayoutOpen(true)}>编辑户型</Button>}
              />
            </div>
          )}
        </Card>

        <Card className="inventory-side-panel">
          <div className="inventory-side-head">
            <div>
              <h2>物品</h2>
              <p>
                {hasFilters ? `筛选出 ${filteredItems.length} / ${items.length} 件` : `共 ${items.length} 件物品`}
              </p>
            </div>
            <Button variant="ghost" size="sm" icon={Plus} onClick={openAdd}>
              添加
            </Button>
          </div>
          <div className="inventory-side-scroll">
            {filteredItems.length ? (
              filteredItems.map((item) => {
                const room = roomMap.get(item.room_id)
                const piece = furnitureMap.get(item.furniture_id)
                const member = memberMap.get(item.member_id)
                const selected = selectedItemId === item.id
                return (
                  <div
                    key={item.id}
                    className={cn('inv-item', selected && 'selected')}
                    onClick={() => selectItem(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        selectItem(item)
                      }
                    }}
                  >
                    <div
                      className="inv-item-thumb"
                      style={{ backgroundColor: `${itemCategoryColor(item.category)}1B` }}
                    >
                      {item.photo ? (
                        <img src={item.photo} alt="" />
                      ) : (
                        <span>{itemCategoryIcon(item.category)}</span>
                      )}
                    </div>
                    <div className="inv-item-main">
                      <strong>{item.name}</strong>
                      <span className="inv-location">
                        <MapPin size={12} />
                        {room?.name || '未放置'}
                        {piece ? ` · ${piece.name}` : ''}
                        {item.sublocation ? ` · ${item.sublocation}` : ''}
                      </span>
                      <span className="inv-meta">
                        {item.quantity} {item.unit}
                        {member ? ` · ${member.name}` : ''}
                        {item.source?.startsWith('ai') ? <Tag tone="ai" className="source-tag">AI</Tag> : null}
                      </span>
                    </div>
                    <div className="inv-item-actions">
                      <IconButton
                        label="编辑物品"
                        icon={Pencil}
                        className="mini-icon-btn"
                        onClick={(event) => {
                          event.stopPropagation()
                          openEdit(item)
                        }}
                      />
                      <IconButton
                        label="删除物品"
                        icon={Trash2}
                        variant="danger"
                        className="mini-icon-btn"
                        onClick={(event) => {
                          event.stopPropagation()
                          deleteItem(item)
                        }}
                      />
                    </div>
                  </div>
                )
              })
            ) : hasFilters ? (
              <EmptyState
                icon={Search}
                title="没有找到相关物品"
                description="换个关键词试试，或者清除筛选看看全部物品。"
                action={<Button variant="secondary" size="sm" onClick={clearFilters}>清除筛选</Button>}
              />
            ) : (
              <EmptyState
                icon={Boxes}
                title="还没有登记物品"
                description="从充电宝、药品或雨伞开始，把它们放进房间。"
                action={<Button size="sm" icon={Plus} onClick={openAdd}>添加物品</Button>}
              />
            )}
          </div>
          {selectedItem ? (
            <div className="inventory-selected-card">
              <div>
                <span>当前定位</span>
                <strong>{selectedItem.name}</strong>
                <p>
                  {roomMap.get(selectedItem.room_id)?.name}
                  {furnitureMap.get(selectedItem.furniture_id) ? ` · ${furnitureMap.get(selectedItem.furniture_id).name}` : ''}
                  {selectedItem.sublocation ? ` · ${selectedItem.sublocation}` : ''}
                </p>
              </div>
              <MapPin size={18} />
            </div>
          ) : null}
        </Card>
      </div>

      {modal.open ? (
        <ItemModal
          key={modal.key}
          open={modal.open}
          onClose={closeModal}
          editing={modal.editing}
          initial={modal.initial}
          data={data}
          run={run}
        />
      ) : null}
    </div>
  )
}
