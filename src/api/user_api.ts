import { api } from './client';

//일일 크레딧 인터페이스 스키마
export interface DailyCredits {
    credits_remaining: number;
    daily_credits_remaining?: number;
    purchased_credits?: number;
    daily_credit_limit: number;
    resets_at: string;
    unlimited?: boolean;
}

//사용자 회원가입 요청 스키마
export interface SignupRequest {
    name: string;
    age: number;
    phone_number: string;
    password: string;
}

//사용자 로그인 요청 스키마
export interface LoginRequest {
    phone_number: string;
    password: string;
}

//사용자 정보 응답 스키마
export interface UserInfo {
    user_id: number;
    name: string;
    age: number | null;
    phone_number: string;
    role: 'personal' | 'leader' | 'member';
}

//사용자 회원가입 API HTTP Handler
export async function userSignup(signupRequest: SignupRequest): Promise<any> {
    const response = await api.post('/api/v1/user/signup', signupRequest);
    return response.data;
}

//사용자 로그인 API HTTP Handler
export async function userLogin(loginRequest: LoginRequest): Promise<any> {
    const response = await api.post('/api/v1/user/login', loginRequest);
    return response.data;
}

//사용자 로그아웃 API HTTP Handler
export async function userLogout(): Promise<any> {
    const response = await api.post('/api/v1/user/logout');
    return response.data;
}

//사용자 정보 조회 API HTTP Handler
export async function userInfo(): Promise<UserInfo> {
    const response = await api.get('/api/v1/user/info');
    return response.data;
}

//사용자 일일 크레딧 조회 API HTTP Handler
export async function userCredits(): Promise<DailyCredits> {
    const response = await api.get('/api/v1/user/credits');
    return response.data;
}

//이름 변경 API HTTP Handler
export async function updateUserProfile(name: string): Promise<{ user_id: number; name: string; phone_number: string }> {
    const response = await api.patch('/api/v1/user/profile', { name });
    return response.data;
}

//비밀번호 변경 API HTTP Handler
export async function changeUserPassword(currentPassword: string, newPassword: string): Promise<void> {
    await api.patch('/api/v1/user/password', {
        current_password: currentPassword,
        new_password: newPassword,
    });
}

//전화번호 중복 확인 API HTTP Handler (회원가입 「중복 확인」)
export async function checkPhoneAvailability(phoneNumber: string): Promise<{ phone_number: string; available: boolean }> {
    const response = await api.get('/api/v1/user/phone-availability', { params: { phone_number: phoneNumber } });
    return response.data;
}
