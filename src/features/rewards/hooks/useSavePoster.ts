import { requireOptionalNativeModule } from 'expo'
import { useState } from 'react'
import { Alert } from 'react-native'

import { RewardItem } from '../types/reward'

/** A file name the phone will accept, from the artist's (keeps the extension). */
function safeName(item: Pick<RewardItem, 'id' | 'fileName'>): string {
    const cleaned = item.fileName.replace(/[^\w.\-]+/g, '_').replace(/^_+|_+$/g, '')
    return cleaned || `${item.id}.jpg`
}

/**
 * "Download poster" (Figma 10): fetch the signed file into the app's cache,
 * then add it to the phone's photos. Asks only for permission to ADD photos
 * (write-only), never to read the library.
 *
 * The signed link lasts an hour; if the page sat open longer the download
 * fails and the alert says to try again — leaving and reopening the item
 * fetches a fresh link.
 *
 * expo-media-library is loaded on the tap, not imported at the top: its index
 * calls `requireNativeModule` as it loads, which THROWS in a dev client built
 * before the package was added — and expo-router loads every route at start,
 * so a top-level import took the whole app down, not just this button.
 */
export function useSavePoster() {
    const [saving, setSaving] = useState(false)

    const save = async (item: Pick<RewardItem, 'id' | 'fileName' | 'url'>) => {
        if (!item.url || saving) return
        if (!requireOptionalNativeModule('ExpoMediaLibraryNext')) {
            Alert.alert('Update the app to save', 'This build of HitBox can’t save to your photos yet.')
            return
        }
        setSaving(true)
        try {
            const [{ File, Paths }, { Asset, requestPermissionsAsync }] = await Promise.all([
                import('expo-file-system'),
                import('expo-media-library'),
            ])
            const permission = await requestPermissionsAsync(true, ['photo'])
            if (!permission.granted) {
                Alert.alert('Allow access to save', 'Let HitBox add photos in Settings to save this poster.')
                return
            }
            const file = await File.downloadFileAsync(item.url, new File(Paths.cache, safeName(item)), { idempotent: true })
            await Asset.create(file.uri)
            Alert.alert('Saved to your photos')
        } catch {
            Alert.alert("Couldn't save the poster", 'Close it and open it again, then try once more.')
        } finally {
            setSaving(false)
        }
    }

    return { save, saving }
}
