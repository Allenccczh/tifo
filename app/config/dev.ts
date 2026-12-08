import type { UserConfigExport } from "@tarojs/cli";
export default {
   logger: {
    quiet: false,
    stats: true
  },
  mini: {
    webpackChain(chain) {
      chain.optimization.minimize(true)
      chain.devtool(false)
    },
  },
  h5: {
    devServer: {
      port: 10086,
      proxy: {
        '/api/v1': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
        '/ws/chat': {
          target: 'ws://localhost:3000',
          ws: true,
          changeOrigin: true,
        },
        '/uploads': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
        '/static': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
      },
    },
  }
} satisfies UserConfigExport<'webpack5'>
