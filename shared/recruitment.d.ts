export type Values = Record<string, any>
export type Field = {
  key: string
  label: string
  type: string
  options: string[]
  when: (v: Values) => boolean
}
export const sections: { name: string; fields: Field[] }[]
export const fields: Field[], standard: string[], materials: string[], levels: string[], stages: string[]
export function state(job: Values, time?: number): string
export function today(time?: number): string
export function validate(job: Values, issues?: Record<string,string>): string
