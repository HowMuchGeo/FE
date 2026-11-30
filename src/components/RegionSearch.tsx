import { useState } from 'react';
import { isAxiosError } from 'axios';
import { geocodeAddress } from '../api/location_api';
import type { SelectedLocation } from '../utils/analysis';

interface RegionSearchProps {
    location: SelectedLocation | null;
    //주소를 찾으면 그 주소만 받는다 (지도 이동 · 필지 선택은 하지 않는다)
    onLocationFound: (location: SelectedLocation) => void;
    //입력한 주소 지우기
    onClear: () => void;
}

//사용자 주소 입력 (주소로만 찾는다)
//  지도로 찾기(ParcelMapPicker)는 재개발 페이지에서 쓰기 위해 홈에서 연결만 뺐다
export default function RegionSearch({ location, onLocationFound, onClear }: RegionSearchProps) {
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

    const handleClear = () => {
        setAddress('');
        setSearchError(null);
        onClear();
    };

    return (
        <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white px-8 py-7 shadow-card">
            <div className="flex flex-col gap-1.5">
                <h2 className="text-h4 text-slate-900">주소를 입력해 주세요.</h2>
                <p className="text-body-md text-slate-600">분석할 집의 도로명 또는 지번 주소를 입력합니다.</p>
            </div>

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
                            aria-label="주소 입력"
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
                    !location && <p className="text-caption text-slate-500">예) 서울 노원구 상계로 70</p>
                )}
            </form>

            {location && (
                <div className="flex items-center justify-between gap-4 rounded-lg border border-sky-300 bg-sky-50 px-5 py-4">
                    <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-caption-bold text-brand-700">입력한 주소</span>
                        <span className="text-body-lg text-slate-900">
                            {location.address}
                            {location.buildingName ? ` (${location.buildingName})` : ''}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={handleClear}
                        className="h-9 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-caption-bold text-slate-500 transition-colors hover:text-error"
                    >
                        주소 지우기
                    </button>
                </div>
            )}
        </section>
    );
}
