import { DirectionalLight, Mesh, OrthographicCamera, Scene, ShadowMaterial, TOUCH, Vector3, WebGLRenderer } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { LayerId } from '../model/spec'
import { createFrame, createFramer, layerPreset, presets } from './framing'
import { AssemblyMotion, ease, motionSettings, unit } from './motion'
import { disposeModel } from './dispose'
import { makeKeyboardModel } from './keyboardModel'
import { QualityGovernor, qualitySettings, type QualityTier } from './quality'
import { useViewer } from './store'
import type { makeMacroModel } from './macroModel'

type Options = {
  render: WebGLRenderer; camera: OrthographicCamera; scene: Scene; light: DirectionalLight; floor: Mesh
  keys: ReturnType<typeof makeKeyboardModel>; stage: HTMLDivElement | null
  invalidate: () => void; ready: () => void; lost: () => void
}

export function createRuntime({ render, camera, scene, light, floor, keys: original, stage, invalidate, ready, lost }: Options) {
  const canvas = render.domElement
  const wheelTarget = stage?.closest('figure') ?? canvas
  const motion = new AssemblyMotion(), quality = new QualityGovernor()
  const from = createFrame(), pose = createFrame(), goal = createFrame(), compose = createFramer()
  const exitFrom = createFrame()
  const offset = new Vector3(), anchor = new Vector3()
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.dampingFactor = 0.16
  controls.minPolarAngle = 0.17
  controls.maxPolarAngle = Math.PI / 2 - 0.07
  controls.rotateSpeed = 0.61
  controls.zoomSpeed = 0.62
  canvas.setAttribute('aria-label', 'Interactive 3D mechanical keyboard model')
  render.shadowMap.autoUpdate = false
  light.shadow.autoUpdate = false

  let disposed = false, loading = false, readySent = false, readyJob = 0
  let running = false, interacting = false, scripted = true
  let lastTime = 0, lastWidth = 0, lastHeight = 0, lastProgress = -1, lastMask = ''
  let macro: ReturnType<typeof makeMacroModel> | undefined
  let alice: ReturnType<typeof makeKeyboardModel> | undefined
  let keys = original
  let macroActive = false, previousMacro = false
  let exitTime = -1
  let shot = '', shotElapsed = 0, shotDuration: number = motionSettings.cameraDuration, reset = -1
  let appliedQuality: QualityTier | '' = ''
  let input = useViewer.getState()
  let touchY: number | undefined
  const markers = [...(stage?.querySelectorAll<HTMLButtonElement>('[data-anchor]') ?? [])]
  const markerX = new Float32Array(markers.length), markerY = new Float32Array(markers.length)

  function wake() {
    if (disposed || document.hidden) return
    if (!running) lastTime = performance.now()
    running = true
    invalidate()
  }

  function selectAssembly() {
    if (input.scrollStudy) motion.scrub(input.scrollProgress)
    else if (input.view !== 'switch') motion.play(input.view === 'exploded' ? 1 : 0)
    quality.setMode(input.quality)
    if (input.view !== 'switch' || macro || loading) return
    loading = true
    stage?.removeAttribute('data-macro-error')
    stage?.setAttribute('data-macro-loading', 'true')
    import('./macroModel').then(({ makeMacroModel }) => {
      if (disposed) return
      macro = makeMacroModel(input.openSwitch, input.switchKind)
      macro.model.visible = false
      scene.add(macro.model)
      loading = false
      stage?.removeAttribute('data-macro-loading')
      wake()
    }).catch(() => {
      if (disposed) return
      loading = false
      stage?.removeAttribute('data-macro-loading')
      if (input.view !== 'switch') return
      stage?.setAttribute('data-macro-error', 'true')
      useViewer.getState().setView('assembled')
    })
  }

  function selectBoard() {
    if (input.board === 'alice' && !alice) {
      alice = makeKeyboardModel('alice')
      alice.model.visible = false
      scene.add(alice.model)
    }
    const next = input.board === 'alice' ? alice! : original
    if (keys !== next) {
      keys.model.visible = false
      keys = next
    }
  }

  const unsubscribe = useViewer.subscribe(next => {
    const scrollModeChanged = next.scrollStudy !== input.scrollStudy
    if ((next.view !== input.view || scrollModeChanged) && !scripted) shot = ''
    if (stage && (next.view !== input.view || next.board !== input.board || next.layer !== input.layer || next.keycapFocus !== input.keycapFocus
      || next.openSwitch !== input.openSwitch || next.resetCount !== input.resetCount)) {
      stage.dataset.stable = 'false'
      stage.dataset.hotspots = 'false'
    }
    input = next
    if (scrollModeChanged) updateScrollInput()
    selectAssembly()
    wake()
  })

  function startOrbit() {
    interacting = true
    scripted = false
    if (stage) { stage.dataset.stable = 'false'; stage.dataset.hotspots = 'false' }
    wake()
  }
  function endOrbit() { interacting = false; wake() }
  function onVisibility() {
    running = false
    if (document.hidden) interacting = false
    else wake()
  }
  function onContextLost(event: Event) { event.preventDefault(); lost() }

  function updateScrollInput() {
    touchY = undefined
    canvas.style.touchAction = input.scrollStudy ? 'none' : 'pan-y'
    controls.touches.ONE = input.scrollStudy ? null : TOUCH.ROTATE
  }

  function scrubBy(distance: number) {
    input.setScrollProgress(unit(input.scrollProgress + distance / 520))
  }

  function onWheel(event: WheelEvent) {
    if (event.altKey) return
    if (input.scrollStudy || event.target === canvas) event.stopImmediatePropagation()
    if (!input.scrollStudy || event.ctrlKey || event.metaKey) return
    const unitSize = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? canvas.clientHeight : 1
    if (!event.deltaY) return
    event.preventDefault()
    scrubBy(event.deltaY * unitSize)
  }

  function onTouchStart(event: TouchEvent) {
    touchY = input.scrollStudy && event.touches.length === 1 ? event.touches[0].clientY : undefined
  }

  function onTouchMove(event: TouchEvent) {
    if (touchY === undefined || event.touches.length !== 1) return
    const nextY = event.touches[0].clientY
    scrubBy(touchY - nextY)
    touchY = nextY
  }

  function onTouchEnd() { touchY = undefined }

  function syncQuality(tier: QualityTier, width: number, height: number, resized: boolean) {
    if (tier === appliedQuality && !resized) return false
    const settings = qualitySettings[tier]
    render.setPixelRatio(Math.min(window.devicePixelRatio, settings.pixelRatio))
    render.setSize(width, height, false)
    if (tier !== appliedQuality) {
      light.shadow.map?.dispose()
      light.shadow.map = null
      light.shadow.mapSize.setScalar(settings.shadow)
      light.shadow.radius = settings.shadowRadius
      appliedQuality = tier
      stage?.setAttribute('data-quality', tier)
    }
    return true
  }

  function poseCamera(width: number, height: number, dt: number, snap: boolean, progress: number, resized: boolean) {
    const bounds = macroActive && macro ? macro.bounds : keys.bounds
    const preset = macroActive ? presets.macro : input.layer ? layerPreset(input.layer, input.keycapFocus) : presets.hero
    compose(goal, bounds, preset, width, height, !macroActive && !input.layer ? progress : 0)
    controls.minZoom = Math.min(goal.zoom * 0.67, camera.zoom)
    controls.maxZoom = Math.max(goal.zoom * (input.keycapFocus || macroActive ? 2.1 : 2.5), camera.zoom)
    controls.enableDamping = !snap
    controls.dampingFactor = Math.max(0.08, Math.min(0.97, -Math.expm1(-11 * dt)))
    if (interacting) return controls.update(dt)

    const newShot = macroActive ? 'macro' : `${input.board}/${input.keycapFocus ? 'one-cap' : input.layer || 'board'}`
    if (shot !== newShot || reset !== input.resetCount || resized) {
      shot = newShot
      reset = input.resetCount
      from.target.copy(controls.target)
      from.orientation.copy(camera.quaternion)
      from.distance = controls.target.distanceTo(camera.position)
      from.zoom = camera.zoom
      shotDuration = macroActive !== previousMacro ? motionSettings.macroDuration : motionSettings.cameraDuration
      shotElapsed = snap || !readySent ? shotDuration : 0
      scripted = true
    }
    if (!scripted) return controls.update(dt)

    shotElapsed = snap ? shotDuration : Math.min(shotDuration, shotElapsed + dt)
    const t = ease(shotElapsed / shotDuration)
    pose.target.copy(from.target).lerp(goal.target, t)
    pose.orientation.copy(from.orientation).slerp(goal.orientation, t)
    pose.distance = from.distance + (goal.distance - from.distance) * t
    pose.zoom = from.zoom * Math.pow(goal.zoom / from.zoom, t)
    controls.target.copy(pose.target)
    camera.position.copy(pose.target).add(offset.set(0, 0, pose.distance).applyQuaternion(pose.orientation))
    camera.quaternion.copy(pose.orientation)
    if (camera.zoom !== pose.zoom) { camera.zoom = pose.zoom; camera.updateProjectionMatrix() }
    return shotElapsed < shotDuration
  }

  function pullBackFromMacro(width: number, height: number, dt: number) {
    if (exitTime < 0) {
      exitTime = 0
      exitFrom.target.copy(controls.target)
      exitFrom.zoom = camera.zoom
      exitFrom.orientation.copy(camera.quaternion)
    }
    exitTime = unit(exitTime + dt / 0.66)
    const t = ease(exitTime)
    compose(goal, keys.bounds, presets.hero, width, height)
    const zoom = Math.min(exitFrom.zoom, goal.zoom * 0.79)
    camera.zoom = exitFrom.zoom * Math.pow(zoom / exitFrom.zoom, t)
    controls.target.copy(exitFrom.target).lerp(goal.target, t)
    camera.position.copy(controls.target).add(offset.set(0, 0, 530).applyQuaternion(exitFrom.orientation))
    camera.quaternion.copy(exitFrom.orientation)
    camera.updateProjectionMatrix()
    return exitTime < 1
  }

  function placeMarkers(width: number, height: number, stable: boolean) {
    const show = stable && !macroActive && !input.layer && motion.progress > 0.88
    if (stage) stage.dataset.hotspots = String(show)
    if (!show) return
    camera.updateMatrixWorld()
    for (let i = 0; i < markers.length; i++) {
      const marker = markers[i], id = marker.dataset.anchor as LayerId
      const box = keys.localBounds[id]
      anchor.set(box.max.x * Number(marker.dataset.side), box.max.y + keys.layers[id].position.y, box.max.z * 0.65).project(camera)
      const x = (1 + anchor.x) * width / 2, y = (1 - anchor.y) * height / 2
      markerX[i] = x; markerY[i] = y
      let inside = x > 25 && x < width - 25 && y > 42 && y < height - 49
      for (let j = 0; j < i && inside; j++) {
        if (!markers[j].hidden && Math.abs(markerX[j] - x) < 46 && Math.abs(markerY[j] - y) < 46) inside = false
      }
      marker.hidden = !inside
      if (inside) marker.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -50%)`
    }
  }

  wheelTarget.addEventListener('wheel', onWheel, { capture: true, passive: false })
  canvas.addEventListener('touchstart', onTouchStart, { passive: true })
  canvas.addEventListener('touchmove', onTouchMove, { passive: true })
  canvas.addEventListener('touchend', onTouchEnd)
  canvas.addEventListener('touchcancel', onTouchEnd)
  canvas.addEventListener('webglcontextlost', onContextLost)
  canvas.addEventListener('lostpointercapture', endOrbit)
  document.addEventListener('visibilitychange', onVisibility)
  controls.addEventListener('start', startOrbit)
  controls.addEventListener('change', wake)
  controls.addEventListener('end', endOrbit)
  updateScrollInput()
  selectAssembly()
  wake()

  return {
    wake,
    frame(now: number, width: number, height: number, snap: boolean) {
      if (document.hidden || !width || !height) return
      const elapsed = Math.max(0, now - lastTime), dt = elapsed / 1000
      selectBoard()
      lastTime = now
      const resized = width !== lastWidth || height !== lastHeight
      lastWidth = width; lastHeight = height
      const wantsMacro = input.view === 'switch' && !!macro
      const leavingMacro = !wantsMacro && macroActive && !snap
      if (leavingMacro && interacting) exitTime = -1
      const pullingBack = leavingMacro && (interacting || pullBackFromMacro(width, height, dt))
      if (!pullingBack) {
        if (exitTime >= 0 && wantsMacro) shot = ''
        exitTime = -1
        macroActive = wantsMacro
      }
      const progress = macroActive ? motion.progress : motion.step(dt, snap)
      const macroFrame = macroActive ? macro!.step(dt, input.openSwitch, input.travel, snap, input.switchKind) : undefined
      const mask = `${macroActive}/${input.board}/${input.layer}/${input.keycapFocus}/${quality.tier}`
      const modelChanged = mask !== lastMask || progress !== lastProgress || !!macroFrame?.changed
      if (modelChanged) {
        keys.update(progress, input.layer, input.keycapFocus, quality.tier === 'low')
        keys.model.visible = !macroActive
        if (macro) macro.model.visible = macroActive
      }
      if (macroActive !== previousMacro || !readySent) {
        const extent = macroActive ? 24 : 220
        if (macroActive) light.position.set(-38, 82, 53)
        else light.position.set(-150, 265, 150)
        light.shadow.camera.left = light.shadow.camera.bottom = -extent
        light.shadow.camera.right = light.shadow.camera.top = extent
        light.shadow.camera.updateProjectionMatrix()
        light.shadow.normalBias = macroActive ? 0.04 : 0.23
        floor.position.y = macroActive ? -2.65 : -0.91
      }
      if (floor.material instanceof ShadowMaterial) floor.material.opacity = macroActive ? 0.13 : 0.2 - progress * 0.074
      const cameraMoving = pullingBack && !interacting || poseCamera(width, height, dt, snap, progress, resized)
      const active = (macroActive ? !!macroFrame?.active : motion.active) || cameraMoving || interacting
      const tier = active && running && !resized && readySent ? quality.sample(elapsed) : quality.tier
      if (syncQuality(tier, width, height, resized) || modelChanged || !readySent) {
        render.shadowMap.needsUpdate = true
        light.shadow.needsUpdate = true
      }
      if (stage) {
        const status = macroActive || input.layer ? 'inspection' : motion.status
        if (stage.dataset.motion !== status) stage.dataset.motion = status
        if (stage.dataset.stable !== String(!active)) stage.dataset.stable = String(!active)
        if (modelChanged) stage.style.setProperty('--assembly-progress', String(progress))
      }
      if (cameraMoving || !active || modelChanged) placeMarkers(width, height, !active)
      previousMacro = macroActive
      lastMask = mask; lastProgress = progress
      if (!readySent) {
        readySent = true
        readyJob = requestAnimationFrame(ready)
      }
      if (active) wake()
      else running = false
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(readyJob)
      unsubscribe()
      controls.dispose()
      wheelTarget.removeEventListener('wheel', onWheel, true)
      canvas.removeEventListener('touchstart', onTouchStart)
      canvas.removeEventListener('touchmove', onTouchMove)
      canvas.removeEventListener('touchend', onTouchEnd)
      canvas.removeEventListener('touchcancel', onTouchEnd)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('lostpointercapture', endOrbit)
      document.removeEventListener('visibilitychange', onVisibility)
      if (macro) { scene.remove(macro.model); disposeModel(macro.model) }
      if (alice) { scene.remove(alice.model); disposeModel(alice.model) }
    },
  }
}
