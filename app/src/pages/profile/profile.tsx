import { useEffect, useRef, useState } from 'react'
import { Canvas, View, Text } from '@tarojs/components'
import Taro, { useDidHide, useDidShow } from '@tarojs/taro'
import { cancelChatReminder } from '@/utils/chat-reminder'
import { Badge, Button, Checkbox, Grid } from '@nutui/nutui-react-taro'
import AppTabbar from '@/components/app-tabbar/app-tabbar'
import { useAuthStore, authStore } from '@/stores/auth'
import { useShallow } from 'zustand/react/shallow'
import { getMyPlayer, submitPlayerForReview, cancelPlayerReview } from '@/services/player.service'
import { getMyAgent, cancelAgentReview } from '@/services/agent.service'
import type { OwnedAgent } from '@/types/agent'
import { getMyTeam, submitTeamForReview, cancelTeamReview } from '@/services/team.service'
import { getMembershipNotificationCounts } from '@/services/team-member.service'
import { getApplicationsUnreadCount } from '@/services/application.service'
import { getProfileViewsUnreadCount } from '@/services/profile-view.service'
import * as authService from '@/services/auth.service'
import { executeWithLoading } from '@/utils/toast'
import { getErrorMessage } from '@/utils/error'
import { resumeMatchReminder } from '@/utils/match-reminder-route'
import { resumeProfileReview } from '@/utils/profile-review-route'
import { resumeJobReminder } from '@/utils/job-reminder-route'
import ProfileReviewAction from '@/components/profile-review-action/profile-review-action'
import { UserType } from '@/types'
import type { PlayerProfile, TeamProfile, LoginResponse, MembershipNotificationCounts } from '@/types'
import H5LoginForm from '@/components/h5-login-form/H5LoginForm'
import PhoneLoginForm from '@/components/phone-login-form/PhoneLoginForm'
import BrandLogo from '@/components/brand-logo/brand-logo'
import { PRODUCT_VERSION } from '@/generated/version'
import ProfileHeader from './profile-header'
import AvatarSetupPopup from './avatar-setup-popup'
import { AVATAR_RESIZE_CANVAS_ID, useProfileAvatar, type AvatarSelection } from './use-profile-avatar'
import RoleSwitchPopup from './role-switch-popup'
import NicknameDialog from './nickname-dialog'
import { hasSavedPlayerDetails } from './player-details-hint'
import {
  type GridItemConfig,
  PLAYER_MAIN_GRID, PLAYER_OTHER_GRID,
  TEAM_MAIN_GRID, TEAM_OTHER_GRID,
  AGENT_MAIN_GRID, AGENT_OTHER_GRID,
  ADMIN_MAIN_GRID, ADMIN_OTHER_GRID,
} from './profile-grid-config'
import './profile.scss'

// Build the auth store payload from a login response (shared by the WeChat
// phone-number and phone/H5 login flows).
const authStateFromLogin = (res: LoginResponse) => ({
  token: res.token,
  userId: res.userId,
  userType: res.userType,
  roles: res.roles ?? [],
  isGuest: false,
  nickname: res.nickname ?? null,
  phone: res.phone ?? null,
  avatarUrl: res.avatarUrl ?? null,
})

const AUDIT_BADGES = {
  approved: { label: '已认证', color: 'var(--tifo-color-brand-field)', cls: 'approved' },
  pending: { label: '审核中', color: 'var(--tifo-color-brand-accent)', cls: 'pending' },
  submit: { label: '提交审核', color: 'var(--tifo-color-brand-deep)', cls: 'default' },
  rejected: { label: '已驳回', color: 'var(--nutui-color-danger)', cls: 'danger', dot: true },
}
type GridStatusConfig = {
  label: string
  color: string
  cls: string
  dot?: boolean
  onClick?: () => void
}

interface GetPhoneNumberEvent {
  detail: { code?: string; errMsg?: string }
}

export default function ProfilePage() {
  const { token, userId, nickname, userType, isGuest, clearAuth, setAuth } = useAuthStore(
    useShallow((s) => ({
      token: s.token,
      userId: s.userId,
      nickname: s.nickname,
      userType: s.userType,
      isGuest: s.isGuest,
      clearAuth: s.clearAuth,
      setAuth: s.setAuth,
    })),
  )
  const [profile, setProfile] = useState<PlayerProfile | null>(null)
  const [agentProfile, setAgentProfile] = useState<OwnedAgent | null>(null)
  const agentProfileRequest = useRef(0)
  const [teamProfile, setTeamProfile] = useState<TeamProfile | null>(null)
  const [nicknameDialogVisible, setNicknameDialogVisible] = useState(false)
  const [nicknameInput, setNicknameInput] = useState('')
  const [rolePopupVisible, setRolePopupVisible] = useState(false)
  const [avatarSetupUserId, setAvatarSetupUserId] = useState<number | null>(null)
  const avatarSetupVisible = !!token && !isGuest && avatarSetupUserId !== null && avatarSetupUserId === userId
  const { isSavingAvatar, saveAvatar } = useProfileAvatar()
  const roleCheckSequence = useRef(0)
  const [notif, setNotif] = useState<MembershipNotificationCounts>({ invitations: 0, joinRequests: 0 })
  const [viewsUnread, setViewsUnread] = useState(0)
  const viewsRequest = useRef(0)
  const [appsUnread, setAppsUnread] = useState(0)
  const [passwordLoginVisible, setPasswordLoginVisible] = useState(false)
  const [agreementAccepted, setAgreementAccepted] = useState(false)
  const [cardSeenUserId, setCardSeenUserId] = useState<number | null>(null)
  const cardSeenKey = userId ? `tifo_status_card_seen_${userId}` : ''

  useEffect(() => {
    let seen = false
    try { seen = !!cardSeenKey && Taro.getStorageSync(cardSeenKey) === true } catch {}
    setCardSeenUserId(seen ? userId : null)
  }, [cardSeenKey, userId])

  const refreshNotifications = async (hasToken = !!token) => {
    const request = ++viewsRequest.current
    setViewsUnread(0)
    if (!hasToken) {
      setNotif({ invitations: 0, joinRequests: 0 })
      setViewsUnread(0)
      setAppsUnread(0)
      return
    }
    try {
      setNotif(await getMembershipNotificationCounts())
    } catch {
      setNotif({ invitations: 0, joinRequests: 0 })
    }
    try {
      const { count } = await getProfileViewsUnreadCount()
      if (request === viewsRequest.current) setViewsUnread(count)
    } catch {
      if (request === viewsRequest.current) setViewsUnread(0)
    }
    try {
      setAppsUnread((await getApplicationsUnreadCount()).count)
    } catch {
      setAppsUnread(0)
    }
  }

  const refreshProfile = async (nextUserType = userType, hasToken = !!token) => {
    const request = ++agentProfileRequest.current
    if (!hasToken) {
      setProfile(null)
      setTeamProfile(null)
      setAgentProfile(null)
      return
    }

    if (nextUserType === UserType.Agent) {
      setProfile(null)
      setTeamProfile(null)
      const session = authStore.getState()
      const agent = await getMyAgent().catch(() => null)
      if (request === agentProfileRequest.current && authStore.getState().token === session.token) {
        setAgentProfile(agent)
      }
      return
    }
    setAgentProfile(null)
    if (nextUserType === UserType.Player) {
      setTeamProfile(null)
      try {
        setProfile(await getMyPlayer())
      } catch {
        setProfile(null)
      }
    } else if (nextUserType === UserType.Team) {
      setProfile(null)
      try {
        setTeamProfile(await getMyTeam())
      } catch {
        setTeamProfile(null)
      }
    } else {
      setProfile(null)
      setTeamProfile(null)
    }
  }

  const promptRoleCreation = () => {
    const { token: currentToken, isGuest: currentIsGuest, roles } = authStore.getState()
    setRolePopupVisible(!!currentToken && !currentIsGuest && roles.length === 0)
  }

  const closeRolePopup = () => {
    roleCheckSequence.current += 1
    setRolePopupVisible(false)
  }

  useEffect(() => () => { roleCheckSequence.current += 1 }, [])
  useDidHide(closeRolePopup)

  useDidShow(async () => {
    const sequence = ++roleCheckSequence.current
    const session = authStore.getState()
    refreshProfile()
    refreshNotifications()
    if (avatarSetupVisible) return
    await session.refreshAuth()
    const current = authStore.getState()
    if (sequence !== roleCheckSequence.current || session.token !== current.token || session.userId !== current.userId) return
    promptRoleCreation()
  })

  const handleLogout = () => {
    setAgreementAccepted(false)
    setAvatarSetupUserId(null)
    agentProfileRequest.current += 1
    setAgentProfile(null)
    void cancelChatReminder().catch(() => {})
    clearAuth()
    Taro.reLaunch({ url: '/pages/home/home' })
  }

  const checkAgreement = () => {
    if (agreementAccepted) return true
    Taro.showToast({ title: '请先阅读并同意用户协议和隐私政策', icon: 'none' })
    return false
  }

  const continueAfterLogin = () => {
    if (!resumeMatchReminder() && !resumeProfileReview() && !resumeJobReminder()) promptRoleCreation()
  }

  const handleLoginSuccess = (res: LoginResponse, offerAvatar = false) => {
    roleCheckSequence.current += 1
    setAgreementAccepted(false)
    const needsAvatar = offerAvatar && !res.avatarUrl
    setAvatarSetupUserId(needsAvatar ? res.userId : null)
    setAuth(authStateFromLogin(res))
    void refreshProfile(res.userType, true)
    if (needsAvatar) setRolePopupVisible(false)
    else continueAfterLogin()
  }

  const finishAvatarSetup = () => {
    if (avatarSetupUserId !== authStore.getState().userId) return
    setAvatarSetupUserId(null)
    continueAfterLogin()
  }

  const handleSetupAvatar = async (selection: AvatarSelection) => {
    if (await saveAvatar(selection, true)) finishAvatarSetup()
  }

  const handleGetPhoneNumber = async (e: GetPhoneNumberEvent) => {
    if (!checkAgreement()) return
    if (e.detail.errMsg && e.detail.errMsg.indexOf('ok') === -1) {
      Taro.showToast({ title: '授权已取消，可使用手机号密码登录', icon: 'none' })
      return
    }
    if (!e.detail.code) {
      Taro.showToast({ title: '获取手机号失败，请使用手机号密码登录', icon: 'none' })
      return
    }
    const phoneCode = e.detail.code
    try {
      const res = await executeWithLoading('登录中...', async () => {
        const { code } = await Taro.login()
        return authService.loginByWechat(code, phoneCode)
      })
      handleLoginSuccess(res, true)
    } catch (err) {
      // Surface the real server reason (e.g. #149 account-disabled) instead of
      // always showing the generic hint, which would hide why login failed.
      Taro.showToast({
        title: getErrorMessage(err, '微信登录失败，请使用手机号密码登录'),
        icon: 'none',
      })
    }
  }

  const reviewActions = userType === UserType.Team
    ? { submit: submitTeamForReview, cancel: cancelTeamReview }
    : { submit: submitPlayerForReview, cancel: cancelPlayerReview }

  const handleSubmit = async () => {
    try {
      await reviewActions.submit()
      Taro.showToast({ title: '已提交审核', icon: 'success' })
      if (authStore.getState().userType === userType) await refreshProfile()
    } catch (e) {
      Taro.showToast({ title: getErrorMessage(e, '提交失败'), icon: 'none' })
    }
  }

  const handleCancelReview = () => {
    Taro.showModal({
      title: '取消审核',
      content: '取消后可重新编辑信息并再次提交',
      success: async (res) => {
        if (!res.confirm) return
        try {
          await (userType === UserType.Agent ? cancelAgentReview() : reviewActions.cancel())
          Taro.showToast({ title: '已取消', icon: 'success' })
          if (authStore.getState().userType === userType) await refreshProfile()
        } catch (e) {
          Taro.showToast({ title: getErrorMessage(e, '取消失败'), icon: 'none' })
        }
      },
    })
  }

  const GRID_BY_ROLE: Record<number, { main: GridItemConfig[]; other: GridItemConfig[] }> = {
    [UserType.Player]: { main: PLAYER_MAIN_GRID, other: PLAYER_OTHER_GRID },
    [UserType.Team]: { main: TEAM_MAIN_GRID, other: TEAM_OTHER_GRID },
    [UserType.Agent]: { main: AGENT_MAIN_GRID, other: AGENT_OTHER_GRID },
    [UserType.Admin]: { main: ADMIN_MAIN_GRID, other: ADMIN_OTHER_GRID },
  }
  const { main: mainGrid = [], other: otherGrid = [] } = GRID_BY_ROLE[userType] ?? {}
  const profileEditUrl = mainGrid.find((item) => item.key === (userType === UserType.Team ? 'edit-team' : 'onboarding'))?.url

  const handleGridClick = (item: GridItemConfig) => {
    if (userType === UserType.Agent && item.key === 'publish' && agentProfile?.auditStatus !== 1) {
      Taro.showToast({ title: '经纪资料通过审核后即可发布职位', icon: 'none' })
      return
    }
    if (item.action === 'navigate' && item.url) {
      Taro.navigateTo({
        url: item.url,
        ...(item.key === 'card' && userId ? { success: () => {
          if (authStore.getState().userId === userId) setCardSeenUserId(userId)
          try { Taro.setStorageSync(cardSeenKey, true) } catch {}
        } } : {}),
      })
    } else if (item.action === 'submit') {
      handleSubmit()
    }
  }

  const domainIconColor = userType === UserType.Team
    ? 'var(--tifo-color-domain-team)'
    : userType === UserType.Player
      ? 'var(--tifo-color-domain-player)'
      : 'var(--tifo-color-brand-deep)'

  const getReviewStatus = (
    current: { auditStatus: number; rejectReason?: string | null } | null,
    name: string | undefined,
    onEdit: () => void,
  ): GridStatusConfig => {
    if (current?.auditStatus === 1) return AUDIT_BADGES.approved
    if (current?.auditStatus === 2 && current.rejectReason?.trim()) return { ...AUDIT_BADGES.rejected, onClick: onEdit }
    if (current?.auditStatus === 0 && name?.trim()) return { ...AUDIT_BADGES.pending, onClick: handleCancelReview }
    return { ...AUDIT_BADGES.submit, onClick: handleSubmit }
  }

  const renderGridSection = (
    title: string,
    items: GridItemConfig[],
    getStatus?: (item: GridItemConfig) => GridStatusConfig | undefined,
  ) => (
    <View className="profile-section">
      <View className="profile-section__header">
        <Text className="profile-section__title">{title}</Text>
      </View>
      <Grid columns={4} gap={0}>
        {items.map((item) => {
          const Icon = item.icon
          const isStatusCard = item.key === 'card'
          const status = getStatus?.(item)
          const setupDot = profile?.userId === userId && !!profile && (
            (item.key === 'onboarding' && !hasSavedPlayerDetails(profile))
            || (item.key === 'identity-verification' && !profile.identityVerifiedAt)
          )
          const count = item.key === 'invitations'
            ? notif.invitations
            : item.key === 'team-identities'
              ? notif.joinRequests
              : item.key === 'views'
                ? viewsUnread
                : 0
          const icon = (
            <View className="profile-grid-icon">
              <Icon size={28} color={domainIconColor} />
              {count > 0 && <Text className="profile-grid-icon__badge">{count > 99 ? '99+' : count}</Text>}
            </View>
          )
          return (
            <Grid.Item
              key={item.key}
              text={(
                <View className="profile-grid-text">
                  <Text>{item.label}</Text>
                  {status && (
                    <Text
                      className={`profile-grid-status profile-grid-status--${status.cls}`}
                      onClick={(event) => {
                        event.stopPropagation()
                        status.onClick?.()
                      }}
                    >
                      {status.label}
                    </Text>
                  )}
                  {status?.cls === AUDIT_BADGES.pending.cls && ['onboarding', 'edit-team', 'edit-agent'].includes(item.key) && (
                    <ProfileReviewAction key={`${userId}:${profile?.updatedAt}:${teamProfile?.updatedAt}`} kind={item.key === 'edit-agent' ? 'agent' : item.key === 'edit-team' ? 'team' : 'player'} compact />
                  )}
                </View>
              )}
              onClick={() => handleGridClick(item)}
            >
              {status?.dot || setupDot || (isStatusCard && !!userId && cardSeenUserId !== userId)
                ? <Badge className={status?.dot ? 'profile-review-dot' : setupDot ? `profile-${item.key}-dot` : 'profile-card-dot'} dot style={{ '--nutui-badge-background-color': '#e54d42' } as React.CSSProperties}>{icon}</Badge>
                : icon}
            </Grid.Item>
          )
        })}
      </Grid>
    </View>
  )

  const isH5 = process.env.TARO_ENV === 'h5'

  const goCommon = (page: string) => Taro.navigateTo({ url: `/pages/common/${page}` })

  const renderLegalFooter = () => (
    <View className="profile-footer">
      <Text className="profile-footer__link" onClick={() => goCommon('about/about')}>关于我们</Text>
      <Text className="profile-footer__sep">·</Text>
      <Text className="profile-footer__link" onClick={() => goCommon('terms/terms')}>用户协议</Text>
      <Text className="profile-footer__sep">·</Text>
      <Text className="profile-footer__link" onClick={() => goCommon('privacy/privacy')}>隐私政策</Text>
      <Text className="profile-footer__sep">·</Text>
      <Text className="profile-footer__link" onClick={() => goCommon('contact/contact')}>客服</Text>
      <Text className="profile-footer__version">版本 {PRODUCT_VERSION}</Text>
    </View>
  )

  if (isGuest || !token) {
    return (
      <View key="guest" className="profile-guest-only page-container">
        <View className="profile-guest-brand">
          <BrandLogo variant="zhaoti" width={150} />
          <Text className="profile-guest-brand__slogan">连接每一位球员与球队</Text>
        </View>
        {isH5 ? (
          <H5LoginForm beforeLogin={checkAgreement} onLoginSuccess={handleLoginSuccess} />
        ) : (
          <View>
            <View style={{ padding: '0 20px' }}>
              <Button
                type="primary"
                block
                openType={agreementAccepted ? 'getPhoneNumber|agreePrivacyAuthorization' : undefined}
                onClick={() => { if (!agreementAccepted) checkAgreement() }}
                onGetPhoneNumber={handleGetPhoneNumber}
              >
                手机号一键登录
              </Button>
            </View>
            <View className="profile-password-login">
              {!passwordLoginVisible && (
                <Text
                  className="profile-password-login__toggle"
                  onClick={() => setPasswordLoginVisible(true)}
                >
                  使用账号密码登录
                </Text>
              )}
              {passwordLoginVisible && <PhoneLoginForm beforeLogin={checkAgreement} onLoginSuccess={handleLoginSuccess} />}
            </View>
          </View>
        )}
        <View className="profile-agreement">
          <Checkbox checked={agreementAccepted} onChange={setAgreementAccepted} label="我已阅读并同意" />
          <Text className="profile-agreement__link" onClick={() => goCommon('terms/terms')}>《用户协议》</Text>
          <Text className="profile-agreement__text">和</Text>
          <Text className="profile-agreement__link" onClick={() => goCommon('privacy/privacy')}>《隐私政策》</Text>
        </View>
        {renderLegalFooter()}
        <AppTabbar current="profile" />
      </View>
    )
  }

  return (
    <View key="authenticated" className="profile-page page-container">
      {process.env.TARO_ENV === 'weapp' && <Canvas id={AVATAR_RESIZE_CANVAS_ID} type="2d" className="profile-avatar-canvas" />}
      <ProfileHeader
        profileScore={(userType === UserType.Team ? teamProfile : profile)?.profileScore}
        profileEditUrl={profileEditUrl}
        isVerified={userType === UserType.Player
          ? profile?.isVerified === true
          : userType === UserType.Team
            ? teamProfile?.isVerified === true
            : userType === UserType.Agent && agentProfile?.isVerified === true}
        applicationsUnread={appsUnread}
        onAvatarSelect={saveAvatar}
        isSavingAvatar={isSavingAvatar}
        onRoleSwitch={() => { roleCheckSequence.current += 1; setRolePopupVisible(true) }}
        onEditNickname={() => {
          setNicknameInput(nickname || '')
          setNicknameDialogVisible(true)
        }}
      />

      {/* Banner (player only) */}
      {userType === UserType.Player && (
        <View className="profile-banner" onClick={() => Taro.redirectTo({ url: '/pages/home/home' })}>
          <BrandLogo variant="icon-black" width={40} className="profile-banner__icon" />
          <View className="profile-banner__text">
            <Text className="profile-banner__title">球队在找你</Text>
            <Text className="profile-banner__subtitle">千万球队的选择</Text>
          </View>
          <View className="profile-banner__btn">查看推荐</View>
        </View>
      )}

      {/* Grid sections */}
      {mainGrid.length > 0 && (() => {
        if (userType === UserType.Player) {
          const identityStatus: GridStatusConfig = profile?.identityVerifiedAt
            ? AUDIT_BADGES.approved
            : { ...AUDIT_BADGES.submit, label: '未认证' }
          return renderGridSection('认证中心', mainGrid, (item) =>
            item.key === 'onboarding'
              ? getReviewStatus(profile, profile?.realName, () => handleGridClick(item))
              : { ...identityStatus, onClick: () => handleGridClick(item) })
        }

        if (userType === UserType.Agent) return renderGridSection('经纪管理', mainGrid, (item) => {
          if (item.key !== 'edit-agent' || !agentProfile) return undefined
          const edit = () => handleGridClick(item)
          const status = getReviewStatus(agentProfile, agentProfile.name, edit)
          return status.cls === AUDIT_BADGES.submit.cls ? { ...status, onClick: edit } : status
        })

        return renderGridSection(
          '球队管理',
          mainGrid,
          (item) => item.key === 'edit-team' && teamProfile
            ? getReviewStatus(teamProfile, teamProfile.teamName, () => handleGridClick(item))
            : undefined,
        )
      })()}
      {otherGrid.length > 0 && renderGridSection('常用功能', otherGrid)}

      {/* Logout */}
      <View className="profile-logout" onClick={() => {
        Taro.showModal({
          title: '确认退出',
          content: '确定要退出登录吗？',
          success: (res) => { if (res.confirm) handleLogout() },
        })
      }}>
        <Text>退出登录</Text>
      </View>

      {renderLegalFooter()}

      {avatarSetupVisible && (
        <AvatarSetupPopup saving={isSavingAvatar} onSelect={handleSetupAvatar} onSkip={finishAvatarSetup} />
      )}

      <RoleSwitchPopup
        visible={rolePopupVisible && !avatarSetupVisible}
        onClose={closeRolePopup}
        onSwitchSuccess={(nextUserType) => {
          void refreshProfile(nextUserType, true)
          void refreshNotifications(true)
        }}
      />

      <NicknameDialog
        visible={nicknameDialogVisible}
        value={nicknameInput}
        onChange={setNicknameInput}
        onClose={() => setNicknameDialogVisible(false)}
      />

      <AppTabbar current="profile" />
    </View>
  )
}
