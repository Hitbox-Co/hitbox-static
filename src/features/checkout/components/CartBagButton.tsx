import { router } from 'expo-router'
import { ShoppingBag } from 'lucide-react-native'
import React from 'react'
import { Text, TouchableOpacity, View } from 'react-native'

import { useCart } from '../api/getCart'

/** Past this the pill reads "99+" so it never outgrows the icon. */
const MAX_SHOWN = 99

/**
 * The bag icon in a page header: opens the cart and wears a small count of what
 * is in it (Blinkit / Myntra style), so adding an item is visible without
 * leaving the screen.
 *
 * The number comes from `GET /cart` (`summary.itemCount`), the same query the
 * cart screen reads, so it is already up to date after `useAddToCart` /
 * `useRemoveCartItem` — both invalidate `cartKeys.all`. It is hidden at 0 and
 * while signed out (the query is disabled then and has no data).
 *
 * Today one row = one unit, so the row count is the unit count. When the cart
 * gets a quantity, this should switch to the sum of quantities.
 */
export function CartBagButton() {
    const { data } = useCart()
    const count = data?.summary.itemCount ?? 0
    const label = count > MAX_SHOWN ? `${MAX_SHOWN}+` : String(count)

    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={count > 0 ? `Open cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Open cart'}
            onPress={() => router.push('/cart' as never)}
            className="size-9 items-center justify-center"
        >
            <ShoppingBag size={21} color="#111827" />
            {count > 0 && (
                <View
                    pointerEvents="none"
                    className="absolute right-0 top-0 min-w-[16px] items-center justify-center rounded-full bg-[#2563eb] px-1"
                    style={{ height: 16 }}
                >
                    <Text className="font-syne-bold text-[10px] leading-[12px] text-white">{label}</Text>
                </View>
            )}
        </TouchableOpacity>
    )
}
