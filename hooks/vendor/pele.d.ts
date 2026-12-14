// The slice of Pele 1.13.0's API this mod uses. Full docs: https://pele.run/api
export type RenderOptions = {
  responsive?: boolean
  maxWidth?: number
  padding?: number
  idPrefix?: string
  links?: boolean
  images?: boolean
}
export type RenderResult = {
  svg: string
  width: number
  height: number
  type: string
  mermaidType: string
}
export function render(source: string, options?: RenderOptions): RenderResult
export class PeleError extends Error {
  code: 'unsupported-diagram' | 'syntax' | 'semantic' | 'limit'
  type: string | null
  line: number
  column: number
  snippet: string
}
