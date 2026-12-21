/// <reference lib="es2022.intl" />
import type { ComponentPropsWithRef, CSSProperties } from 'react'
import { cn } from '@/shared/lib/utils'
import styles from './fold-text.module.css'

export interface FoldTextProps extends Omit<ComponentPropsWithRef<'span'>, 'children'> {
  text: string
  textColor?: string
  fontSize?: CSSProperties['fontSize']
  fontWeight?: CSSProperties['fontWeight']
  splitBy?: 'char' | 'word' | 'line'
  hinge?: 'top' | 'bottom' | 'left' | 'right'
  /** Seconds per fold. Zero renders the final text immediately. */
  duration?: number
  /** Seconds between folds, shortened for long headings. */
  stagger?: number
  perspective?: number
  creaseShading?: number
}

const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null
const words = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null

// Keep words together while animating their graphemes independently.
function foldGroups(text: string, splitBy: FoldTextProps['splitBy']) {
  if (splitBy === 'line') return text.split(/(\r\n|[\r\n])/).map(line => [line])
  if (splitBy === 'word') return text.split(/(\s+)/).map(word => [word])

  const segments = words ? Array.from(words.segment(text), part => part.segment) : text.split(/(\s+)/)
  const groups: string[][] = []
  for (const segment of segments) {
    if (!segment) continue
    const previous = groups[groups.length - 1]
    if (previous && /\S/.test(previous[0]) && /^[，。！？、；：,.!?;:-]$/.test(segment)) {
      previous.push(segment)
    } else {
      groups.push(graphemes ? Array.from(graphemes.segment(segment), part => part.segment) : Array.from(segment))
    }
  }
  return groups
}

// One-shot paper entrance inspired by React Bits Fold Text.
export function FoldText({
  text, textColor, color, fontSize, fontWeight, splitBy = 'char', hinge = 'top',
  duration = 0.65, stagger = 0.045, perspective = 700, creaseShading = 0.55,
  className, style, ...props
}: FoldTextProps) {
  const groups = foldGroups(text, splitBy)
  const count = groups.flat().filter(part => /\S/.test(part)).length
  // Start the last piece by the time the first one finishes.
  const step = Math.min(Math.max(0, stagger), Math.max(0, duration) / Math.max(1, count - 1))
  let index = 0

  return (
    <span
      {...props}
      className={cn('inline-block max-w-full whitespace-pre-wrap', className)}
      style={{
        color: textColor ?? color, fontSize, fontWeight,
        '--fold-duration': `${Math.max(0, duration)}s`,
        '--fold-perspective': `${Math.max(120, perspective)}px`,
        '--fold-shading': Math.min(1, Math.max(0, creaseShading)),
        ...style,
      } as CSSProperties}
    >
      <span className="sr-only select-none">{text}</span>
      <span aria-hidden="true" key={`${splitBy}:${text}`} className={styles[hinge]}>
        {groups.map((group, position) => {
          if (!/\S/.test(group[0])) return group.join('')
          const pieces = group.map((part, offset) => (
            <span
              key={offset}
              className={styles.piece}
              data-text={part}
              style={{ animationDelay: `${index++ * step}s` }}
            >
              {part}
            </span>
          ))
          return <span key={position} className="inline-block max-w-full">{pieces}</span>
        })}
      </span>
    </span>
  )
}
