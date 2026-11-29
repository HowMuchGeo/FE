import { api } from './client';

export type NotificationCategory = 'organization' | 'payment';

export interface AppNotification {
    id: number;
    category: NotificationCategory;
    title: string;
    message: string;
    link: string | null;
    is_read: boolean;
    created_at: string;
}

export interface NotificationSettings {
    organization: boolean;
    payment: boolean;
}

//알림 목록 API HTTP Handler
export async function getNotifications(unreadOnly = false): Promise<{ notifications: AppNotification[]; unread_count: number }> {
    const response = await api.get('/api/v1/notifications', { params: { unread_only: unreadOnly } });
    return response.data;
}

//안 읽은 알림 개수 API HTTP Handler
export async function getUnreadNotificationCount(): Promise<number> {
    const response = await api.get('/api/v1/notifications/unread-count');
    return response.data.unread_count;
}

//알림 읽음 처리 API HTTP Handler
export async function readNotification(id: number): Promise<AppNotification> {
    const response = await api.post(`/api/v1/notifications/${id}/read`);
    return response.data;
}

//전체 읽음 처리 API HTTP Handler
export async function readAllNotifications(): Promise<void> {
    await api.post('/api/v1/notifications/read-all');
}

//알림 삭제 API HTTP Handler
export async function deleteNotification(id: number): Promise<void> {
    await api.delete(`/api/v1/notifications/${id}`);
}

//알림 수신 설정 조회 API HTTP Handler
export async function getNotificationSettings(): Promise<NotificationSettings> {
    const response = await api.get('/api/v1/notifications/settings');
    return response.data;
}

//알림 수신 설정 변경 API HTTP Handler
export async function updateNotificationSettings(settings: NotificationSettings): Promise<NotificationSettings> {
    const response = await api.put('/api/v1/notifications/settings', settings);
    return response.data;
}
