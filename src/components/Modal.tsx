import { useEffect, useRef, type ReactNode } from 'react';

//가운데 모달 팝업 (배경 블러). ESC · 바깥 클릭으로 닫는다 (onClose 가 있을 때만)
export default function Modal({ title, children, actions, onClose }: {
    title: string;
    children?: ReactNode;
    actions: ReactNode;
    onClose?: () => void;
}) {
    const onCloseRef = useRef<(() => void) | undefined>(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onCloseRef.current?.();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/40 p-6 backdrop-blur-sm"
            onMouseDown={(event) => { if (event.target === event.currentTarget) onCloseRef.current?.(); }}
        >
            <div className="flex w-full max-w-[420px] flex-col gap-6 rounded-2xl bg-white p-8 shadow-card-md">
                <div className="flex flex-col gap-2 text-center">
                    <h2 className="text-h4 text-slate-900">{title}</h2>
                    {children && <div className="text-body-md text-slate-600">{children}</div>}
                </div>
                <div className="flex gap-3">{actions}</div>
            </div>
        </div>
    );
}
