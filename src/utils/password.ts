//백엔드 비밀번호 규칙과 동일 (기능명세) : 8자 이상 + 영어 · 숫자 · 특수문자 모두 포함
const SPECIAL = /[!@#$%^&*(),.?":{}|<>_\-+=~`'[\]\\/;]/;

export const PASSWORD_RULE_TEXT = '8자 이상, 영어, 숫자, 특수문자 3개 조합 필수';

export const isValidPassword = (value: string) =>
    value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value) && SPECIAL.test(value);
