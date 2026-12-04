import { router } from 'expo-router'
import { Heart } from 'lucide-react-native'
import React from 'react'
import { TouchableOpacity } from 'react-native'

/**
 * The heart in a page header: opens the Wishlist screen. Sized like
 * `CartBagButton` so it can take the bag's corner (the cart shows it there).
 */
export function WishlistHeaderButton() {
    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open wishlist"
            onPress={() => router.push('/wishlist' as never)}
            className="size-9 items-center justify-center"
        >
            <Heart size={21} color="#111827" />
        </TouchableOpacity>
    )
}
