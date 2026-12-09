import React from 'react'
import { Text, View } from 'react-native'

import { NameOf } from '@/features/payments/api/errors'
import { CheckoutQuote, CheckoutQuoteLine, QuoteUnavailableReason } from '@/features/payments/types/payments'
import { formatMoney } from '../utils/money'
import { BasketQuote, discountLabel, hasAmount, normalizeQuote, offerNote } from '../utils/quote'
import { AmountRow, Divider, TotalRow } from './CheckoutParts'

const TAX_NAME: Record<string, string> = { GST: 'GST', SALES_TAX: 'sales tax', EXEMPT: 'tax' }

function reasonText(reason: QuoteUnavailableReason | null | undefined): string {
    switch (reason) {
        case 'SOLD_OUT':
            return 'Sold out — check back soon.'
        case 'NOT_OPEN_YET':
            return 'This drop is not open yet.'
        case 'CLOSED':
            return 'This drop has closed.'
        default:
            return 'This drop is not on sale right now.'
    }
}

/** A basket of more than one unit, or more than one drop. */
export const isBasketQuote = (b: BasketQuote) => b.lines.length > 1 || b.lines.some((l) => l.quantity > 1)

/** "“Cobalt Mind”: sold out" for a line that cannot be bought; null when it can. */
export function lineUnavailableText(line: CheckoutQuoteLine, nameOf?: NameOf): string | null {
    if (line.availability === 'IN_STOCK') return null
    const name = nameOf?.(line.productId)
    if (line.unavailableReason === 'SOLD_OUT' && line.quantity > 1) {
        return `${name ? `“${name}”: n` : 'N'}ot enough left for ${line.quantity}. Lower the quantity.`
    }
    const why = reasonText(line.unavailableReason)
    return name ? `“${name}”: ${why.charAt(0).toLowerCase()}${why.slice(1)}` : why
}

/**
 * Why Pay is disabled, in a sentence; null when everything can be bought. For a
 * basket it names each item that is holding it up.
 */
export function unavailableText(quote: CheckoutQuote, nameOf?: NameOf): string | null {
    const basket = normalizeQuote(quote)
    if (basket.availability === 'IN_STOCK') return null
    if (!isBasketQuote(basket)) return reasonText(quote.unavailableReason)
    return basket.lines.map((l) => lineUnavailableText(l, nameOf)).filter(Boolean).join('\n') || reasonText(null)
}

/**
 * The server's price breakdown. Prices are tax-inclusive: the total is the sticker
 * price and exactly what the card is charged, so tax is shown as "included".
 * Shipping is added on top and is not taxed.
 *
 * One unit of one drop renders exactly as it always has. A basket lists each line
 * (name × quantity, its tax-inclusive amount, its shipping) and then the totals.
 *
 * A discount (coupon or automatic offer) is the server's: `totals.discountAmount`
 * is shown as one "Discount" row, only when it is not "0.00", and each line shows
 * its own `discountAmount`. A discounted single item uses the totals layout, so
 * every figure shown comes straight from the quote.
 */
export function QuoteSummary({ quote, nameOf }: { quote: CheckoutQuote; nameOf?: NameOf }) {
    const money = (v: string) => formatMoney(v, quote.currency)
    const basket = normalizeQuote(quote)
    const blocked = unavailableText(quote, nameOf)

    if (!isBasketQuote(basket) && !hasAmount(basket.totals.discountAmount)) {
        const hasTax = quote.taxType != null && Number(quote.taxAmount) > 0
        return (
            <View className="gap-[10px]">
                <AmountRow label="Price before tax" value={money(quote.subtotal)} />
                {hasTax && (
                    <AmountRow
                        label={`Includes ${TAX_NAME[quote.taxType!] ?? 'tax'} · ${Number(quote.taxRate)}%`}
                        value={money(quote.taxAmount)}
                    />
                )}
                {Number(quote.shippingAmount) > 0 && <AmountRow label="Delivery" value={money(quote.shippingAmount)} />}
                <Divider />
                <TotalRow label={`Total · ${quote.currency}`} value={money(quote.totalAmount)} />
                {blocked && <Text className="font-syne-semibold text-[11px] text-[#dc2626]">{blocked}</Text>}
            </View>
        )
    }

    const { totals } = basket
    const unitCount = basket.lines.reduce((n, l) => n + l.quantity, 0)
    return (
        <View className="gap-[10px]">
            {basket.lines.map((line, i) => (
                <QuoteLineRow key={`${line.productId}|${line.variantId ?? ''}|${i}`} line={line} name={nameOf?.(line.productId)} money={money} />
            ))}
            <Divider />
            <AmountRow label={`Items · ${unitCount} (tax included)`} value={money(totals.subtotal)} />
            {Number(totals.taxAmount) > 0 && <AmountRow label="Includes tax" value={money(totals.taxAmount)} />}
            {Number(totals.shippingAmount) > 0 && <AmountRow label="Delivery" value={money(totals.shippingAmount)} />}
            {hasAmount(totals.discountAmount) && (
                <AmountRow
                    label={discountLabel(basket.discount)}
                    value={`− ${money(totals.discountAmount)}`}
                    note={offerNote(basket.discount)}
                />
            )}
            <Divider />
            <TotalRow label={`Total · ${quote.currency}`} value={money(totals.totalAmount)} />
            {blocked && <Text className="font-syne-semibold text-[11px] leading-[16px] text-[#dc2626]">{blocked}</Text>}
        </View>
    )
}

/** One basket line: "Cobalt Mind × 2   ₹2,240.00", then its tax and shipping. */
export function QuoteLineRow({
    line,
    name,
    money,
}: {
    line: CheckoutQuoteLine
    name: string | undefined
    money: (v: string) => string
}) {
    const hasTax = line.taxType != null && Number(line.taxAmount) > 0
    const notes = [
        line.quantity > 1 ? `${money(line.unitPrice)} each` : null,
        hasTax ? `incl. ${TAX_NAME[line.taxType!] ?? 'tax'} ${Number(line.taxRate)}% · ${money(line.taxAmount)}` : null,
        Number(line.shippingAmount) > 0 ? `+ ${money(line.shippingAmount)} delivery` : null,
        hasAmount(line.discountAmount) ? `− ${money(line.discountAmount!)} discount` : null,
    ].filter(Boolean)
    return (
        <View className="gap-[2px]">
            <View className="flex-row items-start justify-between gap-3">
                <Text numberOfLines={2} className={`flex-1 font-syne text-xs ${line.availability === 'IN_STOCK' ? 'text-[#111827]' : 'text-[#dc2626]'}`}>
                    {`${name ?? 'Item'} × ${line.quantity}`}
                </Text>
                <Text className="font-syne-medium text-xs text-[#111827]">{money(line.lineSubtotal)}</Text>
            </View>
            {notes.length > 0 && <Text className="font-syne text-[10px] text-[#6b7280]">{notes.join(' · ')}</Text>}
        </View>
    )
}
