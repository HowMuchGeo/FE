/// <reference types="vite/client" />

import { useState, type ReactNode } from 'react';
import ReCAPTCHA from 'react-google-recaptcha';
import { Link, useNavigate } from 'react-router-dom';
import { TERMS, useSignupPage } from '../hooks/useSignupPage';
import Modal from '../components/Modal';
import { isValidPassword, PASSWORD_RULE_TEXT } from '../utils/password';

const inputBox = (hasError: boolean) => `flex h-14 items-center gap-2 rounded-lg border bg-white px-4 ${
    hasError ? 'border-error' : 'border-slate-300 focus-within:border-brand-700 focus-within:ring-1 focus-within:ring-brand-700'
}`;
const inputClass = 'min-w-0 flex-1 bg-transparent text-body-lg text-slate-700 outline-none placeholder:text-slate-500';

//라벨 + 입력칸 + 안내
function Field({ id, label, hint, error, success, children }: {
    id: string;
    label: string;
    hint?: string;
    error?: string | null;
    success?: string | null;
    children: ReactNode;
}) {
    return (
        <div className="flex flex-col gap-2">
            <label htmlFor={id} className="text-label text-slate-800">{label}</label>
            {children}
            {error ? <p className="text-caption text-error">{error}</p>
                : success ? <p className="text-caption text-brand-700">{success}</p>
                    : hint ? <p className="text-caption text-slate-500">{hint}</p> : null}
        </div>
    );
}

//동의 체크박스 (로그인 페이지 「로그인 상태 유지」 와 같은 모양)
function Check({ checked, onChange, children, strong }: { checked: boolean; onChange: () => void; children: ReactNode; strong?: boolean }) {
    return (
        <label className={`flex cursor-pointer items-center gap-2 ${strong ? 'text-label text-slate-900' : 'text-body-md text-slate-700'}`}>
            <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
            <span className="size-5 shrink-0 rounded border border-slate-700 bg-white peer-checked:hidden" />
            <img src="/icons/login/checkbox-checked.svg" alt="" className="hidden size-5 shrink-0 peer-checked:block" />
            {children}
        </label>
    );
}

function PasswordToggle({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
    return (
        <button type="button" aria-label={visible ? '비밀번호 숨기기' : '비밀번호 보기'} onClick={onToggle} className="cursor-pointer">
            <img src={visible ? '/icons/login/eye-closed.svg' : '/icons/login/eye-open.svg'} alt="" />
        </button>
    );
}

//회원가입 페이지 (개인 계정. 조합장은 가입 후 플랜을 결제하면 된다)
export default function SignupPage() {
    const navigate = useNavigate();
    const s = useSignupPage();
    const [openTerm, setOpenTerm] = useState<string | null>(null);
    const [showPassword, setShowPassword] = useState(false);
    const [showPasswordCheck, setShowPasswordCheck] = useState(false);

    const passwordError = s.password && !isValidPassword(s.password) ? PASSWORD_RULE_TEXT : null;
    const passwordCheckError = s.passwordCheck && s.passwordCheck !== s.password ? '비밀번호가 일치하지 않습니다' : null;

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
                    <p className="text-body-md text-slate-600">휴대폰 번호로 개인 계정을 만듭니다.</p>
                </div>

                <form className="flex flex-col gap-6" noValidate>
                    {/* 약관 동의 */}
                    <fieldset className="flex flex-col gap-3 rounded-lg border border-slate-200 p-4">
                        <legend className="sr-only">약관 동의</legend>
                        <Check checked={s.allAgreed} onChange={s.toggleAll} strong>약관 전체 동의</Check>
                        <div className="h-px bg-slate-200" />
                        {TERMS.map((term) => (
                            <div key={term.key} className="flex flex-col gap-2">
                                <div className="flex items-center justify-between gap-2">
                                    <Check checked={s.agreements[term.key]} onChange={() => s.toggleAgreement(term.key)}>{term.title}</Check>
                                    <button
                                        type="button"
                                        onClick={() => setOpenTerm(openTerm === term.key ? null : term.key)}
                                        aria-expanded={openTerm === term.key}
                                        className="shrink-0 cursor-pointer text-caption-bold text-brand-700"
                                    >
                                        {openTerm === term.key ? '닫기' : '보기'}
                                    </button>
                                </div>
                                {openTerm === term.key && (
                                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-caption text-slate-600">{term.body}</p>
                                )}
                            </div>
                        ))}
                    </fieldset>

                    {/* 개인정보 */}
                    <div className="grid grid-cols-[1fr_120px] gap-3">
                        <Field id="signup-name" label="이름">
                            <div className={inputBox(false)}>
                                <input id="signup-name" type="text" autoComplete="name" maxLength={50} placeholder="이름" value={s.name} onChange={(e) => s.setName(e.target.value)} className={inputClass} />
                            </div>
                        </Field>
                        <Field id="signup-age" label="나이">
                            <div className={inputBox(false)}>
                                <input
                                    id="signup-age"
                                    type="number"
                                    inputMode="numeric"
                                    min={1}
                                    max={120}
                                    placeholder="나이"
                                    value={s.age}
                                    onChange={(e) => s.setAge(e.target.value.replace(/\D/g, '').slice(0, 3))}
                                    className={inputClass}
                                />
                                <span className="text-body-md text-slate-500">세</span>
                            </div>
                        </Field>
                    </div>

                    {/* 전화번호 + 중복 확인 */}
                    <Field
                        id="signup-phone"
                        label="전화번호"
                        hint="회원가입 아이디로 사용됩니다."
                        error={s.phoneCheck === 'taken' ? '이미 가입된 계정입니다.' : null}
                        success={s.phoneCheck === 'available' ? '사용할 수 있는 전화번호입니다.' : null}
                    >
                        <div className="flex gap-2">
                            <div className={`${inputBox(s.phoneCheck === 'taken')} flex-1`}>
                                <input
                                    id="signup-phone"
                                    type="tel"
                                    inputMode="numeric"
                                    autoComplete="tel"
                                    placeholder="010-0000-0000"
                                    value={s.phoneNumber}
                                    onChange={(e) => s.setPhoneNumber(e.target.value)}
                                    className={inputClass}
                                />
                                {s.phoneCheck === 'available' && <span className="text-label text-brand-700" aria-label="중복 확인 완료">✓</span>}
                            </div>
                            <button
                                type="button"
                                onClick={() => void s.checkPhone()}
                                disabled={s.phoneCheck === 'checking' || s.phoneCheck === 'available'}
                                className="h-14 w-[96px] shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white text-label text-brand-700 transition-colors hover:bg-sky-50 disabled:cursor-default disabled:text-slate-400"
                            >
                                {s.phoneCheck === 'checking' ? '확인 중' : s.phoneCheck === 'available' ? '확인 완료' : '중복 확인'}
                            </button>
                        </div>
                    </Field>

                    {/* 비밀번호 */}
                    <Field id="signup-password" label="비밀번호" hint={PASSWORD_RULE_TEXT} error={passwordError}>
                        <div className={inputBox(Boolean(passwordError))}>
                            <input
                                id="signup-password"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                placeholder="비밀번호를 입력하세요"
                                value={s.password}
                                onChange={(e) => s.setPassword(e.target.value)}
                                className={inputClass}
                            />
                            <PasswordToggle visible={showPassword} onToggle={() => setShowPassword((prev) => !prev)} />
                        </div>
                    </Field>
                    <Field id="signup-password-check" label="비밀번호 다시 입력" error={passwordCheckError}>
                        <div className={inputBox(Boolean(passwordCheckError))}>
                            <input
                                id="signup-password-check"
                                type={showPasswordCheck ? 'text' : 'password'}
                                autoComplete="new-password"
                                placeholder="비밀번호를 한 번 더 입력하세요"
                                value={s.passwordCheck}
                                onChange={(e) => s.setPasswordCheck(e.target.value)}
                                className={inputClass}
                            />
                            <PasswordToggle visible={showPasswordCheck} onToggle={() => setShowPasswordCheck((prev) => !prev)} />
                        </div>
                    </Field>

                    <div className="flex justify-center">
                        <ReCAPTCHA sitekey={import.meta.env.VITE_GOOGLE_RECAPTCHA_API} onChange={s.handleCaptchaChange} />
                    </div>

                    <button
                        type="submit"
                        disabled={s.isSubmitting}
                        onClick={s.signupButtonAction}
                        className="h-14 w-full cursor-pointer rounded-lg bg-brand-700 text-label text-white transition-colors enabled:hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                    >
                        {s.isSubmitting ? '가입 중...' : '회원 가입'}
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

            {s.completed && (
                <Modal
                    title="회원 가입이 완료되었습니다."
                    actions={
                        <button
                            type="button"
                            autoFocus
                            onClick={() => navigate('/login', { replace: true })}
                            className="h-12 flex-1 cursor-pointer rounded-lg bg-brand-700 text-label text-white transition-colors hover:bg-brand-800"
                        >
                            로그인 하러 가기
                        </button>
                    }
                >
                    가입한 전화번호와 비밀번호로 로그인해 주세요.
                </Modal>
            )}
        </div>
    );
}
