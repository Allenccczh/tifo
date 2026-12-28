import { Navigate, type RouteObject } from 'react-router-dom'
import AuthLayout from '@/layouts/AuthLayout'
import AdminLayout from '@/layouts/AdminLayout'
import AuthGuard from './AuthGuard'
import LoginPage from '@/pages/login'
import DashboardPage from '@/pages/dashboard'
import AuditDetailLayout from '@/pages/audit/AuditDetailLayout'
import PlayerAuditListPage from '@/pages/audit/players'
import PlayerAuditDetailPage from '@/pages/audit/players/[id]'
import AgentAuditPage from '@/pages/audit/agents'
import TeamAuditListPage from '@/pages/audit/teams'
import TeamAuditDetailPage from '@/pages/audit/teams/[id]'
import UserListPage from '@/pages/users'
import UserEditPage from '@/pages/users/[id]'
import MatchListPage from '@/pages/content/matches'
import MatchEditPage from '@/pages/content/matches/[id]'
import JobListPage from '@/pages/content/jobs'
import JobEditPage from '@/pages/content/jobs/[id]'
import ApplicationListPage from '@/pages/content/applications'
import AdBannerListPage from '@/pages/content/ad-banners'
import AdBannerEditPage from '@/pages/content/ad-banners/[id]'
import ReferralRewardListPage from '@/pages/content/referral-rewards'
import DictPage from '@/pages/content/dict'
import CompetitionSuggestionsPage from '@/pages/content/competition-suggestions'
import FilesPage from '@/pages/content/files'
import SettingsPage from '@/pages/settings'

export const routes: RouteObject[] = [
  {
    element: <AuthLayout />,
    children: [
      { path: 'login', element: <LoginPage /> },
    ],
  },
  {
    element: <AuthGuard />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <Navigate to="dashboard" replace /> },
          { path: 'dashboard', element: <DashboardPage /> },
          { path: 'audit/players', element: <PlayerAuditListPage /> },
          { path: 'audit/agents', element: <AgentAuditPage /> },
          { path: 'audit/teams', element: <TeamAuditListPage /> },
          {
            element: <AuditDetailLayout />,
            children: [
              { path: 'audit/players/:id', element: <PlayerAuditDetailPage /> },
              { path: 'audit/agents/:id', element: <AgentAuditPage /> },
              { path: 'audit/teams/:id', element: <TeamAuditDetailPage /> },
            ],
          },
          { path: 'users', element: <UserListPage /> },
          { path: 'users/:id', element: <UserEditPage /> },
          { path: 'content/matches', element: <MatchListPage /> },
          { path: 'content/matches/:id', element: <MatchEditPage /> },
          { path: 'content/jobs', element: <JobListPage /> },
          { path: 'content/jobs/:id', element: <JobEditPage /> },
          { path: 'content/applications', element: <ApplicationListPage /> },
          { path: 'content/ad-banners', element: <AdBannerListPage /> },
          ...(import.meta.env.DEV ? [{ path: 'content/official', element: <iframe title="官方消息管理" src="http://127.0.0.1:39998/admin/official" style={{width:'100%',height:'85vh',border:0}} /> }] : []),
          { path: 'content/ad-banners/:id', element: <AdBannerEditPage /> },
          { path: 'content/referral-rewards', element: <ReferralRewardListPage /> },
          { path: 'content/dict', element: <DictPage /> },
          { path: 'content/competition-suggestions', element: <CompetitionSuggestionsPage /> },
          { path: 'content/files', element: <FilesPage /> },
          { path: 'settings', element: <SettingsPage /> },
        ],
      },
    ],
  },
]
