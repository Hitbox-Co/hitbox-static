import { Lock, LockOpen } from 'lucide-react-native'
import { MotiView } from 'moti'
import React, { useEffect, useState } from 'react'
import { View } from 'react-native'

import { VIEWER } from './RewardViewerShell'

/** How long the closed lock shows before it springs open. */
const OPEN_AFTER_MS = 700

/**
 * The lock-unlock motion of Figma 12 ("Reward components & lock motion"): a
 * lime lock scales in, springs open, and sends out a slow pulse ring.
 * `onOpened` fires as it opens, so the page can bring in "Unlocked!".
 */
export default function UnlockBadge({ onOpened }: { onOpened?: () => void }) {
    const [open, setOpen] = useState(false)

    useEffect(() => {
        const timer = setTimeout(() => {
            setOpen(true)
            onOpened?.()
        }, OPEN_AFTER_MS)
        return () => clearTimeout(timer)
        // Once per mount: the motion is the moment of unlocking, not a reaction to props.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    return (
        <View className="size-24 items-center justify-center" accessible accessibilityLabel={open ? 'Unlocked' : 'Locked'}>
            {open && (
                <MotiView
                    from={{ scale: 1, opacity: 0.6 }}
                    animate={{ scale: 1.7, opacity: 0 }}
                    transition={{ type: 'timing', duration: 1400, loop: true, repeatReverse: false }}
                    style={{
                        position: 'absolute',
                        width: 64,
                        height: 64,
                        borderRadius: 14,
                        borderWidth: 2,
                        borderColor: VIEWER.lime,
                    }}
                />
            )}
            <MotiView
                from={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: open ? 1.08 : 1, opacity: 1 }}
                transition={{ type: 'spring', damping: 11 }}
                style={{
                    width: 64,
                    height: 64,
                    borderRadius: 14,
                    borderWidth: 2,
                    borderColor: VIEWER.lime,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(11,16,32,0.6)',
                }}
            >
                {open ? <LockOpen size={32} color={VIEWER.lime} /> : <Lock size={32} color={VIEWER.lime} />}
            </MotiView>
        </View>
    )
}
