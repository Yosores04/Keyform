import { aliceCase, aliceField, aliceHalfPoint, aliceHalves, aliceOutline } from '../model/alice'
import { boards, type BoardId } from '../model/boards'
import { encoder, spec } from '../model/spec'

export function TechnicalPlan({ board }: { board: BoardId }) {
  const { keys, name, width, depth } = boards[board]
  const inset = 16
  const x = -width / 2, y = -depth / 2, ruler = depth / 2 + 9.5
  return <div className="technical-plan">
    <svg viewBox={`${x - inset} ${y - inset} ${width + inset * 2} ${depth + inset * 2}`}
      role="img" aria-label={`Top-view technical drawing of the ${name} keyboard`}>
      <g fill="none" stroke="currentColor" strokeLinejoin="round">
        {board === 'alice' ? <>
          <polygon points={aliceOutline(aliceCase.padding).map(point => point.join(',')).join(' ')} strokeWidth="0.8" />
          {aliceHalves.map(half => {
            const size = aliceField[half]
            const field = aliceHalfPoint(half, (half === 'left' ? -1 : 1) * size / 2, 0)
            return <rect key={half} x={-size / 2 - 1.21} y={-aliceField.halfDepth - 1.175} width={size + 2.42}
              height={aliceField.halfDepth * 2 + 2.35} rx="2.1" strokeWidth="0.45"
              transform={`translate(${field.x} ${field.z}) rotate(${-field.angle * 180 / Math.PI})`} />
          })}
        </> : <>
          <rect x={x} y={y} width={width} height={depth} rx={spec.case.radius} strokeWidth="0.8" />
          <rect x="-156.45" y="-60.45" width="312.9" height="120.9" rx="2" strokeWidth="0.45" />
          <circle cx={encoder.x} cy={encoder.z} r={encoder.knobDiameter / 2} strokeWidth="0.65" />
        </>}
        <path d={`M${x} ${ruler - 3}v6m${width}-6v6m${-width}-3h${width}`} strokeWidth="0.5" />
      </g>
      {keys.map(key => <g key={key.id} transform={`translate(${key.x} ${key.z}) rotate(${-(key.angle ?? 0) * 180 / Math.PI})`}>
        <rect x={-key.u * spec.pitch / 2 + 0.6} y="-9" width={key.u * spec.pitch - 1.2} height="18" rx="1.3"
          fill={spec.colors[key.color]} stroke="currentColor" strokeWidth="0.38" />
        <text y="1.6" textAnchor="middle" fontSize="4.2"
          fill={key.color === 'modifier' || key.color === 'arrow' ? spec.colors.lightLegend : spec.colors.darkLegend}>{key.label}</text>
      </g>)}
    </svg>
    <span className="mono">Top view · WebGL unavailable</span>
  </div>
}
