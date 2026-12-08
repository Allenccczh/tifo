import { beforeEach, describe, expect, it, vi } from 'vitest'

const createSelectorQuery = vi.fn()
const canvasToTempFilePath = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: {
    createSelectorQuery,
    canvasToTempFilePath,
  },
}))

function mockNode(node: unknown) {
  createSelectorQuery.mockReturnValue({
    select: () => ({
      fields: () => ({
        exec: (cb: (res: Array<{ node: unknown }>) => void) => cb([{ node }]),
      }),
    }),
  })
}

describe('getCardImagePath', async () => {
  const { getCardImagePath } = await import('./canvas')

  beforeEach(() => {
    createSelectorQuery.mockReset()
    canvasToTempFilePath.mockReset()
  })

  it('exports the temp file path using the resolved Canvas 2D node', async () => {
    const node = { tag: 'canvas-2d-node', width: 1500, height: 3000 }
    mockNode(node)
    canvasToTempFilePath.mockResolvedValue({ tempFilePath: 'wxfile://tmp/card.png' })

    const path = await getCardImagePath('playerCard')

    expect(path).toBe('wxfile://tmp/card.png')
    // Canvas 2D 必须传节点（weapp），同时带 canvasId 以兼容 H5 按 id 查找
    expect(canvasToTempFilePath).toHaveBeenCalledWith(
      expect.objectContaining({ canvas: node, canvasId: 'playerCard', width: 1500, height: 3000, destWidth: 1500, destHeight: 3000 }),
    )
  })
})
