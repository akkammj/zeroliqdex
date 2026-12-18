import { useState } from 'react'
import KlineChart from './KlineChart.jsx'

function MultiChart({ positionInfo = null, onStopLossDrag = null, onTakeProfitDrag = null, onStopLossDragging = null, onTakeProfitDragging = null } = {}) {
  const [count, setCount] = useState(1)
  const [maximized, setMaximized] = useState(null)

  const counts = [1, 2, 3, 4]

  function gridStyle() {
    const cols = count === 1 ? '1fr' : '1fr 1fr'
    return { display: 'grid', gridTemplateColumns: cols, gap: '10px' }
  }

  return (
    <div style={{ padding: '10px', width: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
        <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#333' }}>Charts:</span>
        {counts.map((c) => (
          <button
            key={c}
            onClick={() => { setCount(c); setMaximized(null) }}
            style={{ width: '34px', height: '34px', fontSize: '14px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: count === c ? '#2196f3' : '#e0e0e0', color: count === c ? 'white' : '#333' }}
          >
            {c}
          </button>
        ))}
      </div>
      <div style={gridStyle()}>
        {Array.from({ length: count }).map((_, i) => {
          const isHidden = maximized !== null && maximized !== i
          return (
            <div
              key={i}
              style={{
                minWidth: 0,
                position: 'relative',
                display: isHidden ? 'none' : 'block',
                gridColumn: maximized === i ? '1 / -1' : 'auto',
              }}
            >
              <button
                onClick={() => setMaximized(maximized === i ? null : i)}
                title={maximized === i ? 'Restore' : 'Maximize'}
                style={{ position: 'absolute', top: '4px', right: '4px', zIndex: 50, width: '30px', height: '30px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: '#607d8b', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                {maximized === i ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 14 10 14 10 20" /><polyline points="20 10 14 10 14 4" /><line x1="14" y1="10" x2="21" y2="3" /><line x1="3" y1="21" x2="10" y2="14" /></svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" /><line x1="21" y1="3" x2="14" y2="10" /><line x1="3" y1="21" x2="10" y2="14" /></svg>
                )}
              </button>
              <KlineChart slot={i} positionInfo={positionInfo} onStopLossDrag={onStopLossDrag} onTakeProfitDrag={onTakeProfitDrag} onStopLossDragging={onStopLossDragging} onTakeProfitDragging={onTakeProfitDragging} />
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default MultiChart
