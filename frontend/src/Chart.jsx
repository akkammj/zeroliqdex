import { useEffect, useRef, useState } from 'react'

function SingleChart({ symbol, isExpanded, onToggle }) {
  const container = useRef(null)

  useEffect(() => {
    const script = document.createElement('script')
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js'
    script.type = 'text/javascript'
    script.async = true
    script.innerHTML = JSON.stringify({
      autosize: true,
      symbol: symbol,
      interval: '15',
      timezone: 'Etc/UTC',
      theme: 'light',
      style: '1',
      locale: 'en',
      enable_publishing: false,
      allow_symbol_change: true,
      hide_side_toolbar: false,
      details: false,
      support_host: 'https://www.tradingview.com',
    })
    if (container.current) {
      container.current.innerHTML = ''
      container.current.appendChild(script)
    }
  }, [symbol])

  const boxStyle = isExpanded
    ? {
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 1000,
        background: '#fff',
        border: 'none',
        borderRadius: 0,
      }
    : {
        height: '500px',
        border: '1px solid #ccc',
        borderRadius: '8px',
        overflow: 'hidden',
        position: 'relative',
      }

  return (
    <div style={boxStyle}>
      <button
        onClick={onToggle}
        style={{
          position: 'absolute',
          top: '8px',
          right: '8px',
          zIndex: 10,
          padding: '6px 12px',
          fontSize: '13px',
          cursor: 'pointer',
          background: '#2196f3',
          color: 'white',
          border: 'none',
          borderRadius: '4px',
        }}
      >
        {isExpanded ? 'Close' : 'Expand'}
      </button>
      <div ref={container} style={{ height: '100%', width: '100%' }}></div>
    </div>
  )
}

function Chart() {
  const symbols = ['BINANCE:BTCUSDT', 'BINANCE:ETHUSDT', 'BINANCE:BNBUSDT', 'BINANCE:LTCUSDT']
  const [expanded, setExpanded] = useState(null)

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(2, 1fr)',
      gap: '15px',
      margin: '20px 0',
    }}>
      {symbols.map((sym) => (
        <SingleChart
          key={sym}
          symbol={sym}
          isExpanded={expanded === sym}
          onToggle={() => setExpanded(expanded === sym ? null : sym)}
        />
      ))}
    </div>
  )
}

export default Chart
