import React from 'react'
import { View } from 'react-native'

import { CheckoutItem } from '../types/checkout'
import { formatMoney } from '../utils/money'
import { BasketQuote, quoteLineFor } from '../utils/quote'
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
                    </React.Fragment>
                )
            })}
        </View>
    )
}
