import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { userSignup, type SignupRequest } from '../api/user_api';
import type { PaymentRequest } from '../api/payment_api';
import { formatPhoneNumber, isValidPhoneNumber, toPhoneDigits } from '../utils/phone';
import { isValidPassword, PASSWORD_RULE_TEXT } from '../utils/password';

export type AccountType = 'personal' | 'leader';
export type PlanCode = 'Standard' | 'Pro' | 'Premium';


export const useSignupPage = () => {

    const [isVerified, setIsVerified] = useState<boolean>(false);
    const [name, setName] = useState<string>('');
    const [phoneNumber, setPhoneNumberState] = useState<string>('');
    const [password, setPassword] = useState<string>('');
    const [passwordCheck, setPasswordCheck] = useState<string>('');
    const [accountType, setAccountType] = useState<AccountType>('personal');
    const [planCode, setPlanCode] = useState<PlanCode>('Standard');
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [phoneConflict, setPhoneConflict] = useState<boolean>(false);

    //입력값마다 오류 메시지 (빈 값일 때는 아직 표시하지 않는다)
    const errors = {
        phoneNumber: phoneConflict
            ? '이미 가입된 휴대폰 번호입니다.'
            : phoneNumber !== '' && !isValidPhoneNumber(phoneNumber) ? '올바른 휴대폰 번호를 입력해 주세요.' : null,
        password: password !== '' && !isValidPassword(password) ? PASSWORD_RULE_TEXT : null,
        passwordCheck: passwordCheck !== '' && passwordCheck !== password ? '비밀번호가 일치하지 않습니다.' : null,
    };

    const isFormValid =
        isVerified &&
        name.trim() !== '' &&
        isValidPhoneNumber(phoneNumber) &&
        !phoneConflict &&
        isValidPassword(password) &&
        passwordCheck === password &&
        !isSubmitting;

    const navigate = useNavigate();

    //입력 중 자동으로 010-1234-5678 형태로 맞춘다
    const setPhoneNumber = (value: string) => {
        setPhoneConflict(false);
        setPhoneNumberState(formatPhoneNumber(value));
    };

    //ReCaptcha Handler (만료되면 다시 비활성화)
    const handleCaptchaChange = (token: string | null) => {
        setIsVerified(Boolean(token));
    };

    const signupButtonAction = async (e: React.FormEvent<HTMLButtonElement>) => {
        e.preventDefault();
        if (!isFormValid) return;

        const userData: SignupRequest = {
            name: name.trim(),
            phone_number: toPhoneDigits(phoneNumber),
            password: password,
        };

        setIsSubmitting(true);
        try {
            await userSignup(userData);

            alert("회원가입에 성공했습니다. 다시 로그인해주세요.");
            if (accountType === 'leader') {
                const paymentParam: PaymentRequest = {
                    item_name: `조합 플랜 ${planCode}`,
                    quantity: 1,
                    price: 0,
                    tax_free_amount: 0,
                    plan_code: planCode,
                };
                navigate('/login', { state: { afterLoginPath: '/payment', paymentParam } });
            } else {
                navigate('/login');
            }
        } catch (err: unknown) {
            if (isAxiosError(err) && err.response?.status === 409) {
                setPhoneConflict(true);
                return;
            }
            alert("회원가입 과정에서 오류가 발생했습니다. 다시 시도해주세요.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return {
        handleCaptchaChange,
        name,
        setName,
        phoneNumber,
        setPhoneNumber,
        setPassword,
        setPasswordCheck,
        accountType,
        setAccountType,
        planCode,
        setPlanCode,
        signupButtonAction,
        isFormValid,
        isSubmitting,
        errors,
    };
};
