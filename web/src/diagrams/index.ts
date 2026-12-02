import type { ComponentType } from 'react'

// Every diagram is an SVG component drawn with theme tokens. The file name is the id lessons use.
type Diagram = ComponentType<{ labels: string[]; title: string }>
const files = import.meta.glob<Diagram>('./*.tsx', { eager: true, import: 'default' })
export const diagrams: Record<string, Diagram> = Object.fromEntries(
  Object.entries(files).map(([path, component]) => [path.slice(2, -4), component]),
)
