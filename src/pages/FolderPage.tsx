import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageLayout, { EmptyState, StatusMessage, buttonClass, formatDate } from '../components/PageLayout';
import {
    deleteSavedAnalysis,
    getSavedAnalyses,
    renameSavedAnalysis,
    type ProjectTypeLabel,
    type SavedAnalysisSummary,
} from '../api/analysis_api';
import { buildSavedAnalysisUrl } from '../utils/analysis';

type Filter = 'all' | ProjectTypeLabel;

const FILTERS: { value: Filter; label: string }[] = [
    { value: 'all', label: '전체' },
    { value: '재개발', label: '재개발' },
    { value: '재건축', label: '재건축' },
];

//저장된 분석 카드
function AnalysisCard({ analysis, onOpen, onRename, onDelete, busy }: {
    analysis: SavedAnalysisSummary;
    onOpen: () => void;
    onRename: (name: string) => Promise<void>;
    onDelete: () => void;
    busy: boolean;
}) {
    const [editing, setEditing] = useState(false);
    const [name, setName] = useState(analysis.name);

    const submitRename = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!name.trim() || name.trim() === analysis.name) {
            setEditing(false);
            setName(analysis.name);
            return;
        }
        await onRename(name.trim());
        setEditing(false);
    };

    return (
        <li className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <div className="flex items-center justify-between gap-2">
                <span className={`rounded-md px-2 py-0.5 text-caption-bold ${
                    analysis.project_type === '재건축' ? 'bg-violet-50 text-violet-700' : 'bg-sky-100 text-brand-700'
                }`}>
                    {analysis.project_type ?? '유형 미정'}
                </span>
                <span className="text-caption text-slate-500">수정 {formatDate(analysis.updated_at)}</span>
            </div>

            {editing ? (
                <form onSubmit={submitRename} className="flex gap-2">
                    <input
                        autoFocus
                        value={name}
                        maxLength={60}
                        onChange={(event) => setName(event.target.value)}
                        aria-label="분석 이름"
                        className="min-w-0 flex-1 rounded-lg border border-brand-700 px-3 py-2 text-body-md outline-none ring-1 ring-brand-700"
                    />
                    <button type="submit" disabled={busy} className={buttonClass.small}>저장</button>
                    <button type="button" onClick={() => { setEditing(false); setName(analysis.name); }} className={buttonClass.small}>취소</button>
                </form>
            ) : (
                <h2 className="truncate text-title-sm text-slate-900" title={analysis.name}>{analysis.name}</h2>
            )}

            <dl className="grid grid-cols-[72px_1fr] gap-y-1 text-caption">
                <dt className="text-slate-500">주소</dt>
                <dd className="truncate text-slate-700" title={analysis.address ?? ''}>{analysis.address ?? '-'}</dd>
                <dt className="text-slate-500">필지</dt>
                <dd className="text-slate-700">{analysis.parcel_count}개</dd>
                <dt className="text-slate-500">용도지역</dt>
                <dd className="text-slate-700">{analysis.zoning ?? '-'}</dd>
            </dl>

            <div className="mt-auto flex gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={onOpen} className={`${buttonClass.primary} h-10 flex-1`}>분석 열기</button>
                <button type="button" onClick={() => setEditing(true)} disabled={busy || editing} className={`${buttonClass.small} h-10`}>이름 변경</button>
                <button type="button" onClick={onDelete} disabled={busy} className={`${buttonClass.small} h-10 hover:text-error`}>삭제</button>
            </div>
        </li>
    );
}

//내 폴더 페이지
export default function FolderPage() {
    const navigate = useNavigate();
    const [analyses, setAnalyses] = useState<SavedAnalysisSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [filter, setFilter] = useState<Filter>('all');
    const [keyword, setKeyword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    useEffect(() => {
        getSavedAnalyses()
            .then(setAnalyses)
            .catch(() => setError('내 폴더를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'))
            .finally(() => setLoading(false));
    }, []);

    const visible = useMemo(() => {
        const query = keyword.trim().toLowerCase();
        return analyses.filter((analysis) =>
            (filter === 'all' || analysis.project_type === filter)
            && (!query || analysis.name.toLowerCase().includes(query) || (analysis.address ?? '').toLowerCase().includes(query))
        );
    }, [analyses, filter, keyword]);

    const handleRename = async (analysis: SavedAnalysisSummary, name: string) => {
        setBusyId(analysis.id);
        setError(null);
        try {
            const updated = await renameSavedAnalysis(analysis.id, name);
            setAnalyses((current) => current.map((item) => (item.id === analysis.id ? updated : item)));
            setNotice(`이름을 '${name}'(으)로 변경했습니다.`);
        } catch {
            setError('이름을 변경하지 못했습니다.');
        } finally {
            setBusyId(null);
        }
    };

    const handleDelete = async (analysis: SavedAnalysisSummary) => {
        if (!window.confirm(`'${analysis.name}' 분석을 삭제할까요? 삭제하면 되돌릴 수 없습니다.`)) return;
        setBusyId(analysis.id);
        setError(null);
        try {
            await deleteSavedAnalysis(analysis.id);
            setAnalyses((current) => current.filter((item) => item.id !== analysis.id));
            setNotice(`'${analysis.name}' 분석을 삭제했습니다.`);
        } catch {
            setError('분석을 삭제하지 못했습니다.');
        } finally {
            setBusyId(null);
        }
    };

    return (
        <PageLayout
            title="내 폴더"
            description="분석 화면에서 저장한 분석을 다시 열거나 관리할 수 있습니다."
            actions={<Link to="/home" className={buttonClass.primary}>새 분석 시작</Link>}
        >
            <div className="flex items-center justify-between gap-4">
                <div role="tablist" className="flex gap-2 rounded-lg bg-slate-50 p-1">
                    {FILTERS.map((item) => (
                        <button
                            key={item.value}
                            type="button"
                            role="tab"
                            aria-selected={filter === item.value}
                            onClick={() => setFilter(item.value)}
                            className={`h-10 cursor-pointer rounded-lg px-5 transition-colors ${
                                filter === item.value ? 'bg-sky-200 text-label text-brand-700' : 'text-body-md text-slate-600 hover:text-brand-700'
                            }`}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
                <label className="group flex h-12 w-[360px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 focus-within:border-brand-700 focus-within:ring-1 focus-within:ring-brand-700">
                    <img src="/icons/home/search.svg" alt="" className="group-focus-within:hidden" />
                    <img src="/icons/home/search-focus.svg" alt="" className="hidden group-focus-within:block" />
                    <input
                        value={keyword}
                        onChange={(event) => setKeyword(event.target.value)}
                        placeholder="이름 또는 주소로 검색"
                        aria-label="내 폴더 검색"
                        className="min-w-0 flex-1 bg-transparent text-body-md text-slate-700 outline-none placeholder:text-slate-500"
                    />
                </label>
            </div>

            {notice && <StatusMessage type="success">{notice}</StatusMessage>}
            {error && <StatusMessage type="error">{error}</StatusMessage>}

            {loading ? (
                <p className="text-body-md text-slate-500">내 폴더를 불러오고 있어요...</p>
            ) : analyses.length === 0 ? (
                <EmptyState
                    title="저장된 분석이 없습니다."
                    description="분석 화면 사이드바의 '내 폴더에 저장'으로 분석을 저장해 보세요."
                    action={<Link to="/home" className={buttonClass.primary}>분석 시작하기</Link>}
                />
            ) : visible.length === 0 ? (
                <EmptyState title="조건에 맞는 분석이 없습니다." description="필터나 검색어를 바꿔 보세요." />
            ) : (
                <ul className="grid grid-cols-3 gap-6">
                    {visible.map((analysis) => (
                        <AnalysisCard
                            key={analysis.id}
                            analysis={analysis}
                            busy={busyId === analysis.id}
                            onOpen={() => navigate(buildSavedAnalysisUrl(analysis.id))}
                            onRename={(name) => handleRename(analysis, name)}
                            onDelete={() => void handleDelete(analysis)}
                        />
                    ))}
                </ul>
            )}
        </PageLayout>
    );
}
