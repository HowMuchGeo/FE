import { api } from './client';
import type { ParcelInfo } from '../utils/parcel';

//재건축 대상 아파트 단지 (사용자 주소의 단지 + 조건에 맞는 인접 단지)
//  relation : self = 사용자 주소의 단지 / adjacent = 붙어 있는 단지 / across_road = 도로 하나를 두고 마주 보는 단지
export interface ApartmentComplex {
    id: string;
    name: string;
    address: string;
    relation: 'self' | 'adjacent' | 'across_road';
    household_count: number | null;
    approval_year: number | null;   //사용승인 연도
    confirmed?: boolean;            //false : 건축물대장에서 아파트로 확인하지 못해 주소의 필지를 그대로 받은 것 (self 만)
    parcels: ParcelInfo[];          //단지 필지 (계산 화면으로 그대로 넘긴다)
}

export interface AdjacentApartmentsResponse {
    apartments: ApartmentComplex[];
    unchecked_count?: number;       //건축물대장 조회에 실패해 확인하지 못한 후보 필지 수
}

//사용자 주소 기준 재건축 대상 아파트 목록 API HTTP Handler
//  백엔드 엔드포인트는 아직 없다 (프론트 먼저 제작) — 요청 · 응답 형태는 위 타입대로 맞춘다
export async function getAdjacentApartments(latitude: number, longitude: number, address: string): Promise<AdjacentApartmentsResponse> {
    const response = await api.post('/api/v1/apartments/adjacent', { latitude, longitude, address });
    return response.data;
}
