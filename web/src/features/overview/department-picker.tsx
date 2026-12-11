import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Building2 } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/shared/ui/dialog'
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
  const [parent, setParent] = useState(ALL)
  const [search, setSearch] = useState('')
  const tree = useMemo(() => departments(data ?? {}), [data])
  const label = (id: string) =>
    tree.items.get(id)?.name ??
    t(
      id === ROOT
        ? 'skillOverview.direct'
        : id === UNASSIGNED
          ? 'skillOverview.unassigned'
          : 'skillOverview.all',
    )
  const paths = useMemo(
    () =>
      [...tree.items.keys()]
        .map((id) => ({
          id,
          path: tree
            .path(id)
            .map((d) => tree.items.get(d)?.name)
            .join(' / '),
          parent: tree.items.get(id)?.parentId,
        }))
        .sort((a, b) => a.path.localeCompare(b.path)),
    [tree],
  )
  const parents = new Set(paths.map((p) => p.parent))
  const term = search.trim().toLocaleLowerCase()
  const visible = paths.filter((p) =>
    term
      ? p.path.toLocaleLowerCase().includes(term)
      : (tree.items.has(p.parent!) ? p.parent : ALL) === parent,
  )
  const choose = (id: string) => {
    onChange(id)
    setOpen(false)
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setSearch('')
          const parentId = tree.items.get(value)?.parentId
          setParent(parentId && tree.items.has(parentId) ? parentId : ALL)
        }
      }}
    >
      <div className="grid min-w-40 flex-1 gap-1 text-sm">
        <span>{t('skillOverview.department')}</span>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="justify-start"
            aria-label={`${t('skillOverview.department')} · ${label(value)}`}
          >
            <Building2 size={16} />
            {label(value)}
          </Button>
        </DialogTrigger>
      </div>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>{t('skillOverview.department')}</DialogTitle>
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={t('skillOverview.search')}
          placeholder={t('skillOverview.search')}
        />
        {!term && (
          <nav aria-label={t('skillOverview.department')} className="flex flex-wrap items-center gap-1">
            {[ALL, ...tree.path(parent)].map((id) => (
              <Button size="xs" variant="ghost" key={id} onClick={() => setParent(id)}>
                {label(id)}
              </Button>
            ))}
          </nav>
        )}
        <div className="max-h-[50vh] space-y-1 overflow-y-auto">
          {!term &&
            (parent === ALL ? [ALL, ROOT, UNASSIGNED] : [parent]).map((id) => (
              <Button variant="secondary" className="mr-1" size="sm" key={id} onClick={() => choose(id)}>
                {label(id)}
              </Button>
            ))}
          {visible.map((item) => (
            <div key={item.id} className="flex items-center gap-1">
              <Button
                className="h-auto min-h-8 flex-1 justify-start whitespace-normal text-left"
                variant={value === item.id ? 'secondary' : 'ghost'}
                onClick={() => choose(item.id)}
              >
                {term ? item.path : label(item.id)}
              </Button>
              {parents.has(item.id) && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${t('skillOverview.expand')} · ${label(item.id)}`}
                  onClick={() => {
                    setSearch('')
                    setParent(item.id)
                  }}
                >
                  <ChevronRight size={16} />
                </Button>
              )}
            </div>
          ))}
          {term && !visible.length && (
            <p className="py-3 text-sm text-muted-foreground">{t('skillOverview.noDepartments')}</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
