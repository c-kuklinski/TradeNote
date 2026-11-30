export const DEFAULT_TICK_SIZE = 0.25

export function getFuturesContract(trade, futureContracts) {
    if (!trade || !Array.isArray(futureContracts)) return null

    const candidates = [trade.symbol, trade.symbolOriginal]
    for (const candidate of candidates) {
        if (!candidate) continue
        const symbol = String(candidate).toUpperCase().trim()
        const matches = futureContracts
            .filter(contract => symbol === contract.symbol || symbol.startsWith(contract.symbol))
            .sort((a, b) => b.symbol.length - a.symbol.length)
        if (matches.length > 0) return matches[0]
    }
    return null
}

export function getTradeExecutions(trade, executions) {
    if (!trade || !Array.isArray(trade.executions) || trade.executions.length === 0) return []
    if (typeof trade.executions[0] === 'object' && trade.executions[0] !== null) return trade.executions

    const dateKey = trade.td || trade.dateUnix || trade.date
    const dateExecutions = executions?.[dateKey]
    if (!Array.isArray(dateExecutions)) return []
    return dateExecutions.filter(exec => trade.executions.includes(exec.id))
}

export function getTradeTicks(trade, executions, futureContracts) {
    if (!trade) return null

    const contract = getFuturesContract(trade, futureContracts)
    const tickSize = Number(contract?.tick)
    const tick = Number.isFinite(tickSize) && tickSize > 0 ? tickSize : DEFAULT_TICK_SIZE

    const tradeExecutions = getTradeExecutions(trade, executions)
    let entryTotal = 0
    let entryQty = 0
    let exitTotal = 0
    let exitQty = 0

    tradeExecutions.forEach(exec => {
        const qty = Number(exec.quantity || exec.qty || 0)
        const price = Number(exec.price)
        if (!qty || !Number.isFinite(price)) return

        const side = String(exec.side || '').toUpperCase()
        const isEntry = trade.strategy === 'long'
            ? side === 'B' || side === 'BOT'
            : side === 'S' || side === 'SS' || side === 'SLD'

        if (isEntry) {
            entryTotal += price * qty
            entryQty += qty
        } else {
            exitTotal += price * qty
            exitQty += qty
        }
    })

    const avgEntry = entryQty > 0 ? entryTotal / entryQty : Number(trade.entryPrice)
    const avgExit = exitQty > 0 ? exitTotal / exitQty : Number(trade.exitPrice)
    if (!Number.isFinite(avgEntry) || !Number.isFinite(avgExit)) return null

    const difference = trade.strategy === 'short'
        ? avgEntry - avgExit
        : avgExit - avgEntry

    return difference / tick
}

export function getAverageTicks(trades, executions, futureContracts) {
    if (!Array.isArray(trades) || trades.length === 0) return null
    const values = trades
        .map(trade => getTradeTicks(trade, executions, futureContracts))
        .filter(ticks => Number.isFinite(ticks))
    if (values.length === 0) return null
    return values.reduce((sum, ticks) => sum + ticks, 0) / values.length
}

export function getSumTicks(trades, executions, futureContracts) {
    if (!Array.isArray(trades) || trades.length === 0) return null
    const values = trades
        .map(trade => getTradeTicks(trade, executions, futureContracts))
        .filter(ticks => Number.isFinite(ticks))
    if (values.length === 0) return null
    return values.reduce((sum, ticks) => sum + ticks, 0)
}

export function formatTicks(ticks) {
    if (!Number.isFinite(ticks)) return '–'
    const rounded = Math.round(ticks * 100) / 100
    return `${rounded > 0 ? '+' : ''}${rounded.toFixed(rounded % 1 === 0 ? 0 : 2)} ticks`
}
