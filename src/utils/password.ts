//백엔드 비밀번호 규칙과 동일 : 5자 이상 + 특수문자 1개 이상
const PASSWORD_SPECIAL_CHAR_PATTERN = /[!@#$%^&*(),.?":{}|<>_]/;

export const PASSWORD_RULE_TEXT = '5자 이상, 특수문자를 1개 이상 포함해 주세요.';

export const isValidPassword = (value: string) => value.length >= 5 && PASSWORD_SPECIAL_CHAR_PATTERN.test(value);
