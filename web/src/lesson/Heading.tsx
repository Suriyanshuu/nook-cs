import { createContext, useContext, type ReactNode } from 'react'

/**
 * Section content uses relative heading levels, because the same section is the whole screen in
 * Step by step view (its name is the h1) and one part of a page in Whole lesson view (its name is an h2).
 */
export const HeadingBase = createContext(2)

export function H({ level = 0, id, children }: { level?: number; id?: string; children: ReactNode }) {
  const n = Math.min(6, useContext(HeadingBase) + level)
  const Tag = `h${n}` as 'h2'
  return <Tag id={id}>{children}</Tag>
}
