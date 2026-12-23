'use client';

import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { cn } from '@/libs/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSeparator } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { GoogleAuthButton } from '@/components/google-auth-button';
import { TurnstileWidget } from '@/components/ui/turnstile';
import { loginSchema, type TLoginRequest } from '@/contracts';
import { useLogin, useGoogleAuth } from '@/features/auth/hooks/use-auth';
import { ApiError } from '@/libs/api';

export const LoginWrapper = () => {
	const [turnstileToken, setTurnstileToken] = useState('');
	const turnstileRef = useRef<{ reset: () => void } | null>(null);
	const t = useTranslations('auth');
	const tLogin = useTranslations('auth.login');

	const {
		register,
		handleSubmit,
		formState: { errors },
		setError,
	} = useForm<TLoginRequest>({
		resolver: zodResolver(loginSchema),
		defaultValues: {
			// Prefilled with the admin account created by `src/server/databases/seed.ts`
			// so this template is easy to log into out of the box.
			email: 'admin@gmail.com',
			password: 'password',
		},
	});

	const { mutate, isPending } = useLogin({
		onSuccess: () => {
			toast.success(tLogin('successTitle'), { description: tLogin('successDescription') });
		},
		onError: (error) => {
			if (error instanceof ApiError) {
				if (error.isValidationError()) {
					const emailErrors = error.getFieldErrors('email');
					const passwordErrors = error.getFieldErrors('password');

					if (emailErrors.length > 0) {
						setError('email', { message: emailErrors[0] });
					}
					if (passwordErrors.length > 0) {
						setError('password', { message: passwordErrors[0] });
					}
				} else {
					toast.error(tLogin('errorTitle'), { description: error.message });
				}
			} else {
				toast.error(tLogin('errorTitle'), { description: tLogin('genericError') });
			}
		},
	});

	const { mutate: googleAuthMutate } = useGoogleAuth({
		onError: (error) => {
			toast.error(t('googleErrorTitle'), { description: error.message });
		},
	});

	const onSubmit = (values: TLoginRequest) => {
		mutate({ ...values, cf_turnstile_token: turnstileToken || undefined });
		turnstileRef.current?.reset();
		setTurnstileToken('');
	};

	const handleGoogleSuccess = (credential: string) => {
		googleAuthMutate({ token: credential });
	};

	const handleGoogleError = (error: string) => {
		toast.error(t('googleErrorTitle'), { description: error });
	};

	return (
		<div className={cn('flex flex-col gap-6')}>
			<Link href="/" className="flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
				<ArrowLeft size={16} />
				{t('backToHome')}
			</Link>
			<Card className="overflow-hidden p-0">
				<CardContent className="grid p-0 md:grid-cols-12">
					{/* eslint-disable-next-line react-hooks/refs -- onSubmit only reads turnstileRef.current inside the submit event handler itself, never during render */}
					<form className="p-6 md:p-8 lg:p-10 md:col-span-7" onSubmit={handleSubmit(onSubmit)}>
						<FieldGroup>
							<div className="flex flex-col items-center gap-2 text-center">
								<h1 className="text-2xl font-bold">{tLogin('welcomeBack')}</h1>
								<p className="text-muted-foreground text-balance">{tLogin('subtitle')}</p>
							</div>

							<Field>
								<FieldLabel htmlFor="email">{tLogin('email')}</FieldLabel>
								<Input id="email" type="email" placeholder="m@example.com" {...register('email')} />
								<FieldError errors={[errors.email]} />
							</Field>

							<Field>
								<div className="flex items-center">
									<FieldLabel htmlFor="password">{tLogin('password')}</FieldLabel>
									<Link href="/forgot-password" className="ml-auto text-sm underline-offset-2 hover:underline">
										{tLogin('forgotPassword')}
									</Link>
								</div>
								<PasswordInput id="password" {...register('password')} />
								<FieldError errors={[errors.password]} />
							</Field>

							<Button type="submit" disabled={isPending} className="w-full">
								{isPending ? tLogin('submitting') : tLogin('submit')}
							</Button>

							<TurnstileWidget
								onVerify={setTurnstileToken}
								onExpire={() => setTurnstileToken('')}
								onError={() => setTurnstileToken('')}
								widgetRef={turnstileRef}
							/>

							<FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">{t('orContinueWith')}</FieldSeparator>

							<GoogleAuthButton mode="login" onSuccess={handleGoogleSuccess} onError={handleGoogleError} />

							<FieldDescription className="text-center">
								{tLogin('noAccount')}{' '}
								<Link href="/register" className="underline underline-offset-4">
									{tLogin('signUp')}
								</Link>
							</FieldDescription>
						</FieldGroup>
					</form>
					<div className="bg-muted relative hidden md:col-span-5 md:block overflow-hidden">
						<img
							src="https://images.unsplash.com/photo-1556740738-b6a63e27c4df?q=80&w=1000&auto=format&fit=crop"
							alt="Login"
							className="absolute inset-0 h-full w-full object-cover dark:brightness-[0.7]"
						/>
					</div>
				</CardContent>
			</Card>
			<FieldDescription className="px-6 text-center">
				{t.rich('termsAgreement', {
					terms: (chunks) => <Link href="/terms-of-service">{chunks}</Link>,
					privacy: (chunks) => <Link href="/privacy-policy">{chunks}</Link>,
				})}
			</FieldDescription>
		</div>
	);
};
