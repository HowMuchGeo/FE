import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageLayout, { Card, EmptyState, StatusMessage, buttonClass, formatDate, formatDateTime } from '../components/PageLayout';
import { userCredits, userInfo, type DailyCredits, type UserInfo } from '../api/user_api';
import { getOrganizationOverview, type OrganizationOverview } from '../api/organization_api';
import { getPaymentHistory, type PaymentHistoryItem } from '../api/payment_api';
import { getSavedAnalyses } from '../api/analysis_api';
import { formatPhoneNumber } from '../utils/phone';

const ROLE_LABELS: Record<UserInfo['role'], string> = {
    personal: '개인',
    leader: '조합장',
    member: '조합원',
};

const PAYMENT_STATUS: Record<PaymentHistoryItem['status'], { label: string; className: string }> = {
    approved: { label: '결제 완료', className: 'bg-sky-100 text-brand-700' },
    cancelled: { label: '결제 취소', className: 'bg-slate-100 text-slate-600' },
    failed: { label: '결제 실패', className: 'bg-error-50 text-error' },
};

//요약 카드 한 칸
function SummaryCard({ label, value, sub, action }: { label: string; value: string; sub?: string; action?: React.ReactNode }) {
    return (
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-8 py-7 shadow-card">
            <span className="text-caption-bold text-slate-500">{label}</span>
            <span className="text-h3 text-slate-900">{value}</span>
            {sub && <span className="text-caption text-slate-500">{sub}</span>}
            {action && <div className="mt-auto pt-2">{action}</div>}
        </section>
    );
}

//조합 상태 요약 문구
function organizationSummary(overview: OrganizationOverview | null): { value: string; sub: string } {
    if (!overview || overview.role === 'personal') return { value: '소속 없음', sub: '초대 코드로 가입하거나 조합을 만들 수 있습니다.' };
    if (overview.role === 'leader') {
        return {
            value: `${overview.plan_name ?? overview.plan_code ?? ''} 플랜`,
            sub: `조합장 · 만료 ${formatDate(overview.paid_until)}`,
        };
    }
    return {
        value: overview.organization_name ? `${overview.organization_name}님의 조합` : '가입한 조합',
        sub: overview.membership_status === 'active' ? `조합원 · 만료 ${formatDate(overview.paid_until)}` : '조합장 승인 대기 중',
    };
}

//내 프로필 페이지
export default function ProfilePage() {
    const [user, setUser] = useState<UserInfo | null>(null);
    const [credits, setCredits] = useState<(DailyCredits & { unlimited?: boolean }) | null>(null);
    const [organization, setOrganization] = useState<OrganizationOverview | null>(null);
    const [payments, setPayments] = useState<PaymentHistoryItem[]>([]);
    const [savedCount, setSavedCount] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        //하나가 실패해도 나머지는 보여준다
        Promise.allSettled([userInfo(), userCredits(), getOrganizationOverview(), getPaymentHistory(), getSavedAnalyses()])
            .then(([userResult, creditResult, organizationResult, paymentResult, savedResult]) => {
                if (userResult.status === 'fulfilled') setUser(userResult.value);
                else setError('계정 정보를 불러오지 못했습니다.');
                if (creditResult.status === 'fulfilled') setCredits(creditResult.value);
                if (organizationResult.status === 'fulfilled') setOrganization(organizationResult.value);
                if (paymentResult.status === 'fulfilled') setPayments(paymentResult.value);
                if (savedResult.status === 'fulfilled') setSavedCount(savedResult.value.length);
            })
            .finally(() => setLoading(false));
    }, []);

    const org = organizationSummary(organization);
    const unlimited = credits?.unlimited || credits?.credits_remaining === -1;

    return (
        <PageLayout
            title="내 프로필"
            description="계정 정보와 이용 현황을 확인할 수 있습니다."
            actions={<Link to="/settings/account" className={buttonClass.secondary}>계정 설정</Link>}
        >
            {error && <StatusMessage type="error">{error}</StatusMessage>}
            {loading && <p className="text-body-md text-slate-500">프로필을 불러오고 있어요...</p>}

            {!loading && user && (
                <>
                    <section className="flex items-center gap-6 rounded-2xl bg-sky-50 p-8">
                        <div className="flex size-20 shrink-0 items-center justify-center rounded-full bg-brand-700 text-h3 text-white">
                            {user.name.slice(0, 1)}
                        </div>
                        <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                                <span className="text-h3 text-slate-900">{user.name}</span>
                                <span className="rounded-md bg-white px-2 py-0.5 text-caption-bold text-brand-700">{ROLE_LABELS[user.role]}</span>
                            </div>
                            <span className="font-roboto-mono text-body-lg text-slate-600">{formatPhoneNumber(user.phone_number)}</span>
                        </div>
                    </section>

                    <div className="grid grid-cols-3 gap-6">
                        <SummaryCard
                            label="사용 가능 크레딧"
                            value={unlimited ? '무제한' : credits ? `${credits.credits_remaining}회` : '-'}
                            sub={unlimited ? '조합 플랜 기간 동안 무제한으로 분석할 수 있습니다.' : credits ? `일일 기본 ${credits.daily_credit_limit}회 · ${formatDateTime(credits.resets_at)} 초기화` : undefined}
                            action={!unlimited && <Link to="/credits/payment" className={`${buttonClass.secondary} h-10`}>크레딧 구매 · 5회 ₩500</Link>}
                        />
                        <SummaryCard
                            label="소속 조합"
                            value={org.value}
                            sub={org.sub}
                            action={<Link to="/organization" className={`${buttonClass.secondary} h-10`}>조합 관리</Link>}
                        />
                        <SummaryCard
                            label="내 폴더"
                            value={savedCount === null ? '-' : `${savedCount}개`}
                            sub="저장한 분석"
                            action={<Link to="/folder" className={`${buttonClass.secondary} h-10`}>내 폴더 열기</Link>}
                        />
                    </div>

                    <Card title="결제 내역" description="최근 20건까지 표시됩니다.">
                        {payments.length === 0 ? (
                            <EmptyState title="결제 내역이 없습니다." />
                        ) : (
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="border-b border-slate-200 text-caption text-slate-500">
                                        <th className="py-3 font-normal">결제일</th>
                                        <th className="py-3 font-normal">상품</th>
                                        <th className="py-3 font-normal">구분</th>
                                        <th className="py-3 text-right font-normal">금액</th>
                                        <th className="py-3 text-right font-normal">상태</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {payments.map((payment) => (
                                        <tr key={payment.order_id} className="border-b border-slate-100 last:border-b-0">
                                            <td className="py-4 text-body-md text-slate-600">{formatDateTime(payment.approved_at ?? payment.created_at)}</td>
                                            <td className="py-4 text-label text-slate-900">{payment.item_name}</td>
                                            <td className="py-4 text-body-md text-slate-600">
                                                {payment.product_type === 'credit' ? `크레딧 ${payment.credit_amount ?? ''}회` : '조합 플랜'}
                                            </td>
                                            <td className="py-4 text-right font-roboto-mono text-body-md text-slate-900">₩{payment.amount.toLocaleString('ko-KR')}</td>
                                            <td className="py-4 text-right">
                                                <span className={`rounded-md px-2 py-0.5 text-caption-bold ${PAYMENT_STATUS[payment.status].className}`}>
                                                    {PAYMENT_STATUS[payment.status].label}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </Card>
                </>
            )}
        </PageLayout>
    );
}
