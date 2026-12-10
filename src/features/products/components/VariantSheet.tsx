import { ArrowUpRight, ShoppingBag, X } from "lucide-react-native";
import React from "react";
import { Modal, Pressable, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProductVariant } from "../types/product";
import VariantPicker from "./VariantPicker";

/**
 * Opened by Add to Cart / Buy Now when the drop needs a size or colour and none
 * is picked yet: the same picker as the page, in a bottom sheet, with the button
 * the buyer pressed. That button stays off until a whole variant is picked, then
 * carries on with what they were doing. A pick here also shows on the page.
 */
export default function VariantSheet({
  action,
  productName,
  price,
  variants,
  chosenId,
  onChange,
  onConfirm,
  onClose,
}: {
  /** What the buyer pressed; null hides the sheet. */
  action: "cart" | "buy" | null;
  productName: string;
  price?: string | null;
  variants: ProductVariant[];
  chosenId: string | null;
  onChange: (variantId: string | null) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  // The sheet draws behind Android's navigation bar: keep its button above it.
  const { bottom } = useSafeAreaInsets();
  const chosen = variants.find((v) => v.id === chosenId) ?? null;
  const cart = action === "cart";

  return (
    <Modal
      visible={action !== null}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end">
        <Pressable accessibilityLabel="Close" onPress={onClose} className="absolute inset-0 bg-black/40" />
        <View className="gap-5 rounded-t-[14px] bg-white px-5 pt-3" style={{ paddingBottom: 20 + bottom }}>
          <View className="h-1 w-10 self-center rounded-full bg-[#dbeafe]" />

          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1 gap-1">
              <Text className="font-syne-bold text-[18px] text-[#111827]">Choose an option</Text>
              <Text numberOfLines={1} className="font-syne text-[12px] text-[#6b7280]">
                {price ? `${productName} · ${price}` : productName}
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Close options"
              hitSlop={8}
              onPress={onClose}
              className="size-8 items-center justify-center rounded bg-[#eff6ff]"
            >
              <X size={16} color="#111827" />
            </TouchableOpacity>
          </View>

          <VariantPicker variants={variants} chosenId={chosenId} onChange={onChange} />

          <Text className="font-syne-semibold text-[12px] text-[#2563eb]">
            {chosen ? `Selected: ${chosen.label}` : "Pick a size or colour."}
          </Text>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={cart ? "Add to cart with this option" : "Buy now with this option"}
            accessibilityState={{ disabled: !chosen }}
            activeOpacity={0.85}
            disabled={!chosen}
            onPress={onConfirm}
            className={`h-12 flex-row items-center justify-center gap-2 rounded-[30px] ${
              cart ? "border border-[#bfdbfe] bg-[#eff6ff]" : "bg-[#2563eb]"
            }`}
            style={{ opacity: chosen ? 1 : 0.5 }}
          >
            <Text className={`font-syne-bold text-[14px] ${cart ? "text-[#2563eb]" : "text-white"}`}>
              {cart ? "Add to Cart" : "Buy Now"}
            </Text>
            {cart ? <ShoppingBag size={16} color="#2563eb" /> : <ArrowUpRight size={16} color="#fff" />}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
