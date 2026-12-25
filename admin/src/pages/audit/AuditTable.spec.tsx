import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import AuditDetailLayout, { useAuditBack } from './AuditDetailLayout'
import AuditTable from './AuditTable'

afterEach(() => vi.unstubAllGlobals())

const thirdPage = '/audit/players?page=3&pageSize=10&status=0'

function setup(initialEntry = thirdPage, review = Promise.resolve()) {
  vi.stubGlobal('scrollTo', vi.fn())
  let total = 21
  const load = vi.fn(async ({ page = 1, pageSize = 20 }) => {
    const id = (page - 1) * pageSize + 1
    return { items: id <= total ? [{ id, auditStatus: 0, name: `记录${id}` }] : [], total }
  })
  function Detail() {
    const back = useAuditBack()
    return <button onClick={async () => { await review; total--; back() }}>审核通过</button>
  }
  const router = createMemoryRouter([
    { path: '/audit/players', element: <AuditTable title="球员审核" columns={[{ dataIndex: 'name' }]} load={load} /> },
    { element: <AuditDetailLayout />, children: [{ path: 'audit/players/:id', element: <Detail /> }] },
  ], { initialEntries: ['/audit/players', initialEntry] })
  render(<RouterProvider router={router} />)
  return { router, load }
}

it('restores the selected tab, page and page size when returning from a row', async () => {
  const { load } = setup()
  fireEvent.click(await screen.findByText('记录21'))
  fireEvent.click(await screen.findByRole('button', { name: /返回列表/ }))
  expect(await screen.findByText('记录21')).toBeVisible()
  expect(screen.getByRole('tab', { name: '待审核' })).toHaveAttribute('aria-selected', 'true')
  expect(load).toHaveBeenLastCalledWith({ page: 3, pageSize: 10, auditStatus: 0 })
})

it('returns to the last remaining page after reviewing its only row', async () => {
  const { router } = setup()
  fireEvent.click(await screen.findByText('记录21'))
  fireEvent.click(await screen.findByText('审核通过'))
  expect(await screen.findByText('记录11')).toBeVisible()
  expect(router.state.location.search).toBe('?page=2&pageSize=10&status=0')
})

it('does not go back twice when a review finishes after manually leaving', async () => {
  let finish!: () => void
  const review = new Promise<void>(resolve => { finish = resolve })
  const { router } = setup(thirdPage, review)
  fireEvent.click(await screen.findByText('记录21'))
  fireEvent.click(await screen.findByText('审核通过'))
  fireEvent.click(screen.getByRole('button', { name: /返回列表/ }))
  await screen.findByText('记录21')
  await act(async () => { finish(); await review })
  expect(router.state.location.pathname + router.state.location.search).toBe(thirdPage)
})

it('returns a direct detail link to its own list', async () => {
  const { router } = setup('/audit/players/21')
  fireEvent.click(screen.getByRole('button', { name: /返回列表/ }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/audit/players'))
})
