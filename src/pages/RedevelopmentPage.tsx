import { useCallback, useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import Gnb from '../components/Gnb';
import ProjectNoticeModal from '../components/ProjectNoticeModal';
import ParcelMapPicker from '../components/ParcelMapPicker';
import ContributionModal from '../components/calc/ContributionModal';
import { useContributionCalculator } from '../hooks/useContributionCalculator';
import type { OrganizationMapView } from '../api/organization_api';
import type { ParcelInfo } from '../utils/parcel';
import { PARCEL_MAP_LEVEL, PROJECT_TYPE_LABELS, parseLocationParams } from '../utils/analysis';

//재개발 페이지 : 관련 주의사항(팝업) → 확인 → 지역 지도 → 필지 선택 → 선택 완료 → 계산 화면(팝업)
//  /redevelopment?lat=..&lng=..&address=.. — 홈에서 입력한 주소 위치로 지도를 연다
export default function RedevelopmentPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const location = useMemo(() => parseLocationParams(searchParams), [searchParams]);

    const [noticeConfirmed, setNoticeConfirmed] = useState(false);
    const [selectedPnus, setSelectedPnus] = useState<string[]>([]);
    const [selectedParcels, setSelectedParcels] = useState<ParcelInfo[]>([]);
    const [mapView, setMapView] = useState<OrganizationMapView | null>(null);
    const [regionName, setRegionName] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const requestedMapView = useMemo<OrganizationMapView | null>(
        () => (location ? { latitude: location.latitude, longitude: location.longitude, level: PARCEL_MAP_LEVEL } : null),
        [location]
    );

    const calculator = useContributionCalculator({
        pnus: selectedPnus,
        parcels: selectedParcels,
        mapView,
        chosenType: PROJECT_TYPE_LABELS.redevelopment,
    });

    //같은 필지 목록이면 상태를 그대로 둔다 (매번 새 배열을 넣으면 지도 렌더가 반복된다)
    const handleSelectionChange = useCallback((pnus: string[], parcels: ParcelInfo[]) => {
        setSelectedPnus((prev) => (prev.join(',') === pnus.join(',') ? prev : pnus));
        setSelectedParcels((prev) => (prev.map((p) => p.pnu).join(',') === parcels.map((p) => p.pnu).join(',') ? prev : parcels));
    }, []);

    const clearSelection = () => {
        setSelectedPnus([]);
        setSelectedParcels([]);
    };

    //주소 없이 들어오면 홈에서 주소부터 입력한다
    if (!location) return <Navigate to="/home" replace />;

    const totalArea = selectedParcels.reduce((sum, parcel) => sum + (parcel.area_m2 || 0), 0);
    const judged = calculator.typeConfirmed ? calculator.projectType : calculator.previewType;

    return (
        <div className="min-h-screen bg-white text-slate-900">
            <Gnb />

            <main className="mx-auto flex w-full max-w-[1920px] flex-col gap-8 px-20 py-10">
                <section className="flex flex-col gap-3 rounded-2xl bg-sky-50 p-8">
                    <p className="text-caption-bold text-brand-700">재개발 분석</p>
                    <h1 className="text-h2 text-slate-900">분석할 필지를 선택해 주세요.</h1>
                    <p className="text-body-md text-slate-600">
                        입력한 주소 주변 지도입니다. 지도에서 필지를 클릭하거나 드래그해 재개발 구역으로 묶을 필지를 고르세요.
                    </p>
                </section>

                <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white px-8 py-7 shadow-card">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex flex-col gap-1.5">
                            <h2 className="text-h4 text-slate-900">지역 지도</h2>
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

                    {noticeConfirmed && (
                        <ParcelMapPicker
                            selectedPnus={selectedPnus}
                            selectedParcels={selectedParcels}
                            onSelectionChange={handleSelectionChange}
                            requestedMapView={requestedMapView}
                            mapView={mapView}
                            onMapViewChange={setMapView}
                            onRegionNameChange={setRegionName}
                        />
                    )}

                    <div className={`flex items-center justify-between gap-4 rounded-lg border px-5 py-4 ${
                        selectedPnus.length ? 'border-sky-300 bg-sky-50' : 'border-dashed border-slate-300 bg-slate-50'
                    }`}>
                        <div className="flex min-w-0 flex-col gap-0.5">
                            <span className="text-caption-bold text-brand-700">
                                선택한 필지{regionName ? ` · ${regionName}` : ''}
                            </span>
                            {selectedPnus.length ? (
                                <span className="text-body-lg text-slate-900">
                                    {selectedPnus.length}개 필지 · 면적 {Math.round(totalArea).toLocaleString('ko-KR')}㎡
                                    {judged && (
                                        <span className={`ml-2 rounded-md px-2 py-0.5 text-caption-bold ${judged === '재건축' ? 'bg-violet-50 text-violet-700' : 'bg-white text-brand-700'}`}>
                                            {judged} 사업으로 판정
                                        </span>
                                    )}
                                </span>
                            ) : (
                                <span className="text-body-md text-slate-500">아직 선택한 필지가 없습니다. 지도에서 필지를 클릭해 주세요.</span>
                            )}
                        </div>
                        <div className="flex shrink-0 gap-2">
                            {selectedPnus.length > 0 && (
                                <button
                                    type="button"
                                    onClick={clearSelection}
                                    className="h-11 cursor-pointer rounded-lg border border-slate-300 bg-white px-4 text-caption-bold text-slate-500 transition-colors hover:text-error"
                                >
                                    선택 초기화
                                </button>
                            )}
                            <button
                                type="button"
                                disabled={selectedPnus.length === 0}
                                onClick={() => setModalOpen(true)}
                                className="h-11 cursor-pointer rounded-lg bg-brand-700 px-6 text-label text-white transition-colors enabled:hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                            >
                                선택 완료
                            </button>
                        </div>
                    </div>
                </section>
            </main>

            {!noticeConfirmed && (
                <ProjectNoticeModal type="redevelopment" onConfirm={() => setNoticeConfirmed(true)} onBack={() => navigate('/home')} />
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
