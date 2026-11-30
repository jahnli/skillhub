import { BookOpen, ClipboardList, GraduationCap, Layout, Megaphone, Network, Package, ShieldCheck } from 'lucide-react'

const icons = {
  'frontend-design': Layout, 'documentation-writer': BookOpen, 'diagram-maker': Network,
  'storytelling-advisor': Megaphone, 'plugin-scanner': Package,
}
export function RecommendationSkillIcon({ slug, className = 'h-5 w-5' }: { slug: string; className?: string }) {
  const Icon = Object.hasOwn(icons, slug) ? icons[slug as keyof typeof icons] : Package
  return <Icon aria-hidden className={`${className} shrink-0 text-muted-foreground`} strokeWidth={1.75} />
}
export function RecommendationTopicIcon({ id, className = 'h-6 w-6' }: { id: string; className?: string }) {
  const Icon = ({ 'daily-work': ClipboardList, 'design-docs': Layout, learning: GraduationCap, writing: Megaphone, research: BookOpen, 'safe-tools': ShieldCheck })[id] ?? Package
  return <Icon aria-hidden className={`${className} shrink-0 text-muted-foreground`} strokeWidth={1.75} />
}
