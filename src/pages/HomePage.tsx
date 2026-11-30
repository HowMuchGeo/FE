import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Gnb from '../components/Gnb';
import RegionSearch from '../components/RegionSearch';
import AnalysisTypeSelect from '../components/AnalysisTypeSelect';
import ContributionModal from '../components/calc/ContributionModal';
import { useContributionCalculator } from '../hooks/useContributionCalculator';
import { getSavedAnalysis } from '../api/analysis_api';
import type { OrganizationMapView, OrganizationScenario } from '../api/organization_api';
import type { ParcelInfo } from '../utils/parcel';
import { PROJECT_TYPE_LABELS, buildProjectPageUrl, type ProjectType, type SelectedLocation } from '../utils/analysis';

//메인 홈 페이지 : 주소 입력 → 사업 유형 선택 → 사업 유형 페이지 (재개발 : 주의사항 → 지도 → 필지 선택 → 계산)
//  /home?saved=12 : 내 폴더에서 연 분석 (필지 · 설정을 복원하고 바로 계산한다)
export default function HomePage() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [location, setLocation] = useState<SelectedLocation | null>(null);
    const [selectedPnus, setSelectedPnus] = useState<string[]>([]);
    const [selectedParcels, setSelectedParcels] = useState<ParcelInfo[]>([]);
    const [mapView, setMapView] = useState<OrganizationMapView | null>(null);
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

    //주소 입력 → 그 주소만 받는다
    const handleLocationFound = (found: SelectedLocation) => {
        setLocation(found);
        setStartError(null);
    };

    //주소를 지우면 이전에 고른 필지도 함께 지운다
    const clearLocation = () => {
        setLocation(null);
        setSelectedPnus([]);
        setSelectedParcels([]);
    };

    //분석 시작 → 사업 유형 페이지
    const handleStart = (type: ProjectType) => {
        if (!location) {
            setStartError('주소를 먼저 입력해 주세요.');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }
        navigate(buildProjectPageUrl(type, location));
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
                setMapView({ ...scenario.map_view });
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

    return (
        <div className="min-h-screen bg-white text-slate-900">
            <Gnb />

            <main className="mx-auto flex w-full max-w-[1920px] flex-col gap-8 px-20 py-10">
                <section className="flex flex-col gap-3 rounded-2xl bg-sky-50 p-8">
                    <p className="text-caption-bold text-brand-700">재개발·재건축 사업 분석 서비스</p>
                    <h1 className="text-h2 text-slate-900">내 사업의 예상 분담금을 쉽고 정확하게 분석하세요.</h1>
                    <p className="text-body-md text-slate-600">
                        주소를 입력하고 사업 유형을 골라 예상 분담금을 확인해 보세요.
                    </p>
                </section>

                {savedNotice && (
                    <p role="status" className="rounded-lg bg-sky-50 px-4 py-3 text-body-md text-brand-700">{savedNotice}</p>
                )}

                <RegionSearch location={location} onLocationFound={handleLocationFound} onClear={clearLocation} />
                <AnalysisTypeSelect onStart={handleStart} errorMessage={startError} />
            </main>

            {modalOpen && (
                <ContributionModal
                    calculator={calculator}
                    parcelCount={selectedPnus.length}
                    address={location?.address ?? null}
                    onClose={() => setModalOpen(false)}
                />
            )}
        </div>
    );
}
