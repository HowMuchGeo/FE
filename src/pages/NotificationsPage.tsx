import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageLayout, { EmptyState, StatusMessage, buttonClass, formatDateTime } from '../components/PageLayout';
import {
    deleteNotification,
    getNotifications,
    readAllNotifications,
    readNotification,
    type AppNotification,
} from '../api/notification_api';

type Filter = 'all' | 'unread';

const CATEGORY_LABELS: Record<AppNotification['category'], string> = {
    organization: '조합',
    payment: '결제',
};

//프로필 메뉴의 안 읽은 개수 배지를 다시 불러오게 알린다
const notifyBadge = () => window.dispatchEvent(new Event('notifications:changed'));

//알림함 페이지
export default function NotificationsPage() {
    const navigate = useNavigate();
    const [filter, setFilter] = useState<Filter>('all');
    const [notifications, setNotifications] = useState<AppNotification[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async (nextFilter: Filter) => {
        setLoading(true);
        setError(null);
        try {
            const result = await getNotifications(nextFilter === 'unread');
            setNotifications(result.notifications);
            setUnreadCount(result.unread_count);
        } catch {
            setError('알림을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load(filter);
    }, [filter, load]);

    //알림 클릭 : 읽음 처리 후 연결된 화면으로 이동
    const open = async (notification: AppNotification) => {
        if (!notification.is_read) {
            try {
                await readNotification(notification.id);
                setNotifications((current) => current.map((item) => (item.id === notification.id ? { ...item, is_read: true } : item)));
                setUnreadCount((count) => Math.max(0, count - 1));
                notifyBadge();
            } catch {
                //읽음 처리에 실패해도 이동은 한다
            }
        }
        if (notification.link) navigate(notification.link);
    };

    const readAll = async () => {
        try {
            await readAllNotifications();
            setUnreadCount(0);
            notifyBadge();
            if (filter === 'unread') setNotifications([]);
            else setNotifications((current) => current.map((item) => ({ ...item, is_read: true })));
        } catch {
            setError('알림을 읽음 처리하지 못했습니다.');
        }
    };

    const remove = async (notification: AppNotification) => {
        try {
            await deleteNotification(notification.id);
            setNotifications((current) => current.filter((item) => item.id !== notification.id));
            if (!notification.is_read) {
                setUnreadCount((count) => Math.max(0, count - 1));
                notifyBadge();
            }
        } catch {
            setError('알림을 삭제하지 못했습니다.');
        }
    };

    return (
        <PageLayout
            title="알림함"
            description="조합 가입 · 승인 소식과 결제 완료 알림을 확인할 수 있습니다."
            actions={
                <div className="flex gap-2">
                    <Link to="/settings/notifications" className={buttonClass.secondary}>알림 설정</Link>
                    <button type="button" onClick={() => void readAll()} disabled={unreadCount === 0} className={buttonClass.primary}>
                        모두 읽음
                    </button>
                </div>
            }
        >
            <div role="tablist" className="flex w-fit gap-2 rounded-lg bg-slate-50 p-1">
                {([['all', '전체'], ['unread', `안 읽음 ${unreadCount}`]] as const).map(([value, label]) => (
                    <button
                        key={value}
                        type="button"
                        role="tab"
                        aria-selected={filter === value}
                        onClick={() => setFilter(value)}
                        className={`h-10 cursor-pointer rounded-lg px-5 transition-colors ${
                            filter === value ? 'bg-sky-200 text-label text-brand-700' : 'text-body-md text-slate-600 hover:text-brand-700'
                        }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {error && <StatusMessage type="error">{error}</StatusMessage>}

            {loading ? (
                <p className="text-body-md text-slate-500">알림을 불러오고 있어요...</p>
            ) : notifications.length === 0 ? (
                <EmptyState title={filter === 'unread' ? '안 읽은 알림이 없습니다.' : '받은 알림이 없습니다.'} />
            ) : (
                <ul className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
                    {notifications.map((notification) => (
                        <li
                            key={notification.id}
                            className={`group flex items-start gap-4 border-b border-slate-100 px-8 py-5 last:border-b-0 ${notification.is_read ? '' : 'bg-sky-50/60'}`}
                        >
                            <span className={`mt-2 size-2 shrink-0 rounded-full ${notification.is_read ? 'bg-transparent' : 'bg-brand-700'}`} aria-hidden="true" />
                            <button type="button" onClick={() => void open(notification)} className="flex min-w-0 flex-1 cursor-pointer flex-col gap-1 text-left">
                                <div className="flex items-center gap-2">
                                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-caption-bold text-slate-600">{CATEGORY_LABELS[notification.category]}</span>
                                    <span className={`text-label ${notification.is_read ? 'text-slate-600' : 'text-slate-900'}`}>{notification.title}</span>
                                    {!notification.is_read && <span className="sr-only">(안 읽음)</span>}
                                </div>
                                <span className="text-body-md text-slate-600">{notification.message}</span>
                                <span className="text-caption text-slate-400">{formatDateTime(notification.created_at)}</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => void remove(notification)}
                                aria-label={`${notification.title} 알림 삭제`}
                                className={`${buttonClass.small} opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100`}
                            >
                                삭제
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </PageLayout>
    );
}
