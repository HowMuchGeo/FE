import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Gnb from '../components/Gnb';
import RegionSearch, { type SearchMethod } from '../components/RegionSearch';
import AnalysisTypeSelect from '../components/AnalysisTypeSelect';
import ParcelMapPicker from '../components/ParcelMapPicker';
import ContributionModal from '../components/calc/ContributionModal';
import { useContributionCalculator } from '../hooks/useContributionCalculator';
import { getSavedAnalysis } from '../api/analysis_api';
import type { OrganizationMapView, OrganizationScenario } from '../api/organization_api';
import type { ParcelInfo } from '../utils/parcel';
import { PARCEL_MAP_LEVEL, PROJECT_TYPE_LABELS, type ProjectType, type SelectedLocation } from '../utils/analysis';

//메인 홈 페이지 : 위치 찾기 → 지도에서 필지 선택 → 사업 유형 선택 → 분담금 계산 모달
//  /home?saved=12 : 내 폴더에서 연 분석 (필지 · 설정을 복원하고 바로 계산한다)
export default function HomePage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [method, setMethod] = useState<SearchMethod>('map');
    const [location, setLocation] = useState<SelectedLocation | null>(null);
    const [regionName, setRegionName] = useState('');
    const [selectedPnus, setSelectedPnus] = useState<string[]>([]);
    const [selectedParcels, setSelectedParcels] = useState<ParcelInfo[]>([]);
    const [mapView, setMapView] = useState<OrganizationMapView | null>(null);
    const [requestedMapView, setRequestedMapView] = useState<OrganizationMapView | null>(null);
    const [chosenType, setChosenType] = useState<ProjectType>('redevelopment');
    const [modalOpen, setModalOpen] = useState(false);
    const [startError, setStartError] = useState<string | null>(null);
    const [pendingScenario, setPendingScenario] = useState<OrganizationScenario | null>(null);
    const [savedNotice, setSavedNotice] = useState<string | null>(null);

    const calculator = useContributionCalculator({
        pnus: selectedPnus,
        parcels: selectedParcels,
        mapView,
        chosenType: PROJECT_TYPE_LABELS[chosenType],
    });

    //같은 필지 목록이면 상태를 그대로 둔다 (매번 새 배열을 넣으면 지도 렌더가 반복된다)
    const handleSelectionChange = useCallback((pnus: string[], parcels: ParcelInfo[]) => {
        setSelectedPnus((prev) => (prev.join(',') === pnus.join(',') ? prev : pnus));
        setSelectedParcels((prev) => (prev.map((p) => p.pnu).join(',') === parcels.map((p) => p.pnu).join(',') ? prev : parcels));
        if (pnus.length) setStartError(null);
    }, []);

    //탭을 다시 열면 마지막으로 보던 화면에서 시작한다 (지도는 탭을 바꿀 때 새로 만들어진다)
    const handleMethodChange = (next: SearchMethod) => {
        if (next === 'map' && mapView) setRequestedMapView({ ...mapView });
        setMethod(next);
    };

    //주소 검색 → 그 위치의 지적도로 이동
    const handleLocationFound = (found: SelectedLocation) => {
        setLocation(found);
        setRequestedMapView({ latitude: found.latitude, longitude: found.longitude, level: PARCEL_MAP_LEVEL });
        setMethod('map');
    };

    const clearSelection = () => {
        setSelectedPnus([]);
        setSelectedParcels([]);
    };

    //분석 시작 → 분담금 계산 모달
    const handleStart = (type: ProjectType) => {
        if (selectedPnus.length === 0) {
            setStartError('지도에서 분석할 필지를 먼저 선택해 주세요. 주소로 위치를 찾은 뒤 지도에서 필지를 클릭하면 됩니다.');
            if (method !== 'map') handleMethodChange('map');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }
        setChosenType(type);
        setModalOpen(true);
    };

    //내 폴더에서 연 분석 : 필지 · 지도 위치를 먼저 맞추고, 다음 렌더에서 복원 계산한다
    const savedId = Number(searchParams.get('saved'));
    useEffect(() => {
        if (!Number.isInteger(savedId) || savedId <= 0) return;
        let cancelled = false;
        getSavedAnalysis(savedId)
            .then((analysis) => {
                if (cancelled) return;
                const scenario = analysis.scenario;
                setSelectedPnus(scenario.pnus);
                setSelectedParcels(scenario.parcels.map((p) => ({ pnu: p.pnu, area_m2: p.area_m2, land_price_per_m2: p.land_price_per_m2 })));
                setRequestedMapView({ ...scenario.map_view });
                setMapView({ ...scenario.map_view });
                setMethod('map');
                if (analysis.address) setLocation({ latitude: scenario.map_view.latitude, longitude: scenario.map_view.longitude, address: analysis.address, source: 'map' });
                if (analysis.project_type) setChosenType(analysis.project_type === '재건축' ? 'reconstruction' : 'redevelopment');
                setPendingScenario(scenario);
                setSavedNotice(`'${analysis.name}' 분석을 불러왔습니다.`);
            })
            .catch(() => setSavedNotice('저장된 분석을 불러오지 못했습니다. 삭제되었거나 접근 권한이 없습니다.'))
            .finally(() => {
                if (!cancelled) setSearchParams({}, { replace: true });
            });
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [savedId]);

    //필지가 반영된 뒤 복원 계산 (계산기 Hook 이 새 필지 목록을 받은 다음이어야 한다)
    const { restoreScenario } = calculator;
    useEffect(() => {
        if (!pendingScenario) return;
        if (pendingScenario.pnus.join(',') !== selectedPnus.join(',')) return;
        setPendingScenario(null);
        setModalOpen(true);
        void restoreScenario(pendingScenario);
    }, [pendingScenario, selectedPnus, restoreScenario]);

    const totalArea = selectedParcels.reduce((sum, parcel) => sum + (parcel.area_m2 || 0), 0);
    const judged = calculator.typeConfirmed ? calculator.projectType : calculator.previewType;

    const selectionSlot = (
        <div className={`flex items-center justify-between gap-4 rounded-lg border px-5 py-4 ${
            selectedPnus.length ? 'border-sky-300 bg-sky-50' : 'border-dashed border-slate-300 bg-slate-50'
        }`}>
            <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-caption-bold text-brand-700">
                    선택한 필지{location ? ` · ${location.address}` : regionName ? ` · ${regionName}` : ''}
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
            {selectedPnus.length > 0 && (
                <button
                    type="button"
                    onClick={clearSelection}
                    className="h-9 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-caption-bold text-slate-500 transition-colors hover:text-error"
                >
                    선택 초기화
                </button>
            )}
        </div>
    );

    return (
        <div className="min-h-screen bg-white text-slate-900">
            <Gnb />

            <main className="mx-auto flex w-full max-w-[1920px] flex-col gap-8 px-20 py-10">
                <section className="flex flex-col gap-3 rounded-2xl bg-sky-50 p-8">
                    <p className="text-caption-bold text-brand-700">재개발·재건축 사업 분석 서비스</p>
                    <h1 className="text-h2 text-slate-900">내 사업의 예상 분담금을 쉽고 정확하게 분석하세요.</h1>
                    <p className="text-body-md text-slate-600">
                        주소를 검색하거나 지도를 이용해 분석할 필지를 선택하고, 예상 분담금을 확인해 보세요.
                    </p>
                </section>

                {savedNotice && (
                    <p role="status" className="rounded-lg bg-sky-50 px-4 py-3 text-body-md text-brand-700">{savedNotice}</p>
                )}

                <RegionSearch
                    method={method}
                    onMethodChange={handleMethodChange}
                    location={location}
                    onLocationFound={handleLocationFound}
                    selectionSlot={selectionSlot}
                    mapSlot={
                        <ParcelMapPicker
                            selectedPnus={selectedPnus}
                            selectedParcels={selectedParcels}
                            onSelectionChange={handleSelectionChange}
                            requestedMapView={requestedMapView}
                            mapView={mapView}
                            onMapViewChange={setMapView}
                            onRegionNameChange={setRegionName}
                        />
                    }
                />
                <AnalysisTypeSelect onStart={handleStart} errorMessage={startError} />
            </main>

            {modalOpen && (
                <ContributionModal
                    calculator={calculator}
                    parcelCount={selectedPnus.length}
                    address={location?.address ?? (regionName || null)}
                    onClose={() => setModalOpen(false)}
                />
            )}
        </div>
    );
}
