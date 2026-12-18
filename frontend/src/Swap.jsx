import { useState, useEffect } from 'react'
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
import { formatUnits, parseUnits } from 'viem'
import { ERC20_ABI, KNOWN_TOKENS, FACTORY_ADDRESS, FACTORY_ABI, SWAP_ABI } from './contracts.js'

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000'

function Swap() {
  const { address, isConnected } = useAccount()
  const { writeContract, data: txHash, isPending, isError } = useWriteContract()
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({ hash: txHash })

  const [fromToken, setFromToken] = useState(KNOWN_TOKENS[0])
  const [toToken, setToToken] = useState(KNOWN_TOKENS[1])
  const [amountIn, setAmountIn] = useState('')
  const [liqA, setLiqA] = useState('')
  const [liqB, setLiqB] = useState('')

  const { data: poolAddress, refetch: refetchPool } = useReadContract({
    address: FACTORY_ADDRESS,
    abi: FACTORY_ABI,
    functionName: 'getPool',
    args: [fromToken.address, toToken.address],
    chainId: 97,
  })

  const poolExists = poolAddress && poolAddress !== ZERO_ADDRESS

  const { data: fromBalance, refetch: refetchFromBalance } = useReadContract({
    address: fromToken.address,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: [address],
    chainId: 97,
    query: { enabled: isConnected },
  })

  const { data: toBalance, refetch: refetchToBalance } = useReadContract({
    address: toToken.address,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: [address],
    chainId: 97,
    query: { enabled: isConnected },
  })

  const { data: tokenA_onPool } = useReadContract({
    address: poolAddress,
    abi: SWAP_ABI,
    functionName: 'tokenA',
    chainId: 97,
    query: { enabled: !!poolExists },
  })

  const inputIsA = tokenA_onPool && tokenA_onPool.toLowerCase() === fromToken.address.toLowerCase()

  const { data: reserveA, refetch: refetchReserveA } = useReadContract({
    address: poolAddress,
    abi: SWAP_ABI,
    functionName: 'reserveA',
    chainId: 97,
    query: { enabled: !!poolExists },
  })

  const { data: reserveB, refetch: refetchReserveB } = useReadContract({
    address: poolAddress,
    abi: SWAP_ABI,
    functionName: 'reserveB',
    chainId: 97,
    query: { enabled: !!poolExists },
  })

  const parsedAmountIn = (() => {
    try {
      return amountIn ? parseUnits(amountIn, 18) : 0n
    } catch (e) {
      return 0n
    }
  })()

  const { data: quotedOut } = useReadContract({
    address: poolAddress,
    abi: SWAP_ABI,
    functionName: 'getAmountOut',
    args: [parsedAmountIn, inputIsA],
    chainId: 97,
    query: { enabled: !!poolExists && parsedAmountIn > 0n },
  })

  useEffect(() => {
    if (isConfirmed) {
      refetchFromBalance()
      refetchToBalance()
      refetchPool()
      refetchReserveA()
      refetchReserveB()
    }
  }, [isConfirmed])

  function swapDirection() {
    const oldFrom = fromToken
    setFromToken(toToken)
    setToToken(oldFrom)
    setAmountIn('')
  }

  function handleCreatePool() {
    writeContract({
      address: FACTORY_ADDRESS,
      abi: FACTORY_ABI,
      functionName: 'createPool',
      args: [fromToken.address, toToken.address],
      chainId: 97,
      gas: 3000000n,
    })
  }

  function handleApprove(tokenAddress) {
    writeContract({
      address: tokenAddress,
      abi: ERC20_ABI,
      functionName: 'approve',
      args: [poolAddress, parseUnits('1000000', 18)],
      chainId: 97,
      gas: 600000n,
    })
  }

  function handleMint(token) {
    const maxAmt = token.maxMint || '1'
    writeContract({
      address: token.address,
      abi: ERC20_ABI,
      functionName: 'mint',
      args: [address, parseUnits(maxAmt, 18)],
      chainId: 97,
      gas: 600000n,
    })
  }

  function handleSwap() {
    if (!amountIn || !poolExists) return
    const minOut = quotedOut ? (quotedOut * 99n) / 100n : 0n
    writeContract({
      address: poolAddress,
      abi: SWAP_ABI,
      functionName: 'swap',
      args: [parsedAmountIn, inputIsA, minOut],
      chainId: 97,
      gas: 600000n,
    })
  }

  function handleAddLiquidity() {
    if (!liqA || !liqB || !poolExists) return
    const amtFrom = parseUnits(liqA, 18)
    const amtTo = parseUnits(liqB, 18)
    const args = inputIsA ? [amtFrom, amtTo] : [amtTo, amtFrom]
    writeContract({
      address: poolAddress,
      abi: SWAP_ABI,
      functionName: 'addLiquidity',
      args,
      chainId: 97,
      gas: 600000n,
    })
  }

  if (!isConnected) return null

  const [reserveFrom, reserveTo] = inputIsA ? [reserveA, reserveB] : [reserveB, reserveA]

  return (
    <div style={{ margin: '20px auto', maxWidth: '420px', padding: '20px', border: '2px solid #ff9800', borderRadius: '8px', background: '#fff8e1', textAlign: 'left' }}>
      <p style={{ margin: '0 0 12px', fontWeight: 'bold', textAlign: 'center' }}>Swap</p>

      {isPending && (
        <div style={{ marginBottom: '10px', padding: '8px', background: '#e3f2fd', border: '1px solid #2196f3', borderRadius: '6px', color: '#1565c0', fontSize: '12px' }}>
          Please confirm the transaction in MetaMask...
        </div>
      )}
      {isConfirming && (
        <div style={{ marginBottom: '10px', padding: '8px', background: '#fff3cd', border: '1px solid #ffc107', borderRadius: '6px', color: '#8a6d00', fontSize: '12px' }}>
          Waiting for the blockchain to confirm...
        </div>
      )}
      {isConfirmed && (
        <div style={{ marginBottom: '10px', padding: '8px', background: '#e8f5e9', border: '1px solid #4caf50', borderRadius: '6px', color: '#2e7d32', fontSize: '12px' }}>
          Transaction confirmed!
        </div>
      )}
      {isError && (
        <div style={{ marginBottom: '10px', padding: '8px', background: '#ffebee', border: '1px solid #f44336', borderRadius: '6px', color: '#c62828', fontSize: '12px' }}>
          Transaction failed or rejected.
        </div>
      )}

      <div style={{ display: 'flex', gap: '6px', marginBottom: '4px', alignItems: 'center' }}>
        <select value={fromToken.symbol} onChange={(e) => setFromToken(KNOWN_TOKENS.find((t) => t.symbol === e.target.value))} style={{ flex: 1, padding: '8px', fontSize: '13px' }}>
          {KNOWN_TOKENS.map((t) => <option key={t.symbol} value={t.symbol}>{t.symbol}</option>)}
        </select>
        <button onClick={swapDirection} style={{ padding: '6px 10px', cursor: 'pointer', border: 'none', borderRadius: '4px', background: '#e0e0e0' }}>⇄</button>
        <select value={toToken.symbol} onChange={(e) => setToToken(KNOWN_TOKENS.find((t) => t.symbol === e.target.value))} style={{ flex: 1, padding: '8px', fontSize: '13px' }}>
          {KNOWN_TOKENS.map((t) => <option key={t.symbol} value={t.symbol}>{t.symbol}</option>)}
        </select>
      </div>

      <p style={{ fontSize: '11px', color: '#666', margin: '0 0 10px' }}>
        Your {fromToken.symbol}: {fromBalance !== undefined ? Number(formatUnits(fromBalance, 18)).toFixed(4) : '...'} | Your {toToken.symbol}: {toBalance !== undefined ? Number(formatUnits(toBalance, 18)).toFixed(4) : '...'}
      </p>

      <div style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}>
        <button onClick={() => handleMint(fromToken)} disabled={isPending} style={{ flex: 1, padding: '5px', fontSize: '11px', cursor: 'pointer' }}>Get test {fromToken.symbol}</button>
        <button onClick={() => handleMint(toToken)} disabled={isPending} style={{ flex: 1, padding: '5px', fontSize: '11px', cursor: 'pointer' }}>Get test {toToken.symbol}</button>
      </div>

      {!poolExists ? (
        <div style={{ padding: '10px', background: '#ffe0b2', borderRadius: '6px', textAlign: 'center', fontSize: '12px' }}>
          No pool exists yet for {fromToken.symbol} ⇄ {toToken.symbol}.
          <br />
          <button onClick={handleCreatePool} disabled={isPending} style={{ marginTop: '8px', padding: '6px 14px', fontSize: '12px', cursor: 'pointer', background: '#ff9800', color: 'white', border: 'none', borderRadius: '4px' }}>
            Create this pool
          </button>
        </div>
      ) : (
        <>
          <input
            type="number"
            value={amountIn}
            onChange={(e) => setAmountIn(e.target.value)}
            placeholder={`Amount of ${fromToken.symbol}`}
            style={{ padding: '8px', fontSize: '14px', width: '100%', boxSizing: 'border-box', marginBottom: '6px' }}
          />

          {quotedOut !== undefined && amountIn && (
            <p style={{ fontSize: '12px', color: '#666', margin: '0 0 8px' }}>
              You'll receive ≈ {Number(formatUnits(quotedOut, 18)).toFixed(6)} {toToken.symbol}
            </p>
          )}

          <div style={{ display: 'flex', gap: '6px', marginBottom: '14px' }}>
            <button onClick={() => handleApprove(fromToken.address)} disabled={isPending} style={{ flex: 1, padding: '8px', fontSize: '12px', cursor: 'pointer' }}>
              Approve
            </button>
            <button onClick={handleSwap} disabled={isPending || !amountIn} style={{ flex: 1, padding: '8px', fontSize: '12px', cursor: 'pointer', background: '#ff9800', color: 'white', border: 'none', borderRadius: '4px' }}>
              {isPending ? 'Confirming...' : 'Swap'}
            </button>
          </div>

          <p style={{ margin: '0 0 6px', fontSize: '12px', fontWeight: 'bold', color: '#666' }}>Pool reserves</p>
          <p style={{ fontSize: '11px', color: '#888', margin: '0 0 10px' }}>
            {reserveFrom !== undefined ? Number(formatUnits(reserveFrom, 18)).toFixed(4) : '...'} {fromToken.symbol} / {reserveTo !== undefined ? Number(formatUnits(reserveTo, 18)).toFixed(4) : '...'} {toToken.symbol}
          </p>

          <p style={{ margin: '0 0 6px', fontSize: '12px', fontWeight: 'bold', color: '#666' }}>Add Liquidity</p>
          <input
            type="number"
            value={liqA}
            onChange={(e) => setLiqA(e.target.value)}
            placeholder={`Amount ${fromToken.symbol}`}
            style={{ padding: '6px', fontSize: '12px', width: '100%', boxSizing: 'border-box', marginBottom: '4px' }}
          />
          <input
            type="number"
            value={liqB}
            onChange={(e) => setLiqB(e.target.value)}
            placeholder={`Amount ${toToken.symbol}`}
            style={{ padding: '6px', fontSize: '12px', width: '100%', boxSizing: 'border-box', marginBottom: '6px' }}
          />
          <div style={{ display: 'flex', gap: '6px' }}>
            <button onClick={() => handleApprove(fromToken.address)} disabled={isPending} style={{ flex: 1, padding: '6px', fontSize: '11px', cursor: 'pointer' }}>
              Approve {fromToken.symbol}
            </button>
            <button onClick={() => handleApprove(toToken.address)} disabled={isPending} style={{ flex: 1, padding: '6px', fontSize: '11px', cursor: 'pointer' }}>
              Approve {toToken.symbol}
            </button>
          </div>
          <button onClick={handleAddLiquidity} disabled={isPending || !liqA || !liqB} style={{ width: '100%', marginTop: '6px', padding: '8px', fontSize: '12px', cursor: 'pointer', background: '#4caf50', color: 'white', border: 'none', borderRadius: '4px' }}>
            {isPending ? 'Confirming...' : 'Add Liquidity'}
          </button>
        </>
      )}
    </div>
  )
}

export default Swap
