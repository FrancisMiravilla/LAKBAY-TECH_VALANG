import axios from 'axios';
import { attachTokenRefresh } from './tokenRefresh';

const origin = new URL(import.meta.env.VITE_API_BASE_URL).origin;

const adminClient = axios.create({
  baseURL: origin,
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
});

adminClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

attachTokenRefresh(adminClient);

const qrService = {
  getSpots:     ()         => adminClient.get('/api/qr/spots/'),
  getPublicMap: ()         => adminClient.get('/api/qr/public-map/'),
  createSpot:   (data)     => adminClient.post('/api/qr/spots/', data),
  updateSpot:   (id, data) => adminClient.patch(`/api/qr/spots/${id}/`, data),
  deleteSpot:   (id)       => adminClient.delete(`/api/qr/spots/${id}/`),
  getVideoUploadSignature: () => adminClient.post('/api/qr/video-upload-signature/'),

  getMarkers:   ()              => adminClient.get('/api/qr/markers/'),
  createMarker: (data)          => adminClient.post('/api/qr/markers/', data),
  updateMarker: (id, data)      => adminClient.put(`/api/qr/markers/${id}/`, data),
  toggleMarker: (id, isActive)  => adminClient.patch(`/api/qr/markers/${id}/`, { is_active: isActive }),
  deleteMarker: (id)            => adminClient.delete(`/api/qr/markers/${id}/`),

  getCatchIcons: ()             => adminClient.get('/api/qr/catch-icons/'),
  createCatchIcon: (data)       => adminClient.post('/api/qr/catch-icons/', data),
  updateCatchIcon: (id, data)   => adminClient.patch(`/api/qr/catch-icons/${id}/`, data),
  deleteCatchIcon: (id)         => adminClient.delete(`/api/qr/catch-icons/${id}/`),

  getARTargets: ()              => adminClient.get('/api/qr/ar-targets/'),
  createARTarget: (data)        => adminClient.post('/api/qr/ar-targets/', data),
  updateARTarget: (id, data)    => adminClient.patch(`/api/qr/ar-targets/${id}/`, data),
  deleteARTarget: (id)          => adminClient.delete(`/api/qr/ar-targets/${id}/`),

  getTriviaQuestions: (spotId)   => adminClient.get('/api/qr/trivia-questions/' + (spotId ? `?spot=${spotId}` : '')),
  createTriviaQuestion: (data)   => adminClient.post('/api/qr/trivia-questions/', data),
  updateTriviaQuestion: (id, data) => adminClient.patch(`/api/qr/trivia-questions/${id}/`, data),
  deleteTriviaQuestion: (id)     => adminClient.delete(`/api/qr/trivia-questions/${id}/`),

  getMilestones: ()              => adminClient.get('/api/qr/milestones/'),
  createMilestone: (data)        => adminClient.post('/api/qr/milestones/', data),
  updateMilestone: (id, data)    => adminClient.patch(`/api/qr/milestones/${id}/`, data),
  deleteMilestone: (id)          => adminClient.delete(`/api/qr/milestones/${id}/`),

  generateAITrivia: (type, id, count = 5) => {
    let endpoint = 'spots';
    let targetId = id;
    if (typeof id === 'string' && id.startsWith('spot_')) {
      endpoint = 'spots';
      targetId = id.replace('spot_', '');
    } else if (typeof id === 'string' && id.startsWith('icon_')) {
      endpoint = 'catch-icons';
      targetId = id.replace('icon_', '');
    } else if (type === 'icon') {
      endpoint = 'catch-icons';
    } else if (type === 'ar') {
      endpoint = 'ar-targets';
    }
    return adminClient.get(`/api/qr/${endpoint}/${targetId}/ai-trivia/?count=${count}`);
  },
  getPendingQuizzes: () => adminClient.get('/api/qr/trivia-review/'),
  reviewQuizAction: (id, actionData) => adminClient.put(`/api/qr/trivia-review/${id}/`, actionData),

  getDashboardStats: () => adminClient.get('/api/qr/dashboard-stats/'),
  getReports: ({ start, end } = {}) => adminClient.get('/api/qr/reports/', { params: { start, end } }),
  getLeaderboard: (limit = 10) => adminClient.get('/api/auth/leaderboard/', { params: { limit } }),

  getMediaUrl: (path) => {
    if (!path) return null;
    if (path.startsWith('data:')) return path;
    if (path.startsWith('http')) return path.replace('http://res.cloudinary.com', 'https://res.cloudinary.com');
    return `${origin}${path}`;
  },

  getUsers:           ()   => adminClient.get('/api/auth/users/'),
  toggleUserStatus:   (id) => adminClient.patch(`/api/auth/users/${id}/toggle-status/`),

};

export default qrService;
