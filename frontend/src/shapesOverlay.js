import { registerOverlay } from 'klinecharts'

function hexToRgba(hex, alpha) {
  const clean = (hex || '#2196F3').replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const bigint = parseInt(full, 16) || 0x2196f3
  const r = (bigint >> 16) & 255
  const g = (bigint >> 8) & 255
  const b = bigint & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function lineColorOf(overlay) {
  return (overlay.styles && overlay.styles.line && overlay.styles.line.color) || '#2196F3'
}

function lineSizeOf(overlay) {
  return (overlay.styles && overlay.styles.line && overlay.styles.line.size) || 2
}

function borderFigures(points, color, size) {
  const figs = []
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    figs.push({
      type: 'line',
      attrs: { coordinates: [a, b] },
      styles: { color, size },
    })
  }
  return figs
}

function textFigure(overlay, x, y, color) {
  if (!overlay.extendData) return []
  return [
    {
      type: 'text',
      attrs: { x, y, text: overlay.extendData, align: 'center', baseline: 'middle' },
      styles: {
        color: '#FFFFFF',
        size: 12,
        paddingLeft: 6,
        paddingRight: 6,
        paddingTop: 4,
        paddingBottom: 4,
        borderRadius: 4,
        backgroundColor: color,
      },
    },
  ]
}

registerOverlay({
  name: 'rectShape',
  totalStep: 3,
  needDefaultPointFigure: true,
  needDefaultXAxisFigure: true,
  needDefaultYAxisFigure: true,
  createPointFigures: ({ overlay, coordinates }) => {
    if (coordinates.length < 2) return []
    const c1 = coordinates[0]
    const c2 = coordinates[1]
    const left = Math.min(c1.x, c2.x)
    const right = Math.max(c1.x, c2.x)
    const top = Math.min(c1.y, c2.y)
    const bottom = Math.max(c1.y, c2.y)
    const color = lineColorOf(overlay)
    const size = lineSizeOf(overlay)
    const pts = [
      { x: left, y: top },
      { x: right, y: top },
      { x: right, y: bottom },
      { x: left, y: bottom },
    ]
    return [
      { type: 'polygon', attrs: { coordinates: pts }, styles: { style: 'fill', color: hexToRgba(color, 0.15) } },
      ...borderFigures(pts, color, size),
      ...textFigure(overlay, (left + right) / 2, (top + bottom) / 2, color),
    ]
  },
})

registerOverlay({
  name: 'circleShape',
  totalStep: 3,
  needDefaultPointFigure: true,
  needDefaultXAxisFigure: true,
  needDefaultYAxisFigure: true,
  createPointFigures: ({ overlay, coordinates }) => {
    if (coordinates.length < 2) return []
    const c1 = coordinates[0]
    const c2 = coordinates[1]
    const cx = (c1.x + c2.x) / 2
    const cy = (c1.y + c2.y) / 2
    const rx = Math.abs(c2.x - c1.x) / 2
    const ry = Math.abs(c2.y - c1.y) / 2
    const color = lineColorOf(overlay)
    const size = lineSizeOf(overlay)
    const pts = []
    const steps = 32
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2
      pts.push({ x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) })
    }
    return [
      { type: 'polygon', attrs: { coordinates: pts }, styles: { style: 'fill', color: hexToRgba(color, 0.15) } },
      ...borderFigures(pts, color, size),
      ...textFigure(overlay, cx, cy, color),
    ]
  },
})

registerOverlay({
  name: 'triangleShape',
  totalStep: 4,
  needDefaultPointFigure: true,
  needDefaultXAxisFigure: true,
  needDefaultYAxisFigure: true,
  createPointFigures: ({ overlay, coordinates }) => {
    if (coordinates.length < 3) return []
    const pts = [coordinates[0], coordinates[1], coordinates[2]]
    const color = lineColorOf(overlay)
    const size = lineSizeOf(overlay)
    const cx = (pts[0].x + pts[1].x + pts[2].x) / 3
    const cy = (pts[0].y + pts[1].y + pts[2].y) / 3
    return [
      { type: 'polygon', attrs: { coordinates: pts }, styles: { style: 'fill', color: hexToRgba(color, 0.15) } },
      ...borderFigures(pts, color, size),
      ...textFigure(overlay, cx, cy, color),
    ]
  },
})
