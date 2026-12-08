import * as ImagePicker from 'expo-image-picker'
import { router } from 'expo-router'
import { Camera, Minus, Plus, X } from 'lucide-react-native'
import React, { useState } from 'react'
import { ActivityIndicator, Alert, Image, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'

import { CheckoutShell, GroupedCard, PageIntro, PrimaryAction, SectionHeading } from '@/features/checkout/components/CheckoutParts'
import { formatMoney } from '@/features/checkout/utils/money'
import { useOrder } from '@/features/orders/api/getOrders'
import { hasSeveralLines, OrderLineView, orderLinesOf, refundAmountFor } from '@/features/orders/utils/lines'
import { paymentErrorMessage } from '../api/errors'
import { uploadReturnPhoto, useRequestRefund, useReturnEvidenceUploadUrl } from '../api/refunds'
import { EvidenceMimeType, RefundReasonCode } from '../types/payments'

const REASONS: { code: RefundReasonCode; label: string }[] = [
    { code: 'DEFECTIVE_ITEM', label: 'Item is defective' },
    { code: 'DEFECTIVE_TAG', label: 'NFC tag is defective' },
    { code: 'NOT_AS_DESCRIBED', label: 'Not as described' },
    { code: 'NOT_DELIVERED', label: 'Never arrived' },
    { code: 'BUYER_CHANGED_MIND', label: 'Changed my mind' },
    { code: 'OTHER', label: 'Something else' },
]

const MAX_PHOTOS = 8
const MIN_RETURN_REASON = 20

const ALLOWED_MIME: EvidenceMimeType[] = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']

/**
 * Request a refund. Two shapes, chosen by the order's status:
 * - delivered / shipped → a **return**: 20+ char description and 1–8 photos
 *   (`physicalReturnRequired: true`); money moves only after the item is back;
 * - paid but not shipped → **cancel & refund** (`physicalReturnRequired: false`),
 *   no photos.
 *
 * A refund is always for ONE line of the order. A multi-item order sends that
 * line's `orderLineId` (else PAYMENTS_ORDER_LINE_REQUIRED) — the line comes from
 * `lineId`, or the buyer picks it here. A line of several units can be refunded in
 * part: `quantity` units, asking for their price. A single-item order sends what
 * it always did.
 */
export default function RefundScreen({ orderId, lineId }: { orderId?: string; lineId?: string }) {
    const { data: order, isLoading } = useOrder(orderId)
    const requestRefund = useRequestRefund()
    const getUploadUrl = useReturnEvidenceUploadUrl()

    const [reasonCode, setReasonCode] = useState<RefundReasonCode>('DEFECTIVE_ITEM')
    const [reason, setReason] = useState('')
    const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([])
    const [busy, setBusy] = useState(false)
    const [pickedLineId, setPickedLineId] = useState<string | null>(lineId ?? null)
    const [quantity, setQuantity] = useState<number | null>(null)

    if (isLoading || !order) {
        return (
            <CheckoutShell showBag={false}>
                <PageIntro title="Request a refund" />
                <View className="mt-24 items-center">
                    <ActivityIndicator size="large" color="#2563eb" />
                </View>
            </CheckoutShell>
        )
    }

    const isReturn = order.status === 'SHIPPED' || order.status === 'DELIVERED'
    const lines = orderLinesOf(order)
    const several = hasSeveralLines(order)
    const line: OrderLineView | undefined = several ? lines.find((l) => l.id === pickedLineId) : lines[0]
    const units = line ? Math.min(quantity ?? line.quantity, line.quantity) : 0
    const amount = line ? refundAmountFor(line, units) : undefined
    // Bought with a discount: a refund gives back what was paid for the line, never the original price.
    const discounted = !!line?.discountAmount && Number(line.discountAmount) > 0
    const trimmed = reason.trim()
    const reasonOk = isReturn ? trimmed.length >= MIN_RETURN_REASON : trimmed.length >= 1
    const canSubmit = !!line && (!several || line.canRequestRefund) && reasonOk && (!isReturn || photos.length >= 1) && !busy

    const pickPhotos = async () => {
        const res = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsMultipleSelection: true,
            selectionLimit: MAX_PHOTOS - photos.length,
            quality: 0.8,
        })
        if (res.canceled) return
        setPhotos((prev) => [...prev, ...res.assets].slice(0, MAX_PHOTOS))
    }

    const onSubmit = async () => {
        setBusy(true)
        try {
            const evidenceAssetIds: string[] = []
            if (isReturn) {
                // One upload URL + one PUT per photo; the size is part of the signature.
                for (const photo of photos) {
                    const blob = await (await fetch(photo.uri)).blob()
                    const mime = (ALLOWED_MIME.includes(photo.mimeType as EvidenceMimeType)
                        ? photo.mimeType
                        : 'image/jpeg') as EvidenceMimeType
                    const upload = await getUploadUrl.mutateAsync({
                        orderId: order.id,
                        fileName: photo.fileName ?? `photo-${evidenceAssetIds.length + 1}.jpg`,
                        mimeType: mime,
                        sizeBytes: blob.size,
                    })
                    await uploadReturnPhoto(upload, photo.uri)
                    evidenceAssetIds.push(upload.assetId)
                }
            }
            await requestRefund.mutateAsync({
                orderId: order.id,
                // Multi-item: the line is required. Single-item: the body stays as it always was.
                ...(several && line?.id ? { orderLineId: line.id } : {}),
                // Some of the line's units: how many, and their price. All of them: neither (the server defaults to all).
                ...(line && units < line.quantity ? { quantity: units, amount } : {}),
                reasonCode,
                reason: trimmed,
                physicalReturnRequired: isReturn,
                evidenceAssetIds,
            })
            Alert.alert(
                isReturn ? 'Return requested' : 'Refund requested',
                isReturn ? 'Send the item back so we can approve your refund.' : 'We will review your request shortly.',
                [{ text: 'OK', onPress: () => router.back() }],
            )
        } catch (err) {
            Alert.alert("Couldn't send your request", paymentErrorMessage(err))
        } finally {
            setBusy(false)
        }
    }

    return (
        <CheckoutShell
            showBag={false}
            footer={
                <PrimaryAction
                    label={busy ? 'Sending…' : isReturn ? 'Request return' : 'Cancel & refund'}
                    onPress={onSubmit}
                    disabled={!canSubmit}
                />
            }
        >
            <PageIntro
                title={isReturn ? 'Return item' : 'Cancel & refund'}
                subtitle={
                    line
                        ? `${line.product.name}${units > 1 ? ` × ${units}` : ''} · ${formatMoney((discounted ? null : amount) ?? line.refundable ?? line.lineTotal, order.currency)}`
                        : `${order.product.name} · ${formatMoney(order.amount, order.currency)}`
                }
            />

            {discounted && line && (
                <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">
                    {`This item was bought with a ${formatMoney(line.discountAmount!, order.currency)} discount. A refund gives back what you paid for it (at most ${formatMoney(line.refundable ?? line.lineTotal, order.currency)}), not the original price. HitBox confirms the exact amount.`}
                </Text>
            )}

            {several && (
                <View className="gap-[10px]">
                    <SectionHeading title="Which item?" />
                    {lines.map((l) => {
                        const selected = l.id === pickedLineId
                        return (
                            <TouchableOpacity
                                key={l.id ?? l.product.id}
                                accessibilityRole="radio"
                                accessibilityState={{ selected, disabled: !l.canRequestRefund }}
                                disabled={!l.canRequestRefund}
                                onPress={() => {
                                    setPickedLineId(l.id)
                                    setQuantity(null)
                                }}
                                className={`rounded border p-3 ${selected ? 'border-[#2563eb] bg-[#eff6ff]' : 'border-[#e5e7eb] bg-white'}`}
                                style={{ opacity: l.canRequestRefund ? 1 : 0.5 }}
                            >
                                <Text className="font-syne-bold text-xs text-[#111827]">{`${l.product.name} · Qty ${l.quantity}`}</Text>
                                <Text className="font-syne text-[11px] text-[#6b7280]">
                                    {l.canRequestRefund
                                        ? `Up to ${formatMoney(l.refundable ?? l.lineTotal, order.currency)}`
                                        : 'A refund is not available for this item right now.'}
                                </Text>
                            </TouchableOpacity>
                        )
                    })}
                </View>
            )}

            {line && line.quantity > 1 && (
                <View className="gap-[10px]">
                    <SectionHeading title={isReturn ? 'How many are you returning?' : 'How many to cancel?'} />
                    <View className="flex-row items-center gap-3">
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel="Fewer"
                            disabled={units <= 1}
                            onPress={() => setQuantity(Math.max(1, units - 1))}
                            className="size-9 items-center justify-center rounded border border-[#bfdbfe] bg-[#eff6ff]"
                            style={{ opacity: units <= 1 ? 0.4 : 1 }}
                        >
                            <Minus size={14} color="#2563eb" />
                        </TouchableOpacity>
                        <Text className="min-w-[24px] text-center font-syne-bold text-base text-[#111827]">{units}</Text>
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel="More"
                            disabled={units >= line.quantity}
                            onPress={() => setQuantity(Math.min(line.quantity, units + 1))}
                            className="size-9 items-center justify-center rounded border border-[#bfdbfe] bg-[#eff6ff]"
                            style={{ opacity: units >= line.quantity ? 0.4 : 1 }}
                        >
                            <Plus size={14} color="#2563eb" />
                        </TouchableOpacity>
                        <Text className="flex-1 font-syne text-[11px] text-[#6b7280]">{`of ${line.quantity}`}</Text>
                    </View>
                    {amount && !discounted && (
                        <Text className="font-syne text-[10px] leading-[15px] text-[#6b7280]">
                            {`You'll be refunded ${formatMoney(amount, order.currency)} for ${units} item${units === 1 ? '' : 's'} (tax included; delivery is not refunded for part of an item).`}
                        </Text>
                    )}
                </View>
            )}

            <View className="gap-[10px]">
                <SectionHeading title="Reason" />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {REASONS.map((r) => {
                        const selected = r.code === reasonCode
                        return (
                            <TouchableOpacity
                                key={r.code}
                                accessibilityRole="radio"
                                accessibilityState={{ selected }}
                                onPress={() => setReasonCode(r.code)}
                                className={`rounded-[30px] border px-4 py-2 ${selected ? 'border-[#111827] bg-[#111827]' : 'border-[#e5e7eb] bg-white'}`}
                            >
                                <Text className={`font-syne-semibold text-xs ${selected ? 'text-white' : 'text-[#374151]'}`}>{r.label}</Text>
                            </TouchableOpacity>
                        )
                    })}
                </ScrollView>
            </View>

            <View className="gap-[10px]">
                <SectionHeading title="Tell us what happened" />
                <TextInput
                    value={reason}
                    onChangeText={setReason}
                    multiline
                    maxLength={1000}
                    placeholder={isReturn ? 'Describe the problem (at least 20 characters)' : 'Why are you cancelling?'}
                    placeholderTextColor="#9ca3af"
                    className="min-h-[110px] rounded border border-[#e5e7eb] bg-white p-3 font-syne text-xs text-[#111827]"
                    style={{ textAlignVertical: 'top' }}
                />
                {isReturn && (
                    <Text className="font-syne text-[10px] text-[#6b7280]">{`${trimmed.length}/${MIN_RETURN_REASON} characters minimum`}</Text>
                )}
            </View>

            {isReturn && (
                <View className="gap-[10px]">
                    <SectionHeading title={`Photos (${photos.length}/${MAX_PHOTOS})`} />
                    <View className="flex-row flex-wrap gap-2">
                        {photos.map((p, i) => (
                            <View key={p.uri} style={{ width: 72, height: 72, borderRadius: 4, overflow: 'hidden' }}>
                                <Image source={{ uri: p.uri }} style={{ width: '100%', height: '100%' }} />
                                <TouchableOpacity
                                    accessibilityLabel="Remove photo"
                                    onPress={() => setPhotos((prev) => prev.filter((_, j) => j !== i))}
                                    className="absolute right-1 top-1 size-5 items-center justify-center rounded-full bg-black/70"
                                >
                                    <X size={12} color="#fff" />
                                </TouchableOpacity>
                            </View>
                        ))}
                        {photos.length < MAX_PHOTOS && (
                            <TouchableOpacity
                                accessibilityRole="button"
                                accessibilityLabel="Add photos"
                                onPress={pickPhotos}
                                className="size-[72px] items-center justify-center rounded border border-dashed border-[#9ca3af]"
                            >
                                <Camera size={20} color="#6b7280" />
                            </TouchableOpacity>
                        )}
                    </View>
                    <Text className="font-syne text-[10px] leading-[15px] text-[#6b7280]">
                        Add at least one clear photo of the item. Money is refunded after the item reaches us and passes inspection.
                    </Text>
                </View>
            )}

            <GroupedCard className="gap-1">
                <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">
                    {isReturn
                        ? 'Once requested, only HitBox support can move your refund on. Banks usually take 5–10 business days after we send the money.'
                        : "Your order hasn't shipped, so no return is needed. Banks usually take 5–10 business days after we send the money."}
                </Text>
            </GroupedCard>
        </CheckoutShell>
    )
}
