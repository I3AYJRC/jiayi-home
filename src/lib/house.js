export const GRID_COLS = 24
export const GRID_ROWS = 16
export const GRID_CELL_METERS = 0.5

export const FURNITURE_TYPES = {
  sofa: { label: '沙发', icon: '🛋️', w: 4, h: 2, color: '#D9B99B' },
  coffee_table: { label: '茶几', icon: '☕', w: 3, h: 2, color: '#B48B64' },
  tv_cabinet: { label: '电视柜', icon: '📺', w: 4, h: 1, color: '#C7A883' },
  shoe_cabinet: { label: '鞋柜', icon: '👟', w: 2, h: 1, color: '#B99472' },
  fridge: { label: '冰箱', icon: '🧊', w: 2, h: 2, color: '#DDE2E0' },
  cabinet: { label: '橱柜', icon: '🗄️', w: 3, h: 2, color: '#D3BC9D' },
  dining_table: { label: '餐桌', icon: '🍽️', w: 4, h: 3, color: '#C49A74' },
  chair: { label: '椅子', icon: '🪑', w: 2, h: 2, color: '#9C8B7B' },
  bed: { label: '双人床', icon: '🛏️', w: 4, h: 6, color: '#C8A98C' },
  single_bed: { label: '单人床', icon: '🛏️', w: 3, h: 5, color: '#B8C7D6' },
  wardrobe: { label: '衣柜', icon: '🚪', w: 3, h: 2, color: '#B99573' },
  nightstand: { label: '床头柜', icon: '🪞', w: 2, h: 2, color: '#C2A07B' },
  washing_machine: { label: '洗衣机', icon: '🌀', w: 2, h: 2, color: '#D8DDDA' },
  bath_cabinet: { label: '浴室柜', icon: '🪥', w: 2, h: 1, color: '#CBD8D5' },
  desk: { label: '书桌', icon: '🖥️', w: 4, h: 2, color: '#C6A27D' },
  bookcase: { label: '书架', icon: '📚', w: 2, h: 1, color: '#9E7B5A' },
  storage_cabinet: { label: '储物柜', icon: '📦', w: 3, h: 2, color: '#B2A58E' },
  medicine_box: { label: '药箱', icon: '💊', w: 2, h: 1, color: '#D8CFC2' }
}

export const FURNITURE_TYPE_LIST = Object.entries(FURNITURE_TYPES).map(([value, item]) => ({
  value,
  ...item
}))

export const ROOM_COLOR_OPTIONS = [
  { name: '暖沙', value: '#F1DCC2' },
  { name: '豆绿', value: '#DDE8DA' },
  { name: '雾蓝', value: '#DCE7E4' },
  { name: '杏粉', value: '#F0D9D9' },
  { name: '淡紫', value: '#E4DEED' },
  { name: '谷黄', value: '#E5E0C9' }
]

export const ITEM_CATEGORY_OPTIONS = [
  '电子',
  '日用品',
  '药品',
  '医疗用品',
  '证件',
  '食品',
  '工具',
  '家居',
  '衣物',
  '文具',
  '其他'
]

export const ITEM_UNIT_OPTIONS = ['个', '件', '盒', '瓶', '袋', '张', '根', '把', '串', '支', '本', '套']

export const ITEM_CATEGORY_COLORS = {
  电子: '#5C8AB5',
  日用品: '#D3B66E',
  药品: '#D98C8C',
  医疗用品: '#C98D96',
  证件: '#8A7CB8',
  食品: '#7FAE8E',
  工具: '#9C8B7B',
  家居: '#7CA6C9',
  衣物: '#D6A2B6',
  文具: '#B7A1D6',
  其他: '#9CA8A2'
}

export const ITEM_CATEGORY_ICONS = {
  电子: '🔌',
  日用品: '🧴',
  药品: '💊',
  医疗用品: '🩺',
  证件: '🪪',
  食品: '🍎',
  工具: '🧰',
  家居: '🛋️',
  衣物: '👕',
  文具: '✏️',
  其他: '📦'
}

export const MEMBER_COLORS = ['#2F6F5E', '#D68C6A', '#8A7CB8', '#7CA6C9', '#D4A13F', '#B7708B', '#6B8E6E']

export function itemCategoryColor(category) {
  return ITEM_CATEGORY_COLORS[category] || ITEM_CATEGORY_COLORS.其他
}

export function itemCategoryIcon(category) {
  return ITEM_CATEGORY_ICONS[category] || ITEM_CATEGORY_ICONS.其他
}
