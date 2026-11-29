import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';

//CSS 변수(--p, --a 등)를 style 로 넘기기 위한 타입
type VarStyle = CSSProperties & Record<`--${string}`, string>;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const pct = (ratio: number) => `${(clamp(ratio, 0, 1) * 100).toFixed(2)}%`;
const snap = (value: number, min: number, step: number) => {
    const snapped = Math.round((value - min) / step) * step + min;
    //부동소수 오차 제거 (0.1 + 0.2 같은)
    const digits = Math.max(0, -Math.floor(Math.log10(step)));
    return Number(snapped.toFixed(Math.min(digits + 1, 6)));
};

//트랙을 누르고 끄는 동안 0~1 비율을 알려 준다
function useTrackDrag(onRatio: (ratio: number, phase: 'start' | 'move') => void, disabled?: boolean) {
    const ref = useRef<HTMLDivElement>(null);
    const handlerRef = useRef(onRatio);
    handlerRef.current = onRatio;

    const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        const el = ref.current;
        if (disabled || !el || event.button !== 0) return;
        event.preventDefault();
        el.setPointerCapture(event.pointerId);
        const ratioAt = (x: number) => {
            const rect = el.getBoundingClientRect();
            return rect.width ? clamp((x - rect.left) / rect.width, 0, 1) : 0;
        };
        handlerRef.current(ratioAt(event.clientX), 'start');
        const move = (ev: PointerEvent) => handlerRef.current(ratioAt(ev.clientX), 'move');
        const up = () => {
            el.removeEventListener('pointermove', move);
            el.removeEventListener('pointerup', up);
            el.removeEventListener('pointercancel', up);
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
    };
    return { ref, onPointerDown };
}

//방향키로 한 칸씩
const keyStep = (event: KeyboardEvent) =>
    event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 0;

//── 일반 슬라이더 ──
interface SliderProps {
    value: number;
    min: number;
    max: number;
    step: number;
    onChange?: (value: number) => void;
    ends?: [ReactNode, ReactNode];
    label: string;
    off?: boolean;          //잠김 (자동으로 정해지는 값)
    disabled?: boolean;     //필지 조회 전
    overTip?: string;       //값이 슬라이더 범위를 넘으면 (직접 입력값) 표시
    style?: CSSProperties;
}

export function Slider({ value, min, max, step, onChange, ends, label, off, disabled, overTip, style }: SliderProps) {
    const locked = off || disabled || !onChange;
    const span = max - min || 1;
    const { ref, onPointerDown } = useTrackDrag((ratio) => {
        onChange?.(snap(clamp(min + ratio * span, min, max), min, step));
    }, locked);
    const over = value > max;

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const dir = keyStep(event);
        if (!dir || locked) return;
        event.preventDefault();
        onChange?.(snap(clamp(Math.min(value, max) + dir * step, min, max), min, step));
    };

    return (
        <div
            ref={ref}
            className={`sl${off ? ' off' : ''}${disabled ? ' disabled' : ''}${over ? ' over' : ''}`}
            style={{ ...style, '--p': pct((Math.min(value, max) - min) / span) } as VarStyle}
            onPointerDown={onPointerDown}
            onKeyDown={onKeyDown}
            role="slider"
            aria-label={label}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={value}
            aria-disabled={locked}
            tabIndex={locked ? -1 : 0}
        >
            <div className="track" /><div className="fill" /><div className="th" />
            {overTip && <div className="over-tip">{overTip}</div>}
            {ends && <div className="ends"><span>{ends[0]}</span><span>{ends[1]}</span></div>}
        </div>
    );
}

//── 손잡이 두 개 범위 슬라이더 (사업 기간) ──
interface RangeSliderProps {
    value: [number, number];
    min: number;
    max: number;
    gap: number;
    ticks?: number[];
    tips: [string, string];
    ends: [ReactNode, ReactNode];
    onChange: (value: [number, number]) => void;
    label: string;
}

export function RangeSlider({ value, min, max, gap, ticks = [], tips, ends, onChange, label }: RangeSliderProps) {
    const span = max - min || 1;
    const activeRef = useRef<0 | 1>(1);
    const valueRef = useRef(value);
    valueRef.current = value;

    const move = (thumb: 0 | 1, raw: number) => {
        const [a, b] = valueRef.current;
        const v = Math.round(clamp(raw, min, max));
        if (thumb === 0) onChange([clamp(v, min, b - gap), b]);
        else onChange([a, clamp(v, a + gap, max)]);
    };

    const { ref, onPointerDown } = useTrackDrag((ratio, phase) => {
        const raw = min + ratio * span;
        if (phase === 'start') {
            const [a, b] = valueRef.current;
            activeRef.current = Math.abs(raw - a) <= Math.abs(raw - b) ? 0 : 1;
        }
        move(activeRef.current, raw);
    });

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const dir = keyStep(event);
        if (!dir) return;
        event.preventDefault();
        //Shift + 방향키 : 분담금 고시일, 방향키 : 최종 인가
        const thumb: 0 | 1 = event.shiftKey ? 0 : 1;
        move(thumb, value[thumb] + dir);
    };

    const pos = (v: number) => pct((v - min) / span);
    const near = (v: number) => (v - min) / span < 0.12;

    return (
        <div
            ref={ref}
            className="sl tall"
            style={{ '--a': pos(value[0]), '--p': pos(value[1]) } as VarStyle}
            onPointerDown={onPointerDown}
            onKeyDown={onKeyDown}
            role="slider"
            aria-label={`${label} (방향키: 최종 인가, Shift+방향키: 분담금 고시일)`}
            aria-valuetext={`${tips[0]}, ${tips[1]}`}
            tabIndex={0}
        >
            <div className="track" /><div className="fill" />
            {ticks.map((t) => <div key={t} className="tick" style={{ '--t': pos(t) } as VarStyle} />)}
            <div className="th a" /><div className="th" />
            <div className="tip" style={{ '--x': pos(value[0]), ...(near(value[0]) ? { transform: 'translateX(-15%)' } : {}) } as VarStyle}>{tips[0]}</div>
            <div className="tip" style={{ '--x': pos(value[1]) } as VarStyle}>{tips[1]}</div>
            <div className="ends"><span>{ends[0]}</span><span>{ends[1]}</span></div>
        </div>
    );
}

//── 노드 슬라이더 (용적률 · 임대동 층수) ──
interface NodeSliderProps {
    count: number;
    //현재 노드 번호. 노드 사이 값(직접 입력)이면 null 이고 freePos(0~1)에 마름모를 그린다
    index: number | null;
    freePos?: number | null;
    freeTip?: string;
    labels: { at: number; main?: ReactNode; sub?: ReactNode }[];
    onSelect?: (index: number) => void;
    disabled?: boolean;
    label: string;
}

export function NodeSlider({ count, index, freePos = null, freeTip, labels, onSelect, disabled, label }: NodeSliderProps) {
    const last = Math.max(count - 1, 1);
    const at = (i: number) => pct(i / last);
    const fillRatio = index !== null ? index / last : freePos ?? 0;
    const { ref, onPointerDown } = useTrackDrag((ratio) => {
        onSelect?.(clamp(Math.round(ratio * last), 0, count - 1));
    }, disabled || !onSelect);

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const dir = keyStep(event);
        if (!dir || disabled || !onSelect) return;
        event.preventDefault();
        const current = index ?? Math.round((freePos ?? 0) * last);
        onSelect(clamp(current + dir, 0, count - 1));
    };

    return (
        <div
            ref={ref}
            className={`node${disabled ? ' disabled' : ''}${index === null && freePos !== null ? ' freeon' : ''}`}
            style={{ '--p': pct(fillRatio) } as VarStyle}
            onPointerDown={onPointerDown}
            onKeyDown={onKeyDown}
            role="slider"
            aria-label={label}
            aria-valuenow={index ?? undefined}
            tabIndex={disabled ? -1 : 0}
        >
            <div className="track" /><div className="fill" />
            {freePos !== null && (
                <>
                    <div className="free" style={{ left: pct(freePos) }} />
                    <div className="free-tip" style={{ left: pct(freePos) }}>{freeTip}</div>
                </>
            )}
            {Array.from({ length: count }, (_, i) => {
                const isOn = index === i;
                const isIn = index !== null ? i < index : freePos !== null && i / last <= freePos;
                return <div key={i} className={`d${isOn ? ' on' : isIn ? ' in' : ''}`} style={{ left: at(i) }} />;
            })}
            {labels.map((item) => (
                <div
                    key={item.at}
                    className={`lb${item.at === 0 ? ' first' : ''}${item.at === count - 1 ? ' last' : ''}${index === item.at ? ' on' : ''}`}
                    style={{ left: at(item.at) }}
                >
                    {item.main !== undefined && <b>{item.main}</b>}
                    {item.sub}
                </div>
            ))}
        </div>
    );
}

//── 선택 버튼 묶음 ──
export function Seg<T extends string | number>({ options, value, onChange, label, style }: {
    options: { value: T; label: string }[];
    value: T;
    onChange: (value: T) => void;
    label: string;
    style?: CSSProperties;
}) {
    return (
        <div className="seg" role="radiogroup" aria-label={label} style={style}>
            {options.map((option) => (
                <button
                    key={String(option.value)}
                    type="button"
                    role="radio"
                    aria-checked={option.value === value}
                    className={option.value === value ? 'on' : ''}
                    onClick={() => onChange(option.value)}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}

//── 숫자 입력칸 (입력 중인 문자열을 따로 들고 있다가 숫자가 되면 알린다) ──
export function NumberInput({ value, onChange, step, placeholder, ariaLabel, disabled, className }: {
    value: number | null;
    onChange: (value: number | null) => void;
    step?: number;
    placeholder?: string;
    ariaLabel: string;
    disabled?: boolean;
    className?: string;
}) {
    const [text, setText] = useState(value === null ? '' : String(value));
    const focused = useRef(false);

    //바깥 값이 바뀌면(슬라이더 조작) 입력 중이 아닐 때만 따라간다
    useEffect(() => {
        if (!focused.current) setText(value === null ? '' : String(value));
    }, [value]);

    return (
        <input
            type="number"
            inputMode="decimal"
            step={step}
            value={text}
            disabled={disabled}
            placeholder={placeholder}
            aria-label={ariaLabel}
            className={className}
            onFocus={() => { focused.current = true; }}
            onBlur={() => {
                focused.current = false;
                setText(value === null ? '' : String(value));
            }}
            onChange={(event) => {
                setText(event.target.value);
                if (event.target.value.trim() === '') onChange(null);
                else {
                    const parsed = Number(event.target.value);
                    if (Number.isFinite(parsed)) onChange(parsed);
                }
            }}
        />
    );
}
