import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

/** A section heading with a small grey line under it and an optional blue link on the right. */
export default function SectionTitle({
    title,
    subtitle,
    action,
}: {
    title: string;
    subtitle?: string;
    action?: { label: string; onPress: () => void };
}) {
    return (
        <View className="flex-row items-end justify-between gap-3">
            <View className="flex-1 gap-1">
                <Text className="font-orbitron text-[20px] text-[#111827]">{title}</Text>
                {!!subtitle && <Text className="font-syne text-[12px] text-[#6b7280]">{subtitle}</Text>}
            </View>
            {!!action && (
                <TouchableOpacity accessibilityRole="button" hitSlop={8} onPress={action.onPress}>
                    <Text className="font-syne-bold text-[12px] text-[#2563eb]">{action.label}</Text>
                </TouchableOpacity>
            )}
        </View>
    );
}
