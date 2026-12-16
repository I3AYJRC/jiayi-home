import { useState } from 'react'
import {
  ArrowRight,
  BellRing,
  Boxes,
  Sparkles,
  Wallet
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Button, Modal } from './ui'
import logoUrl from '../assets/icon.png'

const STEPS = [
  {
    icon: Wallet,
    title: '记下家里的每一笔',
    description: '支出、收入都能按成员和分类整理，月底回看时更清楚。'
  },
  {
    icon: BellRing,
    title: '让重要的事准时响起',
    description: '吃药、缴费、家务都可以设置提醒，到点弹出系统通知。'
  },
  {
    icon: Boxes,
    title: '找东西，不用再翻遍每个抽屉',
    description: '在 3D 房屋里登记物品位置，问小忆一句就能定位到它。'
  }
]

export default function Onboarding() {
  const { data, run } = useApp()
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)

  if (!data) return null

  const finish = async () => {
    setSaving(true)
    try {
      await run('settings.update', { onboarding_done: true }, { refresh: true })
    } catch {
      // Toast is shown by run; the guide will stay open for retry.
    } finally {
      setSaving(false)
    }
  }

  const current = STEPS[step]
  const Icon = current.icon

  return (
    <Modal
      open
      onClose={finish}
      title="欢迎回家"
      subtitle="家忆已经准备好了示例家庭数据，你可以先四处看看。"
      size="md"
      footer={
        <>
          {step > 0 ? (
            <Button variant="ghost" onClick={() => setStep((value) => value - 1)}>
              上一步
            </Button>
          ) : (
            <span className="onboarding-skip">使用说明随时可以在管理中心找到</span>
          )}
          {step < STEPS.length - 1 ? (
            <Button onClick={() => setStep((value) => value + 1)}>
              下一步
              <ArrowRight size={16} />
            </Button>
          ) : (
            <Button onClick={finish} loading={saving} icon={Sparkles}>
              开始探索
            </Button>
          )}
        </>
      }
    >
      <div className="onboarding">
        <div className="onboarding-brand">
          <img src={logoUrl} alt="家忆" />
          <div>
            <span>家忆 · 家庭记忆管家</span>
            <strong>把家里的账、提醒和物品，放进一个看得见的地方。</strong>
          </div>
        </div>
        <div className="onboarding-progress">
          {STEPS.map((item, index) => (
            <span key={item.title} className={index <= step ? 'active' : ''} />
          ))}
        </div>
        <div className="onboarding-slide">
          <div className="onboarding-slide-icon">
            <Icon size={28} />
          </div>
          <div>
            <span className="onboarding-step">第 {step + 1} 步 / 共 {STEPS.length} 步</span>
            <h3>{current.title}</h3>
            <p>{current.description}</p>
          </div>
        </div>
        <div className="onboarding-ai-note">
          <Sparkles size={16} />
          <span>右上角的“小忆”是你的 AI 家庭管家，可以帮你找东西、记账、设置提醒和识别照片。</span>
        </div>
      </div>
    </Modal>
  )
}
