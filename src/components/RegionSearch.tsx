import { useState, type ReactNode } from 'react';
import { isAxiosError } from 'axios';
import { geocodeAddress } from '../api/location_api';
import type { SelectedLocation } from '../utils/analysis';

export type SearchMethod = 'address' | 'map';

//검색 방식 탭 버튼
interface TabButtonProps {
    label: string;
    selected: boolean;
    onClick: () => void;
}

function TabButton({ label, selected, onClick }: TabButtonProps) {
    return (
        <button
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={onClick}
            className={`h-14 flex-1 cursor-pointer rounded-lg transition-colors ${
                selected ? 'bg-sky-200 text-title-sm text-brand-700' : 'bg-slate-50 text-body-lg text-slate-600 hover:text-brand-700'
            }`}
        >
            {label}
        </button>
    );
}

interface RegionSearchProps {
    method: SearchMethod;
    onMethodChange: (method: SearchMethod) => void;
    location: SelectedLocation | null;
    //주소를 찾으면 지도로 찾기 탭으로 넘어가 그 위치의 필지를 고르게 한다
    onLocationFound: (location: SelectedLocation) => void;
    //지도로 찾기 탭 내용 (지적도 필지 선택)
    mapSlot: ReactNode;
    //선택한 필지 요약 (두 탭 공통)
    selectionSlot?: ReactNode;
}

//분석할 지역 선택 (주소로 찾기/지도로 찾기)
export default function RegionSearch({ method, onMethodChange, location, onLocationFound, mapSlot, selectionSlot }: RegionSearchProps) {
    const [address, setAddress] = useState('');
    const [searching, setSearching] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);

    const handleSearch = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const query = address.trim();
        if (query.length < 2) {
            setSearchError('주소를 2자 이상 입력해 주세요.');
            return;
        }

        setSearching(true);
        setSearchError(null);
        try {
            const result = await geocodeAddress(query);
            onLocationFound({
                latitude: result.latitude,
                longitude: result.longitude,
                address: result.road_address ?? result.address_name,
                buildingName: result.building_name,
                source: 'address',
            });
        } catch (err) {
            const status = isAxiosError(err) ? err.response?.status : undefined;
            setSearchError(
                status === 404
                    ? '입력한 주소를 찾지 못했습니다. 도로명 또는 지번 주소를 확인해 주세요.'
                    : '주소 검색 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
            );
        } finally {
            setSearching(false);
        }
    };

    return (
        <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white px-8 py-7 shadow-card">
            <div className="flex flex-col gap-1.5">
                <h2 className="text-h4 text-slate-900">분석할 지역을 선택해 주세요.</h2>
                <p className="text-body-md text-slate-600">주소로 위치를 찾은 뒤, 지도에서 분석할 필지를 직접 선택합니다.</p>
            </div>

            <div role="tablist" className="flex gap-2 rounded-lg bg-slate-50 p-1">
                <TabButton label="주소로 찾기" selected={method === 'address'} onClick={() => onMethodChange('address')} />
                <TabButton label="지도로 찾기" selected={method === 'map'} onClick={() => onMethodChange('map')} />
            </div>

            {method === 'address' && (
                <form className="flex flex-col gap-2" onSubmit={handleSearch}>
                    <div className="flex gap-3">
                        <label className={`group flex h-14 flex-1 items-center gap-2 rounded-lg border bg-white px-4 focus-within:ring-1 ${
                            searchError ? 'border-error focus-within:ring-error' : 'border-slate-300 focus-within:border-brand-700 focus-within:ring-brand-700'
                        }`}>
                            <img src="/icons/home/search.svg" alt="" className="group-focus-within:hidden" />
                            <img src="/icons/home/search-focus.svg" alt="" className="hidden group-focus-within:block" />
                            <input
                                type="text"
                                value={address}
                                onChange={(e) => {
                                    setAddress(e.target.value);
                                    setSearchError(null);
                                }}
                                placeholder="도로명 또는 지번 주소를 입력해 주세요."
                                aria-label="주소 검색"
                                className="min-w-0 flex-1 bg-transparent text-body-lg text-slate-700 outline-none placeholder:text-slate-500"
                            />
                        </label>
                        <button
                            type="submit"
                            disabled={searching}
                            className="h-14 w-[100px] cursor-pointer rounded-lg bg-brand-700 text-label text-white transition-colors enabled:hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                        >
                            {searching ? '검색 중' : '검색'}
                        </button>
                    </div>
                    {searchError ? (
                        <p role="alert" className="text-caption text-error">{searchError}</p>
                    ) : (
                        <p className="text-caption text-slate-500">
                            {location
                                ? `최근 검색 : ${location.address}${location.buildingName ? ` (${location.buildingName})` : ''} — 지도로 찾기에서 필지를 선택하세요.`
                                : '주소를 입력하면 해당 위치의 지도로 이동합니다. 예) 서울 노원구 상계로 70'}
                        </p>
                    )}
                </form>
            )}

            {method === 'map' && mapSlot}

            {selectionSlot}
        </section>
    );
}
