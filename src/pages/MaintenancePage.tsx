// 서비스 중단 안내 페이지 (해커톤 종료 후 백엔드 서버 종료)
// 기능 없음 : API 호출, 라우팅 링크 없이 안내 문구만 보여준다
export default function MaintenancePage() {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-10">
            <div className="flex flex-col items-center gap-2 pb-8">
                <div className="size-14 bg-brand-800" />
                <p className="text-h3 text-brand-800">얼마GEO</p>
                <p className="text-body-md text-slate-600">재개발·재건축 사업 분석 서비스</p>
            </div>

            <main className="flex w-full max-w-[480px] flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-card-md">
                <h1 className="text-h4 text-slate-900">현재 서비스를 이용할 수 없습니다</h1>
                <p className="text-body-md text-slate-600">
                    서비스 운영이 잠시 중단되었습니다.
                    <br />
                    더 나은 모습으로 추후에 다시 돌아오겠습니다.
                </p>
                <p className="text-caption text-slate-400">이용해 주셔서 감사합니다.</p>
            </main>
        </div>
    );
}
