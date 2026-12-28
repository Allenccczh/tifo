import { useLayoutEffect } from 'react'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { Button } from 'antd'
import { Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { useAuditNavigation } from './useAuditNavigation'

export const useAuditBack = () => useOutletContext<() => void>()

export default function AuditDetailLayout() {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const navigateOnce = useAuditNavigation()
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [pathname])

  const back = () => navigateOnce(() => {
    if (state?.fromAuditList) navigate(-1)
    else navigate(pathname.replace(/\/[^/]+\/?$/, ''), { replace: true })
  })

  return (
    <>
      <Button icon={<ArrowLeftOutlined />} onClick={back} style={{ alignSelf: 'flex-start', marginBottom: 16 }}>返回列表</Button>
      <Outlet context={back} />
    </>
  )
}
