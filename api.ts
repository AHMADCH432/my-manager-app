import axios from 'axios';
import { useAuthStore } from '../store/useAuthStore';

// In this cloud environment, we use a relative path for the API
const API_BASE_URL = '/api';

export const getAssetUrl = (path: string) => {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  const origin = API_BASE_URL.replace('/api', '');
  return `${origin}/${path.startsWith('/') ? path : '/' + path}`;
};

const API = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: false, // Important for Chrome
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  }
});

// Add token to every request
API.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  console.log('Request:', config.method, config.url, config.headers); // Debug
  return config;
});

// Add response interceptor for debugging and 401 handling
API.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error.response?.status, error.response?.data);
    if (error.response?.status === 401) {
      useAuthStore.getState().clearAuth();
      // Fix for HashRouter
      window.location.href = '/#/login';
    }
    if (error.code === 'ERR_NETWORK') {
      console.error('Network error - check if the backend is reachable');
    }
    return Promise.reject(error);
  }
);

// Auth APIs
export const login = (data: any) => API.post('/auth/login', data);
export const register = (data: { username: string, name: string, email: string, password?: string }) => API.post('/auth/register', data);
export const logout = () => {
  useAuthStore.getState().clearAuth();
  window.location.href = '/#/login';
};

// Config APIs
export const getPublicConfig = () => API.get('/config/public');

// Dual-Factor Auth APIs
export const sendEmailOtp = (email: string) => API.post('/auth/send-email-otp', { email });
export const verifyEmailOtp = (email: string, otp: string) => API.post('/auth/verify-email-otp', { email, otp });
export const sendWhatsappOtp = (email: string, phoneNumber: string) => API.post('/auth/send-whatsapp-otp', { email, phoneNumber });
export const verifyWhatsappOtp = (phoneNumber: string, otp: string) => API.post('/auth/verify-whatsapp-otp', { phoneNumber, otp });
export const dualLogin = (email: string, phoneNumber: string) => API.post('/auth/dual-login', { email, phoneNumber });

// Transaction APIs
export const getTransactions = (params?: any) => API.get('/transactions', { params });
export const createTransaction = (data: any) => API.post('/transactions', data);
export const updateTransaction = (id: string | number, data: any) => API.put(`/transactions/${id}`, data);
export const deleteTransaction = (id: string | number) => API.delete(`/transactions/${id}`);

// Account APIs
export const getAccounts = () => API.get('/accounts');
export const getAccountDetails = (id: string | number) => API.get(`/accounts/${id}`);
export const createAccount = (data: any) => API.post('/accounts', data);
export const updateAccount = (id: string | number, data: any) => API.put(`/accounts/${id}`, data);
export const deleteAccount = (id: string | number) => API.delete(`/accounts/${id}`);

// Group Expense APIs
export const getGroups = () => API.get('/groups');
export const createGroup = (data: { title: string }) => API.post('/groups', data);
export const deleteGroup = (id: string | number) => API.delete(`/groups/${id}`);
export const getGroupMembers = (groupId: string | number) => API.get(`/groups/${groupId}/members`);
export const addGroupMember = (groupId: string | number, data: { name: string, email?: string, phone?: string }) => API.post(`/groups/${groupId}/members`, data);
export const getGroupExpenses = (groupId: string | number) => API.get(`/groups/${groupId}/expenses`);
export const createGroupExpense = (groupId: string | number, data: any) => API.post(`/groups/${groupId}/expenses`, data);
export const updateGroupExpense = (groupId: string | number, expenseId: string | number, data: any) => API.put(`/groups/${groupId}/expenses/${expenseId}`, data);
export const deleteGroupExpense = (groupId: string | number, expenseId: string | number) => API.delete(`/groups/${groupId}/expenses/${expenseId}`);
export const getGroupBalances = (groupId: string | number) => API.get(`/groups/${groupId}/balances`);
export const clearGroupSplit = (expenseId: string | number, memberId: string | number) => API.post(`/group-expenses/${expenseId}/clear`, { memberId });

// Analytics APIs
export const getAnalyticsSummary = (params?: any) => API.get('/analytics/summary', { params });
export const getAnalyticsTrend = (params?: any) => API.get('/analytics/trend', { params });
export const getCategoryBreakdown = (params?: any) => API.get('/analytics/category-breakdown', { params });

// Calendar Notes APIs
export const getCalendarNotes = () => API.get('/calendar/notes');
export const createCalendarNote = (data: { date: string, note: string, type?: string }) => API.post('/calendar/notes', data);
export const deleteCalendarNote = (id: string | number) => API.delete(`/calendar/notes/${id}`);

// Capture APIs
export const uploadReceipt = (formData: FormData) => API.post('/capture/photo', formData);
export const processVoice = (audioData: any) => API.post('/capture/voice', audioData);

// Gallery APIs
export const getGallery = (params?: any) => API.get('/gallery', { params });
export const uploadDocument = (formData: FormData) => API.post('/gallery/upload', formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
});
export const suggestTags = (merchant: string, notes?: string) => API.post('/ai/suggest-tags', { merchant, notes });
export const analyzeDocument = (id: string | number) => API.post(`/gallery/${id}/analyze`);
export const deleteDocument = (id: string | number) => API.delete(`/gallery/${id}`);
export const batchTagTransactions = (data: any) => API.post('/gallery/batch-tag', data);

// Tag APIs
export const getTags = () => API.get('/tags');
export const addTagToTransaction = (transactionId: string | number, tagIds: string[]) => 
  API.post(`/transactions/${transactionId}/tags`, { tag_ids: tagIds });

// Settings APIs
export const getSettings = () => API.get('/settings');
export const updateSettings = (data: any) => API.put('/settings', data);
export const getCategories = () => API.get('/categories');

// Backup API
export const downloadBackup = () => API.get('/backup/download', { responseType: 'blob' });

// Admin APIs
export const getAdminUsers = () => API.get('/admin/users');
export const getAdminUserDetails = (id: string | number) => API.get(`/admin/users/${id}`);
export const deleteAdminUser = (id: string | number) => API.delete(`/admin/users/${id}`);
export const suspendUser = (id: string | number, suspended: boolean) => API.post(`/admin/users/${id}/suspend`, { suspended });
export const verifyUserKYC = (id: string | number, status: string) => API.post(`/admin/users/${id}/verify`, { status });
export const getAdminTransactions = () => API.get('/admin/transactions');
export const getAdminGroups = () => API.get('/admin/groups');
export const getAdminStats = () => API.get('/admin/stats');
export const getAdminLogs = () => API.get('/admin/logs');
export const getAdminAuditLogs = () => API.get('/admin/audit-logs');
export const getAdminSupportTickets = () => API.get('/admin/support/tickets');
export const replyToSupportTicket = (id: string | number, message: string) => API.post(`/admin/support/tickets/${id}/reply`, { message });
export const updateSupportTicket = (id: string | number, data: { status?: string, priority?: string }) => API.put(`/admin/support/tickets/${id}`, data);
export const getFraudAlerts = () => API.get('/admin/fraud');
export const updateFraudStatus = (id: string | number, status: string) => API.put(`/admin/fraud/${id}`, { status });
export const getDisputes = () => API.get('/admin/disputes');
export const getAppConfig = () => API.get('/admin/config');
export const updateAppConfig = (key: string, value: string) => API.post('/admin/config', { key, value });
export const changeAdminPassword = (newPassword: string) => API.post('/admin/change-password', { newPassword });
export const updateAdminUserRole = (id: string | number, data: { role?: string, is_admin?: boolean }) => API.put(`/admin/users/${id}/role`, data);
export const requestAdminBackup = () => API.post('/admin/backup', {}, { responseType: 'blob' });
export const sendAdminNotification = (data: { message: string, type?: string }) => API.post('/admin/notify', data);
export const triggerAdminDeploy = (action: string) => API.post('/admin/deploy', { action });
export const uploadAdminLogo = (formData: FormData) => API.post('/admin/config/logo', formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
});

// User Profile APIs
export const getUserProfile = () => API.get('/user/profile');
export const updateUserProfile = (data: { username: string, name: string, email: string }) => API.put('/user/profile', data);
export const changePassword = (data: { currentPassword?: string, newPassword?: string }) => API.put('/user/change-password', data);
export const uploadAvatar = (formData: FormData) => API.post('/user/upload-avatar', formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
});
export const deleteAvatar = () => API.delete('/user/avatar');
export const deactivateUserAccount = () => API.post('/user/deactivate');
export const deleteUserAccount = () => API.delete('/user/account');

export default API;
