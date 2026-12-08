import { useState } from 'react'
import { Button, Space, Modal, Input } from 'antd'
import type { AuditAction } from '@/types/admin'

const REASON_ACTIONS: Partial<Record<AuditAction, string>> = {
  reject: '驳回原因',
  takedown: '下架原因',
}

interface ProfileActionsProps {
  auditStatus: number
  takedownReviewPending?: boolean
  /** Apply a status-changing moderation action. */
  onAction: (action: AuditAction, reason?: string) => void | Promise<void>
  /** Open the edit form. */
  onEdit?: () => void
  onBack: () => void
}

/**
 * Status-aware moderation action bar shared by the player/team audit detail pages.
 * - 0 待审核: 通过 / 驳回 / 下架
 * - 1 已通过: 下架 / 驳回
 * - 2 已驳回: 通过 / 下架
 * - 3 已下架: 重新上架；用户重提后可通过或驳回
 * 编辑 and 返回 are always available.
 */
export default function ProfileActions({ auditStatus, takedownReviewPending, onAction, onEdit, onBack }: ProfileActionsProps) {
  const [pending, setPending] = useState<AuditAction | null>(null)
  const [reason, setReason] = useState('')

  const meta = pending ? REASON_ACTIONS[pending] : null
  const reasonMissing = !!meta && !reason.trim()

  const openReason = (action: AuditAction) => {
    setReason('')
    setPending(action)
  }

  const confirm = async () => {
    if (!pending || reasonMissing) return
    await onAction(pending, reason.trim() || undefined)
    setPending(null)
  }

  return (
    <>
      <Space wrap>
        {onEdit && <Button onClick={onEdit}>编辑</Button>}
        {auditStatus === 0 && (
          <Button type="primary" onClick={() => onAction('approve')}>通过</Button>
        )}
        {(auditStatus === 0 || auditStatus === 1 || (auditStatus === 3 && takedownReviewPending)) && (
          <Button danger onClick={() => openReason('reject')}>驳回</Button>
        )}
        {auditStatus === 2 && (
          <Button type="primary" onClick={() => onAction('approve')}>通过</Button>
        )}
        {auditStatus === 3 && (
          <Button type="primary" onClick={() => onAction('approve')}>{takedownReviewPending ? '通过并上架' : '重新上架'}</Button>
        )}
        {auditStatus !== 3 && <Button danger onClick={() => openReason('takedown')}>下架</Button>}
        <Button onClick={onBack}>返回</Button>
      </Space>

      <Modal
        title={meta}
        open={!!meta}
        onOk={confirm}
        onCancel={() => setPending(null)}
        okButtonProps={{ disabled: reasonMissing }}
        destroyOnClose
      >
        <Input.TextArea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="请输入原因"
        />
      </Modal>
    </>
  )
}
