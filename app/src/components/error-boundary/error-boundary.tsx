import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import ErrorFallback from './error-fallback'

type ErrorBoundaryProps = {
  children: ReactNode
}

type ErrorBoundaryState = {
  error: Error | null
}

/**
 * 顶层 React 错误边界：捕获子树渲染期异常，展示品牌化 fallback 而非白屏，
 * 并提供「重新加载 / 返回首页」恢复入口。包裹于 app.tsx，覆盖所有页面。
 */
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // TODO(observability): 接入错误追踪服务后改为上报（见 server observability issue）。
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  private reset = () => this.setState({ error: null })

  render() {
    if (this.state.error) {
      return <ErrorFallback error={this.state.error} onReset={this.reset} />
    }
    return this.props.children
  }
}

export default ErrorBoundary
