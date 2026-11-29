import { api } from './client';

//결제 요청 인터페이스 (화면 표시용 정보 + 플랜 코드)
export interface PaymentRequest {
    item_name: string
    quantity: number
    price: number
    tax_free_amount: number
    plan_code?: 'Standard' | 'Pro' | 'Premium'
}

//결제 응답 인터페이스
export interface PaymentReadyResponse {
    next_redirect_pc_url: string
    tid: string
}

//결제 내역 항목
export interface PaymentHistoryItem {
    order_id: number;
    product_type: 'credit' | 'plan';
    product_code: string;
    item_name: string;
    amount: number;
    credit_amount: number | null;
    status: 'approved' | 'cancelled' | 'failed';
    created_at: string;
    approved_at: string | null;
}

//결제 준비 (백엔드 POST /api/v1/payments/ready, 상품 코드로 요청)
async function readyPayment(productCode: string): Promise<PaymentReadyResponse> {
    const response = await api.post('/api/v1/payments/ready', { product_code: productCode });
    return response.data;
}

//크레딧 상품 : 5 ~ 30회 (5회 단위, 1회 ₩100). 서버 payment_service.CREDIT_PRODUCTS 와 같은 값
export const CREDIT_AMOUNTS = [5, 10, 15, 20, 25, 30] as const;
export const CREDIT_UNIT_PRICE = 100;

//크레딧 결제 요청 API HTTP Handler
export async function postCreditPurchase(amount: number = 5): Promise<PaymentReadyResponse> {
    return readyPayment(`CREDIT_${amount}`);
}

//조합 플랜 결제 요청 API HTTP Handler
export async function postPayment(paymentRequest: PaymentRequest): Promise<PaymentReadyResponse> {
    if (!paymentRequest.plan_code) {
        throw new Error('결제할 조합 플랜이 지정되지 않았습니다.');
    }
    return readyPayment(paymentRequest.plan_code);
}

//결제 내역 API HTTP Handler
export async function getPaymentHistory(): Promise<PaymentHistoryItem[]> {
    const response = await api.get('/api/v1/payments/history');
    return response.data.payments;
}
