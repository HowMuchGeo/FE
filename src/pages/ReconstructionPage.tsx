import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import Gnb from '../components/Gnb';
import Modal from '../components/Modal';
import ProjectNoticeModal from '../components/ProjectNoticeModal';
import ContributionModal from '../components/calc/ContributionModal';
import { useContributionCalculator } from '../hooks/useContributionCalculator';
import { getAdjacentApartments, type ApartmentComplex } from '../api/apartment_api';
import { PROJECT_TYPE_LABELS, parseLocationParams } from '../utils/analysis';

const RELATION_LABELS: Record<ApartmentComplex['relation'], string> = {
    self: '사용자 주소 아파트',
    adjacent: '붙어 있는 단지',
    across_road: '도로 건너 단지',
};

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

//아파트 단지 한 줄 (체크하면 사용자 주소 아파트와 묶인다. 사용자 주소 아파트는 항상 포함)
function ApartmentRow({ apartment, checked, locked, onToggle }: {
    apartment: ApartmentComplex;
    checked: boolean;
    locked: boolean;
    onToggle: () => void;
}) {
    const area = apartment.parcels.reduce((sum, parcel) => sum + (parcel.area_m2 || 0), 0);
    const details = [
        apartment.household_count ? `${apartment.household_count.toLocaleString('ko-KR')}세대` : null,
        apartment.approval_year ? `${apartment.approval_year}년 사용승인` : null,
        area > 0 ? `대지 ${Math.round(area).toLocaleString('ko-KR')}㎡` : null,
    ].filter(Boolean).join(' · ');

    return (
        <label className={`flex items-center gap-4 rounded-lg border px-5 py-4 transition-colors ${
            checked ? 'border-sky-300 bg-sky-50' : 'border-slate-200 bg-white hover:bg-slate-50'
        } ${locked ? '' : 'cursor-pointer'}`}>
            <input
                type="checkbox"
                checked={checked}
                disabled={locked}
                onChange={onToggle}
                aria-label={`${apartment.name} 묶기`}
                className="h-5 w-5 shrink-0 accent-brand-700"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center gap-2 text-body-lg text-slate-900">
                    {apartment.name}
                    <span className={`rounded-md px-2 py-0.5 text-caption-bold ${locked ? 'bg-brand-700 text-white' : 'bg-white text-brand-700'}`}>
                        {RELATION_LABELS[apartment.relation]}
                    </span>
                </span>
                <span className="text-body-md text-slate-600">{apartment.address}</span>
                {details && <span className="text-caption text-slate-500">{details}</span>}
            </div>
            {locked && <span className="shrink-0 text-caption text-slate-500">항상 포함</span>}
        </label>
    );
}

//재건축 페이지 : 관련 주의사항(팝업) → 확인 → 주소지 인접 아파트 목록 → 아파트 선택(묶기) → 범위 선택 완료 → 계산 화면(팝업)
//  /reconstruction?lat=..&lng=..&address=.. — 홈에서 입력한 주소 기준
export default function ReconstructionPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const location = useMemo(() => parseLocationParams(searchParams), [searchParams]);

    const [noticeConfirmed, setNoticeConfirmed] = useState(false);
    const [status, setStatus] = useState<LoadStatus>('idle');
    const [apartments, setApartments] = useState<ApartmentComplex[]>([]);
    const [checkedIds, setCheckedIds] = useState<string[]>([]);
    const [uncheckedCount, setUncheckedCount] = useState(0);
    const [startError, setStartError] = useState<string | null>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    //주의사항을 확인한 뒤 아파트 목록을 불러온다
    useEffect(() => {
        if (!noticeConfirmed || !location) return;
        let cancelled = false;
        setStatus('loading');
        getAdjacentApartments(location.latitude, location.longitude, location.address)
            .then((data) => {
                if (cancelled) return;
                setApartments(Array.isArray(data?.apartments) ? data.apartments : []);
                setCheckedIds([]);
                setUncheckedCount(Number(data?.unchecked_count) || 0);
                setStatus('ready');
            })
            .catch(() => {
                if (!cancelled) setStatus('error');
            });
        return () => {
            cancelled = true;
        };
    }, [noticeConfirmed, location, reloadKey]);

    const own = apartments.find((apartment) => apartment.relation === 'self') ?? null;
    const neighbors = apartments.filter((apartment) => apartment.relation !== 'self');
    //체크한 단지를 위로 올린다 (명세 : 선택 시 체크 표시 + 아파트 단지와 묶임)
    const checkedNeighbors = checkedIds
        .map((id) => neighbors.find((apartment) => apartment.id === id))
        .filter((apartment): apartment is ApartmentComplex => Boolean(apartment));
    const uncheckedNeighbors = neighbors.filter((apartment) => !checkedIds.includes(apartment.id));

    //묶인 단지 전체의 필지 (사용자 주소 아파트 + 체크한 단지)
    const bundle = useMemo(() => (own ? [own, ...checkedNeighbors] : []), [own, checkedNeighbors]);
    const bundleKey = bundle.map((apartment) => apartment.id).join(',');
    const selectedParcels = useMemo(
        () => bundle.flatMap((apartment) => apartment.parcels),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [bundleKey]
    );
    const selectedPnus = useMemo(() => selectedParcels.map((parcel) => parcel.pnu), [selectedParcels]);

    const calculator = useContributionCalculator({
        pnus: selectedPnus,
        parcels: selectedParcels,
        mapView: null,
        chosenType: PROJECT_TYPE_LABELS.reconstruction,
    });

    //주소 없이 들어오면 홈에서 주소부터 입력한다
    if (!location) return <Navigate to="/home" replace />;

    const toggle = (id: string) => setCheckedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
    const totalHouseholds = bundle.reduce((sum, apartment) => sum + (apartment.household_count ?? 0), 0);

    return (
        <div className="min-h-screen bg-white text-slate-900">
            <Gnb />

            <main className="mx-auto flex w-full max-w-[1920px] flex-col gap-8 px-20 py-10">
                <section className="flex flex-col gap-3 rounded-2xl bg-sky-50 p-8">
                    <p className="text-caption-bold text-brand-700">재건축 분석</p>
                    <h1 className="text-h2 text-slate-900">재건축 대상 아파트를 선택해 주세요.</h1>
                    <p className="text-body-md text-slate-600">
                        입력한 주소의 아파트와, 붙어 있거나 도로 하나를 두고 마주 보는 단지입니다. 함께 재건축할 단지를 체크해 묶을 수 있습니다.
                    </p>
                </section>

                <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white px-8 py-7 shadow-card">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex flex-col gap-1.5">
                            <h2 className="text-h4 text-slate-900">주소지 인접 아파트 목록</h2>
                            <p className="text-body-md text-slate-600">
                                입력한 주소 : {location.address}
                                {location.buildingName ? ` (${location.buildingName})` : ''}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate('/home')}
                            className="h-10 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white px-4 text-caption-bold text-slate-600 transition-colors hover:bg-slate-50"
                        >
                            주소 다시 입력
                        </button>
                    </div>

                    {status === 'loading' && (
                        <p className="rounded-lg bg-slate-50 px-5 py-10 text-center text-body-md text-slate-500">아파트 단지를 찾고 있어요...</p>
                    )}

                    {status === 'error' && (
                        <div className="flex items-center justify-between gap-4 rounded-lg bg-error-50 px-5 py-4">
                            <p role="alert" className="text-body-md text-error">아파트 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
                            <button
                                type="button"
                                onClick={() => setReloadKey((key) => key + 1)}
                                className="h-9 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-caption-bold text-slate-600"
                            >
                                다시 시도
                            </button>
                        </div>
                    )}

                    {status === 'ready' && !own && (
                        <p role="alert" className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center text-body-md text-slate-600">
                            입력한 주소에서 아파트 단지를 찾지 못했습니다. 아파트가 아니라면 재개발 분석을 이용해 주세요.
                        </p>
                    )}

                    {status === 'ready' && own && own.confirmed === false && (
                        <p role="status" className="rounded-lg bg-slate-50 px-5 py-3 text-body-md text-slate-600">
                            입력한 주소를 건축물대장에서 아파트 단지로 확인하지 못했습니다. 주소의 필지 그대로 분담금을 계산할 수 있습니다.
                        </p>
                    )}

                    {status === 'ready' && own && uncheckedCount > 0 && (
                        <p role="status" className="rounded-lg bg-slate-50 px-5 py-3 text-body-md text-slate-600">
                            주변 필지 {uncheckedCount}곳은 건축물대장 조회에 실패해 확인하지 못했습니다. 인접 아파트가 더 있을 수 있습니다.
                        </p>
                    )}

                    {status === 'ready' && own && (
                        <>
                            <div className="flex flex-col gap-2">
                                <span className="text-caption-bold text-slate-500">묶인 단지 ({bundle.length})</span>
                                <ApartmentRow apartment={own} checked locked onToggle={() => undefined} />
                                {checkedNeighbors.map((apartment) => (
                                    <ApartmentRow key={apartment.id} apartment={apartment} checked locked={false} onToggle={() => toggle(apartment.id)} />
                                ))}
                            </div>

                            <div className="flex flex-col gap-2">
                                <span className="text-caption-bold text-slate-500">인접 아파트 ({uncheckedNeighbors.length})</span>
                                {uncheckedNeighbors.length ? (
                                    uncheckedNeighbors.map((apartment) => (
                                        <ApartmentRow key={apartment.id} apartment={apartment} checked={false} locked={false} onToggle={() => toggle(apartment.id)} />
                                    ))
                                ) : (
                                    <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-5 py-4 text-body-md text-slate-500">
                                        {neighbors.length ? '인접 아파트를 모두 묶었습니다.' : '조건에 맞는 인접 아파트 단지가 없습니다.'}
                                    </p>
                                )}
                            </div>
                        </>
                    )}

                    <div className={`flex items-center justify-between gap-4 rounded-lg border px-5 py-4 ${
                        own ? 'border-sky-300 bg-sky-50' : 'border-dashed border-slate-300 bg-slate-50'
                    }`}>
                        <div className="flex min-w-0 flex-col gap-0.5">
                            <span className="text-caption-bold text-brand-700">선택한 범위</span>
                            {own ? (
                                <span className="text-body-lg text-slate-900">
                                    {bundle.map((apartment) => apartment.name).join(' + ')}
                                    {totalHouseholds > 0 && <span className="ml-2 text-body-md text-slate-600">총 {totalHouseholds.toLocaleString('ko-KR')}세대</span>}
                                </span>
                            ) : (
                                <span className="text-body-md text-slate-500">
                                    {status === 'loading' || status === 'idle' ? '아파트 단지를 찾고 있어요...' : '입력한 주소에서 계산할 필지를 찾지 못했습니다.'}
                                </span>
                            )}
                        </div>
                        <button
                            type="button"
                            disabled={status === 'loading' || status === 'idle'}
                            onClick={() => {
                                //인접 아파트를 고르지 않아도 주소의 단지만으로 계산한다. 계산할 필지가 없을 때만 막는다
                                if (selectedPnus.length === 0) {
                                    setStartError('입력한 주소에서 계산할 필지를 찾지 못했습니다. 주소를 다시 입력해 주세요.');
                                    return;
                                }
                                setStartError(null);
                                setConfirmOpen(true);
                            }}
                            className="h-11 shrink-0 cursor-pointer rounded-lg bg-brand-700 px-6 text-label text-white transition-colors enabled:hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                        >
                            범위 선택 완료
                        </button>
                    </div>
                    {startError && <p role="alert" className="text-body-md text-error">{startError}</p>}
                </section>
            </main>

            {!noticeConfirmed && (
                <ProjectNoticeModal
                    type="reconstruction"
                    confirmLabel="예, 확인했습니다"
                    onConfirm={() => setNoticeConfirmed(true)}
                    onBack={() => navigate('/home')}
                />
            )}

            {confirmOpen && (
                <Modal
                    title="범위 선택을 완료하셨습니까?"
                    onClose={() => setConfirmOpen(false)}
                    actions={
                        <>
                            <button
                                type="button"
                                onClick={() => setConfirmOpen(false)}
                                className="h-12 flex-1 cursor-pointer rounded-lg border border-slate-300 bg-white text-label text-slate-600 transition-colors hover:bg-slate-50"
                            >
                                아니오
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setConfirmOpen(false);
                                    setModalOpen(true);
                                }}
                                className="h-12 flex-1 cursor-pointer rounded-lg bg-brand-700 text-label text-white transition-colors hover:bg-brand-800"
                            >
                                예
                            </button>
                        </>
                    }
                >
                    {bundle.map((apartment) => apartment.name).join(' + ')}
                    <br />
                    위 단지로 분담금을 계산합니다.
                </Modal>
            )}

            {modalOpen && (
                <ContributionModal
                    calculator={calculator}
                    parcelCount={selectedPnus.length}
                    address={location.address}
                    onClose={() => setModalOpen(false)}
                />
            )}
        </div>
    );
}
