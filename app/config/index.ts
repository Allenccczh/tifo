import { defineConfig, type UserConfigExport } from '@tarojs/cli'
import TsconfigPathsPlugin from 'tsconfig-paths-webpack-plugin'
import devConfig from './dev'
import prodConfig from './prod'
import * as dotenv from 'dotenv'
import * as path from 'path'
import * as fs from 'fs'

// NutUI icon packages do not declare React, so pin their imports to the app's React 18.
const reactRoot = path.dirname(require.resolve('react/package.json', {
  paths: [path.resolve(__dirname, '..')],
}))

function loadEnv(mode: string) {
  const base = path.resolve(__dirname, '..')
  const files = ['.env', `.env.${mode}`]
  const env: Record<string, string> = {}
  for (const file of files) {
    const p = path.join(base, file)
    if (fs.existsSync(p)) {
      const parsed = dotenv.parse(fs.readFileSync(p))
      Object.assign(env, parsed)
    }
  }
  return env
}

// https://taro-docs.jd.com/docs/next/config#defineconfig-辅助函数
export default defineConfig<'webpack5'>(async (merge, { mode }) => {
  const envMode = process.env.NODE_ENV || mode
  const serverEnv = process.env.TIFO_SERVER_ENV
  if (serverEnv && !['test', 'production'].includes(serverEnv)) {
    throw new Error('TIFO_SERVER_ENV must be test or production')
  }
  const testing = serverEnv === 'test'
  const outputRoot = testing ? 'weapp-test/dist' : 'dist'
  const testEnv = testing ? loadEnv('test') : {}
  if (testing && (testEnv.TARO_APP_SERVER_URL !== 'https://dev.cuji-dev.cloud' ||
    testEnv.TARO_APP_SERVER_API_PATH !== '/api/v1' ||
    testEnv.TARO_APP_ADMIN_URL !== 'https://dev.cuji-dev.cloud/admin')) {
    throw new Error('测试服配置不匹配，停止编译')
  }
  const env = testing ? {
    TARO_APP_SERVER_URL: testEnv.TARO_APP_SERVER_URL,
    TARO_APP_SERVER_API_PATH: testEnv.TARO_APP_SERVER_API_PATH,
    TARO_APP_ADMIN_URL: testEnv.TARO_APP_ADMIN_URL,
    TARO_APP_LOCAL_MOCK: '0',
  } : { TARO_APP_SERVER_URL: 'http://127.0.0.1:39999', TARO_APP_SERVER_API_PATH: '/api/v1', TARO_APP_ADMIN_URL: 'http://127.0.0.1:5173/admin', TARO_APP_LOCAL_MOCK: '1' }
  const contactDemo = (!serverEnv || testing) && process.env.FINDTEAM_CONTACT_DEMO !== '0'
  const defineConstants: Record<string, string> = {
    'process.env.TARO_APP_RECRUIT_READER': JSON.stringify(testing || (!serverEnv && envMode === 'development') ? (process.env.FT_TEST_OCR === '1' ? 'remote' : 'desktop') : 'off'),
    'process.env.TARO_APP_CONTACT_DEMO': JSON.stringify(contactDemo ? '1' : '0'),
  }
  for (const [k, v] of Object.entries(env)) {
    defineConstants[`process.env.${k}`] = JSON.stringify(v)
  }

  // For weapp, compose full API URL: SERVER_URL + API_PATH
  // For H5, keep API_PATH relative (proxy handles it)
  const serverUrl = env.TARO_APP_SERVER_URL || ''
  const apiPath = env.TARO_APP_SERVER_API_PATH || '/api/v1'
  console.log(`[build] server=${testing ? "test" : "local-mock"} url=${serverUrl}`)

  if (process.env.TARO_ENV === 'h5') {
    defineConstants['process.env.TARO_APP_SERVER_API_PATH'] = JSON.stringify(apiPath)
  } else {
    defineConstants['process.env.TARO_APP_SERVER_API_PATH'] = JSON.stringify(`${serverUrl}${apiPath}`)
  }

  // Admin web URL shown on the admin-landing page; always define so the
  // reference is statically replaced (H5 has no runtime `process`).
  defineConstants['process.env.TARO_APP_ADMIN_URL'] = JSON.stringify(
    env.TARO_APP_ADMIN_URL || 'http://localhost:5173/admin',
  )

  // Self-hosted IM WebSocket base URL. For weapp we need an absolute ws:// URL
  // derived from the server origin; H5 resolves it at runtime from the page
  // origin so the dev-server `/ws` proxy can forward the connection.
  defineConstants['process.env.TARO_APP_SERVER_WS_URL'] = JSON.stringify(
    serverUrl ? serverUrl.replace(/^http/, 'ws') : '',
  )
  defineConstants['process.env.TARO_APP_CLIENT_CONFIG_URL'] = JSON.stringify(
    env.TARO_APP_CLIENT_CONFIG_URL || '',
  )
  defineConstants['process.env.TARO_APP_ALLOWED_SERVER_URLS'] = JSON.stringify(
    env.TARO_APP_ALLOWED_SERVER_URLS || '',
  )

  const baseConfig: UserConfigExport<'webpack5'> = {
    projectName: 'Tifo',
    date: '2026-3-14',
    designWidth: 375,
    // designWidth(input) {
    //   if (input?.file.replace(/\\+/g, '/').indexOf('@nutui/nutui-taro') > -1) {
    //     return 375
    //   }
    //   return 750
    // },
    deviceRatio: {
      640: 2.34 / 2,
      750: 1,
      375: 2,
      828: 1.81 / 2
    },
    sourceRoot: 'src',
    outputRoot,
    plugins: ['@tarojs/plugin-html'],
    defineConstants,
    copy: {
      patterns: [
        { from: 'src/pages/common/contact/assets', to: outputRoot + '/pages/common/contact/assets' },
        ...(contactDemo ? [{ from: 'src/assets/contact-banner.jpg', to: outputRoot + '/assets/contact-banner.jpg' }] : []),
      ],
      options: {
      }
    },
    framework: 'react',
    alias: {
      react: reactRoot,
    },
    compiler: {
      type: 'webpack5',
      prebundle: {
        enable: false,
        exclude: ['@nutui/nutui-react-taro', '@nutui/icons-react-taro'],
      }
    },
    cache: {
      enable: false // Webpack 持久化缓存配置，建议开启。默认配置请参考：https://docs.taro.zone/docs/config-detail#cache
    },
    sass: {
      data: `@import "@nutui/nutui-react-taro/dist/styles/variables.scss";`,
      resource: [
        path.resolve(__dirname, '..', 'src/styles/tifo-variables.scss'),
        path.resolve(__dirname, '..', 'src/styles/_page-mixins.scss'),
      ],
    },
    mini: {
      // Shared JS sits outside src and otherwise bypasses Babel in WeChat builds.
      compile: { include: [path.resolve(__dirname, '../../shared')] },
      miniCssExtractPluginOption: {
        ignoreOrder: true,
      },
      postcss: {
        pxtransform: {
          enable: true,
          config: {
            selectorBlackList: ['nut-']
          }
        },
        cssModules: {
          enable: false, // 默认为 false，如需使用 css modules 功能，则设为 true
          config: {
            namingPattern: 'module', // 转换模式，取值为 global/module
            generateScopedName: '[name]__[local]___[hash:base64:5]'
          }
        }
      },
      webpackChain(chain) {
        chain.resolve.plugin('tsconfig-paths').use(TsconfigPathsPlugin)

        if (chain.plugins.has('miniCssExtractPlugin')) {
          chain.plugin('miniCssExtractPlugin').tap((args) => {
            const [options = {}] = args
            return [{ ...options, ignoreOrder: true }]
          })
        }
      },
      sassLoaderOption: {
        sassOptions: {
          silenceDeprecations: ['import'],
        },
      },
    },
    h5: {
      publicPath: '/',
      staticDirectory: 'static',
      output: {
        filename: 'js/[name].[hash:8].js',
        chunkFilename: 'js/[name].[chunkhash:8].js'
      },
      miniCssExtractPluginOption: {
        ignoreOrder: true,
        filename: 'css/[name].[hash].css',
        chunkFilename: 'css/[name].[chunkhash].css'
      },
      postcss: {
        pxtransform: {
          enable: true,
          config: {
            selectorBlackList: ['nut-']
          }
        },
        autoprefixer: {
          enable: true,
          config: {}
        },
        cssModules: {
          enable: false, // 默认为 false，如需使用 css modules 功能，则设为 true
          config: {
            namingPattern: 'module', // 转换模式，取值为 global/module
            generateScopedName: '[name]__[local]___[hash:base64:5]'
          }
        }
      },
      webpackChain(chain) {
        chain.resolve.plugin('tsconfig-paths').use(TsconfigPathsPlugin)
      },
      sassLoaderOption: {
        sassOptions: {
          silenceDeprecations: ['import'],
        },
      },
    },
    rn: {
      appName: 'taroDemo',
      postcss: {
        cssModules: {
          enable: false, // 默认为 false，如需使用 css modules 功能，则设为 true
        }
      }
    }
  }
  if (process.env.NODE_ENV === 'development') {
    // 本地开发构建配置（不混淆压缩）
    return merge({}, baseConfig, devConfig)
  }
  // 生产构建配置（默认开启压缩混淆等）
  return merge({}, baseConfig, prodConfig)
})
