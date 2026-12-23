// `app.config.ts` is evaluated by the Taro CLI in Node, so this reads the real
// build-time NODE_ENV. Developer tools expose diagnostics (server URL, health,
// session metadata), so their pages are never registered unless this is
// explicitly a development build, and are therefore unreachable, not merely
// hidden. The check is fail-closed and mirrors `config/index.ts`, which also
// treats every value except exact `development` as a production-shaped build:
// an unpinned or unknown env (`staging`, `ci`, ...) must not re-enable them.
const DEV_TOOLS_ENABLED = process.env.NODE_ENV === 'development'

export default defineAppConfig({
  __usePrivacyCheck__: true,
  pages: [
    'pages/home/home',
    'pages/chat/list/list',
    'pages/profile/profile',
    'pages/admin-landing/admin-landing',
  ],
  subPackages: [
    {
      root: 'pages/profile/player',
      pages: [
        'create/create',
        'edit/onboarding/onboarding',
        'edit/basic/basic',
        'edit/location/location',
        'edit/position/position',
        'edit/career/career',
        'edit/highlights/highlights',
        'identity-verification/identity-verification',
        'result/result',
      ],
    },
    {
      root: 'pages/profile/team',
      pages: [
        'form/form',
        'result/result',
        'job-form/job-form',
        'job-result/job-result',
        'identities/identities',
        'invite/invite',
        'jobs/jobs',
        'job-applicants/job-applicants',
      ],
    },
    {
      root: 'pages/profile/agent',
      pages: ['form', 'result'],
    },
    {
      root: 'pages/profile/applications',
      pages: ['applications'],
    },
    {
      root: 'pages/profile/review-result',
      pages: ['review-result'],
    },
    {
      root: 'pages/profile/favorites',
      pages: ['favorites'],
    },
    {
      root: 'pages/profile/invitations',
      pages: ['invitations'],
    },
    {
      root: 'pages/profile/views',
      pages: ['views'],
    },
    {
      root: 'pages/profile/competition-suggestion',
      pages: ['competition-suggestion'],
    },
    {
      root: 'pages/profile/account',
      pages: ['password/password', 'account-delete/account-delete', 'account'],
    },
    {
      root: 'pages/home/player-detail',
      pages: ['detail'],
    },
    {
      root: 'pages/home/team-detail',
      pages: ['detail'],
    },
    {
      root: 'pages/home/agent-detail',
      pages: ['detail'],
    },
    {
      root: 'pages/home/job-detail',
      pages: ['detail'],
    },
    {
      root: 'pages/home/match-detail',
      pages: ['detail'],
    },
    {
      root: 'pages/chat/room',
      pages: ['room'],
    },
    {
      root: 'pages/common',
      pages: [
        ...(DEV_TOOLS_ENABLED
          ? ['dev/dev', 'dev/brand/brand', 'dev/nutui/nutui', 'dev/devinfo/devinfo']
          : []),
        'card/select/select',
        'card/preview/preview',
        'admin/list/list',
        'admin/review/review',
        'terms/terms',
        'privacy/privacy',
        'about/about',
        'contact/index',
        'introduction/introduction',
        'introduction/about',
        'introduction/manual',
        'introduction/visibility',
        'official/official',
        'referral/referral',
        'contact/contact',
      ],
    },
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#fffdf6',
    navigationBarTitleText: '踢否',
    navigationBarTextStyle: 'black',
  },
  lazyCodeLoading: 'requiredComponents',
})
