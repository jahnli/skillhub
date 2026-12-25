import { DepartmentTreeSelect, type DepartmentTreeNode } from '@semi-intl/avatar/department-tree-select'
import '@semi-intl/avatar/styles.css'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ALL, ROOT, UNASSIGNED, departments, type Overview } from './model'

export function DepartmentPicker({
  data,
  disabled,
  value,
  onChange,
}: {
  data: Overview
  disabled?: boolean
  value: string
  onChange: (id: string) => void
}) {
  const { t, i18n } = useTranslation()
  const { treeData, nodes } = useMemo(() => {
    const { items } = departments(data)
    const nodes = new Map<string, DepartmentTreeNode>()
    function addNode(value: string, label: string) {
      const node: DepartmentTreeNode = { value, label, children: [] }
      nodes.set(value, node)
      return node
    }

    const all = addNode(ALL, t('skillOverview.all'))
    for (const [id, department] of items) addNode(id, department.name ?? id)
    for (const [id, { parentId }] of items) {
      const parent = nodes.get(parentId ?? ALL) ?? all
      parent.children.push(nodes.get(id)!)
    }
    // Add ROOT after linking departments so it selects direct members only.
    all.children.push(
      addNode(ROOT, t('skillOverview.direct')),
      addNode(UNASSIGNED, t('skillOverview.unassigned')),
    )
    return { treeData: [all], nodes }
  }, [data, t])

  const label = nodes.get(value)?.label
  const department = t('skillOverview.department')
  return (
    <DepartmentTreeSelect
      treeData={treeData}
      disabled={disabled}
      value={value}
      onValueChange={(id) => onChange(id)}
      locale={i18n.language}
      aria-label={label ? `${department} · ${label}` : department}
    />
  )
}
