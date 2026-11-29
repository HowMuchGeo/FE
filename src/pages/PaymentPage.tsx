import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { isAxiosError } from 'axios';
import PageLayout, { buttonClass } from '../components/PageLayout';
import { useToast } from '../components/Toast';
import { CREDIT_AMOUNTS, CREDIT_UNIT_PRICE, postCreditPurchase, postPayment, type PaymentRequest } from '../api/payment_api';
import { userCredits } from '../api/user_api';
import { getOrganizationOverview, type OrganizationOverview } from '../api/organization_api';
import { PLANS, planDetail, planPaymentParam, type PlanCode } from '../utils/plans';

type Tab = 'credit' | 'plan';

interface PaymentLocationState {
    paymentParam?: PaymentRequest;
}

const won = (value: number) => `₩${value.toLocaleString('ko-KR')}`;

//서버 오류 사유 (CustomException : { success, message })
const failureMessage = (err: unknown) => {
    if (isAxiosError(err)) {
        if (!err.response) return '인터넷 연결을 확인해주세요';
        if (err.response.status === 401) return '로그인이 필요합니다. 다시 로그인해 주세요.';
        const message = err.response.data?.message;
        if (typeof message === 'string' && message) return message;
    }
    return '결제 요청을 시작하지 못했습니다. 잠시 후 다시 시도해주세요.';
};

//결제 페이지 (크레딧 구매 · 플랜 구매)
//  /payment?tab=credit | plan, 조직 페이지에서 넘어오면 state.paymentParam.plan_code 를 미리 고른다.
//  카카오페이 결과는 ?status=success|cancel|fail 로 돌아온다 (크레딧은 /credits/payment)
export default function PaymentPage({ initialTab }: { initialTab?: Tab }) {
    const toast = useToast();
    const { state } = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const requestedPlan = (state as PaymentLocationState | null)?.paymentParam?.plan_code ?? null;

    const [tab, setTab] = useState<Tab>(
        requestedPlan ? 'plan' : (searchParams.get('tab') as Tab | null) ?? initialTab ?? 'credit',
    );
    const [creditAmount, setCreditAmount] = useState<number | null>(null);
    const [planCode, setPlanCode] = useState<PlanCode | null>(requestedPlan);
    const [credits, setCredits] = useState<{ remaining: number; unlimited: boolean } | null>(null);
    const [organization, setOrganization] = useState<OrganizationOverview | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    useEffect(() => {
        userCredits()
            .then((data) => setCredits({ remaining: data.credits_remaining, unlimited: Boolean(data.unlimited) || data.credits_remaining === -1 }))
            .catch(() => setCredits(null));
        getOrganizationOverview().then(setOrganization).catch(() => setOrganization(null));
    }, []);

    //카카오페이에서 돌아온 결과 (한 번만 알리고 주소에서 지운다)
    const handledStatus = useRef(false);
    useEffect(() => {
        const status = searchParams.get('status');
        if (!status || handledStatus.current) return;
        handledStatus.current = true;
        if (status === 'success') toast('결제에 성공하셨습니다.', 'success');
        else if (status === 'cancel') toast('결제가 취소되었습니다.');
        else toast('결제에 실패하셨습니다', 'error');
        const next = new URLSearchParams(searchParams);
        next.delete('status');
        next.delete('credits');
        setSearchParams(next, { replace: true });
    }, [searchParams, setSearchParams, toast]);

    const changeTab = (next: Tab) => {
        setTab(next);
        setErrorMessage(null);
    };

    const unlimited = Boolean(credits?.unlimited);
    const isMember = organization?.role === 'member';
    const plan = PLANS.find((item) => item.code === planCode) ?? null;
    const amount = tab === 'credit' ? (creditAmount ?? 0) * CREDIT_UNIT_PRICE : plan?.price ?? 0;

    //「결제」
    const startPayment = async () => {
        if ((tab === 'credit' && !creditAmount) || (tab === 'plan' && !planCode)) {
            toast('결제할 내용을 선택해 주세요', 'error');
            return;
        }
        setSubmitting(true);
        setErrorMessage(null);
        try {
            const result = tab === 'credit'
                ? await postCreditPurchase(creditAmount!)
                : await postPayment(planPaymentParam(planCode!));
            const redirectUrl = new URL(result.next_redirect_pc_url);
            if (redirectUrl.protocol !== 'https:') throw new Error('안전하지 않은 결제 주소입니다.');
            window.location.assign(redirectUrl.toString());
        } catch (err) {
            const message = failureMessage(err);
            console.error('[ KakaoPay ready error ]', err);
            setErrorMessage(message);
            toast(message, 'error');
            setSubmitting(false);
        }
    };

    const optionClass = (selected: boolean) => `flex cursor-pointer flex-col items-start gap-1 rounded-xl border p-5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        selected ? 'border-brand-700 bg-sky-50 ring-1 ring-brand-700' : 'border-slate-300 bg-white hover:bg-sky-50'
    }`;

    return (
        <PageLayout title="결제" description="분석에 쓰는 크레딧을 충전하거나 조합장 플랜에 가입합니다.">
            {/* Segmented Control */}
            <div role="tablist" className="flex w-fit gap-2 rounded-lg bg-slate-50 p-1">
                {([['credit', '크레딧 구매'], ['plan', '플랜 구매']] as const).map(([value, label]) => (
                    <button
                        key={value}
                        type="button"
                        role="tab"
                        aria-selected={tab === value}
                        onClick={() => changeTab(value)}
                        className={`h-12 w-[160px] cursor-pointer rounded-lg transition-colors ${
                            tab === value ? 'bg-sky-200 text-title-sm text-brand-700' : 'text-body-lg text-slate-600 hover:text-brand-700'
                        }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-[1fr_400px] items-start gap-8">
                {/* 왼쪽 : 상품 선택 */}
                <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white px-8 py-7 shadow-card">
                    {tab === 'credit' ? (
                        <>
                            <div className="flex flex-col gap-1.5">
                                <h2 className="text-h4 text-slate-900">충전할 크레딧</h2>
                                <p className="text-body-md text-slate-600">구역 분석 1회에 크레딧 1개가 쓰입니다. 1회 {won(CREDIT_UNIT_PRICE)}</p>
                            </div>
                            {unlimited && (
                                <p className="rounded-lg bg-sky-50 px-4 py-3 text-body-md text-brand-700">
                                    조합 플랜 기간 동안 무제한으로 분석할 수 있어 크레딧을 구매할 필요가 없습니다.
                                </p>
                            )}
                            <div className="grid grid-cols-3 gap-3">
                                {CREDIT_AMOUNTS.map((value) => (
                                    <button
                                        key={value}
                                        type="button"
                                        aria-pressed={creditAmount === value}
                                        disabled={unlimited}
                                        onClick={() => setCreditAmount(value)}
                                        className={optionClass(creditAmount === value)}
                                    >
                                        <span className={`text-h4 ${creditAmount === value ? 'text-brand-700' : 'text-slate-900'}`}>{value}회</span>
                                        <span className="text-body-md text-slate-600">{won(value * CREDIT_UNIT_PRICE)}</span>
                                    </button>
                                ))}
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="flex flex-col gap-1.5">
                                <h2 className="text-h4 text-slate-900">조합장 플랜</h2>
                                <p className="text-body-md text-slate-600">
                                    결제하면 조합장이 되어 초대 코드로 조합원을 모을 수 있고, 플랜 기간 동안 조합 전체가 무제한으로 분석합니다.
                                </p>
                            </div>
                            {isMember && (
                                <p className="rounded-lg bg-error-50 px-4 py-3 text-body-md text-error">
                                    조합에 가입(신청)된 계정은 조합장 플랜을 결제할 수 없습니다. <Link to="/organization" className="underline">조합 관리</Link>에서 탈퇴한 뒤 이용해 주세요.
                                </p>
                            )}
                            <div className="flex flex-col gap-3">
                                {PLANS.map((item) => (
                                    <button
                                        key={item.code}
                                        type="button"
                                        aria-pressed={planCode === item.code}
                                        disabled={isMember}
                                        onClick={() => setPlanCode(item.code)}
                                        className={`${optionClass(planCode === item.code)} !flex-row items-center justify-between`}
                                    >
                                        <span className={`text-title-sm ${planCode === item.code ? 'text-brand-700' : 'text-slate-900'}`}>{item.code}</span>
                                        <span className="text-body-md text-slate-600">{planDetail(item)}</span>
                                    </button>
                                ))}
                            </div>
                            {organization?.role === 'leader' && (
                                <p className="text-caption text-slate-500">이미 조합장이면 남은 기간에 이어서 연장됩니다.</p>
                            )}
                        </>
                    )}
                </section>

                {/* 오른쪽 : 결제 요약 */}
                <aside className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white px-8 py-7 shadow-card">
                    <h2 className="text-h4 text-slate-900">결제 금액</h2>

                    {tab === 'credit' ? (
                        <dl className="flex flex-col gap-3 text-body-md">
                            <div className="flex justify-between"><dt className="text-slate-600">현재 보유</dt><dd className="text-slate-900">{unlimited ? '무제한' : credits ? `${credits.remaining}회` : '-'}</dd></div>
                            <div className="flex justify-between"><dt className="text-slate-600">충전</dt><dd className="text-slate-900">{creditAmount ? `+${creditAmount}회` : '-'}</dd></div>
                            <div className="flex justify-between border-t border-slate-100 pt-3">
                                <dt className="text-slate-600">결제 후 보유</dt>
                                <dd className="text-label text-brand-700">
                                    {creditAmount && credits && !unlimited ? `${credits.remaining + creditAmount}회` : '-'}
                                </dd>
                            </div>
                        </dl>
                    ) : (
                        <dl className="flex flex-col gap-3 text-body-md">
                            <div className="flex justify-between"><dt className="text-slate-600">플랜</dt><dd className="text-slate-900">{plan ? plan.code : '-'}</dd></div>
                            <div className="flex justify-between"><dt className="text-slate-600">최대 인원</dt><dd className="text-slate-900">{plan ? `${plan.maxMembers.toLocaleString('ko-KR')}명` : '-'}</dd></div>
                            <div className="flex justify-between"><dt className="text-slate-600">이용 기간</dt><dd className="text-slate-900">{plan ? `${plan.months}개월` : '-'}</dd></div>
                        </dl>
                    )}

                    <div className="flex items-center justify-between border-t border-slate-200 pt-5">
                        <span className="text-label text-slate-900">총 결제 금액</span>
                        <strong className="text-h3 text-slate-900">{won(amount)}</strong>
                    </div>

                    {errorMessage && <p role="alert" className="rounded-lg bg-error-50 px-4 py-3 text-body-md text-error">{errorMessage}</p>}

                    <button
                        type="button"
                        onClick={() => void startPayment()}
                        disabled={submitting || (tab === 'credit' && unlimited) || (tab === 'plan' && isMember)}
                        className={`${buttonClass.primary} h-14 w-full`}
                    >
                        {submitting ? '카카오페이로 이동 중...' : '카카오페이로 결제'}
                    </button>
                    <p className="text-center text-caption text-slate-500">결제 버튼을 누르면 카카오페이 결제 화면으로 이동합니다.</p>
                </aside>
            </div>
        </PageLayout>
    );
}
