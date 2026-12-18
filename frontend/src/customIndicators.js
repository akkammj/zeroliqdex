import { registerIndicator } from 'klinecharts'

function sourceValue(d, s) {
  switch (s) {
    case 'open': return d.open
    case 'high': return d.high
    case 'low': return d.low
    case 'hl2': return (d.high + d.low) / 2
    case 'hlc3': return (d.high + d.low + d.close) / 3
    case 'ohlc4': return (d.open + d.high + d.low + d.close) / 4
    default: return d.close
  }
}

registerIndicator({
  name: 'MAS',
  shortName: 'MA',
  calcParams: [5, 10, 30, 60],
  precision: 2,
  shouldOhlc: true,
  figures: [
    { key: 'ma1', title: 'MA1: ', type: 'line' },
    { key: 'ma2', title: 'MA2: ', type: 'line' },
    { key: 'ma3', title: 'MA3: ', type: 'line' },
    { key: 'ma4', title: 'MA4: ', type: 'line' },
  ],
  regenerateFigures: (params) => params.map((p, i) => ({ key: 'ma' + (i + 1), title: 'MA' + p + ': ', type: 'line' })),
  calc: (dataList, indicator) => {
    const params = indicator.calcParams
    const sources = (indicator.extendData && indicator.extendData.sources) || []
    const sums = params.map(() => 0)
    return dataList.map((d, i) => {
      const val = {}
      params.forEach((p, idx) => {
        const s = sources[idx] || 'close'
        sums[idx] += sourceValue(d, s)
        if (i >= p - 1) {
          val['ma' + (idx + 1)] = sums[idx] / p
          sums[idx] -= sourceValue(dataList[i - (p - 1)], s)
        }
      })
      return val
    })
  },
})

registerIndicator({
  name: 'EMAS',
  shortName: 'EMA',
  calcParams: [6, 12, 20],
  precision: 2,
  shouldOhlc: true,
  figures: [
    { key: 'ema1', title: 'EMA1: ', type: 'line' },
    { key: 'ema2', title: 'EMA2: ', type: 'line' },
    { key: 'ema3', title: 'EMA3: ', type: 'line' },
  ],
  regenerateFigures: (params) => params.map((p, i) => ({ key: 'ema' + (i + 1), title: 'EMA' + p + ': ', type: 'line' })),
  calc: (dataList, indicator) => {
    const params = indicator.calcParams
    const sources = (indicator.extendData && indicator.extendData.sources) || []
    const sums = params.map(() => 0)
    const prevEma = params.map(() => 0)
    return dataList.map((d, i) => {
      const val = {}
      params.forEach((p, idx) => {
        const s = sources[idx] || 'close'
        const v = sourceValue(d, s)
        if (i < p - 1) {
          sums[idx] += v
        } else if (i === p - 1) {
          sums[idx] += v
          prevEma[idx] = sums[idx] / p
          val['ema' + (idx + 1)] = prevEma[idx]
        } else {
          prevEma[idx] = (v * 2 + prevEma[idx] * (p - 1)) / (p + 1)
          val['ema' + (idx + 1)] = prevEma[idx]
        }
      })
      return val
    })
  },
})

registerIndicator({
  name: 'SMAS',
  shortName: 'SMA',
  calcParams: [12, 2],
  precision: 2,
  shouldOhlc: true,
  figures: [{ key: 'sma1', title: 'SMA1: ', type: 'line' }],
  regenerateFigures: (params) => {
    const lineCount = Math.max(1, Math.floor(params.length / 2))
    return Array.from({ length: lineCount }, (_, i) => ({ key: 'sma' + (i + 1), title: 'SMA' + (i + 1) + ': ', type: 'line' }))
  },
  calc: (dataList, indicator) => {
    const params = indicator.calcParams
    const sources = (indicator.extendData && indicator.extendData.sources) || []
    const lineCount = Math.max(1, Math.floor(params.length / 2))
    const prevs = Array(lineCount).fill(0)
    const sums = Array(lineCount).fill(0)
    return dataList.map((d, i) => {
      const val = {}
      for (let idx = 0; idx < lineCount; idx++) {
        const n = params[idx * 2]
        const m = params[idx * 2 + 1]
        const s = sources[idx] || 'close'
        const v = sourceValue(d, s)
        if (i < n - 1) {
          sums[idx] += v
        } else if (i === n - 1) {
          sums[idx] += v
          prevs[idx] = sums[idx] / n
          val['sma' + (idx + 1)] = prevs[idx]
        } else {
          prevs[idx] = (v * m + prevs[idx] * (n - m)) / n
          val['sma' + (idx + 1)] = prevs[idx]
        }
      }
      return val
    })
  },
})

registerIndicator({
  name: 'BBIS',
  shortName: 'BBI',
  calcParams: [3, 6, 12, 24],
  precision: 2,
  shouldOhlc: true,
  figures: [{ key: 'bbi1', title: 'BBI1: ', type: 'line' }],
  regenerateFigures: (params) => {
    const lineCount = Math.max(1, Math.floor(params.length / 4))
    return Array.from({ length: lineCount }, (_, i) => ({ key: 'bbi' + (i + 1), title: 'BBI' + (i + 1) + ': ', type: 'line' }))
  },
  calc: (dataList, indicator) => {
    const params = indicator.calcParams
    const sources = (indicator.extendData && indicator.extendData.sources) || []
    const lineCount = Math.max(1, Math.floor(params.length / 4))
    const sumsArr = Array.from({ length: lineCount }, () => [0, 0, 0, 0])
    return dataList.map((d, i) => {
      const val = {}
      for (let idx = 0; idx < lineCount; idx++) {
        const p = params.slice(idx * 4, idx * 4 + 4)
        const s = sources[idx] || 'close'
        const v = sourceValue(d, s)
        const mas = []
        p.forEach((per, k) => {
          sumsArr[idx][k] += v
          if (i >= per - 1) {
            mas[k] = sumsArr[idx][k] / per
            sumsArr[idx][k] -= sourceValue(dataList[i - (per - 1)], s)
          }
        })
        const maxP = Math.max(...p)
        if (i >= maxP - 1 && mas[0] !== undefined && mas[1] !== undefined && mas[2] !== undefined && mas[3] !== undefined) {
          val['bbi' + (idx + 1)] = (mas[0] + mas[1] + mas[2] + mas[3]) / 4
        }
      }
      return val
    })
  },
})

registerIndicator({
  name: 'BOLLS',
  shortName: 'BOLL',
  calcParams: [20, 2],
  precision: 2,
  shouldOhlc: true,
  figures: [
    { key: 'upper1', title: 'UB1: ', type: 'line' },
    { key: 'mid1', title: 'MB1: ', type: 'line' },
    { key: 'lower1', title: 'LB1: ', type: 'line' },
  ],
  regenerateFigures: (params) => {
    const lineCount = Math.max(1, Math.floor(params.length / 2))
    const figs = []
    for (let idx = 0; idx < lineCount; idx++) {
      figs.push({ key: 'upper' + (idx + 1), title: 'UB' + (idx + 1) + ': ', type: 'line' })
      figs.push({ key: 'mid' + (idx + 1), title: 'MB' + (idx + 1) + ': ', type: 'line' })
      figs.push({ key: 'lower' + (idx + 1), title: 'LB' + (idx + 1) + ': ', type: 'line' })
    }
    return figs
  },
  calc: (dataList, indicator) => {
    const params = indicator.calcParams
    const sources = (indicator.extendData && indicator.extendData.sources) || []
    const lineCount = Math.max(1, Math.floor(params.length / 2))
    const results = []
    for (let idx = 0; idx < lineCount; idx++) {
      const n = params[idx * 2]
      const k = params[idx * 2 + 1]
      const s = sources[idx] || 'close'
      const upper = [], mid = [], lower = []
      let sum = 0, sumSq = 0
      for (let i = 0; i < dataList.length; i++) {
        const v = sourceValue(dataList[i], s)
        sum += v
        sumSq += v * v
        if (i >= n) {
          const old = sourceValue(dataList[i - n], s)
          sum -= old
          sumSq -= old * old
        }
        if (i >= n - 1) {
          const mean = sum / n
          const variance = Math.max(0, sumSq / n - mean * mean)
          const std = Math.sqrt(variance)
          mid[i] = mean
          upper[i] = mean + k * std
          lower[i] = mean - k * std
        }
      }
      results.push({ upper, mid, lower })
    }
    return dataList.map((d, i) => {
      const val = {}
      results.forEach((r, idx) => {
        if (r.mid[i] !== undefined) {
          val['upper' + (idx + 1)] = r.upper[i]
          val['mid' + (idx + 1)] = r.mid[i]
          val['lower' + (idx + 1)] = r.lower[i]
        }
      })
      return val
    })
  },
})

registerIndicator({
  name: 'SARS',
  shortName: 'SAR',
  calcParams: [2, 2, 20],
  precision: 4,
  shouldOhlc: true,
  figures: [{ key: 'sar1', title: 'SAR1: ', type: 'line' }],
  regenerateFigures: (params) => {
    const lineCount = Math.max(1, Math.floor(params.length / 3))
    return Array.from({ length: lineCount }, (_, i) => ({ key: 'sar' + (i + 1), title: 'SAR' + (i + 1) + ': ', type: 'line' }))
  },
  calc: (dataList, indicator) => {
    const params = indicator.calcParams
    const lineCount = Math.max(1, Math.floor(params.length / 3))
    const results = []
    for (let idx = 0; idx < lineCount; idx++) {
      const start = params[idx * 3] / 100
      const inc = params[idx * 3 + 1] / 100
      const max = params[idx * 3 + 2] / 100
      const sar = []
      let isUp = true
      let af = start
      let ep = dataList[0] ? dataList[0].high : 0
      let sarVal = dataList[0] ? dataList[0].low : 0
      sar[0] = sarVal
      for (let i = 1; i < dataList.length; i++) {
        const prevLow = dataList[i - 1].low
        const prevHigh = dataList[i - 1].high
        sarVal = sarVal + af * (ep - sarVal)
        if (isUp) {
          const bound = i >= 2 ? Math.min(prevLow, dataList[i - 2].low) : prevLow
          sarVal = Math.min(sarVal, bound)
          if (dataList[i].low < sarVal) {
            isUp = false
            sarVal = ep
            ep = dataList[i].low
            af = start
          } else if (dataList[i].high > ep) {
            ep = dataList[i].high
            af = Math.min(af + inc, max)
          }
        } else {
          const bound = i >= 2 ? Math.max(prevHigh, dataList[i - 2].high) : prevHigh
          sarVal = Math.max(sarVal, bound)
          if (dataList[i].high > sarVal) {
            isUp = true
            sarVal = ep
            ep = dataList[i].high
            af = start
          } else if (dataList[i].low < ep) {
            ep = dataList[i].low
            af = Math.min(af + inc, max)
          }
        }
        sar[i] = sarVal
      }
      results.push(sar)
    }
    return dataList.map((d, i) => {
      const val = {}
      results.forEach((r, idx) => { val['sar' + (idx + 1)] = r[i] })
      return val
    })
  },
})

registerIndicator({
  name: 'AVPS',
  shortName: 'AVP',
  calcParams: [500],
  precision: 2,
  shouldOhlc: true,
  figures: [{ key: 'avp1', title: 'AVP1: ', type: 'line' }],
  regenerateFigures: (params) => params.map((_, i) => ({ key: 'avp' + (i + 1), title: 'AVP' + (i + 1) + ': ', type: 'line' })),
  calc: (dataList, indicator) => {
    const params = indicator.calcParams
    const sources = (indicator.extendData && indicator.extendData.sources) || []
    const results = params.map((lookback, idx) => {
      const s = sources[idx] || 'hlc3'
      const window = lookback > 0 ? lookback : dataList.length
      const out = []
      let cumPV = 0, cumV = 0
      for (let i = 0; i < dataList.length; i++) {
        const price = sourceValue(dataList[i], s)
        const vol = dataList[i].volume
        cumPV += price * vol
        cumV += vol
        if (i >= window) {
          const old = dataList[i - window]
          const oldPrice = sourceValue(old, s)
          cumPV -= oldPrice * old.volume
          cumV -= old.volume
        }
        out[i] = cumV > 0 ? cumPV / cumV : undefined
      }
      return out
    })
    return dataList.map((d, i) => {
      const val = {}
      results.forEach((r, idx) => { val['avp' + (idx + 1)] = r[i] })
      return val
    })
  },
})

registerIndicator({
  name: 'LINEOV',
  shortName: 'LINE',
  calcParams: [1],
  precision: 2,
  shouldOhlc: true,
  figures: [
    { key: 'l1', title: 'L1: ', type: 'line' },
  ],
  regenerateFigures: (params) => params.map((p, i) => ({ key: 'l' + (i + 1), title: 'L' + (i + 1) + ': ', type: 'line' })),
  calc: (dataList, indicator) => {
    const params = indicator.calcParams
    const sources = (indicator.extendData && indicator.extendData.sources) || []
    const sums = params.map(() => 0)
    return dataList.map((d, i) => {
      const val = {}
      params.forEach((p, idx) => {
        const s = sources[idx] || 'close'
        sums[idx] += sourceValue(d, s)
        if (i >= p - 1) {
          val['l' + (idx + 1)] = sums[idx] / p
          sums[idx] -= sourceValue(dataList[i - (p - 1)], s)
        }
      })
      return val
    })
  },
})
