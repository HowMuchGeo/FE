import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

type ToastType = 'info' | 'success' | 'error';

interface ToastItem {
    id: number;
    message: string;
    type: ToastType;
}

interface ToastContextValue {
    toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

//토스트 표시 시간 (ms)
const TOAST_DURATION = 3200;

const TYPE_CLASS: Record<ToastType, string> = {
    info: 'bg-slate-900 text-white',
    success: 'bg-brand-700 text-white',
    error: 'bg-error text-white',
};

//화면 상단 가운데에 잠깐 뜨는 알림 (기능명세의 「토스트 표시」)
//  같은 문구가 연달아 오면 하나만 남긴다. 줄바꿈(\n)은 그대로 보여 준다
export function ToastProvider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<ToastItem[]>([]);
    const seq = useRef(0);

    const toast = useCallback((message: string, type: ToastType = 'info') => {
        const id = ++seq.current;
        setItems((current) => [...current.filter((item) => item.message !== message), { id, message, type }].slice(-3));
        window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), TOAST_DURATION);
    }, []);

    const value = useMemo(() => ({ toast }), [toast]);

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-6 z-[100] flex flex-col items-center gap-2 px-4">
                {items.map((item) => (
                    <div
                        key={item.id}
                        role={item.type === 'error' ? 'alert' : 'status'}
                        className={`pointer-events-auto max-w-[480px] whitespace-pre-line rounded-lg px-5 py-3 text-center text-body-md shadow-card-md ${TYPE_CLASS[item.type]}`}
                    >
                        {item.message}
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) throw new Error('useToast 는 ToastProvider 안에서만 쓸 수 있습니다.');
    return context.toast;
}
