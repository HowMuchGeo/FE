//슬라이더 설정 타입 (/zone 응답의 sliders 한 항목)
//  options 가 있으면 노드 슬라이더다 (o────o────o────o). 중간값이 의미 없는 값에 쓴다
//    임대동 층수 : 기본형건축비 표가 아홉 층수 구간으로만 나뉜다
//    용적률      : 기준/허용/상한/법적상한 4단 (tiers 에 단계명). 노드 사이 값은 칸에 직접 입력한다
//  range 면 손잡이 두 개짜리 범위 슬라이더다. value 가 [안쪽, 바깥] 이다
//    사업 기간   : [분담금 고시일, 최종 인가]. 둘 사이는 gap.min 이상 벌어져 있어야 한다
//  auto 가 있으면 자동 슬라이더다. true 면 값을 서버가 정하고(요청에는 null 로 보낸다)
//    조합원 분양가 비율 : 관리처분 비례율이 목표(기본 100%)가 되도록 서버가 역산한다
export interface SliderConfig {
  value: number | string | number[] | null;
  auto?: boolean;
  min?: number;
  max?: number;
  input_max?: number;               //칸에 직접 치는 값의 상한 (슬라이더 max 보다 클 수 있다. 주차 여유율 : 2.0)
  step?: number;
  options?: (number | string)[];
  tiers?: string[];                 //노드 이름 (options 와 같은 순서)
  contributions?: number[];         //노드별 토지 공공기여 비율
  min_contribution?: number;        //종상향 최소 공공기여 (순부담)
  allowed?: number;                 //허용용적률 (직접 입력 시 far_allowed 로 돌려보낸다)
  allowed_base?: number;            //보정계수 전 허용용적률
  range?: boolean;
  ticks?: number[];                 //범위 슬라이더 트랙에 찍을 기준점
  gap?: { value: number; min: number; max: number };
  labels?: string[];                //범위 슬라이더 손잡이 이름 [안쪽, 바깥]
  fixed?: boolean;
}

//Slider 값 (노드 슬라이더는 문자열, 범위 슬라이더는 [안쪽, 바깥])
export type SliderValue = number | string | number[];

//전체 Slider 상태 딕셔너리 타입
export type SlidersState = Record<string, SliderConfig>;
