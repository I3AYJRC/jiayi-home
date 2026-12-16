import { useEffect, useMemo, useState } from 'react'
import {
  BellRing,
  Check,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  ExternalLink,
  House,
  KeyRound,
  LayoutGrid,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tags,
  Trash2,
  Upload,
  Users
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import {
  Avatar,
  Button,
  Card,
  ColorSwatches,
  Field,
  IconButton,
  Modal,
  PageHeader,
  Segmented,
  Switch,
  Tag
} from '../components/ui'
import { MEMBER_COLORS } from '../lib/house'
import { cn } from '../lib/utils'
import logoUrl from '../assets/icon.png'

const COLOR_OPTIONS = ['#E9A178', '#7FAE8E', '#7CA6C9', '#D3B66E', '#D98C8C', '#B7A1D6', '#D6A2B6', '#9CA8A2']

function MemberModal({ open, onClose, editing, data, run }) {
  const [name, setName] = useState(editing?.name || '')
  const [role, setRole] = useState(editing?.role || '家庭成员')
  const [color, setColor] = useState(editing?.color || MEMBER_COLORS[0])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!name.trim()) {
      setError('请填写成员姓名')
      return
    }
    setSaving(true)
    setError('')
    try {
      await run(
        'members.save',
        { id: editing?.id, name: name.trim(), role, color },
        { success: editing ? '成员信息已更新' : '成员已添加' }
      )
      onClose()
    } catch (submitError) {
      setError(submitError.message || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? '编辑家庭成员' : '添加家庭成员'}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>取消</Button>
          <Button onClick={submit} loading={saving}>保存</Button>
        </>
      }
    >
      <div className="form-stack">
        <div className="member-preview">
          <Avatar name={name || '家'} color={color} size="lg" />
          <div>
            <strong>{name || '家庭成员'}</strong>
            <span>{role}</span>
          </div>
        </div>
        <Field label="称呼" required>
          <input
            type="text"
            placeholder="例如：妈妈"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
          />
        </Field>
        <Field label="身份">
          <select value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="家庭管理员">家庭管理员</option>
            <option value="家庭成员">家庭成员</option>
          </select>
        </Field>
        <Field label="代表颜色">
          <ColorSwatches colors={MEMBER_COLORS} value={color} onChange={setColor} />
        </Field>
        {error ? <div className="form-error">{error}</div> : null}
      </div>
    </Modal>
  )
}

function CategoryModal({ open, onClose, editing, defaultKind, run }) {
  const [name, setName] = useState(editing?.name || '')
  const [kind, setKind] = useState(editing?.kind || defaultKind || 'expense')
  const [icon, setIcon] = useState(editing?.icon || '📦')
  const [color, setColor] = useState(editing?.color || COLOR_OPTIONS[0])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!name.trim()) {
      setError('请填写分类名称')
      return
    }
    setSaving(true)
    setError('')
    try {
      await run(
        'categories.save',
        { id: editing?.id, name: name.trim(), kind, icon: icon.trim() || '📦', color },
        { success: editing ? '分类已更新' : '分类已添加' }
      )
      onClose()
    } catch (submitError) {
      setError(submitError.message || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? '编辑分类' : '添加分类'}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>取消</Button>
          <Button onClick={submit} loading={saving}>保存</Button>
        </>
      }
    >
      <div className="form-stack">
        <div className="form-grid">
          <Field label="分类名称" required>
            <input
              type="text"
              placeholder="例如：宠物"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
            />
          </Field>
          <Field label="收支类型">
            <select value={kind} onChange={(event) => setKind(event.target.value)} disabled={!!editing}>
              <option value="expense">支出</option>
              <option value="income">收入</option>
            </select>
          </Field>
        </div>
        <Field label="图标（一个表情）">
          <input
            type="text"
            value={icon}
            maxLength={4}
            onChange={(event) => setIcon(event.target.value)}
          />
        </Field>
        <Field label="分类颜色">
          <ColorSwatches colors={COLOR_OPTIONS} value={color} onChange={setColor} />
        </Field>
        {error ? <div className="form-error">{error}</div> : null}
      </div>
    </Modal>
  )
}

function ReminderTypeModal({ open, onClose, editing, run }) {
  const [name, setName] = useState(editing?.name || '')
  const [icon, setIcon] = useState(editing?.icon || '🔔')
  const [color, setColor] = useState(editing?.color || '#7CA6C9')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!name.trim()) {
      setError('请填写提醒类型名称')
      return
    }
    setSaving(true)
    setError('')
    try {
      await run(
        'reminderTypes.save',
        { id: editing?.id, name: name.trim(), icon: icon.trim() || '🔔', color },
        { success: editing ? '提醒类型已更新' : '提醒类型已添加' }
      )
      onClose()
    } catch (submitError) {
      setError(submitError.message || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? '编辑提醒类型' : '添加提醒类型'}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>取消</Button>
          <Button onClick={submit} loading={saving}>保存</Button>
        </>
      }
    >
      <div className="form-stack">
        <div className="form-grid">
          <Field label="类型名称" required>
            <input
              type="text"
              placeholder="例如：复查"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
            />
          </Field>
          <Field label="图标（一个表情）">
            <input
              type="text"
              value={icon}
              maxLength={4}
              onChange={(event) => setIcon(event.target.value)}
            />
          </Field>
        </div>
        <Field label="类型颜色">
          <ColorSwatches colors={COLOR_OPTIONS} value={color} onChange={setColor} />
        </Field>
        {error ? <div className="form-error">{error}</div> : null}
      </div>
    </Modal>
  )
}

export default function AdminPage() {
  const { data, appInfo, run, confirm, setLayoutOpen, showToast, refreshAppInfo, openAssistant } = useApp()
  const { members, categories, reminderTypes, settings } = data
  const [tab, setTab] = useState('family')
  const [familyName, setFamilyName] = useState(settings.family_name || '我的家')
  const [memberModal, setMemberModal] = useState({ open: false, editing: null, key: 0 })
  const [categoryModal, setCategoryModal] = useState({ open: false, editing: null, kind: 'expense', key: 0 })
  const [typeModal, setTypeModal] = useState({ open: false, editing: null, key: 0 })
  const [updateResult, setUpdateResult] = useState(null)
  const [checkingUpdate, setCheckingUpdate] = useState(false)
  const [relayUrl, setRelayUrl] = useState(
    settings.ai_relay_url || appInfo?.ai?.relayUrl || ''
  )
  const [aiModel, setAiModel] = useState(settings.ai_model || appInfo?.ai?.model || 'deepseek-flash')
  const [fallbackKey, setFallbackKey] = useState('')
  const [savingAi, setSavingAi] = useState(false)
  const [testingAi, setTestingAi] = useState(false)

  const aiStatus = appInfo?.ai || { relayConfigured: false, hasDirectKey: false, relayUrl: '', model: aiModel }

  useEffect(() => {
    setRelayUrl(settings.ai_relay_url || appInfo?.ai?.relayUrl || '')
    setAiModel(settings.ai_model || appInfo?.ai?.model || 'deepseek-flash')
  }, [settings.ai_relay_url, settings.ai_model, appInfo?.ai?.relayUrl, appInfo?.ai?.model])

  const expenseCategories = useMemo(
    () => categories.filter((category) => category.kind === 'expense'),
    [categories]
  )
  const incomeCategories = useMemo(
    () => categories.filter((category) => category.kind === 'income'),
    [categories]
  )

  const saveFamilyName = async () => {
    if (!familyName.trim()) {
      showToast('家庭名称不能为空', 'error')
      return
    }
    if (familyName.trim() === settings.family_name) return
    await run('settings.update', { family_name: familyName.trim() }, { success: '家庭名称已更新' })
  }

  const updatePreference = async (key, value) => {
    await run('settings.update', { [key]: value })
  }

  const removeMember = async (member) => {
    const ok = await confirm({
      title: '删除这位成员？',
      message: `将删除家庭成员「${member.name}」。如果成员仍有关联的账目、提醒或物品，将无法删除。`,
      confirmLabel: '删除',
      danger: true
    })
    if (!ok) return
    try {
      await run('members.delete', { id: member.id }, { success: '成员已删除' })
    } catch {
      // toast already shown
    }
  }

  const removeCategory = async (category) => {
    const ok = await confirm({
      title: '删除这个分类？',
      message: `将删除分类「${category.name}」。该分类下仍有关联账目时无法删除。`,
      confirmLabel: '删除',
      danger: true
    })
    if (!ok) return
    try {
      await run('categories.delete', { id: category.id }, { success: '分类已删除' })
    } catch {
      // toast already shown
    }
  }

  const removeType = async (type) => {
    const ok = await confirm({
      title: '删除这个提醒类型？',
      message: `将删除提醒类型「${type.name}」。该类型下仍有提醒时无法删除。`,
      confirmLabel: '删除',
      danger: true
    })
    if (!ok) return
    try {
      await run('reminderTypes.delete', { id: type.id }, { success: '提醒类型已删除' })
    } catch {
      // toast already shown
    }
  }

  const checkUpdate = async () => {
    setCheckingUpdate(true)
    try {
      const result = await run('app.checkUpdate', null, { refresh: false })
      setUpdateResult(result)
      if (!result.ok) showToast(result.message || '检查更新失败', 'error')
    } catch {
      // toast already shown
    } finally {
      setCheckingUpdate(false)
    }
  }

  const openUrl = async (url) => {
    if (!url) return
    try {
      await run('app.openExternal', { url }, { refresh: false })
    } catch {
      // toast already shown
    }
  }

  const backup = async () => {
    const result = await run('app.backup', null, { refresh: false })
    if (result && !result.canceled) showToast(`备份已保存到 ${result.filePath}`, 'success')
  }

  const restore = async () => {
    const result = await run('app.restore', null, { refresh: false })
    if (result && result.restarting) showToast('正在恢复数据并重启应用…', 'info')
  }

  const resetSample = async () => {
    const ok = await confirm({
      title: '恢复示例数据？',
      message: '当前账本、提醒、物品和户型会被示例数据替换。',
      detail: '你手动添加的数据将无法找回，建议先备份。',
      confirmLabel: '恢复示例',
      danger: true
    })
    if (!ok) return
    try {
      await run('data.resetSample', null, { success: '已恢复示例数据' })
    } catch {
      // toast already shown
    }
  }

  const clearData = async () => {
    const ok = await confirm({
      title: '清空业务数据？',
      message: '将删除所有账目、提醒、提醒记录、物品、房间和家具。',
      detail: '成员、分类和提醒类型会保留。建议先备份。',
      confirmLabel: '清空数据',
      danger: true
    })
    if (!ok) return
    try {
      await run('data.clear', null, { success: '业务数据已清空' })
    } catch {
      // toast already shown
    }
  }

  const testNotification = async () => {
    await run('app.testNotification', null, { refresh: false, success: '测试通知已发送' })
  }

  const saveAiSettings = async () => {
    setSavingAi(true)
    try {
      await run(
        'settings.update',
        { ai_relay_url: relayUrl.trim(), ai_model: aiModel.trim() || 'deepseek-flash' },
        { refreshAppInfo: true, success: 'AI 设置已保存' }
      )
    } catch {
      // toast already shown
    } finally {
      setSavingAi(false)
    }
  }

  const saveFallbackKey = async () => {
    if (!fallbackKey.trim()) {
      showToast('请先填写备用 Key', 'info')
      return
    }
    setSavingAi(true)
    try {
      await run('ai.setApiKey', { key: fallbackKey.trim() }, { refresh: false, refreshAppInfo: true, success: '备用 Key 已加密保存' })
      setFallbackKey('')
    } catch {
      // toast already shown
    } finally {
      setSavingAi(false)
    }
  }

  const clearFallbackKey = async () => {
    try {
      await run('ai.clearApiKey', null, { refresh: false, refreshAppInfo: true, success: '备用 Key 已清除' })
    } catch {
      // toast already shown
    }
  }

  const testAi = async () => {
    setTestingAi(true)
    try {
      const result = await run(
        'ai.chat',
        {
          messages: [
            { role: 'system', content: '你是一个简洁的中文助手。请只回复“连接正常”。' },
            { role: 'user', content: '测试连接' }
          ],
          max_tokens: 32
        },
        { refresh: false, silent: true }
      )
      showToast(result.content || 'AI 连接正常', 'success')
    } catch (error) {
      showToast(error.message || 'AI 连接失败', 'error')
    } finally {
      setTestingAi(false)
    }
  }

  return (
    <div className="page admin-page">
      <PageHeader
        eyebrow="ADMIN SPACE"
        title="管理中心"
        subtitle="维护家庭资料、提醒类型、数据备份和应用设置。"
        actions={
          <Button variant="secondary" icon={House} onClick={() => setLayoutOpen(true)}>
            编辑户型
          </Button>
        }
      />

      <div className="admin-tabs">
        <Segmented
          options={[
            { value: 'family', label: '家庭与分类', icon: Users },
            { value: 'types', label: '提醒类型', icon: BellRing },
            { value: 'data', label: '数据与更新', icon: Database },
            { value: 'ai', label: 'AI 服务', icon: Sparkles }
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>

      {tab === 'family' && (
        <div className="admin-content">
          <Card className="settings-card">
            <div className="settings-card-head">
              <div>
                <h2>家庭名称</h2>
                <p>显示在首页和成员资料里。</p>
              </div>
              <House size={20} color="#8A9A92" />
            </div>
            <div className="family-name-row">
              <input
                type="text"
                value={familyName}
                onChange={(event) => setFamilyName(event.target.value)}
                placeholder="我的家"
              />
              <Button variant="secondary" onClick={saveFamilyName}>保存名称</Button>
            </div>
          </Card>

          <div className="settings-two-columns">
            <Card className="settings-card">
              <div className="settings-card-head">
                <div>
                  <h2>家庭成员</h2>
                  <p>账目、提醒和物品都可以关联到家庭成员。</p>
                </div>
                <Button variant="secondary" size="sm" icon={Plus} onClick={() => setMemberModal({ open: true, editing: null, key: Date.now() })}>
                  添加成员
                </Button>
              </div>
              <div className="manage-list">
                {members.map((member) => (
                  <div key={member.id} className="manage-row">
                    <Avatar name={member.name} color={member.color} />
                    <div className="manage-row-main">
                      <strong>{member.name}</strong>
                      <span>{member.role}</span>
                    </div>
                    <div className="row-actions">
                      <IconButton
                        label="编辑成员"
                        icon={Pencil}
                        onClick={() => setMemberModal({ open: true, editing: member, key: Date.now() })}
                      />
                      <IconButton
                        label="删除成员"
                        icon={Trash2}
                        variant="danger"
                        onClick={() => removeMember(member)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="settings-card">
              <div className="settings-card-head">
                <div>
                  <h2>账本分类</h2>
                  <p>让每一笔收支都能落到合适的类别里。</p>
                </div>
                <Tags size={20} color="#8A9A92" />
              </div>
              {[
                { key: 'expense', label: '支出分类', items: expenseCategories },
                { key: 'income', label: '收入分类', items: incomeCategories }
              ].map((group) => (
                <div key={group.key} className="category-group">
                  <div className="category-group-head">
                    <strong>{group.label}</strong>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setCategoryModal({ open: true, editing: null, kind: group.key, key: Date.now() })}
                    >
                      <Plus size={14} /> 添加
                    </button>
                  </div>
                  <div className="category-chip-grid">
                    {group.items.map((category) => (
                      <div key={category.id} className="category-chip">
                        <span className="category-chip-icon" style={{ backgroundColor: `${category.color}22` }}>
                          {category.icon}
                        </span>
                        <span className="category-chip-name">{category.name}</span>
                        {category.builtin ? <span className="builtin-mark">内置</span> : null}
                        <div className="category-chip-actions">
                          <button
                            type="button"
                            aria-label="编辑分类"
                            onClick={() => setCategoryModal({ open: true, editing: category, kind: category.kind, key: Date.now() })}
                          >
                            <Pencil size={13} />
                          </button>
                          {!category.builtin ? (
                            <button
                              type="button"
                              aria-label="删除分类"
                              onClick={() => removeCategory(category)}
                            >
                              <Trash2 size={13} />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </Card>
          </div>
        </div>
      )}

      {tab === 'types' && (
        <div className="admin-content">
          <Card className="settings-card">
            <div className="settings-card-head">
              <div>
                <h2>提醒类型</h2>
                <p>除了“用药”和“事务”，你还可以添加自己的提醒类型。</p>
              </div>
              <Button variant="secondary" size="sm" icon={Plus} onClick={() => setTypeModal({ open: true, editing: null, key: Date.now() })}>
                添加类型
              </Button>
            </div>
            <div className="type-manage-grid">
              {reminderTypes.map((type) => (
                <div key={type.id} className="type-manage-card">
                  <span className="type-manage-icon" style={{ backgroundColor: `${type.color}20` }}>
                    {type.icon}
                  </span>
                  <div>
                    <strong>{type.name}</strong>
                    <span>{type.builtin ? '内置类型' : '自定义类型'}</span>
                  </div>
                  {!type.builtin ? (
                    <div className="row-actions">
                      <IconButton
                        label="编辑类型"
                        icon={Pencil}
                        onClick={() => setTypeModal({ open: true, editing: type, key: Date.now() })}
                      />
                      <IconButton
                        label="删除类型"
                        icon={Trash2}
                        variant="danger"
                        onClick={() => removeType(type)}
                      />
                    </div>
                  ) : (
                    <Tag tone="muted">内置</Tag>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'data' && (
        <div className="admin-content">
          <div className="settings-two-columns">
            <Card className="settings-card">
              <div className="settings-card-head">
                <div>
                  <h2>使用习惯</h2>
                  <p>后台提醒和启动方式。</p>
                </div>
                <ShieldCheck size={20} color="#8A9A92" />
              </div>
              <div className="setting-row">
                <div>
                  <strong>关闭窗口后仍在后台提醒</strong>
                  <span>关闭主窗口时最小化到系统托盘，提醒继续工作。可从托盘菜单退出。</span>
                </div>
                <Switch
                  checked={!!settings.close_to_tray}
                  onChange={(value) => updatePreference('close_to_tray', value)}
                  label="关闭窗口后仍在后台提醒"
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>开机自动启动</strong>
                  <span>开机后静默启动到托盘。打包安装版本生效。</span>
                </div>
                <Switch
                  checked={!!settings.auto_launch}
                  onChange={(value) => updatePreference('auto_launch', value)}
                  label="开机自动启动"
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>测试系统通知</strong>
                  <span>立即发送一条系统通知，检查提醒是否能正常弹出。</span>
                </div>
                <Button variant="secondary" size="sm" icon={BellRing} onClick={testNotification}>
                  发送测试
                </Button>
              </div>
            </Card>

            <Card className="settings-card">
              <div className="settings-card-head">
                <div>
                  <h2>数据备份</h2>
                  <p>备份文件包含账本、提醒、物品和户型数据。</p>
                </div>
                <Database size={20} color="#8A9A92" />
              </div>
              <div className="data-action-grid">
                <Button variant="secondary" icon={Download} onClick={backup}>备份数据</Button>
                <Button variant="secondary" icon={Upload} onClick={restore}>恢复数据</Button>
                <Button variant="ghost" icon={RefreshCw} onClick={resetSample}>恢复示例数据</Button>
                <Button variant="ghost" icon={Trash2} className="danger-text" onClick={clearData}>清空业务数据</Button>
              </div>
              <p className="settings-note">
                备份默认保存在“文档”文件夹，扩展名为 .db。恢复数据会让应用重启。
              </p>
            </Card>
          </div>

          <Card className="settings-card update-card">
            <div className="settings-card-head">
              <div>
                <h2>版本与更新</h2>
                <p>当前版本 {appInfo?.version ? `v${appInfo.version}` : '未知'}。检查 GitHub 上的最新安装包。</p>
              </div>
              <Cloud size={20} color="#8A9A92" />
            </div>
            <div className="update-row">
              <Button variant="secondary" icon={RefreshCw} loading={checkingUpdate} onClick={checkUpdate}>
                检查更新
              </Button>
              {appInfo?.repositoryConfigured ? (
                <Button variant="ghost" icon={ExternalLink} onClick={() => openUrl(appInfo.repository)}>
                  打开源码仓库
                </Button>
              ) : (
                <span className="settings-inline-muted">尚未绑定 GitHub 仓库</span>
              )}
            </div>
            {updateResult ? (
              <div className="update-result">
                {!updateResult.configured ? (
                  <p>{updateResult.message}</p>
                ) : updateResult.noRelease ? (
                  <p>{updateResult.message}</p>
                ) : !updateResult.ok ? (
                  <p className="update-error">{updateResult.message}</p>
                ) : updateResult.hasUpdate ? (
                  <>
                    <div className="update-headline">
                      <Sparkles size={17} />
                      <strong>发现新版本 v{updateResult.latestVersion}</strong>
                    </div>
                    {updateResult.latestName ? <p>{updateResult.latestName}</p> : null}
                    {updateResult.notes ? <pre>{updateResult.notes}</pre> : null}
                    <Button icon={Download} onClick={() => openUrl(updateResult.releaseUrl)}>
                      打开下载页面
                    </Button>
                  </>
                ) : (
                  <p className="update-ok">
                    <CheckCircle2 size={16} /> 当前已是最新版本
                  </p>
                )}
              </div>
            ) : null}
          </Card>

          <Card className="settings-card about-card">
            <div className="about-mark">
              <img src={logoUrl} alt="家忆" />
            </div>
            <div>
              <h2>家忆</h2>
              <p>把家庭的账、提醒和物品位置，放进一个看得见的地方。</p>
              <span>本地 SQLite · Electron · Three.js · DeepSeek</span>
            </div>
          </Card>
        </div>
      )}

      {tab === 'ai' && (
        <div className="admin-content">
          <Card className="settings-card ai-settings-card">
            <div className="settings-card-head">
              <div>
                <h2>AI 服务</h2>
                <p>小忆的文本理解、提醒解析和拍照识别由 DeepSeek 提供。</p>
              </div>
              <Sparkles size={20} color="#D68C6A" />
            </div>
            <div className="ai-status-grid">
              <div className="ai-status-tile">
                <span>当前模型</span>
                <strong>{aiStatus.model || aiModel}</strong>
              </div>
              <div className="ai-status-tile">
                <span>中转服务</span>
                <strong>{aiStatus.relayConfigured ? '已配置' : '未配置'}</strong>
              </div>
              <div className="ai-status-tile">
                <span>本机备用 Key</span>
                <strong>{aiStatus.hasDirectKey ? '已保存' : '未设置'}</strong>
              </div>
            </div>
            <div className="ai-settings-form">
              <Field
                label="AI 中转服务地址"
                hint="安装包里只保存这个地址；DeepSeek Key 保存在服务端，不会下发给用户。"
              >
                <input
                  type="text"
                  placeholder="https://your-worker.workers.dev/v1/chat"
                  value={relayUrl}
                  onChange={(event) => setRelayUrl(event.target.value)}
                />
              </Field>
              <Field label="模型名称" hint="默认 deepseek-flash，支持文本和图片。">
                <input
                  type="text"
                  value={aiModel}
                  onChange={(event) => setAiModel(event.target.value)}
                />
              </Field>
              <div className="ai-form-actions">
                <Button variant="secondary" onClick={saveAiSettings} loading={savingAi}>
                  保存 AI 设置
                </Button>
                <Button
                  variant="ghost"
                  icon={Sparkles}
                  loading={testingAi}
                  disabled={!aiStatus.relayConfigured && !aiStatus.hasDirectKey}
                  onClick={testAi}
                >
                  测试 AI 连接
                </Button>
              </div>
            </div>
          </Card>

          <Card className="settings-card">
            <div className="settings-card-head">
              <div>
                <h2>本机备用 Key</h2>
                <p>中转服务暂时不可用时，小忆会使用这里保存的 Key。它只保存在这台电脑上。</p>
              </div>
              <KeyRound size={20} color="#8A9A92" />
            </div>
            <div className="fallback-key-row">
              <input
                type="password"
                placeholder={aiStatus.hasDirectKey ? '已保存，输入新的 Key 可替换' : 'sk-...'}
                value={fallbackKey}
                onChange={(event) => setFallbackKey(event.target.value)}
                autoComplete="off"
              />
              <Button variant="secondary" onClick={saveFallbackKey}>保存</Button>
              {aiStatus.hasDirectKey ? (
                <Button variant="ghost" className="danger-text" onClick={clearFallbackKey}>清除</Button>
              ) : null}
            </div>
            <p className="settings-note">
              Key 会用系统加密能力保存在本机，不会显示在界面或提交到 Git。请不要把 Key 原文发给任何人。
            </p>
          </Card>

          <Card className="settings-card ai-policy-card">
            <div className="ai-policy-icon">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h2>数据与隐私</h2>
              <p>
                家庭账本、提醒和物品清单都保存在本机 SQLite 数据库里。使用 AI 时，只发送完成当前指令所需的文字或图片，
                不会把整个数据库上传到云端；图片识别由 DeepSeek 服务处理。
              </p>
            </div>
          </Card>
        </div>
      )}

      {memberModal.open ? (
        <MemberModal
          key={memberModal.key}
          open={memberModal.open}
          onClose={() => setMemberModal((current) => ({ ...current, open: false }))}
          editing={memberModal.editing}
          data={data}
          run={run}
        />
      ) : null}
      {categoryModal.open ? (
        <CategoryModal
          key={categoryModal.key}
          open={categoryModal.open}
          onClose={() => setCategoryModal((current) => ({ ...current, open: false }))}
          editing={categoryModal.editing}
          defaultKind={categoryModal.kind}
          run={run}
        />
      ) : null}
      {typeModal.open ? (
        <ReminderTypeModal
          key={typeModal.key}
          open={typeModal.open}
          onClose={() => setTypeModal((current) => ({ ...current, open: false }))}
          editing={typeModal.editing}
          run={run}
        />
      ) : null}
    </div>
  )
}
