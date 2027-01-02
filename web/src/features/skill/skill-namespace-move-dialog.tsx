import { LoadingIndicator } from '@/shared/components/loading-indicator'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { skillLifecycleApi } from '@/api/client'
import { isBuiltinNamespace } from '@/shared/lib/builtin-namespace'
import { formatSkillCoordinate } from '@/shared/lib/skill-coordinate'
import { toast } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/shared/ui/dialog'
import { NamespaceSelectItem, NamespaceSelectTrigger } from '@/shared/components/namespace-select'
import { Select, SelectContent, SelectValue } from '@/shared/ui/select'

interface Props {
  skillId: number
  namespace: string
  slug: string
  onMoved: (namespace: string) => Promise<void>
}

export function SkillNamespaceMoveDialog({ skillId, namespace, slug, onMoved }: Props) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [target, setTarget] = useState('')
  const targets = useQuery({
    queryKey: ['skills', namespace, slug, 'move-targets', skillId],
    queryFn: () => skillLifecycleApi.namespaceMoveTargets(skillId),
    enabled: open,
    retry: false,
  })
  const move = useMutation({
    mutationFn: (destination: string) => skillLifecycleApi.moveNamespace(skillId, { source: namespace, target: destination }),
    onSuccess: async (_, destination) => {
      setOpen(false)
      toast.success(t('skillNamespaceMove.success'))
      await client.invalidateQueries({ refetchType: 'none' })
      await onMoved(destination)
    },
  })
  const options = (targets.data ?? []).filter(option => !isBuiltinNamespace(option.slug) && option.slug !== namespace)
  return <Dialog open={open} onOpenChange={(next) => {
    if (move.isPending) return
    if (next) { setTarget(''); move.reset() }
    setOpen(next)
  }}>
    <DialogTrigger asChild><Button className="w-full bg-destructive/10 text-destructive hover:bg-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30" variant="secondary" size="sm" data-analytics-id="skill.namespace.move.open">{t('skillNamespaceMove.title')}</Button></DialogTrigger>
    <DialogContent closeAnalyticsId="skill.namespace.move.cancel">
      <DialogHeader>
        <DialogTitle>{t('skillNamespaceMove.title')}</DialogTitle>
        <DialogDescription className="flex items-start gap-2 rounded-lg bg-warning/10 p-3 text-left text-foreground">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <span>{t('skillNamespaceMove.description')}</span>
        </DialogDescription>
      </DialogHeader>
      <code className="break-all text-sm">{formatSkillCoordinate(namespace, slug)}</code>
      {targets.isLoading ? <p><LoadingIndicator label={t('skillNamespaceMove.loading')} /></p>
        : targets.isError ? <p role="alert" className="border-l-2 border-destructive pl-2 text-sm text-foreground">{targets.error.message || t('skillNamespaceMove.loadError')}</p>
        : !options.length ? <p className="text-sm text-muted-foreground">{t('skillNamespaceMove.empty')}</p>
        : <Select value={target} onValueChange={setTarget} disabled={move.isPending}>
          <NamespaceSelectTrigger data-analytics-id="skill.namespace.move.select" aria-label={t('skillNamespaceMove.target')}>
            <SelectValue placeholder={t('skillNamespaceMove.select')} />
          </NamespaceSelectTrigger>
          <SelectContent>
            {options.map(option => (
              <NamespaceSelectItem key={option.slug} namespace={option} data-analytics-id="skill.namespace.move.option" />
            ))}
          </SelectContent>
        </Select>}
      {target && <p className="text-sm">{t('skillNamespaceMove.coordinate')} <code className="break-all">{formatSkillCoordinate(target, slug)}</code></p>}
      {move.isError && <p role="alert" className="border-l-2 border-destructive pl-2 text-sm text-foreground">{move.error.message || t('skillNamespaceMove.failed')}</p>}
      <DialogFooter>
        <Button variant="outline" data-analytics-id="skill.namespace.move.cancel" disabled={move.isPending} onClick={() => setOpen(false)}>{t('dialog.cancel')}</Button>
        <Button variant="destructive" data-analytics-id="skill.namespace.move.confirm" disabled={move.isPending || targets.isError || !options.some(o => o.slug === target)} onClick={() => move.mutate(target)}>{t('skillNamespaceMove.confirm')}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
}
