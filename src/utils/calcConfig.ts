import type { SlidersState } from '../hooks/useSlider';
import type { ContributionMix, UnitMixEntry } from '../hooks/useContribution';
import type { ProjectTypeLabel } from '../api/analysis_api';

//진행 단계 : 지금 사업이 어느 단계인지 고르면 사업 기간 슬라이더를 그 단계 기준으로 바꾼다
//  [이름, [분담금 고시일, 최종 인가] 기본값, [트랙 범위], [기준점]]
//  첫 단계(정비구역 지정)는 서버 실측 트랙 그대로다 (engine_defaults · recon_defaults 와 같은 값)
export interface ProjectStage {
    label: string;
    value: [number, number];
    track: [number, number];
    ticks: number[];
}

export const PROJECT_STAGES: Record<ProjectTypeLabel, ProjectStage[]> = {
    재개발: [
        { label: '정비구역 지정', value: [9, 16], track: [7, 30], ticks: [8, 9, 11, 13] },
        { label: '조합설립인가', value: [8, 15], track: [0, 30], ticks: [] },
        { label: '사업시행인가', value: [3, 10], track: [0, 30], ticks: [] },
        { label: '관리처분인가', value: [0, 7], track: [0, 30], ticks: [] },
        { label: '착공', value: [0, 3], track: [0, 30], ticks: [] },
    ],
    재건축: [
        { label: '정비구역 지정', value: [7, 12], track: [3, 20], ticks: [5, 7, 8, 10] },
        { label: '조합설립인가', value: [5, 10], track: [0, 20], ticks: [] },
        { label: '사업시행인가', value: [2, 7], track: [0, 20], ticks: [] },
        { label: '관리처분인가', value: [0, 5], track: [0, 20], ticks: [] },
        { label: '착공', value: [0, 3], track: [0, 20], ticks: [] },
    ],
};

//최종 인가는 고시일 + 최소 간격(공사기간 중앙값 3년) 이상 (서버 COMPLETION_GAP_MIN)
export const PERIOD_GAP_MIN = 3;

//평형 구성 화면 기본값 (서버 UNIT_MIX 실측값과 같은 비율). 손대지 않으면 보내지 않는다
export const DEFAULT_UNIT_MIX: UnitMixEntry[] = [
    { exclusive_area_m2: 59, household_ratio: 46.0 },
    { exclusive_area_m2: 84, household_ratio: 50.3 },
    { exclusive_area_m2: 114, household_ratio: 3.7 },
];

//임대 1세대 전용면적 기본값 (서버 기본 39㎡)
export const DEFAULT_RENTAL_EXCLUSIVE = 39;

//공공기여 방식 버튼 (서버 public_contribution.PRESETS 와 같은 값) + 직접 입력
export const CONTRIBUTION_METHODS: { key: string; label: string; mix?: ContributionMix }[] = [
    { key: 'land', label: '토지', mix: { land: 100, public_rental: 0, cash: 0 } },
    { key: 'land_cash', label: '토지+현금', mix: { land: 50, public_rental: 0, cash: 50 } },
    { key: 'land_rental', label: '토지+공공임대', mix: { land: 50, public_rental: 50, cash: 0 } },
    { key: 'custom', label: '직접 입력' },
];

//용도지역 선택 목록 (서버 SELECTABLE_ZONING 과 같은 값. /zone 응답의 zoning_options 로 교체된다)
export const DEFAULT_ZONING_OPTIONS = [
    '제1종전용주거지역',
    '제2종전용주거지역',
    '제1종일반주거지역',
    '제2종일반주거지역',
    '제3종일반주거지역',
    '준주거지역',
];

//주차 여유율 칸에 직접 넣을 수 있는 상한 (슬라이더는 실측 범위 1.00 ~ 1.59).
//  서버 engine_defaults.PARKING_MARGIN_INPUT_MAX 와 같은 값. 구역 분석 후에는 응답의 input_max 를 쓴다
export const PARKING_INPUT_MAX = 2.0;

//필지 조회 전에 보여 주는 슬라이더 (서버 slider_builder 기본값과 같은 값).
//  구역에서 정해지는 값(용적률 노드 · 조합원 수 · 공사비 · 분양가)은 조회 후에만 연다
export function defaultSliders(type: ProjectTypeLabel): SlidersState {
    const stage = PROJECT_STAGES[type][0];
    return {
        member_price_ratio: { value: null, min: 0, max: 1, auto: true },
        other_cost_ratio: { value: type === '재건축' ? 0.474 : 0.707, min: 0.19, max: 0.75 },
        parking_margin: { value: 1.29, min: 1.0, max: 1.59, input_max: PARKING_INPUT_MAX },
        commercial_ratio: { value: 0.02, min: 0, max: type === '재건축' ? 0.03 : 0.1 },
        rental_floor_band: {
            value: '16~25층',
            options: ['5층 이하', '6~10층', '11~15층', '16~25층', '26~30층', '31~35층', '36~40층', '41~45층', '46~49층'],
        },
        project_period_years: {
            value: [...stage.value], min: stage.track[0], max: stage.track[1], step: 1, range: true,
            ticks: stage.ticks, gap: { value: stage.value[1] - stage.value[0], min: PERIOD_GAP_MIN, max: stage.track[1] - stage.track[0] },
            labels: ['분담금 고시일', '최종 인가'],
        },
    };
}


//조합원분양가 비율 자동일 때 맞출 관리처분 비례율 목표 범위 (서버 member_price_target_rate)
export const TARGET_RATE_RANGE: [number, number] = [50, 200];
