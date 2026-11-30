import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { getContributionInfo, getProjectTypePreview, getZoneInfo } from '../api/realestate_api';
import { userCredits } from '../api/user_api';
import type { OrganizationMapView, OrganizationScenario } from '../api/organization_api';
import type { ProjectTypeLabel } from '../api/analysis_api';
import type { ParcelInfo } from '../utils/parcel';
import type { SliderConfig, SliderValue, SlidersState } from './useSlider';
import {
    contributionMixError,
    type ContributionMix,
    type ContributionResult,
    type MemberCountRange,
    type ReconstructionInfo,
    type UnitMixEntry,
    type UpzoningInfo,
    type ZoneInfo,
    type ZonePriorAsset,
} from './useContribution';
import {
    CONTRIBUTION_METHODS,
    DEFAULT_RENTAL_EXCLUSIVE,
    DEFAULT_UNIT_MIX,
    DEFAULT_ZONING_OPTIONS,
    PROJECT_STAGES,
    TARGET_RATE_RANGE,
    defaultSliders,
} from '../utils/calcConfig';

export type RentalBasis = 'area' | 'households';

interface CalculatorInput {
    pnus: string[];
    parcels: ParcelInfo[];
    mapView: OrganizationMapView | null;
    //홈에서 고른 사업 유형 (서버 판정 전 화면 구성에 쓴다)
    chosenType: ProjectTypeLabel;
}

//구역 분석(/zone) 결과 묶음. 필지 · 용도지역이 바뀌면 다시 받아야 한다 (크레딧 1회)
interface ZoneState {
    key: string;
    zone: ZoneInfo;
    creditToken: string;
    priorAsset: ZonePriorAsset | null;
    farBase: number | null;
    upzoning: UpzoningInfo | null;
    reconstruction: ReconstructionInfo | null;
    projectType: ProjectTypeLabel | null;
    projectTypeReason: string;
    targetYm: string;
}

const zoneKeyOf = (pnus: string[], zoning: string) => `${[...pnus].sort().join(',')}|${zoning}`;

const clamp = (value: number, min?: number, max?: number) =>
    Math.min(Math.max(value, min ?? -Infinity), max ?? Infinity);

//서버 슬라이더에 사용자가 이미 바꾼 값을 얹는다 (범위 안으로 자른다)
function mergeSliders(server: SlidersState, current: SlidersState, touched: Set<string>): SlidersState {
    const next: SlidersState = { ...server };
    touched.forEach((key) => {
        const base = server[key];
        const mine = current[key];
        if (!base || !mine) return;
        if (key === 'member_price_ratio') {
            next[key] = { ...base, auto: mine.auto, value: mine.auto ? base.value : mine.value };
            return;
        }
        if (key === 'project_period_years') return;   //진행 단계 처리에서 따로 맞춘다
        if (base.options && !base.options.includes(mine.value as never) && key !== 'floor_area_ratio') return;
        if (typeof mine.value === 'number') {
            //용적률은 노드 사이 값도 허용 (min ~ max). 직접 입력 상한(input_max)이 있으면 그 값까지 둔다 (주차 여유율)
            next[key] = { ...base, value: clamp(mine.value, base.min, base.input_max ?? base.max) };
        } else if (mine.value !== null && mine.value !== undefined) {
            next[key] = { ...base, value: mine.value };
        }
    });
    return next;
}

//사업 기간 슬라이더를 진행 단계에 맞춘다. 첫 단계(정비구역 지정)는 서버 트랙 그대로 쓴다
function applyStage(
    config: SliderConfig | undefined,
    type: ProjectTypeLabel,
    stageIndex: number,
    keepValue?: number[] | null,
): SliderConfig {
    const stage = PROJECT_STAGES[type][stageIndex] ?? PROJECT_STAGES[type][0];
    const base = stageIndex === 0 && config ? config : null;
    const min = base?.min ?? stage.track[0];
    const max = base?.max ?? stage.track[1];
    const defaultValue = (base?.value as number[] | undefined) ?? stage.value;
    const value = keepValue && keepValue.length === 2
        ? [clamp(keepValue[0], min, max), clamp(keepValue[1], min, max)]
        : [...defaultValue];
    return {
        ...(config ?? {}),
        value,
        min,
        max,
        step: 1,
        range: true,
        ticks: base?.ticks ?? stage.ticks,
        gap: { value: value[1] - value[0], min: config?.gap?.min ?? 3, max: max - min },
        labels: ['분담금 고시일', '최종 인가'],
    };
}

const errorMessage = (err: unknown, fallback: string) => {
    if (isAxiosError(err)) {
        const status = err.response?.status;
        const message = err.response?.data?.message;
        if (status === 429) return '오늘 사용할 수 있는 크레딧을 모두 사용했습니다. 크레딧을 구매하거나 내일 다시 시도해 주세요.';
        if (status === 401) return '로그인이 만료되었습니다. 다시 로그인해 주세요.';
        if (typeof message === 'string') return message;
    }
    return fallback;
};

//분담금 계산 화면 Hook
//  ① 「분담금 계산」 → 필지 · 용도지역이 바뀌었으면 /zone (크레딧 1회) → /contribution
//  ② 첫 계산 뒤에는 기본 · 상세 설정을 바꾸면 버튼 없이 바로 /contribution 을 다시 부른다 (크레딧 추가 차감 없음)
//     주거지역 용도만은 /zone 을 다시 받아야 해서(크레딧 1회) 「분담금 계산」 을 눌러야 반영된다

//설정을 바꾼 뒤 자동으로 다시 계산하기까지 기다리는 시간 (ms). 슬라이더를 끄는 동안에는 부르지 않는다
const AUTO_APPLY_DELAY_MS = 350;

export function useContributionCalculator({ pnus, parcels, mapView, chosenType }: CalculatorInput) {
    const [selectedZoning, setSelectedZoning] = useState('');
    const [zoningOptions, setZoningOptions] = useState<string[]>(DEFAULT_ZONING_OPTIONS);
    const [previewType, setPreviewType] = useState<ProjectTypeLabel | null>(null);

    const [zone, setZone] = useState<ZoneState | null>(null);
    const [sliders, setSliders] = useState<SlidersState>(() => defaultSliders(chosenType));
    const touchedRef = useRef<Set<string>>(new Set());
    const [stageIndex, setStageIndex] = useState(0);
    //서버가 내려 준 사업 기간 슬라이더 (진행 단계 「정비구역 지정」으로 돌아갈 때 쓴다)
    const serverPeriodRef = useRef<SliderConfig | undefined>(undefined);

    const [targetRate, setTargetRate] = useState(100);
    const [rentalBasis, setRentalBasis] = useState<RentalBasis>('area');
    const [rentalExclusive, setRentalExclusive] = useState<number>(DEFAULT_RENTAL_EXCLUSIVE);
    const [rentalExclusiveTouched, setRentalExclusiveTouched] = useState(false);
    const [unitMix, setUnitMixState] = useState<UnitMixEntry[]>(DEFAULT_UNIT_MIX);
    const [unitMixTouched, setUnitMixTouched] = useState(false);
    const [contributionMethod, setContributionMethod] = useState('land');
    const [contributionMix, setContributionMixState] = useState<ContributionMix>(CONTRIBUTION_METHODS[0].mix!);
    const [ownerExclusive, setOwnerExclusive] = useState<number | null>(null);
    const [ownerOfficialPrice, setOwnerOfficialPrice] = useState<number | null>(null);

    const [result, setResult] = useState<ContributionResult | null>(null);
    const [dirty, setDirty] = useState(false);
    const [loading, setLoading] = useState(false);
    //설정 변경을 자동으로 반영하는 중 (전체 화면을 가리지 않는다)
    const [autoUpdating, setAutoUpdating] = useState(false);
    //가장 마지막에 보낸 계산만 화면에 반영한다 (늦게 도착한 예전 응답이 덮어쓰지 않게)
    const contributionSeqRef = useRef(0);
    const [error, setError] = useState<string | null>(null);
    const [credits, setCredits] = useState<{ remaining: number; unlimited: boolean } | null>(null);

    //사업 유형 : 구역 분석 판정 → 미리 판정 → 홈에서 고른 유형
    const projectType: ProjectTypeLabel = zone?.projectType ?? previewType ?? chosenType;
    const stages = PROJECT_STAGES[projectType];

    //크레딧 조회
    const refreshCredits = useCallback(async () => {
        try {
            const data = await userCredits();
            setCredits({ remaining: data.credits_remaining, unlimited: Boolean(data.unlimited) || data.credits_remaining === -1 });
        } catch {
            setCredits(null);
        }
    }, []);
    useEffect(() => {
        void refreshCredits();
    }, [refreshCredits]);

    //필지가 바뀌면 사업 유형 미리 판정 (크레딧 없음)
    const pnuKey = pnus.join(',');
    useEffect(() => {
        setPreviewType(null);
        if (pnus.length === 0) return;
        let cancelled = false;
        getProjectTypePreview(pnus, parcels)
            .then((data) => {
                if (!cancelled && (data.project_type === '재개발' || data.project_type === '재건축')) {
                    setPreviewType(data.project_type);
                }
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pnuKey]);

    //사업 유형이 정해지기 전(구역 분석 전)이면 유형별 기본 슬라이더로 맞춘다
    useEffect(() => {
        if (zone) return;
        setSliders((current) => {
            const defaults = defaultSliders(projectType);
            const merged = mergeSliders(defaults, current, touchedRef.current);
            return { ...merged, project_period_years: applyStage(undefined, projectType, stageIndex, null) };
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectType]);

    //설정이 바뀔 때마다 올린다. 자동 계산이 도는 사이에 또 바뀌었는지 알아보는 데 쓴다
    const changeSeqRef = useRef(0);
    const markDirty = () => {
        changeSeqRef.current += 1;
        setDirty(true);
    };

    //슬라이더 값 변경
    const setSliderValue = useCallback((key: string, value: SliderValue) => {
        touchedRef.current.add(key);
        setSliders((prev) => ({
            ...prev,
            [key]: {
                ...prev[key],
                value,
                ...(prev[key]?.auto !== undefined ? { auto: false } : {}),
            },
        }));
        markDirty();
    }, []);

    //조합원분양가 비율 자동 켜기 / 끄기
    const setMemberPriceAuto = useCallback((auto: boolean) => {
        touchedRef.current.add('member_price_ratio');
        setSliders((prev) => {
            const current = prev.member_price_ratio ?? { value: null, min: 0, max: 1 };
            const fallback = typeof current.value === 'number' ? current.value : 0.8;
            return { ...prev, member_price_ratio: { ...current, auto, value: auto ? current.value : fallback } };
        });
        markDirty();
    }, []);

    //진행 단계 : 사업 기간 트랙과 기본값을 바꾼다
    const selectStage = useCallback((index: number) => {
        setStageIndex(index);
        touchedRef.current.delete('project_period_years');
        setSliders((prev) => ({
            ...prev,
            project_period_years: applyStage(serverPeriodRef.current, projectType, index, null),
        }));
        markDirty();
    }, [projectType]);

    const selectZoning = (zoning: string) => {
        setSelectedZoning(zoning);
        markDirty();
    };

    const setUnitMix = (rows: UnitMixEntry[]) => {
        setUnitMixState(rows.slice(0, 4));
        setUnitMixTouched(true);
        markDirty();
    };

    const selectContributionMethod = (key: string) => {
        setContributionMethod(key);
        const preset = CONTRIBUTION_METHODS.find((item) => item.key === key)?.mix;
        if (preset) setContributionMixState(preset);
        markDirty();
    };

    const setContributionMix = (mix: ContributionMix) => {
        setContributionMixState(mix);
        markDirty();
    };

    const wrap = <T,>(setter: (value: T) => void) => (value: T) => {
        setter(value);
        markDirty();
    };

    //입력 검증 (계산 버튼 아래에 띄운다)
    const unitMixRows = unitMix.filter((row) => row.exclusive_area_m2 > 0 && row.household_ratio > 0);
    const validation = useMemo(() => {
        if (pnus.length === 0) return '지도에서 분석할 필지를 먼저 선택해 주세요.';
        if (!selectedZoning) return '오른쪽에서 주거지역 용도를 선택해 주세요.';
        const mixError = contributionMixError(contributionMix);
        if (mixError) return mixError;
        if (unitMixTouched && unitMixRows.length === 0) return '평형 구성을 하나 이상 입력해 주세요.';
        if (sliders.member_price_ratio?.auto && (targetRate < TARGET_RATE_RANGE[0] || targetRate > TARGET_RATE_RANGE[1])) {
            return `비례율 재조정 값은 ${TARGET_RATE_RANGE[0]} ~ ${TARGET_RATE_RANGE[1]}% 사이로 입력해 주세요.`;
        }
        const far = sliders.floor_area_ratio;
        if (zone && far && typeof far.value === 'number' && (far.value < (far.min ?? 0) || far.value > (far.max ?? Infinity))) {
            return `용적률은 ${far.min} ~ ${far.max}% 사이 값만 계산할 수 있습니다.`;
        }
        return null;
    }, [pnus.length, selectedZoning, contributionMix, unitMixTouched, unitMixRows.length, sliders, targetRate, zone]);

    //구역 분석 (/zone, 크레딧 1회)
    const runZone = useCallback(async (overrides?: { sliders?: Record<string, SliderValue>; zoning?: string; stageIndex?: number }): Promise<{ zone: ZoneState; sliders: SlidersState }> => {
        const zoning = overrides?.zoning ?? selectedZoning;
        const stage = overrides?.stageIndex ?? stageIndex;
        const data = await getZoneInfo(pnus, { parcels, zoning });
        if (!data?.zone || !data.credit_token) throw new Error('구역 정보를 불러오지 못했습니다.');

        const type: ProjectTypeLabel = data.project_type === '재건축' ? '재건축' : '재개발';
        const nextZone: ZoneState = {
            key: zoneKeyOf(pnus, zoning),
            zone: data.zone,
            creditToken: data.credit_token,
            priorAsset: data.prior_asset ?? null,
            farBase: typeof data.far_base === 'number' ? data.far_base : null,
            upzoning: data.upzoning ?? null,
            reconstruction: data.reconstruction ?? null,
            projectType: data.project_type === '재개발' || data.project_type === '재건축' ? data.project_type : null,
            projectTypeReason: data.project_type_reason ?? '',
            targetYm: data.target_ym ?? new Date().toISOString().slice(0, 7),
        };
        if (data.zoning_options) setZoningOptions(data.zoning_options);
        if (Number.isInteger(data.credits_remaining)) {
            setCredits((prev) => ({ remaining: data.credits_remaining, unlimited: prev?.unlimited ?? data.credits_remaining === -1 }));
        }

        //사용자가 바꾼 값을 서버 슬라이더 위에 얹는다 (불러온 분석이면 그 값을 얹는다)
        const current: SlidersState = { ...sliders };
        if (overrides?.sliders) {
            Object.entries(overrides.sliders).forEach(([key, value]) => {
                current[key] = { ...(current[key] ?? {}), value, ...(key === 'member_price_ratio' ? { auto: false } : {}) };
                touchedRef.current.add(key);
            });
        }
        const server: SlidersState = data.sliders ?? {};
        serverPeriodRef.current = server.project_period_years;
        const merged = mergeSliders(server, current, touchedRef.current);
        const keepPeriod = touchedRef.current.has('project_period_years') ? (current.project_period_years?.value as number[]) : null;
        merged.project_period_years = applyStage(server.project_period_years, type, stage, keepPeriod);

        setZone(nextZone);
        setSliders(merged);
        return { zone: nextZone, sliders: merged };
    }, [pnus, parcels, selectedZoning, sliders, stageIndex]);

    //분담금 계산 (/contribution). 조합원 수 범위를 처음 알게 되면 한 번 더 부른다
    const runContribution = useCallback(async (zoneState: ZoneState, currentSliders: SlidersState) => {
        const send = async (memberCount: number): Promise<ContributionResult> => {
            const formatted = Object.fromEntries(
                Object.entries(currentSliders).map(([key, config]) => [key, config.auto ? null : config.value])
            );
            const { member_count: _memberCount, ...engineSliders } = formatted;
            const far = currentSliders.floor_area_ratio;
            const farIndex = far?.options ? far.options.indexOf(far.value as number) : -1;
            const farContribution = farIndex >= 0 ? far?.contributions?.[farIndex] : undefined;

            const payload = {
                credit_token: zoneState.creditToken,
                name: '사용자 지정 구역',
                site_area_m2: zoneState.zone.site_area_m2,
                member_count: memberCount,
                sliders: engineSliders,
                far_base: zoneState.farBase ?? zoneState.zone.far_min,
                public_contribution_ratio: farContribution ?? zoneState.upzoning?.contribution_ratio ?? 0,
                //노드가 아닌 용적률(직접 입력)도 계산되도록 허용용적률을 돌려보낸다
                ...(far?.allowed ? { far_allowed: far.allowed, far_allowed_base: far.allowed_base ?? far.allowed } : {}),
                contribution_mix: contributionMix,
                min_contribution_ratio: far?.min_contribution ?? 0,
                land_value_total: zoneState.zone.land_value_total,
                zoning: zoneState.zone.zoning ?? selectedZoning,
                ...(zoneState.upzoning?.base_zoning ? { base_zoning: zoneState.upzoning.base_zoning } : {}),
                project_type: zoneState.projectType ?? projectType,
                ...(zoneState.reconstruction ? { reconstruction: zoneState.reconstruction } : {}),
                ...(projectType === '재개발' ? { rental_basis: rentalBasis } : {}),
                ...(currentSliders.member_price_ratio?.auto ? { member_price_target_rate: targetRate } : {}),
                ...(unitMixTouched ? { unit_mix: unitMixRows } : {}),
                ...(rentalExclusiveTouched && rentalExclusive > 0 ? { rental_exclusive_area_m2: rentalExclusive } : {}),
                ...(zoneState.priorAsset?.parcels?.length ? { parcel_valuations: zoneState.priorAsset.parcels } : {}),
                owner: {
                    desired_unit: '84',
                    ...(ownerExclusive ? { exclusive_area_m2: ownerExclusive } : {}),
                    ...(projectType === '재건축' && ownerOfficialPrice ? { official_price: ownerOfficialPrice } : {}),
                },
            };
            return getContributionInfo(payload as never);
        };

        const seq = ++contributionSeqRef.current;
        const stale = () => seq !== contributionSeqRef.current;
        const memberConfig = currentSliders.member_count;
        const memberCount = Number(memberConfig?.value ?? 2);
        let data = await send(memberCount);
        if (stale()) return data;

        //조합원 수 범위 반영 : 범위 밖이거나 사용자가 손대지 않았으면 상한(전원 참여)으로 다시 계산
        const range: MemberCountRange | undefined = data?.member_count_range;
        let finalCount = memberCount;
        if (range) {
            const touched = touchedRef.current.has('member_count');
            const wanted = touched ? clamp(memberCount, range.min, range.max) : range.max;
            if (wanted !== memberCount) {
                finalCount = wanted;
                data = await send(wanted);
                if (stale()) return data;
            }
            setSliders((prev) => ({
                ...prev,
                member_count: { value: finalCount, min: range.min, max: range.max },
                //자동이면 서버가 역산한 비율을 잠긴 손잡이 위치로 보여 준다
                ...(prev.member_price_ratio?.auto && typeof data?.timeline?.member_price_ratio === 'number'
                    ? { member_price_ratio: { ...prev.member_price_ratio, value: data.timeline.member_price_ratio } }
                    : {}),
            }));
        }
        if (typeof data?.rental_exclusive_area_m2 === 'number' && !rentalExclusiveTouched) {
            setRentalExclusive(data.rental_exclusive_area_m2);
        }
        if (Number.isInteger(data?.credits_remaining)) {
            setCredits((prev) => ({ remaining: data.credits_remaining, unlimited: prev?.unlimited ?? data.credits_remaining === -1 }));
        }
        setResult(data);
        return data;
    }, [contributionMix, selectedZoning, projectType, rentalBasis, targetRate, unitMixTouched, unitMixRows, rentalExclusiveTouched, rentalExclusive, ownerExclusive, ownerOfficialPrice]);

    //「분담금 계산」
    const needsZone = !zone || zone.key !== zoneKeyOf(pnus, selectedZoning);
    const calculate = useCallback(async () => {
        if (validation) {
            setError(validation);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const state = needsZone ? await runZone() : { zone: zone!, sliders };
            await runContribution(state.zone, state.sliders);
            setDirty(false);
        } catch (err) {
            setError(errorMessage(err, '분담금 계산 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'));
        } finally {
            setLoading(false);
        }
    }, [validation, needsZone, runZone, runContribution, zone, sliders]);

    //설정 즉시 반영 : 첫 계산을 마친 뒤 기본 · 상세 설정이 바뀌면 잠깐 기다렸다가 /contribution 만 다시 부른다
    //  용도지역이 바뀐 경우(needsZone)와 입력이 잘못된 경우(validation)는 자동으로 계산하지 않는다
    useEffect(() => {
        if (!dirty || !zone || needsZone || validation || loading) return;
        const timer = setTimeout(async () => {
            setAutoUpdating(true);
            setError(null);
            const change = changeSeqRef.current;
            const seq = contributionSeqRef.current + 1;
            try {
                await runContribution(zone, sliders);
                //계산하는 사이에 설정이 또 바뀌었으면 「바뀜」 표시를 남겨 다음 자동 계산이 이어지게 한다
                if (change === changeSeqRef.current) setDirty(false);
            } catch (err) {
                if (change === changeSeqRef.current) {
                    setError(errorMessage(err, '분담금 계산 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'));
                    setDirty(false);
                }
            } finally {
                if (seq === contributionSeqRef.current) setAutoUpdating(false);
            }
        }, AUTO_APPLY_DELAY_MS);
        return () => clearTimeout(timer);
    }, [dirty, zone, needsZone, validation, loading, sliders, runContribution]);

    //필지가 바뀌면 이전 결과는 무효
    useEffect(() => {
        setResult(null);
        setZone(null);
        setDirty(false);
        serverPeriodRef.current = undefined;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pnuKey]);

    //내 폴더 저장용 시나리오 (계산을 한 번 마친 상태여야 한다)
    const createScenario = useCallback((): OrganizationScenario | null => {
        if (!zone || !result || !mapView || parcels.length !== pnus.length || pnus.length === 0) return null;
        return {
            pnus,
            parcels,
            map_view: mapView,
            zoning: selectedZoning,
            target_ym: zone.targetYm,
            sliders: Object.fromEntries(
                Object.entries(sliders)
                    .filter(([key, config]) => config.value !== null && config.value !== undefined && !(key === 'member_price_ratio' && config.auto))
                    .map(([key, config]) => [key, config.value as SliderValue])
            ),
            unit_mix: unitMixTouched && unitMixRows.length ? unitMixRows : null,
            rental_exclusive_area_m2: rentalExclusiveTouched ? rentalExclusive : null,
        };
    }, [zone, result, mapView, parcels, pnus, selectedZoning, sliders, unitMixTouched, unitMixRows, rentalExclusiveTouched, rentalExclusive]);

    //내 폴더에서 연 분석 복원 : 저장 값으로 바로 계산한다 (크레딧 1회)
    const restoreScenario = useCallback(async (scenario: OrganizationScenario) => {
        setSelectedZoning(scenario.zoning);
        if (scenario.unit_mix?.length) {
            setUnitMixState(scenario.unit_mix);
            setUnitMixTouched(true);
        }
        if (scenario.rental_exclusive_area_m2) {
            setRentalExclusive(scenario.rental_exclusive_area_m2);
            setRentalExclusiveTouched(true);
        }
        //저장된 사업 기간이 기본 트랙보다 앞이면(진행 단계를 바꿔 저장) 조합설립인가 이후 트랙으로 연다
        const period = scenario.sliders.project_period_years;
        const firstStage = PROJECT_STAGES[projectType][0];
        const stage = Array.isArray(period) && period[0] < firstStage.track[0] ? 1 : 0;
        setStageIndex(stage);
        setLoading(true);
        setError(null);
        try {
            const state = await runZone({ sliders: scenario.sliders, zoning: scenario.zoning, stageIndex: stage });
            await runContribution(state.zone, state.sliders);
            setDirty(false);
        } catch (err) {
            setError(errorMessage(err, '저장된 분석을 다시 계산하지 못했습니다.'));
        } finally {
            setLoading(false);
        }
    }, [projectType, runZone, runContribution]);

    return {
        //사업 유형
        projectType,
        projectTypeReason: zone?.projectTypeReason ?? '',
        previewType,
        typeConfirmed: Boolean(zone?.projectType),
        //용도지역
        selectedZoning,
        selectZoning,
        zoningOptions,
        baseZoning: zone?.upzoning?.base_zoning ?? zone?.zone.zoning ?? null,
        //슬라이더
        sliders,
        setSliderValue,
        setMemberPriceAuto,
        targetRate,
        setTargetRate: wrap(setTargetRate),
        stages,
        stageIndex,
        selectStage,
        //상세 설정
        rentalBasis,
        setRentalBasis: wrap(setRentalBasis),
        rentalExclusive,
        setRentalExclusive: (value: number) => {
            setRentalExclusive(value);
            setRentalExclusiveTouched(true);
            markDirty();
        },
        unitMix,
        setUnitMix,
        contributionMethod,
        selectContributionMethod,
        contributionMix,
        setContributionMix,
        ownerExclusive,
        setOwnerExclusive: wrap(setOwnerExclusive),
        ownerOfficialPrice,
        setOwnerOfficialPrice: wrap(setOwnerOfficialPrice),
        //상태
        zoneReady: Boolean(zone),
        zoneInfo: zone?.zone ?? null,
        needsZone,
        result,
        dirty,
        loading,
        autoUpdating,
        error,
        validation,
        credits,
        calculate,
        createScenario,
        restoreScenario,
    };
}

export type ContributionCalculator = ReturnType<typeof useContributionCalculator>;
