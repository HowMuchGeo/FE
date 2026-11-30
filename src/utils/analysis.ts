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

//사업 유형 페이지 주소 (재개발 · 재건축). 홈에서 입력한 주소를 query string 에 담아 새로고침해도 유지한다
export const PROJECT_PAGE_PATHS: Record<ProjectType, string> = {
    redevelopment: '/redevelopment',
    reconstruction: '/reconstruction',
};

export function buildProjectPageUrl(type: ProjectType, location: SelectedLocation): string {
    const params = new URLSearchParams({
        lat: location.latitude.toFixed(7),
        lng: location.longitude.toFixed(7),
        address: location.address,
    });
    if (location.buildingName) params.set('building', location.buildingName);
    return `${PROJECT_PAGE_PATHS[type]}?${params.toString()}`;
}

//사업 유형 페이지 주소에서 위치 꺼내기 (값이 없거나 잘못되면 null)
export function parseLocationParams(params: URLSearchParams): SelectedLocation | null {
    const latitude = Number(params.get('lat'));
    const longitude = Number(params.get('lng'));
    const address = params.get('address');
    if (!address || !Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude === 0 || longitude === 0) return null;
    return { latitude, longitude, address, buildingName: params.get('building'), source: 'address' };
}

//저장된 분석 열기 주소
export const buildSavedAnalysisUrl = (analysisId: number) => `/home?saved=${analysisId}`;

//필지가 보이는 지도 레벨 (지적도는 레벨 2 이하에서만 불러온다)
export const PARCEL_MAP_LEVEL = 2;
