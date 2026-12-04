import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import PaymentPage from './pages/PaymentPage';
import OrganizationPage from './pages/OrganizationPage';
import HomePage from './pages/HomePage';
import RedevelopmentPage from './pages/RedevelopmentPage';
import ReconstructionPage from './pages/ReconstructionPage';
import FolderPage from './pages/FolderPage';
import SettingsPage from './pages/SettingsPage';
import ProfilePage from './pages/ProfilePage';
import NotificationsPage from './pages/NotificationsPage';
import ProtectedRoute from './components/ProtectedRoute';
import MaintenancePage from './pages/MaintenancePage';

// 서비스 중단 모드 : true 면 모든 주소에서 안내 페이지만 보여준다.
// 복구할 때는 false 로 바꾸면 기존 라우트가 그대로 살아난다.
const MAINTENANCE_MODE = true;

const protect = (page: ReactNode) => <ProtectedRoute>{page}</ProtectedRoute>;

function App() {
  if (MAINTENANCE_MODE) {
    return <MaintenancePage />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        {/* 예전 주소 호환: 결제 완료 후 이동, 즐겨찾기 ... */}
        <Route path="/main" element={<Navigate to="/home" replace />} />
        <Route path="/payment" element={protect(<PaymentPage />)} />
        {/* 크레딧 결제 결과는 카카오페이가 이 주소로 돌려보낸다 */}
        <Route path="/credits/payment" element={protect(<PaymentPage initialTab="credit" />)} />
        <Route path="/home" element={protect(<HomePage />)} />
        <Route path="/redevelopment" element={protect(<RedevelopmentPage />)} />
        <Route path="/reconstruction" element={protect(<ReconstructionPage />)} />
        {/* 예전 분석 화면 주소 : 분담금 계산은 홈의 계산 모달로 옮겼다 */}
        <Route path="/analysis" element={<Navigate to="/home" replace />} />
        <Route path="/folder" element={protect(<FolderPage />)} />
        <Route path="/organization" element={protect(<OrganizationPage />)} />
        <Route path="/settings" element={<Navigate to="/settings/account" replace />} />
        <Route path="/settings/:tab" element={protect(<SettingsPage />)} />
        <Route path="/profile" element={protect(<ProfilePage />)} />
        <Route path="/notifications" element={protect(<NotificationsPage />)} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
