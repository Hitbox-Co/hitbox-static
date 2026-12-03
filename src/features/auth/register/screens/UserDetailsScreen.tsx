import React, { useEffect } from 'react'
import { KeyboardAvoidingView, Platform } from 'react-native'

import { CheckoutShell } from '@/features/checkout/components/CheckoutParts'
import { armOnboarding } from '@/lib/onboarding-gate'
import RegistrationDetailsForm from '../components/RegistrationDetailsForm'

/**
 * Sign up with email — the details form, then the email code. Uses the app's
 * white page (back · HitBox · nothing), the same shell as Edit profile, so
 * signing up looks like the app it leads into.
 */
export default function UserDetailsScreen() {
    // Finishing registration lands on onboarding (see onboarding-gate).
    useEffect(() => {
        armOnboarding()
    }, [])

    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-white">
            <CheckoutShell showBag={false}>
                <RegistrationDetailsForm />
            </CheckoutShell>
        </KeyboardAvoidingView>
    )
}
