import type { ProjectTypeLabel } from '../api/analysis_api';

//홈에서 고른 분석 위치
export interface SelectedLocation {
    latitude: number;
    longitude: number;
    address: string;
    buildingName?: string | null;
    source: 'address' | 'map';
}

export type ProjectType = 'redevelopment' | 'reconstruction';

export const PROJECT_TYPE_LABELS: Record<ProjectType, ProjectTypeLabel> = {
    redevelopment: '재개발',
    reconstruction: '재건축',
};

export const isProjectType = (value: string | null): value is ProjectType =>
    value === 'redevelopment' || value === 'reconstruction';

//분석 페이지 주소. 새로고침해도 유지되도록 query string 에 담는다
export function buildAnalysisUrl(type: ProjectType, location: SelectedLocation): string {
    const params = new URLSearchParams({
        type,
        lat: location.latitude.toFixed(7),
        lng: location.longitude.toFixed(7),
        address: location.address,
    });
    return `/analysis?${params.toString()}`;
}

//저장된 분석 열기 주소
export const buildSavedAnalysisUrl = (analysisId: number) => `/home?saved=${analysisId}`;

//필지가 보이는 지도 레벨 (지적도는 레벨 2 이하에서만 불러온다)
export const PARCEL_MAP_LEVEL = 2;
