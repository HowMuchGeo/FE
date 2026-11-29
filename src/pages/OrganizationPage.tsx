import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageLayout, { Card, EmptyState, StatusMessage, buttonClass, formatDate, inputClass, inputWrapperClass } from '../components/PageLayout';
import { useOrganizationPage } from '../hooks/useOrganizationPage';
import { formatPhoneNumber } from '../utils/phone';
import { PLANS, planDetail, planPaymentParam, type PlanCode } from '../utils/plans';

//라벨 · 값 한 줄
function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-1">
            <span className="text-caption text-slate-500">{label}</span>
            <span className="text-body-lg text-slate-900">{value}</span>
        </div>
    );
}

//조합 관리 페이지 (개인 : 가입 신청 · 조합 만들기 / 구성원 : 가입 상태 / 조합장 : 플랜 · 구성원 관리)
export default function OrganizationPage() {
    const {
        members,
        notice,
        isSaving,
        invitationCode,
        setInvitationCode,
        overview,
        isLoading,
        errorMessage,
        submitInvitationCode,
        updateMember,
        leaveCurrentOrganization,
        paymentParam,
    } = useOrganizationPage();

    const [selectedPlan, setSelectedPlan] = useState<PlanCode>('Standard');
    const [copied, setCopied] = useState(false);

    const copyInvitationCode = async () => {
        if (!overview?.invitation_code) return;
        try {
            await navigator.clipboard.writeText(overview.invitation_code);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    };

    const activeCount = members.filter((member) => member.status === 'active').length;
    const pendingMembers = members.filter((member) => member.status === 'pending');
    const activeMembers = members.filter((member) => member.status === 'active');
    const isLeaderActive = overview?.role === 'leader' && overview.organization_status === 'active';

    return (
        <PageLayout title="조합 관리" description="조합 가입 신청, 조합 플랜과 구성원을 관리합니다.">
            {notice && <StatusMessage type="success">{notice}</StatusMessage>}
            {errorMessage && !isLoading && <StatusMessage type="error">{errorMessage}</StatusMessage>}
            {isLoading && <p className="text-body-md text-slate-500">조합 정보를 불러오고 있어요...</p>}

            {/* 개인 계정 */}
            {!isLoading && overview?.role === 'personal' && (
                <div className="grid grid-cols-2 gap-6">
                    <Card title="조합 코드로 가입 신청" description="조합장에게 받은 초대 코드를 입력하면 가입 승인을 요청합니다.">
                        <form onSubmit={submitInvitationCode} className="flex gap-3">
                            <div className={`${inputWrapperClass} flex-1`}>
                                <input
                                    value={invitationCode}
                                    onChange={(event) => setInvitationCode(event.target.value.toUpperCase())}
                                    placeholder="초대 코드 입력"
                                    aria-label="조합 초대 코드"
                                    className={`${inputClass} font-roboto-mono tracking-wider`}
                                />
                            </div>
                            <button type="submit" disabled={isSaving || !invitationCode.trim()} className={`${buttonClass.primary} h-14`}>
                                가입 신청
                            </button>
                        </form>
                        <p className="text-caption text-slate-500">승인 전에는 개인 크레딧이 적용되며, 승인되면 플랜 기간 동안 무제한으로 분석할 수 있습니다.</p>
                    </Card>

                    <Card title="조합 만들기" description="조합 플랜을 결제하면 조합장이 되어 구성원을 초대할 수 있습니다.">
                        <div className="flex flex-col gap-2">
                            {PLANS.map((plan) => {
                                const selected = selectedPlan === plan.code;
                                return (
                                    <button
                                        key={plan.code}
                                        type="button"
                                        aria-pressed={selected}
                                        onClick={() => setSelectedPlan(plan.code)}
                                        className={`flex h-14 cursor-pointer items-center justify-between rounded-lg border px-4 transition-colors ${
                                            selected ? 'border-brand-700 bg-sky-50' : 'border-slate-300 bg-white hover:bg-sky-50'
                                        }`}
                                    >
                                        <span className={`text-label ${selected ? 'text-brand-700' : 'text-slate-800'}`}>{plan.code}</span>
                                        <span className={`text-caption ${selected ? 'text-brand-700' : 'text-slate-600'}`}>{planDetail(plan)}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <Link to="/payment" state={{ paymentParam: planPaymentParam(selectedPlan) }} className={buttonClass.primary}>
                            {selectedPlan} 플랜 결제하기
                        </Link>
                    </Card>
                </div>
            )}

            {/* 조합 구성원 (신청 대기 포함) */}
            {!isLoading && overview?.role === 'member' && (
                <Card
                    title={overview.organization_name ? `${overview.organization_name}님의 조합` : '가입한 조합'}
                    actions={
                        <span className={`rounded-md px-2.5 py-1 text-caption-bold ${
                            overview.membership_status === 'active' ? 'bg-sky-100 text-brand-700' : 'bg-amber-50 text-amber-700'
                        }`}>
                            {overview.membership_status === 'active' ? '승인 완료' : '승인 대기'}
                        </span>
                    }
                >
                    <div className="grid grid-cols-3 gap-6 rounded-lg bg-slate-50 p-6">
                        <InfoRow label="플랜" value={overview.plan_name ?? '-'} />
                        <InfoRow label="이용 만료일" value={formatDate(overview.paid_until)} />
                        <InfoRow
                            label="크레딧"
                            value={overview.unlimited_credits ? '조합 무제한' : '개인 크레딧 적용 중'}
                        />
                    </div>
                    {overview.membership_status !== 'active' && (
                        <p className="text-body-md text-slate-600">조합장이 가입을 승인하면 알림함으로 알려 드립니다.</p>
                    )}
                    <div className="flex justify-end border-t border-slate-100 pt-5">
                        <button type="button" disabled={isSaving} onClick={() => void leaveCurrentOrganization()} className={buttonClass.danger}>
                            {overview.membership_status === 'active' ? '조합 탈퇴' : '가입 신청 취소'}
                        </button>
                    </div>
                </Card>
            )}

            {/* 조합장 */}
            {!isLoading && overview?.role === 'leader' && (
                <>
                    <Card
                        title={overview.plan_name ? `${overview.plan_name} 플랜` : '조합 플랜'}
                        actions={
                            <span className={`rounded-md px-2.5 py-1 text-caption-bold ${
                                isLeaderActive ? 'bg-sky-100 text-brand-700' : 'bg-error-50 text-error'
                            }`}>
                                {isLeaderActive ? '이용 중' : '기간 만료'}
                            </span>
                        }
                    >
                        <div className="grid grid-cols-4 gap-6 rounded-lg bg-slate-50 p-6">
                            <InfoRow label="구성원" value={`${activeCount} / ${overview.max_members ?? '-'}명`} />
                            <InfoRow label="이용 기간" value={overview.duration_months ? `${overview.duration_months}개월` : '-'} />
                            <InfoRow label="이용 만료일" value={formatDate(overview.paid_until)} />
                            <InfoRow label="결제 금액" value={overview.price ? `₩${overview.price.toLocaleString('ko-KR')}` : '-'} />
                        </div>
                        <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-5">
                            {overview.invitation_code ? (
                                <div className="flex items-center gap-4">
                                    <div className="flex flex-col gap-1">
                                        <span className="text-caption text-slate-500">조합 초대 코드</span>
                                        <span className="select-all font-roboto-mono text-h4 tracking-widest text-brand-800">{overview.invitation_code}</span>
                                    </div>
                                    <button type="button" onClick={() => void copyInvitationCode()} className={buttonClass.small}>
                                        {copied ? '복사됨' : '코드 복사'}
                                    </button>
                                </div>
                            ) : (
                                <p className="text-body-md text-slate-600">플랜 기간이 끝나 초대 코드가 비활성화되었습니다.</p>
                            )}
                            {paymentParam && (
                                <Link to="/payment" state={{ paymentParam }} className={buttonClass.secondary}>
                                    {isLeaderActive ? '기간 연장 결제' : '플랜 다시 결제'}
                                </Link>
                            )}
                        </div>
                    </Card>

                    <Card
                        title="가입 신청"
                        description="초대 코드로 가입을 신청한 사용자입니다. 승인하면 조합 무제한 크레딧이 적용됩니다."
                        actions={<span className="text-label text-brand-700">{pendingMembers.length}건</span>}
                    >
                        {pendingMembers.length === 0 ? (
                            <EmptyState title="대기 중인 가입 신청이 없습니다." />
                        ) : (
                            <MemberTable
                                members={pendingMembers}
                                isSaving={isSaving}
                                actions={(member) => (
                                    <>
                                        <button type="button" disabled={isSaving || !isLeaderActive} onClick={() => void updateMember(member, 'approve')} className={`${buttonClass.primary} h-9 px-3`}>승인</button>
                                        <button type="button" disabled={isSaving} onClick={() => void updateMember(member, 'remove')} className={`${buttonClass.small} hover:text-error`}>거절</button>
                                    </>
                                )}
                            />
                        )}
                    </Card>

                    <Card title="구성원" actions={<span className="text-label text-slate-700">{activeMembers.length}명</span>}>
                        {activeMembers.length === 0 ? (
                            <EmptyState title="아직 구성원이 없습니다." description="초대 코드를 조합원에게 공유해 보세요." />
                        ) : (
                            <MemberTable
                                members={activeMembers}
                                isSaving={isSaving}
                                actions={(member) => (
                                    <button
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() => {
                                            if (window.confirm(`${member.name}님을 조합에서 제외할까요?`)) void updateMember(member, 'remove');
                                        }}
                                        className={`${buttonClass.small} hover:text-error`}
                                    >
                                        제외
                                    </button>
                                )}
                            />
                        )}
                    </Card>
                </>
            )}
        </PageLayout>
    );
}

//구성원 표
type Member = ReturnType<typeof useOrganizationPage>['members'][number];

function MemberTable({ members, actions }: {
    members: Member[];
    isSaving: boolean;
    actions: (member: Member) => React.ReactNode;
}) {
    return (
        <table className="w-full text-left">
            <thead>
                <tr className="border-b border-slate-200 text-caption text-slate-500">
                    <th className="py-3 font-normal">이름</th>
                    <th className="py-3 font-normal">나이</th>
                    <th className="py-3 font-normal">휴대폰 번호</th>
                    <th className="py-3 font-normal">신청일</th>
                    <th className="py-3 text-right font-normal">관리</th>
                </tr>
            </thead>
            <tbody>
                {members.map((member) => (
                    <tr key={member.user_id} className="border-b border-slate-100 last:border-b-0">
                        <td className="py-4 text-label text-slate-900">{member.name}</td>
                        <td className="py-4 text-body-md text-slate-600">{member.age ? `${member.age}세` : '-'}</td>
                        <td className="py-4 font-roboto-mono text-body-md text-slate-700">{formatPhoneNumber(member.phone_number)}</td>
                        <td className="py-4 text-body-md text-slate-600">{formatDate(member.applied_at)}</td>
                        <td className="py-4">
                            <div className="flex justify-end gap-2">{actions(member)}</div>
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
