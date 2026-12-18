import { registerOverlay } from 'klinecharts'

registerOverlay({
  name: 'measure',
  totalStep: 3,
  needDefaultPointFigure: true,
  needDefaultXAxisFigure: true,
  needDefaultYAxisFigure: true,
  styles: {
    polygon: { color: 'rgba(33, 150, 243, 0.15)' },
    line: { color: '#2196F3' },
  },
  createPointFigures: ({ overlay, coordinates }) => {
    if (coordinates.length < 2) return []
    const points = overlay.points
    const p1 = points[0]
    const p2 = points[1]
    const c1 = coordinates[0]
    const c2 = coordinates[1]

    let bars = 0
    if (p1.dataIndex != null && p2.dataIndex != null) {
      bars = Math.abs(p2.dataIndex - p1.dataIndex) + 1
    }

    const startPrice = p1.value || 0
    const endPrice = p2.value || 0
    const diff = endPrice - startPrice
    const percent = startPrice !== 0 ? (diff / startPrice) * 100 : 0
    const up = diff >= 0

    const sign = up ? '+' : ''
    const text = `${bars} bars  ${sign}${diff.toFixed(2)}  (${sign}${percent.toFixed(2)}%)`

    const left = Math.min(c1.x, c2.x)
    const right = Math.max(c1.x, c2.x)
    const top = Math.min(c1.y, c2.y)
    const bottom = Math.max(c1.y, c2.y)
    const midX = (left + right) / 2

    return [
      {
        type: 'polygon',
        attrs: {
          coordinates: [
            { x: left, y: top },
            { x: right, y: top },
            { x: right, y: bottom },
            { x: left, y: bottom },
          ],
        },
        styles: { style: 'fill', color: up ? 'rgba(45, 192, 142, 0.15)' : 'rgba(249, 40, 85, 0.15)' },
      },
      {
        type: 'line',
        attrs: { coordinates: [c1, c2] },
        styles: { color: up ? '#2DC08E' : '#F92855' },
      },
      {
        type: 'text',
        attrs: {
          x: midX,
          y: top - 8,
          text,
          align: 'center',
          baseline: 'bottom',
        },
        styles: {
          color: '#FFFFFF',
          size: 12,
          paddingLeft: 6,
          paddingRight: 6,
          paddingTop: 4,
          paddingBottom: 4,
          borderRadius: 4,
          backgroundColor: up ? '#2DC08E' : '#F92855',
        },
      },
    ]
  },
})
