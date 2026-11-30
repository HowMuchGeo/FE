import { PROJECT_TYPE_LABELS, type ProjectType } from '../utils/analysis';
import { PROJECT_NOTICES } from '../utils/projectNotices';

interface ProjectNoticeModalProps {
    type: ProjectType;
    //확인 → 지도 화면으로
    onConfirm: () => void;
    //홈으로 돌아가기
    onBack: () => void;
    //확인 버튼 글자 (재건축 명세 : 「예, 확인했습니다」)
    confirmLabel?: string;
}

//사업 유형 페이지에 들어가면 먼저 띄우는 관련 주의사항 팝업 (확인해야 다음 단계로 간다)
export default function ProjectNoticeModal({ type, onConfirm, onBack, confirmLabel = '확인했습니다' }: ProjectNoticeModalProps) {
    const label = PROJECT_TYPE_LABELS[type];
    const notices = PROJECT_NOTICES[type];

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={`${label} 관련 주의사항`}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/40 p-6 backdrop-blur-sm"
        >
            <div className="flex max-h-[88vh] w-full max-w-[760px] flex-col gap-5 rounded-2xl bg-white p-8 shadow-card-md">
                <div className="flex flex-col gap-1.5">
                    <p className="text-caption-bold text-brand-700">{label} 분석</p>
                    <h2 className="text-h4 text-slate-900">{label} 관련 주의사항</h2>
                    <p className="text-body-md text-slate-600">분석을 시작하기 전에 아래 내용을 확인해 주세요.</p>
                </div>

                <ol className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 px-5 py-4">
                    {notices.map((notice, index) => (
                        <li key={index} className="flex gap-3 text-body-md text-slate-700">
                            <span className="w-6 shrink-0 text-right text-caption-bold leading-6 text-brand-700">{index + 1}</span>
                            <span className="leading-6">{notice}</span>
                        </li>
                    ))}
                </ol>

                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={onBack}
                        className="h-12 flex-1 cursor-pointer rounded-lg border border-slate-300 bg-white text-label text-slate-600 transition-colors hover:bg-slate-50"
                    >
                        홈으로
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className="h-12 flex-[2] cursor-pointer rounded-lg bg-brand-700 text-label text-white transition-colors hover:bg-brand-800"
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
