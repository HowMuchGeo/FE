import type { ReactNode } from 'react';
import Gnb from './Gnb';

//GNB 아래 본문 페이지 공통 레이아웃 (홈과 같은 여백 · 타이포)
interface PageLayoutProps {
    title: string;
    description?: string;
    actions?: ReactNode;
    children: ReactNode;
}

export default function PageLayout({ title, description, actions, children }: PageLayoutProps) {
    return (
        <div className="min-h-screen bg-white text-slate-900">
            <Gnb />
            <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-20 py-10">
                <div className="flex items-end justify-between gap-6">
                    <div className="flex flex-col gap-2">
                        <h1 className="text-h2 text-slate-900">{title}</h1>
                        {description && <p className="text-body-md text-slate-600">{description}</p>}
                    </div>
                    {actions}
                </div>
                {children}
            </main>
        </div>
    );
}

//카드 영역 (홈 RegionSearch 와 같은 스타일)
export function Card({ title, description, actions, children, className = '' }: {
    title?: string;
    description?: string;
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    return (
        <section className={`flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white px-8 py-7 shadow-card ${className}`}>
            {(title || actions) && (
                <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-col gap-1.5">
                        {title && <h2 className="text-h4 text-slate-900">{title}</h2>}
                        {description && <p className="text-body-md text-slate-600">{description}</p>}
                    </div>
                    {actions}
                </div>
            )}
            {children}
        </section>
    );
}

//알림 문구 (성공 · 오류)
export function StatusMessage({ type, children }: { type: 'success' | 'error'; children: ReactNode }) {
    return type === 'success' ? (
        <p role="status" className="rounded-lg bg-sky-50 px-4 py-3 text-body-md text-brand-700">{children}</p>
    ) : (
        <p role="alert" className="rounded-lg bg-error-50 px-4 py-3 text-body-md text-error">{children}</p>
    );
}

//빈 목록 안내
export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
    return (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-8 py-14 text-center">
            <p className="text-title-sm text-slate-700">{title}</p>
            {description && <p className="text-body-md text-slate-500">{description}</p>}
            {action && <div className="pt-3">{action}</div>}
        </div>
    );
}

//버튼 스타일 (로그인 · 홈과 동일 토큰)
export const buttonClass = {
    primary: 'inline-flex h-12 cursor-pointer items-center justify-center rounded-lg bg-brand-700 px-5 text-label text-white transition-colors enabled:hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400',
    secondary: 'inline-flex h-12 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-label text-brand-700 transition-colors hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-50',
    danger: 'inline-flex h-12 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-label text-error transition-colors hover:bg-error-50 disabled:cursor-not-allowed disabled:opacity-50',
    small: 'inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-caption-bold text-slate-700 transition-colors hover:bg-sky-50 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-50',
};

//입력창 스타일
export const inputWrapperClass = 'flex h-14 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 focus-within:border-brand-700 focus-within:ring-1 focus-within:ring-brand-700';
export const inputClass = 'min-w-0 flex-1 bg-transparent text-body-lg text-slate-700 outline-none placeholder:text-slate-500';

//날짜 표시 (2026. 11. 30.)
export const formatDate = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('ko-KR') : '-');
export const formatDateTime = (iso: string | null | undefined) =>
    iso ? new Date(iso).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }) : '-';
