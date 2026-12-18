require('dotenv').config()
const { ethers } = require('ethers')

const RPC_URL = 'https://data-seed-prebsc-1-s1.bnbchain.org:8545'
const ORACLE_ADDRESS = '0x32b0000C65439fefDA5B5c6DAF012969B468F585'
const ORACLE_ADDRESS_STAGING = '0x2C0b7f427E5FEA80d9d48F7E06b15cCFB6E58a45'
const MULTI_MOCK_ADDRESS = '0x27619Af5Ca02aA034a3F38148Dc77c1b4d95a781'
const MULTI_SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'CAKEUSDT', 'ADAUSDT']
const MULTI_MOCK_ABI = ['function setPrices(bytes32[] symbols, int256[] values) external']
const ENGINE_ADDRESS = '0xB416D5ca029A5eB2b7f6FcA29D65D3D96750Ba65'
const SYMBOL = 'BTCUSDT'
const INTERVAL_MS = 60000
let lastWritten = 0
let cycle = 0
const MARKET_COUNT = 1

const TRACKED_USERS = [
  '0x4C2D550639F7987C2313BbdDB2269D3405fD73b3',
]

const ORACLE_ABI = [
  'function setPrice(int256 _newPrice) external',
]

const ENGINE_ABI = [
  'function checkAndExecute(address user, uint256 marketId) external',
  'function checkAndExecuteLimitOrders(address user, uint256 marketId) external',
  'function positions(address, uint256) external view returns (uint256 collateral, uint256 size, uint256 entryPrice, int256 entryFunding, bool isLong, bool isOpen)',
]

const provider = new ethers.JsonRpcProvider(RPC_URL)
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider)
const oracle = new ethers.Contract(ORACLE_ADDRESS, ORACLE_ABI, wallet)
const oracleStaging = new ethers.Contract(ORACLE_ADDRESS_STAGING, ORACLE_ABI, wallet)
const multiMock = new ethers.Contract(MULTI_MOCK_ADDRESS, MULTI_MOCK_ABI, wallet)
async function updateMultiPrices() {
  try {
    const res = await fetch('https://api.binance.com/api/v3/ticker/price')
    const all = await res.json()
    const map = {}
    for (const t of all) { map[t.symbol] = t.price }
    const syms = []
    const vals = []
    for (const s of MULTI_SYMBOLS) {
      if (map[s]) {
        syms.push(ethers.encodeBytes32String(s))
        vals.push(BigInt(Math.round(parseFloat(map[s]) * 1e8)))
      }
    }
    if (syms.length === 0) return
    const tx = await multiMock.setPrices(syms, vals)
    await tx.wait()
    console.log('Multi prices updated:', MULTI_SYMBOLS.map((s) => s + '=' + map[s]).join(' '))
  } catch (e) {
    console.error('Multi oracle error:', e.message)
  }
}
const engine = new ethers.Contract(ENGINE_ADDRESS, ENGINE_ABI, wallet)

async function fetchBinancePrice() {
  const res = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${SYMBOL}`)
  const data = await res.json()
  return parseFloat(data.price)
}

async function updateOracle() {
  try {
    const price = await fetchBinancePrice()
    const scaledPrice = BigInt(Math.round(price * 1e8))
    console.log(new Date().toISOString(), '| Binance price:', price, '| Sending price tx...')
    cycle++
    const moved = lastWritten === 0 ? 1 : Math.abs(price - lastWritten) / lastWritten
    if (moved >= 0.0005 || cycle % 10 === 0) {
      const tx = await oracle.setPrice(scaledPrice)
      await tx.wait()
      lastWritten = price
      console.log('Price updated to', price)
      if (cycle % 10 === 0) {
        try {
          const txS = await oracleStaging.setPrice(scaledPrice)
          await txS.wait()
          console.log('Staging oracle updated to', price)
        } catch (e) {
          console.error('Staging oracle error:', e.message)
        }
      }
      await updateMultiPrices()
    } else {
      console.log('Price', price, '- no write, change too small')
    }

    let checkedOpen = 0
    for (const user of TRACKED_USERS) {
      for (let marketId = 0; marketId < MARKET_COUNT; marketId++) {
        try {
          const pos = await engine.positions(user, marketId)
          if (pos.isOpen) {
            checkedOpen++
            const tx2 = await engine.checkAndExecute(user, marketId)
            await tx2.wait()
          } else if (cycle % 5 === 0) {
            const tx3 = await engine.checkAndExecuteLimitOrders(user, marketId)
            await tx3.wait()
          }
        } catch (err) {
          console.error('checkAndExecute error for', user, 'market', marketId, ':', err.message)
        }
      }
    }
    console.log('Checked', TRACKED_USERS.length, 'tracked user(s),', checkedOpen, 'open position(s) processed.')
  } catch (err) {
    console.error('Error in update cycle:', err.message)
  }
}

console.log('Oracle bot started. Wallet address:', wallet.address)
console.log('Tracking', TRACKED_USERS.length, 'user address(es) for TP/SL execution.')
updateOracle()
setInterval(updateOracle, INTERVAL_MS)
