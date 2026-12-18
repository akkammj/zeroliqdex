import { useEffect, useRef, useState } from 'react'
import { init, dispose } from 'klinecharts'
import './measureOverlay.js'
import './shapesOverlay.js'
import './customIndicators.js'

let chartCounter = 0

function loadStoredSettings(slot) {
  try {
    const raw = localStorage.getItem('perp_kline_settings_' + slot)
    return raw ? JSON.parse(raw) : null
  } catch (e) {
    return null
  }
}

function KlineChart({ height = 460, slot = 0, positionInfo = null, onStopLossDrag = null, onTakeProfitDrag = null, onStopLossDragging = null, onTakeProfitDragging = null } = {}) {
  const chartRef = useRef(null)
  const moveRef = useRef(null)
  const chartIdRef = useRef(null)
  if (chartIdRef.current === null) {
    chartIdRef.current = `kline-chart-${slot}-${Math.random().toString(36).slice(2, 10)}`
  }
  const containerRef = useRef(null)
  const propertiesRef = useRef(null)
  const toolbarRef = useRef(null)
  const indRef = useRef(null)
  const symbolRef = useRef('BTCUSDT')
  const timeframeRef = useRef('15m')
  const oldestRef = useRef(null)
  const positionOverlayIdsRef = useRef([])
  const hasPositionRef = useRef(false)
  const drawingRef = useRef({ name: null, id: null })
  const instCounterRef = useRef({})
  const storedRef = useRef(loadStoredSettings(slot))
  const [symbol, setSymbol] = useState(() => (storedRef.current && storedRef.current.symbol) || 'BTCUSDT')
  const [timeframe, setTimeframe] = useState(() => (storedRef.current && storedRef.current.timeframe) || '15m')
  const [chartType, setChartType] = useState(() => (storedRef.current && storedRef.current.chartType) || 'candle_solid')
  const [inputValue, setInputValue] = useState('')
  const [activeTool, setActiveTool] = useState(null)
  const [openGroup, setOpenGroup] = useState(null)
  const [selected, setSelected] = useState({})
  const [hoverTool, setHoverTool] = useState(null)
  const [indOpen, setIndOpen] = useState(false)
  const [instances, setInstances] = useState({})
  const [instSettings, setInstSettings] = useState({})
  const [settingsFor, setSettingsFor] = useState(null)
  const [candleUp, setCandleUp] = useState(() => (storedRef.current && storedRef.current.candleUp) || '#2DC08E')
  const [candleDown, setCandleDown] = useState(() => (storedRef.current && storedRef.current.candleDown) || '#F92855')
  const [selectedOverlayId, setSelectedOverlayId] = useState(null)
  const [overlaySettings, setOverlaySettings] = useState(null)
  const [showPriceText, setShowPriceText] = useState(() => (storedRef.current ? storedRef.current.showPriceText !== false : true))
  const [goToDateValue, setGoToDateValue] = useState('')
  const [markersOpen, setMarkersOpen] = useState(false)
  const [markersList, setMarkersList] = useState([])
  const markersRef = useRef([])
  const [showIndText, setShowIndText] = useState(() => (storedRef.current ? storedRef.current.showIndText !== false : true))
  const [propertiesOpen, setPropertiesOpen] = useState(false)
  const [propertiesPos, setPropertiesPos] = useState({ x: 0, y: 0 })
  const [bgColor, setBgColor] = useState(() => (storedRef.current && storedRef.current.bgColor) || '#FFFFFF')
  const [gridColor, setGridColor] = useState(() => (storedRef.current && storedRef.current.gridColor) || '#EDEDED')
  const [showGrid, setShowGrid] = useState(() => (storedRef.current ? storedRef.current.showGrid !== false : true))

  const timeframes = ['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '8h', '12h', '1d', '3d', '1w', '1M']

  const chartTypes = [
    { value: 'candle_solid', label: 'Candle' },
    { value: 'candle_stroke', label: 'Hollow' },
    { value: 'ohlc', label: 'Bar' },
    { value: 'area', label: 'Line' },
  ]

  const defaultLineColors = ['#FF9600', '#935EBD', '#2196F3', '#E11D74', '#01C5C4', '#00A000', '#FF5722', '#607D8B', '#9C27B0', '#3F51B5']

  const sourceOptions = ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4']

  const customMap = { MA: 'MAS', EMA: 'EMAS', SMA: 'SMAS', BBI: 'BBIS', BOLL: 'BOLLS', SAR: 'SARS', AVP: 'AVPS', LINE: 'LINEOV' }

  const multiLine = ['MA', 'EMA', 'SMA', 'BBI', 'BOLL', 'SAR', 'AVP', 'LINE']

  const paramsPerLine = { MA: 1, EMA: 1, SMA: 2, BBI: 4, BOLL: 2, SAR: 3, AVP: 1, LINE: 1 }

  const figuresPerLine = { MA: 1, EMA: 1, SMA: 1, BBI: 1, BOLL: 3, SAR: 1, AVP: 1, LINE: 1 }

  const addDefaults = { MA: ['20'], EMA: ['20'], SMA: ['20', '2'], BBI: ['10', '20', '30', '40'], BOLL: ['20', '2'], SAR: ['2', '2', '20'], AVP: ['500'], LINE: ['1'] }

  const sourceCapable = ['MA', 'EMA', 'SMA', 'BBI', 'BOLL', 'AVP', 'LINE']

  const defaultLevels = {
    RSI: [{ value: '70', color: '#F92855' }, { value: '30', color: '#2DC08E' }],
    WR: [{ value: '-20', color: '#F92855' }, { value: '-80', color: '#2DC08E' }],
    CCI: [{ value: '100', color: '#F92855' }, { value: '-100', color: '#2DC08E' }],
  }

  const defaultParams = {
    MA: [5, 10, 30, 60], EMA: [6, 12, 20], SMA: [12, 2], BBI: [3, 6, 12, 24], BOLL: [20, 2], SAR: [2, 2, 20], AVP: [500], LINE: [1],
    VOL: [5, 10, 20], MACD: [12, 26, 9], KDJ: [9, 3, 3], RSI: [6, 12, 24], BIAS: [6, 12, 24], BRAR: [26], CCI: [13], DMI: [14, 6], CR: [26, 10, 20, 40, 60], PSY: [12, 6], DMA: [10, 50, 10], TRIX: [12, 20], OBV: [30], VR: [24, 30], WR: [6, 10, 14], MTM: [6, 10], EMV: [14, 9], AO: [5, 34], ROC: [12, 6], PVT: [],
  }

  const paramLabels = {
    VOL: ['MA 1', 'MA 2', 'MA 3'], MACD: ['Short', 'Long', 'Signal'], KDJ: ['Period', 'M1', 'M2'], RSI: ['Period 1', 'Period 2', 'Period 3'], BIAS: ['Period 1', 'Period 2', 'Period 3'], BRAR: ['Period'], CCI: ['Period'], DMI: ['Period', 'MA Period'], CR: ['Period', 'MA 1', 'MA 2', 'MA 3', 'MA 4'], PSY: ['Period', 'MA Period'], DMA: ['Short', 'Long', 'MA Period'], TRIX: ['Period', 'MA Period'], OBV: ['MA Period'], VR: ['Period', 'MA Period'], WR: ['Period 1', 'Period 2', 'Period 3'], MTM: ['Period', 'MA Period'], EMV: ['Period', 'MA Period'], AO: ['Short', 'Long'], ROC: ['Period', 'MA Period'],
  }

  const mainIndicators = ['MA', 'EMA', 'SMA', 'BBI', 'BOLL', 'SAR', 'AVP', 'LINE']
  const subIndicators = ['VOL', 'MACD', 'KDJ', 'RSI', 'BIAS', 'BRAR', 'CCI', 'DMI', 'CR', 'PSY', 'DMA', 'TRIX', 'OBV', 'VR', 'WR', 'MTM', 'EMV', 'AO', 'ROC', 'PVT']

  const groups = [
    {
      id: 'lines',
      tools: [
        { name: 'segment', title: 'Trend Line', help: 'Click two points to draw a line between them', icon: <line x1="4" y1="19" x2="20" y2="5" /> },
        { name: 'rayLine', title: 'Ray', help: 'Click two points; the line starts at the first and extends to infinity', icon: <><line x1="4" y1="19" x2="20" y2="5" /><circle cx="4" cy="19" r="2.5" fill="currentColor" stroke="none" /></> },
        { name: 'straightLine', title: 'Extended Line', help: 'Click two points; the line extends to infinity on both sides', icon: <line x1="2" y1="21" x2="22" y2="3" /> },
        { name: 'horizontalStraightLine', title: 'Horizontal', help: 'Click one point to draw a horizontal line at that price', icon: <line x1="3" y1="12" x2="21" y2="12" /> },
        { name: 'horizontalRayLine', title: 'Horizontal Ray', help: 'Click one point; a horizontal line extends to one side', icon: <><line x1="3" y1="12" x2="21" y2="12" /><circle cx="3" cy="12" r="2.5" fill="currentColor" stroke="none" /></> },
        { name: 'horizontalSegment', title: 'Horizontal Segment', help: 'Click two points to draw a horizontal segment between them', icon: <><line x1="4" y1="12" x2="20" y2="12" /><circle cx="4" cy="12" r="2" fill="currentColor" stroke="none" /><circle cx="20" cy="12" r="2" fill="currentColor" stroke="none" /></> },
        { name: 'verticalStraightLine', title: 'Vertical', help: 'Click one point to draw a vertical line at that time', icon: <line x1="12" y1="3" x2="12" y2="21" /> },
        { name: 'verticalRayLine', title: 'Vertical Ray', help: 'Click one point; a vertical line extends to one side', icon: <><line x1="12" y1="3" x2="12" y2="21" /><circle cx="12" cy="21" r="2.5" fill="currentColor" stroke="none" /></> },
        { name: 'verticalSegment', title: 'Vertical Segment', help: 'Click two points to draw a vertical segment between them', icon: <><line x1="12" y1="4" x2="12" y2="20" /><circle cx="12" cy="4" r="2" fill="currentColor" stroke="none" /><circle cx="12" cy="20" r="2" fill="currentColor" stroke="none" /></> },
        { name: 'priceLine', title: 'Price Line', help: 'Click one point to draw a price line with a label', icon: <line x1="3" y1="12" x2="21" y2="12" strokeDasharray="3 2" /> },
      ],
    },
    {
      id: 'channels',
      tools: [
        { name: 'parallelStraightLine', title: 'Parallel Channel', help: 'Click two points for the first line, then one point for the channel width', icon: <><line x1="3" y1="16" x2="21" y2="8" /><line x1="3" y1="20" x2="21" y2="12" /></> },
        { name: 'priceChannelLine', title: 'Price Channel', help: 'Click three points to build a price channel', icon: <><line x1="3" y1="14" x2="21" y2="6" /><line x1="3" y1="20" x2="21" y2="12" /></> },
      ],
    },
    {
      id: 'fib',
      tools: [
        { name: 'fibonacciLine', title: 'Fibonacci', help: 'Click two points; Fibonacci levels are drawn between them', icon: <><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></> },
      ],
    },
    {
      id: 'notes',
      tools: [
        { name: 'simpleAnnotation', title: 'Note', help: 'Click one point to place a note on the chart', icon: <path d="M5 4h14v10H9l-4 4z" /> },
      ],
    },
    {
      id: 'measure',
      tools: [
        { name: 'measure', title: 'Measure', help: 'Click two points to count candles and measure price change', icon: <><path d="M3 3h18v6H3z" /><line x1="7" y1="3" x2="7" y2="6" /><line x1="11" y1="3" x2="11" y2="7" /><line x1="15" y1="3" x2="15" y2="6" /><line x1="19" y1="3" x2="19" y2="7" /></> },
      ],
    },
    {
      id: 'shapes',
      tools: [
        { name: 'rectShape', title: 'Rectangle', help: 'Click two points to draw a colored rectangle, optionally with text', icon: <rect x="4" y="6" width="16" height="12" /> },
        { name: 'circleShape', title: 'Circle', help: 'Click two points to draw a colored circle, optionally with text', icon: <circle cx="12" cy="12" r="8" /> },
        { name: 'triangleShape', title: 'Triangle', help: 'Click three points to draw a colored triangle, optionally with text', icon: <path d="M12 4 L20 20 L4 20 Z" /> },
      ],
    },
  ]

  function mapKlines(raw) {
    return raw.map((d) => ({
      timestamp: d[0],
      open: parseFloat(d[1]),
      high: parseFloat(d[2]),
      low: parseFloat(d[3]),
      close: parseFloat(d[4]),
      volume: parseFloat(d[5]),
    }))
  }

  function chartName(name) {
    return customMap[name] || name
  }

  function drawLevels(chart, paneId, levels) {
    const ids = []
    ;(levels || []).forEach((lv) => {
      const num = Number(lv.value)
      if (Number.isFinite(num)) {
        const id = chart.createOverlay({
          name: 'priceLine',
          points: [{ value: num }],
          lock: true,
          visible: lv.enabled !== false,
          styles: { line: { color: lv.color || '#999999', size: 1, style: 'dashed', dashedValue: [2, 2] } },
        }, paneId)
        ids.push(id || null)
      } else {
        ids.push(null)
      }
    })
    return ids
  }

  function removeLevels(chart, ids) {
    ;(ids || []).forEach((id) => { if (id) chart.removeOverlay(id) })
  }

  useEffect(() => {
    const id = chartIdRef.current
    const chart = init(id)
    chartRef.current = chart
    chart.setLoadDataCallback((params) => {
      const { type, callback } = params
      if (type !== 'forward') {
        callback([], false)
        return
      }
      const end = oldestRef.current
      if (!end) {
        callback([], false)
        return
      }
      fetch(`https://api.binance.com/api/v3/klines?symbol=${symbolRef.current}&interval=${timeframeRef.current}&endTime=${end - 1}&limit=1000`)
        .then((res) => res.json())
        .then((raw) => {
          if (!Array.isArray(raw) || raw.length === 0) {
            callback([], false)
            return
          }
          const data = mapKlines(raw)
          oldestRef.current = data[0].timestamp
          callback(data, raw.length >= 1000)
        })
        .catch(() => callback([], false))
    })
    if (typeof chart.setPaneOptions === 'function') {
      try {
        chart.setPaneOptions({ id: 'candle_pane', axis: { name: 'normal' } })
      } catch (e) {
        console.warn('Could not force yAxis normal mode:', e)
      }
    }
    applyCandleColorsRaw(chart, candleUp, candleDown)
    const saved = storedRef.current
    if (saved && saved.instances) {
      const savedInstances = saved.instances
      const savedSettings = saved.instSettings || {}
      const newInstances = {}
      Object.keys(savedInstances).forEach((key) => {
        const meta = savedInstances[key]
        const name = meta.name
        const isMain = meta.isMain
        const cname = chartName(name)
        let paneId
        if (isMain) {
          paneId = chart.createIndicator(cname, true, { id: 'candle_pane' })
        } else {
          paneId = chart.createIndicator(cname, false)
          const m = key.match(/_(\d+)$/)
          if (m) {
            const num = parseInt(m[1], 10)
            if (!instCounterRef.current[name] || instCounterRef.current[name] < num) instCounterRef.current[name] = num
          }
        }
        if (paneId) {
          const s = savedSettings[key]
          let levelIds = []
          if (s) {
            const nums = (s.params || []).map((v) => Number(v)).filter((v) => Number.isFinite(v) && v >= 0)
            const colors = s.colors && s.colors.length ? s.colors : defaultLineColors.slice(0, 4)
            const sizes = s.sizes && s.sizes.length ? s.sizes : colors.map(() => 1)
            const dashed = s.dashed && s.dashed.length ? s.dashed : colors.map(() => false)
            const lineCount = Math.max(10, colors.length)
            const lines = Array.from({ length: lineCount }, (_, i) => ({
              size: sizes[i % sizes.length] || 1,
              style: dashed[i % dashed.length] ? 'dashed' : 'solid',
              smooth: false,
              dashedValue: [2, 2],
              color: colors[i % colors.length],
            }))
            const override = { name: cname, styles: { lines } }
            if (s.params && nums.length === s.params.length && nums.length > 0) override.calcParams = nums
            if (s.sources && s.sources.length) override.extendData = { sources: [...s.sources] }
            chart.overrideIndicator(override, paneId)
            if (!isMain && s.levels) levelIds = drawLevels(chart, paneId, s.levels)
          }
          newInstances[key] = { name, isMain, paneId, levelOverlayIds: levelIds }
        }
      })
      setInstances(newInstances)
      setInstSettings(savedSettings)
    }
    let observer = null
    if (containerRef.current && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        if (chartRef.current) chartRef.current.resize()
      })
      observer.observe(containerRef.current)
    }
    function onWindowResize() {
      if (chartRef.current) chartRef.current.resize()
    }
    window.addEventListener('resize', onWindowResize)
    return () => {
      if (observer) observer.disconnect()
      window.removeEventListener('resize', onWindowResize)
      dispose(id)
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    const nowHasPosition = !!positionInfo
    if (nowHasPosition !== hasPositionRef.current) {
      hasPositionRef.current = nowHasPosition
      setTimeout(() => { if (chartRef.current) chartRef.current.resize() }, 50)
    }
    positionOverlayIdsRef.current.forEach((id) => { if (id) chart.removeOverlay(id) })
    positionOverlayIdsRef.current = []
    if (!positionInfo) return
    const lines = []
    if (positionInfo.entryPrice) lines.push({ value: positionInfo.entryPrice, color: '#2196F3', kind: 'entry' })
    if (positionInfo.stopLoss) lines.push({ value: positionInfo.stopLoss, color: '#F92855', kind: 'sl' })
    ;(positionInfo.takeProfits || []).forEach((tp, idx) => {
      if (!tp.triggered) {
        lines.push({ value: tp.price, color: '#2DC08E', kind: 'tp', tpIndex: idx })
        if (tp.futureStopLoss) {
          lines.push({ value: tp.futureStopLoss, color: 'rgba(255, 152, 0, 0.6)', kind: 'futureSl', tpIndex: idx })
        }
      }
    })
    const ids = lines.map((l) =>
      chart.createOverlay({
        name: 'priceLine',
        points: [{ value: l.value }],
        lock: l.kind === 'entry' || l.kind === 'futureSl',
        styles: {
          line: {
            color: l.color,
            size: l.kind === 'futureSl' ? 1 : 2,
            style: 'dashed',
            dashedValue: l.kind === 'futureSl' ? [2, 3] : [4, 4],
          },
        },
        onPressedMoving: (event) => {
          const liveValue = event.overlay.points[0].value
          if (l.kind === 'sl' && onStopLossDragging) onStopLossDragging(liveValue)
          if (l.kind === 'tp' && onTakeProfitDragging) onTakeProfitDragging(l.tpIndex, liveValue)
        },
        onPressedMoveEnd: (event) => {
          const newValue = event.overlay.points[0].value
          if (l.kind === 'sl' && onStopLossDrag) onStopLossDrag(newValue)
          if (l.kind === 'tp' && onTakeProfitDrag) onTakeProfitDrag(l.tpIndex, newValue)
        },
      })
    )
    positionOverlayIdsRef.current = ids
  }, [positionInfo])

  useEffect(() => {
    function onDocClick(e) {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target)) setOpenGroup(null)
      if (propertiesRef.current && !propertiesRef.current.contains(e.target)) setPropertiesOpen(false)
      if (indRef.current && !indRef.current.contains(e.target)) { setIndOpen(false); setSettingsFor(null) }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    chart.setStyles({ candle: { type: chartType } })
  }, [chartType])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    chart.setStyles({
      grid: {
        show: showGrid,
        horizontal: { show: showGrid, size: 1, color: gridColor, style: 'dashed', dashedValue: [2, 2] },
        vertical: { show: showGrid, size: 1, color: gridColor, style: 'dashed', dashedValue: [2, 2] },
      },
    })
    const el = document.getElementById(chartIdRef.current)
    if (el) {
      const c0 = el.querySelector('canvas')
      if (c0) c0.style.backgroundColor = bgColor
    }
  }, [gridColor, showGrid, bgColor])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    chart.setStyles({ candle: { tooltip: { showRule: showPriceText ? 'always' : 'none' } } })
  }, [showPriceText])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    chart.setStyles({ indicator: { tooltip: { showRule: showIndText ? 'always' : 'none' } } })
  }, [showIndText])

  useEffect(() => {
    symbolRef.current = symbol
    timeframeRef.current = timeframe
    setGoToDateValue('')
    const chart = chartRef.current
    if (!chart) return
    let cancelled = false
    async function loadData() {
      try {
        const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${timeframe}&limit=1000`)
        const raw = await res.json()
        if (!Array.isArray(raw)) return
        if (cancelled) return
        const data = mapKlines(raw)
        oldestRef.current = data.length ? data[0].timestamp : null
        chart.applyNewData(data, data.length >= 1000)
        try {
          const dkey = 'perp_kline_draw_' + slot
          const list = JSON.parse(localStorage.getItem(dkey) || '[]')
          setTimeout(() => {
            list.forEach((d) => {
              const cfg = { name: d.name, points: d.points }
              if (d.styles) cfg.styles = d.styles
              if (d.extendData) cfg.extendData = d.extendData
              cfg.onSelected = (event) => {
                setSelectedOverlayId(event.overlay.id)
                const st = (event.overlay.styles && event.overlay.styles.line) || {}
                setOverlaySettings({
                  color: st.color || '#1677FF',
                  size: st.size || 1,
                  points: (event.overlay.points || []).map((q) => ({ dataIndex: q.dataIndex, timestamp: q.timestamp, value: q.value })),
                })
              }
              cfg.onDeselected = () => {
                setSelectedOverlayId(null)
                setOverlaySettings(null)
              }
              try {
                const newId = chart.createOverlay(attachMoveHandlers(cfg))
                if (newId) {
                  const dl = chart.getDataList() || []
                  const ov = chart.getOverlayById(newId)
                  if (ov) { try { ov.currentStep = -1 } catch (e3) {} }
                  if (ov && ov.points) {
                    const fixed = ov.points.map((q) => {
                      if (q.dataIndex == null && q.timestamp != null) {
                        const idx = dl.findIndex((c) => c.timestamp === q.timestamp)
                        if (idx >= 0) return { ...q, dataIndex: idx }
                      }
                      return q
                    })
                    chart.overrideOverlay({ id: newId, points: fixed })
                  }
                }
              } catch (e) {}
            })
          }, 300)
        } catch (e) {}
      } catch (err) {
        console.error('KlineChart data error:', err)
      }
    }
    loadData()
    const pollId = setInterval(async () => {
      if (cancelled) return
      try {
        const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${timeframe}&limit=1`)
        const raw = await res.json()
        if (!Array.isArray(raw) || raw.length === 0) return
        const data = mapKlines(raw)
        const beforeList = chart.getDataList()
        const beforeLen = beforeList.length
        const lastBefore = beforeList[beforeLen - 1]
        chart.updateData(data[0])
        const afterList = chart.getDataList()
        const afterLen = afterList.length
        if (!window.__klineDiag) window.__klineDiag = { polls: 0, dupes: 0, log: [] }
        window.__klineDiag.polls++
        for (let i = 1; i < afterList.length; i++) {
          if (afterList[i].timestamp === afterList[i - 1].timestamp) {
            window.__klineDiag.dupes++
            const msg = 'DUPLICATE TIMESTAMP at index ' + i + ' value ' + afterList[i].timestamp
            window.__klineDiag.log.push({ time: new Date().toISOString(), msg })
            console.warn('[kline-diag]', msg)
          }
        }
        if (afterLen !== beforeLen && afterLen !== beforeLen + 1) {
          const msg = 'UNEXPECTED LENGTH JUMP: before ' + beforeLen + ' after ' + afterLen
          window.__klineDiag.log.push({ time: new Date().toISOString(), msg })
          console.warn('[kline-diag]', msg)
        }
        if (window.__klineDiag.polls % 100 === 0) {
          console.log('[kline-diag] status: polls=' + window.__klineDiag.polls + ' dataLength=' + afterLen + ' dupesFound=' + window.__klineDiag.dupes)
        }
      } catch (err) {
        console.error('KlineChart live update error:', err)
      }
    }, 3000)
    return () => {
      cancelled = true
      clearInterval(pollId)
    }
  }, [symbol, timeframe])

  useEffect(() => {
    try {
      const data = {
        symbol,
        timeframe,
        chartType,
        candleUp,
        candleDown,
        showPriceText,
        showIndText,
        bgColor,
        gridColor,
        showGrid,
        instances: Object.fromEntries(Object.entries(instances).map(([k, v]) => [k, { name: v.name, isMain: v.isMain }])),
        instSettings,
      }
      localStorage.setItem('perp_kline_settings_' + slot, JSON.stringify(data))
    } catch (e) {
      /* ignore storage errors */
    }
  }, [symbol, timeframe, chartType, candleUp, candleDown, showPriceText, showIndText, bgColor, gridColor, showGrid, instances, instSettings, slot])

  function getDefaultSettings(name) {
    const params = (defaultParams[name] || []).map(String)
    const levels = (defaultLevels[name] || []).map((l) => ({ value: l.value, color: l.color, enabled: true }))
    if (multiLine.includes(name)) {
      const chunk = paramsPerLine[name]
      const fpl = figuresPerLine[name] || 1
      const lineCount = Math.max(1, Math.floor(params.length / chunk))
      const colors = Array.from({ length: lineCount * fpl }, (_, i) => defaultLineColors[i % defaultLineColors.length])
      const sources = sourceCapable.includes(name) ? Array.from({ length: lineCount }, () => (name === 'AVP' ? 'hlc3' : 'close')) : []
      return { params, colors, sources, sizes: colors.map(() => 1), dashed: colors.map(() => false), levels }
    }
    const colors = defaultLineColors.slice(0, 4)
    return { params, colors, sources: [], sizes: colors.map(() => 1), dashed: colors.map(() => false), levels }
  }

  function paramLabel(name, idx) {
    if (multiLine.includes(name)) {
      const chunk = paramsPerLine[name]
      const lineIdx = Math.floor(idx / chunk)
      const sub = idx % chunk
      if (name === 'SMA') return 'L' + (lineIdx + 1) + ' ' + (sub === 0 ? 'Period' : 'Weight')
      if (name === 'BBI') return 'L' + (lineIdx + 1) + ' P' + (sub + 1)
      if (name === 'BOLL') return 'L' + (lineIdx + 1) + ' ' + (sub === 0 ? 'Period' : 'Mult')
      if (name === 'SAR') return 'L' + (lineIdx + 1) + ' ' + ['Start', 'Step', 'Max'][sub]
      if (name === 'AVP') return 'L' + (lineIdx + 1) + ' Bars(0=all)'
      return 'L' + (lineIdx + 1) + ' Period'
    }
    return (paramLabels[name] && paramLabels[name][idx]) || ('P' + (idx + 1))
  }

  function colorLabel(name, i) {
    if (multiLine.includes(name)) {
      const fpl = figuresPerLine[name] || 1
      const lineIdx = Math.floor(i / fpl)
      if (name === 'BOLL') return 'L' + (lineIdx + 1) + ' ' + ['Upper', 'Mid', 'Lower'][i % fpl]
      return 'Line ' + (lineIdx + 1)
    }
    return (paramLabels[name] && paramLabels[name][i]) || ('Line ' + (i + 1))
  }

  function handleSearch() {
    const v = inputValue.toUpperCase().trim()
    if (v !== '') {
      const clean = v.endsWith('USDT') ? v : v + 'USDT'
      setSymbol(clean)
      setInputValue('')
    }
  }

  async function goToTimestampMs(targetMs) {
    const chart = chartRef.current
    if (!chart || !Number.isFinite(targetMs)) return
    try {
      let current = chart.getDataList()
      let guard = 0
      while (current.length && current[0].timestamp > targetMs && guard < 20) {
        const endTime = current[0].timestamp - 1
        const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${timeframe}&endTime=${endTime}&limit=1000`)
        const raw = await res.json()
        if (!Array.isArray(raw) || raw.length === 0) break
        const older = mapKlines(raw)
        if (!older.length) break
        oldestRef.current = older[0].timestamp
        chart.applyMoreData(older, older.length >= 1000)
        current = chart.getDataList()
        guard++
      }
      if (typeof chart.scrollToTimestamp === 'function') {
        chart.scrollToTimestamp(targetMs, 300)
      }
    } catch (err) {
      console.error('Go to date error:', err)
    }
  }

  async function handleGoToDate(dateStr) {
    if (!dateStr) return
    const targetMs = new Date(dateStr).getTime()
    if (!Number.isFinite(targetMs)) return
    await goToTimestampMs(targetMs)
  }

  function handleRealtime() {
    const chart = chartRef.current
    if (!chart) return
    setGoToDateValue('')
    chart.setBarSpace(8)
    chart.scrollToRealTime(300)
  }

  function attachMoveHandlers(cfg) {
    cfg.onPressedMoveStart = (event) => {
      const key = event.figureKey || ''
      if (key.indexOf('point_') >= 0) { moveRef.current = null; return }
      const chart = chartRef.current
      if (!chart) return
      const v = chart.convertFromPixel({ x: event.x, y: event.y }, { paneId: 'candle_pane' })
      if (!v) { moveRef.current = null; return }
      moveRef.current = { id: event.overlay.id, startTs: v.timestamp, startVal: v.value, points: (event.overlay.points || []).map((q) => ({ ...q })) }
    }
    cfg.onPressedMoving = (event) => {
      const m = moveRef.current
      if (!m || m.id !== event.overlay.id) return
      const chart = chartRef.current
      if (!chart) return
      const v = chart.convertFromPixel({ x: event.x, y: event.y }, { paneId: 'candle_pane' })
      if (!v) return
      const dTs = v.timestamp - m.startTs
      const dVal = v.value - m.startVal
      const dl = chart.getDataList() || []
      const moved = m.points.map((q) => {
        const nt = q.timestamp != null ? q.timestamp + dTs : q.timestamp
        let di = q.dataIndex
        if (nt != null) {
          const found = dl.findIndex((c) => c.timestamp >= nt)
          if (found >= 0) di = found
        }
        return { dataIndex: di, timestamp: nt, value: q.value + dVal }
      })
      chart.overrideOverlay({ id: m.id, points: moved })
      return true
    }
    cfg.onPressedMoveEnd = (event) => {
      const m = moveRef.current
      moveRef.current = null
      if (!m) return
      const chart = chartRef.current
      if (!chart) return
      try {
        const ov = chart.getOverlayById(m.id)
        if (!ov) return
        const dkey = 'perp_kline_draw_' + slot
        const list = JSON.parse(localStorage.getItem(dkey) || '[]')
        const oldKey = JSON.stringify(m.points.filter((q) => q.timestamp != null).map((q) => [q.timestamp, q.value]))
        const upd = { name: ov.name, points: (ov.points || []).filter((q) => q.timestamp != null).map((q) => ({ timestamp: q.timestamp, value: q.value })), styles: ov.styles || null, extendData: ov.extendData || null }
        let done = false
        const next = list.map((d) => {
          const k = JSON.stringify((d.points || []).map((q) => [q.timestamp, q.value]))
          if (!done && k === oldKey) { done = true; return upd }
          return d
        })
        if (!done) next.push(upd)
        localStorage.setItem(dkey, JSON.stringify(next))
      } catch (e) {}
    }
    return cfg
  }
  function startDrawing(name) {
    const chart = chartRef.current
    if (!chart) return
    if (drawingRef.current.id) {
      chart.removeOverlay(drawingRef.current.id)
    }
    const id = chart.createOverlay(attachMoveHandlers({
      name,
      onSelected: (event) => {
        setSelectedOverlayId(event.overlay.id)
        const st = (event.overlay.styles && event.overlay.styles.line) || {}
        setOverlaySettings({
          color: st.color || '#1677FF',
          size: st.size || 1,
          points: (event.overlay.points || []).map((p) => ({ dataIndex: p.dataIndex, timestamp: p.timestamp, value: p.value })),
        })
      },
      onDeselected: () => {
        setSelectedOverlayId(null)
        setOverlaySettings(null)
      },
      onDrawEnd: (event) => {
        const finishedName = name
        const finishedId = event && event.overlay ? event.overlay.id : null
        drawingRef.current.id = null
        if (finishedId) {
          const pts = (event.overlay.points || [])
          const ts = pts.length ? pts[0].timestamp : null
          if (ts) {
            const entry = { id: finishedId, name: finishedName, timestamp: ts }
            markersRef.current = [...markersRef.current, entry]
            setMarkersList(markersRef.current)
          }
          try {
            const ov = event.overlay
            const saved = { name: finishedName, points: (function () { let lt = null; return pts.map((q) => { if (q.timestamp != null) { lt = q.timestamp; return { timestamp: q.timestamp, value: q.value } } return { timestamp: lt, value: q.value } }).filter((q) => q.timestamp != null) })(), styles: ov.styles || null, extendData: ov.extendData || null }
            const dkey = 'perp_kline_draw_' + slot
            const list = JSON.parse(localStorage.getItem(dkey) || '[]')
            list.push(saved)
            localStorage.setItem(dkey, JSON.stringify(list))
          } catch (e) {}
        }
        if (['rectShape', 'circleShape', 'triangleShape'].includes(finishedName) && finishedId) {
          setTimeout(() => {
            const text = window.prompt('Text on shape (leave empty for none):', '')
            if (text) {
              chart.overrideOverlay({ id: finishedId, extendData: text })
            }
          }, 50)
        }
        setTimeout(() => { if (drawingRef.current.name === finishedName) startDrawing(finishedName) }, 0)
        return false
      },
    }))
    drawingRef.current = { name, id }
  }

  function handlePick(groupId, index, name) {
    setSelected((s) => ({ ...s, [groupId]: index }))
    setActiveTool(name)
    setOpenGroup(null)
    startDrawing(name)
  }

  function handleStopDrawing() {
    const chart = chartRef.current
    const pendingId = drawingRef.current.id
    drawingRef.current = { name: null, id: null }
    if (chart && pendingId) chart.removeOverlay(pendingId)
    setActiveTool(null)
    setSelectedOverlayId(null)
    setOverlaySettings(null)
  }

  function handleDeleteSelected() {
    const chart = chartRef.current
    if (chart && selectedOverlayId) {
      try {
        const ov = chart.getOverlayById(selectedOverlayId)
        if (ov) {
          const dkey = 'perp_kline_draw_' + slot
          const list = JSON.parse(localStorage.getItem(dkey) || '[]')
          const key = JSON.stringify((ov.points || []).map((q) => [q.timestamp, q.value]))
          const kept = list.filter((d) => JSON.stringify((d.points || []).map((q) => [q.timestamp, q.value])) !== key)
          localStorage.setItem(dkey, JSON.stringify(kept))
        }
      } catch (e) {}
      chart.removeOverlay(selectedOverlayId)
      setSelectedOverlayId(null)
      setOverlaySettings(null)
    }
  }

  function handleClear() {
    const chart = chartRef.current
    if (chart) chart.removeOverlay()
    try { localStorage.removeItem('perp_kline_draw_' + slot) } catch (e) {}
    drawingRef.current = { name: null, id: null }
    setActiveTool(null)
    setSelectedOverlayId(null)
    setOverlaySettings(null)
    setOpenGroup(null)
    markersRef.current = []
    setMarkersList([])
  }

  function goToMarker(ts) {
    goToTimestampMs(ts)
    setMarkersOpen(false)
  }

  function updateOverlayColor(color) {
    setOverlaySettings((prev) => (prev ? { ...prev, color } : prev))
  }

  function updateOverlaySize(size) {
    setOverlaySettings((prev) => (prev ? { ...prev, size } : prev))
  }

  function updateOverlayPointField(i, field, value) {
    setOverlaySettings((prev) => {
      if (!prev) return prev
      const points = [...prev.points]
      points[i] = { ...points[i], [field]: value }
      return { ...prev, points }
    })
  }

  function applyOverlaySettings() {
    const chart = chartRef.current
    if (!chart || !selectedOverlayId || !overlaySettings) return
    const dataList = chart.getDataList()
    const newPoints = overlaySettings.points.map((p) => {
      const di = p.dataIndex !== undefined && p.dataIndex !== '' ? Number(p.dataIndex) : undefined
      const ts = di !== undefined && dataList[di] ? dataList[di].timestamp : p.timestamp
      return { dataIndex: di, timestamp: ts, value: Number(p.value) }
    })
    chart.overrideOverlay({
      id: selectedOverlayId,
      points: newPoints,
      styles: { line: { color: overlaySettings.color, size: Number(overlaySettings.size) || 1, style: 'solid', dashedValue: [2, 2] } },
    })
    try {
      const ov = chart.getOverlayById(selectedOverlayId)
      if (ov) {
        const dkey = 'perp_kline_draw_' + slot
        const list = JSON.parse(localStorage.getItem(dkey) || '[]')
        const oldKey = JSON.stringify((overlaySettings.points || []).map((q) => [q.timestamp, Number(q.value)]))
        const upd = { name: ov.name, points: newPoints.filter((q) => q.timestamp != null).map((q) => ({ timestamp: q.timestamp, value: q.value })), styles: { line: { color: overlaySettings.color, size: Number(overlaySettings.size) || 1, style: 'solid', dashedValue: [2, 2] } }, extendData: ov.extendData || null }
        let done = false
        const next = list.map((d) => {
          const k = JSON.stringify((d.points || []).map((q) => [q.timestamp, Number(q.value)]))
          if (!done && k === oldKey) { done = true; return upd }
          return d
        })
        if (!done) next.push(upd)
        localStorage.setItem(dkey, JSON.stringify(next))
      }
    } catch (e) {}
  }

  function toggleMain(name) {
    const chart = chartRef.current
    if (!chart) return
    const existing = instances[name]
    if (existing) {
      removeLevels(chart, existing.levelOverlayIds)
      chart.removeIndicator(existing.paneId, chartName(name))
      const next = { ...instances }
      delete next[name]
      setInstances(next)
      if (settingsFor === name) setSettingsFor(null)
    } else {
      const cname = chartName(name)
      const paneId = chart.createIndicator(cname, true, { id: 'candle_pane' })
      if (paneId) {
        setInstances((prev) => ({ ...prev, [name]: { name, isMain: true, paneId, levelOverlayIds: [] } }))
        setInstSettings((prev) => (prev[name] ? prev : { ...prev, [name]: getDefaultSettings(name) }))
      }
    }
  }

  function addSubInstance(name) {
    const chart = chartRef.current
    if (!chart) return
    const cname = chartName(name)
    const paneId = chart.createIndicator(cname, false)
    if (!paneId) return
    const counter = (instCounterRef.current[name] || 0) + 1
    instCounterRef.current[name] = counter
    const key = name + '_' + counter
    const def = getDefaultSettings(name)
    const levelIds = drawLevels(chart, paneId, def.levels)
    setInstances((prev) => ({ ...prev, [key]: { name, isMain: false, paneId, levelOverlayIds: levelIds } }))
    setInstSettings((prev) => ({ ...prev, [key]: def }))
    setSettingsFor(key)
  }

  function removeInstance(key) {
    const chart = chartRef.current
    const inst = instances[key]
    if (!chart || !inst) return
    removeLevels(chart, inst.levelOverlayIds)
    chart.removeIndicator(inst.paneId, chartName(inst.name))
    const next = { ...instances }
    delete next[key]
    setInstances(next)
    if (settingsFor === key) setSettingsFor(null)
  }

  function openSettings(key) {
    if (settingsFor === key) {
      setSettingsFor(null)
      return
    }
    setSettingsFor(key)
    setInstSettings((prev) => (prev[key] ? prev : { ...prev, [key]: getDefaultSettings(instances[key].name) }))
  }

  function addLine(key) {
    const name = instances[key].name
    const fpl = figuresPerLine[name] || 1
    const add = addDefaults[name] || ['20']
    setInstSettings((prev) => {
      const s = prev[key]
      const newColors = Array.from({ length: fpl }, (_, i) => defaultLineColors[(s.colors.length + i) % defaultLineColors.length])
      return {
        ...prev,
        [key]: {
          ...s,
          params: [...s.params, ...add],
          sources: sourceCapable.includes(name) ? [...s.sources, name === 'AVP' ? 'hlc3' : 'close'] : s.sources,
          colors: [...s.colors, ...newColors],
          sizes: [...s.sizes, ...Array(fpl).fill(1)],
          dashed: [...s.dashed, ...Array(fpl).fill(false)],
        },
      }
    })
  }

  function removeLine(key) {
    const name = instances[key].name
    const chunk = paramsPerLine[name] || 1
    const fpl = figuresPerLine[name] || 1
    setInstSettings((prev) => {
      const s = prev[key]
      if (s.colors.length <= fpl) return prev
      return {
        ...prev,
        [key]: {
          ...s,
          params: s.params.slice(0, -chunk),
          sources: sourceCapable.includes(name) ? s.sources.slice(0, -1) : s.sources,
          colors: s.colors.slice(0, -fpl),
          sizes: s.sizes.slice(0, -fpl),
          dashed: s.dashed.slice(0, -fpl),
        },
      }
    })
  }

  function addLevel(key) {
    const usedColors = ['#2196F3', '#9C27B0', '#FF9600', '#00A000', '#607D8B']
    setInstSettings((prev) => {
      const s = prev[key]
      const idx = (s.levels || []).length
      return { ...prev, [key]: { ...s, levels: [...(s.levels || []), { value: '50', color: usedColors[idx % usedColors.length], enabled: true }] } }
    })
  }

  function removeLevel(key) {
    setInstSettings((prev) => {
      const s = prev[key]
      if (!s.levels || s.levels.length === 0) return prev
      return { ...prev, [key]: { ...s, levels: s.levels.slice(0, -1) } }
    })
  }

  function updateLevelField(key, i, field, value) {
    setInstSettings((prev) => {
      const s = prev[key]
      const levels = [...s.levels]
      levels[i] = { ...levels[i], [field]: value }
      return { ...prev, [key]: { ...s, levels } }
    })
  }

  function toggleLevelEnabled(key, i) {
    const chart = chartRef.current
    const inst = instances[key]
    setInstSettings((prev) => {
      const s = prev[key]
      const levels = [...s.levels]
      const nextEnabled = !levels[i].enabled
      levels[i] = { ...levels[i], enabled: nextEnabled }
      if (chart && inst && inst.levelOverlayIds && inst.levelOverlayIds[i]) {
        chart.overrideOverlay({ id: inst.levelOverlayIds[i], visible: nextEnabled })
      }
      return { ...prev, [key]: { ...s, levels } }
    })
  }

  function updateSetting(key, field, index, value) {
    setInstSettings((prev) => {
      const s = prev[key]
      const arr = [...s[field]]
      arr[index] = value
      return { ...prev, [key]: { ...s, [field]: arr } }
    })
  }

  function applySettings(key) {
    const chart = chartRef.current
    const inst = instances[key]
    const s = instSettings[key]
    if (!chart || !inst || !s) return
    const nums = s.params.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v >= 0)
    const lineCount = Math.max(10, s.colors.length)
    const lines = Array.from({ length: lineCount }, (_, i) => ({
      size: s.sizes[i % s.sizes.length] || 1,
      style: s.dashed[i % s.dashed.length] ? 'dashed' : 'solid',
      smooth: false,
      dashedValue: [2, 2],
      color: s.colors[i % s.colors.length],
    }))
    const override = { name: chartName(inst.name), styles: { lines } }
    if (nums.length === s.params.length) override.calcParams = nums
    if (s.sources.length) override.extendData = { sources: [...s.sources] }
    chart.overrideIndicator(override, inst.paneId)
    removeLevels(chart, inst.levelOverlayIds)
    const newIds = drawLevels(chart, inst.paneId, s.levels)
    setInstances((prev) => ({ ...prev, [key]: { ...prev[key], levelOverlayIds: newIds } }))
  }

  function resetSettings(key) {
    const chart = chartRef.current
    const inst = instances[key]
    if (!chart || !inst) return
    const def = getDefaultSettings(inst.name)
    setInstSettings((prev) => ({ ...prev, [key]: def }))
    const lines = Array.from({ length: 10 }, (_, i) => ({ size: 1, style: 'solid', smooth: false, dashedValue: [2, 2], color: defaultLineColors[i % defaultLineColors.length] }))
    const override = { name: chartName(inst.name), calcParams: def.params.map(Number), styles: { lines } }
    if (def.sources.length) override.extendData = { sources: [...def.sources] }
    chart.overrideIndicator(override, inst.paneId)
    removeLevels(chart, inst.levelOverlayIds)
    const newIds = drawLevels(chart, inst.paneId, def.levels)
    setInstances((prev) => ({ ...prev, [key]: { ...prev[key], levelOverlayIds: newIds } }))
  }

  function applyCandleColorsRaw(chart, up, down) {
    if (!chart) return
    chart.setStyles({ candle: { bar: { upColor: up, downColor: down, upBorderColor: up, downBorderColor: down, upWickColor: up, downWickColor: down } } })
  }

  function applyCandleColors(up, down) {
    applyCandleColorsRaw(chartRef.current, up, down)
  }

  function renderSettingsPanel(key) {
    const inst = instances[key]
    const s = instSettings[key]
    if (!inst || !s) return null
    return (
      <div style={{ marginTop: '6px', marginBottom: '8px', padding: '8px', background: '#f7f7f7', borderRadius: '6px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
          <p style={{ margin: 0, fontSize: '12px', fontWeight: 'bold', color: '#333' }}>{key} Settings</p>
          {multiLine.includes(inst.name) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '10px', color: '#888' }}>Lines</span>
              <button onClick={() => removeLine(key)} style={{ width: '22px', height: '22px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: '#e0e0e0', color: '#333', fontSize: '14px' }}>-</button>
              <button onClick={() => addLine(key)} style={{ width: '22px', height: '22px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: '#4caf50', color: 'white', fontSize: '14px' }}>+</button>
            </div>
          )}
        </div>
        {s.params.length === 0 ? (
          <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#888' }}>This indicator has no parameters.</p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
            {s.params.map((val, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <label style={{ fontSize: '10px', color: '#888' }}>{paramLabel(inst.name, i)}</label>
                <input
                  type="number"
                  value={val}
                  onChange={(e) => updateSetting(key, 'params', i, e.target.value)}
                  style={{ width: '68px', padding: '5px', fontSize: '12px', border: '1px solid #ccc', borderRadius: '4px' }}
                />
              </div>
            ))}
          </div>
        )}
        {s.sources.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
            {s.sources.map((val, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <label style={{ fontSize: '10px', color: '#888' }}>{s.sources.length > 1 ? 'Source ' + (i + 1) : 'Source'}</label>
                <select
                  value={val}
                  onChange={(e) => updateSetting(key, 'sources', i, e.target.value)}
                  style={{ padding: '5px', fontSize: '12px', border: '1px solid #ccc', borderRadius: '4px', cursor: 'pointer' }}
                >
                  {sourceOptions.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
          {s.colors.map((c, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '10px', color: '#888', width: '64px' }}>{colorLabel(inst.name, i)}</span>
              <input type="color" value={c} onChange={(e) => updateSetting(key, 'colors', i, e.target.value)} style={{ width: '30px', height: '22px', border: 'none', cursor: 'pointer', background: 'none' }} />
              <input type="number" min="1" max="6" value={s.sizes[i] || 1} onChange={(e) => updateSetting(key, 'sizes', i, Number(e.target.value) || 1)} title="Thickness" style={{ width: '40px', padding: '4px', fontSize: '11px', border: '1px solid #ccc', borderRadius: '4px' }} />
              <label style={{ fontSize: '10px', color: '#333', display: 'flex', alignItems: 'center', gap: '3px' }}>
                <input type="checkbox" checked={!!s.dashed[i]} onChange={(e) => updateSetting(key, 'dashed', i, e.target.checked)} />
                Dashed
              </label>
            </div>
          ))}
        </div>
        {!inst.isMain && (
          <div style={{ marginBottom: '10px', paddingTop: '8px', borderTop: '1px dashed #ddd' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontSize: '11px', fontWeight: 'bold', color: '#666' }}>Reference Levels</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button onClick={() => removeLevel(key)} style={{ width: '22px', height: '22px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: '#e0e0e0', color: '#333', fontSize: '14px' }}>-</button>
                <button onClick={() => addLevel(key)} style={{ width: '22px', height: '22px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: '#4caf50', color: 'white', fontSize: '14px' }}>+</button>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {(s.levels || []).map((lv, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    checked={lv.enabled !== false}
                    onChange={() => toggleLevelEnabled(key, i)}
                    title="Show/Hide"
                  />
                  <input
                    type="number"
                    value={lv.value}
                    onChange={(e) => updateLevelField(key, i, 'value', e.target.value)}
                    style={{ width: '60px', padding: '5px', fontSize: '12px', border: '1px solid #ccc', borderRadius: '4px' }}
                  />
                  <input
                    type="color"
                    value={lv.color || '#999999'}
                    onChange={(e) => updateLevelField(key, i, 'color', e.target.value)}
                    style={{ width: '28px', height: '22px', border: 'none', cursor: 'pointer', background: 'none' }}
                  />
                </div>
              ))}
              {(!s.levels || s.levels.length === 0) && <span style={{ fontSize: '11px', color: '#aaa' }}>No reference lines. Click + to add one.</span>}
            </div>
          </div>
        )}
        <div style={{ display: 'flex', gap: '6px' }}>
          <button onClick={() => applySettings(key)} style={{ padding: '5px 12px', fontSize: '12px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: '#4caf50', color: 'white' }}>Apply</button>
          <button onClick={() => resetSettings(key)} style={{ padding: '5px 12px', fontSize: '12px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: '#9e9e9e', color: 'white' }}>Reset</button>
        </div>
      </div>
    )
  }

  function renderMainButton(name) {
    const on = !!instances[name]
    return (
      <div key={name} style={{ width: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <button
            onClick={() => toggleMain(name)}
            style={{ padding: '5px 8px', fontSize: '12px', cursor: 'pointer', border: 'none', borderRadius: on ? '4px 0 0 4px' : '4px', background: on ? '#2196f3' : '#e0e0e0', color: on ? 'white' : '#333' }}
          >
            {name}
          </button>
          {on && (
            <button
              title="Settings"
              onClick={() => openSettings(name)}
              style={{ padding: '5px 6px', fontSize: '12px', cursor: 'pointer', border: 'none', borderRadius: '0 4px 4px 0', background: settingsFor === name ? '#1565c0' : '#1976d2', color: 'white', borderLeft: '1px solid rgba(255,255,255,0.3)' }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
            </button>
          )}
        </div>
        {settingsFor === name && renderSettingsPanel(name)}
      </div>
    )
  }

  function renderSubBlock(name) {
    const keys = Object.keys(instances).filter((k) => instances[k].name === name && !instances[k].isMain)
    return (
      <div key={name} style={{ marginBottom: '4px', width: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '12px', width: '54px', color: '#333' }}>{name}</span>
          <button onClick={() => addSubInstance(name)} style={{ padding: '3px 8px', fontSize: '11px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: '#e0e0e0', color: '#333' }}>+ Add</button>
          {keys.length > 0 && <span style={{ fontSize: '10px', color: '#888' }}>{keys.length} active</span>}
        </div>
        {keys.map((key, idx) => (
          <div key={key}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px', marginLeft: '10px' }}>
              <span style={{ fontSize: '11px', color: '#666' }}>#{idx + 1}</span>
              <button onClick={() => openSettings(key)} style={{ padding: '3px 6px', fontSize: '11px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: settingsFor === key ? '#1565c0' : '#1976d2', color: 'white' }}>Settings</button>
              <button onClick={() => removeInstance(key)} style={{ padding: '3px 6px', fontSize: '11px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: '#f44336', color: 'white' }}>Remove</button>
            </div>
            {settingsFor === key && <div style={{ marginLeft: '10px' }}>{renderSettingsPanel(key)}</div>}
          </div>
        ))}
      </div>
    )
  }

  return (
    <div style={{ border: '1px solid #ccc', borderRadius: '8px', padding: '10px', margin: '20px 0', position: 'relative', width: '100%', maxWidth: '100%', boxSizing: 'border-box', overflow: 'hidden' }}>
      {selectedOverlayId && overlaySettings && !activeTool && (
        <div style={{ position: 'absolute', top: '48px', left: '10px', zIndex: 50, background: 'white', border: '1px solid #ddd', borderRadius: '6px', boxShadow: '0 2px 12px rgba(0,0,0,0.2)', padding: '10px', width: '230px' }}>
          <p style={{ margin: '0 0 8px', fontSize: '12px', fontWeight: 'bold', color: '#333' }}>Line Settings</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <label style={{ fontSize: '11px', color: '#888' }}>Color</label>
            <input type="color" value={overlaySettings.color} onChange={(e) => updateOverlayColor(e.target.value)} style={{ width: '30px', height: '22px', border: 'none', cursor: 'pointer', background: 'none' }} />
            <label style={{ fontSize: '11px', color: '#888' }}>Width</label>
            <input type="number" min="1" max="6" value={overlaySettings.size} onChange={(e) => updateOverlaySize(Number(e.target.value) || 1)} style={{ width: '40px', padding: '4px', fontSize: '11px', border: '1px solid #ccc', borderRadius: '4px' }} />
          </div>
          {overlaySettings.points.map((p, i) => (
            <div key={i} style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
                <label style={{ fontSize: '10px', color: '#888' }}>P{i + 1} Price</label>
                <input
                  type="number"
                  value={p.value}
                  onChange={(e) => updateOverlayPointField(i, 'value', e.target.value)}
                  style={{ width: '100%', padding: '5px', fontSize: '12px', border: '1px solid #ccc', borderRadius: '4px', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
                <label style={{ fontSize: '10px', color: '#888' }}>P{i + 1} Bar # (0=oldest)</label>
                <div style={{ display: 'flex', gap: '3px' }}>
                  <button onClick={() => updateOverlayPointField(i, 'dataIndex', (Number(p.dataIndex) || 0) - 1)} style={{ width: '22px', padding: '4px 0', fontSize: '11px', cursor: 'pointer', border: '1px solid #ccc', borderRadius: '4px', background: '#f0f0f0' }}>&#9664;</button>
                  <input
                    type="number"
                    value={p.dataIndex !== undefined ? p.dataIndex : ''}
                    onChange={(e) => updateOverlayPointField(i, 'dataIndex', e.target.value)}
                    style={{ width: '100%', padding: '5px', fontSize: '12px', border: '1px solid #ccc', borderRadius: '4px', boxSizing: 'border-box' }}
                  />
                  <button onClick={() => updateOverlayPointField(i, 'dataIndex', (Number(p.dataIndex) || 0) + 1)} style={{ width: '22px', padding: '4px 0', fontSize: '11px', cursor: 'pointer', border: '1px solid #ccc', borderRadius: '4px', background: '#f0f0f0' }}>&#9654;</button>
                </div>
              </div>
            </div>
          ))}
          <button onClick={applyOverlaySettings} style={{ width: '100%', padding: '6px', fontSize: '12px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: '#4caf50', color: 'white', marginTop: '4px' }}>Apply</button>
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '10px', paddingRight: '130px' }}>
        <p style={{ margin: 0, fontWeight: 'bold', color: '#333' }}>{symbol} — KlineCharts</p>
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="e.g. ETH"
          style={{ padding: '6px', fontSize: '14px', width: '140px' }}
        />
        <button
          onClick={handleSearch}
          style={{ padding: '6px 14px', fontSize: '14px', cursor: 'pointer', background: '#2196f3', color: 'white', border: 'none', borderRadius: '4px' }}
        >
          Change
        </button>
        <label style={{ fontSize: '14px', color: '#333' }}>Timeframe:</label>
        <select
          value={timeframe}
          onChange={(e) => setTimeframe(e.target.value)}
          style={{ padding: '6px', fontSize: '14px', cursor: 'pointer', borderRadius: '4px' }}
        >
          {timeframes.map((tf) => (
            <option key={tf} value={tf}>{tf}</option>
          ))}
        </select>
        <label style={{ fontSize: '14px', color: '#333' }}>Type:</label>
        <select
          value={chartType}
          onChange={(e) => setChartType(e.target.value)}
          style={{ padding: '6px', fontSize: '14px', cursor: 'pointer', borderRadius: '4px' }}
        >
          {chartTypes.map((ct) => (
            <option key={ct.value} value={ct.value}>{ct.label}</option>
          ))}
        </select>
        <input
          type="datetime-local"
          value={goToDateValue}
          onChange={(e) => setGoToDateValue(e.target.value)}
          style={{ padding: '6px', fontSize: '13px', borderRadius: '4px', border: '1px solid #ccc' }}
        />
        <button
          onClick={() => handleGoToDate(goToDateValue)}
          title="Jump to this date"
          style={{ padding: '6px 10px', fontSize: '13px', cursor: 'pointer', background: '#009688', color: 'white', border: 'none', borderRadius: '4px' }}
        >
          Go
        </button>
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setMarkersOpen((o) => !o)}
            title="Jump to a drawn marker"
            style={{ padding: '6px 10px', fontSize: '13px', cursor: 'pointer', background: '#795548', color: 'white', border: 'none', borderRadius: '4px' }}
          >
            Markers ({markersList.length})
          </button>
          {markersOpen && (
            <div style={{ position: 'absolute', top: '100%', left: 0, marginTop: '6px', zIndex: 46, background: 'white', border: '1px solid #ddd', borderRadius: '6px', boxShadow: '0 2px 12px rgba(0,0,0,0.18)', padding: '8px', width: '220px', maxHeight: '260px', overflowY: 'auto' }}>
              {markersList.length === 0 ? (
                <p style={{ margin: 0, fontSize: '12px', color: '#888' }}>No markers drawn yet.</p>
              ) : (
                markersList.map((m, i) => (
                  <div
                    key={m.id}
                    onClick={() => goToMarker(m.timestamp)}
                    style={{ padding: '6px 8px', fontSize: '12px', cursor: 'pointer', borderRadius: '4px', marginBottom: '2px', background: '#f5f5f5' }}
                  >
                    {i + 1}. {m.name} — {new Date(m.timestamp).toLocaleString()}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
        <button
          onClick={handleRealtime}
          title="Back to latest"
          style={{ padding: '6px 10px', fontSize: '14px', cursor: 'pointer', background: '#607d8b', color: 'white', border: 'none', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="13 17 18 12 13 7" /><polyline points="6 17 11 12 6 7" /></svg>
          Now
        </button>
        <button
          onClick={() => setShowPriceText((v) => !v)}
          title={showPriceText ? 'Hide Price Text' : 'Show Price Text'}
          style={{ padding: '6px 10px', fontSize: '13px', cursor: 'pointer', background: showPriceText ? '#795548' : '#bdbdbd', color: 'white', border: 'none', borderRadius: '4px' }}
        >
          Price
        </button>
        <button
          onClick={() => setShowIndText((v) => !v)}
          title={showIndText ? 'Hide Indicator Text' : 'Show Indicator Text'}
          style={{ padding: '6px 10px', fontSize: '13px', cursor: 'pointer', background: showIndText ? '#795548' : '#bdbdbd', color: 'white', border: 'none', borderRadius: '4px' }}
        >
          Ind
        </button>
        <div ref={indRef} style={{ position: 'absolute', top: '10px', right: '10px', zIndex: 45 }}>
          <button
            onClick={() => setIndOpen((o) => !o)}
            style={{ padding: '6px 14px', fontSize: '14px', cursor: 'pointer', background: '#673ab7', color: 'white', border: 'none', borderRadius: '4px' }}
          >
            Indicators
          </button>
          {indOpen && (
            <div style={{ position: 'absolute', top: '100%', right: 0, marginTop: '6px', zIndex: 40, background: 'white', border: '1px solid #ddd', borderRadius: '6px', boxShadow: '0 2px 12px rgba(0,0,0,0.18)', padding: '12px', width: '400px', maxHeight: '80vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px', paddingBottom: '10px', borderBottom: '1px solid #eee' }}>
                <span style={{ fontSize: '11px', fontWeight: 'bold', color: '#888' }}>CANDLE COLORS</span>
                <label style={{ fontSize: '11px', color: '#333', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  Up
                  <input type="color" value={candleUp} onChange={(e) => { setCandleUp(e.target.value); applyCandleColors(e.target.value, candleDown) }} style={{ width: '28px', height: '22px', border: 'none', cursor: 'pointer', background: 'none' }} />
                </label>
                <label style={{ fontSize: '11px', color: '#333', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  Down
                  <input type="color" value={candleDown} onChange={(e) => { setCandleDown(e.target.value); applyCandleColors(candleUp, e.target.value) }} style={{ width: '28px', height: '22px', border: 'none', cursor: 'pointer', background: 'none' }} />
                </label>
              </div>
              <p style={{ margin: '0 0 6px', fontSize: '11px', fontWeight: 'bold', color: '#888', letterSpacing: '0.5px' }}>MAIN CHART</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
                {mainIndicators.map((n) => renderMainButton(n))}
              </div>
              <p style={{ margin: '12px 0 6px', fontSize: '11px', fontWeight: 'bold', color: '#888', letterSpacing: '0.5px' }}>SUB CHARTS</p>
              <div>
                {subIndicators.map((n) => renderSubBlock(n))}
              </div>
            </div>
          )}
        </div>
      </div>
      <div style={{ display: 'flex', gap: '8px' }}>
        <div ref={toolbarRef} style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '6px', background: '#f5f5f5', borderRadius: '6px', alignSelf: 'flex-start' }}>
          {groups.map((g) => {
            const idx = selected[g.id] ?? 0
            const sel = g.tools[idx]
            const isActive = activeTool === sel.name
            return (
              <div key={g.id} style={{ position: 'relative' }}>
                <button
                  title={sel.title}
                  onClick={() => setOpenGroup(openGroup === g.id ? null : g.id)}
                  style={{ width: '34px', height: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', border: 'none', borderRadius: '4px', background: isActive ? '#2196f3' : 'transparent', color: isActive ? 'white' : '#333' }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {sel.icon}
                  </svg>
                </button>
                {openGroup === g.id && (
                  <div style={{ position: 'absolute', left: '100%', top: 0, marginLeft: '6px', display: 'flex', flexDirection: 'column', gap: '2px', padding: '6px', background: 'white', border: '1px solid #ddd', borderRadius: '6px', boxShadow: '0 2px 8px rgba(0,0,0,0.15)', zIndex: 10, whiteSpace: 'nowrap' }}>
                    {g.tools.map((t, i) => (
                      <div key={t.name} style={{ position: 'relative' }} onMouseEnter={() => setHoverTool(t.name)} onMouseLeave={() => setHoverTool(null)}>
                        <button
                          onClick={() => handlePick(g.id, i, t.name)}
                          style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 10px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: activeTool === t.name ? '#e3f2fd' : 'transparent', color: '#333', fontSize: '13px' }}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            {t.icon}
                          </svg>
                          {t.title}
                        </button>
                        {hoverTool === t.name && (
                          <div style={{ position: 'absolute', left: '100%', top: 0, marginLeft: '6px', width: '200px', padding: '8px 10px', background: '#333', color: 'white', borderRadius: '6px', fontSize: '12px', lineHeight: '1.5', zIndex: 20 }}>
                            {t.help}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
          <button
            title="Stop Drawing"
            onClick={handleStopDrawing}
            style={{ width: '34px', height: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', border: 'none', borderRadius: '4px', background: activeTool ? '#3f51b5' : '#e0e0e0', color: activeTool ? 'white' : '#999', marginTop: '4px' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
          </button>
          <button
            title="Delete Selected"
            onClick={handleDeleteSelected}
            style={{ width: '34px', height: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', border: 'none', borderRadius: '4px', background: selectedOverlayId ? '#ff9800' : '#e0e0e0', color: selectedOverlayId ? 'white' : '#999', marginTop: '4px' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><line x1="9" y1="9" x2="15" y2="15" /><line x1="15" y1="9" x2="9" y2="15" /></svg>
          </button>
          <button
            title="Clear All"
            onClick={handleClear}
            style={{ width: '34px', height: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', border: 'none', borderRadius: '4px', background: '#f44336', color: 'white', marginTop: '4px' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 7h14M9 7V5h6v2m-8 0 1 13h8l1-13" />
            </svg>
          </button>
        </div>
        <div
          ref={containerRef}
          id={chartIdRef.current}
          style={{ height: height + 'px', flex: 1, background: bgColor }}
          onContextMenu={(e) => {
            e.preventDefault()
            const rect = e.currentTarget.parentElement.getBoundingClientRect()
            setPropertiesPos({ x: Math.min(e.clientX - rect.left, rect.width - 260), y: e.clientY - rect.top })
            setPropertiesOpen(true)
          }}
        ></div>
        {propertiesOpen && (
          <div
            ref={propertiesRef}
            style={{ position: 'absolute', top: propertiesPos.y + 'px', left: propertiesPos.x + 'px', zIndex: 60, background: 'white', border: '1px solid #ddd', borderRadius: '6px', boxShadow: '0 4px 16px rgba(0,0,0,0.25)', padding: '12px', width: '240px' }}
          >
            <p style={{ margin: '0 0 8px', fontSize: '13px', fontWeight: 'bold', color: '#333' }}>Chart Properties</p>
            <label style={{ fontSize: '11px', color: '#888', display: 'block', marginBottom: '2px' }}>Chart Type</label>
            <select
              value={chartType}
              onChange={(e) => setChartType(e.target.value)}
              style={{ width: '100%', padding: '5px', fontSize: '12px', marginBottom: '8px', cursor: 'pointer' }}
            >
              {chartTypes.map((ct) => (
                <option key={ct.value} value={ct.value}>{ct.label}</option>
              ))}
            </select>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '8px' }}>
              <div>
                <label style={{ fontSize: '11px', color: '#888', display: 'block' }}>Up Color</label>
                <input type="color" value={candleUp} onChange={(e) => { setCandleUp(e.target.value); applyCandleColors(e.target.value, candleDown) }} style={{ width: '36px', height: '24px', border: 'none', cursor: 'pointer' }} />
              </div>
              <div>
                <label style={{ fontSize: '11px', color: '#888', display: 'block' }}>Down Color</label>
                <input type="color" value={candleDown} onChange={(e) => { setCandleDown(e.target.value); applyCandleColors(candleUp, e.target.value) }} style={{ width: '36px', height: '24px', border: 'none', cursor: 'pointer' }} />
              </div>
            </div>
            <div style={{ marginBottom: '8px' }}>
              <label style={{ fontSize: '11px', color: '#888', display: 'block' }}>Background Color</label>
              <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} style={{ width: '36px', height: '24px', border: 'none', cursor: 'pointer' }} />
            </div>
            <label style={{ fontSize: '11px', color: '#333', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
              <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
              Show grid lines
            </label>
            {showGrid && (
              <div>
                <label style={{ fontSize: '11px', color: '#888', display: 'block' }}>Grid Color</label>
                <input type="color" value={gridColor} onChange={(e) => setGridColor(e.target.value)} style={{ width: '36px', height: '24px', border: 'none', cursor: 'pointer' }} />
              </div>
            )}
            <button
              onClick={() => setPropertiesOpen(false)}
              style={{ width: '100%', marginTop: '10px', padding: '6px', fontSize: '12px', cursor: 'pointer', background: '#2196f3', color: 'white', border: 'none', borderRadius: '4px' }}
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default KlineChart
