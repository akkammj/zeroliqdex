import { useState, useEffect } from 'react'
import { useAccount, useConnect, useDisconnect, useReadContract, useWriteContract, useWaitForTransactionReceipt, useWatchContractEvent, useChainId, useSwitchChain } from 'wagmi'
import { injected } from 'wagmi/connectors'
import { formatUnits, parseUnits } from 'viem'
import { USDT_ADDRESS, ENGINE_ADDRESS, ERC20_ABI, ENGINE_ABI, DEFAULT_MARKET_ID } from './contracts.js'
import MultiChart from './MultiChart.jsx'
import Swap from './Swap.jsx'

function App() {
  const { address, isConnected } = useAccount()
  const { connect } = useConnect()
  const { disconnect } = useDisconnect()
  const { writeContract, data: txHash, isPending, isError } = useWriteContract()
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({ hash: txHash })
  const chainId = useChainId()
  const { switchChain } = useSwitchChain()

  const [liqAmount, setLiqAmount] = useState('')
  const [collateral, setCollateral] = useState('')
  const [leverage, setLeverage] = useState('')
  const [tpRows, setTpRows] = useState([{ price: '', percent: '', newStopLoss: '' }])
  const [slPrice, setSlPrice] = useState('')
  const [autoNotification, setAutoNotification] = useState(null)
  const [history, setHistory] = useState(() => {
    try {
      localStorage.removeItem('perpdex_history')
      return []
    } catch (e) {
      return []
    }
  })
  const [historyOpen, setHistoryOpen] = useState(false)
  const [showSanctionWarning, setShowSanctionWarning] = useState(false)

  function addHistoryEntry(entry) {
    setHistory((prev) => {
      const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000
      const next = [{ ...entry, time: new Date().toISOString() }, ...prev]
        .filter((h) => new Date(h.time).getTime() >= cutoff)
        .slice(0, 100)
      try {
        localStorage.setItem('perpdex_history', JSON.stringify(next))
      } catch (e) {}
      return next
    })
  }
  const [orderMode, setOrderMode] = useState('market')
  const [triggerPrice, setTriggerPrice] = useState('')

  const isWrongNetwork = isConnected && chainId !== 97

  const { data: balance, refetch: refetchBalance } = useReadContract({
    address: USDT_ADDRESS,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: [address],
    chainId: 97,
    query: { enabled: isConnected },
  })

  const { data: poolLiquidity, refetch: refetchPool } = useReadContract({
    address: ENGINE_ADDRESS,
    abi: ENGINE_ABI,
    functionName: 'totalLiquidity',
    chainId: 97,
    query: { enabled: isConnected },
  })

  const { data: position, refetch: refetchPosition } = useReadContract({
    address: ENGINE_ADDRESS,
    abi: ENGINE_ABI,
    functionName: 'positions',
    args: [address, DEFAULT_MARKET_ID],
    chainId: 97,
    query: { enabled: isConnected },
  })

  const { data: currentTakeProfits, refetch: refetchTps } = useReadContract({
    address: ENGINE_ADDRESS,
    abi: ENGINE_ABI,
    functionName: 'getTakeProfits',
    args: [address, DEFAULT_MARKET_ID],
    chainId: 97,
    query: { enabled: isConnected },
  })

  const { data: pendingLimitOrders, refetch: refetchLimitOrders } = useReadContract({
    address: ENGINE_ADDRESS,
    abi: ENGINE_ABI,
    functionName: 'getLimitOrders',
    args: [address, DEFAULT_MARKET_ID],
    chainId: 97,
    query: { enabled: isConnected },
  })

  const { data: currentStopLoss, refetch: refetchSl } = useReadContract({
    address: ENGINE_ADDRESS,
    abi: ENGINE_ABI,
    functionName: 'stopLossPrice',
    args: [address, DEFAULT_MARKET_ID],
    chainId: 97,
    query: { enabled: isConnected },
  })

  function handleMint() {
    writeContract({
      address: USDT_ADDRESS,
      abi: ERC20_ABI,
      functionName: 'mint',
      args: [address, parseUnits('1000', 18)],
      chainId: 97,
      gas: 600000n,
    })
  }

  function handleApprove() {
    writeContract({
      address: USDT_ADDRESS,
      abi: ERC20_ABI,
      functionName: 'approve',
      args: [ENGINE_ADDRESS, parseUnits('1000000', 18)],
      chainId: 97,
      gas: 600000n,
    })
  }

  function handleAddLiquidity() {
    writeContract({
      address: ENGINE_ADDRESS,
      abi: ENGINE_ABI,
      functionName: 'addLiquidity',
      args: [parseUnits(liqAmount, 18)],
      chainId: 97,
      gas: 600000n,
    })
  }

  function handlePlaceLimitOrder(isLong) {
    if (!triggerPrice) return
    writeContract({
      address: ENGINE_ADDRESS,
      abi: ENGINE_ABI,
      functionName: 'placeLimitOrder',
      args: [DEFAULT_MARKET_ID, parseUnits(collateral, 18), BigInt(leverage), isLong, parseUnits(triggerPrice, 8)],
      chainId: 97,
      gas: 600000n,
    })
  }

  function handleCancelLimitOrder(index) {
    writeContract({
      address: ENGINE_ADDRESS,
      abi: ENGINE_ABI,
      functionName: 'cancelLimitOrder',
      args: [DEFAULT_MARKET_ID, BigInt(index)],
      chainId: 97,
      gas: 600000n,
    })
  }

  function handleOpenPosition(isLong) {
    writeContract({
      address: ENGINE_ADDRESS,
      abi: ENGINE_ABI,
      functionName: 'openPosition',
      args: [DEFAULT_MARKET_ID, parseUnits(collateral, 18), BigInt(leverage), isLong],
      chainId: 97,
      gas: 600000n,
    })
  }

  function handleClosePosition() {
    writeContract({
      address: ENGINE_ADDRESS,
      abi: ENGINE_ABI,
      functionName: 'closePosition',
      args: [DEFAULT_MARKET_ID],
      chainId: 97,
      gas: 600000n,
    })
  }

  function addTpRow() {
    setTpRows((rows) => [...rows, { price: '', percent: '', newStopLoss: '' }])
  }

  function removeTpRow(idx) {
    setTpRows((rows) => rows.filter((_, i) => i !== idx))
  }

  function updateTpRow(idx, field, value) {
    setTpRows((rows) => rows.map((r, i) => (i === idx ? { ...r, [field]: value } : r)))
  }

  function handleSetTakeProfits() {
    const valid = tpRows.filter((r) => r.price && r.percent)
    if (valid.length === 0) return
    const prices = valid.map((r) => parseUnits(r.price, 8))
    const percents = valid.map((r) => BigInt(Math.round(parseFloat(r.percent) * 100)))
    const newStopLosses = valid.map((r) => (r.newStopLoss ? parseUnits(r.newStopLoss, 8) : 0n))
    writeContract({
      address: ENGINE_ADDRESS,
      abi: ENGINE_ABI,
      functionName: 'setTakeProfits',
      args: [DEFAULT_MARKET_ID, prices, percents, newStopLosses],
      chainId: 97,
      gas: 600000n,
    })
  }

  function handleStopLossDragging(livePrice) {
    setSlPrice(livePrice.toFixed(2))
  }

  function handleTakeProfitDragging(tpIndex, livePrice) {
    setTpRows((rows) => {
      const copy = [...rows]
      if (!copy[tpIndex]) copy[tpIndex] = { price: '', percent: '100', newStopLoss: '' }
      copy[tpIndex] = { ...copy[tpIndex], price: livePrice.toFixed(2) }
      return copy
    })
  }

  function handleStopLossDrag(newPrice) {
    setSlPrice(newPrice.toFixed(2))
    writeContract({
      address: ENGINE_ADDRESS,
      abi: ENGINE_ABI,
      functionName: 'setStopLoss',
      args: [DEFAULT_MARKET_ID, parseUnits(newPrice.toFixed(2), 8)],
      chainId: 97,
      gas: 600000n,
    })
  }

  function handleTakeProfitDrag(tpIndex, newPrice) {
    setTpRows((rows) => {
      const copy = [...rows]
      if (!copy[tpIndex]) copy[tpIndex] = { price: '', percent: '100', newStopLoss: '' }
      copy[tpIndex] = { ...copy[tpIndex], price: newPrice.toFixed(2) }
      return copy
    })
    const existing = (currentTakeProfits || []).filter((tp) => !tp.triggered)
    let prices, percents, newStopLosses
    if (existing.length > 0 && tpIndex < existing.length) {
      prices = existing.map((tp, i) => (i === tpIndex ? parseUnits(newPrice.toFixed(2), 8) : tp.price))
      percents = existing.map((tp) => tp.sizePercent)
      newStopLosses = existing.map((tp) => tp.newStopLoss)
    } else {
      prices = [parseUnits(newPrice.toFixed(2), 8)]
      percents = [10000n]
      newStopLosses = [0n]
    }
    writeContract({
      address: ENGINE_ADDRESS,
      abi: ENGINE_ABI,
      functionName: 'setTakeProfits',
      args: [DEFAULT_MARKET_ID, prices, percents, newStopLosses],
      chainId: 97,
      gas: 600000n,
    })
  }

  function handleSetStopLoss() {
    if (!slPrice) return
    writeContract({
      address: ENGINE_ADDRESS,
      abi: ENGINE_ABI,
      functionName: 'setStopLoss',
      args: [DEFAULT_MARKET_ID, parseUnits(slPrice, 8)],
      chainId: 97,
      gas: 600000n,
    })
  }

  function handleClearTpSl() {
    writeContract({
      address: ENGINE_ADDRESS,
      abi: ENGINE_ABI,
      functionName: 'clearTpSl',
      args: [DEFAULT_MARKET_ID],
      chainId: 97,
      gas: 600000n,
    })
  }

  useEffect(() => {
    if (isConfirmed) {
      refetchBalance()
      refetchPool()
      refetchPosition()
      refetchTps()
      refetchSl()
      refetchLimitOrders()
    }
  }, [isConfirmed])

  useWatchContractEvent({
    address: ENGINE_ADDRESS,
    abi: ENGINE_ABI,
    eventName: 'TakeProfitTriggered',
    args: { user: address },
    chainId: 97,
    enabled: isConnected,
    onLogs(logs) {
      logs.forEach((log) => {
        const { index, exitPrice, sizeClosed, payout } = log.args
        setAutoNotification(
          `Take Profit #${Number(index) + 1} was automatically triggered at price ${formatUnits(exitPrice, 8)}. Closed ${formatUnits(sizeClosed, 18)} tUSDT, payout ${formatUnits(payout, 18)} tUSDT.`
        )
        addHistoryEntry({
          type: `Take Profit #${Number(index) + 1}`,
          direction: '-',
          amount: Number(formatUnits(sizeClosed, 18)),
          price: Number(formatUnits(exitPrice, 8)),
          payout: Number(formatUnits(payout, 18)),
        })
        refetchBalance()
        refetchPool()
        refetchPosition()
        refetchTps()
        refetchSl()
      })
    },
  })

  useWatchContractEvent({
    address: ENGINE_ADDRESS,
    abi: ENGINE_ABI,
    eventName: 'PositionOpened',
    args: { user: address },
    chainId: 97,
    enabled: isConnected,
    onLogs(logs) {
      logs.forEach((log) => {
        const { collateral, leverage, isLong, entryPrice } = log.args
        addHistoryEntry({
          type: 'Open',
          direction: isLong ? 'Long' : 'Short',
          amount: Number(formatUnits(collateral, 18)),
          price: Number(formatUnits(entryPrice, 8)),
          leverage: Number(leverage),
          payout: null,
        })
      })
    },
  })

  useWatchContractEvent({
    address: ENGINE_ADDRESS,
    abi: ENGINE_ABI,
    eventName: 'PositionClosed',
    args: { user: address },
    chainId: 97,
    enabled: isConnected,
    onLogs(logs) {
      logs.forEach((log) => {
        const { exitPrice, payout } = log.args
        addHistoryEntry({
          type: 'Close',
          direction: '-',
          amount: null,
          price: Number(formatUnits(exitPrice, 8)),
          payout: Number(formatUnits(payout, 18)),
        })
      })
    },
  })

  useWatchContractEvent({
    address: ENGINE_ADDRESS,
    abi: ENGINE_ABI,
    eventName: 'LimitOrderExecuted',
    args: { user: address },
    chainId: 97,
    enabled: isConnected,
    onLogs(logs) {
      logs.forEach((log) => {
        const { entryPrice } = log.args
        addHistoryEntry({
          type: 'Limit Executed',
          direction: '-',
          amount: null,
          price: Number(formatUnits(entryPrice, 8)),
          payout: null,
        })
      })
    },
  })

  useWatchContractEvent({
    address: ENGINE_ADDRESS,
    abi: ENGINE_ABI,
    eventName: 'StopLossTriggered',
    args: { user: address },
    chainId: 97,
    enabled: isConnected,
    onLogs(logs) {
      logs.forEach((log) => {
        const { exitPrice, payout } = log.args
        setAutoNotification(
          `Stop Loss was automatically triggered at price ${formatUnits(exitPrice, 8)}. Payout ${formatUnits(payout, 18)} tUSDT.`
        )
        addHistoryEntry({
          type: 'Stop Loss',
          direction: '-',
          amount: null,
          price: Number(formatUnits(exitPrice, 8)),
          payout: Number(formatUnits(payout, 18)),
        })
        refetchBalance()
        refetchPool()
        refetchPosition()
        refetchTps()
        refetchSl()
      })
    },
  })

  useEffect(() => {
    fetch('https://ipapi.co/json/')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.country_code === 'IR') {
          setShowSanctionWarning(true)
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (autoNotification) {
      const timer = setTimeout(() => setAutoNotification(null), 15000)
      return () => clearTimeout(timer)
    }
  }, [autoNotification])

  const hasPosition = position && position[5] === true

  const chartPositionInfo = (() => {
    if (!hasPosition) return null
    const entryPrice = Number(formatUnits(position[2], 8))
    const isLong = position[4]
    const defaultOffset = entryPrice * 0.0003
    const savedStopLoss = currentStopLoss && currentStopLoss > 0n ? Number(formatUnits(currentStopLoss, 8)) : null
    const stopLoss = savedStopLoss !== null ? savedStopLoss : (isLong ? entryPrice - defaultOffset : entryPrice + defaultOffset)
    const savedTps = (currentTakeProfits || []).filter((tp) => !tp.triggered).map((tp) => ({
      price: Number(formatUnits(tp.price, 8)),
      triggered: tp.triggered,
      futureStopLoss: tp.newStopLoss && tp.newStopLoss > 0n ? Number(formatUnits(tp.newStopLoss, 8)) : null,
    }))
    const takeProfits = savedTps.length > 0 ? savedTps : [{ price: isLong ? entryPrice + defaultOffset : entryPrice - defaultOffset, triggered: false }]
    return { entryPrice, isLong, stopLoss, takeProfits }
  })()

  return (
    <div style={{ width: '100%', maxWidth: '100%', margin: '20px auto', padding: '0 16px', boxSizing: 'border-box', fontFamily: 'sans-serif' }}>
      <h1 style={{ textAlign: 'center' }}>Perp DEX</h1>

      {isPending && (
        <div style={{ position: 'fixed', top: '10px', left: '50%', transform: 'translateX(-50%)', zIndex: 999, minWidth: '300px', margin: 0, padding: '12px 20px', background: '#e3f2fd', border: '1px solid #2196f3', borderRadius: '8px', color: '#1565c0', boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}>
          Please confirm the transaction in MetaMask...
        </div>
      )}
      {isConfirming && (
        <div style={{ position: 'fixed', top: '10px', left: '50%', transform: 'translateX(-50%)', zIndex: 999, minWidth: '300px', margin: 0, padding: '12px 20px', background: '#fff3cd', border: '1px solid #ffc107', borderRadius: '8px', color: '#8a6d00', boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}>
          Confirmed in MetaMask. Waiting for the blockchain network to confirm the transaction...
        </div>
      )}
      {isConfirmed && (
        <div style={{ position: 'fixed', top: '10px', left: '50%', transform: 'translateX(-50%)', zIndex: 999, minWidth: '300px', margin: 0, padding: '12px 20px', background: '#e8f5e9', border: '1px solid #4caf50', borderRadius: '8px', color: '#2e7d32', boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}>
          Transaction confirmed on the blockchain!
        </div>
      )}
      {autoNotification && (
        <div style={{ position: 'fixed', top: '10px', left: '50%', transform: 'translateX(-50%)', zIndex: 999, minWidth: '320px', maxWidth: '90%', margin: 0, padding: '14px 20px', background: '#ede7f6', border: '2px solid #673ab7', borderRadius: '8px', color: '#4527a0', boxShadow: '0 4px 12px rgba(0,0,0,0.25)', fontWeight: 'bold' }}>
          {autoNotification}
        </div>
      )}
      {isError && (
        <div style={{ position: 'fixed', top: '10px', left: '50%', transform: 'translateX(-50%)', zIndex: 999, minWidth: '300px', margin: 0, padding: '12px 20px', background: '#ffebee', border: '1px solid #f44336', borderRadius: '8px', color: '#c62828', boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}>
          Transaction failed or rejected.
        </div>
      )}

      {showSanctionWarning && (
        <div style={{ margin: '10px auto', maxWidth: '700px', padding: '12px', background: '#fff3e0', border: '1px solid #ff9800', borderRadius: '8px', textAlign: 'center', fontSize: '13px', color: '#e65100' }}>
          Notice: USDT wallets are sometimes frozen by the issuer when linked to sanctioned entities. If you're concerned about this risk, consider using tBTC (via the Swap section below) instead of holding tUSDT.
          <button onClick={() => setShowSanctionWarning(false)} style={{ marginLeft: '10px', padding: '2px 8px', fontSize: '12px', cursor: 'pointer' }}>Dismiss</button>
        </div>
      )}

      {isConnected && isWrongNetwork && (
        <div style={{ margin: '10px 0', padding: '10px', background: '#fff3cd', border: '1px solid #ffc107', borderRadius: '8px', textAlign: 'center' }}>
          <p style={{ margin: '0 0 8px' }}>Wrong network! Please switch to BSC Testnet.</p>
          <button onClick={() => switchChain({ chainId: 97 })} style={{ padding: '6px 14px', fontSize: '13px', cursor: 'pointer' }}>
            Switch to BSC Testnet
          </button>
        </div>
      )}

      {!isConnected && (
        <div style={{ textAlign: 'center', margin: '20px 0' }}>
          <button onClick={() => connect({ connector: injected() })} style={{ padding: '10px 20px', fontSize: '16px', cursor: 'pointer' }}>
            Connect Wallet
          </button>
        </div>
      )}

      <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 600px', minWidth: 0 }}>
          <MultiChart positionInfo={chartPositionInfo} onStopLossDrag={handleStopLossDrag} onTakeProfitDrag={handleTakeProfitDrag} onStopLossDragging={handleStopLossDragging} onTakeProfitDragging={handleTakeProfitDragging} />
        </div>

        {isConnected && (
          <div style={{ flex: '0 0 300px', maxWidth: '300px', minWidth: '260px', position: 'sticky', top: '10px', textAlign: 'left', fontSize: '13px' }}>
            <div style={{ margin: '0 0 10px', padding: '10px', border: '1px solid #2196f3', borderRadius: '8px', background: '#f1f6fb' }}>
              <p style={{ margin: '0 0 6px', color: '#666', fontWeight: 'bold' }}>Open Position</p>
              <div style={{ display: 'flex', gap: '4px', marginBottom: '6px' }}>
                <button onClick={() => setOrderMode('market')} style={{ flex: 1, padding: '5px', fontSize: '11px', cursor: 'pointer', background: orderMode === 'market' ? '#2196f3' : '#e0e0e0', color: orderMode === 'market' ? 'white' : '#333', border: 'none', borderRadius: '4px' }}>
                  Market (now)
                </button>
                <button onClick={() => setOrderMode('limit')} style={{ flex: 1, padding: '5px', fontSize: '11px', cursor: 'pointer', background: orderMode === 'limit' ? '#2196f3' : '#e0e0e0', color: orderMode === 'limit' ? 'white' : '#333', border: 'none', borderRadius: '4px' }}>
                  Limit (at price)
                </button>
              </div>
              <input
                type="number"
                value={collateral}
                onChange={(e) => setCollateral(e.target.value)}
                placeholder="Collateral (tUSDT)"
                style={{ padding: '6px', fontSize: '13px', width: '100%', boxSizing: 'border-box', marginBottom: '6px' }}
              />
              <input
                type="number"
                value={leverage}
                onChange={(e) => setLeverage(e.target.value)}
                placeholder="Leverage (1-20)"
                style={{ padding: '6px', fontSize: '13px', width: '100%', boxSizing: 'border-box', marginBottom: '6px' }}
              />
              {orderMode === 'limit' && (
                <input
                  type="number"
                  value={triggerPrice}
                  onChange={(e) => setTriggerPrice(e.target.value)}
                  placeholder="Trigger price"
                  style={{ padding: '6px', fontSize: '13px', width: '100%', boxSizing: 'border-box', marginBottom: '6px' }}
                />
              )}
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  onClick={() => (orderMode === 'market' ? handleOpenPosition(true) : handlePlaceLimitOrder(true))}
                  disabled={isPending || isWrongNetwork || !collateral || !leverage || (orderMode === 'limit' && !triggerPrice)}
                  style={{ flex: 1, padding: '8px', fontSize: '13px', cursor: 'pointer', background: '#4caf50', color: 'white', border: 'none', borderRadius: '4px' }}
                >
                  Long
                </button>
                <button
                  onClick={() => (orderMode === 'market' ? handleOpenPosition(false) : handlePlaceLimitOrder(false))}
                  disabled={isPending || isWrongNetwork || !collateral || !leverage || (orderMode === 'limit' && !triggerPrice)}
                  style={{ flex: 1, padding: '8px', fontSize: '13px', cursor: 'pointer', background: '#f44336', color: 'white', border: 'none', borderRadius: '4px' }}
                >
                  Short
                </button>
              </div>

              {pendingLimitOrders && pendingLimitOrders.filter((o) => o.active).length > 0 && (
                <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed #ccc' }}>
                  <p style={{ margin: '0 0 4px', fontSize: '11px', fontWeight: 'bold', color: '#666' }}>Pending Limit Orders</p>
                  {pendingLimitOrders.map((o, i) =>
                    o.active ? (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' }}>
                        <span>{o.isLong ? 'Long' : 'Short'} @ {formatUnits(o.triggerPrice, 8)}</span>
                        <button onClick={() => handleCancelLimitOrder(i)} disabled={isPending || isWrongNetwork} style={{ padding: '3px 8px', fontSize: '11px', cursor: 'pointer', background: '#9e9e9e', color: 'white', border: 'none', borderRadius: '4px' }}>
                          Cancel
                        </button>
                      </div>
                    ) : null
                  )}
                </div>
              )}
            </div>

            {hasPosition && (
              <div style={{ margin: '0 0 10px', padding: '10px', border: '2px solid #ff9800', borderRadius: '8px', background: '#fff8e1' }}>
                <p style={{ margin: '0 0 6px', color: '#666', fontWeight: 'bold' }}>Your Open Position</p>
                <p style={{ margin: '2px 0' }}>Direction: <strong>{position[4] ? 'Long' : 'Short'}</strong></p>
                <p style={{ margin: '2px 0' }}>Collateral: <strong>{formatUnits(position[0], 18)}</strong></p>
                <p style={{ margin: '2px 0' }}>Size: <strong>{formatUnits(position[1], 18)}</strong></p>
                <button onClick={handleClosePosition} disabled={isPending || isWrongNetwork} style={{ marginTop: '6px', width: '100%', padding: '8px', fontSize: '13px', cursor: 'pointer', background: '#ff9800', color: 'white', border: 'none', borderRadius: '4px' }}>
                  {isPending ? 'Confirming...' : 'Close Position'}
                </button>
              </div>
            )}

            {hasPosition && (
              <div style={{ margin: '0 0 10px', padding: '10px', border: '2px solid #9c27b0', borderRadius: '8px', background: '#f7f0fa' }}>
                <p style={{ margin: '0 0 6px', color: '#666', fontWeight: 'bold' }}>Take Profit / Stop Loss</p>

                <p style={{ margin: '2px 0', fontSize: '12px', color: '#555' }}>
                  Current SL: <strong>{currentStopLoss && currentStopLoss > 0n ? formatUnits(currentStopLoss, 8) : 'none'}</strong>
                </p>
                {(() => {
                  if (!hasPosition || !currentStopLoss || currentStopLoss <= 0n || !currentTakeProfits || currentTakeProfits.length === 0) return null
                  const entryPrice = Number(formatUnits(position[2], 8))
                  const slPriceOnChain = Number(formatUnits(currentStopLoss, 8))
                  const risk = Math.abs(entryPrice - slPriceOnChain)
                  if (risk === 0) return null
                  const pending = currentTakeProfits.filter((tp) => !tp.triggered)
                  if (pending.length === 0) return null
                  return (
                    <div style={{ margin: '4px 0', fontSize: '12px', color: '#555' }}>
                      Saved Risk:Reward —
                      {pending.map((tp, i) => {
                        const tpPrice = Number(formatUnits(tp.price, 8))
                        const reward = Math.abs(tpPrice - entryPrice)
                        const ratio = (reward / risk).toFixed(2)
                        return <span key={i}> TP#{i + 1}: 1:{ratio}</span>
                      })}
                    </div>
                  )
                })()}
                {(() => {
                  if (!hasPosition) return null
                  const entryPrice = Number(formatUnits(position[2], 8))
                  const slNum = parseFloat(slPrice)
                  if (!slNum || isNaN(slNum)) return null
                  const risk = Math.abs(entryPrice - slNum)
                  if (risk === 0) return null
                  const validRows = tpRows.filter((r) => r.price && !isNaN(parseFloat(r.price)))
                  if (validRows.length === 0) return null
                  return (
                    <div style={{ margin: '4px 0', padding: '4px', fontSize: '12px', color: '#e65100', background: '#fff3e0', borderRadius: '4px' }}>
                      Live preview (not saved yet) —
                      {validRows.map((r, i) => {
                        const tpNum = parseFloat(r.price)
                        const reward = Math.abs(tpNum - entryPrice)
                        const ratio = (reward / risk).toFixed(2)
                        return <span key={i}> TP#{i + 1}: 1:{ratio}</span>
                      })}
                    </div>
                  )
                })()}
                {currentTakeProfits && currentTakeProfits.length > 0 && (
                  <div style={{ fontSize: '12px', color: '#555', margin: '4px 0' }}>
                    {currentTakeProfits.map((tp, i) => (
                      <div key={i}>
                        TP#{i + 1}: {formatUnits(tp.price, 8)} — {Number(tp.sizePercent) / 100}% — {tp.triggered ? 'done' : 'pending'}
                      </div>
                    ))}
                  </div>
                )}

                <p style={{ margin: '8px 0 4px', fontWeight: 'bold', fontSize: '12px' }}>Take Profits</p>
                {tpRows.map((row, i) => (
                  <div key={i} style={{ display: 'flex', gap: '4px', marginBottom: '4px' }}>
                    <input type="number" value={row.price} onChange={(e) => updateTpRow(i, 'price', e.target.value)} placeholder="Price" style={{ width: '32%', padding: '4px', fontSize: '12px' }} />
                    <input type="number" value={row.percent} onChange={(e) => updateTpRow(i, 'percent', e.target.value)} placeholder="%" style={{ width: '22%', padding: '4px', fontSize: '12px' }} />
                    <input type="number" value={row.newStopLoss} onChange={(e) => updateTpRow(i, 'newStopLoss', e.target.value)} placeholder="New SL" style={{ width: '32%', padding: '4px', fontSize: '12px' }} />
                    <button onClick={() => removeTpRow(i)} style={{ width: '14%', padding: '4px', cursor: 'pointer', background: '#e0e0e0', border: 'none', borderRadius: '4px' }}>-</button>
                  </div>
                ))}
                <div style={{ display: 'flex', gap: '4px', marginBottom: '6px' }}>
                  <button onClick={addTpRow} style={{ flex: 1, padding: '5px', fontSize: '12px', cursor: 'pointer', background: '#4caf50', color: 'white', border: 'none', borderRadius: '4px' }}>
                    + Add
                  </button>
                  <button onClick={handleSetTakeProfits} disabled={isPending || isWrongNetwork} style={{ flex: 1, padding: '5px', fontSize: '12px', cursor: 'pointer', background: '#9c27b0', color: 'white', border: 'none', borderRadius: '4px' }}>
                    Save
                  </button>
                </div>

                <p style={{ margin: '8px 0 4px', fontWeight: 'bold', fontSize: '12px' }}>Stop Loss</p>
                <div style={{ display: 'flex', gap: '4px', marginBottom: '6px' }}>
                  <input type="number" value={slPrice} onChange={(e) => setSlPrice(e.target.value)} placeholder="SL price" style={{ flex: 1, padding: '4px', fontSize: '12px' }} />
                  <button onClick={handleSetStopLoss} disabled={isPending || isWrongNetwork || !slPrice} style={{ padding: '5px 8px', fontSize: '12px', cursor: 'pointer', background: '#9c27b0', color: 'white', border: 'none', borderRadius: '4px' }}>
                    Save
                  </button>
                </div>

                <button onClick={handleClearTpSl} disabled={isPending || isWrongNetwork} style={{ width: '100%', padding: '5px', fontSize: '12px', cursor: 'pointer', background: '#9e9e9e', color: 'white', border: 'none', borderRadius: '4px' }}>
                  Clear All TP/SL
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {isConnected && (
        <div style={{ maxWidth: '700px', margin: '20px auto 0', textAlign: 'center' }}>
          <p>Connected wallet:</p>
          <p style={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>{address}</p>

          <div style={{ margin: '20px 0', padding: '20px', border: '1px solid #ccc', borderRadius: '8px' }}>
            <p style={{ margin: 0, color: '#666' }}>Your tUSDT Balance</p>
            <p style={{ margin: '8px 0 0', fontSize: '24px', fontWeight: 'bold' }}>
              {balance !== undefined ? formatUnits(balance, 18) : 'Loading...'}
            </p>
            <button onClick={handleMint} disabled={isPending || isWrongNetwork} style={{ marginTop: '10px', padding: '8px 16px', fontSize: '14px', cursor: 'pointer' }}>
              {isPending ? 'Confirming...' : 'Get 1000 tUSDT'}
            </button>
          </div>

          <div style={{ margin: '20px 0', padding: '20px', border: '1px solid #4caf50', borderRadius: '8px', background: '#f1f8f1' }}>
            <p style={{ margin: 0, color: '#666' }}>Pool Total Liquidity</p>
            <p style={{ margin: '8px 0 0', fontSize: '24px', fontWeight: 'bold' }}>
              {poolLiquidity !== undefined ? formatUnits(poolLiquidity, 18) : 'Loading...'}
            </p>
          </div>

          <button onClick={handleApprove} disabled={isPending || isWrongNetwork} style={{ padding: '10px 20px', fontSize: '16px', cursor: 'pointer', marginBottom: '20px' }}>
            {isPending ? 'Confirming...' : 'Approve tUSDT'}
          </button>

          <div style={{ margin: '20px 0', padding: '20px', border: '1px solid #ccc', borderRadius: '8px' }}>
            <p style={{ margin: '0 0 10px', color: '#666' }}>Add Liquidity to Pool</p>
            <input
              type="number"
              value={liqAmount}
              onChange={(e) => setLiqAmount(e.target.value)}
              placeholder="Amount of tUSDT"
              style={{ padding: '8px', fontSize: '16px', width: '200px', marginBottom: '10px' }}
            />
            <br />
            <button onClick={handleAddLiquidity} disabled={isPending || isWrongNetwork || !liqAmount} style={{ padding: '10px 20px', fontSize: '16px', cursor: 'pointer' }}>
              {isPending ? 'Confirming...' : 'Add Liquidity'}
            </button>
          </div>

          <Swap />

          <button onClick={() => setHistoryOpen((v) => !v)} style={{ padding: '10px 20px', fontSize: '16px', cursor: 'pointer', marginRight: '10px' }}>
            {historyOpen ? 'Hide History' : `History (${history.length})`}
          </button>
          <button onClick={() => disconnect()} style={{ padding: '10px 20px', fontSize: '16px', cursor: 'pointer' }}>
            Disconnect
          </button>

          {historyOpen && (
            <div style={{ margin: '20px auto 0', maxWidth: '750px', padding: '15px', border: '1px solid #ccc', borderRadius: '8px', textAlign: 'left', maxHeight: '400px', overflowY: 'auto', overflowX: 'auto' }}>
              <p style={{ margin: '0 0 10px', fontWeight: 'bold', textAlign: 'center' }}>Trade History (last 7 days)</p>
              {history.length === 0 ? (
                <p style={{ fontSize: '13px', color: '#888', textAlign: 'center' }}>No activity yet.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #ccc', textAlign: 'left' }}>
                      <th style={{ padding: '4px 6px' }}>Time</th>
                      <th style={{ padding: '4px 6px' }}>Type</th>
                      <th style={{ padding: '4px 6px' }}>Direction</th>
                      <th style={{ padding: '4px 6px' }}>Amount</th>
                      <th style={{ padding: '4px 6px' }}>Leverage</th>
                      <th style={{ padding: '4px 6px' }}>Price</th>
                      <th style={{ padding: '4px 6px' }}>Payout</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid #eee' }}>
                        <td style={{ padding: '4px 6px', whiteSpace: 'nowrap' }}>{new Date(h.time).toLocaleString()}</td>
                        <td style={{ padding: '4px 6px', fontWeight: 'bold' }}>{h.type}</td>
                        <td style={{ padding: '4px 6px', color: h.direction === 'Long' ? '#4caf50' : h.direction === 'Short' ? '#f44336' : '#999' }}>{h.direction}</td>
                        <td style={{ padding: '4px 6px' }}>{h.amount !== null && h.amount !== undefined ? h.amount.toFixed(2) : '-'}</td>
                        <td style={{ padding: '4px 6px' }}>{h.leverage ? h.leverage + 'x' : '-'}</td>
                        <td style={{ padding: '4px 6px' }}>{h.price !== null && h.price !== undefined ? h.price.toFixed(2) : '-'}</td>
                        <td style={{ padding: '4px 6px' }}>{h.payout !== null && h.payout !== undefined ? h.payout.toFixed(2) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default App
