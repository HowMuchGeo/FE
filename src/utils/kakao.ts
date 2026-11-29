/// <reference types="vite/client" />

//카카오맵 SDK 는 window.kakao 전역으로 들어오고 타입 정의가 없다
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Kakao = any;

const SDK_SCRIPT_ID = 'kakao-map-sdk';
let loadingPromise: Promise<Kakao> | null = null;

//카카오맵 SDK 를 한 번만 로드하고, 준비된 window.kakao 를 돌려준다
//  홈(지도로 찾기)과 분석 페이지가 같은 스크립트를 공유한다
export function loadKakaoMaps(): Promise<Kakao> {
    const w = window as Kakao;
    if (w.kakao?.maps?.LatLng) return Promise.resolve(w.kakao);
    if (loadingPromise) return loadingPromise;

    loadingPromise = new Promise((resolve, reject) => {
        const onReady = () => w.kakao.maps.load(() => resolve(w.kakao));

        const existing = document.getElementById(SDK_SCRIPT_ID) as HTMLScriptElement | null;
        if (existing) {
            if (w.kakao?.maps) onReady();
            else existing.addEventListener('load', onReady, { once: true });
            return;
        }

        const script = document.createElement('script');
        script.id = SDK_SCRIPT_ID;
        script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${import.meta.env.VITE_KAKAO_JS_KEY}&libraries=services&autoload=false`;
        script.async = true;
        script.onload = onReady;
        script.onerror = () => {
            loadingPromise = null;
            reject(new Error('카카오맵 SDK 를 불러오지 못했습니다.'));
        };
        document.head.appendChild(script);
    });
    return loadingPromise;
}

//좌표 → 주소 (도로명 우선, 없으면 지번). 못 찾으면 null
export function reverseGeocode(kakao: Kakao, latitude: number, longitude: number): Promise<string | null> {
    return new Promise((resolve) => {
        const geocoder = new kakao.maps.services.Geocoder();
        geocoder.coord2Address(longitude, latitude, (result: Kakao[], status: string) => {
            if (status !== kakao.maps.services.Status.OK || !result?.length) {
                resolve(null);
                return;
            }
            const item = result[0];
            resolve(item.road_address?.address_name ?? item.address?.address_name ?? null);
        });
    });
}
