export const USDT_ADDRESS = '0xfe6eA7B800cB33ef0666Dab416722796b8D51DAB'
export const ENGINE_ADDRESS = '0xB416D5ca029A5eB2b7f6FcA29D65D3D96750Ba65'
export const DEFAULT_MARKET_ID = 0
export const ERC20_ABI = [
  {
    name: 'balanceOf',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    name: 'decimals',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint8' }],
  },
  {
    name: 'mint',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [],
  },
]
export const ENGINE_ABI = [
  {
    name: 'addLiquidity',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'amount', type: 'uint256' }],
    outputs: [],
  },
  {
    name: 'totalLiquidity',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'marketCount',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'markets',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: '', type: 'uint256' }],
    outputs: [
      { name: 'oracle', type: 'address' },
      { name: 'active', type: 'bool' },
      { name: 'longOpenInterest', type: 'uint256' },
      { name: 'shortOpenInterest', type: 'uint256' },
      { name: 'cumulativeFundingRate', type: 'int256' },
      { name: 'lastFundingTime', type: 'uint256' },
    ],
  },
  {
    name: 'openPosition',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'marketId', type: 'uint256' },
      { name: 'collateral', type: 'uint256' },
      { name: 'leverage', type: 'uint256' },
      { name: 'isLong', type: 'bool' },
    ],
    outputs: [],
  },
  {
    name: 'closePosition',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'marketId', type: 'uint256' }],
    outputs: [],
  },
  {
    name: 'positions',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: '', type: 'address' },
      { name: '', type: 'uint256' },
    ],
    outputs: [
      { name: 'collateral', type: 'uint256' },
      { name: 'size', type: 'uint256' },
      { name: 'entryPrice', type: 'uint256' },
      { name: 'entryFunding', type: 'int256' },
      { name: 'isLong', type: 'bool' },
      { name: 'isOpen', type: 'bool' },
    ],
  },
  {
    name: 'setTakeProfits',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'marketId', type: 'uint256' },
      { name: 'prices', type: 'uint256[]' },
      { name: 'sizePercents', type: 'uint256[]' },
      { name: 'newStopLosses', type: 'uint256[]' },
    ],
    outputs: [],
  },
  {
    name: 'setStopLoss',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'marketId', type: 'uint256' },
      { name: 'price', type: 'uint256' },
    ],
    outputs: [],
  },
  {
    name: 'clearTpSl',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'marketId', type: 'uint256' }],
    outputs: [],
  },
  {
    name: 'getTakeProfits',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'user', type: 'address' },
      { name: 'marketId', type: 'uint256' },
    ],
    outputs: [
      {
        name: '',
        type: 'tuple[]',
        components: [
          { name: 'price', type: 'uint256' },
          { name: 'sizePercent', type: 'uint256' },
          { name: 'newStopLoss', type: 'uint256' },
          { name: 'triggered', type: 'bool' },
        ],
      },
    ],
  },
  {
    name: 'stopLossPrice',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: '', type: 'address' },
      { name: '', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'event',
    name: 'TakeProfitTriggered',
    inputs: [
      { name: 'user', type: 'address', indexed: true },
      { name: 'marketId', type: 'uint256', indexed: true },
      { name: 'index', type: 'uint256', indexed: false },
      { name: 'exitPrice', type: 'uint256', indexed: false },
      { name: 'sizeClosed', type: 'uint256', indexed: false },
      { name: 'payout', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'StopLossTriggered',
    inputs: [
      { name: 'user', type: 'address', indexed: true },
      { name: 'marketId', type: 'uint256', indexed: true },
      { name: 'exitPrice', type: 'uint256', indexed: false },
      { name: 'payout', type: 'uint256', indexed: false },
    ],
  },
  {
    name: 'placeLimitOrder',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'marketId', type: 'uint256' },
      { name: 'collateral', type: 'uint256' },
      { name: 'leverage', type: 'uint256' },
      { name: 'isLong', type: 'bool' },
      { name: 'triggerPrice', type: 'uint256' },
    ],
    outputs: [],
  },
  {
    name: 'cancelLimitOrder',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'marketId', type: 'uint256' },
      { name: 'index', type: 'uint256' },
    ],
    outputs: [],
  },
  {
    name: 'getLimitOrders',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'user', type: 'address' },
      { name: 'marketId', type: 'uint256' },
    ],
    outputs: [
      {
        name: '',
        type: 'tuple[]',
        components: [
          { name: 'collateral', type: 'uint256' },
          { name: 'leverage', type: 'uint256' },
          { name: 'isLong', type: 'bool' },
          { name: 'triggerPrice', type: 'uint256' },
          { name: 'active', type: 'bool' },
        ],
      },
    ],
  },
  {
    type: 'event',
    name: 'LimitOrderExecuted',
    inputs: [
      { name: 'user', type: 'address', indexed: true },
      { name: 'marketId', type: 'uint256', indexed: true },
      { name: 'index', type: 'uint256', indexed: false },
      { name: 'entryPrice', type: 'uint256', indexed: false },
    ],
  },
  {
    name: 'checkAndExecute',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'user', type: 'address' },
      { name: 'marketId', type: 'uint256' },
    ],
    outputs: [],
  },
]

export const TBTC_ADDRESS = '0x6A8Cb849afFdeE0b0FB4A4f17df16dd57e2Df75F'
export const SWAP_ADDRESS = '0x8a86B855D5C16f7162c8e1afC8B709F0d72f7526'

export const SWAP_ABI = [
  {
    name: 'addLiquidity',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'amountA', type: 'uint256' },
      { name: 'amountB', type: 'uint256' },
    ],
    outputs: [{ name: 'mintedShares', type: 'uint256' }],
  },
  {
    name: 'swap',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'amountIn', type: 'uint256' },
      { name: 'inputIsA', type: 'bool' },
      { name: 'minAmountOut', type: 'uint256' },
    ],
    outputs: [{ name: 'amountOut', type: 'uint256' }],
  },
  {
    name: 'getAmountOut',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'amountIn', type: 'uint256' },
      { name: 'inputIsA', type: 'bool' },
    ],
    outputs: [{ name: 'amountOut', type: 'uint256' }],
  },
  {
    name: 'tokenA',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    name: 'reserveA',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'reserveB',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
  },
]

export const TETH_ADDRESS = '0x7f6e1a319d09c9ff70d1d1fA4B23e95a56D77610'
export const FACTORY_ADDRESS = '0xE50CDF3c232dC79a048D70CdAF8444bD145595b4'

export const KNOWN_TOKENS = [
  { symbol: 'tUSDT', name: 'Test USDT', address: USDT_ADDRESS, decimals: 18, maxMint: '1000' },
  { symbol: 'tBTC', name: 'Test BTC', address: TBTC_ADDRESS, decimals: 18, maxMint: '1' },
  { symbol: 'tETH', name: 'Test ETH', address: TETH_ADDRESS, decimals: 18, maxMint: '10' },
  { symbol: 'tBNB', name: 'Test BNB', address: '0xfA574479758c260a7dd6e583660619D53e72fbb4', decimals: 18, maxMint: '5' },
  { symbol: 'tSOL', name: 'Test SOL', address: '0x44566444526B561eD3fae262b75BdA2319347874', decimals: 18, maxMint: '20' },
  { symbol: 'tXRP', name: 'Test XRP', address: '0x01E913c023a27DCe89977A2cCDfa86c26011d020', decimals: 18, maxMint: '500' },
  { symbol: 'tDOGE', name: 'Test DOGE', address: '0x584cC5a98466a0Ed2792540350A4Cd838Ab39823', decimals: 18, maxMint: '10000' },
  { symbol: 'tADA', name: 'Test ADA', address: '0x6bB72806A276F9eC603cc36263214821B2712400', decimals: 18, maxMint: '1000' },
]

export const FACTORY_ABI = [
  {
    name: 'createPool',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'tokenA', type: 'address' },
      { name: 'tokenB', type: 'address' },
    ],
    outputs: [{ name: 'pool', type: 'address' }],
  },
  {
    name: 'getPool',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: '', type: 'address' },
      { name: '', type: 'address' },
    ],
    outputs: [{ name: '', type: 'address' }],
  },
]
