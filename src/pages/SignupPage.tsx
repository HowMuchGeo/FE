/// <reference types="vite/client" />

import { useState } from 'react';
import ReCAPTCHA from 'react-google-recaptcha';
import { Link } from 'react-router-dom';
import { useSignupPage, type AccountType, type PlanCode } from '../hooks/useSignupPage';

const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
    { value: 'personal', label: '개인' },
    { value: 'leader', label: '조합장' },
];

const PLANS: { code: PlanCode; detail: string }[] = [
    { code: 'Standard', detail: '최대 100명 · 1개월 · ₩10,000' },
    { code: 'Pro', detail: '최대 1,000명 · 6개월 · ₩50,000' },
    { code: 'Premium', detail: '최대 2,000명 · 12개월 · ₩100,000' },
];

//입력창 테두리 : 오류 시 빨간색
const inputBorderClass = (hasError: boolean) => hasError
    ? 'border-error'
    : 'border-slate-300 focus-within:border-brand-700 focus-within:ring-1 focus-within:ring-brand-700';

interface FieldProps {
    id: string;
    label: string;
    error?: string | null;
    hint?: string;
    children: React.ReactNode;
}

//라벨 + 입력창 + 오류/안내 문구
function Field({ id, label, error, hint, children }: FieldProps) {
    return (
        <div className="flex flex-col gap-2">
            <label htmlFor={id} className="text-label text-slate-800">{label}</label>
            <div className={`flex h-14 items-center gap-2 rounded-lg border bg-white px-4 ${inputBorderClass(Boolean(error))}`}>
                {children}
            </div>
            {error ? (
                <p id={`${id}-message`} className="text-caption text-error">{error}</p>
            ) : hint ? (
                <p id={`${id}-message`} className="text-caption text-slate-500">{hint}</p>
            ) : null}
        </div>
    );
}

//비밀번호 보기/숨기기 버튼
function PasswordToggle({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
    return (
        <button
            type="button"
            aria-label={visible ? '비밀번호 숨기기' : '비밀번호 보기'}
            onClick={onToggle}
            className="cursor-pointer"
        >
            <img src={visible ? '/icons/login/eye-closed.svg' : '/icons/login/eye-open.svg'} alt="" />
        </button>
    );
}

const inputClass = 'min-w-0 flex-1 bg-transparent text-body-lg text-slate-700 outline-none placeholder:text-slate-500';

//회원가입 페이지
export default function SignupPage() {

    //SignupPage Hook 사용
    const {
        handleCaptchaChange,
        name,
        setName,
        phoneNumber,
        setPhoneNumber,
        setPassword,
        setPasswordCheck,
        accountType,
        setAccountType,
        planCode,
        setPlanCode,
        signupButtonAction,
        isFormValid,
        isSubmitting,
        errors,
    } = useSignupPage();

    const [showPassword, setShowPassword] = useState(false);
    const [showPasswordCheck, setShowPasswordCheck] = useState(false);

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-10">
            <div className="flex flex-col items-center gap-2 pb-8">
                <div className="size-14 bg-brand-800" />
                <p className="text-h3 text-brand-800">얼마GEO</p>
                <p className="text-body-md text-slate-600">재개발·재건축 사업 분석 서비스</p>
            </div>

            <main className="flex w-[480px] flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-10 shadow-card-md">
                <div className="flex flex-col gap-2">
                    <h1 className="text-h2 text-slate-900">회원가입</h1>
                    <p className="text-body-md text-slate-600">휴대폰 번호로 간편하게 가입하세요.</p>
                </div>

                <form className="flex flex-col gap-6" noValidate>
                    <fieldset className="flex flex-col gap-2">
                        <legend className="pb-2 text-label text-slate-800">계정 유형</legend>
                        <div className="grid grid-cols-2 gap-2">
                            {ACCOUNT_TYPES.map(({ value, label }) => {
                                const isSelected = accountType === value;
                                return (
                                    <button
                                        key={value}
                                        type="button"
                                        aria-pressed={isSelected}
                                        onClick={() => setAccountType(value)}
                                        className={`h-12 cursor-pointer rounded-lg border text-label transition-colors ${
                                            isSelected
                                                ? 'border-brand-700 bg-sky-50 text-brand-700'
                                                : 'border-slate-300 bg-white text-slate-600 hover:bg-sky-50'
                                        }`}
                                    >
                                        {label}
                                    </button>
                                );
                            })}
                        </div>
                    </fieldset>

                    <Field id="signup-name" label="이름">
                        <input
                            id="signup-name"
                            type="text"
                            autoComplete="name"
                            maxLength={50}
                            placeholder="이름을 입력하세요"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className={inputClass}
                        />
                    </Field>

                    <Field id="signup-phone" label="전화번호" error={errors.phoneNumber}>
                        <input
                            id="signup-phone"
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel"
                            placeholder="010-0000-0000"
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                            aria-invalid={Boolean(errors.phoneNumber)}
                            aria-describedby="signup-phone-message"
                            className={inputClass}
                        />
                    </Field>

                    <Field
                        id="signup-password"
                        label="비밀번호"
                        error={errors.password}
                        hint="5자 이상, 특수문자를 1개 이상 포함해 주세요."
                    >
                        <input
                            id="signup-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            placeholder="비밀번호를 입력하세요"
                            onChange={(e) => setPassword(e.target.value)}
                            aria-invalid={Boolean(errors.password)}
                            aria-describedby="signup-password-message"
                            className={inputClass}
                        />
                        <PasswordToggle visible={showPassword} onToggle={() => setShowPassword((prev) => !prev)} />
                    </Field>

                    <Field id="signup-password-check" label="비밀번호 확인" error={errors.passwordCheck}>
                        <input
                            id="signup-password-check"
                            type={showPasswordCheck ? 'text' : 'password'}
                            autoComplete="new-password"
                            placeholder="비밀번호를 한 번 더 입력하세요"
                            onChange={(e) => setPasswordCheck(e.target.value)}
                            aria-invalid={Boolean(errors.passwordCheck)}
                            aria-describedby="signup-password-check-message"
                            className={inputClass}
                        />
                        <PasswordToggle visible={showPasswordCheck} onToggle={() => setShowPasswordCheck((prev) => !prev)} />
                    </Field>

                    {accountType === 'leader' && (
                        <fieldset className="flex flex-col gap-2">
                            <legend className="pb-2 text-label text-slate-800">조합 플랜</legend>
                            <div className="flex flex-col gap-2">
                                {PLANS.map((plan) => {
                                    const isSelected = planCode === plan.code;
                                    return (
                                        <button
                                            key={plan.code}
                                            type="button"
                                            aria-pressed={isSelected}
                                            onClick={() => setPlanCode(plan.code)}
                                            className={`flex h-14 cursor-pointer items-center justify-between rounded-lg border px-4 text-left transition-colors ${
                                                isSelected
                                                    ? 'border-brand-700 bg-sky-50'
                                                    : 'border-slate-300 bg-white hover:bg-sky-50'
                                            }`}
                                        >
                                            <span className={`text-label ${isSelected ? 'text-brand-700' : 'text-slate-800'}`}>{plan.code}</span>
                                            <span className={`text-caption ${isSelected ? 'text-brand-700' : 'text-slate-600'}`}>{plan.detail}</span>
                                        </button>
                                    );
                                })}
                            </div>
                            <p className="text-caption text-slate-500">가입 후 로그인하면 선택한 플랜 결제 화면으로 이동합니다.</p>
                        </fieldset>
                    )}

                    <div className="flex justify-center">
                        <ReCAPTCHA
                            sitekey={import.meta.env.VITE_GOOGLE_RECAPTCHA_API}
                            onChange={handleCaptchaChange}
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={!isFormValid}
                        onClick={signupButtonAction}
                        className="h-14 w-full cursor-pointer rounded-lg bg-brand-700 text-label text-white transition-colors enabled:hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                    >
                        {isSubmitting ? '가입 중...' : '회원가입'}
                    </button>
                </form>

                <div className="flex items-center gap-4">
                    <span className="h-px flex-1 bg-slate-400" />
                    <span className="text-caption text-slate-400">이미 계정이 있으신가요?</span>
                    <span className="h-px flex-1 bg-slate-400" />
                </div>

                <Link
                    to="/login"
                    className="flex h-14 w-full items-center justify-center rounded-lg border border-slate-300 bg-white text-label text-brand-700 transition-colors hover:bg-sky-50"
                >
                    로그인
                </Link>
            </main>

            <footer className="pt-8">
                <p className="font-roboto-mono text-caption text-slate-400">© HowMuchGEO. All rights reserved.</p>
            </footer>
        </div>
    );
}
