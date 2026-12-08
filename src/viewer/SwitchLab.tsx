import { isActuated, switchKinds, switchProfiles, type SwitchKind } from '../model/switchProfiles'
import { useViewer } from './store'

function SwitchTravel({ kind }: { kind: SwitchKind }) {
  const travel = useViewer(state => state.travel)
  const max = switchProfiles[kind].travel
  const status = isActuated(kind, travel) ? 'Actuated' : 'Contacts open'
  return <label className="travel lab-travel">
    <span className="mono">{travel.toFixed(1)} mm</span>
    <input aria-label="Switch travel in millimeters" type="range" min="0" max={max} step="0.1" value={travel}
      onChange={event => useViewer.getState().setTravel(event.currentTarget.valueAsNumber)} />
    <span className="mono lab-contact-status" aria-live="polite">{status}</span>
  </label>
}

export function SwitchLabControls({ kind, available }: { kind: SwitchKind; available: boolean }) {
  const open = useViewer(state => state.openSwitch)
  const { setSwitchKind, setOpenSwitch } = useViewer.getState()
  return <>
    <div className="segments lab-variants" role="group" aria-label="Switch type">
      {switchKinds.map(id => <button key={id} type="button" aria-pressed={kind === id} onClick={() => setSwitchKind(id)}>
        <span className="lab-swatch" style={{ backgroundColor: switchProfiles[id].color }} aria-hidden="true" />
        {switchProfiles[id].label}
      </button>)}
    </div>
    {available && <>
      <div className="segments lab-modes" role="group" aria-label="Switch view">
        <button type="button" aria-pressed={open} onClick={() => setOpenSwitch(true)}>Exploded</button>
        <button type="button" aria-pressed={!open} onClick={() => setOpenSwitch(false)}>Travel</button>
      </div>
      {!open && <SwitchTravel kind={kind} />}
    </>}
  </>
}

export function SwitchLabDetails({ kind }: { kind: SwitchKind }) {
  const profile = switchProfiles[kind]
  return <section className="lab-details" aria-label="Switch mechanism and comparison">
    <div className="lab-mechanism">
      <h2>{profile.mechanism}</h2>
      <p>{profile.description}</p>
      <a className="mono" href={profile.source} target="_blank" rel="noreferrer">{profile.reference} reference ↗</a>
    </div>
    <table className="lab-comparison">
      <caption>Nominal specifications · 4.0 mm total travel · Illustrated motion</caption>
      <thead>
        <tr><th scope="col">Switch</th><th scope="col">Actuation</th><th scope="col">Actuation force</th><th scope="col">Pressure point</th></tr>
      </thead>
      <tbody>
        {switchKinds.map(id => {
          const { label, actuation, actuationForce, pressurePoint } = switchProfiles[id]
          return <tr key={id} className={id === kind ? 'lab-current' : undefined}>
            <th scope="row">{label}</th><td>{actuation.toFixed(1)} mm</td><td>{actuationForce} cN</td>
            <td>{pressurePoint === null ? '—' : `${pressurePoint} cN`}</td>
          </tr>
        })}
      </tbody>
    </table>
  </section>
}
