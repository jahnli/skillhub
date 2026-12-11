import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { useTranslation } from 'react-i18next'
import { ChevronDown, ChevronRight, Building2 } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { ALL, ROOT, UNASSIGNED, departments, type Overview } from './model'

export function DepartmentPicker({
  data,
  value,
  onChange,
}: {
  data?: Overview
  value: string
  onChange: (id: string) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const columnsRef = useRef<HTMLDivElement>(null)
  const focusChild = useRef(false)
  useLayoutEffect(() => {
    if (focusChild.current) {
      columnsRef.current?.lastElementChild?.querySelector('button')?.focus()
      focusChild.current = false
    }
  }, [expanded])
  const tree = useMemo(() => departments(data ?? {}), [data])
  const label = (id: string) =>
    tree.items.get(id)?.name ??
    t(`skillOverview.${id === ROOT ? 'direct' : id === UNASSIGNED ? 'unassigned' : 'all'}`)
  const children = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const [id, d] of tree.items) {
      const parent = tree.items.has(d.parentId!) ? d.parentId! : ALL
      const siblings = map.get(parent)
      if (siblings) siblings.push(id)
      else map.set(parent, [id])
    }
    map.set(ALL, [...(map.get(ALL) ?? []), ROOT, UNASSIGNED])
    return map
  }, [tree])
  const pathName = (id: string) =>
    [label(ALL), ...(tree.items.has(id) ? tree.path(id).map(label) : [label(id)])].join(' / ')
  const term = search.trim().toLocaleLowerCase()
  const matches = term
    ? [...tree.items.keys(), ROOT, UNASSIGNED].filter((id) => pathName(id).toLocaleLowerCase().includes(term))
    : []
  const choose = (id: string) => {
    onChange(id)
    setOpen(false)
  }
  function expand(id: string, moveFocus = false) {
    focusChild.current = moveFocus
    const path = tree.path(id)
    setExpanded(children.has(id) && id !== ALL ? path : path.slice(0, -1))
  }
  const columns = [[ALL], children.get(ALL) ?? [], ...expanded.map((id) => children.get(id) ?? [])]
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setSearch('')
          setExpanded(tree.path(value).slice(0, -1))
        }
      }}
    >
      <Popover.Trigger asChild>
        <Button
          variant="outline"
          type="button"
          aria-label={`${t('skillOverview.department')} · ${label(value)}`}
        >
          <Building2 size={16} />
          {label(value)}
          <ChevronDown size={14} />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="ov-pop ov-org"
          align="start"
          sideOffset={6}
          collisionPadding={10}
          aria-label={t('skillOverview.department')}
        >
          <div className="ov-find">
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('skillOverview.search')}
              aria-label={t('skillOverview.search')}
            />
          </div>
          {term ? (
            <div className="ov-results">
              {matches.map((id) => (
                <Button key={id} variant="ghost" onClick={() => choose(id)}>
                  {pathName(id)}
                </Button>
              ))}
              {!matches.length && <p className="ov-empty">{t('skillOverview.noDepartments')}</p>}
            </div>
          ) : (
            <div className="ov-columns" ref={columnsRef}>
              {columns.map((ids, i) => (
                <div className="ov-column" key={i}>
                  {ids.map((id) => (
                    <div
                      className="ov-option"
                      key={id}
                      onPointerEnter={(e) => {
                        if (e.pointerType === 'mouse') expand(id)
                      }}
                    >
                      <Button
                        variant={id === value || expanded.includes(id) ? 'soft' : 'ghost'}
                        onKeyDown={(event) => {
                          if (event.key === 'ArrowRight' && id !== ALL && children.has(id)) {
                            event.preventDefault()
                            expand(id, true)
                          }
                        }}
                        onClick={() => choose(id)}
                      >
                        {label(id)}
                      </Button>
                      {id !== ALL && children.has(id) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-expanded={expanded.includes(id)}
                          aria-label={`${t('skillOverview.expand')} · ${label(id)}`}
                          onClick={() => expand(id, true)}
                        >
                          <ChevronRight size={14} />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
