import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { userInfo, userLogout } from '../api/user_api';
import { getUnreadNotificationCount } from '../api/notification_api';
import { formatPhoneNumber } from '../utils/phone';

//프로필 메뉴 항목 (아이콘 + 글자)
interface MenuItemProps {
    label: string;
    icon: string;
    hoverIcon: string;
    onClick: () => void;
    badge?: number;
}

function MenuItem({ label, icon, hoverIcon, onClick, badge }: MenuItemProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="group flex h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-body-md text-slate-700 transition-colors hover:bg-sky-50 hover:text-brand-700"
        >
            <span className="flex size-5 items-center justify-center">
                <img src={icon} alt="" className="group-hover:hidden" />
                <img src={hoverIcon} alt="" className="hidden group-hover:block" />
            </span>
            {label}
            {badge ? (
                <span className="ml-auto rounded-full bg-error px-2 text-caption-bold text-white">{badge > 99 ? '99+' : badge}</span>
            ) : null}
        </button>
    );
}

//프로필 아이콘 + 프로필 메뉴
export default function ProfileMenu() {
    const navigate = useNavigate();
    const location = useLocation();
    const menuRef = useRef<HTMLDivElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [unreadCount, setUnreadCount] = useState(0);

    //안 읽은 알림 개수 (페이지 이동 · 창 포커스 때마다 갱신)
    const refreshUnreadCount = useCallback(() => {
        getUnreadNotificationCount()
            .then(setUnreadCount)
            .catch(() => setUnreadCount(0));
    }, []);

    useEffect(() => {
        refreshUnreadCount();
    }, [location.pathname, refreshUnreadCount]);

    useEffect(() => {
        window.addEventListener('focus', refreshUnreadCount);
        window.addEventListener('notifications:changed', refreshUnreadCount);
        return () => {
            window.removeEventListener('focus', refreshUnreadCount);
            window.removeEventListener('notifications:changed', refreshUnreadCount);
        };
    }, [refreshUnreadCount]);

    const goTo = (path: string) => {
        setIsOpen(false);
        navigate(path);
    };

    //사용자 정보 (이름 · 휴대폰 번호)
    useEffect(() => {
        userInfo()
            .then((user) => {
                setName(user?.name ?? '');
                setPhone(formatPhoneNumber(user?.phone_number ?? ''));
            })
            .catch((err) => {
                console.error('[ 사용자 정보 조회 오류 ] : ', err);
            });
    }, []);

    //메뉴 바깥 클릭 또는 ESC로 닫기
    useEffect(() => {
        if (!isOpen) return;

        const closeOnOutsideClick = (event: PointerEvent) => {
            if (!(event.target instanceof Node) || !menuRef.current?.contains(event.target)) {
                setIsOpen(false);
            }
        };
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setIsOpen(false);
        };

        document.addEventListener('pointerdown', closeOnOutsideClick);
        document.addEventListener('keydown', closeOnEscape);
        return () => {
            document.removeEventListener('pointerdown', closeOnOutsideClick);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [isOpen]);

    const handleLogout = async () => {
        try {
            await userLogout();
            navigate('/login', { replace: true });
        } catch (err) {
            console.error('[ 로그아웃 오류 ] : ', err);
            alert('로그아웃 중 오류가 발생했습니다. 다시 시도해주세요.');
        }
    };

    return (
        <div ref={menuRef} className="relative">
            <button
                type="button"
                aria-label="프로필 메뉴"
                aria-expanded={isOpen}
                onClick={() => setIsOpen((prev) => !prev)}
                className="relative flex size-9 cursor-pointer items-center justify-center rounded-full"
            >
                <img src="/icons/gnb/profile.svg" alt="" />
                {unreadCount > 0 && (
                    <span aria-label={`안 읽은 알림 ${unreadCount}개`} className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-white bg-error" />
                )}
            </button>

            {isOpen && (
                <div className="absolute right-0 top-full z-30 mt-2 flex w-[280px] flex-col gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-card-md">
                    <div className="flex flex-col gap-1 p-3">
                        <p className="text-label text-slate-900">{name || phone || '-'}</p>
                        <p className="text-caption text-slate-600">{name ? phone : ''}</p>
                    </div>

                    <div className="h-px bg-slate-200" />

                    <div className="flex flex-col gap-1 py-3">
                        <MenuItem label="내 프로필" icon="/icons/profile-menu/profile.svg" hoverIcon="/icons/profile-menu/profile-hover.svg" onClick={() => goTo('/profile')} />
                        <MenuItem label="계정 설정" icon="/icons/profile-menu/settings.svg" hoverIcon="/icons/profile-menu/settings-hover.svg" onClick={() => goTo('/settings/account')} />
                        <MenuItem label="알림함" icon="/icons/profile-menu/alarm.svg" hoverIcon="/icons/profile-menu/alarm-hover.svg" onClick={() => goTo('/notifications')} badge={unreadCount} />
                    </div>

                    <div className="h-px bg-slate-200" />

                    <button
                        type="button"
                        onClick={handleLogout}
                        className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-body-md text-error transition-colors hover:bg-error-50"
                    >
                        <img src="/icons/profile-menu/logout.svg" alt="" />
                        로그아웃
                    </button>
                </div>
            )}
        </div>
    );
}