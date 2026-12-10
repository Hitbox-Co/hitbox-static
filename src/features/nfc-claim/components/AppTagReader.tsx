import { router } from 'expo-router';
import { useEffect } from 'react';
import { Alert, Platform } from 'react-native';

import { describeTagProblem, type TagReading } from '@/lib/ndef-tap';
import { startTagListener } from '@/lib/nfc';
import { tapIdentity, type TapUrl } from '@/lib/tap-url';

/**
 * Reads HitBox tags on every screen while the app is open (Android), so a tap
 * works from anywhere — there is no Scan button in the tab bar any more.
 *
 * Without this, a tap with the app open is handed to Android, and newer Android
 * versions (16+) treat a tag's https link as a plain web link: it opens the
 * browser unless the website verifies the app (assetlinks.json). Reading the
 * tag in the app first avoids that on every Android version.
 *
 * A tap opens the same screen as a tag link opened from outside the app
 * (`/verify` → TapEntryScreen): signed in → claim; signed out → "Sign in &
 * claim" or "Just check it's genuine".
 *
 * The Scan screen (still reachable at /scan, e.g. "Verify authenticity" on a
 * product) stacks its own listener on top of this one while it is focused.
 *
 * Not on iOS: there, listening opens the system "Ready to Scan" sheet, so an
 * always-on reader would cover the app. iOS reads URL tags in the background
 * on its own and opens the app through its Universal Link.
 */
export default function AppTagReader() {
    useEffect(() => {
        if (Platform.OS !== 'android') return;
        return startTagListener({ onTap: openTap, onProblem: reportProblem });
    }, []);
    return null;
}

function openTap(tap: TapUrl) {
    router.push({ pathname: '/verify', params: { ...tapIdentity(tap), e: tap.e, c: tap.c } } as never);
}

/**
 * Speaks up only for a HitBox tag that is written wrongly or not counting. Any
 * other NFC tag or card (a bank card, someone else's sticker) is not ours, so
 * it is ignored rather than answered with an error.
 */
function reportProblem(reading: Exclude<TagReading, { kind: 'tap' }>) {
    const ours =
        reading.kind === 'repeated' ||
        (reading.kind === 'bad-url' &&
            (reading.reason === 'wrong-path' || reading.reason === 'bad-params' || reading.reason === 'static'));
    if (!ours) return;
    const { title, hint } = describeTagProblem(reading);
    Alert.alert(title, hint);
}
