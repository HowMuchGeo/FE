import KakaoMap from './KakaoMap';
import { getVWorldCadastral } from '../api/cadastral_api';
import type { OrganizationMapView } from '../api/organization_api';
import type { ParcelInfo } from '../utils/parcel';
import { PARCEL_MAP_LEVEL } from '../utils/analysis';

interface ParcelMapPickerProps {
    selectedPnus: string[];
    selectedParcels: ParcelInfo[];
    onSelectionChange: (pnus: string[], parcels: ParcelInfo[]) => void;
    requestedMapView: OrganizationMapView | null;
    mapView: OrganizationMapView | null;
    onMapViewChange: (view: OrganizationMapView) => void;
    onRegionNameChange: (name: string) => void;
}

//지적도에서 필지 고르기 (클릭 · 드래그 모드). 지적도는 지도 레벨 2 이하에서만 불러온다
export default function ParcelMapPicker({
    selectedPnus,
    selectedParcels,
    onSelectionChange,
    requestedMapView,
    mapView,
    onMapViewChange,
    onRegionNameChange,
}: ParcelMapPickerProps) {
    const zoomedOut = mapView !== null && mapView.level > PARCEL_MAP_LEVEL;

    return (
        <div className="flex flex-col gap-2">
            <div className="relative h-[560px] overflow-hidden rounded-lg border border-slate-300 bg-slate-50">
                <KakaoMap
                    onLoadCadastralData={getVWorldCadastral}
                    onSelectionChange={onSelectionChange}
                    onRegionNameChange={onRegionNameChange}
                    selectedPnus={selectedPnus}
                    selectedParcels={selectedParcels}
                    requestedMapView={requestedMapView}
                    onMapViewChange={onMapViewChange}
                    showRegionName={false}
                />
                {zoomedOut && (
                    <div className="pointer-events-none absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-lg bg-slate-900/80 px-4 py-2 text-caption text-white">
                        지도를 더 확대하면 필지 경계가 나타납니다
                    </div>
                )}
            </div>
            <p className="text-caption text-slate-500">
                필지를 클릭해 선택하거나, 오른쪽 아래 <b className="text-slate-700">드래그 모드</b>로 여러 필지를 한 번에 고르세요. 선택한 필지 전체가 하나의 사업 구역으로 계산됩니다.
            </p>
        </div>
    );
}
