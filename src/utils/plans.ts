import type { PaymentRequest } from '../api/payment_api';

export type PlanCode = 'Standard' | 'Pro' | 'Premium';

//조합 플랜 (백엔드 plan_service.PLANS 와 동일)
export const PLANS: { code: PlanCode; maxMembers: number; months: number; price: number }[] = [
    { code: 'Standard', maxMembers: 100, months: 1, price: 10000 },
    { code: 'Pro', maxMembers: 1000, months: 6, price: 50000 },
    { code: 'Premium', maxMembers: 2000, months: 12, price: 100000 },
];

export const planDetail = (plan: (typeof PLANS)[number]) =>
    `최대 ${plan.maxMembers.toLocaleString('ko-KR')}명 · ${plan.months}개월 · ₩${plan.price.toLocaleString('ko-KR')}`;

//결제 페이지로 넘길 값
export const planPaymentParam = (code: PlanCode): PaymentRequest => {
    const plan = PLANS.find((item) => item.code === code)!;
    return { item_name: `조합 플랜 ${code}`, quantity: 1, price: plan.price, tax_free_amount: 0, plan_code: code };
};
