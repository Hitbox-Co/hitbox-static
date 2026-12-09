import { useAuth } from '@clerk/clerk-expo'
import { router, useLocalSearchParams } from 'expo-router'
import { Check, Minus, Plus, ShoppingBag } from 'lucide-react-native'
import React, { useState } from 'react'
import { ActivityIndicator, Alert, Image, Text, TouchableOpacity, View } from 'react-native'

import SignInPopup from '@/components/auth/SignInPopup'
import { describeApiError } from '@/lib/api-errors'
import { formatRewardPoints } from '@/features/products/utils/format'
import { useMarketState } from '@/features/market/store/marketStore'
import { useClearCart, useRemoveCartItem, useUpdateCartQuantity } from '../api/cartMutations'
import { cartErrorMessage, unavailableLabel } from '../api/cartErrors'
import { useCart } from '../api/getCart'
import {
    AmountRow,
    CheckoutShell,
    Divider,
    GroupedCard,
    PageIntro,
    PrimaryAction,
    RarityChip,
    RewardsBox,
    SecondaryLink,
    SectionHeading,
    TotalRow,
} from '../components/CheckoutParts'
import { WishlistHeaderButton } from '@/features/wishlist/components/WishlistHeaderButton'
import { useCartBrandGroups } from '../hooks/useCartBrandGroups'
import { cartQuoteInput, CartQuoteContext, useCartGroupQuote, useCartQuoteContext } from '../hooks/useCartQuote'
import { CouponBox } from '../components/CouponBox'
import { useCartCoupon } from '@/features/payments/api/coupons'
import { couponErrorMessage } from '@/features/payments/api/couponErrors'
import { CheckoutQuoteInput } from '@/features/payments/types/payments'
import { CheckoutLine } from '../store/checkoutStore'
import { checkoutActions, useCheckoutState } from '../store/checkoutStore'
import { CartItemView } from '../types/checkout'
import PriceText from '@/features/market/components/PriceText'
import { usePriceView } from '@/features/market/hooks/usePriceView'
import { BrandGroup, MAX_LINE_QUANTITY, MAX_ORDER_LINES, isMultiItem } from '../utils/basket'
import { checkoutLinesOf, groupLabel, isCheckoutable, rowQuantity, rowsSubtotals } from '../utils/cart'
import { formatMoney } from '../utils/money'
import { discountLabel, hasAmount, offerNote } from '../utils/quote'

const subtotalText = (subtotals: { currency: string; amount: string }[]) =>
    subtotals.length ? subtotals.map((s) => formatMoney(s.amount, s.currency)).join(' + ') : '—'

/**
 * 01 · Your cart (Figma), on the Cart API (`GET/PATCH/DELETE /cart`).
 *
 * The cart is a list of drops the buyer means to buy, each row with a quantity
 * (1–5) and a live price (nothing is stored or held). One order may hold one
 * brand only, so the rows are grouped by brand and each group is checked out as
 * one order: one quote, one payment, one invoice. While the server has
 * multi-item checkout switched off, a row can still be bought on its own.
 */
export default function CartScreen() {
    // Set by Add to Cart, so the "added" note only shows right after adding.
    const { added, name } = useLocalSearchParams<{ added?: string; name?: string }>()
    const { isLoaded, isSignedIn } = useAuth()
    const [askSignIn, setAskSignIn] = useState(false)

    const cart = useCart()
    const removeItem = useRemoveCartItem()
    const clearCart = useClearCart()
    const updateQuantity = useUpdateCartQuantity()
    const { marketId: selectedMarketId } = useMarketState()
    const { multiItemOff } = useCheckoutState()
    const brands = useCartBrandGroups(cart.data?.items ?? [])
    // The code remembered on the cart. Only a code the server still calls valid is sent with quotes.
    const cartCoupon = useCartCoupon()
    const quoteCtx = useCartQuoteContext()
    const activeCode = cartCoupon.data?.valid ? cartCoupon.data.code : null

    // Signed out: the cart belongs to an account.
    if (isLoaded && !isSignedIn) {
        return (
            <CheckoutShell showBag={false} headerRight={<WishlistHeaderButton />}>
                <PageIntro title="Your cart" subtitle="Sign in to see what you've added." />
                <View className="mt-10 items-center gap-3 px-6">
                    <ShoppingBag size={36} color="#9ca3af" />
                    <TouchableOpacity
                        accessibilityRole="button"
                        onPress={() => setAskSignIn(true)}
                        className="rounded-[30px] bg-[#111827] px-6 py-3"
                    >
                        <Text className="font-syne-bold text-[13px] text-white">Sign in</Text>
                    </TouchableOpacity>
                </View>
                <SignInPopup
                    open={askSignIn}
                    onOpenChange={setAskSignIn}
                    title="Sign in to see your cart"
                    description="Your cart is saved to your HitBox account."
                />
            </CheckoutShell>
        )
    }

    if (cart.isLoading || !isLoaded) {
        return (
            <CheckoutShell showBag={false} headerRight={<WishlistHeaderButton />}>
                <PageIntro title="Your cart" />
                <View className="mt-24 items-center">
                    <ActivityIndicator size="large" color="#2563eb" />
                </View>
            </CheckoutShell>
        )
    }

    if (cart.isError || !cart.data) {
        return (
            <CheckoutShell showBag={false} headerRight={<WishlistHeaderButton />}>
                <PageIntro title="Your cart" />
                <View className="mt-16 items-center gap-3 px-6">
                    <Text className="text-center font-syne text-sm leading-5 text-[#6b7280]">
                        {cart.error ? describeApiError(cart.error, "Couldn't load your cart.") : "Couldn't load your cart."}
                    </Text>
                    <TouchableOpacity onPress={() => cart.refetch()} className="rounded-[30px] bg-[#111827] px-5 py-2">
                        <Text className="font-syne-bold text-[13px] text-white">Retry</Text>
                    </TouchableOpacity>
                </View>
            </CheckoutShell>
        )
    }

    const { items, summary } = cart.data

    if (items.length === 0) {
        return (
            <CheckoutShell showBag={false} headerRight={<WishlistHeaderButton />}>
                <PageIntro title="Your cart" subtitle="One more piece of your universe." />
                <View className="mt-16 items-center gap-3 px-6">
                    <ShoppingBag size={36} color="#9ca3af" />
                    <Text className="text-center font-syne text-sm text-[#6b7280]">Your cart is empty.</Text>
                    <TouchableOpacity
                        onPress={() => router.replace('/(tabs)/discover' as never)}
                        className="rounded-[30px] bg-[#111827] px-5 py-2"
                    >
                        <Text className="font-syne-bold text-[13px] text-white">Browse drops</Text>
                    </TouchableOpacity>
                </View>
            </CheckoutShell>
        )
    }

    const onRemove = (item: CartItemView) =>
        removeItem.mutate(item.id, {
            onError: (err) => Alert.alert('Could not remove', cartErrorMessage(err)),
        })

    const onQuantity = (item: CartItemView, quantity: number) =>
        updateQuantity.mutate(
            { itemId: item.id, quantity },
            { onError: (err) => Alert.alert('Could not change the quantity', cartErrorMessage(err)) },
        )

    const onClear = () =>
        Alert.alert('Empty your cart?', 'This removes every item.', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Empty cart',
                style: 'destructive',
                onPress: () =>
                    clearCart.mutate(undefined, {
                        onError: (err) => Alert.alert('Could not empty the cart', cartErrorMessage(err)),
                    }),
            },
        ])

    /** One brand's checkoutable rows become one order, with the code when the server accepted it for this order. */
    const onCheckoutGroup = (group: BrandGroup<CartItemView>, couponCode: string | null) => {
        checkoutActions.startWithLines(checkoutLinesOf(group.rows, selectedMarketId), couponCode)
        router.push('/checkout/delivery' as never)
    }

    /** One unit of one drop on its own — the single-item checkout every server accepts. */
    const onBuyOne = (item: CartItemView) => {
        // The code goes along; Delivery's quote checks it for this one item and says so if it does not apply.
        checkoutActions.startWith(item.productId, item.variant?.label ?? null, item.variant?.id ?? null, activeCode)
        router.push('/checkout/delivery' as never)
    }

    const unitCount = items.reduce((n, r) => n + rowQuantity(r), 0)
    // One line per currency: two appear when some rows are priced in another market.
    const subtotalLabel = `Subtotal · ${summary.purchasableCount} item${summary.purchasableCount === 1 ? '' : 's'}`

    const pendingPoints = items.reduce(
        (sum, item) => sum + (item.product?.isPurchasable ? (item.product.rewardPoints ?? 0) * rowQuantity(item) : 0),
        0,
    )
    const points = pendingPoints > 0 ? formatRewardPoints(pendingPoints) : null
    const severalOrders = brands.groups.length > 1
    // The baskets a code is checked against on Apply: every order that can be checked out now.
    const couponBaskets = brands.groups
        .map((g) => checkoutLinesOf(g.rows, selectedMarketId))
        .filter((l) => l.length > 0 && l.length <= MAX_ORDER_LINES && !(multiItemOff && isMultiItem(l)))
        .map((l) => cartQuoteInput(l, quoteCtx, null))
        .filter((i): i is CheckoutQuoteInput => i != null)

    return (
        <CheckoutShell
            showBag={false}
            headerRight={<WishlistHeaderButton />}
            footer={
                <>
                    <View className="w-full">
                        <TotalRow label="Subtotal" value={subtotalText(summary.subtotals)} />
                    </View>
                    <Text className="w-full font-syne text-[10px] leading-[14px] text-[#6b7280]">
                        {severalOrders
                            ? 'Items from different brands are paid for as separate orders — use Checkout on each.'
                            : 'Everything you can buy here is paid for in one order.'}
                    </Text>
                    <SecondaryLink label="Continue shopping" onPress={() => router.replace('/(tabs)/discover' as never)} />
                </>
            }
        >
            <PageIntro title="Your cart" subtitle="One more piece of your universe." />

            {added === '1' && (
                <View className="flex-row items-center gap-2 rounded bg-[#eff6ff] p-3">
                    <Check size={16} color="#2563eb" />
                    <Text className="flex-1 font-syne-semibold text-xs leading-[17px] text-[#2563eb]">
                        {name ? `${name} added to your cart` : 'Added to your cart'}
                    </Text>
                </View>
            )}

            {multiItemOff && (
                <View className="rounded border border-[#fcd34d] bg-[#fffaed] p-3">
                    <Text className="font-syne-semibold text-[11px] leading-[16px] text-[#d97706]">
                        {"Paying for several items in one order isn't switched on yet. Use “Buy just this” to buy one item at a time."}
                    </Text>
                </View>
            )}

            <View className="gap-[18px]">
                <SectionHeading
                    title={items.length === 1 ? 'Your drop' : `Your drops · ${unitCount} items`}
                    action={items.length > 1 ? 'Empty cart' : undefined}
                    onAction={onClear}
                />
                {brands.groups.map((group, gi) => {
                    const lines = checkoutLinesOf(group.rows, selectedMarketId)
                    const multi = isMultiItem(lines)
                    const blockedByServer = multiItemOff && multi
                    const tooMany = lines.length > MAX_ORDER_LINES
                    const groupUnits = lines.reduce((n, l) => n + l.quantity, 0)
                    const label = groupLabel(group.rows)
                    const leftOut = group.rows.length - lines.length
                    return (
                        <View key={group.key} className="gap-[14px]">
                            {severalOrders && (
                                <Text className="font-syne-bold text-[13px] text-[#111827]">
                                    {`Order ${gi + 1}${label ? ` · ${label}` : ''}`}
                                </Text>
                            )}
                            {group.rows.map((item) => (
                                <CartRow
                                    key={item.id}
                                    item={item}
                                    removing={removeItem.isPending && removeItem.variables === item.id}
                                    updating={updateQuantity.isPending && updateQuantity.variables?.itemId === item.id}
                                    onRemove={() => onRemove(item)}
                                    onQuantity={(q) => onQuantity(item, q)}
                                    // Buying one unit on its own works on every server: offered whenever this group is a basket.
                                    onBuyOne={multi ? () => onBuyOne(item) : undefined}
                                />
                            ))}
                            {leftOut > 0 && lines.length > 0 && (
                                <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">
                                    {`${leftOut === 1 ? "1 item can't" : `${leftOut} items can't`} be bought right now and stays in your cart.`}
                                </Text>
                            )}
                            {lines.length > 0 && (
                                <GroupCheckout
                                    lines={lines}
                                    quoteCtx={quoteCtx}
                                    // A basket the server will refuse anyway is not quoted.
                                    couponCode={activeCode}
                                    quotable={!blockedByServer && !tooMany}
                                    itemsLabel={`${severalOrders ? 'This order' : 'Items'} · ${groupUnits} item${groupUnits === 1 ? '' : 's'}`}
                                    fallbackSubtotal={subtotalText(rowsSubtotals(group.rows.filter((r) => isCheckoutable(r, selectedMarketId))))}
                                    tooMany={tooMany}
                                    checkoutLabel={brands.loading ? 'Checking items…' : multi ? `Checkout ${groupUnits} items` : 'Checkout'}
                                    checkoutDisabled={brands.loading || blockedByServer || tooMany}
                                    onCheckout={(code) => onCheckoutGroup(group, code)}
                                />
                            )}
                        </View>
                    )
                })}
            </View>

            <CouponBox baskets={couponBaskets} />

            <GroupedCard>
                <SectionHeading title="Order summary" />
                {summary.subtotals.length ? (
                    summary.subtotals.map((s, i) => (
                        <AmountRow
                            key={s.currency}
                            label={i === 0 ? subtotalLabel : `And in ${s.currency}`}
                            value={formatMoney(s.amount, s.currency)}
                        />
                    ))
                ) : (
                    <AmountRow label={subtotalLabel} value="—" />
                )}
                {summary.subtotals.length > 1 && (
                    <Text className="font-syne text-[11px] leading-[16px] text-[#d97706]">
                        Some drops are not sold in your market, so they are priced in another currency.
                    </Text>
                )}
                <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">
                    Prices include tax. Delivery is added at checkout. Prices are the current ones and can change.
                </Text>
            </GroupedCard>

            {points && <RewardsBox title={`${points} pending with these purchases`} caption="Awarded after successful payment." />}
        </CheckoutShell>
    )
}

/**
 * The bottom of one brand's order: the server's price for it (with the cart's
 * code), and its Checkout button. Every figure is the quote's string; nothing is
 * worked out here. Until the quote is in, the cart's own subtotal is shown.
 */
function GroupCheckout({
    lines,
    quoteCtx,
    couponCode,
    quotable,
    itemsLabel,
    fallbackSubtotal,
    tooMany,
    checkoutLabel,
    checkoutDisabled,
    onCheckout,
}: {
    lines: CheckoutLine[]
    quoteCtx: CartQuoteContext
    couponCode: string | null
    quotable: boolean
    itemsLabel: string
    fallbackSubtotal: string
    tooMany: boolean
    checkoutLabel: string
    checkoutDisabled: boolean
    onCheckout: (couponCode: string | null) => void
}) {
    const priced = useCartGroupQuote(quotable ? lines : [], quoteCtx, couponCode)
    const basket = priced.basket
    // Read with `?.`: the React Compiler reads a closure's dependencies up front, so
    // `basket!.currency` inside the arrow ran before the quote had loaded and crashed.
    const currency = basket?.currency ?? ''
    const money = (v: string) => formatMoney(v, currency)
    return (
        <View className="gap-2">
            <AmountRow label={`${itemsLabel} (tax included)`} value={basket ? money(basket.totals.subtotal) : fallbackSubtotal} />
            {basket && (
                <>
                    {hasAmount(basket.totals.discountAmount) && (
                        <AmountRow
                            label={discountLabel(basket.discount)}
                            value={`− ${money(basket.totals.discountAmount)}`}
                            note={offerNote(basket.discount)}
                        />
                    )}
                    {hasAmount(basket.totals.shippingAmount) && <AmountRow label="Delivery" value={money(basket.totals.shippingAmount)} />}
                    {hasAmount(basket.totals.taxAmount) && <AmountRow label="Includes tax" value={money(basket.totals.taxAmount)} />}
                    <AmountRow label={`Total · ${basket.currency}`} value={money(basket.totals.totalAmount)} />
                </>
            )}
            {priced.loading && !basket && <ActivityIndicator size="small" color="#2563eb" />}
            {priced.codeRejected && couponCode && (
                <Text className="font-syne-semibold text-[11px] leading-[16px] text-[#d97706]">
                    {`Code ${couponCode} doesn't apply to this order: ${couponErrorMessage(priced.codeError)} It won't be used here.`}
                </Text>
            )}
            {tooMany && (
                <Text className="font-syne text-[11px] leading-[16px] text-[#d97706]">
                    {`One order can hold up to ${MAX_ORDER_LINES} different drops. Remove some to check out.`}
                </Text>
            )}
            <PrimaryAction animated label={checkoutLabel} onPress={() => onCheckout(priced.appliedCode)} disabled={checkoutDisabled} />
        </View>
    )
}

/** One cart row: the drop, its variant, live price, state and quantity. */
function CartRow({
    item,
    removing,
    updating,
    onRemove,
    onQuantity,
    onBuyOne,
}: {
    item: CartItemView
    removing: boolean
    updating: boolean
    onRemove: () => void
    onQuantity: (quantity: number) => void
    /** Set when the row sits in a multi-item basket: buy one unit of it alone. */
    onBuyOne?: () => void
}) {
    const product = item.product
    // Not sold in the selected market (the server fell back to another market's price): not checkable.
    const soldHere = usePriceView(product?.price).soldHere
    const outOfRegion = product?.unavailableReason === 'NOT_AVAILABLE_IN_REGION'
    const quantity = rowQuantity(item)
    const buyable = !!product?.isPurchasable && soldHere

    return (
        <GroupedCard className={outOfRegion ? 'opacity-60' : undefined}>
            {product ? (
                <View className="flex-row items-center gap-3">
                    <View style={{ width: 112, height: 112, borderRadius: 4, overflow: 'hidden', backgroundColor: '#eef2ff' }}>
                        {product.imageUrl ? (
                            <Image source={{ uri: product.imageUrl }} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
                        ) : null}
                    </View>
                    <View className="flex-1 gap-[5px]">
                        <Text numberOfLines={2} className="font-syne-bold text-[19px] leading-[23px] text-[#111827]">
                            {product.name}
                        </Text>
                        {product.artist && <Text className="font-syne text-[11px] text-[#2563eb]">{product.artist.name}</Text>}
                        {item.variant && <Text className="font-syne text-[11px] text-[#6b7280]">{item.variant.label}</Text>}
                        <View className="flex-row items-center justify-between">
                            {product.price ? (
                                <PriceText price={product.price} className="font-syne-bold text-[17px] text-[#111827]" />
                            ) : (
                                <Text className="font-syne-bold text-[17px] text-[#111827]">—</Text>
                            )}
                            <RarityChip rarity={product.rarity} />
                        </View>
                    </View>
                </View>
            ) : (
                <Text className="font-syne text-xs leading-[18px] text-[#6b7280]">
                    This drop is no longer available.
                </Text>
            )}

            {product && !product.isPurchasable && (
                <View className="rounded border border-[#fcd34d] bg-[#fffaed] px-3 py-2">
                    <Text className="font-syne-semibold text-[11px] text-[#d97706]">
                        {`${product.name}: ${unavailableLabel(product.unavailableReason).toLowerCase()}`}
                    </Text>
                </View>
            )}

            <Divider />

            <View className="flex-row items-center justify-between">
                {product ? (
                    <QuantityStepper quantity={quantity} busy={updating} onChange={onQuantity} />
                ) : (
                    <View />
                )}
                <View className="flex-row items-center gap-4">
                    <TouchableOpacity
                        accessibilityRole="button"
                        hitSlop={8}
                        onPress={() => Alert.alert('Save for later', 'Saved items are coming soon.')}
                    >
                        <Text className="font-syne-bold text-xs text-[#2563eb]">Save for later</Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" hitSlop={8} disabled={removing} onPress={onRemove}>
                        {removing ? (
                            <ActivityIndicator size="small" color="#6b7280" />
                        ) : (
                            <Text className="font-syne text-[11px] text-[#6b7280] underline">Remove</Text>
                        )}
                    </TouchableOpacity>
                </View>
            </View>

            {onBuyOne && buyable && (
                <TouchableOpacity accessibilityRole="button" hitSlop={8} onPress={onBuyOne} className="self-start">
                    <Text className="font-syne-bold text-xs text-[#2563eb]">Buy just this (1 item)</Text>
                </TouchableOpacity>
            )}
        </GroupedCard>
    )
}

/** − 2 + : 1 to 5 units, each its own numbered piece. */
function QuantityStepper({ quantity, busy, onChange }: { quantity: number; busy: boolean; onChange: (q: number) => void }) {
    const step = (delta: number) => {
        const next = quantity + delta
        if (next >= 1 && next <= MAX_LINE_QUANTITY && !busy) onChange(next)
    }
    const button = (delta: number, disabled: boolean, label: string) => (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled }}
            disabled={disabled}
            hitSlop={6}
            onPress={() => step(delta)}
            className={`size-8 items-center justify-center rounded border ${disabled ? 'border-[#e5e7eb]' : 'border-[#bfdbfe] bg-[#eff6ff]'}`}
        >
            {delta < 0 ? <Minus size={14} color={disabled ? '#d1d5db' : '#2563eb'} /> : <Plus size={14} color={disabled ? '#d1d5db' : '#2563eb'} />}
        </TouchableOpacity>
    )
    return (
        <View className="flex-row items-center gap-2" accessibilityLabel={`Quantity ${quantity}`}>
            {button(-1, busy || quantity <= 1, 'Decrease quantity')}
            <View className="min-w-[24px] items-center">
                {busy ? <ActivityIndicator size="small" color="#2563eb" /> : <Text className="font-syne-bold text-sm text-[#111827]">{quantity}</Text>}
            </View>
            {button(1, busy || quantity >= MAX_LINE_QUANTITY, 'Increase quantity')}
        </View>
    )
}
