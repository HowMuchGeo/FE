import { api } from './client';
import type { OrganizationScenario } from './organization_api';

export type ProjectTypeLabel = '재개발' | '재건축';

//내 폴더 목록 항목
export interface SavedAnalysisSummary {
    id: number;
    name: string;
    project_type: ProjectTypeLabel | null;
    address: string | null;
    parcel_count: number;
    zoning: string | null;
    created_at: string;
    updated_at: string;
}

//저장된 분석 (분석 화면 복원용 scenario 포함)
export interface SavedAnalysisDetail extends SavedAnalysisSummary {
    scenario: OrganizationScenario;
}

export interface SavedAnalysisCreateRequest {
    name: string;
    project_type?: ProjectTypeLabel | null;
    address?: string | null;
    scenario: OrganizationScenario;
}

//내 폴더 목록 API HTTP Handler
export async function getSavedAnalyses(): Promise<SavedAnalysisSummary[]> {
    const response = await api.get('/api/v1/analyses');
    return response.data.analyses;
}

//저장된 분석 단건 조회 API HTTP Handler
export async function getSavedAnalysis(id: number): Promise<SavedAnalysisDetail> {
    const response = await api.get(`/api/v1/analyses/${id}`);
    return response.data;
}

//분석 저장 API HTTP Handler
export async function createSavedAnalysis(body: SavedAnalysisCreateRequest): Promise<SavedAnalysisDetail> {
    const response = await api.post('/api/v1/analyses', body);
    return response.data;
}

//분석 이름 변경 API HTTP Handler
export async function renameSavedAnalysis(id: number, name: string): Promise<SavedAnalysisSummary> {
    const response = await api.patch(`/api/v1/analyses/${id}`, { name });
    return response.data;
}

//분석 삭제 API HTTP Handler
export async function deleteSavedAnalysis(id: number): Promise<void> {
    await api.delete(`/api/v1/analyses/${id}`);
}
