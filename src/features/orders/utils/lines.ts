import type { BuyerOrderDetail, BuyerOrderLine, BuyerOrderRefund, RefundBlockedReason } from '../types/order'

/** A line as the screens draw it: a real order line, or the whole of an order that has none. */
export interface OrderLineView {
    /** The order line id (`orderLineId` for POST /refunds); null for an order without line rows. */
    id: string | null
    product: BuyerOrderLine['product']
    variantLabel: string | null
    quantity: number
    /** One unit, tax included. */
    unitPrice: string
    /** unitPrice × quantity, tax included. */
    subtotal: string
    shippingAmount: string | null
    taxAmount: string | null
    taxRate: string | null
    /** Taken off this line by a coupon or offer at checkout; null when the server does not say. */
    discountAmount: string | null
    /** What was paid for the line: subtotal + shipping − discount. */
    lineTotal: string
    /** Money already given back on this line; null when the server does not say. */
    refundedAmount: string | null
    /** What a new refund on this line may ask for; null when the server does not say. */
    refundable: string | null
    canRequestRefund: boolean
    refundBlockedReason: RefundBlockedReason | null
}

/**
 * The order's lines. An order placed before multi-item orders (or read from an
 * older server) has no `lines`: its top-level product, quantity and amount are
 * the one line, and the order's own `actions` say whether it can be refunded.
 */
export function orderLinesOf(order: BuyerOrderDetail): OrderLineView[] {
    if (order.lines?.length) {
        return [...order.lines]
            .sort((a, b) => a.position - b.position)
            .map((l) => ({
                id: l.id,
                product: l.product,
                variantLabel: l.variantLabel,
                quantity: l.quantity,
                unitPrice: l.unitPrice,
                subtotal: l.subtotal,
                shippingAmount: l.shippingAmount,
                taxAmount: l.taxAmount,
                taxRate: l.taxRate,
                discountAmount: l.discountAmount ?? null,
                lineTotal: l.lineTotal,
                refundedAmount: l.refundedAmount,
                refundable: l.refundable,
                canRequestRefund: l.canRequestRefund,
                refundBlockedReason: l.refundBlockedReason,
            }))
    }
    return [
        {
            id: null,
            product: order.product,
            variantLabel: order.variantLabel,
            quantity: order.quantity,
            unitPrice: order.unitPrice,
            subtotal: order.amount,
            shippingAmount: null,
            taxAmount: null,
            taxRate: null,
            discountAmount: null,
            lineTotal: order.amount,
            refundedAmount: null,
            refundable: null,
            canRequestRefund: order.actions.canRequestRefund,
            refundBlockedReason: order.actions.refundBlockedReason,
        },
    ]
}

/** More than one line: refunds and returns are asked for per line (PAYMENTS_ORDER_LINE_REQUIRED). */
export const hasSeveralLines = (order: BuyerOrderDetail) => (order.lines?.length ?? 0) > 1

/** Units in the whole order: each is its own numbered piece with its own NFC tag. */
export function orderUnitCount(order: BuyerOrderDetail): number {
    return order.lines?.length ? order.lines.reduce((n, l) => n + l.quantity, 0) : order.quantity
}

/** The refunds of one line, newest first. With one line (or none), every refund of the order. */
export function refundsOfLine(order: BuyerOrderDetail, lineId: string | null): BuyerOrderRefund[] {
    if (!lineId || !hasSeveralLines(order)) return order.refunds
    return order.refunds.filter((r) => r.orderLineId === lineId)
}

/** What the card was charged for the whole order. */
export const orderTotal = (order: BuyerOrderDetail) => order.totals?.totalAmount ?? order.amount

/**
 * Money given back so far, when some but not all of it was refunded — the order
 * stays in its status (REFUNDED is only for a fully refunded order), so the
 * screens show this amount instead. Null when nothing (or everything) was refunded.
 */
export function partialRefundAmount(order: BuyerOrderDetail): string | null {
    if (order.status === 'REFUNDED') return null
    const refunded = Number(order.totals?.refundedAmount ?? 0)
    return refunded > 0 ? order.totals!.refundedAmount : null
}

/**
 * The amount to ask for when `quantity` of a line's units come back. All of them:
 * nothing (the server defaults to what is left on the line). Some: their price
 * (tax included, no shipping), never more than the line has left.
 */
export function refundAmountFor(line: OrderLineView, quantity: number): string | undefined {
    if (quantity >= line.quantity) return undefined
    const amount = Number(line.unitPrice) * quantity
    const left = line.refundable != null ? Number(line.refundable) : Infinity
    return Math.min(amount, left).toFixed(2)
}
