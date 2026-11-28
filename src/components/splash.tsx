import { useEffect } from 'react'
import { useStore } from '../store/store'

function Hand({ side }: { side: 'l' | 'r' }) {
  const skin = side === 'l' ? '#7d4e32' : '#b07a52'
  return (
    <g className={`hand hand-${side}`}>
      <g transform={side === 'r' ? 'translate(420,14) scale(-1,1)' : undefined}>
        <rect x="-70" y="48" width="160" height="104" rx="12" fill="#1f3b63" />
        <rect x="-70" y="48" width="160" height="22" rx="10" fill="#2a4f82" />
        <rect x="84" y="56" width="16" height="88" rx="5" fill="#dfe6ee" />
        <rect x="100" y="66" width="118" height="70" rx="32" fill={skin} />
        {[68, 86, 104, 122].map((y) => <rect key={y} x="186" y={y} width={side === 'l' ? 66 : 62} height="17" rx="8.5" fill={skin} stroke="#0e1a2b" strokeOpacity=".55" strokeWidth="1.5" />)}
        <path d="M206 70 v13 M206 88 v13 M206 106 v13 M206 124 v13" stroke="#0e1a2b" strokeOpacity=".28" strokeWidth="1.5" />
        <path d="M128 68 C150 36 196 34 222 50 C212 66 176 74 140 74 Z" fill={skin} stroke="#0e1a2b" strokeOpacity=".35" />
      </g>
    </g>
  )
}

export function Splash({ onDone }: { onDone: () => void }) {
  const { state } = useStore()
  const calm = state.settings.economy || state.settings.reducedMotion
  useEffect(() => {
    const id = window.setTimeout(onDone, calm ? 900 : 2700)
    return () => window.clearTimeout(id)
  }, [calm, onDone])

  return (
    <div className={calm ? 'splash calm' : 'splash'} onClick={onDone} role="presentation">
      <svg className="splash-hands" viewBox="0 0 420 200" aria-hidden="true">
        <Hand side="r" />
        <Hand side="l" />
      </svg>
      <div className="splash-word" aria-label="WeCanDeal">
        <span className="s1">We</span><span className="s2">Can</span><span className="s3">Deal</span>
      </div>
      <p className="splash-slogan">On fait un deal ?</p>
      <p className="splash-skip">Touche pour passer</p>
    </div>
  )
}
