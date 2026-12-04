/**
 * Types for the Payments module — mirrors `payments-api.md`. Money is a decimal
 * **string**. The app never decides an order is paid: Stripe tells the server,
 * the server moves the order to PAID, and the app polls `GET /orders/:orderId`.
 */

/** One line of a basket: a drop, optionally a variant, and how many units (1 to 5). */
export interface BasketLine {
    productId: string
    /** Null for a drop without variants. */
    variantId: string | null
    quantity: number
}

/** A basket line as `POST /checkout` and `/checkout/quote` take it (`items[]`). */
export interface BasketItemInput {
    productId: string
    /** Omitted for a drop without variants. */
    variantId?: string
    quantity: number
}

/**
 * What is being bought: EITHER `items` (1 to 10 lines) OR the single-product shape
 * every older build sends, never both. `buildBasketFields` picks: one line of one
 * unit keeps the old body, anything else is `items`.
 */
export type BasketFields =
    | { productId: string; variantId?: string; items?: never }
    | { items: BasketItemInput[]; productId?: never; variantId?: never }

export type CheckoutInput = BasketFields & {
    /** Needed when the drop is priced in more than one market. */
    marketId?: string
    termsAccepted: true
    shippingAddressId?: string
    billingAddressId?: string
}

export interface Market {
    id: string
    /** USD | INR | GBP */
    currency: string
    countryCodes: string[]
}

export type CheckoutQuoteInput = BasketFields & {
    marketId?: string
    shippingAddressId?: string
    billingAddressId?: string
}

export type QuoteUnavailableReason = 'NOT_PUBLISHED' | 'NOT_OPEN_YET' | 'CLOSED' | 'SOLD_OUT'

export type QuoteAvailability = 'IN_STOCK' | 'SOLD_OUT' | 'NOT_ON_SALE'

/** One priced line of a quote (`lines[]`). Prices are tax-inclusive. */
export interface CheckoutQuoteLine {
    productId: string
    variantId: string | null
    quantity: number
    /** One unit, tax included. */
    unitPrice: string
    /** unitPrice × quantity, tax included. */
    lineSubtotal: string
    taxType: 'GST' | 'SALES_TAX' | 'EXEMPT' | null
    taxRate: string
    /** The tax inside lineSubtotal. */
    taxAmount: string
    /** On top of the price, untaxed. */
    shippingAmount: string
    /** lineSubtotal + shippingAmount. */
    lineTotal: string
    availability: QuoteAvailability
    unavailableReason: QuoteUnavailableReason | null
}

/** The whole basket: what the single PaymentIntent charges. */
export interface CheckoutQuoteTotals {
    /** Sum of the lines' tax-inclusive prices. */
    subtotal: string
    /** Tax contained in the subtotal. */
    taxAmount: string
    shippingAmount: string
    discountAmount: string
    /** subtotal + shipping − discount: the card is charged this. */
    totalAmount: string
}

/**
 * The price before paying. Money and rates are strings; prices are tax-inclusive.
 * The top-level price fields describe the FIRST line (one unit), as they always did;
 * the basket is `lines` and `totals` (absent from servers older than multi-item
 * orders — read it through `normalizeQuote`).
 */
export interface CheckoutQuote {
    productId: string
    variantId: string | null
    /** Send it back to /checkout. */
    marketId: string
    currency: string
    unitPrice: string
    /** The price without tax. */
    subtotal: string
    taxType: 'GST' | 'SALES_TAX' | 'EXEMPT' | null
    taxRate: string
    /** The part of the price that is tax. */
    taxAmount: string
    shippingAmount: string
    /** Exactly what the card is charged. */
    totalAmount: string
    availability: 'IN_STOCK' | 'SOLD_OUT' | 'NOT_ON_SALE'
    unavailableReason: QuoteUnavailableReason | null
    /** true: POST /checkout refuses without a billing address. */
    billingAddressRequired: boolean
    lines?: CheckoutQuoteLine[]
    totals?: CheckoutQuoteTotals
}

/** The result of checkout and resume. */
export interface CheckoutView {
    orderId: string
    paymentTransactionId: string
    skuId: string
    reservationId: string
    /** Pay before this; drives the countdown. */
    reservationExpiresAt: string
    amount: string
    currency: string
    gateway: 'STRIPE'
    status: 'INITIATED' | 'PENDING'
    /** Lines in the order (multi-item servers). `amount` is always the order's grand total. */
    lineCount?: number
    /** Every unit held for the order; `skuId` / `reservationId` above are the first. */
    holds?: { reservationId: string; skuId: string; orderLineId: string | null }[]
    /** Stripe PaymentIntent client secret — ONE per order, whatever the line count; null without a Stripe adapter. */
    clientToken: string | null
    gatewayRef: string | null
}

export type RefundReasonCode =
    | 'DEFECTIVE_ITEM'
    | 'DEFECTIVE_TAG'
    | 'NOT_AS_DESCRIBED'
    | 'NOT_DELIVERED'
    | 'DUPLICATE_CHARGE'
    | 'BUYER_CHANGED_MIND'
    | 'FRAUDULENT_CHARGE'
    | 'OTHER'

export interface RefundInput {
    orderId: string
    /** The order line to refund: required when the order has several lines (PAYMENTS_ORDER_LINE_REQUIRED). */
    orderLineId?: string
    /** Units coming back (1–5, at most the line's quantity). Omit for all of them. */
    quantity?: number
    reasonCode: RefundReasonCode
    /** 1–1000 chars; at least 20 on a return. */
    reason: string
    /** Decimal string; defaults to what is left on the line. */
    amount?: string
    /** true (default) for a delivered item; false to cancel a paid order that has not shipped. */
    physicalReturnRequired?: boolean
    /** 1–8 on a return. */
    evidenceAssetIds?: string[]
}

export interface RefundEvidence {
    assetId: string
    position: number
    fileName: string | null
    mimeType: string
    sizeBytes: number
    /** Signed GET url (5 min); null → show a placeholder. */
    url: string | null
    expiresIn: number
    attachedAt: string
}

export interface RefundView {
    id: string
    orderId: string
    /** The line it is for; null only on a refund older than order lines. */
    orderLineId?: string | null
    /** Units it takes back; null = decided by the rules. */
    quantity?: number | null
    reason: string
    reasonCode: RefundReasonCode
    status: 'REQUESTED' | 'AWAITING_RETURN' | 'APPROVED' | 'PROCESSED' | 'REJECTED'
    amount: string
    currency: string
    physicalReturnRequired: boolean
    physicalReturnConfirmedAt: string | null
    rejectionReason: string | null
    /** FAILED / CANCELED on a PROCESSED refund: the buyer did NOT get the money. */
    gatewayStatus: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED' | null
    gatewayFailureReason: string | null
    processedAt: string | null
    createdAt: string
    evidenceCount: number
    evidence: RefundEvidence[]
}

export type EvidenceMimeType = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/heic' | 'image/heif'

export interface ReturnEvidenceUploadInput {
    orderId: string
    fileName: string
    mimeType: EvidenceMimeType
    /** The exact file size in bytes; max 15 MB. */
    sizeBytes: number
}

export interface ReturnEvidenceUploadView {
    assetId: string
    uploadUrl: string
    expiresIn: number
    /** Send exactly these headers on the PUT. */
    requiredHeaders: Record<string, string>
}
