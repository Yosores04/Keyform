import { useEffect, type RefObject } from 'react'
import { useViewer } from './store'

export function useScrollStudy(rail: RefObject<HTMLDivElement | null>, enabled: boolean) {
  useEffect(() => {
    const region = rail.current
    const intro = region?.firstElementChild as HTMLElement | undefined
    if (!enabled || !region || !intro) return
    let disposed = false
    let clean: (() => void) | undefined

    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (disposed) return
      gsap.registerPlugin(ScrollTrigger)
      const apply = (progress: number) => useViewer.getState().setScrollProgress(progress)
      let inset = 12
      const syncInset = () => {
        inset = Math.min(12, window.innerHeight - intro.offsetHeight - 12)
        region.style.setProperty('--scroll-inset', `${inset}px`)
      }
      syncInset()
      const trigger = ScrollTrigger.create({
        trigger: region,
        start: () => window.scrollY + region.getBoundingClientRect().top - inset,
        end: () => `+=${Math.max(1, region.offsetHeight - intro.offsetHeight)}`,
        invalidateOnRefresh: true,
        onRefreshInit: syncInset,
        onRefresh: self => apply(self.progress),
        onUpdate: self => apply(self.progress),
      })
      apply(trigger.progress)
      const resize = new ResizeObserver(() => { syncInset(); trigger.refresh() })
      resize.observe(intro)
      clean = () => { resize.disconnect(); trigger.kill(); region.style.removeProperty('--scroll-inset') }
    }).catch(() => {
      if (!disposed) useViewer.getState().setScrollStudy(false)
    })

    return () => { disposed = true; clean?.() }
  }, [enabled, rail])
}
