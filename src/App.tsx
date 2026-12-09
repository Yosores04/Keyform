import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { boardIds, boards, type BoardId } from './model/boards'
import { layers, spec, type LayerId } from './model/spec'
import { switchProfiles } from './model/switchProfiles'
import { TechnicalPlan } from './viewer/TechnicalPlan'
import { SwitchLabControls, SwitchLabDetails } from './viewer/SwitchLab'
import { useViewer } from './viewer/store'
import type { QualityMode } from './viewer/quality'

const Scene = lazy(() => import('./viewer/Scene'))
const componentOrder = Object.keys(layers) as LayerId[]
const hotspots: [LayerId, number][] = [['keycaps', -0.46], ['mounting-plate', 0.72], ['pcb', -0.64], ['bottom-case', 0.49]]
const componentLists = {
  '75': componentOrder,
  alice: componentOrder.filter(id => boards.alice.layers.includes(id)),
}
const partNumber = (board: BoardId, id: LayerId) => String(componentLists[board].indexOf(id) + 1).padStart(2, '0')
const aliceDetails: Partial<Record<LayerId, string>> = {
  keycaps: 'Five sculpted rows follow the two angled key fields. Each thumb has its own convex spacebar.',
  'top-case': 'The aluminium bezel frames both key fields and forms the bridge between them.',
  stabilizers: 'Each spacebar has its own stabilizer wire, which keeps that bar level under an off-center press.',
  'mounting-plate': 'The 1.5 mm plate locates 66 switches in cutouts aligned with the two key fields.',
  pcb: 'One circuit board spans both angled key fields. The switch matrix lets the controller scan keys on either side.',
}
const partDetail = (board: BoardId, id: LayerId) => (board === 'alice' ? aliceDetails[id] : undefined) ?? layers[id].detail

function Icon({ name, size = 16 }: { name: 'arrow' | 'down' | 'orbit' | 'reset' | 'stack' | 'square'; size?: number }) {
  const paths = {
    arrow: 'M4 12h15m-6-6 6 6-6 6', down: 'M12 4v15m-6-6 6 6 6-6',
    reset: 'M3.3 10a9 9 0 1 1 1.3 7M3 5v5h5',
    orbit: 'M12 3v18m-9-9h18M12 3c3 2 4.5 5 4.5 9s-1.5 7-4.5 9c-3-2-4.5-5-4.5-9S9 5 12 3Zm0 0a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
    stack: 'm3 8 9-4 9 4-9 4-9-4Zm0 4 9 4 9-4M3 16l9 4 9-4',
    square: 'M4 7h16v10H4zM7 10h1m3 0h2m3 0h1M7 14h1m3 0h6',
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}

function Mark() {
  return <span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></span>
}

function supportsWebGL() {
  try {
    const context = document.createElement('canvas').getContext('webgl2')
    if (!context) return false
    context.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

class ViewerBoundary extends Component<{ children: ReactNode; fallback: ReactNode; lost: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.lost() }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

function AssemblyScrubber() {
  const percent = useViewer(state => Math.round(state.scrollProgress * 100))
  return <label className="sequence-control mono">
    <span>Scroll or swipe here</span>
    <input aria-label="Assembly progress" aria-valuetext={`${percent}% exploded`} type="range" min="0" max="100" value={percent}
      onChange={event => useViewer.getState().setScrollProgress(event.currentTarget.valueAsNumber / 100)} />
  </label>
}

function Stage({ reduced }: { reduced: boolean }) {
  const [available, setAvailable] = useState(supportsWebGL)
  const [ready, setReady] = useState(false)
  const view = useViewer(state => state.view)
  const board = useViewer(state => state.board)
  const model = boards[board]
  const layer = useViewer(state => state.layer)
  const kind = useViewer(state => state.switchKind)
  const scrollStudy = useViewer(state => state.scrollStudy)
  const quality = useViewer(state => state.quality)
  const keycapFocus = useViewer(state => state.keycapFocus)
  const host = useRef<HTMLDivElement>(null)
  const { setView, setLayer, resetCamera, setScrollStudy, setQuality, setKeycapFocus } = useViewer.getState()
  const onReady = useCallback(() => setReady(true), [])
  const onLost = useCallback(() => {
    const state = useViewer.getState()
    if (state.scrollStudy) state.setScrollStudy(false)
    setAvailable(false)
  }, [])
  const macro = view === 'switch'
  const fallback = macro ? <p className="stage-loading mono">WebGL unavailable · Switch specifications below</p> : <TechnicalPlan board={board} />
  const stageDescription = layer ? keycapFocus ? 'F key · Home row' : layers[layer].name : macro ? `${switchProfiles[kind].label} switch` : model.name
  return <figure id="viewer" className="viewer" aria-label="KEYFORM model viewer">
    <div className="stage" ref={host} aria-busy={available && !ready}>
      <div className="stage-top">
        <span className="mono stage-label" aria-live="polite"><span className="stage-dot" />{stageDescription}</span>
        {available ? <label className="quality-control mono"><span>Quality</span>
          <select value={quality} aria-label="Rendering quality" onChange={event => setQuality(event.currentTarget.value as QualityMode)}>
            <option value="auto">Auto</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
          </select>
        </label> : <span className="mono stage-mode">{macro ? 'Switch Lab' : 'Technical drawing'}</span>}
      </div>
      <div className="canvas-wrap" data-ready={available && ready}>
        {available ? <ViewerBoundary lost={onLost} fallback={fallback}><Suspense fallback={null}><Scene reduced={reduced} host={host} ready={onReady} lost={onLost} /></Suspense></ViewerBoundary> : fallback}
        {available && !ready && <div className="stage-loading mono" role="status">Loading model</div>}
      </div>
      {available && <>
        <span className="macro-loading mono" role="status">Loading switch</span>
        <span className="macro-error mono" role="status">Switch view unavailable</span>
        <div className="hotspots" aria-label="Component hotspots">
          {hotspots.map(([id, side]) => <button className="hotspot mono" key={id} type="button" data-anchor={id} data-side={side}
            aria-label={`Inspect ${layers[id].name}`} title={layers[id].name} onClick={() => setLayer(id)}>{partNumber(board, id)}</button>)}
        </div>
        {scrollStudy && <div className="scroll-progress" aria-hidden="true"><i /></div>}
      </>}
      {available && <div className="stage-bottom">
        {scrollStudy ? <AssemblyScrubber /> : <span className="mono orbit-hint"><Icon name="orbit" size={15} /> <span>Drag to rotate<span className="orbit-zoom"> · Pinch or Alt + scroll to zoom</span></span></span>}
        <button className="reset" type="button" onClick={resetCamera} title="Reset camera" aria-label="Reset camera"><Icon name="reset" /></button>
      </div>}
    </div>
    <figcaption className={`viewer-toolbar${macro ? ' lab-toolbar' : ''}`} aria-label="Viewer controls">
      {macro ? <SwitchLabControls kind={kind} available={available} /> : available ? <>
        <div className="segments" aria-label="Assembly view">
          <button type="button" aria-pressed={view === 'assembled' && !layer && !scrollStudy} onClick={() => setView('assembled')}><Icon name="square" />Assembled</button>
          <button type="button" aria-pressed={view === 'exploded' && !layer && !scrollStudy} onClick={() => setView('exploded')}><Icon name="stack" />Exploded</button>
        </div>
        <div className="viewer-tools">
          <button className="scroll-control" type="button" aria-pressed={scrollStudy} aria-label="Scroll sequence" onClick={() => setScrollStudy(!scrollStudy)}>
            <Icon name="down" size={13} /> <span>Scroll<span className="scroll-long"> sequence</span></span>
          </button>
          <label className="layer-control"><span className="sr-only">Isolate a component</span>
            <select value={layer} onChange={event => setLayer(event.currentTarget.value as LayerId | '')}>
              <option value="">All components</option>
              {componentLists[board].map(id => <option value={id} key={id}>{layers[id].name}</option>)}
            </select>
          </label>
        </div>
      </> : <span className="toolbar-note mono">{layer ? partDetail(board, layer) : `${model.keys.length} keys · ${spec.pitch} mm key pitch`}</span>}
    </figcaption>
    {macro && <SwitchLabDetails kind={kind} />}
    {available && layer && <div className="inspection-note">
      <div><span className="mono annotation-index">{partNumber(board, layer)}</span> <strong>{stageDescription}</strong>
        <p>{keycapFocus ? 'The shallow dish centers the fingertip. The socket underneath fits the switch stem.' : partDetail(board, layer)}</p></div>
      <div className="inspection-actions">
        {layer === 'keycaps' && <button type="button" className="text-action" onClick={() => setKeycapFocus(!keycapFocus)}>{keycapFocus ? 'All keycaps' : 'Inspect F key'}</button>}
        <button type="button" className="text-action" onClick={() => setLayer('')}>Return to assembly</button>
      </div>
    </div>}
  </figure>
}

export function App() {
  const view = useViewer(state => state.view)
  const board = useViewer(state => state.board)
  const model = boards[board]
  const selected = useViewer(state => state.layer)
  const scrollStudy = useViewer(state => state.scrollStudy)
  const inLab = view === 'switch'
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  const showView = (next: typeof view, scroll: boolean) => {
    useViewer.getState().setView(next)
    if (scroll) document.getElementById('viewer')?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'nearest' })
  }
  const isolate = (id: LayerId) => {
    useViewer.getState().setLayer(id)
    document.getElementById('viewer')?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'center' })
  }

  return <>
    <header id="overview" className="site-header wrap">
      <a className="brand" href="#overview" aria-label="KEYFORM overview" onClick={() => showView('assembled', false)}><Mark /><span>KEYFORM</span></a>
      <nav aria-label="Main navigation">
        <button type="button" aria-current={view === 'assembled' && !selected && !scrollStudy ? 'page' : undefined} onClick={() => showView('assembled', true)}>Overview</button>
        <button type="button" aria-current={view === 'exploded' || scrollStudy ? 'page' : undefined} onClick={() => showView('exploded', true)}>Assembly</button>
        <button type="button" aria-label="Switch Lab" aria-current={inLab ? 'page' : undefined} onClick={() => showView('switch', false)}>
          <span className="nav-lab-full">Switch Lab</span><span className="nav-lab-short" aria-hidden="true">Lab</span>
        </button>
      </nav>
      {inLab
        ? <a className="index-link mono" href="#overview" onClick={() => showView('assembled', false)}>Back to keyboard</a>
        : <a className="index-link mono" href="#components">Component index <Icon name="down" size={13} /></a>}
    </header>

    <main className={inLab ? 'wrap lab-page' : 'wrap'}>
      <section className="intro" aria-labelledby="intro-title">
        <div className="hero-copy">
          {inLab ? <>
            <h1 id="intro-title">Switch <em>Lab.</em></h1>
            <p className="intro-description">Compare linear, tactile, and clicky switches. Take each one apart, then use Travel to see when its contacts close.</p>
          </> : <>
            <p className="eyebrow mono"><span />A study in mechanical design</p>
            <h1 id="intro-title"><span>The anatomy</span><span>of a <em>keystroke.</em></span></h1>
            <p className="intro-description">{board === 'alice'
              ? 'Two key clusters angle outward by 12°. Take the KEYFORM Alice apart to see how one chassis and PCB support both halves.'
              : 'A mechanical keyboard in three dimensions. Take the KEYFORM 75 apart to see what happens beneath your fingertips.'}</p>
            <div className="board-picker" role="group" aria-label="Keyboard model">
              <span className="mono" aria-hidden="true">Layout</span>
              <div className="segments">
                {boardIds.map(id => <button key={id} type="button" aria-pressed={board === id}
                  onClick={() => useViewer.getState().setBoard(id)}>{boards[id].label}</button>)}
              </div>
            </div>
            <button className="primary" type="button" onClick={() => showView('exploded', true)}>Explore the assembly <Icon name="arrow" size={18} /></button>
            <dl className="model-reference mono"><div><dt>Model</dt><dd>{model.code}</dd></div><div><dt>Finish</dt><dd>{model.finish}</dd></div></dl>
          </>}
        </div>
        <Stage reduced={reduced} />
      </section>

      {!inLab && <>
        <dl className="spec-strip" aria-label="Keyboard specifications">
          <div><dt className="mono">Form factor</dt><dd>{board === '75' ? <>75<span>%</span></> : model.form}</dd></div>
          <div><dt className="mono">Switches</dt><dd>{model.keys.length}{board === '75' && <> <span>+ rotary dial</span></>}</dd></div>
          <div><dt className="mono">Mount</dt><dd>Gasket</dd></div>
          <div><dt className="mono">Chassis</dt><dd>{Math.round(model.width)} × {Math.round(model.depth)} <span>mm</span></dd></div>
        </dl>

        <section className="component-section" id="components" aria-labelledby="components-title">
          <div className="section-intro">
            <h2 id="components-title">Under the keycaps.</h2>
            <p>Select a part to isolate it in the 3D viewer.</p>
          </div>
          <ul className="component-list">
            {componentLists[board].map(id => <li key={id}>
              <button onClick={() => isolate(id)} type="button" aria-pressed={selected === id}>
                <span className="mono component-number">{partNumber(board, id)}</span><span className="component-name">{layers[id].name}</span><span className="component-detail">{partDetail(board, id)}</span><Icon name="arrow" />
              </button>
            </li>)}
          </ul>
        </section>
      </>}
    </main>

    <footer className="site-footer wrap"><a className="brand" href="#overview" onClick={() => showView('assembled', false)}><Mark /><span>KEYFORM</span></a><span className="mono">The anatomy of a keystroke</span></footer>
  </>
}
