import { useState, useCallback, useMemo } from 'react'
import { formatRegion } from '@/utils/region'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useLoad, useDidShow } from '@tarojs/taro'
import { PullToRefresh, Divider, Tag } from '@nutui/nutui-react-taro'
import { IconBriefcase, IconShield, IconJersey } from '@/components/icons/tifo-icons'
import PlayerCard from '@/components/player-card/player-card'
import TeamCard from '@/components/team-card/team-card'
import EntityCard from '@/components/entity-card/entity-card'
import { AGENT_SUBJECT_LABELS } from '@/types/agent'
import JobCard from '@/components/job-card/job-card'
import FilterPanel from '@/components/filter-panel/filter-panel'
import HomeFilterBar from '@/components/home-filter-bar/home-filter-bar'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import AppTabbar from '@/components/app-tabbar/app-tabbar'
import HomeBanner from '@/components/home-banner/home-banner'
import { getPositions } from '@/services/dict.service'
import { useGuestGuard } from '@/utils/guestGuard'
import type { Position } from '@/types'
import { useJobList, usePlayerList, useTeamAgentList } from './hooks'
import {
  buildFilterSections,
  createInitialTabState,
  getActiveFilterCount,
  resetTabState,
  TAB_LABELS,
  TAB_ORDER,
  type HomeTab,
  type HomeTabState,
  type HomeFilterValue,
} from './home-filtering'
import './home.scss'

const IS_H5 = process.env.TARO_ENV === 'h5'

export default function HomePage() {
  const [tab, setTab] = useState<HomeTab>(TAB_ORDER[0])
  const [tabState, setTabState] = useState<Record<HomeTab, HomeTabState>>(createInitialTabState)
  const [filterVisible, setFilterVisible] = useState(false)
  const [positions, setPositions] = useState<Position[]>([])
  const [scrolledList, setScrolledList] = useState('')
  const { checkGuest } = useGuestGuard()

  const jobHook = useJobList()
  const playerHook = usePlayerList()
  const teamAgentHook = useTeamAgentList()

  const currentState = tabState[tab]
  const lists = { job: jobHook, player: playerHook, team: teamAgentHook }
  const activeList = lists[tab]
  const listKey = `${tab}-${activeList.listVersion}`
  const currentFilterCount = useMemo(() => getActiveFilterCount(currentState.filters), [currentState.filters])
  const filterSections = useMemo(() => buildFilterSections({ type: tab, positions }), [tab, positions])

  const applyTabState = useCallback((tabKey: HomeTab, updater: (state: HomeTabState) => HomeTabState) => {
    const next = {
      ...tabState,
      [tabKey]: updater(tabState[tabKey]),
    }
    setTabState(next)
    return next
  }, [tabState])

  useLoad((options) => {
    const initialTab = options?.tab === 'job' ? 'job' : TAB_ORDER[0]
    setTab(initialTab)
    void lists[initialTab].load(tabState[initialTab])
    getPositions().then(setPositions).catch(() => setPositions([]))
  })

  const handleTabChange = (t: HomeTab) => {
    if (t === tab) return
    setTab(t)
    setScrolledList('')
    const nextList = lists[t]
    if (nextList.items.length === 0) void nextList.load(tabState[t])
  }

  const { load, loadMore, refresh } = activeList
  useDidShow(()=>{ if(tab==='job' && !jobHook.loading) void jobHook.load(currentState) })

  const handleSearch = useCallback((val: string) => {
    applyTabState(tab, (state) => ({
      ...state,
      keyword: val,
    }))
  }, [applyTabState, tab])

  const handleSearchSubmit = useCallback(() => {
    void load(currentState)
  }, [load, currentState])

  const handleFiltersChange = useCallback((filters: HomeFilterValue) => {
    const next = applyTabState(tab, (state) => ({
      ...state,
      filters,
    }))
    void load(next[tab])
  }, [applyTabState, load, tab])

  const handleFiltersReset = useCallback(() => {
    const next = applyTabState(tab, (state) => resetTabState(state, tab))
    void load(next[tab])
  }, [applyTabState, load, tab])

  const navigateToDetail = useCallback(async (url: string) => {
    if (await checkGuest()) return
    Taro.navigateTo({ url })
  }, [checkGuest])

  const cards = tab === 'job' ? (
    jobHook.items.map((job) => (
      <JobCard positions={positions} key={job.id} job={job} onClick={() => navigateToDetail(`/pages/home/job-detail/detail?id=${job.id}`)} />
    ))
  ) : tab === 'team' ? (
    Array.from(new Map(teamAgentHook.items.map(item => [`${item.type}-${item.profile.id}`, item])), ([key, { type, profile }]) => {
      const onClick = () => navigateToDetail(`/pages/home/${type}-detail/detail?id=${profile.id}`)
      if (type === 'team') return <TeamCard key={key} team={profile} onClick={onClick} />
      return (
        <EntityCard key={key} domain='team' name={profile.name} avatarName={profile.name}
          isVerified={profile.isVerified}
          avatarUrl={profile.user?.avatarUrl || undefined}
          location={formatRegion(profile)}
          badge={<Tag type='info'>经纪</Tag>}
          footerLabel={AGENT_SUBJECT_LABELS[profile.subjectType]}
          onClick={onClick} />
      )
    })
  ) : (
    playerHook.items.map((player) => (
      <PlayerCard
        key={player.id}
        player={player}
        onClick={() => navigateToDetail(`/pages/home/player-detail/detail?id=${player.id}`)}
      />
    ))
  )
  const handleRefresh = () => refresh(currentState)
  const failedFirstPage = activeList.failedPage === 1
  const retry = activeList.failedPage && (
    <View className="home-list-status" onClick={() => failedFirstPage ? load(currentState) : loadMore()}>
      加载失败，点击重试
    </View>
  )
  const listContent = (
    <View className="home-list-content">
      {failedFirstPage && retry}
      {tab==='job' && process.env.TARO_APP_LOCAL_MOCK==='1' && <View className="recruit-tools">
        <View onClick={()=>Taro.navigateTo({url:'/pages/profile/team/job-form/job-form'})}>＋ 发布招募</View>
        <View onClick={()=>Taro.navigateTo({url:'/pages/profile/team/jobs/jobs'})}>我的招募　›</View>
      </View>}
      {cards}
      {!failedFirstPage && retry}
      {!cards.length && !activeList.failedPage && (activeList.loading ? (
        <View className="home-list-status">加载中…</View>
      ) : (
        <TifoEmpty title={`暂无${TAB_LABELS[tab]}`} description="请调整筛选条件" />
      ))}
      {cards.length > 0 && !activeList.hasMore && <Divider>没有更多了</Divider>}
    </View>
  )

  return (
    <View className="home-page page-container">
      <HomeBanner />
      <View className={`home-tabs home-tabs--${tab}`}>
        {TAB_ORDER.map((t) => (
          <View
            key={t}
            className={`home-tabs__item ${tab === t ? 'home-tabs__item--active' : ''}`}
            onClick={() => handleTabChange(t)}
          >
            {{
              job: <IconBriefcase size={16} />,
              team: <IconShield size={16} />,
              player: <IconJersey size={16} />,
            }[t]}
            <Text>{TAB_LABELS[t]}</Text>
          </View>
        ))}
      </View>

      <HomeFilterBar
        searchValue={currentState.keyword}
        searchPlaceholder={`搜索${TAB_LABELS[tab]}`}
        onSearchChange={handleSearch}
        onSearchSubmit={handleSearchSubmit}
        filterCount={currentFilterCount}
        onFilterClick={() => setFilterVisible(true)}
      />

      <FilterPanel
        type={tab}
        visible={filterVisible}
        value={currentState.filters}
        sections={filterSections}
        onClose={() => setFilterVisible(false)}
        onChange={handleFiltersChange}
        onReset={handleFiltersReset}
      />

      <ScrollView
        key={listKey}
        className={`list-container list-container--${tab}`}
        scrollY
        onScrollToLower={loadMore}
        onScroll={IS_H5 ? (event) => setScrolledList(event.detail.scrollTop > 0 ? listKey : '') : undefined}
        refresherEnabled={!IS_H5}
        refresherTriggered={activeList.refreshing}
        onRefresherRefresh={IS_H5 ? undefined : handleRefresh}
      >
        {IS_H5 ? (
          <PullToRefresh
            key={failedFirstPage ? 'failed' : 'ready'}
            style={{ minHeight: '100%' }}
            scrollTop={scrolledList === listKey ? 1 : 0}
            completeDelay={0}
            onRefresh={handleRefresh}
          >
            {listContent}
          </PullToRefresh>
        ) : listContent}
      </ScrollView>
      <AppTabbar current="home" />
    </View>
  )
}
