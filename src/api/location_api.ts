import { api } from './client';

//주소 → 좌표 변환 응답 (백엔드 LocationResponse)
export interface LocationResult {
    query: string;
    address_name: string;
    road_address: string | null;
    jibun_address: string | null;
    building_name: string | null;
    b_code: string | null;
    latitude: number;
    longitude: number;
    match_type: 'address' | 'keyword';
}

//주소 → 좌표 변환 API HTTP Handler
export async function geocodeAddress(address: string): Promise<LocationResult> {
    const response = await api.post('/api/v1/location', { address });
    return response.data;
}
