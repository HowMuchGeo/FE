import { useEffect, useState } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { isAxiosError } from 'axios';
import PageLayout, { Card, StatusMessage, buttonClass, inputClass } from '../components/PageLayout';
import { changeUserPassword, updateUserProfile, userInfo } from '../api/user_api';
import { getNotificationSettings, updateNotificationSettings, type NotificationSettings } from '../api/notification_api';
import { formatPhoneNumber } from '../utils/phone';
import { isValidPassword, PASSWORD_RULE_TEXT } from '../utils/password';

type SettingsTab = 'account' | 'notifications';

const TABS: { value: SettingsTab; label: string }[] = [
    { value: 'account', label: '계정 설정' },
    { value: 'notifications', label: '알림 설정' },
];

//서버 오류 메시지 꺼내기 (CustomException 응답 : { success, message })
const serverMessage = (err: unknown, fallback: string) =>
    (isAxiosError(err) && typeof err.response?.data?.message === 'string' && err.response.data.message) || fallback;

//라벨 + 입력창
function Field({ id, label, error, hint, children }: {
    id: string;
    label: string;
    error?: string | null;
    hint?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex flex-col gap-2">
            <label htmlFor={id} className="text-label text-slate-800">{label}</label>
            <div className={`flex h-14 items-center gap-2 rounded-lg border bg-white px-4 ${
                error ? 'border-error' : 'border-slate-300 focus-within:border-brand-700 focus-within:ring-1 focus-within:ring-brand-700'
            }`}>
                {children}
            </div>
            {error ? <p className="text-caption text-error">{error}</p> : hint ? <p className="text-caption text-slate-500">{hint}</p> : null}
        </div>
    );
}

//기본 정보 (이름 변경)
function ProfileSection() {
    const [name, setName] = useState('');
    const [savedName, setSavedName] = useState('');
    const [phone, setPhone] = useState('');
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    useEffect(() => {
        userInfo()
            .then((user) => {
                setName(user.name);
                setSavedName(user.name);
                setPhone(formatPhoneNumber(user.phone_number));
            })
            .catch(() => setMessage({ type: 'error', text: '계정 정보를 불러오지 못했습니다.' }));
    }, []);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setSaving(true);
        setMessage(null);
        try {
            const updated = await updateUserProfile(name.trim());
            setName(updated.name);
            setSavedName(updated.name);
            setMessage({ type: 'success', text: '이름을 변경했습니다.' });
        } catch (err) {
            setMessage({ type: 'error', text: serverMessage(err, '이름을 변경하지 못했습니다.') });
        } finally {
            setSaving(false);
        }
    };

    return (
        <Card title="기본 정보" description="서비스와 조합 구성원 목록에 표시되는 정보입니다.">
            <form onSubmit={submit} className="flex flex-col gap-6">
                <Field id="settings-name" label="이름">
                    <input id="settings-name" value={name} maxLength={50} onChange={(event) => setName(event.target.value)} className={inputClass} />
                </Field>
                <Field id="settings-phone" label="휴대폰 번호" hint="휴대폰 번호는 로그인 아이디로 쓰여 변경할 수 없습니다.">
                    <input id="settings-phone" value={phone} readOnly className={`${inputClass} text-slate-500`} />
                </Field>
                {message && <StatusMessage type={message.type}>{message.text}</StatusMessage>}
                <div className="flex justify-end">
                    <button type="submit" disabled={saving || !name.trim() || name.trim() === savedName} className={buttonClass.primary}>
                        {saving ? '저장 중...' : '변경 사항 저장'}
                    </button>
                </div>
            </form>
        </Card>
    );
}

//비밀번호 변경
function PasswordSection() {
    const [current, setCurrent] = useState('');
    const [next, setNext] = useState('');
    const [confirm, setConfirm] = useState('');
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const nextError = next && !isValidPassword(next) ? PASSWORD_RULE_TEXT : null;
    const confirmError = confirm && confirm !== next ? '새 비밀번호가 일치하지 않습니다.' : null;
    const canSubmit = current !== '' && isValidPassword(next) && confirm === next && !saving;

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!canSubmit) return;
        setSaving(true);
        setMessage(null);
        try {
            await changeUserPassword(current, next);
            setCurrent('');
            setNext('');
            setConfirm('');
            setMessage({ type: 'success', text: '비밀번호를 변경했습니다. 다음 로그인부터 새 비밀번호를 사용해 주세요.' });
        } catch (err) {
            setMessage({ type: 'error', text: serverMessage(err, '비밀번호를 변경하지 못했습니다.') });
        } finally {
            setSaving(false);
        }
    };

    return (
        <Card title="비밀번호 변경" description="현재 비밀번호를 확인한 뒤 새 비밀번호로 변경합니다.">
            <form onSubmit={submit} className="flex flex-col gap-6">
                <Field id="settings-current-password" label="현재 비밀번호">
                    <input id="settings-current-password" type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} className={inputClass} />
                </Field>
                <Field id="settings-new-password" label="새 비밀번호" error={nextError} hint={PASSWORD_RULE_TEXT}>
                    <input id="settings-new-password" type="password" autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} className={inputClass} />
                </Field>
                <Field id="settings-confirm-password" label="새 비밀번호 확인" error={confirmError}>
                    <input id="settings-confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} className={inputClass} />
                </Field>
                {message && <StatusMessage type={message.type}>{message.text}</StatusMessage>}
                <div className="flex justify-end">
                    <button type="submit" disabled={!canSubmit} className={buttonClass.primary}>
                        {saving ? '변경 중...' : '비밀번호 변경'}
                    </button>
                </div>
            </form>
        </Card>
    );
}

//토글 스위치
function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange: (value: boolean) => void; disabled?: boolean; label: string }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-brand-700' : 'bg-slate-300'}`}
        >
            <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-[left] ${checked ? 'left-6' : 'left-1'}`} />
        </button>
    );
}

const NOTIFICATION_ITEMS: { key: keyof NotificationSettings; title: string; description: string }[] = [
    { key: 'organization', title: '조합 알림', description: '가입 신청, 가입 승인 · 거절, 구성원 탈퇴 · 제외 소식을 받습니다.' },
    { key: 'payment', title: '결제 알림', description: '크레딧 · 조합 플랜 결제가 완료되면 알려 드립니다.' },
];

//알림 수신 설정
function NotificationSection() {
    const [settings, setSettings] = useState<NotificationSettings | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        getNotificationSettings()
            .then(setSettings)
            .catch(() => setError('알림 설정을 불러오지 못했습니다.'));
    }, []);

    const change = async (key: keyof NotificationSettings, value: boolean) => {
        if (!settings) return;
        const previous = settings;
        const optimistic = { ...settings, [key]: value };
        setSettings(optimistic);
        setSaving(true);
        setError(null);
        try {
            setSettings(await updateNotificationSettings(optimistic));
        } catch {
            setSettings(previous);
            setError('알림 설정을 저장하지 못했습니다.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Card title="알림 수신 설정" description="끈 항목은 알림함에 새 알림이 쌓이지 않습니다. 변경 사항은 바로 저장됩니다.">
            {error && <StatusMessage type="error">{error}</StatusMessage>}
            <ul className="flex flex-col divide-y divide-slate-100">
                {NOTIFICATION_ITEMS.map((item) => (
                    <li key={item.key} className="flex items-center justify-between gap-6 py-5 first:pt-0 last:pb-0">
                        <div className="flex flex-col gap-1">
                            <span className="text-label text-slate-900">{item.title}</span>
                            <span className="text-body-md text-slate-600">{item.description}</span>
                        </div>
                        <Toggle
                            label={item.title}
                            checked={settings?.[item.key] ?? true}
                            disabled={!settings || saving}
                            onChange={(value) => void change(item.key, value)}
                        />
                    </li>
                ))}
            </ul>
        </Card>
    );
}

//설정 페이지 (/settings/account, /settings/notifications)
export default function SettingsPage() {
    const { tab } = useParams<{ tab: SettingsTab }>();
    const activeTab: SettingsTab = tab === 'notifications' ? 'notifications' : 'account';

    return (
        <PageLayout title="설정" description="계정 정보와 알림 수신 여부를 관리합니다.">
            <div className="grid grid-cols-[220px_1fr] items-start gap-8">
                <nav className="flex flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-card">
                    {TABS.map((item) => (
                        <NavLink
                            key={item.value}
                            to={`/settings/${item.value}`}
                            className={() =>
                                `flex h-11 items-center rounded-lg px-3 text-body-md transition-colors ${
                                    activeTab === item.value ? 'bg-sky-50 text-label text-brand-700' : 'text-slate-700 hover:bg-sky-50 hover:text-brand-700'
                                }`
                            }
                        >
                            {item.label}
                        </NavLink>
                    ))}
                </nav>

                <div className="flex flex-col gap-6">
                    {activeTab === 'account' ? (
                        <>
                            <ProfileSection />
                            <PasswordSection />
                        </>
                    ) : (
                        <NotificationSection />
                    )}
                </div>
            </div>
        </PageLayout>
    );
}
