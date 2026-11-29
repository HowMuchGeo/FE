import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { PaymentRequest } from '../api/payment_api';

interface LoginNavigationState {
    afterLoginPath?: string;
    paymentParam?: PaymentRequest;
}
import { userLogin, type LoginRequest } from '../api/user_api';
import { isValidPhoneNumber, toPhoneDigits } from '../utils/phone';

export const useLoginPage = () => {
    const [isVerified, setIsVerified] = useState<boolean>(false);
    const [phoneNumber, setPhoneNumber] = useState<string>('');
    const [password, setPassword] = useState<string>('');
    const [loginAttempted, setLoginAttempted] = useState<boolean>(false);

    //휴대폰 번호 형식일 때만 로그인 버튼 활성화
    const isFormValid = isVerified && isValidPhoneNumber(phoneNumber) && password.trim() !== '';

    const navigate = useNavigate();
    const { state } = useLocation();

    //ReCaptcha Handler
    const handleCaptchaChange = (token: string | null) => {
        if (token) {
            setIsVerified(true);
        }
    };

    const loginButtonAction = async (e: React.FormEvent<HTMLButtonElement>) => {
        try {

            e.preventDefault();

            const userData: LoginRequest = {
                phone_number: toPhoneDigits(phoneNumber),
                password: password
            }

            await userLogin(userData);

            alert("로그인에 성공했습니다.");
            const navigationState = state as LoginNavigationState | null;
            if (navigationState?.afterLoginPath === '/payment' && navigationState.paymentParam) {
                navigate('/payment', { state: { paymentParam: navigationState.paymentParam } });
            } else {
                navigate('/home');
            }

        } catch(err : any) {
            setLoginAttempted(true);
            alert("로그인 과정에서 오류가 발생했습니다. 다시 시도해주세요.");
        }
    }


    return {
        loginButtonAction,
        handleCaptchaChange,
        setPhoneNumber,
        setPassword,
        isFormValid,
        loginAttempted
    };
}