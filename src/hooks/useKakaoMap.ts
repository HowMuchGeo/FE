/// <reference types="vite/client" />
import { useEffect, useState, useRef } from 'react';
import { loadKakaoMaps } from '../utils/kakao';

type CadastralDataLoader = (geomFilter: string) => Promise<any>;

//KakaoMap Hook
export const useKakaoMap = (onLoadCadastralData : CadastralDataLoader) => {
    const mapRef = useRef<HTMLDivElement | null>(null);
    //필지별 폴리곤 (MultiPolygon 이면 조각이 여러 개)
    const polygonsRef = useRef<Record<string, any[]>>({});
    const featuresMapRef = useRef<Record<string, any>>({});

    const [map, setMap] = useState<any>(null);
    const [selectedPnus, setSelectedPnus] = useState<string[]>([]);
    const [regionName, setRegionName] = useState('');

    const selectedPnusRef = useRef<string[]>(selectedPnus);
    selectedPnusRef.current = selectedPnus;

    //Kakao Map 로드용 useEffect (SDK 는 utils/kakao 에서 한 번만 로드)
    useEffect(() => {
        let cancelled = false;
        loadKakaoMaps()
            .then((kakao) => {
                const container = mapRef.current;
                if (cancelled || !container) return;
                const kakaoMap = new kakao.maps.Map(container, {
                    center: new kakao.maps.LatLng(37.621, 127.059),
                    level: 2,
                });
                setMap(kakaoMap);
            })
            .catch((err) => console.error('[ 카카오맵 로드 오류 ] : ', err));
        return () => {
            cancelled = true;
        };
    }, []);

    //필지 Polygon 렌더링 및 이동 Handler
    //  깜빡임 방지 :
    //   ① 이미 그린 필지는 지우지 않고 그대로 둔다 (새 필지만 추가). 예전에는 지도가 멈출 때마다 전부 지우고 다시 그려서
    //      필지를 누를 때 생기는 미세한 이동(idle)에도 경계가 사라졌다 나타났다
    //   ② 화면보다 넓게(사방 50%) 받아 두고, 화면이 받아 둔 범위 안이면 다시 부르지 않는다
    //   ③ 연달아 멈추면 마지막 것만 부르고(디바운스), 늦게 온 이전 응답은 버린다
    useEffect(() => {
        if (!map) return;
        const kakao = (window as any).kakao;

        const useDistrictType = kakao.maps.MapTypeId.USE_DISTRICT;
        map.addOverlayMapTypeId(useDistrictType);
        const geocoder = new kakao.maps.services.Geocoder();

        //받아 둔 범위 [서, 남, 동, 북]
        let loadedBox: [number, number, number, number] | null = null;
        let requestSeq = 0;
        let debounceTimer: ReturnType<typeof setTimeout> | null = null;
        let disposed = false;

        //필지가 너무 많이 쌓이면(넓게 돌아다닌 경우) 한 번 비운다
        const MAX_PARCELS = 3000;

        const clearPolygons = () => {
            Object.values(polygonsRef.current).forEach((parts: any[]) => parts.forEach((poly) => poly.setMap(null)));
            polygonsRef.current = {};
            loadedBox = null;
        };

        const drawFeature = (feature: any) => {
            const { geometry, properties } = feature;
            const pnu = properties?.pnu;
            if (!pnu || !geometry) return;
            featuresMapRef.current[pnu] = feature;
            if (polygonsRef.current[pnu]) return;   //이미 그린 필지

            const makePath = (ring: number[][]) => ring.map(([lng, lat]) => new kakao.maps.LatLng(lat, lng));
            const rings: number[][][] = geometry.type === 'Polygon'
                ? [geometry.coordinates[0]]
                : geometry.type === 'MultiPolygon'
                    ? geometry.coordinates.map((polygon: number[][][]) => polygon[0])
                    : [];
            const isSelected = selectedPnusRef.current.includes(pnu);

            //MultiPolygon 은 조각마다 폴리곤이 생긴다. 모두 기억해야 선택 색이 조각 전부에 바뀐다
            polygonsRef.current[pnu] = rings.map((ring) => {
                const polygon = new kakao.maps.Polygon({
                    path: makePath(ring),
                    strokeWeight: 2,
                    strokeColor: '#ff7800',
                    strokeOpacity: 0.8,
                    fillColor: isSelected ? '#FF5733' : '#fff',
                    fillOpacity: isSelected ? 0.6 : 0.2,
                });
                polygon.setMap(map);
                kakao.maps.event.addListener(polygon, 'click', () => {
                    setSelectedPnus((prev) => (prev.includes(pnu) ? prev.filter((item) => item !== pnu) : [...prev, pnu]));
                });
                return polygon;
            });
        };

        const fetchRegionName = () => {
            const center = map.getCenter();
            geocoder.coord2RegionCode(center.getLng(), center.getLat(), (result: any, status: any) => {
                if (disposed || status !== kakao.maps.services.Status.OK) return;
                const regionH = result.find((item: any) => item.region_type === 'H');
                if (regionH) setRegionName((prev) => (prev === regionH.address_name ? prev : regionH.address_name));
            });
        };

        const loadParcels = async () => {
            //지적도는 레벨 2 이하에서만 그린다. 멀어지면 지우고, 다시 다가오면 새로 받는다
            if (map.getLevel() > 2) {
                clearPolygons();
                return;
            }
            const bounds = map.getBounds();
            const sw = bounds.getSouthWest();
            const ne = bounds.getNorthEast();
            const west = sw.getLng(), south = sw.getLat(), east = ne.getLng(), north = ne.getLat();

            //받아 둔 범위 안이면 다시 부르지 않는다
            if (loadedBox && west >= loadedBox[0] && south >= loadedBox[1] && east <= loadedBox[2] && north <= loadedBox[3]) return;

            const padX = (east - west) * 0.5;
            const padY = (north - south) * 0.5;
            const box: [number, number, number, number] = [west - padX, south - padY, east + padX, north + padY];
            const seq = ++requestSeq;
            try {
                const response = await onLoadCadastralData(`BOX(${box[0]},${box[1]},${box[2]},${box[3]})`);
                //늦게 도착한 이전 요청 · 화면을 떠난 뒤 온 응답은 버린다
                if (disposed || seq !== requestSeq) return;
                const features = response?.response?.result?.featureCollection?.features;
                if (!Array.isArray(features)) return;
                if (Object.keys(polygonsRef.current).length + features.length > MAX_PARCELS) clearPolygons();
                features.forEach(drawFeature);
                loadedBox = box;
            } catch (err) {
                console.log('[ 지적도 조회 오류 ] : ', err);
            }
        };

        const handleIdle = () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                fetchRegionName();
                void loadParcels();
            }, 250);
        };

        handleIdle();
        kakao.maps.event.addListener(map, 'idle', handleIdle);

        return () => {
            disposed = true;
            if (debounceTimer) clearTimeout(debounceTimer);
            kakao.maps.event.removeListener(map, 'idle', handleIdle);
            clearPolygons();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map]);

    //selectedPnus 변경시 폴리곤 색상 업데이트 (MultiPolygon 은 조각 전부)
    useEffect(() => {
        Object.entries(polygonsRef.current).forEach(([pnu, parts]: [string, any[]]) => {
            const isSelected = selectedPnus.includes(pnu);
            parts.forEach((polygon) => polygon.setOptions({
                fillColor: isSelected ? '#FF5733' : '#fff',
                fillOpacity: isSelected ? 0.6 : 0.2,
            }));
        });
    }, [selectedPnus]);

    return {
        mapRef,
        map,
        selectedPnus,
        setSelectedPnus,
        regionName,
        featuresMapRef,
    };
};