import { useState, type FC } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import useOnlineStatus from './hooks/useOnlineStatus';
import Offline from './components/Offline';
import InstallPrompt from './components/InstallPrompt';
import ScreenSaver from './components/ScreenSaver';
import UpdatePrompt from './components/UpdatePrompt';
import AppLayout from './components/AppLayout';
import { PublicOnly } from './auth/PublicOnly';
import { RequireAuth } from './auth/RequireAuth';
import HomePage from './pages/HomePage';
import WelcomePage from './pages/WelcomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ProfileSettingsPage from './pages/ProfileSettingsPage';
import MemosPage from './pages/MemosPage';
import CreateMemoPage from './pages/CreateMemoPage';
import MemoPage from './pages/MemoPage';
import MemoEditorPage from './pages/MemoEditorPage';
import ShoppingListsPage from './pages/ShoppingListsPage';
import CreateShoppingListPage from './pages/CreateShoppingListPage';
import ShoppingListPage from './pages/ShoppingListPage';
import ShoppingListEditorPage from './pages/ShoppingListEditorPage';
import MyProductsPage from './pages/MyProductsPage';
import ShareTargetPage from './pages/ShareTargetPage';
import SettingsPage from './pages/SettingsPage';
import LocalSettingsPage from './pages/LocalSettingsPage';
import SystemSettingsPage from './pages/SystemSettingsPage';
import CategorySettingsPage from './pages/CategorySettingsPage';
import ProductSettingsPage from './pages/ProductSettingsPage';

export const AppRoutes: FC = () => (
  <Routes>
    <Route element={<PublicOnly />}>
      <Route index element={<HomePage />} />
      <Route path='login' element={<LoginPage />} />
      <Route path='register' element={<RegisterPage />} />
    </Route>
    <Route element={<RequireAuth />}>
      <Route path='share-target' element={<ShareTargetPage />} />
      <Route element={<AppLayout />}>
        <Route path='home' element={<WelcomePage />} />
        <Route path='memos' element={<MemosPage />} />
        <Route path='memos/new' element={<CreateMemoPage />} />
        <Route path='memos/:memoUuid' element={<MemoPage />} />
        <Route path='memos/:memoUuid/edit' element={<MemoEditorPage />} />
        <Route path='shopping-lists' element={<ShoppingListsPage />} />
        <Route path='shopping-lists/new' element={<CreateShoppingListPage />} />
        <Route path='shopping-lists/products' element={<MyProductsPage />} />
        <Route path='shopping-lists/:listUuid' element={<ShoppingListPage />} />
        <Route path='shopping-lists/:listUuid/edit' element={<ShoppingListEditorPage />} />
        <Route path='settings' element={<SettingsPage />}>
          <Route index element={<Navigate to='profile' replace />} />
          <Route path='profile' element={<ProfileSettingsPage />} />
          <Route path='local' element={<LocalSettingsPage />} />
          <Route path='system' element={<SystemSettingsPage />} />
          <Route path='categories' element={<CategorySettingsPage />} />
          <Route path='products' element={<ProductSettingsPage />} />
        </Route>
      </Route>
    </Route>
    <Route path='*' element={<Navigate to='/' replace />} />
  </Routes>
);

const App: FC = () => {
  const isOnline = useOnlineStatus();
  const [updateReady, setUpdateReady] = useState(false);

  // The offline notice is shown over the routes, never instead of them: unmounting the
  // routes would throw away the state of the open page, such as unsaved memo changes.
  return (
    <>
      <AppRoutes />
      {!isOnline && <Offline />}
      <InstallPrompt />
      <UpdatePrompt ready={updateReady} onReadyChange={setUpdateReady} />
      <ScreenSaver updateReady={updateReady} />
    </>
  );
};

export default App;
