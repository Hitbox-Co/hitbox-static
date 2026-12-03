import { useClerk, useSignUp } from '@clerk/clerk-expo'
import { zodResolver } from '@hookform/resolvers/zod'
import * as ImagePicker from 'expo-image-picker'
import { router } from 'expo-router'
import { Camera, Eye, EyeOff, User } from 'lucide-react-native'
import { View as MotiView } from 'moti'
import React, { useState } from 'react'
import { Control, Controller, useForm } from 'react-hook-form'
import { ActivityIndicator, Image, Text, TextInput, TouchableOpacity, View } from 'react-native'

import { Checkbox } from '@/components/ui/checkbox'
import { GroupedCard, PageIntro } from '@/features/checkout/components/CheckoutParts'
import { useValidateRegistration } from '../../api/validateRegistration'
import { getClerkErrorMessage } from '../../utils/clerk'
import { UserDetailsFormData, userDetailsSchema } from '../validation/registrationFormDetails'

export default function RegistrationDetailsForm() {
    const { signUp, setActive, isLoaded } = useSignUp()
    const clerk = useClerk()
    const validateRegistration = useValidateRegistration()

    // 'form' → collecting details, 'verify' → waiting for the email OTP
    const [step, setStep] = useState<'form' | 'verify'>('form')
    const [otpCode, setOtpCode] = useState('')
    const [isVerifying, setIsVerifying] = useState(false)
    const [apiError, setApiError] = useState<string | null>(null)
    const [showPassword, setShowPassword] = useState(false)

    // Ticking a box is not evidence the document was read, so opening each one is
    // its own precondition for submitting. Both screens are pushed on top of this
    // form rather than replacing it, so the form stays mounted and these survive
    // the detour.
    const [termsOpened, setTermsOpened] = useState(false)
    const [privacyOpened, setPrivacyOpened] = useState(false)

    const openTerms = () => {
        setTermsOpened(true)
        router.push('/terms-of-use')
    }

    const openPrivacy = () => {
        setPrivacyOpened(true)
        router.push('/privacy-policy')
    }

    /** Documents the user still has to open — drives the hint and the gate. */
    const unopenedDocuments = [
        !termsOpened && 'Terms of Use',
        !privacyOpened && 'Privacy Policy',
    ].filter(Boolean) as string[]

    const {
        control,
        handleSubmit,
        setError,
        setValue,
        watch,
        getValues,
        formState: { errors, isSubmitting },
    } = useForm<UserDetailsFormData>({
        resolver: zodResolver(userDetailsSchema),
        defaultValues: {
            profileImage: '',
            firstName: '',
            lastName: '',
            username: '',
            email: '',
            password: '',
            countryCode: '+1',
            phoneNumber: '',
            acceptPrivacyPolicy: false,
            acceptTermsAndConditions: false,
        },
    })

    const profileImage = watch('profileImage')

    const pickImage = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync()
        if (status !== 'granted') {
            alert('Sorry, we need camera roll permissions to make this work!')
            return
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
            base64: true,
        })

        if (!result.canceled && result.assets[0].uri) {
            const asset = result.assets[0]
            // Keep a data URI so it previews locally and uploads straight to Clerk
            const value = asset.base64
                ? `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`
                : asset.uri
            setValue('profileImage', value, { shouldValidate: true })
        }
    }

    // Maps the form onto Clerk's sign-up. The Clerk instance only accepts
    // email + password as native sign-up params (username / first / last name
    // attributes are disabled in the Clerk dashboard), so everything else
    // travels in unsafeMetadata. Clerk's user.created webhook then projects
    // these onto the backend User row (email, username, first/last name).
    const onSubmit = async (data: UserDetailsFormData) => {
        if (!isLoaded) return
        setApiError(null)

        // Backend pre-check (POST /auth/registration/validate): same email and
        // name rules as the API, and whether the email is already registered.
        // It creates nothing, and if it cannot be reached sign-up carries on —
        // Clerk is the authority.
        const check = await validateRegistration({
            email: data.email,
            username: data.username,
            firstName: data.firstName,
            lastName: data.lastName,
        })
        if (check.kind === 'email_taken') {
            setApiError('An account with this email already exists. Sign in instead?')
            return
        }
        if (check.kind === 'invalid') {
            const messages = Object.entries(check.fieldErrors)
            // Field names the form has go under their input; anything else is shown as one line.
            const unplaced: string[] = []
            for (const [field, message] of messages) {
                if (field in data) setError(field as keyof UserDetailsFormData, { type: 'server', message })
                else unplaced.push(message)
            }
            if (unplaced.length > 0 || messages.length === 0) {
                setApiError(unplaced.join(' ') || 'Please check your details and try again.')
            }
            return
        }
        // The API's normalised email (trimmed, lowercased) is what goes to Clerk.
        const emailAddress = check.kind === 'ok' ? check.email : data.email

        try {
            await signUp.create({
                emailAddress,
                password: data.password,
                unsafeMetadata: {
                    username: data.username,
                    firstName: data.firstName,
                    lastName: data.lastName,
                    phoneNumber: `${data.countryCode}${data.phoneNumber}`,
                    acceptedTermsAndConditions: data.acceptTermsAndConditions,
                    acceptedPrivacyPolicy: data.acceptPrivacyPolicy,
                },
            })

            await signUp.prepareEmailAddressVerification({ strategy: 'email_code' })
            setStep('verify')
        } catch (err) {
            setApiError(getClerkErrorMessage(err))
        }
    }

    const onVerify = async () => {
        if (!isLoaded || otpCode.length !== 6) {
            setApiError('Enter the 6-digit code from your email.')
            return
        }
        setApiError(null)
        setIsVerifying(true)

        try {
            const attempt = await signUp.attemptEmailAddressVerification({ code: otpCode })

            if (attempt.status !== 'complete') {
                setApiError('Verification is incomplete. Please try again.')
                return
            }

            await setActive({ session: attempt.createdSessionId })

            // Avatar → Clerk profile image → synced to User.avatarUrl by the webhook
            const image = getValues('profileImage')
            if (image?.startsWith('data:') && clerk.user) {
                try {
                    await clerk.user.setProfileImage({ file: image })
                } catch {
                    // Non-fatal: account exists, avatar can be set later from the profile
                }
            }

            // New account → welcome/onboarding, which hands on to Discover.
            router.replace('/(auth)/onboarding' as never)
        } catch (err) {
            setApiError(getClerkErrorMessage(err))
        } finally {
            setIsVerifying(false)
        }
    }

    if (step === 'verify') {
        return (
            <>
                <PageIntro title="Verify your email" subtitle={`We sent a 6-digit code to ${getValues('email')}.`} />

                <Field label="Code">
                    <TextInput
                        accessibilityLabel="6-digit code"
                        className={`${inputClass(false)} text-center text-[20px] tracking-[8px]`}
                        placeholder="000000"
                        placeholderTextColor="#9ca3af"
                        keyboardType="number-pad"
                        autoComplete="one-time-code"
                        textContentType="oneTimeCode"
                        maxLength={6}
                        value={otpCode}
                        onChangeText={setOtpCode}
                    />
                </Field>

                {apiError && <Text className="text-center font-syne text-[12px] text-[#dc2626]">{apiError}</Text>}

                <View className="gap-4">
                    <PrimaryButton label="Verify & Create Account" busy={isVerifying} onPress={onVerify} />
                    <TouchableOpacity
                        accessibilityRole="button"
                        className="items-center"
                        hitSlop={8}
                        onPress={async () => {
                            setApiError(null)
                            try {
                                await signUp?.prepareEmailAddressVerification({ strategy: 'email_code' })
                            } catch (err) {
                                setApiError(getClerkErrorMessage(err))
                            }
                        }}
                    >
                        <Text className="font-syne-bold text-[13px] text-[#2563eb]">Resend code</Text>
                    </TouchableOpacity>
                </View>
            </>
        )
    }

    const blocked = isSubmitting || unopenedDocuments.length > 0

    return (
        <>
            <PageIntro
                title="Create your account"
                subtitle="A few details and you're in. Your username is how collectors find you."
            />

            {/* --- Profile photo (optional) --- */}
            <View className="items-center">
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={profileImage ? 'Change profile photo' : 'Add a profile photo'}
                    onPress={pickImage}
                    activeOpacity={0.9}
                >
                    <View className="h-28 w-28 items-center justify-center overflow-hidden rounded-full border-[3px] border-[#2563eb] bg-[#eff6ff]">
                        {profileImage ? (
                            <Image source={{ uri: profileImage }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                        ) : (
                            <User size={44} color="#93c5fd" />
                        )}
                    </View>
                    <View className="absolute bottom-0 right-0 rounded-full border-2 border-white bg-[#2563eb] p-2">
                        <Camera size={16} color="#fff" />
                    </View>
                </TouchableOpacity>
                <Text className="mt-3 font-syne text-[11px] text-[#6b7280]">
                    {profileImage ? 'Tap to change your photo' : 'Tap to add a photo · optional'}
                </Text>
            </View>

            {/* --- Who you are --- */}
            <GroupedCard>
                <View className="flex-row gap-3">
                    <View className="flex-1">
                        <Field label="First Name" error={errors.firstName?.message}>
                            <Controller
                                control={control}
                                name="firstName"
                                render={({ field: { onChange, onBlur, value } }) => (
                                    <TextInput
                                        className={inputClass(!!errors.firstName)}
                                        placeholder="John"
                                        placeholderTextColor="#9ca3af"
                                        autoComplete="given-name"
                                        textContentType="givenName"
                                        onBlur={onBlur}
                                        onChangeText={onChange}
                                        value={value}
                                    />
                                )}
                            />
                        </Field>
                    </View>
                    <View className="flex-1">
                        <Field label="Last Name" error={errors.lastName?.message}>
                            <Controller
                                control={control}
                                name="lastName"
                                render={({ field: { onChange, onBlur, value } }) => (
                                    <TextInput
                                        className={inputClass(!!errors.lastName)}
                                        placeholder="Doe"
                                        placeholderTextColor="#9ca3af"
                                        autoComplete="family-name"
                                        textContentType="familyName"
                                        onBlur={onBlur}
                                        onChangeText={onChange}
                                        value={value}
                                    />
                                )}
                            />
                        </Field>
                    </View>
                </View>

                <Field label="Username" error={errors.username?.message}>
                    <Controller
                        control={control}
                        name="username"
                        render={({ field: { onChange, onBlur, value } }) => (
                            <TextInput
                                className={inputClass(!!errors.username)}
                                placeholder="johndoe123"
                                placeholderTextColor="#9ca3af"
                                autoCapitalize="none"
                                autoCorrect={false}
                                autoComplete="username-new"
                                textContentType="username"
                                onBlur={onBlur}
                                onChangeText={onChange}
                                value={value}
                            />
                        )}
                    />
                </Field>
            </GroupedCard>

            {/* --- How you sign in --- */}
            <GroupedCard>
                <Field label="Email" error={errors.email?.message}>
                    <Controller
                        control={control}
                        name="email"
                        render={({ field: { onChange, onBlur, value } }) => (
                            <TextInput
                                className={inputClass(!!errors.email)}
                                placeholder="john@example.com"
                                placeholderTextColor="#9ca3af"
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoCorrect={false}
                                autoComplete="email"
                                textContentType="emailAddress"
                                onBlur={onBlur}
                                onChangeText={onChange}
                                value={value}
                            />
                        )}
                    />
                </Field>

                <Field label="Password" error={errors.password?.message}>
                    <Controller
                        control={control}
                        name="password"
                        render={({ field: { onChange, onBlur, value } }) => (
                            <View className="justify-center">
                                <TextInput
                                    className={`${inputClass(!!errors.password)} pr-12`}
                                    placeholder="At least 8 characters"
                                    placeholderTextColor="#9ca3af"
                                    secureTextEntry={!showPassword}
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    autoComplete="new-password"
                                    textContentType="newPassword"
                                    onBlur={onBlur}
                                    onChangeText={onChange}
                                    value={value}
                                />
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                                    hitSlop={12}
                                    className="absolute right-[14px]"
                                    onPress={() => setShowPassword(!showPassword)}
                                >
                                    {showPassword ? <EyeOff size={18} color="#6b7280" /> : <Eye size={18} color="#6b7280" />}
                                </TouchableOpacity>
                            </View>
                        )}
                    />
                </Field>

                <Field label="Phone Number" error={errors.countryCode?.message ?? errors.phoneNumber?.message}>
                    <View className="flex-row gap-2">
                        <View className="w-[76px]">
                            <Controller
                                control={control}
                                name="countryCode"
                                render={({ field: { onChange, onBlur, value } }) => (
                                    <TextInput
                                        accessibilityLabel="Country code"
                                        className={`${inputClass(!!errors.countryCode)} text-center`}
                                        placeholder="+1"
                                        placeholderTextColor="#9ca3af"
                                        keyboardType="phone-pad"
                                        onBlur={onBlur}
                                        onChangeText={onChange}
                                        value={value}
                                    />
                                )}
                            />
                        </View>
                        <View className="flex-1">
                            <Controller
                                control={control}
                                name="phoneNumber"
                                render={({ field: { onChange, onBlur, value } }) => (
                                    <TextInput
                                        accessibilityLabel="Phone number"
                                        className={inputClass(!!errors.phoneNumber)}
                                        placeholder="1234567890"
                                        placeholderTextColor="#9ca3af"
                                        keyboardType="phone-pad"
                                        autoComplete="tel"
                                        textContentType="telephoneNumber"
                                        onBlur={onBlur}
                                        onChangeText={onChange}
                                        value={value}
                                    />
                                )}
                            />
                        </View>
                    </View>
                </Field>
            </GroupedCard>

            {/* --- Legal --- */}
            <View className="gap-4 px-1">
                <LegalCheck
                    control={control}
                    name="acceptTermsAndConditions"
                    error={errors.acceptTermsAndConditions?.message}
                    lead="I agree to the"
                    link="Terms of Use"
                    onOpen={openTerms}
                />
                <LegalCheck
                    control={control}
                    name="acceptPrivacyPolicy"
                    error={errors.acceptPrivacyPolicy?.message}
                    lead="I accept the"
                    link="Privacy Policy"
                    onOpen={openPrivacy}
                />
            </View>

            <View className="gap-3">
                {apiError && <Text className="text-center font-syne text-[12px] text-[#dc2626]">{apiError}</Text>}

                {/* Says which document is still unopened — a disabled button with no
                    explanation reads as a broken form. */}
                {unopenedDocuments.length > 0 && (
                    <Text className="text-center font-syne text-[11px] text-[#b45309]">
                        Open the {unopenedDocuments.join(' and ')} above to continue.
                    </Text>
                )}

                <PrimaryButton
                    label={isSubmitting ? 'Creating account...' : 'Submit'}
                    busy={false}
                    disabled={blocked}
                    onPress={handleSubmit(onSubmit)}
                />
            </View>
        </>
    )
}

/* ------------------------------------------------------------------ */
/* Pieces — the same field look as Edit profile                         */
/* ------------------------------------------------------------------ */

function inputClass(hasError: boolean) {
    return `rounded-[10px] border bg-white px-[14px] py-[13px] font-syne text-[14px] text-[#111827] ${hasError ? 'border-[#ef4444]' : 'border-[#dbeafe]'}`
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
    return (
        <View className="gap-[6px]">
            <Text className="font-syne-bold text-[11px] uppercase tracking-[0.5px] text-[#6b7280]">{label}</Text>
            {children}
            {error && <Text className="font-syne text-[12px] text-[#dc2626]">{error}</Text>}
        </View>
    )
}

function PrimaryButton({
    label,
    busy,
    disabled,
    onPress,
}: {
    label: string
    busy: boolean
    disabled?: boolean
    onPress: () => void
}) {
    const off = busy || !!disabled
    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ disabled: off, busy }}
            onPress={onPress}
            disabled={off}
            activeOpacity={0.85}
            className="h-[52px] items-center justify-center rounded-[30px] bg-black"
            style={{ opacity: disabled ? 0.4 : 1 }}
        >
            {busy ? <ActivityIndicator color="#fff" /> : <Text className="font-syne-bold text-[14px] text-white">{label}</Text>}
        </TouchableOpacity>
    )
}

/** One legal box: the checkbox is the acceptance; the link only opens the document. */
function LegalCheck({
    control,
    name,
    error,
    lead,
    link,
    onOpen,
}: {
    control: Control<UserDetailsFormData>
    name: 'acceptTermsAndConditions' | 'acceptPrivacyPolicy'
    error?: string
    lead: string
    link: string
    onOpen: () => void
}) {
    return (
        <MotiView
            animate={{ scale: error ? [1, 1.02, 1] : 1 }}
            transition={{ type: 'timing', duration: 250 }}
            className="flex-row items-start gap-3"
        >
            <Controller
                control={control}
                name={name}
                render={({ field: { value, onChange } }) => (
                    <Checkbox
                        checked={value}
                        onCheckedChange={onChange}
                        accessibilityLabel={`${lead} ${link}`}
                        className="mt-0.5 size-[18px] border-[#93c5fd] bg-white"
                        checkedClassName="border-[#2563eb]"
                        indicatorClassName="bg-[#2563eb]"
                        iconClassName="text-white"
                    />
                )}
            />
            <View className="flex-1">
                <Text className="font-syne text-[13px] leading-5 text-[#374151]">
                    {lead}{' '}
                    {/* Read-only detour: the checkbox stays the acceptance control. */}
                    <Text accessibilityRole="link" onPress={onOpen} className="font-syne-bold text-[#2563eb] underline">
                        {link}
                    </Text>
                </Text>
                {error && <Text className="mt-1 font-syne text-[12px] text-[#dc2626]">{error}</Text>}
            </View>
        </MotiView>
    )
}
