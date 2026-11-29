//휴대폰 번호 유틸 (백엔드 app/schemas/user/user_request.py 의 PHONE_NUMBER_PATTERN 과 동일한 규칙)

//010 은 11자리, 구형 011/016/017/018/019 는 10~11자리
const PHONE_NUMBER_PATTERN = /^(?:010\d{8}|01[16789]\d{7,8})$/;

//숫자만 남긴다 (최대 11자리)
export const toPhoneDigits = (value: string): string => value.replace(/\D/g, '').slice(0, 11);

//휴대폰 번호 형식인지 확인 (010-1234-5678, 01012345678 모두 허용)
export const isValidPhoneNumber = (value: string): boolean => PHONE_NUMBER_PATTERN.test(toPhoneDigits(value));

//입력 중인 값을 010-1234-5678 형태로 표시 (11자리 → 3-4-4, 10자리 → 3-3-4)
export const formatPhoneNumber = (value: string): string => {
    const digits = toPhoneDigits(value);
    if (digits.length < 4) return digits;
    if (digits.length < 8) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    if (digits.length === 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
};
