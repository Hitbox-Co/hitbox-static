/**
 * While the app deliberately hands the screen to something else (Stripe's
 * payment sheet, the phone's PIN screen behind the unlock prompt), going to the
 * "background" is not the buyer leaving, so the biometric lock must not relock.
 * A counter, so overlapping flows nest.
 */
let paused = 0

export function isRelockPaused(): boolean {
    return paused > 0
}

export async function withoutRelock<T>(run: () => Promise<T>): Promise<T> {
    paused += 1
    try {
        return await run()
    } finally {
        paused -= 1
    }
}
