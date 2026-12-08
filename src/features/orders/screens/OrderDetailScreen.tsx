import { router } from 'expo-router'
import { ArrowLeft, Check, Download, FileText, MapPin, Package, Star } from 'lucide-react-native'
import React, { useState } from 'react'
import { ActivityIndicator, Alert, Image, Text, TouchableOpacity, View } from 'react-native'

import { CheckoutShell, Divider, GroupedCard, PageIntro, SectionHeading } from '@/features/checkout/components/CheckoutParts'
import { formatMoney } from '@/features/checkout/utils/money'
import { invoiceErrorMessage, isStorageUnavailable, useDownloadInvoice } from '@/features/invoices/api/downloadInvoice'
import { useInvoice } from '@/features/invoices/api/getInvoices'
import { useProduct } from '@/features/products/api/getProduct'
import { formatRewardPoints } from '@/features/products/utils/format'
import { paymentErrorMessage } from '@/features/payments/api/errors'
import { useResumePayment } from '@/features/payments/hooks/useResumePayment'
import { ApiRequestError } from '@/lib/api'
import { orderErrorMessage, useCancelOrder } from '../api/cancelOrder'
import { useOrder } from '../api/getOrders'
import { BuyerAddress, BuyerOrderDetail, BuyerOrderRefund } from '../types/order'
import {
    deliveredText,
    formatOrderDate,
    formatOrderDateTime,
    minutesLeft,
    ORDER_STEPS,
    orderBadge,
    refundBadge,
    refundBlockedText,
    statusWord
} from '../utils/format'
import {
    hasSeveralLines,
    OrderLineView,
    orderLinesOf,
    orderTotal,
    orderUnitCount,
    partialRefundAmount,
    refundsOfLine,
} from '../utils/lines'

/**
 * Order detail (`GET /api/v1/orders/:orderId`): status steps, payment, the numbered
 * unit, addresses, refund state and the buttons — all driven by the server's
 * `actions`, never by guessing from the status.
 *
 * Polls while the order is PENDING_PAYMENT: the app never decides an order is
 * paid, it waits for the server (Stripe's webhook) to move it on.
 *
 * An order may hold several lines (multi-item orders): each is listed with its
 * own amounts, refunded amount, refund state and its own Request refund, because
 * refunds are per line. An order with no line rows reads as its one top-level line.
 * Complete payment resumes the order's one PaymentIntent (`/checkout/:id/resume`).
 */
export default function OrderDetailScreen({ orderId }: { orderId?: string }) {
    const { data: order, isLoading, isError, error, refetch } = useOrder(orderId, { poll: true })
    const cancel = useCancelOrder()
    const download = useDownloadInvoice()
    // The Figma order page also shows the edition number, the points earned and the
    // tax split — none of them are on the order, so they come from the drop and the invoice.
    const product = useProduct(order?.product.id)
    const invoice = useInvoice(order?.invoice?.id)
    const resumePayment = useResumePayment()
    const [resuming, setResuming] = useState(false)

    if (isLoading) {
        return (
            <CheckoutShell showBag={false}>
                <PageIntro title="Order" />
                <View className="mt-24 items-center">
                    <ActivityIndicator size="large" color="#2563eb" />
                </View>
            </CheckoutShell>
        )
    }

    if (isError || !order) {
        // 404 = no such order, or not yours (the same answer on purpose): nothing to retry.
        const notFound = error instanceof ApiRequestError && error.status === 404
        return (
            <CheckoutShell showBag={false}>
                <PageIntro title="Order" />
                <View className="mt-16 items-center gap-3 px-6">
                    <Package size={36} color="#9ca3af" />
                    <Text className="text-center font-syne text-sm leading-5 text-[#6b7280]">{orderErrorMessage(error)}</Text>
                    <TouchableOpacity
                        onPress={() => (notFound ? router.back() : refetch())}
                        className="rounded-[30px] bg-[#111827] px-5 py-2"
                    >
                        <Text className="font-syne-bold text-[13px] text-white">{notFound ? 'Go Back' : 'Retry'}</Text>
                    </TouchableOpacity>
                </View>
            </CheckoutShell>
        )
    }

    const badge = orderBadge(order.status)
    const money = (amount: string) => formatMoney(amount, order.currency)
    const { actions } = order
    const payMinutes = order.payment.status === 'AWAITING_PAYMENT' ? minutesLeft(order.payment.payBy) : null
    const lines = orderLinesOf(order)
    const several = hasSeveralLines(order)
    const units = orderUnitCount(order)
    const total = orderTotal(order)
    const refundedSoFar = partialRefundAmount(order)
    const isReturn = order.status === 'SHIPPED' || order.status === 'DELIVERED'

    /** The refund screen, for one line of a multi-item order (or the whole of a single-item one). */
    const openRefund = (lineId?: string | null) =>
        router.push({
            pathname: '/orders/[orderId]/refund',
            params: lineId ? { orderId: order.id, lineId } : { orderId: order.id },
        } as never)

    const onCompletePayment = async () => {
        if (resuming) return
        setResuming(true)
        try {
            const result = await resumePayment.run(order.id)
            if (result.status === 'success') {
                router.replace({ pathname: '/checkout/confirmed', params: { orderId: order.id } } as never)
            } else if (result.status === 'failed') {
                Alert.alert('Payment unsuccessful', result.message)
                refetch()
            }
        } catch (err) {
            Alert.alert("Couldn't complete payment", paymentErrorMessage(err))
            refetch()
        } finally {
            setResuming(false)
        }
    }

    const onCancel = () =>
        Alert.alert('Cancel this order?', 'It has not been paid, so nothing is charged and the piece goes back on sale.', [
            { text: 'Keep order', style: 'cancel' },
            {
                text: 'Cancel order',
                style: 'destructive',
                onPress: () =>
                    cancel.mutate({ orderId: order.id }, { onError: (err) => Alert.alert("Couldn't cancel", orderErrorMessage(err)) }),
            },
        ])

    const onDownload = () => {
        if (!order.invoice) return
        download.mutate(order.invoice.id, {
            onError: (err) =>
                Alert.alert(isStorageUnavailable(err) ? 'Not available' : "Couldn't open the invoice", invoiceErrorMessage(err)),
        })
    }

    return (
        <CheckoutShell showBag={false}>
            <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Back to my orders"
                activeOpacity={0.7}
                onPress={() => router.back()}
                className="flex-row items-center gap-[6px] self-start"
            >
                <ArrowLeft size={14} color="#2563eb" />
                <Text className="font-syne-bold text-[12px] text-[#2563eb]">Back to my orders</Text>
            </TouchableOpacity>

            <PageIntro
                title="Order details"
                subtitle={[order.reference ? `#${order.reference}` : null, `Placed ${formatOrderDate(order.placedAt)}`].filter(Boolean).join(' · ')}
            />

            {/* Delivered banner (Figma) — other states keep their badge under the name */}
            {order.status === 'DELIVERED' && (
                <View className="flex-row items-center gap-3 rounded border border-[#a3e635] bg-[#4bf389] p-3">
                    <View className="size-[34px] items-center justify-center rounded bg-[rgba(0,0,0,0.08)]">
                        <Check size={20} color="#fff" strokeWidth={3} />
                    </View>
                    <View className="flex-1 gap-[3px]">
                        <Text className="font-syne-bold text-xs leading-[17px] text-[#052e16]">
                            {`Delivered on ${formatOrderDate(order.deliveredAt ?? order.tracking?.deliveredAt)}`}
                        </Text>
                        <Text className="font-syne text-[10px] text-[rgba(5,46,22,0.6)]">
                            Your drop has arrived. Enjoy your new collectible.
                        </Text>
                    </View>
                </View>
            )}

            {/* The drop — or, for a multi-item order, every line */}
            {several ? (
                <View className="gap-3">
                    <View className="flex-row items-center justify-between gap-2">
                        <Text className="font-syne-bold text-base text-[#111827]">{`${units} items · ${lines.length} drops`}</Text>
                        {order.status !== 'DELIVERED' && (
                            <View className="rounded border px-[8px] py-[3px]" style={{ backgroundColor: badge.bg, borderColor: badge.border }}>
                                <Text className="font-syne-bold text-[8px]" style={{ color: badge.text }}>{order.statusLabel.toUpperCase()}</Text>
                            </View>
                        )}
                    </View>
                    {lines.map((line) => (
                        <OrderLineCard
                            key={line.id ?? line.product.id}
                            line={line}
                            currency={order.currency}
                            refunds={refundsOfLine(order, line.id)}
                            refundLabel={isReturn ? 'Return this item' : 'Cancel & refund this item'}
                            onRefund={() => openRefund(line.id)}
                        />
                    ))}
                    <Text className="font-syne-bold text-[24px] text-[#111827]">{money(total)}</Text>
                </View>
            ) : (
            <View className="gap-3">
                <View style={{ width: '100%', aspectRatio: 1, borderRadius: 4, overflow: 'hidden', backgroundColor: '#eef2ff' }}>
                    {order.product.imageUrl ? (
                        <Image source={{ uri: order.product.imageUrl }} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
                    ) : null}
                </View>
                <View className="gap-[6px]">
                    <Text className="font-orbitron text-[24px] leading-[29px] text-[#111827]">{order.product.name}</Text>
                    {(order.product.artistName || order.unit) && (
                        <Text className="font-syne text-[12px] text-[#6b7280]">
                            {[
                                order.product.artistName,
                                order.unit && product.data?.totalSupply
                                    ? `Edition ${String(order.unit.serialNumber).padStart(3, '0')} / ${product.data.totalSupply}`
                                    : order.unit
                                        ? `Edition #${order.unit.serialNumber}`
                                        : null,
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                        </Text>
                    )}
                    <Text className="font-syne text-[12px] text-[#6b7280]">
                        {[order.variantLabel, `Qty ${order.quantity}`].filter(Boolean).join(' · ')}
                    </Text>
                    <Text className="font-syne-bold text-[24px] text-[#111827]">{money(total)}</Text>
                    {order.status !== 'DELIVERED' && (
                        <View className="self-start rounded border px-[8px] py-[3px]" style={{ backgroundColor: badge.bg, borderColor: badge.border }}>
                            <Text className="font-syne-bold text-[8px]" style={{ color: badge.text }}>{order.statusLabel.toUpperCase()}</Text>
                        </View>
                    )}
                </View>
            </View>
            )}

            {refundedSoFar && (
                <Notice tone="amber">{`${money(refundedSoFar)} of ${money(total)} refunded so far.`}</Notice>
            )}

            {/* Points */}
            {!several && formatRewardPoints((product.data?.rewardPoints ?? 0) * order.quantity) && (
                <View className="flex-row items-center gap-3 rounded border border-[#ffd470] bg-[#fffaed] p-[14px]">
                    <Star size={20} color="#f5b301" />
                    <View className="gap-[3px]">
                        <Text className="font-syne-bold text-base text-[#f59e0b]">
                            {`${formatRewardPoints((product.data?.rewardPoints ?? 0) * order.quantity)} ${order.payment.status === 'PAID' ? 'earned' : 'to earn'}`}
                        </Text>
                        <Text className="font-syne text-[10px] text-[#6b7280]">For VIP experiences on HitBox.</Text>
                    </View>
                </View>
            )}

            {/* Return window (Figma) — the buttons themselves still come from `actions` */}
            {actions.returnWindowEndsAt && actions.canRequestRefund && (
                <View className="gap-3 rounded border border-[#dbeafe] bg-white p-[14px]">
                    <View className="gap-1">
                        <Text className="font-syne-bold text-[13px] text-[#16a34a]">Return available</Text>
                        <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">
                            {`Eligible until ${formatOrderDate(actions.returnWindowEndsAt)}. Item must meet the return policy.`}
                        </Text>
                    </View>
                    {several ? (
                        <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">Use “Return this item” on the item you want to send back.</Text>
                    ) : (
                        <ActionButton label="Start a return" primary onPress={() => openRefund(lines[0]?.id)} />
                    )}
                </View>
            )}

            {/* Awaiting payment: the hold, and a declined attempt if there was one */}
            {order.status === 'PENDING_PAYMENT' && (
                <Notice tone="amber">
                    {payMinutes !== null
                        ? `Your ${units === 1 ? 'piece is' : `${units} pieces are`} held for about ${payMinutes} more minute${payMinutes === 1 ? '' : 's'}. Complete payment to keep ${units === 1 ? 'it' : 'them'}.`
                        : 'Waiting for payment to be confirmed. If you already paid, this updates by itself in a moment.'}
                </Notice>
            )}
            {order.payment.failureReason && order.payment.status !== 'PAID' && (
                <Notice tone="red">{`Last attempt: ${order.payment.failureReason}`}</Notice>
            )}

            {/* Order summary (Figma). Subtotal and tax are the invoice's; shipping and the card are not on the order. */}
            <GroupedCard>
                <SectionHeading title="Order summary" />
                {order.totals ? (
                    <>
                        {/* Prices include tax; delivery is added on top and is not taxed. */}
                        <Row label={`Items · ${units} (tax included)`} value={money(order.totals.subtotal)} />
                        {Number(order.totals.taxAmount) > 0 && <Row label="Includes tax" value={money(order.totals.taxAmount)} />}
                        {Number(order.totals.shippingAmount) > 0 && <Row label="Delivery" value={money(order.totals.shippingAmount)} />}
                        {Number(order.totals.discountAmount) > 0 && <Row label="Discount" value={`− ${money(order.totals.discountAmount)}`} />}
                    </>
                ) : (
                    <>
                        {invoice.data && <Row label="Item subtotal" value={money(invoice.data.subtotal)} />}
                        {invoice.data && <Row label="Tax" value={money(invoice.data.taxAmount)} />}
                    </>
                )}
                <Divider />
                <Row label={order.payment.status === 'PAID' || order.status === 'DELIVERED' ? 'Total paid' : 'Total'} value={money(total)} bold />
                {order.totals && Number(order.totals.refundedAmount) > 0 && (
                    <Row label="Refunded" value={money(order.totals.refundedAmount)} />
                )}
                <Row label="Placed" value={formatOrderDateTime(order.placedAt)} />
            </GroupedCard>

            <StatusSteps order={order} />

            {/* The numbered piece */}
            <GroupedCard>
                <SectionHeading title={units > 1 ? 'Your pieces' : 'Your piece'} />
                {units > 1 && (
                    <Text className="font-syne text-xs leading-[18px] text-[#6b7280]">
                        {`Each of your ${units} items is its own numbered piece with its own NFC tag. Tap each tag to claim that piece.`}
                    </Text>
                )}
                {order.unit && units > 1 ? (
                    <Row label="First piece" value={`#${order.unit.serialNumber} · ${order.unit.claimed ? 'claimed' : 'not claimed yet'}`} />
                ) : order.unit ? (
                    <>
                        <Row label="Serial" value={`#${order.unit.serialNumber}`} bold />
                        <Row label="Code" value={order.unit.skuCode} />
                        <Row
                            label="Claimed"
                            value={order.unit.claimed ? `Yes · ${formatOrderDate(order.unit.claimedAt)}` : 'Not yet — tap its tag to claim'}
                        />
                    </>
                ) : (
                    <Text className="font-syne text-xs leading-[18px] text-[#6b7280]">
                        A numbered piece is assigned when your order is packed.
                    </Text>
                )}
            </GroupedCard>

            {/* Shipment */}
            {order.tracking && (
                <GroupedCard>
                    <SectionHeading title="Shipment" />
                    <Row label="Carrier" value={order.tracking.carrierName} />
                    <Row label="Tracking" value={order.tracking.trackingNumber} selectable />
                    {order.tracking.deliveredAt && <Row label="Delivered" value={deliveredText(order.tracking.deliveredVia)} />}
                </GroupedCard>
            )}

            {(order.shippingAddress || order.billingAddress) && (
                <View className="gap-5">
                    {order.shippingAddress && <AddressCard title="Delivery details" address={order.shippingAddress} />}
                    {order.billingAddress && <AddressCard title="Billing address" address={order.billingAddress} />}
                </View>
            )}

            {order.refunds.length > 0 && (
                <View className="gap-3">
                    <SectionHeading title={order.refunds.length === 1 ? 'Refund' : 'Refunds'} />
                    {order.refunds.map((refund) => (
                        <RefundCard
                            key={refund.id}
                            refund={refund}
                            itemName={several ? lines.find((l) => l.id === refund.orderLineId)?.product.name : undefined}
                        />
                    ))}
                </View>
            )}

            {/* Buttons — rendered from the server's `actions` */}
            <View className="gap-3">
                {actions.canResumePayment && (
                    <ActionButton
                        label={resuming ? 'Opening payment…' : `Complete payment · ${money(total)}`}
                        primary
                        disabled={resuming}
                        onPress={onCompletePayment}
                    />
                )}
                {actions.canTrack && (
                    <ActionButton
                        label="Track parcel"
                        icon={<MapPin size={16} color="#2563eb" />}
                        onPress={() => router.push({ pathname: '/orders/[orderId]/tracking', params: { orderId: order.id } } as never)}
                    />
                )}
                {actions.canDownloadInvoice && order.invoice ? (
                    <ActionButton
                        label={download.isPending ? 'Opening…' : 'Download invoice'}
                        icon={download.isPending ? <ActivityIndicator size="small" color="#2563eb" /> : <Download size={16} color="#2563eb" />}
                        disabled={download.isPending}
                        onPress={onDownload}
                    />
                ) : (
                    // Not an error: the invoice is issued a moment after Stripe confirms payment.
                    order.payment.status === 'PAID' && (
                        <View className="flex-row items-center gap-2">
                            <FileText size={14} color="#6b7280" />
                            <Text className="flex-1 font-syne text-[11px] text-[#6b7280]">Your invoice will be ready in a moment.</Text>
                        </View>
                    )
                )}
                {actions.canRequestRefund && !several && (
                    <ActionButton
                        label={isReturn ? 'Request a refund' : 'Cancel & refund'}
                        onPress={() => openRefund(lines[0]?.id)}
                    />
                )}
                {!several && !actions.canRequestRefund && actions.refundBlockedReason && order.status !== 'PENDING_PAYMENT' && order.status !== 'CANCELLED' && (
                    <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">
                        {refundBlockedText(actions.refundBlockedReason)}
                    </Text>
                )}
                {actions.returnWindowEndsAt && (
                    <Text className="font-syne text-[11px] text-[#6b7280]">{`Return by ${formatOrderDate(actions.returnWindowEndsAt)}`}</Text>
                )}
                <ActionButton label="Get help with this order" onPress={() => router.push('/support' as never)} />
                <TouchableOpacity
                    accessibilityRole="link"
                    activeOpacity={0.7}
                    onPress={() => router.push('/terms-of-use' as never)}
                    className="h-9 items-center justify-center"
                >
                    <Text className="font-syne-bold text-xs text-[#2563eb]">View return policy</Text>
                </TouchableOpacity>
                {actions.canCancel && (
                    <TouchableOpacity
                        accessibilityRole="button"
                        activeOpacity={0.7}
                        disabled={cancel.isPending}
                        onPress={onCancel}
                        className="h-9 items-center justify-center"
                    >
                        {cancel.isPending ? (
                            <ActivityIndicator size="small" color="#e11d48" />
                        ) : (
                            <Text className="font-syne-bold text-xs text-[#e11d48]">Cancel order</Text>
                        )}
                    </TouchableOpacity>
                )}
            </View>
        </CheckoutShell>
    )
}

/** The five happy-path steps, or the timeline as it happened for a cancelled / refunded order. */
function StatusSteps({ order }: { order: BuyerOrderDetail }) {
    const reachedAt = new Map(order.timeline.map((entry) => [entry.status, entry.at]))
    const ended = order.status === 'CANCELLED' || order.status === 'REFUNDED'

    return (
        <GroupedCard>
            <SectionHeading title="Order status" />
            {ended ? (
                <View className="gap-3">
                    {order.timeline.map((entry) => (
                        <StepRow key={entry.status + entry.at} label={statusWord(entry.status)} at={entry.at} reached />
                    ))}
                </View>
            ) : (
                <View className="gap-3">
                    {ORDER_STEPS.map((step) => (
                        <StepRow
                            key={step.status}
                            label={step.label}
                            at={reachedAt.get(step.status)}
                            reached={reachedAt.has(step.status)}
                        />
                    ))}
                </View>
            )}
        </GroupedCard>
    )
}

function StepRow({ label, at, reached }: { label: string; at?: string; reached: boolean }) {
    return (
        <View className="flex-row items-center gap-3">
            <View
                className={`size-[18px] items-center justify-center rounded-full border ${reached ? 'border-[#2563eb] bg-[#2563eb]' : 'border-[#bfdbfe] bg-white'}`}
            >
                {reached && <Check size={11} color="#fff" strokeWidth={3} />}
            </View>
            <Text className={`flex-1 text-xs ${reached ? 'font-syne-bold text-[#111827]' : 'font-syne text-[#9ca3af]'}`}>{label}</Text>
            {at && <Text className="font-syne text-[10px] text-[#6b7280]">{formatOrderDateTime(at)}</Text>}
        </View>
    )
}

function AddressCard({ title, address }: { title: string; address: BuyerAddress }) {
    const cityLine = [address.city, address.state, address.postalCode].filter(Boolean).join(', ')
    return (
        <GroupedCard>
            <SectionHeading title={title} />
            <Text className="font-syne-bold text-[13px] text-[#111827]">{address.recipientName}</Text>
            <Text className="font-syne text-xs leading-[18px] text-[#374151]">
                {[address.line1, address.line2, cityLine, address.countryCode].filter(Boolean).join('\n')}
            </Text>
            {address.phone && <Text className="font-syne text-[11px] text-[#6b7280]">{address.phone}</Text>}
        </GroupedCard>
    )
}

function RefundCard({ refund, itemName }: { refund: BuyerOrderRefund; itemName?: string }) {
    const badge = refundBadge(refund.status)
    return (
        <GroupedCard>
            {itemName && (
                <Text className="font-syne-bold text-xs text-[#111827]">
                    {`${itemName}${refund.quantity ? ` · ${refund.quantity} unit${refund.quantity === 1 ? '' : 's'}` : ''}`}
                </Text>
            )}
            <View className="flex-row items-center justify-between gap-2">
                <View className="rounded px-[8px] py-[3px]" style={{ backgroundColor: badge.bg }}>
                    <Text className="font-syne-bold text-[9px]" style={{ color: badge.text }}>{refund.statusLabel.toUpperCase()}</Text>
                </View>
                {refund.amount && (
                    <Text className="font-syne-bold text-[14px] text-[#111827]">{formatMoney(refund.amount, refund.currency)}</Text>
                )}
            </View>
            <Text className="font-syne text-xs leading-[18px] text-[#374151]">{refund.reason}</Text>
            <Text className="font-syne text-[10px] text-[#6b7280]">{`Requested ${formatOrderDate(refund.requestedAt)}`}</Text>
            {refund.status === 'AWAITING_RETURN' && (
                <Text className="font-syne-semibold text-[11px] text-[#d97706]">Send the item back so we can approve the refund.</Text>
            )}
            {refund.returnReceivedAt && (
                <Text className="font-syne text-[11px] text-[#6b7280]">{`Return received ${formatOrderDate(refund.returnReceivedAt)}`}</Text>
            )}
            {refund.status === 'REJECTED' && refund.rejectionReason && (
                <Text className="font-syne text-[11px] leading-[16px] text-[#dc2626]">{refund.rejectionReason}</Text>
            )}
            {refund.processedAt && (
                <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">
                    {`Sent ${formatOrderDate(refund.processedAt)}. Banks take 5–10 business days after this.`}
                </Text>
            )}
            {refund.failed && (
                <Text className="font-syne-semibold text-[11px] leading-[16px] text-[#dc2626]">
                    The refund didn’t go through. Support will contact you.
                </Text>
            )}
        </GroupedCard>
    )
}

/** One line of a multi-item order: the drop, its amounts, its refund state and its own refund button. */
function OrderLineCard({
    line,
    currency,
    refunds,
    refundLabel,
    onRefund,
}: {
    line: OrderLineView
    currency: string
    refunds: BuyerOrderRefund[]
    refundLabel: string
    onRefund: () => void
}) {
    const money = (amount: string) => formatMoney(amount, currency)
    const open = refunds.find((r) => r.status === 'REQUESTED' || r.status === 'AWAITING_RETURN' || r.status === 'APPROVED')
    const refunded = line.refundedAmount != null && Number(line.refundedAmount) > 0 ? line.refundedAmount : null
    const amounts = [
        line.quantity > 1 ? `${money(line.unitPrice)} each` : null,
        line.taxAmount && Number(line.taxAmount) > 0 ? `incl. tax ${money(line.taxAmount)}` : null,
        line.shippingAmount && Number(line.shippingAmount) > 0 ? `+ ${money(line.shippingAmount)} delivery` : null,
        // Frozen at checkout; lineTotal above is already net of it.
        line.discountAmount && Number(line.discountAmount) > 0 ? `− ${money(line.discountAmount)} discount` : null,
    ].filter(Boolean)
    return (
        <GroupedCard>
            <View className="flex-row items-center gap-3">
                <View style={{ width: 64, height: 64, borderRadius: 4, overflow: 'hidden', backgroundColor: '#eef2ff' }}>
                    {line.product.imageUrl ? (
                        <Image source={{ uri: line.product.imageUrl }} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
                    ) : null}
                </View>
                <View className="flex-1 gap-[3px]">
                    <Text numberOfLines={2} className="font-syne-bold text-[13px] text-[#111827]">{line.product.name}</Text>
                    {line.product.artistName && <Text className="font-syne text-[11px] text-[#2563eb]">{line.product.artistName}</Text>}
                    <Text className="font-syne text-[11px] text-[#6b7280]">{[line.variantLabel, `Qty ${line.quantity}`].filter(Boolean).join(' · ')}</Text>
                </View>
                <Text className="font-syne-bold text-[13px] text-[#111827]">{money(line.lineTotal)}</Text>
            </View>
            {amounts.length > 0 && <Text className="font-syne text-[10px] text-[#6b7280]">{amounts.join(' · ')}</Text>}
            {refunded && <Text className="font-syne-semibold text-[11px] text-[#16a34a]">{`${money(refunded)} refunded`}</Text>}
            {open && (
                <View className="self-start rounded px-[8px] py-[3px]" style={{ backgroundColor: refundBadge(open.status).bg }}>
                    <Text className="font-syne-bold text-[9px]" style={{ color: refundBadge(open.status).text }}>{open.statusLabel.toUpperCase()}</Text>
                </View>
            )}
            {line.canRequestRefund ? (
                <TouchableOpacity accessibilityRole="button" hitSlop={8} onPress={onRefund} className="self-start">
                    <Text className="font-syne-bold text-xs text-[#2563eb]">{refundLabel}</Text>
                </TouchableOpacity>
            ) : (
                line.refundBlockedReason &&
                !open && (
                    <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">{refundBlockedText(line.refundBlockedReason)}</Text>
                )
            )}
        </GroupedCard>
    )
}

function Row({ label, value, bold, selectable }: { label: string; value: string; bold?: boolean; selectable?: boolean }) {
    return (
        <View className="flex-row items-center justify-between">
            <Text className="font-syne text-xs text-[#6b7280]">{label}</Text>
            <Text
                selectable={selectable}
                numberOfLines={selectable ? undefined : 1}
                className={`ml-4 shrink text-right text-xs text-[#111827] ${bold ? 'font-syne-bold' : 'font-syne-medium'}`}
            >
                {value}
            </Text>
        </View>
    )
}

function Notice({ tone, children }: { tone: 'red' | 'amber'; children: React.ReactNode }) {
    const style = tone === 'red'
        ? { bg: '#fef2f2', border: '#fecaca', text: '#dc2626' }
        : { bg: '#fffaed', border: '#fcd34d', text: '#d97706' }
    return (
        <View className="rounded border px-3 py-[10px]" style={{ backgroundColor: style.bg, borderColor: style.border }}>
            <Text className="font-syne-semibold text-[11px] leading-[16px]" style={{ color: style.text }}>{children}</Text>
        </View>
    )
}

function ActionButton({
    label,
    onPress,
    icon,
    primary,
    disabled,
}: {
    label: string
    onPress: () => void
    icon?: React.ReactNode
    primary?: boolean
    disabled?: boolean
}) {
    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={label}
            activeOpacity={0.85}
            disabled={disabled}
            onPress={onPress}
            className={`h-[46px] flex-row items-center justify-center gap-2 rounded border ${primary ? 'border-black bg-black' : 'border-[#bfdbfe] bg-[#eff6ff]'}`}
            style={{ opacity: disabled ? 0.6 : 1 }}
        >
            {icon}
            <Text className={`font-syne-bold text-[13px] ${primary ? 'text-white' : 'text-[#2563eb]'}`}>{label}</Text>
        </TouchableOpacity>
    )
}