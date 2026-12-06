import { lazy, Suspense, type ComponentType } from 'react'
import { RoleGuard } from '@/shared/components/role-guard'
import { clearDynamicImportReloadGuard, recoverFromDynamicImportError } from '@/shared/lib/dynamic-import-recovery'

export function createLazyRouteComponent<TModule extends Record<string, unknown>>(
  importer: () => Promise<TModule>,
  exportName: keyof TModule,
) {
  let LoadedComponent: ComponentType<Record<string, unknown>> | undefined
  let loading: Promise<{ default: ComponentType<Record<string, unknown>> }> | undefined

  function load() {
    loading ??= importer().catch((error) => {
      if (recoverFromDynamicImportError(error)) {
        return new Promise<never>(() => {})
      }
      throw error
    }).then((module) => {
      clearDynamicImportReloadGuard()
      LoadedComponent = module[exportName] as ComponentType<Record<string, unknown>>
      return { default: LoadedComponent }
    })
    return loading
  }

  const LazyComponent = lazy(load)

  function LazyRouteComponent(props: Record<string, unknown>) {
    // Router awaits preload before switching pages. Render the loaded module directly so
    // React.lazy does not introduce another suspended frame for an already resolved import.
    const Component = LoadedComponent ?? LazyComponent
    return <Suspense fallback={null}><Component {...props} /></Suspense>
  }

  return Object.assign(LazyRouteComponent, { preload: async () => { await load() } })
}

export function createRoleProtectedRouteComponent<TModule extends Record<string, unknown>>(
  importer: () => Promise<TModule>,
  exportName: keyof TModule,
  allowedRoles: readonly string[],
) {
  const RouteComponent = createLazyRouteComponent(importer, exportName)

  function RoleProtectedRouteComponent(props: Record<string, unknown>) {
    return <RoleGuard allowedRoles={allowedRoles}><RouteComponent {...props} /></RoleGuard>
  }

  return Object.assign(RoleProtectedRouteComponent, { preload: RouteComponent.preload })
}
