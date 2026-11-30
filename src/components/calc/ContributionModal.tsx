import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createSavedAnalysis } from '../../api/analysis_api';
import type { ContributionCalculator } from '../../hooks/useContributionCalculator';
import type { UnitContribution } from '../../hooks/useContribution';
import { NodeSlider, NumberInput, RangeSlider, Seg, Slider } from './controls';
import { PARKING_INPUT_MAX, TARGET_RATE_RANGE } from '../../utils/calcConfig';
import './ContributionModal.css';

interface ContributionModalProps {
    calculator: ContributionCalculator;
    parcelCount: number;
    address: string | null;
    onClose: () => void;
}

type Tab = 'basic' | 'detail';

const NOW_YEAR = new Date().getFullYear();
const num = (value: unknown, fallback = 0) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);
const fmt = (value: number, digits = 0) => value.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const yearOf = (ym: string | undefined, fallback: number) => (ym ? Number(ym.slice(0, 4)) : fallback);
const shortZoning = (zoning: string) => zoning.replace('지역', '');

//분담금 칸 : 만원 단위. 음수면 환급
function Money({ value }: { value: number }) {
    const refund = value < 0;
    return (
        <>
            {refund ? '−' : ''}{fmt(Math.abs(Math.round(value)))}<span style={{ fontSize: 14 }}>만</span>
            {refund && <small className="down">환급</small>}
        </>
    );
}

//행 이름 + 설명
function Label({ name, badge, cap }: { name: string; badge?: ReactNode; cap?: ReactNode }) {
    return (
        <div>
            <div className="name">{name}{badge}</div>
            {cap && <div className="cap">{cap}</div>}
        </div>
    );
}

const Badge = ({ kind, children }: { kind: 'pred' | 'meas' | 'auto'; children: ReactNode }) => (
    <span className={`badge b-${kind}`}>{children}</span>
);

export default function ContributionModal({ calculator: c, parcelCount, address, onClose }: ContributionModalProps) {
    //설정 패널은 처음엔 닫혀 있고, 탭을 누르면 열린다 (열린 탭을 다시 누르면 닫힘)
    const [tab, setTab] = useState<Tab | null>(null);
    const toggleTab = (next: Tab) => setTab((current) => (current === next ? null : next));
    const [saveName, setSaveName] = useState('');
    const [saving, setSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState<{ ok: boolean; text: string } | null>(null);
    const isRecon = c.projectType === '재건축';
    const s = c.sliders;
    const result = c.result;
    const zoneReady = c.zoneReady;

    //ESC 로 닫기 + 뒤 화면 스크롤 잠금 (열릴 때 한 번만. onClose 는 부모가 매 렌더 새로 만들 수 있어 ref 로 잡는다)
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onCloseRef.current();
        };
        document.addEventListener('keydown', onKey);
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = overflow;
        };
    }, []);

    //── 예상 분담금 표 ──
    const period = (s.project_period_years?.value as number[] | undefined) ?? [0, 3];
    const timeline = result?.timeline;
    const mgmtYear = yearOf(timeline?.mgmt_ym, NOW_YEAR + period[0]);
    const completeYear = yearOf(timeline?.complete_ym, NOW_YEAR + period[1]);
    const units: { name: string; exclusive: number; first: number | null; final: number | null }[] = useMemo(() => {
        const list: UnitContribution[] = result?.unit_contributions ?? [];
        if (!list.length) {
            return c.unitMix
                .filter((row) => row.exclusive_area_m2 > 0)
                .map((row) => ({ name: String(Math.round(row.exclusive_area_m2)), exclusive: row.exclusive_area_m2, first: null, final: null }));
        }
        const stages = timeline?.stages ?? [];
        const firstStage = stages[0];
        const lastStage = stages[stages.length - 1];
        return list.map((unit) => ({
            name: unit.name,
            exclusive: unit.exclusive_area_m2,
            first: firstStage?.unit_contributions?.[unit.name] ?? unit.contribution,
            final: lastStage?.unit_contributions?.[unit.name] ?? null,
        }));
    }, [result, timeline, c.unitMix]);
    const columns = [...units.slice(0, 4)];
    while (columns.length < 4) columns.push(null as never);

    const statusChip = c.loading
        ? '계산 중...'
        : !result
            ? '필지 조회 전 · 0으로 표시'
            : c.needsZone
                ? '용도지역이 바뀌었습니다 · 분담금 계산을 눌러 주세요'
                : c.autoUpdating || (c.dirty && !c.validation)
                    ? '설정 반영 중...'
                : `필지 ${parcelCount}개 · ${c.selectedZoning}`;

    //── 용적률 (노드 + 직접 입력) ──
    const far = s.floor_area_ratio;
    const farOptions = (far?.options as number[] | undefined) ?? [];
    const farValue = num(far?.value, NaN);
    const farMin = num(far?.min, farOptions[0] ?? 0);
    const farMax = num(far?.max, farOptions[farOptions.length - 1] ?? 0);
    const [farDraft, setFarDraft] = useState<number | null>(Number.isFinite(farValue) ? farValue : null);
    useEffect(() => {
        if (Number.isFinite(farValue)) setFarDraft(farValue);
    }, [farValue]);
    const farIndex = farOptions.indexOf(farValue);
    const farPos = (v: number) => {
        if (farOptions.length < 2) return 0;
        const step = 1 / (farOptions.length - 1);
        for (let k = 0; k < farOptions.length - 1; k += 1) {
            if (v <= farOptions[k + 1]) return step * (k + (v - farOptions[k]) / (farOptions[k + 1] - farOptions[k]));
        }
        return 1;
    };
    const farDraftOk = farDraft !== null && farDraft >= farMin && farDraft <= farMax;
    const farTiers = far?.tiers ?? ['기준', '허용', '상한', '법적상한'];

    //── 주차 여유율 (슬라이더는 실측 범위, 칸은 2.00 까지) ──
    const parking = s.parking_margin;
    const parkingValue = num(parking?.value, 1.29);
    const parkingMin = num(parking?.min, 1);
    const parkingMax = num(parking?.max, 1.59);
    //칸 상한은 서버 응답(input_max)을 따른다. 예전 서버라 없으면 기본 2.00
    const parkingInputMax = num(parking?.input_max, PARKING_INPUT_MAX);
    const [parkingDraft, setParkingDraft] = useState<number | null>(parkingValue);
    useEffect(() => setParkingDraft(parkingValue), [parkingValue]);
    const parkingDraftOk = parkingDraft !== null && parkingDraft >= parkingMin && parkingDraft <= parkingInputMax;

    //── 평형 구성 합계 · 85㎡ 이하 비율 ──
    const mixTotal = c.unitMix.reduce((sum, row) => sum + (row.household_ratio || 0), 0);
    const smallShare = mixTotal > 0
        ? c.unitMix.filter((row) => row.exclusive_area_m2 > 0 && row.exclusive_area_m2 <= 85).reduce((sum, row) => sum + row.household_ratio, 0) / mixTotal
        : 1;

    //── 진행 단계 안내 ──
    const stage = c.stages[c.stageIndex];
    const stageHint = period[0] === 0
        ? `${stage.label} → 관리처분 완료 · 준공 ${period[1]}년 후`
        : `${stage.label} → 관리처분 ${period[0]}년 후 · 준공 ${period[1]}년 후`;

    //── 내 폴더 저장 ──
    const scenario = c.createScenario();
    const handleSave = async () => {
        if (!scenario || !saveName.trim()) return;
        setSaving(true);
        setSaveMessage(null);
        try {
            await createSavedAnalysis({ name: saveName.trim(), project_type: c.projectType, address, scenario });
            setSaveMessage({ ok: true, text: `'${saveName.trim()}'을(를) 내 폴더에 저장했습니다.` });
            setSaveName('');
        } catch {
            setSaveMessage({ ok: false, text: '내 폴더에 저장하지 못했습니다.' });
        } finally {
            setSaving(false);
        }
    };

    const memberPriceAuto = Boolean(s.member_price_ratio?.auto);
    const memberPriceValue = num(s.member_price_ratio?.value, 0.8);
    const warnings = [...(result?.warnings ?? []), ...(result?.project?.warnings ?? [])].filter((w, i, all) => all.indexOf(w) === i);
    const creditText = c.credits
        ? c.credits.unlimited ? '조합 플랜 · 무제한' : `남은 크레딧 ${c.credits.remaining}회`
        : null;
    const calcDisabled = c.loading || Boolean(c.validation) || (c.needsZone && !!c.credits && !c.credits.unlimited && c.credits.remaining <= 0);

    return (
        <div className="cm" role="dialog" aria-modal="true" aria-label="분담금 계산" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
            <div className="modal">
                <div className="main">
                    {/* 예상 분담금 */}
                    <section className="result">
                        <h2>
                            예상 분담금
                            <span className="chip" style={{ background: 'var(--brand)', color: '#fff' }} title={c.projectTypeReason || undefined}>
                                {c.projectType}{c.typeConfirmed ? '' : ' · 미리 판정'}
                            </span>
                            <span className="chip">{statusChip}</span>
                        </h2>
                        <div className="rtable">
                            <div className="h">기준 시점</div>
                            {columns.map((unit, i) => unit
                                ? <div key={`h-${unit.name}`} className="h"><b>{unit.name}</b>형</div>
                                : <div key={`h-empty-${i}`} className="h na-h">평형 추가 시</div>)}

                            <div className="rl">관리처분인가<br />고시일 기준<small>{mgmtYear}년 예상</small></div>
                            {columns.map((unit, i) => unit
                                ? <div key={`a-${unit.name}`} className={`v${unit.first === null ? ' na' : unit.first < 0 ? ' refund' : ''}`}><Money value={unit.first ?? 0} /></div>
                                : <div key={`a-empty-${i}`} className="v na">·</div>)}

                            <div className="rl row2">이전고시 및<br />청산 기준<small>{completeYear}년 예상</small></div>
                            {columns.map((unit, i) => {
                                if (!unit) return <div key={`b-empty-${i}`} className="v row2 na">·</div>;
                                if (unit.final === null) {
                                    return <div key={`b-${unit.name}`} className="v row2 na">0<span style={{ fontSize: 14 }}>만</span><small>필지 조회 후 채움</small></div>;
                                }
                                const diff = unit.final - (unit.first ?? 0);
                                return (
                                    <div key={`b-${unit.name}`} className={`v row2${unit.final < 0 ? ' refund' : ''}`}>
                                        {unit.final < 0 ? '−' : ''}{fmt(Math.abs(Math.round(unit.final)))}<span style={{ fontSize: 14 }}>만</span>
                                        <small className={diff > 0 ? '' : diff < 0 ? 'down' : 'flat'}>
                                            {diff === 0 ? '변동 없음' : `${diff > 0 ? '+' : '−'}${fmt(Math.abs(Math.round(diff)))}만 ${diff > 0 ? '증가' : '감소'}`}
                                        </small>
                                    </div>
                                );
                            })}
                        </div>
                        {c.error && <div className="alert error" role="alert">{c.error}</div>}
                        {!c.error && warnings.length > 0 && !c.dirty && (
                            <div className="alert warn"><ul>{warnings.slice(0, 3).map((w) => <li key={w}>{w}</li>)}</ul></div>
                        )}
                    </section>

                    {/* 입력 변수 */}
                    <section className="inputs">
                        <nav className="tabs" role="tablist">
                            <button type="button" role="tab" aria-selected={tab === 'basic'} aria-expanded={tab === 'basic'} className={`tab${tab === 'basic' ? ' on' : ''}`} onClick={() => toggleTab('basic')}>
                                기본 설정<small>5개 항목</small>
                            </button>
                            <button type="button" role="tab" aria-selected={tab === 'detail'} aria-expanded={tab === 'detail'} className={`tab${tab === 'detail' ? ' on' : ''}`} onClick={() => toggleTab('detail')}>
                                상세 설정<small>{isRecon ? 11 : 12}개 항목</small>
                            </button>
                        </nav>

                        {/* 설정을 열기 전 안내 */}
                        {tab === null && (
                            <div className="panel on panel-empty">
                                <p className="pe-title">설정을 바꾸려면 왼쪽에서 항목을 선택하세요</p>
                                <p className="pe-desc">
                                    <b>기본 설정</b> 용적률 · 상가 비율 · 조합원 수 · 사업 기간 · 평당 공사비<br />
                                    <b>상세 설정</b> 분양가 · 임대주택 · 공공기여 · 건축 계획 · 내 정보 · 진행 단계
                                </p>
                                <p className="pe-note">설정을 열지 않아도 기본값으로 바로 계산할 수 있습니다.</p>
                            </div>
                        )}

                        {/* 기본 설정 */}
                        <div className={`panel${tab === 'basic' ? ' on' : ''}`} role="tabpanel">
                            <div className="row">
                                <Label
                                    name="용적률"
                                    cap={<>{zoneReady && c.zoneInfo?.zoning ? `${shortZoning(c.zoneInfo.zoning)} 조례 기준값` : '필지 조회 후 노드가 정해집니다'}<br />슬라이더는 노드 값만 고르고,<br />칸에 치면 그 사이 값도 계산</>}
                                />
                                <NodeSlider
                                    label="용적률"
                                    count={farOptions.length || 4}
                                    disabled={!zoneReady || farOptions.length === 0}
                                    index={farIndex >= 0 ? farIndex : null}
                                    freePos={farIndex < 0 && Number.isFinite(farValue) ? farPos(farValue) : null}
                                    freeTip={`직접 입력 ${farValue}%`}
                                    labels={(farOptions.length ? farOptions : [0, 0, 0, 0]).map((v, i) => ({
                                        at: i,
                                        main: farOptions.length ? `${v}%` : '–',
                                        sub: farTiers[i] ?? '',
                                    }))}
                                    onSelect={(i) => c.setSliderValue('floor_area_ratio', farOptions[i])}
                                />
                                <div className="valwrap">
                                    <div className="edit-tag">직접 입력 가능</div>
                                    <label className={`val edit${zoneReady && !farDraftOk ? ' bad' : ''}${!zoneReady ? ' na' : ''}`}>
                                        <NumberInput
                                            ariaLabel="용적률 직접 입력"
                                            step={0.1}
                                            value={zoneReady ? farDraft : null}
                                            placeholder="–"
                                            disabled={!zoneReady}
                                            onChange={(v) => {
                                                setFarDraft(v);
                                                if (v !== null && v >= farMin && v <= farMax) c.setSliderValue('floor_area_ratio', v);
                                            }}
                                        />
                                        <small>%</small>
                                    </label>
                                    <div className={`range-hint${zoneReady && !farDraftOk ? ' bad' : ''}`}>
                                        {zoneReady ? (farDraftOk ? `${farMin} ~ ${farMax}% 안의 값` : `${farMin} ~ ${farMax}% 밖이라 계산 안 됨`) : '필지 조회 후 입력'}
                                    </div>
                                </div>
                            </div>

                            <div className="row">
                                <Label name="상가 비율" cap={<>지상 연면적 중 근린생활시설 몫<br />상한 {fmt(num(s.commercial_ratio?.max, 0.03) * 100)}%</>} />
                                <Slider
                                    label="상가 비율"
                                    value={num(s.commercial_ratio?.value)}
                                    min={num(s.commercial_ratio?.min)}
                                    max={num(s.commercial_ratio?.max, 0.03)}
                                    step={0.001}
                                    ends={['0%', `${fmt(num(s.commercial_ratio?.max, 0.03) * 100)}%`]}
                                    onChange={(v) => c.setSliderValue('commercial_ratio', v)}
                                />
                                <div className="val">{fmt(num(s.commercial_ratio?.value) * 100, 1)}<small>%</small></div>
                            </div>

                            <div className="row">
                                <Label
                                    name="조합원 수"
                                    badge={<Badge kind="meas">건축물대장 실측</Badge>}
                                    cap={isRecon ? <>단지 세대수 + 상가 호수<br />하한 = 조합설립 동의율 75%</> : '하한 = 조합설립 동의율 75%'}
                                />
                                <Slider
                                    label="조합원 수"
                                    disabled={!result || !s.member_count}
                                    value={num(s.member_count?.value)}
                                    min={num(s.member_count?.min)}
                                    max={num(s.member_count?.max, 1)}
                                    step={1}
                                    ends={isRecon ? ['기본값 × 75%', '기본값 (전원 참여)'] : ['실측값 × 75%', '실측값 (전원 참여)']}
                                    onChange={(v) => c.setSliderValue('member_count', v)}
                                />
                                <div className={`val${result ? '' : ' na'}`}>{result ? fmt(num(s.member_count?.value)) : 0}<small>명</small></div>
                            </div>

                            <div className="row">
                                <Label name="사업 기간" cap={<>오늘부터 몇 년 뒤인가<br />두 손잡이 간격 최소 {num(s.project_period_years?.gap?.min, 3)}년</>} />
                                <RangeSlider
                                    label="사업 기간"
                                    value={[period[0], period[1]]}
                                    min={num(s.project_period_years?.min)}
                                    max={num(s.project_period_years?.max, 30)}
                                    gap={num(s.project_period_years?.gap?.min, 3)}
                                    ticks={s.project_period_years?.ticks}
                                    tips={[period[0] === 0 ? '분담금 고시일 · 오늘' : `분담금 고시일 · ${period[0]}년 후`, `최종 인가 · ${period[1]}년 후`]}
                                    ends={[`${num(s.project_period_years?.min)}년`, `${num(s.project_period_years?.max, 30)}년`]}
                                    onChange={(v) => c.setSliderValue('project_period_years', v)}
                                />
                                <div className="val">
                                    {NOW_YEAR + period[0]}<small>년</small><br />
                                    <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>→ {NOW_YEAR + period[1]}<small>년</small></span>
                                </div>
                            </div>

                            <div className="row">
                                <Label
                                    name="평당 공사비"
                                    badge={<Badge kind="pred">L3 예측</Badge>}
                                    cap={<>서울 계약 사례 + 건설공사비지수<br />{zoneReady ? '예측값 ±15% 안에서 조정' : '필지 조회 후 예측합니다'}</>}
                                />
                                <Slider
                                    label="평당 공사비"
                                    disabled={!zoneReady || !s.construction_cost_per_pyeong}
                                    value={num(s.construction_cost_per_pyeong?.value)}
                                    min={num(s.construction_cost_per_pyeong?.min)}
                                    max={num(s.construction_cost_per_pyeong?.max, 1)}
                                    step={1}
                                    ends={zoneReady ? [`${fmt(num(s.construction_cost_per_pyeong?.min))}만`, `${fmt(num(s.construction_cost_per_pyeong?.max))}만`] : ['예측 −15%', '예측 +15%']}
                                    onChange={(v) => c.setSliderValue('construction_cost_per_pyeong', v)}
                                />
                                <div className={`val${zoneReady ? '' : ' na'}`}>{zoneReady ? fmt(num(s.construction_cost_per_pyeong?.value)) : 0}<small>만 원</small></div>
                            </div>
                        </div>

                        {/* 상세 설정 */}
                        <div className={`panel${tab === 'detail' ? ' on' : ''}`} role="tabpanel">
                            <div className="cols">
                                <div>
                                    <div className="sec">
                                        <h4>사업비 · 분양가</h4>
                                        <div className="drow full" style={{ gridTemplateColumns: '106px 1fr', gap: 8 }}>
                                            <Label name="조합원분양가 비율" cap={<>일반분양가 대비<br />비례율 기본 100%</>} />
                                            <div>
                                                {memberPriceAuto ? (
                                                    <>
                                                        <div className="autorow">
                                                            <button type="button" className="switch" onClick={() => c.setMemberPriceAuto(false)} title="누르면 자동을 끕니다">
                                                                <i /><span>자동 — 비례율 {c.targetRate}%로 역산</span>
                                                            </button>
                                                            <div className="retarget">
                                                                비례율만 재조정
                                                                <span className="inp">
                                                                    <NumberInput
                                                                        ariaLabel="관리처분 비례율 목표"
                                                                        className="cm-target-rate"
                                                                        value={c.targetRate}
                                                                        onChange={(v) => c.setTargetRate(v ?? 100)}
                                                                    />
                                                                    <small>%</small>
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className="lockline">
                                                            <Slider label="조합원분양가 비율 (자동)" off value={memberPriceValue} min={num(s.member_price_ratio?.min)} max={num(s.member_price_ratio?.max, 1)} step={0.01} style={{ height: 26 }} />
                                                            <span className="lock">{result ? `잠김 · ${fmt(memberPriceValue * 100)}%` : '잠김 · 자동으로 정해짐'}</span>
                                                        </div>
                                                        {(c.targetRate < TARGET_RATE_RANGE[0] || c.targetRate > TARGET_RATE_RANGE[1]) && (
                                                            <div className="tip-under" style={{ color: 'var(--up)' }}>{TARGET_RATE_RANGE[0]} ~ {TARGET_RATE_RANGE[1]}% 사이로 입력하세요</div>
                                                        )}
                                                    </>
                                                ) : (
                                                    <>
                                                        <div className="autorow">
                                                            <button type="button" className="switch off" onClick={() => c.setMemberPriceAuto(true)} title="누르면 자동을 켭니다">
                                                                <i />자동 끔 — 비율 직접 입력
                                                            </button>
                                                            <div className="retarget locked">비례율만 재조정 <span className="inp">— <small>%</small></span><span className="lock">잠김</span></div>
                                                        </div>
                                                        <div className="lockline">
                                                            <Slider
                                                                label="조합원분양가 비율"
                                                                value={memberPriceValue}
                                                                min={num(s.member_price_ratio?.min)}
                                                                max={num(s.member_price_ratio?.max, 1)}
                                                                step={0.01}
                                                                ends={[`${fmt(num(s.member_price_ratio?.min) * 100)}%`, `${fmt(num(s.member_price_ratio?.max, 1) * 100)}%`]}
                                                                style={{ height: 34 }}
                                                                onChange={(v) => c.setSliderValue('member_price_ratio', v)}
                                                            />
                                                            <span className="pill">{fmt(memberPriceValue * 100)}<small>%</small></span>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                        <div className="drow">
                                            <Label name="기타사업비 비율" cap="공사비 대비" />
                                            <Slider
                                                label="기타사업비 비율"
                                                value={num(s.other_cost_ratio?.value)}
                                                min={num(s.other_cost_ratio?.min, 0.19)}
                                                max={num(s.other_cost_ratio?.max, 0.75)}
                                                step={0.001}
                                                ends={[`${fmt(num(s.other_cost_ratio?.min, 0.19) * 100)}%`, `${fmt(num(s.other_cost_ratio?.max, 0.75) * 100)}%`]}
                                                onChange={(v) => c.setSliderValue('other_cost_ratio', v)}
                                            />
                                            <div className="val">{fmt(num(s.other_cost_ratio?.value) * 100, 1)}<small>%</small></div>
                                        </div>
                                        <div className="drow">
                                            <Label name="일반분양가" badge={<Badge kind="pred">L3 예측</Badge>} cap="㎡당, 84형 기준" />
                                            <Slider
                                                label="일반분양가"
                                                disabled={!zoneReady || !s.general_price_per_m2}
                                                value={num(s.general_price_per_m2?.value)}
                                                min={num(s.general_price_per_m2?.min)}
                                                max={num(s.general_price_per_m2?.max, 1)}
                                                step={1}
                                                ends={['예측 −15%', '예측 +15%']}
                                                onChange={(v) => c.setSliderValue('general_price_per_m2', v)}
                                            />
                                            <div className={`val${zoneReady ? '' : ' na'}`}>{zoneReady ? fmt(num(s.general_price_per_m2?.value)) : 0}<small>만</small></div>
                                        </div>
                                    </div>

                                    <div className="sec">
                                        <h4>{isRecon ? '임대주택 (용적률 완화분)' : '임대주택'}</h4>
                                        {!isRecon && (
                                            <div className="drow full">
                                                <Label name="의무 임대 기준" cap="둘 중 하나 · 200세대 미만은 면제" />
                                                <Seg
                                                    label="의무 임대 기준"
                                                    style={{ width: 240 }}
                                                    value={c.rentalBasis}
                                                    onChange={c.setRentalBasis}
                                                    options={[{ value: 'area', label: '연면적 10%' }, { value: 'households', label: '세대수 15%' }]}
                                                />
                                            </div>
                                        )}
                                        <div className="drow">
                                            <Label name="임대동 층수 구간" cap="기본형건축비 표의 행" />
                                            {(() => {
                                                const options = (s.rental_floor_band?.options as string[] | undefined) ?? [];
                                                const index = options.indexOf(String(s.rental_floor_band?.value));
                                                const last = options.length - 1;
                                                return (
                                                    <NodeSlider
                                                        label="임대동 층수 구간"
                                                        count={options.length}
                                                        index={index >= 0 ? index : null}
                                                        labels={[
                                                            { at: 0, sub: index === 0 ? undefined : options[0], main: index === 0 ? options[0] : undefined },
                                                            ...(index > 0 && index < last ? [{ at: index, main: options[index] }] : []),
                                                            { at: last, sub: index === last ? undefined : options[last], main: index === last ? options[last] : undefined },
                                                        ]}
                                                        onSelect={(i) => c.setSliderValue('rental_floor_band', options[i])}
                                                    />
                                                );
                                            })()}
                                            <div className="val">{String(s.rental_floor_band?.value ?? '').replace('층', '')}<small>층</small></div>
                                        </div>
                                        <div className="drow">
                                            <Label name="임대 1세대 전용면적" cap="임대 세대수는 자동 계산" />
                                            <div className="inp" style={{ width: 120 }}>
                                                <NumberInput ariaLabel="임대 1세대 전용면적" value={c.rentalExclusive} onChange={(v) => v && v > 0 && v <= 200 && c.setRentalExclusive(v)} />
                                                <small>㎡</small>
                                            </div>
                                            <div />
                                        </div>
                                    </div>

                                    <div className="sec">
                                        <h4>공공기여 방식</h4>
                                        <div className="drow full">
                                            <Label name="기부 방식" cap={<>기부면적 비율<br />현금은 50%까지</>} />
                                            <div>
                                                <Seg
                                                    label="공공기여 방식"
                                                    value={c.contributionMethod}
                                                    onChange={c.selectContributionMethod}
                                                    options={[
                                                        { value: 'land', label: '토지' },
                                                        { value: 'land_cash', label: '토지+현금' },
                                                        { value: 'land_rental', label: '토지+공공임대' },
                                                        { value: 'custom', label: '직접 입력' },
                                                    ]}
                                                />
                                                <div className="three">
                                                    {([['land', '토지'], ['public_rental', '공공임대 건축물'], ['cash', '현금']] as const).map(([key, label]) => (
                                                        <div key={key}>
                                                            <label>{label}</label>
                                                            <div className={`inp${c.contributionMethod === 'custom' ? '' : ' locked'}`}>
                                                                <NumberInput
                                                                    ariaLabel={`${label} 비율`}
                                                                    disabled={c.contributionMethod !== 'custom'}
                                                                    value={c.contributionMix[key]}
                                                                    onChange={(v) => c.setContributionMix({ ...c.contributionMix, [key]: Math.max(0, v ?? 0) })}
                                                                />
                                                                <small>%</small>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <div className="sec">
                                        <h4>건축 계획</h4>
                                        <div className="drow">
                                            <Label name="주차 여유율" cap={<>실제 ÷ 법정 주차대수<br />지하 연면적을 정함 · 칸에는 {parkingInputMax.toFixed(2)}까지</>} />
                                            <Slider
                                                label="주차 여유율"
                                                value={parkingValue}
                                                min={parkingMin}
                                                max={parkingMax}
                                                step={0.01}
                                                overTip="슬라이더 범위 밖 · 직접 입력값"
                                                ends={[parkingMin.toFixed(2), parkingMax.toFixed(2)]}
                                                onChange={(v) => c.setSliderValue('parking_margin', v)}
                                            />
                                            <div className="valwrap">
                                                <label className={`val edit${parkingDraftOk ? '' : ' bad'}`}>
                                                    <NumberInput
                                                        ariaLabel="주차 여유율 직접 입력"
                                                        step={0.01}
                                                        value={parkingDraft}
                                                        onChange={(v) => {
                                                            setParkingDraft(v);
                                                            if (v !== null && v >= parkingMin && v <= parkingInputMax) c.setSliderValue('parking_margin', Math.round(v * 100) / 100);
                                                        }}
                                                    />
                                                    <small>배</small>
                                                </label>
                                                <div className={`range-hint${parkingDraftOk ? '' : ' bad'}`}>{parkingMin.toFixed(2)} ~ {parkingInputMax.toFixed(2)}{parkingDraftOk ? '' : ' 밖'}</div>
                                            </div>
                                        </div>
                                        <div className="drow full">
                                            <Label name="평형 구성" cap={isRecon ? <>최대 4개 · 세대수 비율<br />85㎡ 이하 60% 미만이면 경고</> : <>최대 4개<br />세대수 비율</>} />
                                            <div className="mix">
                                                <span className="hd">전용면적</span><span className="hd">세대수 비율</span><span />
                                                {c.unitMix.map((row, i) => (
                                                    <UnitRow
                                                        key={i}
                                                        area={row.exclusive_area_m2}
                                                        ratio={row.household_ratio}
                                                        canRemove={c.unitMix.length > 1}
                                                        onChange={(next) => c.setUnitMix(c.unitMix.map((item, k) => (k === i ? next : item)))}
                                                        onRemove={() => c.setUnitMix(c.unitMix.filter((_, k) => k !== i))}
                                                    />
                                                ))}
                                                <div style={{ gridColumn: '1/3' }}>
                                                    <button
                                                        type="button"
                                                        className="btn-ghost"
                                                        style={{ display: 'block', textAlign: 'center', padding: '4px 0' }}
                                                        disabled={c.unitMix.length >= 4}
                                                        onClick={() => c.setUnitMix([...c.unitMix, { exclusive_area_m2: 0, household_ratio: 0 }])}
                                                    >
                                                        ＋ 평형 추가
                                                    </button>
                                                </div>
                                                <span />
                                                <div className="mixfoot">
                                                    <span>
                                                        {c.unitMix.length}개 사용 중 · 최대 4개
                                                        {isRecon && smallShare < 0.6 && <b className="bad"> · 85㎡ 이하 {fmt(smallShare * 100)}% (60% 미만)</b>}
                                                    </span>
                                                    <span>합계 <b className={Math.abs(mixTotal - 100) > 0.05 ? 'bad' : ''}>{fmt(mixTotal, 1)}%</b></span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="sec">
                                        <h4>내 정보</h4>
                                        {isRecon ? (
                                            <div className="me2">
                                                <div>
                                                    <div className="name">내 전유면적</div>
                                                    <div className="cap">가장 가까운 면적의 호당 공시가격으로 계산</div>
                                                    <div className={`inp${c.ownerExclusive ? '' : ' ph'}`} style={{ marginTop: 5 }}>
                                                        <NumberInput ariaLabel="내 전유면적" placeholder="입력" value={c.ownerExclusive} onChange={(v) => c.setOwnerExclusive(v && v > 0 ? v : null)} />
                                                        <small>㎡</small>
                                                    </div>
                                                </div>
                                                <div>
                                                    <div className="name">공시가격 직접 입력</div>
                                                    <div className="cap">전유면적을 안 넣었을 때 사용</div>
                                                    <div className={`inp${c.ownerOfficialPrice ? '' : ' ph'}`} style={{ marginTop: 5 }}>
                                                        <NumberInput ariaLabel="공시가격 직접 입력" placeholder="입력" value={c.ownerOfficialPrice} onChange={(v) => c.setOwnerOfficialPrice(v && v > 0 ? v : null)} />
                                                        <small>만 원</small>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="drow">
                                                <Label name="내 전유면적" cap={<>집합건물(빌라 등)만<br />없으면 세대수로 균등 분할</>} />
                                                <div className={`inp${c.ownerExclusive ? '' : ' ph'}`} style={{ width: 140 }}>
                                                    <NumberInput ariaLabel="내 전유면적" placeholder="입력" value={c.ownerExclusive} onChange={(v) => c.setOwnerExclusive(v && v > 0 ? v : null)} />
                                                    <small>㎡</small>
                                                </div>
                                                <div />
                                            </div>
                                        )}
                                    </div>

                                    <div className="sec" style={{ marginTop: 14 }}>
                                        <h4>진행 단계</h4>
                                        <div className="stage">
                                            <Seg
                                                label="진행 단계"
                                                value={c.stageIndex}
                                                onChange={c.selectStage}
                                                options={c.stages.map((item, i) => ({ value: i, label: item.label }))}
                                            />
                                            <div className="cap" style={{ marginTop: 7 }}>
                                                지금 사업이 어느 단계인지 고르면 사업 기간이 그 단계 기준으로 바뀝니다<br />
                                                <span>{stageHint}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>

                {/* 오른쪽 사이드바 */}
                <aside className="side">
                    <h3>주거지역 용도 선택</h3>
                    <div className="cap">선택한 필지 전체에 적용</div>
                    {c.zoningOptions.map((zoning) => (
                        <button
                            key={zoning}
                            type="button"
                            aria-pressed={c.selectedZoning === zoning}
                            className={`zbtn${c.selectedZoning === zoning ? ' on' : ''}`}
                            onClick={() => c.selectZoning(zoning)}
                        >
                            {zoning}
                            {c.baseZoning === zoning && <small>필지 조회값</small>}
                        </button>
                    ))}
                    <div className="spacer" />

                    <button type="button" className={`calc${c.needsZone && result ? ' dirty' : ''}`} disabled={calcDisabled} onClick={() => void c.calculate()}>
                        {c.loading ? '계산 중...' : '분담금 계산'}
                    </button>
                    <div className={`note${c.validation ? ' warn' : ''}`}>
                        {c.validation
                            ?? (c.needsZone ? '첫 계산 · 용도지역 변경 시 크레딧 1회 차감' : '설정을 바꾸면 바로 반영됩니다')}
                    </div>
                    {creditText && <div className="credit">{creditText.includes('무제한') ? <b>{creditText}</b> : <>남은 크레딧 <b>{c.credits?.remaining}회</b></>}</div>}

                    <div className="save">
                        <input
                            value={saveName}
                            maxLength={60}
                            onChange={(event) => setSaveName(event.target.value)}
                            placeholder={scenario ? '저장할 이름 (예: 1차 검토안)' : '계산 후 내 폴더에 저장할 수 있어요'}
                            disabled={!scenario}
                            aria-label="내 폴더에 저장할 이름"
                        />
                        <button type="button" disabled={!scenario || !saveName.trim() || saving} onClick={() => void handleSave()}>
                            {saving ? '저장 중...' : '내 폴더에 저장'}
                        </button>
                        {saveMessage && <span className={`msg${saveMessage.ok ? '' : ' bad'}`}>{saveMessage.text}</span>}
                    </div>
                </aside>

                <button type="button" className="close" aria-label="닫기" onClick={onClose}>✕</button>
                {c.loading && (
                    <div className="loading-veil" role="status" aria-live="polite">
                        <div className="loading-box">
                            <span className="spinner" aria-hidden="true" />
                            <span>{c.needsZone ? '필지를 조회하고 분담금을 계산하고 있어요...' : '분담금을 다시 계산하고 있어요...'}</span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

//평형 한 줄
function UnitRow({ area, ratio, canRemove, onChange, onRemove }: {
    area: number;
    ratio: number;
    canRemove: boolean;
    onChange: (row: { exclusive_area_m2: number; household_ratio: number }) => void;
    onRemove: () => void;
}) {
    return (
        <>
            <div className="inp">
                <NumberInput ariaLabel="전용면적" value={area || null} placeholder="면적" onChange={(v) => onChange({ exclusive_area_m2: Math.min(Math.max(v ?? 0, 0), 300), household_ratio: ratio })} />
                <small>㎡</small>
            </div>
            <div className="inp">
                <NumberInput ariaLabel="세대수 비율" step={0.1} value={ratio || null} placeholder="비율" onChange={(v) => onChange({ exclusive_area_m2: area, household_ratio: Math.min(Math.max(v ?? 0, 0), 100) })} />
                <small>%</small>
            </div>
            <button type="button" className="x" aria-label="평형 삭제" disabled={!canRemove} onClick={onRemove}>✕</button>
        </>
    );
}
