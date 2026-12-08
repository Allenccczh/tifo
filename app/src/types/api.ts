export interface ApiResponse<T> {
  code: number
  message: string
  data: T
}

export interface PaginatedResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface ListResult<T> {
  items: T[]
  total: number
}
