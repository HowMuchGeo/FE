import { useState } from 'react';
import { isAxiosError } from 'axios';
import { checkPhoneAvailability, userSignup, type SignupRequest } from '../api/user_api';
import { formatPhoneNumber, isValidPhoneNumber, toPhoneDigits } from '../utils/phone';
import { isValidPassword, PASSWORD_RULE_TEXT } from '../utils/password';
import { useToast } from '../components/Toast';

//약관 (기능명세 : 개인정보 수집 · 계산 결과 효력 없음)
export const TERMS = [
    {
        key: 'privacy',
        title: '[필수] 개인정보 수집 · 이용 동의',
        body: '얼마GEO는 회원 가입과 서비스 제공을 위해 이름, 나이, 휴대폰 번호를 수집합니다. 수집한 정보는 회원 탈퇴 시까지 보관하며, 법령에 따라 보관이 필요한 경우 해당 기간 동안 보관합니다.',
    },
    {
        key: 'disclaimer',
        title: '[필수] 계산 결과 효력 없음 확인',
        body: '이 서비스에서 계산한 분담금 · 사업성 결과는 공개 자료와 통계 모형으로 추정한 참고용 값이며, 실제 관리처분계획 · 감정평가 결과와 다를 수 있고 어떠한 법적 효력도 없습니다.',
    },
] as const;

export type TermKey = (typeof TERMS)[number]['key'];

//전화번호 중복 확인 상태
export type PhoneCheck = 'idle' | 'checking' | 'available' | 'taken';

export const useSignupPage = () => {
    const toast = useToast();

    const [agreements, setAgreements] = useState<Record<TermKey, boolean>>({ privacy: false, disclaimer: false });
    const [name, setName] = useState('');
    const [age, setAge] = useState('');
    const [phoneNumber, setPhoneNumberState] = useState('');
    const [phoneCheck, setPhoneCheck] = useState<PhoneCheck>('idle');
    const [password, setPassword] = useState('');
    const [passwordCheck, setPasswordCheck] = useState('');
    const [isVerified, setIsVerified] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [completed, setCompleted] = useState(false);

    const allAgreed = TERMS.every((term) => agreements[term.key]);
    const toggleAgreement = (key: TermKey) => setAgreements((prev) => ({ ...prev, [key]: !prev[key] }));
    const toggleAll = () => {
        const next = !allAgreed;
        setAgreements({ privacy: next, disclaimer: next });
    };

    //번호를 고치면 중복 확인을 다시 해야 한다
    const setPhoneNumber = (value: string) => {
        setPhoneNumberState(formatPhoneNumber(value));
        setPhoneCheck('idle');
    };

    const networkOrServerError = (err: unknown) => {
        if (isAxiosError(err) && !err.response) toast('인터넷 연결을 확인해주세요', 'error');
        else toast('잠시 후 다시 시도해주세요.', 'error');
    };

    //「중복 확인」
    const checkPhone = async () => {
        if (!isValidPhoneNumber(phoneNumber)) {
            toast('잘못된 전화번호입니다.', 'error');
            return;
        }
        setPhoneCheck('checking');
        try {
            const result = await checkPhoneAvailability(toPhoneDigits(phoneNumber));
            setPhoneCheck(result.available ? 'available' : 'taken');
            if (result.available) toast('사용할 수 있는 전화번호입니다.', 'success');
            else toast('이미 가입된 계정입니다.', 'error');
        } catch (err) {
            setPhoneCheck('idle');
            if (isAxiosError(err) && err.response?.status === 422) toast('잘못된 전화번호입니다.', 'error');
            else networkOrServerError(err);
        }
    };

    const handleCaptchaChange = (token: string | null) => setIsVerified(Boolean(token));

    //「회원 가입」 : 기능명세 예외 케이스 순서대로 토스트
    const signupButtonAction = async (e: React.FormEvent<HTMLButtonElement>) => {
        e.preventDefault();
        const ageNumber = Number(age);

        if (!allAgreed || !name.trim() || !age || !phoneNumber || !password || !passwordCheck || phoneCheck !== 'available' || !isVerified) {
            if (phoneNumber && !isValidPhoneNumber(phoneNumber)) toast('잘못된 전화번호입니다.', 'error');
            else if (phoneCheck === 'taken') toast('이미 가입된 계정입니다.', 'error');
            else toast('회원가입 절차를 모두 진행해 주세요', 'error');
            return;
        }
        if (!Number.isInteger(ageNumber) || ageNumber < 1 || ageNumber > 120) {
            toast('나이를 다시 확인해 주세요.', 'error');
            return;
        }
        if (!isValidPassword(password)) {
            toast(PASSWORD_RULE_TEXT, 'error');
            return;
        }
        if (password !== passwordCheck) {
            toast('비밀번호가 일치하지 않습니다', 'error');
            return;
        }

        const body: SignupRequest = {
            name: name.trim(),
            age: ageNumber,
            phone_number: toPhoneDigits(phoneNumber),
            password,
        };

        setIsSubmitting(true);
        try {
            await userSignup(body);
            setCompleted(true);
        } catch (err) {
            if (isAxiosError(err) && err.response?.status === 409) {
                setPhoneCheck('taken');
                toast('이미 가입된 계정입니다.', 'error');
            } else if (isAxiosError(err) && err.response?.status === 422) {
                toast('입력한 정보를 다시 확인해 주세요.', 'error');
            } else {
                networkOrServerError(err);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return {
        agreements,
        allAgreed,
        toggleAgreement,
        toggleAll,
        name,
        setName,
        age,
        setAge,
        phoneNumber,
        setPhoneNumber,
        phoneCheck,
        checkPhone,
        password,
        setPassword,
        passwordCheck,
        setPasswordCheck,
        handleCaptchaChange,
        signupButtonAction,
        isSubmitting,
        completed,
    };
};
