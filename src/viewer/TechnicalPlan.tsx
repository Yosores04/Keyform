import { encoder, keys, spec } from '../model/spec'

export function TechnicalPlan() {
  return <div className="technical-plan">
    <svg viewBox="-181 -84 362 168" role="img" aria-label="Top-view technical drawing of the KEYFORM 75 keyboard">
      <rect x="-164.5" y="-68.5" width="329" height="137" rx="7" fill="none" stroke="currentColor" strokeWidth="0.8" />
      <rect x="-156.45" y="-60.45" width="312.9" height="120.9" rx="2" fill="none" stroke="currentColor" strokeWidth="0.45" />
      {keys.map(key => <g key={key.id}>
        <rect x={key.x - key.u * spec.pitch / 2 + 0.6} y={key.z - 9} width={key.u * spec.pitch - 1.2} height="18" rx="1.3"
          fill={spec.colors[key.color]} stroke="currentColor" strokeWidth="0.38" />
        <text x={key.x} y={key.z + 1.6} textAnchor="middle" fontSize="4.2"
          fill={key.color === 'modifier' || key.color === 'arrow' ? spec.colors.lightLegend : spec.colors.darkLegend}>{key.label}</text>
      </g>)}
      <circle cx={encoder.x} cy={encoder.z} r={encoder.knobDiameter / 2} fill="none" stroke="currentColor" strokeWidth="0.65" />
      <path d="M-164.5 75v6m329-6v6m-329-3h329" stroke="currentColor" strokeWidth="0.5" />
    </svg>
    <span className="mono">Top view · WebGL unavailable</span>
  </div>
}
