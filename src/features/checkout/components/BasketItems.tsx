import React from 'react'
import { Text, View } from 'react-native'

import { CheckoutItem } from '../types/checkout'
import { formatMoney } from '../utils/money'
import { BasketQuote, hasAmount, quoteLineFor } from '../utils/quote'
import { Divider, OrderItemRow } from './CheckoutParts'

/**
 * Every drop in the basket, one row each, priced from the quote's own line (the
 * unit price in the market currency) once it is in.
 */
export function BasketItems({ items, basket }: { items: CheckoutItem[]; basket: BasketQuote | undefined }) {
    return (
        <View className="gap-[10px]">
            {items.map((item, i) => {
                const line = quoteLineFor(basket, item.productId, item.variantId ?? null)
                return (
                    <React.Fragment key={`${item.productId}|${item.variantId ?? ''}`}>
                        {i > 0 && <Divider />}
                        <OrderItemRow item={item} price={line && basket ? formatMoney(line.unitPrice, basket.currency) : undefined} />
                        {/* The server's per-line discount; `lineTotal` is already net of it. */}
                        {line && basket && hasAmount(line.discountAmount) && (
                            <Text className="font-syne-semibold text-[11px] text-[#16a34a]">
                                {`− ${formatMoney(line.discountAmount!, basket.currency)} discount · ${formatMoney(line.lineTotal, basket.currency)} for this item`}
                            </Text>
                        )}
                    </React.Fragment>
                )
            })}
        </View>
    )
}
