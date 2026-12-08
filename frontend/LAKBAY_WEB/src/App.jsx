import { useState, useMemo, useEffect, useRef } from 'react'
import lakbayLogo from './assets/lakbay_icon_glyph.png'
import zcBg from './assets/zc2.webp'
import {
  LayoutDashboard,
  MapPin,
  QrCode,
  HelpCircle,
  Sparkles,
  Landmark,
  Users as UsersIcon,
  Award,
  FileText,
  Search,
  Bell,
  Plus,
  Trash2,
  Edit,
  Star,
  ArrowUpRight,
  Map,
  X,
  Download,
  Power,
  CheckCircle,
  TrendingUp,
  Sun,
  Moon,
  Maximize,
  Minimize,
  Eye,
  Target,
  Camera,
  Crosshair,
  Compass,
  Shield,
  LogOut,
  ArrowLeft,
  Box,
  Image as ImageIcon,
  Store,
  Settings as SettingsIcon,
  Coins,
  Navigation,
  Anchor,
  Crown
} from 'lucide-react'

import './App.css'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || 'your_mapbox_api_key_here';
import { authService } from './api/authService';
import { SESSION_EXPIRED_EVENT } from './api/tokenRefresh';
import '@google/model-viewer';
import qrService from './api/qrService';
import QRCodeLib from 'qrcode';
import ErrorModal from './ErrorModal';
import PromotionModeration from './PromotionModeration';
import LakbayMap from './map/LakbayMap';
import { barangayAt } from './map/barangays';
import AdminSettings from './AdminSettings';
import CoinBundleManagement from './CoinBundleManagement';
import LandingPage from './LandingPage';
import DashboardLeaderboard from './DashboardLeaderboard';
import ReportsPage from './reports/ReportsPage';
import { makeArSafeGlb } from './utils/arSafeGlb';
import { downloadQrPoster } from './qr/qrPoster';
import SpotVideoField from './video/SpotVideoField';
import { showAlert, showConfirm } from './ui/dialogService';

const generateNotificationId = () => Date.now();

// Real QR Code Component — encodes the actual qr_code_string
const QRCodeCanvas = ({ value }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current || !value) return;
    const canvas = canvasRef.current;
    QRCodeLib.toCanvas(canvas, value, {
      width: 200,
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    }, () => {
      // toCanvas writes a fixed 200px inline size; let the card's box size it instead.
      canvas.style.width = '100%';
      canvas.style.height = '100%';
    });
  }, [value]);

  if (!value) return (
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', fontSize: '11px' }}>
      No QR string
    </div>
  );

  return <canvas ref={canvasRef} style={{ width: '100%', height: '100%', maxWidth: '100%', maxHeight: '100%', display: 'block', borderRadius: '4px' }} />;
};

// ── Feature-type constants ─────────────────────────────────────────────────
// featureTypes: array of 'qr' | 'ar' | 'catch'

// Initial Feature Places Mock Data
const INITIAL_SPOTS = [
  { id: 1, name: 'Great Santa Cruz Island', location: 'Zamboanga Channel, Zamboanga City', status: 'QR', visits: 24500, category: 'beach', rating: 4.8, aboutPlace: 'Famous for its unique pink coralline sand and crystal clear waters. A protected marine sanctuary perfect for snorkeling and lagoon tours.', experience: 'Snorkeling, swimming, and nature photography', trivia: 'Did you know the pink sand comes from pulverized red organ-pipe coral?', bestTime: 'March to May', forWho: 'Families, Solo, Groups', language: 'Chavacano, English, Tagalog' },
  { id: 2, name: 'Fort Pilar Shrine & Museum', location: 'Valderosa St, Zamboanga City', status: 'QR', visits: 48200, category: 'historical', rating: 4.7, aboutPlace: 'A 17th-century Spanish military defense fortress and a major religious landmark housing the shrine of Our Lady of the Pillar.', experience: 'Historical tours, cultural exhibits', trivia: 'Did you know it was built in 1635?', bestTime: 'Anytime', forWho: 'Families, Groups', language: 'Chavacano, English' },
  { id: 3, name: 'Yakan Weaving Village', location: 'Upper Calarian, Zamboanga City', status: 'QR', visits: 15400, category: 'cultural', rating: 4.9, aboutPlace: 'Home to the indigenous Yakan weavers. Watch them create beautiful, intricate geometric cloths by hand using traditional backstrap looms.', experience: 'Handloom weaving, cultural immersion', trivia: 'Did you know each pattern tells a unique story?', bestTime: 'Morning', forWho: 'Groups', language: 'Yakan, Tagalog' },
  { id: 4, name: 'Merloquet Falls', location: 'Barangay Sibulao, Zamboanga City', status: 'QR', visits: 12100, category: 'nature', rating: 4.6, aboutPlace: 'A stunning two-tiered waterfall with a scenic staircase-like rock wall over which the water cascades into a refreshing shallow pool.', experience: 'Nature hike, swimming under the falls', trivia: 'Did you know the water flow creates a natural hydro-massage?', bestTime: 'Rainy Season', forWho: 'Groups, Solo', language: 'Tagalog, Cebuano' },
  { id: 5, name: 'Paseo del Mar', location: 'Valderosa St, Zamboanga City', status: 'QR', visits: 55000, category: 'cultural', rating: 4.5, aboutPlace: 'A popular waterfront park offering beautiful sea views, local dining options, street food, and vibrant cultural shows at night.', experience: 'Dining, sunset viewing, cultural shows', trivia: 'Did you know it is the best place to catch the Vinta sunset?', bestTime: 'Late Afternoon to Evening', forWho: 'Families, Groups', language: 'Chavacano, Tagalog' },
  { id: 6, name: 'Pasonanca Tree House', location: 'Pasonanca Park, Zamboanga City', status: 'AR', visits: 9800, category: 'historical', rating: 4.4, aboutPlace: 'Built in 1960, this historic treehouse in Pasonanca Park allows visitors to climb up and experience staying in a nature-surrounded cottage.', experience: 'Park exploration, nature stay', trivia: 'Did you know the tree house can be booked for overnight stays?', bestTime: 'Morning to Afternoon', forWho: 'Families, Solo', language: 'Chavacano, English' },
  { id: 7, name: 'Taluksangay Mosque', location: 'Barangay Taluksangay, Zamboanga City', status: 'QR', visits: 8200, category: 'cultural', rating: 4.8, aboutPlace: 'Built in 1885, it is the oldest mosque in the Zamboanga Peninsula, featuring iconic red domes and serving as the historical center of Islam in the area.', experience: 'Cultural appreciation, architecture', trivia: 'Did you know it was the first mosque to have a resident Imam in the peninsula?', bestTime: 'Daytime', forWho: 'Groups', language: 'Sama, Tagalog' }
];

// ── Map Pins – each pin can have one or more featureTypes ─────────────────
const INITIAL_MAP_PINS = [
  // QR Spots (tourist spots with QR codes)
  { id: 1,  name: 'Great Santa Cruz Island',   coordinates: [122.0682, 6.8711], featureTypes: ['qr'],        description: 'Famous pink-sand island, protected marine sanctuary.' },
  { id: 2,  name: 'Fort Pilar Shrine & Museum', coordinates: [122.0818, 6.9015], featureTypes: ['qr'],        description: '17th-century Spanish fortress and religious landmark.' },
  { id: 3,  name: 'Yakan Weaving Village',      coordinates: [122.0494, 6.9272], featureTypes: ['qr'],        description: 'Indigenous Yakan weavers with traditional backstrap looms.' },
  { id: 4,  name: 'Merloquet Falls',            coordinates: [122.2133, 7.2144], featureTypes: ['qr'],        description: 'Two-tiered cascading waterfall in the highlands.' },
  { id: 5,  name: 'Paseo del Mar',              coordinates: [122.0835, 6.9025], featureTypes: ['qr'],        description: 'Waterfront park with cultural shows and sea views.' },
  { id: 6,  name: 'Pasonanca Tree House',       coordinates: [122.0716, 6.9463], featureTypes: ['qr'],        description: 'Historic 1960 treehouse inside Pasonanca Park.' },
  { id: 7,  name: 'Taluksangay Mosque',         coordinates: [122.1311, 6.9452], featureTypes: ['qr'],        description: 'Oldest mosque in the Zamboanga Peninsula (1885).' },
  // AR Spots (museum / exhibit locations)
  { id: 8,  name: 'Zamboanga City Museum',      coordinates: [122.0821, 6.9032], featureTypes: ['ar'],        description: 'Main AR exhibit hub. Scan artifacts to unlock cultural stories.' },
  // Catch Spots (creature / symbol encounter zones)
  { id: 9,  name: 'Curacha Catch Zone',         coordinates: [122.0790, 6.9100], featureTypes: ['catch'],     description: 'Encounter the Curacha – Zamboanga\'s legendary spanner crab spirit.' },
  { id: 10, name: 'Vinta Catch Zone',           coordinates: [122.0720, 6.8950], featureTypes: ['catch'],     description: 'Spot the iconic Vinta sailboat creature along the strait.' },
  { id: 11, name: 'Lantaka Catch Zone',         coordinates: [122.0830, 6.9010], featureTypes: ['catch'],     description: 'Find the Lantaka cannon spirit guarding Fort Pilar.' },
  { id: 12, name: 'Yakan Weave Spirit Zone',    coordinates: [122.0510, 6.9260], featureTypes: ['catch'],     description: 'Capture the mystical spirit woven into Yakan textiles.' },
];

// Helper: primary feature type determines marker color
const PIN_TYPE_CONFIG = {
  qr:    { color: '#1A56DB', glow: 'rgba(26,86,219,0.55)', label: 'QR Scan' },
  ar:    { color: '#10B981', glow: 'rgba(16,185,129,0.55)',  label: 'AR Exhibit' },
  catch: { color: '#FBBF24', glow: 'rgba(251,191,36,0.55)', label: 'Catch Zone' },
};

const RARITY_CONFIG = {
  common:    { label: 'Common', xp: 40,    color: '#10B981', bg: 'rgba(16, 185, 129, 0.15)', border: 'rgba(16, 185, 129, 0.4)', icon: '✦', desc: 'Standard cultural artifact' },
  rare:      { label: 'Rare', xp: 70,      color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.15)',  border: 'rgba(59, 130, 246, 0.4)',  icon: '★', desc: 'Precious regional treasure' },
  mythical:  { label: 'Mythical', xp: 100,  color: '#A855F7', bg: 'rgba(168, 85, 247, 0.15)', border: 'rgba(168, 85, 247, 0.4)', icon: '◆', desc: 'Ancient folklore & spirit relic' },
  legendary: { label: 'Legendary', xp: 150, color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.18)', border: 'rgba(245, 158, 11, 0.5)',  icon: '👑', desc: 'Pinnacle landmark centerpiece' },
};

const BUILDING_CONFIG = {
  S2: { id: 'S2', label: 'Building S2', full: 'Building S2 (Structure 2)', color: '#8B5CF6', bg: 'rgba(139, 92, 246, 0.15)', border: 'rgba(139, 92, 246, 0.4)' },
  S3: { id: 'S3', label: 'Building S3', full: 'Building S3 (Structure 3)', color: '#EC4899', bg: 'rgba(236, 72, 153, 0.15)', border: 'rgba(236, 72, 153, 0.4)' },
  S4: { id: 'S4', label: 'Building S4', full: 'Building S4 (Structure 4)', color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.15)', border: 'rgba(59, 130, 246, 0.4)' },
};

// Inline SVG glyphs for map marker pins (mirrors the mobile app's markers)
// Initial QR Codes Mock Data
const INITIAL_QRCODES = [
  { id: 1, exhibitName: 'Great Santa Cruz Island', scanCount: 1450, status: 'Active', hook: 'A pink sand paradise!', historicalBackground: 'Used as an outpost during the colonial period.', culturalSignificance: 'A preserved natural treasure for the locals.', funFact: 'The pink sand comes from crushed red organ pipe corals.' },
  { id: 2, exhibitName: 'Fort Pilar Shrine & Museum', scanCount: 3120, status: 'Active', hook: 'Defenders of the city!', historicalBackground: 'Built in 1635 by the Spanish forces.', culturalSignificance: 'A major religious and historical landmark.', funFact: 'It was originally called Real Fuerza de San José.' },
  { id: 3, exhibitName: 'Yakan Weaving Village', scanCount: 890, status: 'Active', hook: 'Mastery in every thread.', historicalBackground: 'Home to the indigenous Yakan tribe.', culturalSignificance: 'Preserves the intricate backstrap loom weaving tradition.', funFact: 'No two Yakan patterns are exactly the same.' },
  { id: 4, exhibitName: 'Merloquet Falls', scanCount: 640, status: 'Active', hook: 'Nature’s water stairs.', historicalBackground: 'Discovered as a hidden gem in the highlands.', culturalSignificance: 'A testament to Zamboanga’s rich natural wonders.', funFact: 'The water flow creates a natural hydro-massage.' },
  { id: 5, exhibitName: 'Paseo del Mar', scanCount: 4200, status: 'Active', hook: 'Sunset by the strait.', historicalBackground: 'Developed as a premier waterfront park.', culturalSignificance: 'The cultural heartbeat of local night life.', funFact: 'Best place to catch the colorful Vinta sails.' },
  { id: 6, exhibitName: 'Pasonanca Tree House', scanCount: 530, status: 'Disabled', hook: 'A home up high.', historicalBackground: 'Built in 1960 in the heart of Pasonanca Park.', culturalSignificance: 'Symbol of Zamboanga’s eco-tourism.', funFact: 'It can be booked for overnight stays!' },
  { id: 7, exhibitName: 'Taluksangay Mosque', scanCount: 410, status: 'Active', hook: 'A beacon of faith.', historicalBackground: 'Built in 1885, oldest mosque in the peninsula.', culturalSignificance: 'Historical center of Islam in Zamboanga.', funFact: 'First mosque to have a resident Imam here.' }
];

// Initial Users Data
const INITIAL_USERS = [
  { id: 1, name: 'Santiago Perez', email: 'santiago@example.com', spotsVisited: 5, catches: 12, arCompleted: 3, badgesEarned: 4, status: 'Active' },
  { id: 2, name: 'Jamaluddin Alih', email: 'jamal@example.com', spotsVisited: 7, catches: 20, arCompleted: 5, badgesEarned: 7, status: 'Active' },
  { id: 3, name: 'Manuel Climaco', email: 'manuel@example.com', spotsVisited: 3, catches: 6, arCompleted: 1, badgesEarned: 2, status: 'Active' },
  { id: 4, name: 'Fatima Tan', email: 'fatima@example.com', spotsVisited: 4, catches: 8, arCompleted: 2, badgesEarned: 3, status: 'Suspended' },
  { id: 5, name: 'Ronaldo Santos', email: 'ronaldo@example.com', spotsVisited: 6, catches: 15, arCompleted: 4, badgesEarned: 5, status: 'Active' },
  { id: 6, name: 'Christina Joy', email: 'joy@example.com', spotsVisited: 2, catches: 4, arCompleted: 1, badgesEarned: 1, status: 'Active' }
];

// Initial Trivia Data
const INITIAL_TRIVIA = [
  { id: 1, spotName: 'Great Santa Cruz Island', question: 'Why is the sand on Great Santa Cruz Island pink?', answer: 'It comes from pulverized red organ-pipe coral mixed with white sand.' },
  { id: 2, spotName: 'Fort Pilar Shrine & Museum', question: 'In what year was Fort Pilar built by Spanish forces?', answer: 'It was built in the year 1635.' },
  { id: 3, spotName: 'Yakan Weaving Village', question: 'What is the signature weaving technique of Yakans?', answer: 'The backstrap loom weaving technique featuring bold geometric designs.' }
];

// Initial Creatures and Symbols
const INITIAL_CREATURES = [
  { id: 1, name: 'Chavacano Vinta', type: 'Cultural Symbol', rarity: 'rare', catchesCount: 180 },
  { id: 2, name: 'Yakan Handloom', type: 'Cultural Symbol', rarity: 'common', catchesCount: 420 },
  { id: 3, name: 'Fort Pilar Guardian', type: 'Historical Spirit', rarity: 'legendary', catchesCount: 24 },
  { id: 4, name: 'Hermosa Pearl Oyster', type: 'Nature Symbol', rarity: 'rare', catchesCount: 110 },
  { id: 5, name: 'Pink Sand Jellyfish', type: 'Marine Creature', rarity: 'epic', catchesCount: 65 }
];

// Initial Museum Exhibits
const INITIAL_EXHIBITS = [
  { id: 1, name: 'Chavacano Ethnocommunity Collection', gallery: 'Gallery A (First Floor)', status: 'On Display' },
  { id: 2, name: '17th Century Spanish Armors', gallery: 'Gallery B (South Wing)', status: 'On Display' },
  { id: 3, name: 'Mindanao Marine Life Specimens', gallery: 'Gallery C (East Wing)', status: 'Maintenance' },
  { id: 4, name: 'Sama-Bajao Traditional Houseboat model', gallery: 'Courtyard Display', status: 'On Display' }
];

// Initial Badges Mock Data
const INITIAL_BADGES = [
  { id: 1, name: 'City Explorer', desc: 'Scan at least 3 QR codes in Zamboanga landmarks', reqQR: 3, reqAR: 0, reqCatch: 0, iconName: 'map' },
  { id: 2, name: 'Vinta Sailor', desc: 'Scan Paseo del Mar QR code and capture Vinta in AR', reqQR: 1, reqAR: 1, reqCatch: 0, iconName: 'compass' },
  { id: 3, name: 'Chavacano Native', desc: 'Solve 3 trivia questions correctly', reqQR: 0, reqAR: 0, reqCatch: 3, iconName: 'award' },
  { id: 4, name: 'Fort Guardian', desc: 'Visit the Fort Pilar Shrine & Museum', reqQR: 1, reqAR: 1, reqCatch: 0, iconName: 'shield' }
];

// Initial Activity Feed
const INITIAL_ACTIVITIES = [
  { id: 1, type: 'scan', text: 'Santiago Perez scanned QR Code at Fort Pilar Shrine', time: '2m ago' },
  { id: 2, type: 'catch', text: 'Jamaluddin Alih caught "Chavacano Vinta" in AR at Paseo del Mar', time: '8m ago' },
  { id: 3, type: 'ar', text: 'Manuel Climaco completed AR Visit at Great Santa Cruz Island', time: '15m ago' },
  { id: 4, type: 'badge', text: 'Fatima Tan unlocked the "City Explorer" Badge', time: '24m ago' },
  { id: 5, type: 'scan', text: 'Ronaldo Santos scanned QR Code at Yakan Weaving Village', time: '1h ago' },
  { id: 6, type: 'catch', text: 'Santiago Perez caught "Pink Sand Jellyfish" in AR', time: '2h ago' }
];

// 3D models are capped at 15 MB so they load quickly on phones (and in Viro AR).
// Compressed GLBs (Draco, meshopt, WebP) are turned back into a format the
// phone's AR renderer can read before the size check.
const MAX_MODEL_MB = 15;
const readModelUpload = async (e) => {
  const input = e.target;
  const picked = input.files?.[0];
  if (!picked) return null;
  let file = picked;
  const notice = document.createElement('div');
  notice.textContent = 'Preparing 3D model for phone AR… please wait before saving.';
  Object.assign(notice.style, {
    position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)', zIndex: 100000,
    background: '#0B1A3C', color: '#fff', padding: '12px 18px', borderRadius: '10px',
    font: '600 14px system-ui, sans-serif', boxShadow: '0 6px 24px rgba(0,0,0,0.35)',
  });
  document.body.appendChild(notice);
  try {
    const result = await makeArSafeGlb(picked);
    file = result.file;
    if (result.converted) console.info('[3D] converted for phone AR:', result.problems.join(', '));
  } catch (err) {
    showAlert(err.message || 'This 3D model could not be prepared for phone AR.', { title: '3D model problem', tone: 'danger' });
    input.value = '';
    return null;
  } finally {
    notice.remove();
  }
  if (file.size > MAX_MODEL_MB * 1024 * 1024) {
    showAlert(`This 3D model is ${(file.size / 1024 / 1024).toFixed(1)} MB${file !== picked ? ' once made readable by the phone AR' : ''}. Please upload a .glb that is ${MAX_MODEL_MB} MB or smaller (reduce its polygons or texture size first).`);
    input.value = '';
    return null;
  }
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  return { dataUrl, blobUrl: URL.createObjectURL(file) };
};

const normalizeSpot = (s) => ({
  id: s.id,
  name: s.name,
  location: s.location_name,
  location_name: s.location_name,
  latitude: s.latitude,
  longitude: s.longitude,
  aboutPlace: s.description,
  description: s.description,
  historical_background: s.historical_background,
  cultural_significance: s.cultural_significance,
  fun_fact: s.fun_fact,
  hook: s.hook || '',
  feature_types: s.feature_types || [],
  model_3d: s.model_3d || null,
  required_level: s.required_level || 1,
  xp_reward: s.xp_reward || 50,
  catch_xp_reward: s.catch_xp_reward ?? 150,
  video_url: s.video_url || '',
  images: [s.image, s.image2, s.image3].filter(img => img).map(img => {
    if (img.startsWith('/media')) return `http://localhost:8000${img}`;
    return img;
  }),
  is_featured: s.is_featured,
  trivia: s.fun_fact,
  status: PIN_TYPE_CONFIG[(s.feature_types && s.feature_types[0]) || 'qr']?.label || 'QR Scan',
  category: 'cultural',
  rating: s.rating_avg ?? null,
  ratingCount: s.rating_count || 0,
  visits: 0,
  experience: '',
  bestTime: '',
  forWho: '',
  language: '',
});

const normalizeMarker = (m) => ({
  id: m.id,
  exhibitName: m.spot?.name || '',
  spot_id: m.spot?.id,
  scanCount: m.scan_count,
  status: m.is_active ? 'Active' : 'Disabled',
  qr_code_string: m.qr_code_string,
  unlock_type: m.unlock_type,
  bonus_creature: m.bonus_creature || '',
  historicalBackground: m.spot?.historical_background || '',
  culturalSignificance: m.spot?.cultural_significance || '',
  funFact: m.spot?.fun_fact || '',
  hook: '',
});

function App() {
  const [showLanding, setShowLanding] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [theme, setTheme] = useState('light');

  // Apply theme class to document
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark-theme');
    } else {
      document.documentElement.classList.remove('dark-theme');
    }
  }, [theme]);
  
  // Data States
  const [spots, setSpots] = useState([]);
  const [selectedPinId, setSelectedPinId] = useState(1);
  const [qrcodes, setQrcodes] = useState([]);
  const [catchIcons, setCatchIcons] = useState([]);
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);

  // Modals & Forms
  const [isAddSpotModalOpen, setIsAddSpotModalOpen] = useState(false);
  const [newSpot, setNewSpot] = useState({
    name: '',
    location_name: '',
    latitude: '',
    longitude: '',
    description: '',
    historical_background: '',
    cultural_significance: '',
    fun_fact: '',
    hook: '',
    featureTypes: ['qr'],
    images: ['', '', ''],
    model_3d: null,
    required_level: 1,
    xp_reward: 50,
    catch_xp_reward: 150,
    video_url: '',
    is_featured: false,
  });
  const [videoUploading, setVideoUploading] = useState(false);

  const [isEditSpotModalOpen, setIsEditSpotModalOpen] = useState(false);
  const [editingSpot, setEditingSpot] = useState(null);

  const [selectedMapPinId, setSelectedMapPinId] = useState(null);

  // Selected Spot for Interactive Map
  const selectedSpot = useMemo(() => {
    return spots.find(s => s.id === selectedPinId);
  }, [spots, selectedPinId]);

  const selectedMapPin = useMemo(() => spots.find(p => p.id === selectedMapPinId), [spots, selectedMapPinId]);


  const toggleNewSpotType = (type) => {
    setNewSpot(prev => ({
      ...prev,
      featureTypes: [type], // single-select only
      // Clear model if switching away from catch
      model_3d: type === 'catch' ? prev.model_3d : null,
    }));
  };

  const toggleEditingSpotType = (type) => {
    setEditingSpot(prev => ({
      ...prev,
      feature_types: [type], // single-select only
      // Clear model if switching away from catch
      model_3d: type === 'catch' ? prev.model_3d : null,
    }));
  };


  // Add / Edit spot: the Interactive Map in picker mode sets coordinates and the barangay name.
  const pickedLocationName = (coord) => {
    const barangay = barangayAt(coord);
    return barangay ? `${barangay}, Zamboanga City` : null;
  };

  const handlePickNewSpot = ([lng, lat]) => {
    const name = pickedLocationName([lng, lat]);
    setNewSpot(prev => ({ ...prev, latitude: lat.toFixed(6), longitude: lng.toFixed(6), ...(name ? { location_name: name } : {}) }));
  };

  const handlePickEditSpot = ([lng, lat]) => {
    const name = pickedLocationName([lng, lat]);
    setEditingSpot(prev => ({ ...prev, latitude: lat.toFixed(6), longitude: lng.toFixed(6), ...(name ? { location: name, location_name: name } : {}) }));
  };

  const toPickedLocation = (spot) => {
    const lat = parseFloat(spot?.latitude);
    const lng = parseFloat(spot?.longitude);
    return Number.isFinite(lat) && Number.isFinite(lng) ? [lng, lat] : null;
  };

  const [users, setUsers] = useState([]);
  const [trivia, setTrivia] = useState(INITIAL_TRIVIA);
  const [triviaQuestions, setTriviaQuestions] = useState([]);
  const [triviaSpotFilter, setTriviaSpotFilter] = useState('');
  const [triviaLoadState, setTriviaLoadState] = useState('idle'); // idle | loading | error
  const [isEditTriviaModalOpen, setIsEditTriviaModalOpen] = useState(false);
  const [editingTrivia, setEditingTrivia] = useState(null);
  const [expandedBatch, setExpandedBatch] = useState(null);
  
  // AI Quiz Generator States
  const [generateQuizCount, setGenerateQuizCount] = useState(5);
  const [isGenerateQuizModalOpen, setIsGenerateQuizModalOpen] = useState(false);
  const [generateQuizStep, setGenerateQuizStep] = useState(1);
  const [generateQuizType, setGenerateQuizType] = useState('qr'); // 'qr', 'ar', or 'icon'
  const [generateQuizContentId, setGenerateQuizContentId] = useState('');
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);

  // Review Quiz States
  const [pendingQuizzes, setPendingQuizzes] = useState([]);
  const [isReviewQuizModalOpen, setIsReviewQuizModalOpen] = useState(false);
  const [reviewingQuiz, setReviewingQuiz] = useState(null);
  const [creatures] = useState(INITIAL_CREATURES); // kept for fallback
  const [exhibits] = useState(INITIAL_EXHIBITS);

  // ── Real dashboard stats from backend ─────────────────────────────────────
  const [dashboardStats, setDashboardStats] = useState(null);

  const [activities] = useState(INITIAL_ACTIVITIES); // fallback if API has no data yet

  const [badges, setBadges] = useState([]);
  const [isAddBadgeModalOpen, setIsAddBadgeModalOpen] = useState(false);
  const [editingBadge, setEditingBadge] = useState(null);
  const [badgeFormData, setBadgeFormData] = useState({
    name: '',
    tagline: '',
    tier: 1,
    min_xp: 0,
    max_xp: '',
    icon: 'compass',
    color: '#1A56DB'
  });

  const handleOpenAddBadgeModal = (badge = null) => {
    if (badge) {
      setEditingBadge(badge);
      setBadgeFormData({
        name: badge.name || '',
        tagline: badge.tagline || '',
        tier: badge.tier || 1,
        min_xp: badge.min_xp ?? 0,
        max_xp: badge.max_xp !== null && badge.max_xp !== undefined ? badge.max_xp : '',
        icon: badge.icon || 'compass',
        color: badge.color || '#1A56DB'
      });
    } else {
      setEditingBadge(null);
      const maxTier = badges.length > 0 ? Math.max(...badges.map(b => b.tier || 1)) : 0;
      const lastItem = [...badges].sort((a, b) => (b.tier || 0) - (a.tier || 0))[0];
      const nextMinXp = lastItem && lastItem.max_xp ? lastItem.max_xp + 1 : 0;
      setBadgeFormData({
        name: '',
        tagline: '',
        tier: maxTier + 1,
        min_xp: nextMinXp,
        max_xp: '',
        icon: 'compass',
        color: '#1A56DB'
      });
    }
    setIsAddBadgeModalOpen(true);
  };

  const handleSaveBadge = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: badgeFormData.name,
        tagline: badgeFormData.tagline,
        tier: Number(badgeFormData.tier) || 1,
        min_xp: Number(badgeFormData.min_xp) || 0,
        max_xp: badgeFormData.max_xp !== '' && badgeFormData.max_xp !== null ? Number(badgeFormData.max_xp) : null,
        icon: badgeFormData.icon || 'compass',
        color: badgeFormData.color || '#1A56DB'
      };

      if (editingBadge) {
        const { data } = await qrService.updateMilestone(editingBadge.id, payload);
        setBadges(prev => prev.map(b => b.id === editingBadge.id ? data : b).sort((a, b) => a.tier - b.tier));
      } else {
        const { data } = await qrService.createMilestone(payload);
        setBadges(prev => [...prev, data].sort((a, b) => a.tier - b.tier));
      }
      setIsAddBadgeModalOpen(false);
      setEditingBadge(null);
    } catch (err) {
      console.error('Error saving milestone badge:', err);
      showError(err?.response?.data ? JSON.stringify(err.response.data) : 'Failed to save milestone badge', 'Milestone Error');
    }
  };

  const handleDeleteBadge = async (id) => {
    if (!(await showConfirm('This XP milestone badge will be removed.', { title: 'Delete badge?', tone: 'danger', confirmText: 'Delete' }))) return;
    try {
      await qrService.deleteMilestone(id);
      setBadges(prev => prev.filter(b => b.id !== id));
    } catch (err) {
      console.error('Error deleting milestone badge:', err);
      showError('Failed to delete milestone badge', 'Delete Error');
    }
  };
  
  // Authentication State

  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loginCredentials, setLoginCredentials] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  // While a saved login is being checked we show a loader, not the landing page.
  const [isRestoringSession, setIsRestoringSession] = useState(
    () => !!(localStorage.getItem('accessToken') || localStorage.getItem('refreshToken'))
  );
  const [isRestoreSlow, setIsRestoreSlow] = useState(false);

  // ── Global Error Modal ──────────────────────────────────────────────────────
  const [errorModal, setErrorModal] = useState({ visible: false, type: 'error', title: '', message: '' });
  const showError = (message, title = 'Error', type = 'error') =>
    setErrorModal({ visible: true, type, title, message });
  const closeErrorModal = () => setErrorModal(prev => ({ ...prev, visible: false }));

  // Restore session from localStorage on page load. Only a rejected login
  // signs the user out; a sleeping or unreachable server is retried.
  useEffect(() => {
    if (!localStorage.getItem('accessToken') && !localStorage.getItem('refreshToken')) return undefined;
    let cancelled = false;
    const slowTimer = setTimeout(() => setIsRestoreSlow(true), 4000);
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    const restore = async () => {
      for (let attempt = 0; attempt < 6 && !cancelled; attempt += 1) {
        try {
          const user = await authService.getProfile();
          if (cancelled) return;
          if (user.is_staff || user.role === 'admin' || user.role === 'tourist_guide') {
            setCurrentUser(user);
            setIsAuthenticated(true);
            setShowLanding(false);
            if (user.role === 'tourist_guide') {
              setActiveTab('trivia_review');
            } else if (activeTab === 'trivia_review') {
              setActiveTab('overview');
            }
          } else {
            authService.logout();
          }
          return;
        } catch (err) {
          const status = err.response?.status;
          const loginRejected = status === 403
            || (status === 401 && !localStorage.getItem('refreshToken'));
          if (loginRejected) {
            authService.logout();
            return;
          }
          await wait(Math.min(2000 * (attempt + 1), 10000));
        }
      }
    };

    restore().finally(() => {
      clearTimeout(slowTimer);
      if (!cancelled) setIsRestoringSession(false);
    });
    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
    };
  }, []);

  // The refresh token was rejected while using the dashboard: back to the sign-in screen.
  const isAuthenticatedRef = useRef(false);
  useEffect(() => {
    isAuthenticatedRef.current = isAuthenticated;
  }, [isAuthenticated]);

  useEffect(() => {
    const onExpired = () => {
      if (!isAuthenticatedRef.current) return;
      setIsAuthenticated(false);
      setCurrentUser(null);
      setShowLanding(false);
      showError('Your session has expired. Please log in again.', 'Session Expired', 'warning');
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);

    try {
      const data = await authService.login(loginCredentials.email, loginCredentials.password);
      const user = data.user || await authService.getProfile();

      if (!user.is_staff && user.role !== 'admin' && user.role !== 'tourist_guide') {
        authService.logout();
        showError('Access denied. Only administrators and certified tour guides can log into the staff portal.', 'Access Denied', 'error');
        return;
      }

      setCurrentUser(user);
      setIsAuthenticated(true);
      if (user.role === 'tourist_guide') {
        setActiveTab('trivia_review');
      } else {
        setActiveTab('overview');
      }
    } catch (error) {
      const errorMsg = error.response?.data?.detail 
        || error.response?.data?.non_field_errors?.[0]
        || (error.message === 'Network Error' ? 'Network Error: Cannot connect to backend server. Please verify your backend server is running.' : 'Invalid credentials. Please check your email and password.');
      showError(errorMsg, 'Login Failed', 'error');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    authService.logout();
    setIsAuthenticated(false);
    setCurrentUser(null);
    setShowLanding(true);
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    qrService.getSpots().then(({ data }) => {
      const items = Array.isArray(data) ? data : (data.results || []);
      setSpots(items.map(normalizeSpot));
    }).catch(console.error);

    if (currentUser && currentUser.role !== 'tourist_guide') {
      qrService.getMarkers().then(({ data }) => {
        const items = Array.isArray(data) ? data : (data.results || []);
        setQrcodes(items.map(normalizeMarker));
      }).catch(console.error);
      
      qrService.getUsers().then(({ data }) => {
        const items = Array.isArray(data) ? data : (data.results || []);
        setUsers(items);
      }).catch(console.error);
    }

    qrService.getCatchIcons().then(({ data }) => {
      const items = Array.isArray(data) ? data : (data.results || []);
      setCatchIcons(items);
    }).catch(console.error);
    
    if (currentUser?.role !== 'tourist_guide') loadTriviaQuestions();

    qrService.getARTargets().then(({ data }) => {
      const items = Array.isArray(data) ? data : (data.results || []);
      setArTargets(items);
    }).catch(console.error);

    qrService.getMilestones().then(({ data }) => {
      const items = Array.isArray(data) ? data : (data.results || []);
      setBadges(items.sort((a, b) => (a.tier || 0) - (b.tier || 0)));
    }).catch(console.error);

    // Fetch pending quizzes for Review Module (Tourist Guide only)
    if (currentUser && currentUser.role === 'tourist_guide') {
      qrService.getPendingQuizzes().then(({ data }) => {
        setPendingQuizzes(data || []);
      }).catch(console.error);
    }

    // ── Fetch real aggregated dashboard stats ────────────────────────────
    qrService.getDashboardStats().then(({ data }) => {
      setDashboardStats(data);
      // Populate notifications from recent activity
      if (data.recent_activity && data.recent_activity.length > 0) {
        const notifs = data.recent_activity.slice(0, 5).map((act, i) => ({
          id: i + 1,
          text: act.text,
          time: new Date(act.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }));
        setNotifications(notifs);
      }
    }).catch(console.error);

  }, [isAuthenticated, currentUser]);

  // Search/Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [userSearchQuery, setUserSearchQuery] = useState('');

  // Notifications — populated from real activity via getDashboardStats
  const [notifications, setNotifications] = useState([]);

  const [showNotificationDropdown, setShowNotificationDropdown] = useState(false);


  const [isAddCatchIconModalOpen, setIsAddCatchIconModalOpen] = useState(false);
  const [isAddARTargetModalOpen, setIsAddARTargetModalOpen] = useState(false);
  const [arTargets, setArTargets] = useState([]);
  const [newARTarget, setNewARTarget] = useState({
    name: '',
    description: '',
    image: null,
    model_3d: null,
    building: 'S2',
    slot_number: 1,
    rarity: 'common',
    hint: '',
    is_object: false,
  });
  const [selectedARTarget, setSelectedARTarget] = useState(null);
  const [arBuildingFilter, setArBuildingFilter] = useState('all');
  const shownARTargets = arBuildingFilter === 'all' ? arTargets : arTargets.filter(t => t.building === arBuildingFilter);
  const [editingARTarget, setEditingARTarget] = useState(null);
  const [isEditCatchIconModalOpen, setIsEditCatchIconModalOpen] = useState(false);
  const [editingCatchIcon, setEditingCatchIcon] = useState(null);
  const [selectedCatchForView, setSelectedCatchForView] = useState(null);
  const [newCatchIcon, setNewCatchIcon] = useState({
    name: '', emoji: '👾', tagline: '', type_name: 'Catch Model', color: '#38BDF8',
    about: '', significance: '', facts: [], model_3d: ''
  });

  const [isAddQrModalOpen, setIsAddQrModalOpen] = useState(false);
  const [newQr, setNewQr] = useState({
    spot_id: '',
    qr_code_string: '',
    unlock_type: 'cultural_story',
    bonus_creature: '',
    is_active: true,
  });

  const [isEditQrModalOpen, setIsEditQrModalOpen] = useState(false);
  const [editingQr, setEditingQr] = useState(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // Stats — prefer real aggregated data from backend, fall back to local computation
  const stats = useMemo(() => {
    if (dashboardStats) {
      return {
        totalUsers:    dashboardStats.total_users,
        totalQRScans:  dashboardStats.total_qr_scans,
        totalCatches:  dashboardStats.total_catches,
        totalARVisits: dashboardStats.total_ar_visits,
      };
    }
    // Fallback while stats are loading
    return {
      totalUsers:    users.length,
      totalQRScans:  qrcodes.reduce((sum, q) => sum + (q.scanCount || 0), 0),
      totalCatches:  0,
      totalARVisits: 0,
    };
  }, [dashboardStats, users, qrcodes]);

  // Bar chart spot visits — from API when available, fallback to local spots (will be 0)
  const spotVisitsForChart = useMemo(() => {
    if (dashboardStats?.spot_visits?.length) return dashboardStats.spot_visits;
    return spots.map(s => ({ id: s.id, name: s.name, visits: s.visits || 0 }));
  }, [dashboardStats, spots]);

  // Activity feed — from API when available, fallback to INITIAL_ACTIVITIES
  const activityFeed = useMemo(() => {
    if (dashboardStats?.recent_activity?.length) {
      return dashboardStats.recent_activity.map((act, i) => ({
        id: i + 1,
        type: act.type || 'scan',
        text: act.text,
        time: new Date(act.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }));
    }
    return activities;
  }, [dashboardStats, activities]);


  // Filtered Spots list based on Search
  const filteredSpots = useMemo(() => {
    return spots.filter(spot => {
      return spot.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
             spot.location.toLowerCase().includes(searchQuery.toLowerCase());
    });
  }, [spots, searchQuery]);

  // Filtered Users list based on Search
  const filteredUsers = useMemo(() => {
    const q = userSearchQuery.toLowerCase();
    return users.filter(u =>
      (u.full_name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.in_game_name || '').toLowerCase().includes(q)
    );
  }, [users, userSearchQuery]);

  const handleImageFileChange = (e, index, isEdit) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result;
      if (isEdit) {
        setEditingSpot(prev => {
          const newImages = [...(prev.images || ['', '', ''])];
          newImages[index] = base64String;
          return { ...prev, images: newImages };
        });
      } else {
        setNewSpot(prev => {
          const newImages = [...(prev.images || ['', '', ''])];
          newImages[index] = base64String;
          return { ...prev, images: newImages };
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleModelFileChange = async (e, isEdit) => {
    const model = await readModelUpload(e);
    if (!model) return;
    const update = prev => ({ ...prev, model_3d: model.dataUrl, model_3d_preview: model.blobUrl });
    if (isEdit) setEditingSpot(update);
    else setNewSpot(update);
  };

  const handleARTargetImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setNewARTarget(prev => ({ ...prev, image: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const handleARTargetModelChange = async (e) => {
    const model = await readModelUpload(e);
    if (!model) return;
    setNewARTarget(prev => ({ ...prev, model_3d: model.dataUrl, model_3d_preview: model.blobUrl }));
  };


  // Handlers
  // Add/edit spot are optimistic: the modal closes and the list updates right away, the
  // upload (images, 3D model) runs in the background, and a failure restores the form.
  const handleAddSpot = (e) => {
    e.preventDefault();
    if (videoUploading || !newSpot.name || !newSpot.location_name) return;
    const payload = {
      name: newSpot.name,
      location_name: newSpot.location_name,
      latitude: parseFloat(newSpot.latitude) || 0,
      longitude: parseFloat(newSpot.longitude) || 0,
      description: newSpot.description,
      historical_background: newSpot.historical_background,
      cultural_significance: newSpot.cultural_significance,
      fun_fact: newSpot.fun_fact,
      hook: newSpot.featureTypes?.includes('catch') ? newSpot.hook : '',
      feature_types: newSpot.featureTypes,
      image: newSpot.images[0] || null,
      image2: newSpot.images[1] || null,
      image3: newSpot.images[2] || null,
      model_3d: newSpot.model_3d || null,
      required_level: parseInt(newSpot.required_level) || 1,
      xp_reward: parseInt(newSpot.xp_reward) || 50,
      catch_xp_reward: parseInt(newSpot.catch_xp_reward) || 150,
      video_url: newSpot.featureTypes?.includes('qr') ? (newSpot.video_url || '') : '',
      is_featured: newSpot.is_featured,
    };
    const draft = newSpot;
    const tempId = `saving-${Date.now()}`;

    setSpots(prev => [...prev, { ...normalizeSpot({ ...payload, id: tempId }), saving: true }]);
    setIsAddSpotModalOpen(false);
    setNewSpot({ name: '', location_name: '', latitude: '', longitude: '', description: '', historical_background: '', cultural_significance: '', fun_fact: '', hook: '', featureTypes: ['qr'], images: ['', '', ''], model_3d: null, required_level: 1, xp_reward: 50, catch_xp_reward: 150, video_url: '', is_featured: false });

    qrService.createSpot(payload)
      .then(({ data }) => {
        setSpots(prev => prev.map(s => (s.id === tempId ? normalizeSpot(data) : s)));
        setNotifications(prev => [{ id: Date.now(), text: `Spot "${data.name}" created.`, time: 'Just now' }, ...prev]);
      })
      .catch((err) => {
        console.error(err);
        setSpots(prev => prev.filter(s => s.id !== tempId));
        setNewSpot(draft);
        setIsAddSpotModalOpen(true);
        showError(`"${payload.name}" could not be saved. Your details are back in the form so you can try again.`, 'Spot Not Saved', 'error');
      });
  };

  const handleEditSpotSubmit = (e) => {
    e.preventDefault();
    if (videoUploading || !editingSpot.name || !editingSpot.location) return;
    const draft = editingSpot;
    const original = spots.find(s => s.id === draft.id);
    const payload = {
      name: draft.name,
      location_name: draft.location || draft.location_name,
      latitude: draft.latitude || 0,
      longitude: draft.longitude || 0,
      description: draft.description || draft.aboutPlace || '',
      historical_background: draft.historical_background || '',
      cultural_significance: draft.cultural_significance || '',
      fun_fact: draft.fun_fact || '',
      hook: (draft.feature_types || []).includes('catch') ? (draft.hook || '') : '',
      feature_types: draft.feature_types || [],
      required_level: parseInt(draft.required_level) || 1,
      xp_reward: parseInt(draft.xp_reward) || 50,
      catch_xp_reward: parseInt(draft.catch_xp_reward) || 150,
      video_url: (draft.feature_types || []).includes('qr') ? (draft.video_url || '') : '',
      ...(draft.images?.[0]?.startsWith('data:') && { image: draft.images[0] }),
      ...(draft.images?.[1]?.startsWith('data:') && { image2: draft.images[1] }),
      ...(draft.images?.[2]?.startsWith('data:') && { image3: draft.images[2] }),
      ...(draft.model_3d?.startsWith('data:') && { model_3d: draft.model_3d }),
      is_featured: draft.is_featured || false,
    };

    const [image, image2, image3] = draft.images || [];
    setSpots(prev => prev.map(s => (s.id === draft.id
      ? { ...normalizeSpot({ ...payload, id: draft.id, image, image2, image3, model_3d: draft.model_3d }), saving: true }
      : s)));
    setIsEditSpotModalOpen(false);
    setEditingSpot(null);

    qrService.updateSpot(draft.id, payload)
      .then(({ data }) => {
        setSpots(prev => prev.map(s => (s.id === data.id ? normalizeSpot(data) : s)));
        setQrcodes(prev => prev.map(q => (q.spot_id === data.id ? { ...q, exhibitName: data.name } : q)));
      })
      .catch((err) => {
        console.error(err);
        if (original) setSpots(prev => prev.map(s => (s.id === draft.id ? original : s)));
        setEditingSpot(draft);
        setIsEditSpotModalOpen(true);
        showError(`Changes to "${draft.name}" could not be saved. Your edits are back in the form so you can try again.`, 'Spot Not Saved', 'error');
      });
  };

  const openEditSpot = (spot) => {
    if (spot?.saving) {
      showError(`"${spot.name}" is still saving. Try again in a moment.`, 'Still Saving', 'info');
      return;
    }
    setEditingSpot(spot);
    setIsEditSpotModalOpen(true);
  };

  const handleAddQr = async (e) => {
    e.preventDefault();
    if (!newQr.spot_id || !newQr.qr_code_string) return;
    try {
      const { data } = await qrService.createMarker({
        spot_id: parseInt(newQr.spot_id),
        qr_code_string: newQr.qr_code_string,
        unlock_type: newQr.unlock_type,
        bonus_creature: newQr.bonus_creature,
        is_active: newQr.is_active,
      });
      setQrcodes(prev => [...prev, normalizeMarker(data)]);
      setIsAddQrModalOpen(false);
      setNewQr({ spot_id: '', qr_code_string: '', unlock_type: 'cultural_story', bonus_creature: '', is_active: true });
    } catch (err) {
      console.error(err);
    }
  };

  const handleEditQrSubmit = async (e) => {
    e.preventDefault();
    if (!editingQr.spot_id || !editingQr.qr_code_string) return;
    try {
      const { data } = await qrService.updateMarker(editingQr.id, {
        spot_id: editingQr.spot_id,
        qr_code_string: editingQr.qr_code_string,
        unlock_type: editingQr.unlock_type,
        bonus_creature: editingQr.bonus_creature,
        is_active: editingQr.status === 'Active',
      });
      setQrcodes(prev => prev.map(q => q.id === data.id ? normalizeMarker(data) : q));
      setIsEditQrModalOpen(false);
      setEditingQr(null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteSpot = async (id) => {
    const spotToDelete = spots.find(s => s.id === id);
    if (spotToDelete?.saving) {
      showError(`"${spotToDelete.name}" is still saving. Try again in a moment.`, 'Still Saving', 'info');
      return;
    }
    if (!(await showConfirm(`"${spotToDelete?.name}" and any linked QR codes will be removed.`, { title: 'Delete spot?', tone: 'danger', confirmText: 'Delete' }))) return;
    try {
      await qrService.deleteSpot(id);
      setSpots(prev => prev.filter(s => s.id !== id));
      setQrcodes(prev => prev.filter(q => q.spot?.id !== id && q.spot_id !== id));
      setNotifications(prev => [
        { id: generateNotificationId(), text: `Spot "${spotToDelete?.name}" removed.`, time: 'Just now' },
        ...prev,
      ]);
    } catch (err) {
      console.error(err);
      showError('Failed to delete spot. Please try again.', 'Delete Failed', 'error');
    }
  };

  const handleDeleteQr = async (qr) => {
    if (!(await showConfirm(`The QR code for "${qr.exhibitName}" will be removed. This cannot be undone.`, { title: 'Delete QR code?', tone: 'danger', confirmText: 'Delete' }))) return;
    try {
      await qrService.deleteMarker(qr.id);
      setQrcodes(prev => prev.filter(q => q.id !== qr.id));
      setNotifications(prev => [
        { id: generateNotificationId(), text: `QR code for "${qr.exhibitName}" deleted.`, time: 'Just now' },
        ...prev,
      ]);
    } catch (err) {
      console.error(err);
      showError('Failed to delete QR code. Please try again.', 'Delete Failed', 'error');
    }
  };

  const toggleQrStatus = async (id) => {
    const marker = qrcodes.find(q => q.id === id);
    const nextActive = marker.status !== 'Active';
    try {
      await qrService.toggleMarker(id, nextActive);
      setQrcodes(prev => prev.map(q => q.id === id ? { ...q, status: nextActive ? 'Active' : 'Inactive' } : q));
    } catch (err) { console.error(err); }
  };

  // ─── Catch Handlers ──────────────────────────────────────────────────────────
  const handleCatchFileChange = async (e, isEditing) => {
    const model = await readModelUpload(e);
    if (!model) return;
    const update = prev => ({ ...prev, model_3d: model.dataUrl, model_3d_preview: model.blobUrl });
    if (isEditing) setEditingCatchIcon(update);
    else setNewCatchIcon(update);
  };

  const handleCatchSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: newCatchIcon.name,
        emoji: newCatchIcon.emoji || '👾',
        tagline: newCatchIcon.tagline || '',
        type_name: newCatchIcon.type_name || 'Catch Model',
        color: newCatchIcon.color || '#38BDF8',
        about: newCatchIcon.about || '',
        significance: newCatchIcon.significance || '',
        facts: newCatchIcon.facts || [],
        model_3d: newCatchIcon.model_3d || null,
      };
      
      const res = await qrService.createCatchIcon(payload);
      setCatchIcons(prev => [...prev, res.data]);
      setNotifications(prev => [
        { id: generateNotificationId(), text: `Catch Icon "${payload.name}" added.`, time: 'Just now' },
        ...prev,
      ]);
      setNewCatchIcon({ name: '', emoji: '👾', tagline: '', type_name: 'Catch Model', color: '#38BDF8', about: '', significance: '', facts: [], model_3d: '' });
      setIsAddCatchIconModalOpen(false);
    } catch (e) { console.error(e); }
  };

  const arTargetErrorText = (err) => (err.response?.data
    ? (typeof err.response.data === 'object' ? JSON.stringify(err.response.data) : String(err.response.data))
    : err.message);

  // Add/edit AR target are optimistic like spots: the card updates at once and the
  // image + 3D model upload in the background; a failure restores the form.
  const handleAddARTarget = (e) => {
    e.preventDefault();
    const payload = {
      name: newARTarget.name,
      description: newARTarget.description || '',
      building: newARTarget.building || 'S2',
      slot_number: Number(newARTarget.slot_number) || 1,
      rarity: newARTarget.rarity || 'common',
      hint: newARTarget.hint || '',
      is_object: !!newARTarget.is_object,
      image: newARTarget.image || null,
      model_3d: newARTarget.model_3d || null,
    };
    const draft = newARTarget;
    const tempId = `saving-${Date.now()}`;

    setArTargets(prev => [...prev, { ...payload, id: tempId, saving: true }]);
    setNewARTarget({ name: '', description: '', image: null, model_3d: null, model_3d_preview: null, building: 'S2', slot_number: 1, rarity: 'common', hint: '', is_object: false });
    setIsAddARTargetModalOpen(false);

    qrService.createARTarget(payload)
      .then((res) => {
        setArTargets(prev => prev.map(t => (t.id === tempId ? res.data : t)));
        setNotifications(prev => [
          { id: generateNotificationId(), text: `AR Target "${payload.name}" added to Building ${payload.building}.`, time: 'Just now' },
          ...prev,
        ]);
      })
      .catch((err) => {
        console.error(err);
        setArTargets(prev => prev.filter(t => t.id !== tempId));
        setNewARTarget(draft);
        setIsAddARTargetModalOpen(true);
        showError(`"${payload.name}" could not be saved: ${arTargetErrorText(err)}. Your details are back in the form so you can try again.`, 'AR Target Not Saved', 'error');
      });
  };

  const handleEditARTargetImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => setEditingARTarget(prev => ({ ...prev, image: reader.result }));
    reader.readAsDataURL(file);
  };

  const handleEditARTargetModelChange = async (e) => {
    const model = await readModelUpload(e);
    if (!model) return;
    setEditingARTarget(prev => ({ ...prev, model_3d: model.dataUrl, model_3d_preview: model.blobUrl }));
  };

  const handleEditARTargetSubmit = (e) => {
    e.preventDefault();
    if (!editingARTarget?.name) return;
    const draft = editingARTarget;
    const original = arTargets.find(t => t.id === draft.id);
    const payload = {
      name: draft.name,
      description: draft.description || '',
      building: draft.building || 'S2',
      slot_number: Number(draft.slot_number) || 1,
      rarity: draft.rarity || 'common',
      hint: draft.hint || '',
      is_object: !!draft.is_object,
      // Only send media when the admin picked a new file (data: URL); an
      // existing URL string must be omitted so the backend keeps the file.
      ...(typeof draft.image === 'string' && draft.image.startsWith('data:') && { image: draft.image }),
      ...(typeof draft.model_3d === 'string' && draft.model_3d.startsWith('data:') && { model_3d: draft.model_3d }),
    };

    setArTargets(prev => prev.map(t => (t.id === draft.id
      ? { ...t, ...payload, image: draft.image, model_3d: draft.model_3d, saving: true }
      : t)));
    setEditingARTarget(null);

    qrService.updateARTarget(draft.id, payload)
      .then((res) => {
        setArTargets(prev => prev.map(t => (t.id === res.data.id ? res.data : t)));
        setNotifications(prev => [
          { id: generateNotificationId(), text: `AR Target "${res.data.name}" updated.`, time: 'Just now' },
          ...prev,
        ]);
      })
      .catch((err) => {
        console.error(err);
        if (original) setArTargets(prev => prev.map(t => (t.id === draft.id ? original : t)));
        setEditingARTarget(draft);
        showError(`Changes to "${draft.name}" could not be saved: ${arTargetErrorText(err)}. Your edits are back in the form so you can try again.`, 'AR Target Not Saved', 'error');
      });
  };

  const arTargetIsSaving = (target) => {
    if (!target?.saving) return false;
    showError(`"${target.name}" is still saving. Try again in a moment.`, 'Still Saving', 'info');
    return true;
  };

  const handleDeleteARTarget = async (id) => {
    const target = arTargets.find(t => t.id === id);
    if (arTargetIsSaving(target)) return;
    if (!(await showConfirm(`"${target?.name}" will be removed. This cannot be undone.`, { title: 'Delete AR target?', tone: 'danger', confirmText: 'Delete' }))) return;
    try {
      await qrService.deleteARTarget(id);
      setArTargets(prev => prev.filter(t => t.id !== id));
      setSelectedARTarget(null);
      setEditingARTarget(null);
      setNotifications(prev => [
        { id: generateNotificationId(), text: `AR Target "${target?.name}" removed.`, time: 'Just now' },
        ...prev,
      ]);
    } catch (err) {
      console.error(err);
      showError('Failed to delete AR Target. Please try again.', 'Error', 'error');
    }
  };

  const handleCatchEditSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await qrService.updateCatchIcon(editingCatchIcon.id, editingCatchIcon);
      setCatchIcons(prev => prev.map(c => (c.id === editingCatchIcon.id ? res.data : c)));
      setNotifications(prev => [
        { id: generateNotificationId(), text: `Catch Icon "${editingCatchIcon.name}" updated.`, time: 'Just now' },
        ...prev,
      ]);
      setEditingCatchIcon(null);
      setIsEditCatchIconModalOpen(false);
    } catch (err) { console.error(err); }
  };

  const downloadQR = async (qrCodeString, spotName) => {
    if (!qrCodeString) return;
    try {
      const spot = spots.find(s => s.name === spotName);
      await downloadQrPoster(qrCodeString, { ...spot, name: spotName });
    } catch (err) {
      console.error(err);
      showAlert("Couldn't create the QR poster. Please try again.", { title: 'Poster failed', tone: 'danger' });
    }
  };

  const triviaFormToPayload = (form) => ({
    spot_id: parseInt(form.spot_id),
    question: form.question,
    choices: [form.choice_a, form.choice_b, form.choice_c, form.choice_d],
    correct_index: parseInt(form.correct_index),
  });

  const handleEditTriviaSubmit = async (e) => {
    e.preventDefault();
    try {
      const { data } = await qrService.updateTriviaQuestion(editingTrivia.id, triviaFormToPayload(editingTrivia));
      setTriviaQuestions(prev => prev.map(q => q.id === data.id ? data : q));
      setIsEditTriviaModalOpen(false);
      setEditingTrivia(null);
    } catch (err) { console.error(err); }
  };

  const handleDeleteTrivia = async (id) => {
    if (!(await showConfirm('This trivia question will be removed.', { title: 'Delete question?', tone: 'danger', confirmText: 'Delete' }))) return;
    try {
      await qrService.deleteTriviaQuestion(id);
      setTriviaQuestions(prev => prev.filter(q => q.id !== id));
    } catch (err) { console.error(err); }
  };

  const openEditTrivia = (q) => {
    setEditingTrivia({
      id: q.id,
      spot_id: String(spots.find(s => s.name === q.spot_name)?.id || ''),
      question: q.question,
      choice_a: q.choices[0] || '',
      choice_b: q.choices[1] || '',
      choice_c: q.choices[2] || '',
      choice_d: q.choices[3] || '',
      correct_index: String(q.correct_index),
    });
    setIsEditTriviaModalOpen(true);
  };

  // Trivia changes outside this tab (AI generation, tour guide approvals in another
  // session), so the list is reloaded whenever the Trivia tab is opened.
  const loadTriviaQuestions = () => {
    setTriviaLoadState('loading');
    return qrService.getTriviaQuestions()
      .then(({ data }) => {
        setTriviaQuestions(Array.isArray(data) ? data : (data.results || []));
        setTriviaLoadState('idle');
      })
      .catch((err) => {
        console.error(err);
        setTriviaLoadState('error');
      });
  };

  useEffect(() => {
    if (isAuthenticated && activeTab === 'trivia' && currentUser?.role !== 'tourist_guide') loadTriviaQuestions();
  }, [activeTab]);

  const handleGenerateAIQuiz = async () => {
    if (!generateQuizContentId) return;
    setIsGeneratingQuiz(true);
    try {
      const { data } = await qrService.generateAITrivia(generateQuizType, generateQuizContentId, generateQuizCount);
      showError(`Successfully generated pending quizzes. They must be reviewed before appearing on mobile.`, 'Success', 'info');
      // Refresh pending quizzes and the trivia list
      qrService.getPendingQuizzes().then(res => setPendingQuizzes(res.data || [])).catch(console.error);
      loadTriviaQuestions();
      setIsGenerateQuizModalOpen(false);
      setGenerateQuizStep(1);
    } catch (err) {
      showError('Failed to generate AI quiz. Please try again.', 'Error', 'error');
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const openReviewBatch = (group) => {
    setReviewingQuiz({
      ...group,
      questions: group.questions.map((q, i) => ({ ...q, choices: [...(q.choices || [])], number: i + 1 })),
      step: 0,
    });
    setIsReviewQuizModalOpen(true);
  };

  const closeReviewBatch = () => {
    setIsReviewQuizModalOpen(false);
    setReviewingQuiz(null);
  };

  const updateReviewQuestion = (changes) => {
    setReviewingQuiz(prev => ({
      ...prev,
      questions: prev.questions.map((q, i) => (i === prev.step ? { ...q, ...changes } : q)),
    }));
  };

  // Optimistic: move to the next question right away and save in the background,
  // so a slow server never blocks the reviewer.
  const handleSingleReviewAction = (action) => {
    if (!reviewingQuiz) return;
    const question = reviewingQuiz.questions[reviewingQuiz.step];
    if (!question) return;

    const nextStep = reviewingQuiz.step + 1;
    if (nextStep >= reviewingQuiz.questions.length) {
      closeReviewBatch();
    } else {
      setReviewingQuiz(prev => ({ ...prev, step: nextStep }));
    }
    setPendingQuizzes(prev => prev.filter(q => q.id !== question.id));

    if (action === 'reject') {
      setNotifications(prev => [{
        id: Date.now(),
        text: `Tourist Guide rejected a question for ${question.spot_name || question.icon_name}.`,
        time: 'Just now'
      }, ...prev]);
    }

    qrService.reviewQuizAction(question.id, {
      action,
      question: question.question,
      choices: question.choices,
      correct_index: Number(question.correct_index),
      explanation: question.explanation,
    }).catch((err) => {
      console.error(err);
      const { number, ...original } = question;
      setPendingQuizzes(prev => (prev.some(q => q.id === original.id) ? prev : [...prev, original]));
      showError(`Question ${number} of "${question.spot_name || question.icon_name || 'this batch'}" could not be saved. It is back in the pending list.`, 'Review Not Saved', 'error');
    });
  };

  // Catch zones for the quiz generator: map spots plus catch icons, with same-name
  // duplicates collapsed into the entry that has the most written information.
  const catchQuizOptions = useMemo(() => {
    const infoLength = (...fields) => fields.reduce((n, f) => n + String(f || '').trim().length, 0);
    const entries = [
      ...spots.filter(s => !s.saving && (s.feature_types || []).includes('catch')).map(s => ({
        value: `spot_${s.id}`,
        name: s.name,
        label: s.hook ? `${s.name} (${s.hook})` : s.name,
        info: infoLength(s.description, s.historical_background, s.cultural_significance, s.fun_fact),
      })),
      ...catchIcons.map(c => ({
        value: `icon_${c.id}`,
        name: c.name,
        label: c.tagline ? `${c.name} (${c.tagline})` : c.name,
        info: infoLength(c.about, c.significance),
      })),
    ];
    const byName = {};
    for (const e of entries) {
      const key = String(e.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const kept = byName[key];
      if (!kept || e.info > kept.info) byName[key] = e;
    }
    return Object.values(byName);
  }, [spots, catchIcons]);

  const filteredTriviaQuestions = triviaSpotFilter
    ? triviaQuestions.filter(q => (q.spot_name || q.icon_name || q.ar_target_name || 'General') === triviaSpotFilter)
    : triviaQuestions;

  const groupedTriviaQuestions = useMemo(() => {
    const groups = {};
    filteredTriviaQuestions.forEach(q => {
      const batchName = q.spot_name || q.icon_name || q.ar_target_name || 'General';
      if (!groups[batchName]) groups[batchName] = [];
      groups[batchName].push(q);
    });
    return groups;
  }, [filteredTriviaQuestions]);

  const toggleUserStatus = async (id) => {
    try {
      const { data } = await qrService.toggleUserStatus(id);
      setUsers(prev => prev.map(u => u.id === id ? { ...u, is_active: data.is_active } : u));
    } catch (err) {
      console.error(err);
    }
  };

  if (!isAuthenticated && isRestoringSession) {
    return (
      <div className="session-restore" role="status" aria-live="polite">
        <img src={lakbayLogo} alt="" className="session-restore-logo" />
        <div className="session-restore-spinner" />
        <p>{isRestoreSlow ? 'Waking up the server, this can take up to a minute...' : 'Signing you back in...'}</p>
      </div>
    );
  }

  // ── Show Landing Page with integrated Admin Login Pop-up Modal ─────────────
  if (!isAuthenticated) {
    return (
      <>
        <LandingPage
          onLogin={handleLogin}
          loginCredentials={loginCredentials}
          setLoginCredentials={setLoginCredentials}
          isLoggingIn={isLoggingIn}
          loginError={loginError}
          initialLoginOpen={!showLanding}
          onGoToAdmin={() => setShowLanding(false)}
        />

        {/* ── Error Modal (login/global) ── */}
        <ErrorModal
          visible={errorModal.visible}
          type={errorModal.type}
          title={errorModal.title}
          message={errorModal.message}
          onClose={closeErrorModal}
        />
      </>
    );
  }

  return (
    <div className="app-container">
      {/* SIDEBAR NAVIGATION */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-logo-container" style={{ background: 'transparent' }}>
            <img src={lakbayLogo} alt="LAKBAY" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <div className="brand-text">
            LAKBAY
            <span className="brand-subtitle">ZAMBOANGA</span>
          </div>
        </div>

        <nav className="sidebar-menu">
          {currentUser?.role !== 'tourist_guide' && (
            <>
              <span className="menu-section-title">Core Panels</span>
              <div 
                className={`menu-item ${activeTab === 'overview' ? 'active' : ''}`}
                onClick={() => setActiveTab('overview')}
              >
                <LayoutDashboard className="menu-icon" />
                Dashboard
              </div>
              <div 
                className={`menu-item ${activeTab === 'spots' ? 'active' : ''}`}
                onClick={() => setActiveTab('spots')}
              >
                <MapPin className="menu-icon" />
                Feature Places
              </div>
              <div 
                className={`menu-item ${activeTab === 'qrcodes' ? 'active' : ''}`}
                onClick={() => setActiveTab('qrcodes')}
              >
                <QrCode className="menu-icon" />
                QR Codes
              </div>
              <div 
                className={`menu-item ${activeTab === 'map' ? 'active' : ''}`}
                onClick={() => setActiveTab('map')}
              >
                <Map className="menu-icon" />
                Interactive Map
              </div>
              <div 
                className={`menu-item ${activeTab === 'ar' ? 'active' : ''}`}
                onClick={() => setActiveTab('ar')}
              >
                <Eye className="menu-icon" />
                AR
              </div>
              <div 
                className={`menu-item ${activeTab === 'catch' ? 'active' : ''}`}
                onClick={() => setActiveTab('catch')}
              >
                <Target className="menu-icon" />
                CATCH
              </div>
            </>
          )}



          {currentUser?.role !== 'tourist_guide' && (
            <div
              className={`menu-item ${activeTab === 'trivia' ? 'active' : ''}`}
              onClick={() => setActiveTab('trivia')}
            >
              <HelpCircle className="menu-icon" />
              Trivia Generator
            </div>
          )}

          {currentUser?.role === 'tourist_guide' && (
            <>
              <span className="menu-section-title">Validation Portal</span>
              <div
                className={`menu-item ${activeTab === 'trivia_review' ? 'active' : ''}`}
                onClick={() => setActiveTab('trivia_review')}
              >
                <Target className="menu-icon" />
                Review Quizzes
              </div>
            </>
          )}

          {currentUser?.role !== 'tourist_guide' && (
            <>
              <span className="menu-section-title">Operations</span>
              <div 
                className={`menu-item ${activeTab === 'users' ? 'active' : ''}`}
                onClick={() => setActiveTab('users')}
              >
                <UsersIcon className="menu-icon" />
                Users
              </div>
              <div 
                className={`menu-item ${activeTab === 'badges' ? 'active' : ''}`}
                onClick={() => setActiveTab('badges')}
              >
                <Award className="menu-icon" />
                Badges
              </div>
              <div 
                className={`menu-item ${activeTab === 'reports' ? 'active' : ''}`}
                onClick={() => setActiveTab('reports')}
              >
                <FileText className="menu-icon" />
                Reports
              </div>
              <div 
                className={`menu-item ${activeTab === 'promotions' ? 'active' : ''}`}
                onClick={() => setActiveTab('promotions')}
              >
                <Store className="menu-icon" />
                Promotions Queue
              </div>
              <div 
                className={`menu-item ${activeTab === 'coin_bundles' ? 'active' : ''}`}
                onClick={() => setActiveTab('coin_bundles')}
              >
                <Coins className="menu-icon" />
                Coin Bundles
              </div>
              <div 
                className={`menu-item ${activeTab === 'settings' ? 'active' : ''}`}
                onClick={() => setActiveTab('settings')}
              >
                <SettingsIcon className="menu-icon" />
                Settings
              </div>
            </>
          )}
        </nav>

      <div className="sidebar-footer">
        <button className="sidebar-logout-btn" onClick={() => setShowLogoutModal(true)}>
          <LogOut size={13} />
          Sign Out
        </button>
      </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="main-content">
        {/* HEADER */}
        <header className="main-header">
          {/* Context Search Input */}
          {activeTab === 'users' ? (
            <div className="search-bar">
              <Search size={16} className="text-secondary" />
              <input 
                type="text" 
                placeholder="Search registered users..." 
                className="search-input"
                value={userSearchQuery}
                onChange={(e) => setUserSearchQuery(e.target.value)}
              />
              {userSearchQuery && (
                <X size={16} className="text-secondary" style={{cursor: 'pointer'}} onClick={() => setUserSearchQuery('')} />
              )}
            </div>
          ) : (
            <div className="search-bar">
              <Search size={16} className="text-secondary" />
              <input 
                type="text" 
                placeholder="Search feature places..." 
                className="search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <X size={16} className="text-secondary" style={{cursor: 'pointer'}} onClick={() => setSearchQuery('')} />
              )}
            </div>
          )}

          <div className="header-actions">
            {/* Notification Bell */}
            <div style={{position: 'relative'}}>
              <button 
                className="header-btn" 
                onClick={() => setShowNotificationDropdown(!showNotificationDropdown)}
              >
                <Bell size={18} />
                {notifications.length > 0 && <span className="badge-dot"></span>}
              </button>

              {showNotificationDropdown && (
                <div className="notif-dropdown">
                  <div className="notif-dropdown-head">
                    <span>Notifications</span>
                    <span className="notif-dropdown-clear" onClick={() => setNotifications([])}>Clear all</span>
                  </div>
                  <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
                    {notifications.length === 0 ? (
                      <span style={{fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'center', padding: '12px 0'}}>No alerts</span>
                    ) : (
                      notifications.map(n => (
                        <div key={n.id} className="notif-item">
                          <span className="notif-item-text">{n.text}</span>
                          <span className="notif-item-time">{n.time}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle Button */}
            <button 
              className="header-btn" 
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <div className="header-user">
              <div className="user-avatar">
                {(currentUser?.name || currentUser?.username || currentUser?.email || 'G')
                  .charAt(0)
                  .toUpperCase()}
              </div>
              <div className="user-info">
                <span className="user-name">
                  {currentUser?.name || currentUser?.username || currentUser?.email || 'Guest User'}
                </span>
                <span className="user-role">
                  {currentUser?.is_staff ? 'Super Administrator' : 'User'}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* PAGE BODY */}
        <div className="page-body">
          <div className="page-heading">
            <div className="header-title-container">
              <h1 className="header-title">
                {activeTab === 'overview' && 'LAKBAY Dashboard'}
                {activeTab === 'spots' && 'Feature Places'}
                {activeTab === 'qrcodes' && 'QR Codes'}
                {activeTab === 'map' && 'Interactive Map'}
                {activeTab === 'ar' && 'AR Progress'}
                {activeTab === 'catch' && 'CATCH Progress'}

                {activeTab === 'trivia' && 'Trivia Questions'}
                {activeTab === 'users' && 'User Directory'}
                {activeTab === 'badges' && 'Gamification Badges'}
                {activeTab === 'reports' && 'Analytics & Reports'}
                {activeTab === 'promotions' && 'Promotions Queue'}
                {activeTab === 'coin_bundles' && 'Coin Bundles'}
                {activeTab === 'settings' && 'System Settings'}
              </h1>
              <span className="header-subtitle">
                {activeTab === 'overview' && 'Zamboanga City cultural app performance & analytics'}
                {activeTab === 'spots' && 'Manage geographic positions and historical details of Zamboanga'}
                {activeTab === 'qrcodes' && 'Manage and download system spot QR codes'}
                {activeTab === 'map' && 'Geospatial visualization and geofencing of tourist spots'}
                {activeTab === 'ar' && 'Track AR museum exhibit interactions and visits'}
                {activeTab === 'catch' && 'Monitor the capture rate of cultural icons'}

                {activeTab === 'trivia' && 'Manage the randomized question pool for each cultural spot'}
                {activeTab === 'users' && 'Manage user achievements, checks, and registration status'}
                {activeTab === 'badges' && 'Configure and inspect user achievement badges'}
                {activeTab === 'reports' && 'Export records and review monthly performance summaries'}
                {activeTab === 'promotions' && 'Review and approve submitted user promotions and 3D models'}
                {activeTab === 'coin_bundles' && 'Manage coin bundles available for purchase'}
                {activeTab === 'settings' && 'Manage your account, appearance and system variables'}
              </span>
            </div>
          </div>

          {/* TAB CONTENT: 1. DASHBOARD */}
          {activeTab === 'overview' && (
            <>
              {/* Four Stat Cards at the Top */}
              <section className="stats-grid">
                <div className="stat-card">
                  <div className="stat-info">
                    <span className="stat-label">Total Users</span>
                    <span className="stat-value gold">{stats.totalUsers}</span>
                    <span className="stat-trend trend-up">
                      <ArrowUpRight size={14} />
                      +15% active
                    </span>
                  </div>
                  <div className="stat-icon-wrapper yellow">
                    <UsersIcon size={24} />
                  </div>
                </div>

                <div className="stat-card" style={{cursor: 'pointer'}} onClick={() => setActiveTab('qrcodes')}>
                  <div className="stat-info">
                    <span className="stat-label">Total QR Scans</span>
                    <span className="stat-value gold">{stats.totalQRScans.toLocaleString()}</span>
                    <span className="stat-trend trend-up">
                      <ArrowUpRight size={14} />
                      +8.2% scans
                    </span>
                  </div>
                  <div className="stat-icon-wrapper yellow">
                    <QrCode size={24} />
                  </div>
                </div>

                <div className="stat-card" style={{cursor: 'pointer'}} onClick={() => setActiveTab('catch')}>
                  <div className="stat-info">
                    <span className="stat-label">Total Catches</span>
                    <span className="stat-value gold">{stats.totalCatches}</span>
                    <span className="stat-trend trend-up">
                      <ArrowUpRight size={14} />
                      +12 items unlocked
                    </span>
                  </div>
                  <div className="stat-icon-wrapper yellow">
                    <Sparkles size={24} />
                  </div>
                </div>

                <div className="stat-card" style={{cursor: 'pointer'}} onClick={() => setActiveTab('ar')}>
                  <div className="stat-info">
                    <span className="stat-label">Total AR Visits</span>
                    <span className="stat-value gold">{stats.totalARVisits.toLocaleString()}</span>
                    <span className="stat-trend trend-up">
                      <ArrowUpRight size={14} />
                      +21.5% experiences
                    </span>
                  </div>
                  <div className="stat-icon-wrapper yellow">
                    <Map size={24} />
                  </div>
                </div>
              </section>

              {/* Chart & Recent Activity Grid */}
              <section className="dashboard-grid">
                <div className="dashboard-col">
                {/* Bar Chart: Most Visited Feature Places */}
                <div className="content-card">
                  <div className="content-card-header">
                    <h3 className="card-title">
                      <TrendingUp className="card-title-icon" size={18} />
                      Most Visited Feature Places
                    </h3>
                  </div>

                  {/* SVG Bar Chart */}
                  <div className="chart-wrapper">
                    {/* Background Grid Lines */}
                    <div className="chart-grid-line" style={{bottom: '0%'}}></div>
                    <div className="chart-grid-line" style={{bottom: '25%'}}></div>
                    <div className="chart-grid-line" style={{bottom: '50%'}}></div>
                    <div className="chart-grid-line" style={{bottom: '75%'}}></div>
                    
                    {/* Bars based on real scan counts per spot */}
                    {(() => {
                      const chartData = spotVisitsForChart.slice(0, 7);
                      const maxVisits = Math.max(...chartData.map(s => s.visits), 1);
                      return chartData.map((spot, idx) => {
                        const pctHeight = Math.max(8, (spot.visits / maxVisits) * 100);
                        return (
                          <div key={spot.id} className={`chart-bar-item ${idx === 0 ? 'is-top' : ''}`}>
                            <div className="chart-bar" style={{height: `${pctHeight}%`}}>
                              <div className="chart-tooltip">{spot.visits.toLocaleString()} scans</div>
                            </div>
                            <span className="chart-bar-label" title={spot.name}>{spot.name.split(' ')[0]}</span>
                          </div>
                        );
                      });
                    })()}
                  </div>

                  <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)'}}>
                    <span>Visits counted via app check-ins</span>
                    <span>Solid bar marks the most visited spot</span>
                  </div>
                </div>

                {/* Leaderboard: top tourists by XP */}
                <DashboardLeaderboard />
                </div>

                {/* Recent Activity Feed */}
                <div className="content-card">
                  <div className="content-card-header">
                    <h3 className="card-title">
                      <FileText className="card-title-icon" size={18} />
                      Recent Activity Feed
                    </h3>
                  </div>

                  <div className="activity-feed">
                    {activityFeed.length === 0 ? (
                      <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '24px 0', fontSize: '13px' }}>
                        No recent activity yet. Activity will appear here as users scan QR codes.
                      </div>
                    ) : activityFeed.map(act => (
                      <div key={act.id} className="activity-item">
                        <div className={`activity-icon-wrapper ${act.type}`}>
                          {act.type === 'scan' && <QrCode size={16} />}
                          {act.type === 'catch' && <Sparkles size={16} />}
                          {act.type === 'ar' && <Map size={16} />}
                          {act.type === 'badge' && <Award size={16} />}
                        </div>
                        <div className="activity-details">
                          <span className="activity-text">{act.text}</span>
                          <span className="activity-time">{act.time}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </>
          )}

          {/* TAB CONTENT: 2. FEATURE PLACES */}
          {activeTab === 'spots' && (
            <section className="content-card" style={{gap: '24px'}}>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', flexWrap: 'wrap', gap: '16px'}}>
                <h3 className="card-title">
                  <MapPin className="card-title-icon" size={18} />
                  Zamboanga Spots Database
                </h3>
              </div>

              {/* Data Table */}
              <div className="table-wrapper">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Spot Name</th>
                      <th>Location</th>
                      <th>Req. Level</th>
                      <th>XP Reward</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSpots.filter(s => s.is_featured).length === 0 ? (
                      <tr>
                        <td colSpan="6" style={{textAlign: 'center', padding: '32px 0', color: 'var(--text-secondary)'}}>
                          No feature places match the filters or search query.
                        </td>
                      </tr>
                    ) : (
                      filteredSpots.filter(s => s.is_featured).map(spot => (
                        <tr key={spot.id}>
                          <td style={{fontWeight: 700, color: 'var(--text-title)'}}>{spot.name}</td>
                          <td>{spot.location}</td>
                          <td>
                            {spot.feature_types?.includes('qr') ? (
                              <span className="badge" style={{ backgroundColor: 'rgba(56, 189, 248, 0.15)', color: '#0284C7', border: '1px solid rgba(56, 189, 248, 0.35)', fontWeight: 700 }}>
                                LVL {spot.required_level || 1}
                              </span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>—</span>
                            )}
                          </td>
                          <td>
                            {spot.feature_types?.includes('qr') ? (
                              <span className="badge" style={{ backgroundColor: 'rgba(251, 191, 36, 0.15)', color: '#D97706', border: '1px solid rgba(251, 191, 36, 0.35)', fontWeight: 700 }}>
                                +{spot.xp_reward || 50} XP
                              </span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>—</span>
                            )}
                          </td>
                          <td>
                            {(() => {
                              const cfg = PIN_TYPE_CONFIG[(spot.feature_types && spot.feature_types[0]) || 'qr'] || PIN_TYPE_CONFIG.qr;
                              return (
                                <span className="badge" style={{ backgroundColor: spot.saving ? '#94A3B8' : cfg.color, color: '#fff' }}>
                                  {spot.saving ? 'Saving…' : spot.status}
                                </span>
                              );
                            })()}
                          </td>
                          <td>
                            <div className="action-buttons">
                              <button 
                                className="icon-action-btn"
                                title="Edit Spot"
                                onClick={() => openEditSpot(spot)}
                              >
                                <Edit size={14} />
                              </button>
                              <button 
                                className="icon-action-btn delete"
                                title="Remove Spot"
                                onClick={() => handleDeleteSpot(spot.id)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB CONTENT: 3. QR CODES */}
          {activeTab === 'qrcodes' && (
            <section className="content-card" style={{gap: '24px'}}>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', flexWrap: 'wrap', gap: '16px'}}>
                <h3 className="card-title">
                  <QrCode className="card-title-icon" size={18} />
                  QR Code Cards Grid
                </h3>
                <button 
                  className="btn btn-primary"
                  onClick={() => setIsAddQrModalOpen(true)}
                >
                  <Plus size={16} />
                  Add QR Code
                </button>
              </div>

              {/* QR Cards Grid */}
              <div className="qr-grid">
                {qrcodes.map(qr => {
                  const spotDetails = spots.find(s => s.name === qr.exhibitName);
                  return (
                    <div key={qr.id} className="qr-card">
                      <div className="qr-card-meta">
                        <div style={{display: 'flex', gap: '8px'}}>
                          {spotDetails && (
                            <span className={`badge ${spotDetails.category || 'cultural'}`}>
                              {spotDetails.category || 'cultural'}
                            </span>
                          )}
                        </div>
                        <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                          {spotDetails && (
                            <span className="qr-card-rating" title={spotDetails.ratingCount ? `${spotDetails.ratingCount} rating${spotDetails.ratingCount === 1 ? '' : 's'} from tourists` : 'No ratings yet'}>
                              <Star size={12} fill="currentColor" style={{ color: 'var(--accent-gold)', marginRight: '2px' }} />
                              {spotDetails.rating != null ? Number(spotDetails.rating).toFixed(1) : '—'}
                            </span>
                          )}
                          <button 
                            className="icon-action-btn"
                            title="Edit QR Code"
                            onClick={() => {
                              setEditingQr(qr);
                              setIsEditQrModalOpen(true);
                            }}
                          >
                            <Edit size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="qr-image-container">
                        <QRCodeCanvas value={qr.qr_code_string} />
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%', alignItems: 'center' }}>
                        <h4 className="qr-spot-name">{qr.exhibitName}</h4>
                        {spotDetails && (
                          <span className="qr-spot-location">
                            <MapPin size={11} color="var(--accent-pink)" />
                            {spotDetails.location}
                          </span>
                        )}
                        
                        <div className="qr-scan-count" style={{ marginTop: '4px' }}>
                          <TrendingUp size={14} color="var(--accent-blue)" />
                          <span>{qr.scanCount.toLocaleString()} Scans</span>
                        </div>

                        {spotDetails?.aboutPlace && (
                          <p className="qr-spot-desc" title={spotDetails.aboutPlace}>
                            {spotDetails.aboutPlace}
                          </p>
                        )}
                      </div>

                      <div className="qr-actions">
                        <button
                          className="btn btn-secondary qr-action-download"
                          onClick={() => downloadQR(qr.qr_code_string, qr.exhibitName)}
                        >
                          <Download size={12} style={{marginRight: '4px'}} />
                          Download PDF
                        </button>

                        <button
                          className={`btn ${qr.status === 'Active' ? 'btn-secondary' : 'btn-primary'} qr-action-toggle`}
                          style={{color: qr.status === 'Active' ? '#EF4444' : 'white', borderColor: qr.status === 'Active' ? 'rgba(239, 68, 68, 0.2)' : 'transparent'}}
                          onClick={() => toggleQrStatus(qr.id)}
                        >
                          <Power size={12} style={{marginRight: '4px'}} />
                          {qr.status === 'Active' ? 'Disable' : 'Enable'}
                        </button>

                        <button
                          className="icon-action-btn delete qr-action-delete"
                          title="Delete QR Code"
                          onClick={() => handleDeleteQr(qr)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}



          {/* TAB CONTENT: 7. USERS */}
          {activeTab === 'users' && (
            <section className="content-card" style={{gap: '24px'}}>
              <h3 className="card-title">
                <UsersIcon className="card-title-icon" size={18} />
                Registered LAKBAY App Users
              </h3>

              {/* Users Table */}
              <div className="table-wrapper">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Full Name</th>
                      <th>Email</th>
                      <th>Explorer Name</th>
                      <th>Character</th>
                      <th>Location</th>
                      <th>Type</th>
                      <th>XP</th>
                      <th>Joined</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan="10" style={{textAlign: 'center', padding: '32px 0', color: 'var(--text-secondary)'}}>
                          {users.length === 0 ? 'Loading users...' : 'No users match the search.'}
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map(user => (
                        <tr key={user.id}>
                          <td style={{fontWeight: 700, color: 'var(--text-title)'}}>{user.full_name}</td>
                          <td style={{color: 'var(--text-secondary)'}}>{user.email}</td>
                          <td style={{color: 'var(--text-secondary)'}}>{user.in_game_name || '—'}</td>
                          <td style={{color: 'var(--text-secondary)', textTransform: 'capitalize'}}>{user.chosen_character || '—'}</td>
                          <td style={{color: 'var(--text-secondary)'}}>{user.location || '—'}</td>
                          <td>
                            <span
                              className="badge"
                              style={{
                                textTransform: 'capitalize',
                                fontWeight: 700,
                                color: user.visitor_type === 'local' ? '#0E7C5A' : '#1A56DB',
                                background: user.visitor_type === 'local' ? 'rgba(16,185,129,0.12)' : 'rgba(26,86,219,0.12)',
                                border: `1px solid ${user.visitor_type === 'local' ? 'rgba(16,185,129,0.35)' : 'rgba(26,86,219,0.35)'}`,
                              }}
                            >
                              {user.visitor_type === 'local' ? 'Local' : 'Tourist'}
                            </span>
                          </td>
                          <td style={{textAlign: 'center', fontWeight: 600, color: 'var(--accent-gold)'}}>{user.xp}</td>
                          <td style={{color: 'var(--text-secondary)', fontSize: '12px'}}>{user.date_joined}</td>
                          <td>
                            <span className={`badge ${user.is_active ? 'active-status' : 'inactive-status'}`}>
                              {user.is_active ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td>
                            <button
                              className={`btn ${user.is_active ? 'btn-secondary' : 'btn-primary'}`}
                              style={{padding: '6px 10px', fontSize: '11px', whiteSpace: 'nowrap'}}
                              onClick={() => toggleUserStatus(user.id)}
                            >
                              {user.is_active ? 'Suspend' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB CONTENT: 8. BADGES */}
          {activeTab === 'badges' && (
            <section className="content-card" style={{gap: '24px'}}>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px'}}>
                <div>
                  <h3 className="card-title">
                    <Award className="card-title-icon" size={18} />
                    XP Milestone Badges &amp; Tiers Configuration
                  </h3>
                  <p style={{fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px'}}>
                    Configure progressive milestone ranks, badges, and taglines displayed across mobile and web.
                  </p>
                </div>
                <button 
                  className="btn btn-primary"
                  onClick={() => handleOpenAddBadgeModal()}
                >
                  <Plus size={16} />
                  Add New Milestone Badge
                </button>
              </div>

              {/* Visual Progression Summary */}
              {badges.length > 0 && (
                <div style={{
                  backgroundColor: 'var(--bg-surface, rgba(26,86,219,0.06))',
                  border: '1px solid var(--card-border)',
                  borderRadius: '16px',
                  padding: '16px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  overflowX: 'auto'
                }}>
                  <span style={{fontSize: '12px', fontWeight: 'bold', color: 'var(--accent-blue)', textTransform: 'uppercase', letterSpacing: '0.5px', whiteSpace: 'nowrap'}}>
                    Active Path:
                  </span>
                  <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'nowrap'}}>
                    {badges.map((b, idx) => (
                      <div key={b.id || idx} style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                        <div style={{
                          backgroundColor: b.color ? `${b.color}22` : 'rgba(255,255,255,0.08)',
                          border: `1px solid ${b.color || 'var(--card-border)'}`,
                          borderRadius: '20px',
                          padding: '4px 12px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          whiteSpace: 'nowrap'
                        }}>
                          <span style={{fontSize: '11px', fontWeight: 'bold', color: b.color || 'var(--text-title)'}}>
                            T{b.tier || (idx + 1)}: {b.name}
                          </span>
                          <span style={{fontSize: '10px', color: 'var(--text-muted)'}}>
                            ({b.min_xp}–{b.max_xp !== null && b.max_xp !== undefined ? `${b.max_xp}` : '∞'} XP)
                          </span>
                        </div>
                        {idx < badges.length - 1 && <span style={{color: 'var(--text-muted)', fontSize: '12px'}}>→</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="badges-grid">
                {badges.length === 0 ? (
                  <div style={{gridColumn: '1 / -1', textAlign: 'center', padding: '40px', color: 'var(--text-secondary)'}}>
                    No milestone badges created yet. Click "Add New Milestone Badge" above to create one!
                  </div>
                ) : (
                  badges.map((bd, idx) => {
                    const badgeColor = bd.color || '#1A56DB';
                    return (
                      <div key={bd.id || idx} className="badge-card" style={{position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '14px', borderLeft: `4px solid ${badgeColor}`}}>
                        <div style={{display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px'}}>
                          <div style={{display: 'flex', alignItems: 'center', gap: '14px'}}>
                            <div className="badge-icon-wrapper" style={{
                              backgroundColor: `${badgeColor}18`,
                              borderColor: `${badgeColor}55`,
                              color: badgeColor,
                              width: '54px',
                              height: '54px',
                              borderRadius: '16px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              border: '1.5px solid'
                            }}>
                              {bd.icon === 'navigation' ? <Navigation size={26} /> :
                               bd.icon === 'map' ? <Map size={26} /> :
                               bd.icon === 'shield' ? <Shield size={26} /> :
                               bd.icon === 'anchor' ? <Anchor size={26} /> :
                               bd.icon === 'crown' ? <Crown size={26} /> :
                               bd.icon === 'award' ? <Award size={26} /> :
                               <Compass size={26} />}
                            </div>

                            <div>
                              <div style={{display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px'}}>
                                <span style={{
                                  backgroundColor: `${badgeColor}22`,
                                  color: badgeColor,
                                  border: `1px solid ${badgeColor}66`,
                                  fontSize: '10px',
                                  fontWeight: 'bold',
                                  padding: '2px 8px',
                                  borderRadius: '6px',
                                  textTransform: 'uppercase',
                                  letterSpacing: '0.5px'
                                }}>
                                  Tier {bd.tier || (idx + 1)}
                                </span>
                              </div>
                              <h4 className="badge-title" style={{fontSize: '16px', fontWeight: 'bold', color: 'var(--text-title)', margin: 0}}>{bd.name}</h4>
                            </div>
                          </div>

                          <div style={{display: 'flex', gap: '6px'}}>
                            <button
                              className="btn btn-secondary"
                              style={{padding: '6px 10px', fontSize: '11px'}}
                              onClick={() => handleOpenAddBadgeModal(bd)}
                              title="Edit Milestone Badge"
                            >
                              <Edit size={14} />
                            </button>
                            <button
                              className="btn btn-secondary"
                              style={{padding: '6px 10px', fontSize: '11px', color: 'var(--accent-red, #EF4444)'}}
                              onClick={() => handleDeleteBadge(bd.id)}
                              title="Delete Milestone Badge"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        {bd.tagline && (
                          <div style={{
                            backgroundColor: 'rgba(0,0,0,0.03)',
                            border: '1px solid var(--card-border)',
                            borderRadius: '10px',
                            padding: '10px 12px',
                            fontSize: '12px',
                            fontStyle: 'italic',
                            color: 'var(--text-secondary)'
                          }}>
                            "{bd.tagline}"
                          </div>
                        )}

                        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid var(--card-border)'}}>
                          <span style={{fontSize: '12px', color: 'var(--text-secondary)'}}>XP Range</span>
                          <span style={{
                            backgroundColor: 'var(--accent-gold-soft, rgba(251,191,36,0.15))',
                            color: 'var(--accent-gold-dark, #D97706)',
                            border: '1px solid rgba(251,191,36,0.35)',
                            padding: '3px 10px',
                            borderRadius: '8px',
                            fontSize: '11px',
                            fontWeight: 'bold'
                          }}>
                            ⚡ {bd.min_xp} – {bd.max_xp !== null && bd.max_xp !== undefined ? `${bd.max_xp} XP` : '∞ (Max)'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          )}

          {/* TAB CONTENT: 9. REPORTS */}
          {activeTab === 'reports' && <ReportsPage appTheme={theme} />}

          {/* TAB CONTENT: 10. INTERACTIVE MAP */}
          {activeTab === 'map' && (
            <>
            <section className="dashboard-grid" style={{ gridTemplateColumns: isMapFullscreen ? '1fr' : '2fr 1.1fr', gap: '28px' }}>
              {/* ── Map Canvas Card ── */}
              <div className={`content-card ${isMapFullscreen ? 'fullscreen-map-card' : ''}`} style={{ minHeight: isMapFullscreen ? '100vh' : '500px' }}>
                <div className="content-card-header" style={{ borderBottom: '1px solid var(--card-border)', paddingBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                  <h3 className="card-title">
                    <Map className="card-title-icon" size={18} />
                    Zamboanga City — Feature Map {isMapFullscreen && '(Fullscreen)'}
                  </h3>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <button className="btn btn-primary" onClick={() => setIsAddSpotModalOpen(true)}>
                      <Plus size={16} />
                      Add New Spot
                    </button>

                    <button
                      className="header-btn"
                      onClick={() => setIsMapFullscreen(!isMapFullscreen)}
                      title={isMapFullscreen ? 'Exit Fullscreen' : 'View Fullscreen'}
                      style={{ padding: '6px', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid var(--card-border)', color: 'var(--text-primary)' }}
                    >
                      {isMapFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
                    </button>
                  </div>
                </div>

                {/* Map canvas */}
                <div style={{ position: 'relative', width: '100%', height: isMapFullscreen ? 'calc(100vh - 90px)' : '560px', borderRadius: isMapFullscreen ? '0' : '12px', overflow: 'hidden', border: isMapFullscreen ? 'none' : '1px solid var(--card-border)', marginTop: '16px' }}>
                  <LakbayMap
                    spots={spots}
                    catchIcons={catchIcons}
                    appTheme={theme}
                    selectedSpotId={selectedMapPinId}
                    onSelectSpot={setSelectedMapPinId}
                  />

                  {/* Floating pin detail when fullscreen */}
                  {isMapFullscreen && selectedMapPin && (
                    <div className="floating-map-details-card">
                      <div style={{ display: 'flex', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' }}>
                        {(selectedMapPin.feature_types || []).map(t => (
                          <span key={t} style={{ fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '4px', backgroundColor: PIN_TYPE_CONFIG[t]?.color, color: '#fff' }}>
                            {PIN_TYPE_CONFIG[t]?.label}
                          </span>
                        ))}
                      </div>
                      <h4 style={{ margin: '0 0 4px 0', fontSize: '15px', color: 'var(--text-title)', fontWeight: 700 }}>{selectedMapPin.name}</h4>
                      <p style={{ margin: '0 0 10px 0', fontSize: '12px', color: 'var(--text-primary)', lineHeight: '1.5' }}>{selectedMapPin.description}</p>
                      <p style={{ margin: '0 0 12px 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                        📍 {parseFloat(selectedMapPin.latitude || 0).toFixed(4)}° N, {parseFloat(selectedMapPin.longitude || 0).toFixed(4)}° E
                      </p>
                      <div style={{ display: 'flex', gap: '6px', marginTop: '12px' }}>
                        <button className="btn btn-secondary" style={{ padding: '6px 10px', flex: 1, fontSize: '11px' }}
                          onClick={() => openEditSpot(selectedMapPin)}>
                          <Edit size={12} /> Edit
                        </button>
                        <button className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: '11px', color: 'var(--accent-pink)' }}
                          onClick={async () => {
                            if (await showConfirm(`"${selectedMapPin.name}" will be removed.`, { title: 'Delete spot?', tone: 'danger', confirmText: 'Delete' })) {
                              try {
                                await qrService.deleteSpot(selectedMapPin.id);
                                setSpots(prev => prev.filter(s => s.id !== selectedMapPin.id));
                                setSelectedMapPinId(null);
                              } catch (err) { console.error(err); }
                            }
                          }}>
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  )}

                </div>

                {!isMapFullscreen && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginTop: '10px' }}>
                    <span>Click any pin to view details · {spots.length} spots registered</span>
                    <span>6.9214° N, 122.0790° E</span>
                  </div>
                )}
              </div>

              {/* ── Right Panel — Pin Detail + List ── */}
              {!isMapFullscreen && (
                <div className="content-card" style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>

                  {/* Selected Pin Detail */}
                  {selectedMapPin ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', paddingBottom: '16px', borderBottom: '1px solid var(--card-border)' }}>

                      {/* Feature type badges */}
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                        {(selectedMapPin.feature_types || []).map(t => (
                          <span key={t} style={{ fontSize: '10px', fontWeight: 800, padding: '4px 10px', borderRadius: '6px', backgroundColor: PIN_TYPE_CONFIG[t]?.color + '22', color: PIN_TYPE_CONFIG[t]?.color, border: `1px solid ${PIN_TYPE_CONFIG[t]?.color}55`, display: 'flex', alignItems: 'center', gap: '4px' }}>
                            {t === 'qr' && <QrCode size={11} />}
                            {t === 'ar' && <Eye size={11} />}
                            {t === 'catch' && <Crosshair size={11} />}
                            {PIN_TYPE_CONFIG[t]?.label}
                          </span>
                        ))}
                        {(selectedMapPin.feature_types || []).includes('qr') && (
                          <>
                            <span style={{ fontSize: '10px', fontWeight: 800, padding: '4px 10px', borderRadius: '6px', backgroundColor: 'rgba(56, 189, 248, 0.15)', color: '#0284C7', border: '1px solid rgba(56, 189, 248, 0.35)' }}>
                              🔒 UNLOCK LVL {selectedMapPin.required_level || 1}
                            </span>
                            <span style={{ fontSize: '10px', fontWeight: 800, padding: '4px 10px', borderRadius: '6px', backgroundColor: 'rgba(251, 191, 36, 0.15)', color: '#D97706', border: '1px solid rgba(251, 191, 36, 0.35)' }}>
                              ⚡ +{selectedMapPin.xp_reward || 50} XP
                            </span>
                          </>
                        )}
                      </div>

                      {/* Name */}
                      <div>
                        <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '20px', fontWeight: 700, color: 'var(--text-title)', margin: '0 0 4px 0', lineHeight: 1.2 }}>{selectedMapPin.name}</h4>
                        <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: 0, display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <MapPin size={11} color="var(--accent-pink)" />
                          {parseFloat(selectedMapPin.latitude || 0).toFixed(5)}° N, {parseFloat(selectedMapPin.longitude || 0).toFixed(5)}° E
                        </p>
                      </div>

                      {/* Description */}
                      <p style={{ fontSize: '12.5px', color: 'var(--text-primary)', lineHeight: 1.65, margin: 0 }}>
                        {selectedMapPin.description || 'No description available for this spot.'}
                      </p>

                      {/* Feature-specific info rows */}
                      <div style={{ borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--card-border)' }}>
                        {(selectedMapPin.feature_types || []).includes('qr') && (
                          <div style={{ padding: '10px 12px', borderBottom: (selectedMapPin.feature_types || []).length > 1 ? '1px solid var(--card-border)' : 'none', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                            <QrCode size={16} color={PIN_TYPE_CONFIG.qr.color} style={{ flexShrink: 0, marginTop: '1px' }} />
                            <div>
                              <p style={{ margin: 0, fontSize: '11px', fontWeight: 700, color: PIN_TYPE_CONFIG.qr.color }}>QR Scan Spot</p>
                              <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>Tourists scan the QR code at this location to unlock cultural stories and earn XP.</p>
                            </div>
                          </div>
                        )}
                        {(selectedMapPin.feature_types || []).includes('ar') && (
                          <div style={{ padding: '10px 12px', borderBottom: (selectedMapPin.feature_types || []).filter(t => t !== 'ar').length > 0 ? '1px solid var(--card-border)' : 'none', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                            <Eye size={16} color={PIN_TYPE_CONFIG.ar.color} style={{ flexShrink: 0, marginTop: '1px' }} />
                            <div>
                              <p style={{ margin: 0, fontSize: '11px', fontWeight: 700, color: PIN_TYPE_CONFIG.ar.color }}>AR Exhibit Zone</p>
                              <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>Point the camera at artifacts here to trigger AR overlays with historical and cultural information.</p>
                            </div>
                          </div>
                        )}
                        {(selectedMapPin.feature_types || []).includes('catch') && (
                          <div style={{ padding: '10px 12px', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                            <Crosshair size={16} color={PIN_TYPE_CONFIG.catch.color} style={{ flexShrink: 0, marginTop: '1px' }} />
                            <div>
                              <p style={{ margin: 0, fontSize: '11px', fontWeight: 700, color: PIN_TYPE_CONFIG.catch.color }}>Creature Catch Zone</p>
                              <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>A mythical creature or cultural symbol can be encountered and captured in this area.</p>
                              {selectedMapPin.model_3d && (
                                <div style={{ marginTop: '10px', width: '100%', height: '180px', background: 'radial-gradient(circle at center, #2A3B5C 0%, #0F172A 100%)', borderRadius: '8px', overflow: 'hidden' }}>
                                  <model-viewer
                                    src={qrService.getMediaUrl(selectedMapPin.model_3d)}
                                    auto-rotate camera-controls
                                    bounds="tight"
                                    style={{ width: '100%', height: '100%' }}
                                    exposure="1"
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          className="btn btn-primary"
                          style={{ flex: 1, padding: '8px 10px', fontSize: '12px' }}
                          onClick={() => showAlert(`Geofencing triggered at ${selectedMapPin.name}. Notifying nearby app users...`, { title: 'Geofence triggered', tone: 'success' })}
                        >
                          Trigger Geofence
                        </button>
                        <button
                          className="btn btn-secondary"
                          style={{ padding: '8px 10px', fontSize: '12px' }}
                          title="Edit Spot"
                          onClick={() => openEditSpot(selectedMapPin)}
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          className="btn btn-secondary"
                          style={{ padding: '8px 10px', fontSize: '12px' }}
                          title="Remove Spot"
                          onClick={async () => {
                            if (await showConfirm(`"${selectedMapPin.name}" will be removed from the map.`, { title: 'Remove spot?', tone: 'danger', confirmText: 'Remove' })) {
                              try {
                                await qrService.deleteSpot(selectedMapPin.id);
                                setSpots(prev => prev.filter(p => p.id !== selectedMapPin.id));
                                setSelectedMapPinId(null);
                                setNotifications(prev => [{ id: Date.now(), text: `Spot "${selectedMapPin.name}" deleted.`, time: 'Just now' }, ...prev]);
                              } catch (err) { console.error(err); }
                            }
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '28px 0', borderBottom: '1px solid var(--card-border)' }}>
                      <MapPin size={36} color="var(--card-border)" style={{ marginBottom: '10px' }} />
                      <p style={{ fontSize: '13px', margin: '0 0 4px 0', fontWeight: 600 }}>No spot selected</p>
                      <p style={{ fontSize: '11px', margin: 0 }}>Click any pin on the map to view its details</p>
                    </div>
                  )}

                  {/* Pin List */}
                  <div style={{ marginTop: '16px', flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>All Map Pins</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{spots.length} spots</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '280px', overflowY: 'auto' }}>
                      {spots.map(pin => {
                        const primaryType = pin.feature_types && pin.feature_types.length > 0 ? pin.feature_types[0] : 'qr';
                        const cfg = PIN_TYPE_CONFIG[primaryType] || PIN_TYPE_CONFIG.qr;
                        const isActive = pin.id === selectedMapPinId;
                        return (
                          <button
                            key={pin.id}
                            onClick={() => setSelectedMapPinId(pin.id)}
                            style={{
                              display: 'flex', alignItems: 'center', gap: '10px',
                              padding: '9px 12px', borderRadius: '10px', border: 'none', cursor: 'pointer', textAlign: 'left', width: '100%',
                              backgroundColor: isActive ? cfg.color + '18' : 'transparent',
                              outline: isActive ? `1.5px solid ${cfg.color}55` : '1px solid transparent',
                              transition: 'background 0.15s',
                            }}
                          >
                            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: cfg.color, flexShrink: 0, boxShadow: `0 0 6px ${cfg.glow}` }} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p style={{ margin: 0, fontSize: '12px', fontWeight: isActive ? 700 : 500, color: isActive ? cfg.color : 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{pin.name}</p>
                              <p style={{ margin: 0, fontSize: '10px', color: 'var(--text-muted)' }}>{(pin.feature_types || []).map(t => PIN_TYPE_CONFIG[t]?.label).join(' · ')}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </section>

            </>
          )}

          {/* TAB CONTENT: AR PROGRESS */}
          {activeTab === 'ar' && (
            <div className="tab-content fade-in">
              <div className="section-header">
                <h2>AR Museum Visits</h2>
                <div className="header-actions">
                  <button className="btn btn-secondary">
                    <Download size={16} style={{marginRight: '8px'}} />
                    Export AR Report
                  </button>
                </div>
              </div>

              {/* Stats Grid */}
              <section className="stats-grid">
                <div className="stat-card">
                  <div className="stat-info">
                    <span className="stat-label">Total AR Visits</span>
                    <span className="stat-value gold">{stats.totalARVisits.toLocaleString()}</span>
                    <span className="stat-trend trend-up">
                      <ArrowUpRight size={14} />
                      +21.5% experiences
                    </span>
                  </div>
                  <div className="stat-icon-wrapper yellow">
                    <Eye size={24} />
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-info">
                    <span className="stat-label">Avg. Engagement Time</span>
                    <span className="stat-value gold">12m 30s</span>
                    <span className="stat-trend trend-up">
                      <ArrowUpRight size={14} />
                      +2m vs last month
                    </span>
                  </div>
                  <div className="stat-icon-wrapper purple">
                    <TrendingUp size={24} />
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-info">
                    <span className="stat-label">Completion Rate</span>
                    <span className="stat-value gold">62%</span>
                    <span className="stat-trend trend-up">
                      <ArrowUpRight size={14} />
                      Finished exhibits
                    </span>
                  </div>
                  <div className="stat-icon-wrapper blue">
                    <CheckCircle size={24} />
                  </div>
                </div>
              </section>

              {/* Dashboard Grid for AR */}
              <section className="dashboard-grid" style={{marginTop: '20px'}}>
                {/* AR Targets Section */}
                <div className="content-card" style={{ gridColumn: '1 / -1' }}>
                  <div className="content-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 className="card-title">
                      <ImageIcon className="card-title-icon" size={18} />
                      MindAR Targets (Museum Art)
                    </h3>
                    <button className="btn btn-primary" onClick={() => setIsAddARTargetModalOpen(true)}>
                      <Plus size={14} /> Add Art
                    </button>
                  </div>

                  {arTargets.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
                      {['all', 'S2', 'S3', 'S4'].map(b => {
                        const count = b === 'all' ? arTargets.length : arTargets.filter(t => t.building === b).length;
                        return (
                          <button key={b} type="button" aria-pressed={arBuildingFilter === b}
                            className={`btn ${arBuildingFilter === b ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => setArBuildingFilter(b)}>
                            {b === 'all' ? 'All' : `Building ${b}`} ({count})
                          </button>
                        );
                      })}
                    </div>
                  )}
                  
                  {arTargets.length === 0 ? (
                    <div style={{ marginTop: '20px', padding: '48px 20px', textAlign: 'center', border: '2px dashed var(--card-border)', borderRadius: '12px', backgroundColor: 'var(--body-bg)' }}>
                      <ImageIcon size={36} color="var(--text-muted)" style={{ marginBottom: '12px' }} />
                      <p style={{ margin: '0 0 4px 0', fontSize: '15px', fontWeight: 600, color: 'var(--text-title)' }}>No AR paintings yet</p>
                      <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>Add a museum painting so tourists can scan it in AR.</p>
                    </div>
                  ) : shownARTargets.length === 0 ? (
                    <p style={{ margin: '24px 0 8px 0', textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary)' }}>No artworks in Building {arBuildingFilter} yet.</p>
                  ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '20px', marginTop: '20px' }}>
                    {shownARTargets.map(target => {
                      const imgSrc = typeof target.image === 'string'
                        ? qrService.getMediaUrl(target.image)
                        : (target.image ? URL.createObjectURL(target.image) : null);
                      const rarityCfg = RARITY_CONFIG[target.rarity] || RARITY_CONFIG.common;
                      const bldCfg = BUILDING_CONFIG[target.building] || BUILDING_CONFIG.S2;
                      return (
                      <div key={target.id} onClick={() => { if (!arTargetIsSaving(target)) setSelectedARTarget(target); }}
                        title="Click to view details"
                        onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 8px 20px rgba(0,0,0,0.15)'; }}
                        onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.08)'; }}
                        style={{ border: `1px solid ${rarityCfg.border}`, borderRadius: '14px', backgroundColor: 'var(--body-bg)', overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', cursor: 'pointer', transition: 'transform 0.15s ease, box-shadow 0.15s ease' }}>
                        <div style={{ position: 'relative', height: '150px', backgroundColor: 'rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                          {imgSrc ? (
                            <img src={imgSrc} alt={target.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', color: 'var(--text-muted)' }}>
                              <ImageIcon size={30} />
                              <span style={{ fontSize: '11px' }}>No image</span>
                            </div>
                          )}
                          <span style={{ position: 'absolute', top: '10px', left: '10px', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '999px', fontSize: '10px', fontWeight: 700, letterSpacing: '0.4px', textTransform: 'uppercase', color: '#fff', backgroundColor: PIN_TYPE_CONFIG.ar.color, boxShadow: '0 2px 6px rgba(0,0,0,0.25)' }}>
                            <Eye size={11} /> Slot #{target.slot_number || 1}
                          </span>
                          {target.saving && (
                            <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', backgroundColor: 'rgba(15,23,42,0.55)', color: '#fff', fontSize: '12px', fontWeight: 700, letterSpacing: '0.4px' }}>
                              <span className="spinner" style={{ width: '14px', height: '14px', border: '2px solid #fff', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                              Saving…
                            </span>
                          )}
                          <span style={{ position: 'absolute', top: '10px', right: '10px', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '999px', fontSize: '10px', fontWeight: 800, letterSpacing: '0.4px', textTransform: 'uppercase', color: rarityCfg.color, backgroundColor: 'rgba(0,0,0,0.7)', border: `1px solid ${rarityCfg.color}66`, boxShadow: '0 2px 6px rgba(0,0,0,0.25)' }}>
                            <span>{rarityCfg.icon}</span> {rarityCfg.label}
                          </span>
                        </div>
                        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                            <h4 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--text-title)' }}>{target.name}</h4>
                            {target.model_3d && (
                              <span title="Has a 3D model shown in AR" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '2px 7px', borderRadius: '999px', fontSize: '10px', fontWeight: 700, color: PIN_TYPE_CONFIG.ar.color, backgroundColor: PIN_TYPE_CONFIG.ar.color + '22' }}>
                                <Box size={10} /> 3D
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '11px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ color: bldCfg.color, backgroundColor: bldCfg.bg, border: `1px solid ${bldCfg.border}`, padding: '2px 8px', borderRadius: '6px' }}>
                              🏛️ {bldCfg.label}
                            </span>
                          </div>
                          <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.4, color: 'var(--text-secondary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {target.description || 'No description provided.'}
                          </p>
                          {target.hint ? (
                            <div style={{ padding: '6px 10px', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                              <span>💡</span>
                              <span style={{ fontStyle: 'italic', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{target.hint}</span>
                            </div>
                          ) : null}
                          <div style={{ marginTop: 'auto', paddingTop: '10px', borderTop: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                            <button type="button" onClick={(e) => { e.stopPropagation(); if (!arTargetIsSaving(target)) setEditingARTarget(target); }}
                              className="btn btn-secondary" style={{ flex: 1, padding: '5px 8px', fontSize: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                              <Edit size={12} /> Edit
                            </button>
                            <button type="button" onClick={(e) => { e.stopPropagation(); handleDeleteARTarget(target.id); }}
                              className="btn btn-secondary" style={{ flex: 1, padding: '5px 8px', fontSize: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', color: 'var(--danger)', borderColor: 'var(--danger)' }}>
                              <Trash2 size={12} /> Delete
                            </button>
                          </div>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* TAB CONTENT: CATCH PROGRESS */}
          {activeTab === 'catch' && (
            <div className="tab-content fade-in">

              {(() => {
                const catchSpots = spots.filter(s => (s.feature_types || []).includes('catch'));
                return selectedCatchForView ? (
                /* ── Detail Preview (read-only) ── */
                <div>
                  {/* Toolbar */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
                    <button className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                      onClick={() => setSelectedCatchForView(null)}>
                      <ArrowLeft size={15} /> Back to Catch Zones
                    </button>
                    <span className="badge" style={{ marginLeft: 'auto', backgroundColor: PIN_TYPE_CONFIG.catch.color, color: '#111' }}>
                      Preview · Managed from Interactive Map
                    </span>
                  </div>

                  {/* Detail card */}
                  <div className="content-card" style={{ maxWidth: '700px', margin: '0 auto', gap: '0', padding: '0', overflow: 'hidden' }}>

                    {/* 3D Model centred */}
                    <div style={{ width: '100%', height: '360px', backgroundColor: 'var(--body-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                      {selectedCatchForView.model_3d ? (
                        <model-viewer
                          src={qrService.getMediaUrl(selectedCatchForView.model_3d)}
                          auto-rotate camera-controls
                          style={{ width: '100%', height: '100%' }}
                          exposure="1"
                        />
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                          <Target size={52} color="var(--text-muted)" />
                          <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>No 3D model uploaded</span>
                        </div>
                      )}
                    </div>

                    <div style={{ padding: '28px 32px 32px' }}>
                      {/* Name + tagline centred */}
                      <h2 style={{ textAlign: 'center', fontFamily: 'var(--font-heading)', fontSize: '28px', fontWeight: 800, color: 'var(--text-title)', marginBottom: '6px', letterSpacing: '-0.5px' }}>
                        {selectedCatchForView.name}
                      </h2>
                      <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '0' }}>
                        {selectedCatchForView.hook || 'No tagline set.'}
                      </p>
                    </div>
                  </div>
                </div>

              ) : (
                /* ── Card Grid View (read-only preview) ── */
                <>
                  <div className="section-header">
                    <h2>Catch Zones</h2>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', maxWidth: '420px', textAlign: 'right' }}>
                      A preview of catch zones added in the Interactive Map. To add or edit one, set a spot's feature type to <strong style={{ color: PIN_TYPE_CONFIG.catch.color }}>Catch Zone</strong>.
                    </span>
                  </div>

                  {catchSpots.length === 0 ? (
                    <div className="content-card" style={{ alignItems: 'center', padding: '60px 20px', textAlign: 'center', marginTop: '20px' }}>
                      <Target size={48} color="var(--text-muted)" style={{ marginBottom: '12px' }} />
                      <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>No catch zones yet. In the <strong>Interactive Map</strong>, add a spot with the <strong>Catch Zone</strong> feature type.</p>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '20px', marginTop: '20px' }}>
                      {catchSpots.map(spot => (
                        <div key={spot.id} className="content-card"
                          style={{ padding: 0, gap: 0, overflow: 'hidden', cursor: 'pointer', transition: 'transform 0.2s, box-shadow 0.2s' }}
                          onClick={() => setSelectedCatchForView(spot)}
                          onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = 'var(--shadow-md)'; }}
                          onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>

                          {/* 3D preview or colour placeholder */}
                          <div style={{ height: '190px', backgroundColor: 'var(--body-bg)', overflow: 'hidden', position: 'relative' }}>
                            {spot.model_3d ? (
                              <model-viewer
                                src={qrService.getMediaUrl(spot.model_3d)}
                                auto-rotate
                                style={{ width: '100%', height: '100%' }}
                                exposure="1"
                              />
                            ) : (
                              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                background: `linear-gradient(135deg, ${PIN_TYPE_CONFIG.catch.color}22, ${PIN_TYPE_CONFIG.catch.color}55)` }}>
                                <Target size={44} color={PIN_TYPE_CONFIG.catch.color} style={{ opacity: 0.7 }} />
                              </div>
                            )}
                          </div>

                          {/* Name + tagline */}
                          <div style={{ padding: '16px 18px 18px' }}>
                            <p style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '16px', color: 'var(--text-title)', marginBottom: '3px' }}>{spot.name}</p>
                            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0 }}>{spot.hook || 'No tagline set.'}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
                );
              })()}
            </div>
          )}

          {/* TAB CONTENT: TRIVIA QUESTIONS */}
          {activeTab === 'trivia' && (
            <section className="content-card" style={{ gap: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <h3 className="card-title">
                  <HelpCircle className="card-title-icon" size={18} />
                  Trivia Question Bank
                </h3>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <select
                    className="form-select"
                    style={{ padding: '8px 12px', fontSize: '12px', minWidth: '200px' }}
                    value={triviaSpotFilter}
                    onChange={(e) => setTriviaSpotFilter(e.target.value)}
                  >
                    <option value="">All Content ({triviaQuestions.length} questions)</option>
                    
                    <optgroup label="QR Spots">
                      {spots.map(s => {
                        const count = triviaQuestions.filter(q => q.spot_name === s.name).length;
                        return count > 0 && <option key={`spot_${s.id}`} value={s.name}>{s.name} ({count})</option>;
                      })}
                    </optgroup>

                    <optgroup label="AR Targets">
                      {arTargets.map(t => {
                        const count = triviaQuestions.filter(q => q.ar_target_name === t.name).length;
                        return count > 0 && <option key={`ar_${t.id}`} value={t.name}>{t.name} ({count})</option>;
                      })}
                    </optgroup>

                    <optgroup label="Catch Icons">
                      {catchIcons.map(c => {
                        const count = triviaQuestions.filter(q => q.icon_name === c.name).length;
                        return count > 0 && <option key={`icon_${c.id}`} value={c.name}>{c.name} ({count})</option>;
                      })}
                    </optgroup>
                  </select>
                  <button className="btn btn-primary" style={{ display: 'flex', gap: '8px', alignItems: 'center' }} onClick={() => setIsGenerateQuizModalOpen(true)}>
                    <Target size={16} />
                    Generate AI Quiz
                  </button>
                </div>
              </div>

              <div className="table-wrapper">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th style={{ width: '40%' }}>Spot / Target Batch</th>
                      <th>Total Questions</th>
                      <th style={{ width: '220px', textAlign: 'center' }}>Actions</th>
                    </tr>
                  </thead>
                  {Object.keys(groupedTriviaQuestions).length === 0 ? (
                    <tbody>
                      <tr>
                        <td colSpan="3" style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-secondary)' }}>
                          {triviaLoadState === 'loading' ? 'Loading trivia questions…'
                            : triviaLoadState === 'error' ? (
                              <span>
                                Could not load trivia questions. Your session may have expired or another account signed in on this browser.{' '}
                                <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '12px', marginLeft: '6px' }} onClick={loadTriviaQuestions}>Retry</button>
                              </span>
                            )
                            : triviaSpotFilter ? 'No questions for this spot yet. Add one!' : 'No trivia questions yet. Add some to get started.'}
                        </td>
                      </tr>
                    </tbody>
                  ) : (
                    Object.entries(groupedTriviaQuestions).map(([batchName, questions]) => (
                      <tbody key={batchName}>
                        <tr style={{ backgroundColor: expandedBatch === batchName ? 'var(--bg-secondary)' : 'transparent' }}>
                          <td style={{ fontWeight: 600, color: 'var(--text-title)' }}>
                            {batchName}
                          </td>
                          <td>
                            <span className="badge" style={{ backgroundColor: 'var(--card-border)', color: 'var(--text-primary)' }}>
                              {questions.length} questions
                            </span>
                          </td>
                          <td>
                            <button 
                              className="btn btn-secondary" 
                              style={{ fontSize: '12px', padding: '6px 12px', width: '100%', justifyContent: 'center' }} 
                              onClick={() => setExpandedBatch(expandedBatch === batchName ? null : batchName)}
                            >
                              {expandedBatch === batchName ? 'Hide Questions' : 'View Batch Questions'}
                            </button>
                          </td>
                        </tr>
                        {expandedBatch === batchName && (
                          <tr>
                            <td colSpan="3" style={{ padding: 0, borderBottom: '2px solid var(--border-color)' }}>
                              <div style={{ padding: '16px 24px', backgroundColor: 'var(--bg-card)' }}>
                                <table className="custom-table" style={{ margin: 0, background: 'var(--bg-secondary)', borderRadius: '8px', overflow: 'hidden' }}>
                                  <thead>
                                    <tr>
                                      <th>Question</th>
                                      <th style={{ width: '90px' }}>Choices</th>
                                      <th>Correct Answer</th>
                                      <th style={{ width: '80px', textAlign: 'center' }}>Status</th>
                                      <th style={{ width: '100px' }}>Actions</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {questions.map(q => (
                                      <tr key={q.id}>
                                        <td style={{ fontWeight: 500, color: 'var(--text-title)', maxWidth: '300px' }}>
                                          <span title={q.question}>
                                            {q.question.length > 80 ? q.question.slice(0, 80) + '…' : q.question}
                                          </span>
                                        </td>
                                        <td style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '12px' }}>
                                          {q.choices?.length || 0} options
                                        </td>
                                        <td style={{ color: 'var(--accent-gold)', fontWeight: 600, fontSize: '12px' }}>
                                          {['A', 'B', 'C', 'D'][q.correct_index]} — {q.choices?.[q.correct_index]?.slice(0, 40)}{q.choices?.[q.correct_index]?.length > 40 ? '…' : ''}
                                        </td>
                                        <td style={{ textAlign: 'center' }}>
                                          {(!q.status || q.status === 'pending') ? (
                                            <span className="badge" style={{ backgroundColor: 'var(--accent-gold)', color: '#fff', fontSize: '10px', padding: '4px 6px' }}>Pending</span>
                                          ) : q.status === 'approved' ? (
                                            <span className="badge" style={{ backgroundColor: '#10B981', color: '#fff', fontSize: '10px', padding: '4px 6px' }}>Approved</span>
                                          ) : (
                                            <span className="badge" style={{ backgroundColor: 'var(--accent-pink)', color: '#fff', fontSize: '10px', padding: '4px 6px' }}>Rejected</span>
                                          )}
                                        </td>
                                        <td>
                                          <div className="action-buttons">
                                            <button className="icon-action-btn" title="Edit" onClick={() => openEditTrivia(q)}>
                                              <Edit size={14} />
                                            </button>
                                            <button className="icon-action-btn delete" title="Delete" onClick={() => handleDeleteTrivia(q.id)}>
                                              <Trash2 size={14} />
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    ))
                  )}
                </table>
              </div>

              {triviaQuestions.length > 0 && (
                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                  {spots.map(s => {
                    const count = triviaQuestions.filter(q => q.spot_name === s.name).length;
                    if (count === 0) return null;
                    const color = count >= 10 ? '#10B981' : count >= 5 ? 'var(--accent-gold)' : 'var(--accent-pink)';
                    return (
                      <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '8px', border: `1px solid ${color}44`, backgroundColor: `${color}11` }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: color, flexShrink: 0 }} />
                        <span style={{ fontSize: '12px', color: 'var(--text-primary)', fontWeight: 500 }}>{s.name}</span>
                        <span style={{ fontSize: '11px', color, fontWeight: 700 }}>{count}q</span>
                      </div>
                    );
                  })}
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', alignSelf: 'center', marginLeft: 'auto' }}>
                    Green = 10+ questions · Gold = 5–9 · Pink = &lt;5
                  </div>
                </div>
              )}
            </section>
          )}

          {/* TAB CONTENT: TRIVIA REVIEW (TOURIST GUIDE ONLY) */}
          {activeTab === 'trivia_review' && currentUser?.role === 'tourist_guide' && (
            <section className="content-card" style={{ gap: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 className="card-title">
                  <Target className="card-title-icon" size={18} />
                  Pending Quiz Reviews
                </h3>
                <span className="badge" style={{ backgroundColor: 'var(--accent-pink)', color: '#fff' }}>
                  {pendingQuizzes.length} Questions Pending
                </span>
              </div>

              <div className="table-wrapper">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th style={{ width: '120px' }}>Type</th>
                      <th>Content Target</th>
                      <th>Questions in Batch</th>
                      <th>Generated By</th>
                      <th style={{ width: '100px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const grouped = pendingQuizzes.reduce((acc, q) => {
                        const targetName = q.spot_name || q.icon_name || 'Unknown';
                        if (!acc[targetName]) acc[targetName] = { type: q.spot_name ? 'QR / AR Spot' : 'Catch Icon', questions: [], targetName, generated_by_name: q.generated_by_name };
                        acc[targetName].questions.push(q);
                        return acc;
                      }, {});
                      const groups = Object.values(grouped);
                      
                      if (groups.length === 0) {
                        return (
                          <tr>
                            <td colSpan="5" style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-secondary)' }}>
                              No pending quizzes to review!
                            </td>
                          </tr>
                        );
                      }

                      return groups.map((g, idx) => (
                        <tr key={idx}>
                          <td>
                            <span className="badge" style={{ fontSize: '10px', backgroundColor: g.type === 'QR / AR Spot' ? 'var(--accent-gold)' : '#38BDF8', color: '#111' }}>
                              {g.type}
                            </span>
                          </td>
                          <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            {g.targetName}
                          </td>
                          <td style={{ color: 'var(--text-title)' }}>
                            {g.questions.length} Questions
                          </td>
                          <td style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>
                            {g.generated_by_name || 'System'}
                          </td>
                          <td>
                            <button className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '12px' }} onClick={() => openReviewBatch(g)}>
                              Review Batch
                            </button>
                          </td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {activeTab === 'promotions' && (
            <PromotionModeration />
          )}

          {activeTab === 'settings' && (
            <AdminSettings
              currentUser={currentUser}
              onUserUpdated={setCurrentUser}
              theme={theme}
              onThemeChange={setTheme}
              onLogout={handleLogout}
            />
          )}
          
          {activeTab === 'coin_bundles' && (
            <CoinBundleManagement />
          )}
        </div>
      </main>

      {/* MODAL: VIEW AR TARGET */}
      {selectedARTarget && (() => {
        const viewSrc = typeof selectedARTarget.image === 'string'
          ? qrService.getMediaUrl(selectedARTarget.image)
          : (selectedARTarget.image ? URL.createObjectURL(selectedARTarget.image) : null);
        const selRarityCfg = RARITY_CONFIG[selectedARTarget.rarity] || RARITY_CONFIG.common;
        const selBldCfg = BUILDING_CONFIG[selectedARTarget.building] || BUILDING_CONFIG.S2;
        return (
        <div className="modal-overlay" onClick={() => setSelectedARTarget(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '1000px', width: '95vw', minHeight: '600px' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h3 className="modal-title">{selectedARTarget.name}</h3>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', color: selRarityCfg.color, backgroundColor: selRarityCfg.bg, border: `1px solid ${selRarityCfg.border}` }}>
                  <span>{selRarityCfg.icon}</span> {selRarityCfg.label}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                  Slot #{selectedARTarget.slot_number || 1} / 10
                </span>
              </div>
              <button className="close-btn" onClick={() => setSelectedARTarget(null)}><X size={20}/></button>
            </div>
            <div className="modal-body" style={{ flexDirection: 'row', padding: 0, gap: 0, maxHeight: '80vh', flex: '1' }}>
              
              {/* Left Side: Image */}
              <div style={{ flex: '1.2', padding: '26px 32px', borderRight: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column' }}>
                <div style={{ position: 'relative', width: '100%', flex: '1', minHeight: '450px', borderRadius: '12px', overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {viewSrc ? (
                    <img src={viewSrc} alt={selectedARTarget.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', color: 'var(--text-muted)' }}>
                      <ImageIcon size={36} />
                      <span style={{ fontSize: '12px' }}>No image</span>
                    </div>
                  )}
                  <span style={{ position: 'absolute', top: '12px', left: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '999px', fontSize: '10px', fontWeight: 700, letterSpacing: '0.4px', textTransform: 'uppercase', color: '#fff', backgroundColor: PIN_TYPE_CONFIG.ar.color, boxShadow: '0 2px 6px rgba(0,0,0,0.25)' }}>
                    <Eye size={11} /> AR Target
                  </span>
                </div>
              </div>

              {/* Right Side: Details and Footer */}
              <div style={{ flex: '1', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                {/* Scrollable details */}
                <div style={{ flex: '1', overflowY: 'auto', padding: '26px 32px 10px 32px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Museum Building</label>
                    <p style={{ margin: '4px 0 0 0', fontSize: '14px', fontWeight: 700, color: selBldCfg.color }}>
                      🏛️ {selBldCfg.full}
                    </p>
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">3D Model <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(shown over the art in AR)</span></label>
                    {selectedARTarget.model_3d ? (
                      <div style={{ width: '100%', height: '200px', borderRadius: '12px', overflow: 'hidden', backgroundColor: 'var(--body-bg)', marginTop: '8px' }}>
                        <model-viewer src={qrService.getMediaUrl(selectedARTarget.model_3d)} auto-rotate camera-controls exposure="1" style={{ width: '100%', height: '100%', backgroundColor: 'transparent' }}></model-viewer>
                      </div>
                    ) : (
                      <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>No 3D model uploaded — only the info card shows in AR.</p>
                    )}
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Tourist Location Hint</label>
                    <div style={{ marginTop: '4px', padding: '10px 14px', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', fontSize: '13px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '16px' }}>💡</span>
                      <span style={{ fontStyle: 'italic' }}>{selectedARTarget.hint || 'No hint provided. Tourists will rely purely on AR scanning without clues.'}</span>
                    </div>
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Description</label>
                    <p style={{ margin: '4px 0 0 0', fontSize: '13px', lineHeight: 1.6, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
                      {selectedARTarget.description || 'No description provided.'}
                    </p>
                  </div>
                  {selectedARTarget.created_at && (
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Added</label>
                      <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                        {new Date(selectedARTarget.created_at).toLocaleString()}
                      </p>
                    </div>
                  )}
                </div>

                {/* Fixed footer on the right side */}
                <div className="modal-footer" style={{ justifyContent: 'space-between', padding: '16px 32px 26px 32px', borderTop: '1px solid var(--border-color)', marginTop: 'auto' }}>
                  <button type="button" className="btn btn-secondary" style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
                    onClick={() => handleDeleteARTarget(selectedARTarget.id)}>
                    <Trash2 size={14} style={{ marginRight: '6px' }} /> Delete
                  </button>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button type="button" className="btn btn-secondary" onClick={() => setSelectedARTarget(null)}>Close</button>
                    <button type="button" className="btn btn-primary"
                      onClick={() => { setEditingARTarget(selectedARTarget); setSelectedARTarget(null); }}>
                      <Edit size={14} style={{ marginRight: '6px' }} /> Edit
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* MODAL: ADD AR TARGET */}
      {isAddARTargetModalOpen && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth: '1050px', width: '95vw', minHeight: '620px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Add AR Painting & 3D Model</h3>
              <button className="close-btn" onClick={() => setIsAddARTargetModalOpen(false)}><X size={20}/></button>
            </div>
            <form onSubmit={handleAddARTarget} style={{ display: 'flex', flex: '1', overflow: 'hidden' }}>
              <div className="modal-body" style={{ flexDirection: 'row', padding: 0, gap: 0, maxHeight: '82vh', flex: '1' }}>
                
                {/* Left Side: Target Image */}
                <div style={{ flex: '1.1', padding: '24px 28px', borderRight: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column' }}>
                  <label className="form-label" style={{ marginBottom: '8px' }}>Target Image <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(For AR Camera Recognition)</span></label>
                  <label style={{
                    position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    flex: '1', minHeight: '400px', border: newARTarget.image ? '2px solid var(--accent-color)' : '2px dashed var(--card-border)', borderRadius: '12px',
                    backgroundColor: 'rgba(0,0,0,0.1)', cursor: 'pointer', overflow: 'hidden'
                  }}>
                    <input type="file" accept="image/*" style={{ opacity: 0, position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', cursor: 'pointer', zIndex: 10 }}
                      onChange={handleARTargetImageChange} required={!newARTarget.image} />
                    {newARTarget.image ? (
                      <>
                        <img src={typeof newARTarget.image === 'string' ? newARTarget.image : URL.createObjectURL(newARTarget.image)} style={{ width: '100%', height: '100%', objectFit: 'contain', position: 'absolute', top: 0, left: 0 }} alt="" />
                        <span style={{ position: 'relative', zIndex: 5, color: '#fff', fontSize: '14px', fontWeight: 'bold', textShadow: '0 1px 4px rgba(0,0,0,0.8)', backgroundColor: 'rgba(0,0,0,0.5)', padding: '6px 12px', borderRadius: '20px' }}>Change Image</span>
                      </>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: '13px', textAlign: 'center', padding: '0 10px' }}>
                        Drag and drop target image here<br/>or click to browse
                      </span>
                    )}
                  </label>
                </div>

                {/* Right Side: Details and Footer */}
                <div style={{ flex: '1.3', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  {/* Scrollable details */}
                  <div style={{ flex: '1', overflowY: 'auto', padding: '24px 28px 10px 28px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Artwork / Painting Name</label>
                      <input type="text" className="form-input" required placeholder="e.g. Vinta on the Horizon"
                        value={newARTarget.name} onChange={e => setNewARTarget({...newARTarget, name: e.target.value})} />
                    </div>

                    {/* Building & Slot Row */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '12px' }}>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">Museum Building (S2, S3, S4)</label>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                          {Object.values(BUILDING_CONFIG).map(b => {
                            const isSel = (newARTarget.building || 'S2') === b.id;
                            return (
                              <button key={b.id} type="button" onClick={() => setNewARTarget({...newARTarget, building: b.id})}
                                style={{
                                  padding: '8px 4px', borderRadius: '8px',
                                  border: isSel ? `2px solid ${b.color}` : '1px solid var(--border-color)',
                                  backgroundColor: isSel ? b.bg : 'var(--bg-secondary)',
                                  color: isSel ? b.color : 'var(--text-secondary)',
                                  fontWeight: 800, fontSize: '12px', cursor: 'pointer', textAlign: 'center',
                                  transition: 'all 0.15s ease'
                                }}>
                                {b.id}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">Model Slot (1 to 10)</label>
                        <select className="form-input" value={newARTarget.slot_number || 1} onChange={e => setNewARTarget({...newARTarget, slot_number: Number(e.target.value)})}>
                          {[...Array(10)].map((_, i) => (
                            <option key={i + 1} value={i + 1}>Slot #{i + 1} {i === 0 ? '(Common)' : i === 9 ? '(Legendary)' : ''}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Rarity Selector */}
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Rarity Tier</label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                        {Object.entries(RARITY_CONFIG).map(([key, cfg]) => {
                          const isSelected = (newARTarget.rarity || 'common') === key;
                          return (
                            <button key={key} type="button" onClick={() => setNewARTarget({...newARTarget, rarity: key})}
                              style={{
                                padding: '8px 4px', borderRadius: '8px', border: isSelected ? `2px solid ${cfg.color}` : '1px solid var(--border-color)',
                                backgroundColor: isSelected ? cfg.bg : 'var(--bg-secondary)', color: isSelected ? cfg.color : 'var(--text-secondary)',
                                fontWeight: 700, fontSize: '11px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px',
                                transition: 'all 0.15s ease'
                              }}>
                              <span style={{ fontSize: '13px' }}>{cfg.icon}</span>
                              <span>{cfg.label}</span>
                              <span style={{ fontSize: '10px', fontWeight: 600, opacity: 0.8 }}>+{cfg.xp} XP</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Hint textarea */}
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Location Hint <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(Pops up in mobile AR if user cannot find art)</span></label>
                      <textarea className="form-textarea" rows={2} placeholder="e.g. Go to west side and find the art near the courtyard..."
                        value={newARTarget.hint} onChange={e => setNewARTarget({...newARTarget, hint: e.target.value})} />
                    </div>

                    <div style={{ padding: '12px 16px', border: '1px solid var(--card-border)', borderRadius: '10px', display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <input type="checkbox" id="newArIsObject" style={{ width: '18px', height: '18px', marginTop: '2px', cursor: 'pointer', accentColor: 'var(--accent-primary)' }}
                        checked={!!newARTarget.is_object} onChange={e => setNewARTarget({...newARTarget, is_object: e.target.checked})} />
                      <label htmlFor="newArIsObject" style={{ cursor: 'pointer', margin: 0, fontSize: '13px', color: 'var(--text-title)' }}>
                        <span style={{ fontWeight: 600 }}>Is a 3D object</span>
                        <span style={{ display: 'block', fontWeight: 400, color: 'var(--text-muted)', marginTop: '2px' }}>
                          For jars, plates, boats and other objects the camera cannot recognize. Upload a photo of its placard as the image; the app's clue tells tourists to scan the placard.
                        </span>
                      </label>
                    </div>

                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Description / Info to Display</label>
                      <textarea className="form-textarea" required rows={3} placeholder="Provide the cultural history and story behind this artwork..."
                        value={newARTarget.description} onChange={e => setNewARTarget({...newARTarget, description: e.target.value})} />
                    </div>

                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">3D Model <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(.glb, optional, max 15 MB)</span></label>
                      <label style={{
                        position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                        height: '180px', border: newARTarget.model_3d ? `2px solid ${PIN_TYPE_CONFIG.ar.color}` : '2px dashed var(--card-border)', borderRadius: '10px',
                        backgroundColor: 'var(--bg-secondary)', cursor: 'pointer', overflow: 'hidden', marginTop: '4px'
                      }}>
                        <input type="file" accept=".glb" style={{ opacity: 0, position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', cursor: 'pointer', zIndex: 10 }}
                          onChange={handleARTargetModelChange} />
                        {newARTarget.model_3d ? (
                          <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 5 }}>
                            <model-viewer src={newARTarget.model_3d_preview || (typeof newARTarget.model_3d === 'string' && !newARTarget.model_3d.startsWith('data:') ? qrService.getMediaUrl(newARTarget.model_3d) : null)} auto-rotate camera-controls exposure="1" style={{ width: '100%', height: '100%', backgroundColor: 'transparent' }}></model-viewer>
                            <div style={{ position: 'absolute', bottom: '8px', left: 0, width: '100%', textAlign: 'center' }}>
                              <span style={{ backgroundColor: 'rgba(0,0,0,0.6)', padding: '3px 10px', borderRadius: '12px', color: '#fff', fontSize: '11px', fontWeight: 'bold' }}>Click to Change Model</span>
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '12px', textAlign: 'center', padding: '0 10px' }}>
                            Drag and drop a .glb model here (max 15 MB)<br/>or click to browse
                          </span>
                        )}
                      </label>
                    </div>
                  </div>
                  <div className="modal-footer" style={{ borderTop: '1px solid var(--card-border)', padding: '14px 28px' }}>
                    <button type="button" className="btn btn-secondary" onClick={() => setIsAddARTargetModalOpen(false)}>Cancel</button>
                    <button type="submit" className="btn btn-primary">Save Target</button>
                  </div>
                </div>

              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT AR TARGET */}
      {editingARTarget && (() => {
        const editImgSrc = typeof editingARTarget.image === 'string'
          ? (editingARTarget.image.startsWith('data:') ? editingARTarget.image : qrService.getMediaUrl(editingARTarget.image))
          : (editingARTarget.image ? URL.createObjectURL(editingARTarget.image) : null);
        const editModelSrc = editingARTarget.model_3d_preview || (
          typeof editingARTarget.model_3d === 'string'
            ? (editingARTarget.model_3d.startsWith('data:') ? null : qrService.getMediaUrl(editingARTarget.model_3d))
            : null
        );
        return (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth: '1050px', width: '95vw', minHeight: '620px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Edit AR Art & 3D Model</h3>
              <button className="close-btn" onClick={() => setEditingARTarget(null)}><X size={20}/></button>
            </div>
            <form onSubmit={handleEditARTargetSubmit} style={{ display: 'flex', flex: '1', overflow: 'hidden' }}>
              <div className="modal-body" style={{ flexDirection: 'row', padding: 0, gap: 0, maxHeight: '82vh', flex: '1' }}>
                
                {/* Left Side: Target Image */}
                <div style={{ flex: '1.1', padding: '24px 28px', borderRight: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column' }}>
                  <label className="form-label" style={{ marginBottom: '8px' }}>Target Image <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(click to replace)</span></label>
                  <label style={{
                    position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    flex: '1', minHeight: '400px', border: editImgSrc ? '2px solid var(--accent-color)' : '2px dashed var(--card-border)', borderRadius: '12px',
                    backgroundColor: 'rgba(0,0,0,0.1)', cursor: 'pointer', overflow: 'hidden'
                  }}>
                    <input type="file" accept="image/*" style={{ opacity: 0, position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', cursor: 'pointer', zIndex: 10 }}
                      onChange={handleEditARTargetImageChange} />
                    {editImgSrc ? (
                      <>
                        <img src={editImgSrc} style={{ width: '100%', height: '100%', objectFit: 'contain', position: 'absolute', top: 0, left: 0 }} alt="" />
                        <span style={{ position: 'relative', zIndex: 5, color: '#fff', fontSize: '14px', fontWeight: 'bold', textShadow: '0 1px 4px rgba(0,0,0,0.8)', backgroundColor: 'rgba(0,0,0,0.5)', padding: '6px 12px', borderRadius: '20px' }}>Change Image</span>
                      </>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: '13px', textAlign: 'center', padding: '0 10px' }}>
                        Drag and drop target image here<br/>or click to browse
                      </span>
                    )}
                  </label>
                </div>

                {/* Right Side: Details and Footer */}
                <div style={{ flex: '1.3', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  {/* Scrollable details */}
                  <div style={{ flex: '1', overflowY: 'auto', padding: '24px 28px 10px 28px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Artwork / Painting Name</label>
                      <input type="text" className="form-input" required
                        value={editingARTarget.name} onChange={e => setEditingARTarget({...editingARTarget, name: e.target.value})} />
                    </div>

                    {/* Building & Slot Row */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '12px' }}>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">Museum Building (S2, S3, S4)</label>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                          {Object.values(BUILDING_CONFIG).map(b => {
                            const isSel = (editingARTarget.building || 'S2') === b.id;
                            return (
                              <button key={b.id} type="button" onClick={() => setEditingARTarget({...editingARTarget, building: b.id})}
                                style={{
                                  padding: '8px 4px', borderRadius: '8px',
                                  border: isSel ? `2px solid ${b.color}` : '1px solid var(--border-color)',
                                  backgroundColor: isSel ? b.bg : 'var(--bg-secondary)',
                                  color: isSel ? b.color : 'var(--text-secondary)',
                                  fontWeight: 800, fontSize: '12px', cursor: 'pointer', textAlign: 'center',
                                  transition: 'all 0.15s ease'
                                }}>
                                {b.id}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">Model Slot (1 to 10)</label>
                        <select className="form-input" value={editingARTarget.slot_number || 1} onChange={e => setEditingARTarget({...editingARTarget, slot_number: Number(e.target.value)})}>
                          {[...Array(10)].map((_, i) => (
                            <option key={i + 1} value={i + 1}>Slot #{i + 1} {i === 0 ? '(Common)' : i === 9 ? '(Legendary)' : ''}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Rarity Selector */}
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Rarity Tier</label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                        {Object.entries(RARITY_CONFIG).map(([key, cfg]) => {
                          const isSelected = (editingARTarget.rarity || 'common') === key;
                          return (
                            <button key={key} type="button" onClick={() => setEditingARTarget({...editingARTarget, rarity: key})}
                              style={{
                                padding: '8px 4px', borderRadius: '8px', border: isSelected ? `2px solid ${cfg.color}` : '1px solid var(--border-color)',
                                backgroundColor: isSelected ? cfg.bg : 'var(--bg-secondary)', color: isSelected ? cfg.color : 'var(--text-secondary)',
                                fontWeight: 700, fontSize: '11px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px',
                                transition: 'all 0.15s ease'
                              }}>
                              <span style={{ fontSize: '13px' }}>{cfg.icon}</span>
                              <span>{cfg.label}</span>
                              <span style={{ fontSize: '10px', fontWeight: 600, opacity: 0.8 }}>+{cfg.xp} XP</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Hint textarea */}
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Location Hint <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(Pops up in mobile AR if user cannot find art)</span></label>
                      <textarea className="form-textarea" rows={2} placeholder="e.g. Go to west side and find the art near the courtyard..."
                        value={editingARTarget.hint || ''} onChange={e => setEditingARTarget({...editingARTarget, hint: e.target.value})} />
                    </div>

                    <div style={{ padding: '12px 16px', border: '1px solid var(--card-border)', borderRadius: '10px', display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <input type="checkbox" id="editArIsObject" style={{ width: '18px', height: '18px', marginTop: '2px', cursor: 'pointer', accentColor: 'var(--accent-primary)' }}
                        checked={!!editingARTarget.is_object} onChange={e => setEditingARTarget({...editingARTarget, is_object: e.target.checked})} />
                      <label htmlFor="editArIsObject" style={{ cursor: 'pointer', margin: 0, fontSize: '13px', color: 'var(--text-title)' }}>
                        <span style={{ fontWeight: 600 }}>Is a 3D object</span>
                        <span style={{ display: 'block', fontWeight: 400, color: 'var(--text-muted)', marginTop: '2px' }}>
                          For jars, plates, boats and other objects the camera cannot recognize. Upload a photo of its placard as the image; the app's clue tells tourists to scan the placard.
                        </span>
                      </label>
                    </div>

                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Description / Info to Display</label>
                      <textarea className="form-textarea" required rows={3}
                        value={editingARTarget.description} onChange={e => setEditingARTarget({...editingARTarget, description: e.target.value})} />
                    </div>

                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">3D Model <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(.glb, optional, max 15 MB)</span></label>
                      <label style={{
                        position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                        height: '180px', border: editModelSrc ? `2px solid ${PIN_TYPE_CONFIG.ar.color}` : '2px dashed var(--card-border)', borderRadius: '10px',
                        backgroundColor: 'var(--bg-secondary)', cursor: 'pointer', overflow: 'hidden', marginTop: '4px'
                      }}>
                        <input type="file" accept=".glb" style={{ opacity: 0, position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', cursor: 'pointer', zIndex: 10 }}
                          onChange={handleEditARTargetModelChange} />
                        {editModelSrc ? (
                          <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 5 }}>
                            <model-viewer src={editModelSrc} auto-rotate camera-controls exposure="1" style={{ width: '100%', height: '100%', backgroundColor: 'transparent' }}></model-viewer>
                            <div style={{ position: 'absolute', bottom: '8px', left: 0, width: '100%', textAlign: 'center' }}>
                              <span style={{ backgroundColor: 'rgba(0,0,0,0.6)', padding: '3px 10px', borderRadius: '12px', color: '#fff', fontSize: '11px', fontWeight: 'bold' }}>Click to Change Model</span>
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '12px', textAlign: 'center', padding: '0 10px' }}>
                            Drag and drop a .glb model here (max 15 MB)<br/>or click to browse
                          </span>
                        )}
                      </label>
                    </div>
                  </div>

                  {/* Fixed footer on the right side */}
                  <div className="modal-footer" style={{ justifyContent: 'space-between', padding: '14px 28px', borderTop: '1px solid var(--border-color)', marginTop: 'auto' }}>
                    <button type="button" className="btn btn-secondary" style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
                      onClick={() => handleDeleteARTarget(editingARTarget.id)}>
                      <Trash2 size={14} style={{ marginRight: '6px' }} /> Delete
                    </button>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button type="button" className="btn btn-secondary" onClick={() => setEditingARTarget(null)}>Cancel</button>
                      <button type="submit" className="btn btn-primary">Save Changes</button>
                    </div>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
        );
      })()}

      {/* MODAL: ADD CATCH ICON */}
      {isAddCatchIconModalOpen && (
        <div className="modal-overlay">
          <div className="modal-card" style={{width: '90vw', maxWidth: '1000px', maxHeight: '90vh', display: 'flex', flexDirection: 'column'}}>
            <div className="modal-header">
              <h3 className="modal-title">Add Catch Icon</h3>
              <button className="close-btn" onClick={() => setIsAddCatchIconModalOpen(false)}><X size={20}/></button>
            </div>
            <form onSubmit={handleCatchSubmit} style={{display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0}}>
              <div className="modal-body" style={{overflowY: 'auto', flex: 1, padding: '24px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px'}}>
                {/* Left Side - 3D Model Drag & Drop */}
                <div style={{display: 'flex', flexDirection: 'column'}}>
                  <label className="form-label" style={{marginBottom: '10px'}}>3D Model Preview</label>
                  <label style={{
                    position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    flex: 1, border: newCatchIcon.model_3d ? '2px solid var(--accent-color)' : '2px dashed var(--card-border)', borderRadius: '10px',
                    backgroundColor: 'var(--bg-secondary)', cursor: 'pointer', overflow: 'hidden', minHeight: '350px'
                  }}>
                    <input type="file" accept=".glb,.gltf" style={{ opacity: 0, position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', cursor: 'pointer', zIndex: 10 }}
                      onChange={(e) => handleCatchFileChange(e, false)} required={!newCatchIcon.model_3d} />
                    
                    {newCatchIcon.model_3d ? (
                      <div style={{position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 5}}>
                        <model-viewer 
                          src={newCatchIcon.model_3d_preview || (typeof newCatchIcon.model_3d === 'string' && !newCatchIcon.model_3d.startsWith('data:') ? qrService.getMediaUrl(newCatchIcon.model_3d) : null)}
                          auto-rotate 
                          camera-controls 
                          bounds="tight"
                          style={{width: '100%', height: '100%', backgroundColor: 'transparent'}}
                          exposure="1"
                        ></model-viewer>
                        <div style={{position: 'absolute', bottom: '10px', left: 0, width: '100%', textAlign: 'center'}}>
                          <span style={{ backgroundColor: 'rgba(0,0,0,0.6)', padding: '4px 10px', borderRadius: '12px', color: '#fff', fontSize: '12px', fontWeight: 'bold' }}>Change Model</span>
                        </div>
                      </div>
                    ) : (
                      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', pointerEvents: 'none'}}>
                        <Target size={32} color="var(--text-muted)" />
                        <span style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center', fontWeight: 600 }}>Drag and drop .glb file (max 15 MB)<br/>or click to upload</span>
                      </div>
                    )}
                  </label>
                </div>

                {/* Right Side - Input Fields */}
                <div style={{display: 'flex', flexDirection: 'column', gap: '24px', justifyContent: 'center'}}>
                  <div className="form-group" style={{marginBottom: 0}}>
                    <label className="form-label">Name</label>
                    <input type="text" className="form-input" value={newCatchIcon.name} onChange={e => setNewCatchIcon({...newCatchIcon, name: e.target.value})} required />
                  </div>
                  <div className="form-group" style={{marginBottom: 0}}>
                    <label className="form-label">Tagline</label>
                    <input type="text" className="form-input" value={newCatchIcon.tagline} onChange={e => setNewCatchIcon({...newCatchIcon, tagline: e.target.value})} required />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddCatchIconModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Icon</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Catch Icon Modal */}
      {isEditCatchIconModalOpen && editingCatchIcon && (
        <div className="modal-overlay">
          <div className="modal-card" style={{width: '90vw', maxWidth: '1000px', maxHeight: '90vh', display: 'flex', flexDirection: 'column'}}>
            <div className="modal-header">
              <h3 className="modal-title">Edit Catch Icon</h3>
              <button className="close-btn" onClick={() => { setIsEditCatchIconModalOpen(false); setEditingCatchIcon(null); }}><X size={20}/></button>
            </div>
            <form onSubmit={handleCatchEditSubmit} style={{display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0}}>
              <div className="modal-body" style={{overflowY: 'auto', flex: 1, padding: '24px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px'}}>
                
                {/* Left Side - 3D Model Drag & Drop */}
                <div style={{display: 'flex', flexDirection: 'column'}}>
                  <label className="form-label" style={{marginBottom: '10px'}}>3D Model Preview</label>
                  <label style={{
                    position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    flex: 1, border: editingCatchIcon.model_3d ? '2px solid var(--accent-color)' : '2px dashed var(--card-border)', borderRadius: '10px',
                    backgroundColor: 'var(--bg-secondary)', cursor: 'pointer', overflow: 'hidden', minHeight: '350px'
                  }}>
                    <input type="file" accept=".glb,.gltf" style={{ opacity: 0, position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', cursor: 'pointer', zIndex: 10 }}
                      onChange={(e) => handleCatchFileChange(e, true)} />
                    
                    {(() => {
                      const matchingSpot = spots.find(s => s.name?.toLowerCase().includes(editingCatchIcon.name.toLowerCase()) || editingCatchIcon.name.toLowerCase().includes(s.name?.toLowerCase()));
                      const activeModel = editingCatchIcon.model_3d_preview || (
                        editingCatchIcon.model_3d?.startsWith('data:') 
                          ? null 
                          : (matchingSpot?.model_3d ? qrService.getMediaUrl(matchingSpot.model_3d) : (editingCatchIcon.model_3d ? qrService.getMediaUrl(editingCatchIcon.model_3d) : null))
                      );
                      
                      return activeModel ? (
                      <div style={{position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 5}}>
                        <model-viewer 
                          src={activeModel}
                          auto-rotate 
                          camera-controls 
                          bounds="tight"
                          style={{width: '100%', height: '100%', backgroundColor: 'transparent'}}
                          exposure="1"
                        ></model-viewer>
                        <div style={{position: 'absolute', bottom: '10px', left: 0, width: '100%', textAlign: 'center'}}>
                          <span style={{ backgroundColor: 'rgba(0,0,0,0.6)', padding: '4px 10px', borderRadius: '12px', color: '#fff', fontSize: '12px', fontWeight: 'bold' }}>Change Model</span>
                        </div>
                      </div>
                    ) : (
                      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', pointerEvents: 'none'}}>
                        <Target size={32} color="var(--text-muted)" />
                        <span style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center', fontWeight: 600 }}>Drag and drop .glb file (max 15 MB)<br/>or click to upload</span>
                      </div>
                    );
                    })()}
                  </label>
                </div>

                {/* Right Side - Input Fields */}
                <div style={{display: 'flex', flexDirection: 'column', gap: '24px', justifyContent: 'center'}}>
                  <div className="form-group" style={{marginBottom: 0}}>
                    <label className="form-label">Name</label>
                    <input type="text" className="form-input" value={editingCatchIcon.name} onChange={e => setEditingCatchIcon({...editingCatchIcon, name: e.target.value})} required />
                  </div>
                  <div className="form-group" style={{marginBottom: 0}}>
                    <label className="form-label">Tagline</label>
                    <input type="text" className="form-input" value={editingCatchIcon.tagline} onChange={e => setEditingCatchIcon({...editingCatchIcon, tagline: e.target.value})} required />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => { setIsEditCatchIconModalOpen(false); setEditingCatchIcon(null); }}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALS */}
      {isAddSpotModalOpen && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ width: '90vw', maxWidth: '1200px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header">
              <h3 className="modal-title">Add New Feature Place</h3>
              <button className="close-btn" onClick={() => setIsAddSpotModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddSpot} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
              <div className="modal-body" style={{ overflowY: 'auto', flex: 1, padding: '24px' }}>
                <div style={{ marginBottom: '20px' }}>
                  <label className="form-label">Pin Location on Map</label>
                  <div style={{ width: '100%', height: '380px', borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--card-border)', position: 'relative', zIndex: 1 }}>
                    <LakbayMap
                      spots={spots}
                      catchIcons={catchIcons}
                      appTheme={theme}
                      pickedLocation={toPickedLocation(newSpot)}
                      onPickLocation={handlePickNewSpot}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <div className="form-group">
                    <label className="form-label">Spot Name</label>
                    <input type="text" className="form-input" placeholder="e.g. Paseo del Mar"
                      value={newSpot.name} onChange={(e) => setNewSpot({...newSpot, name: e.target.value})} required />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Location</label>
                    <input type="text" className="form-input" placeholder="e.g. Valderosa St, Zamboanga City"
                      value={newSpot.location_name} onChange={(e) => setNewSpot({...newSpot, location_name: e.target.value})} required />
                  </div>
                </div>

                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px'}}>
                  <div className="form-group">
                    <label className="form-label">Latitude</label>
                    <input type="number" step="any" className="form-input" placeholder="e.g. 6.9015"
                      value={newSpot.latitude} onChange={(e) => setNewSpot({...newSpot, latitude: e.target.value})} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Longitude</label>
                    <input type="number" step="any" className="form-input" placeholder="e.g. 122.0818"
                      value={newSpot.longitude} onChange={(e) => setNewSpot({...newSpot, longitude: e.target.value})} required />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea className="form-textarea" placeholder="Describe the feature place and its significance..."
                    value={newSpot.description} onChange={(e) => setNewSpot({...newSpot, description: e.target.value})} required />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <div className="form-group">
                    <label className="form-label">Historical Background</label>
                    <textarea className="form-textarea" placeholder="Historical facts and background..."
                      value={newSpot.historical_background} onChange={(e) => setNewSpot({...newSpot, historical_background: e.target.value})} />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Cultural Significance</label>
                    <textarea className="form-textarea" placeholder="Why it matters culturally..."
                      value={newSpot.cultural_significance} onChange={(e) => setNewSpot({...newSpot, cultural_significance: e.target.value})} />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Fun Fact</label>
                  <textarea className="form-textarea" placeholder="Did you know..."
                    value={newSpot.fun_fact} onChange={(e) => setNewSpot({...newSpot, fun_fact: e.target.value})} />
                </div>
                
                <div className="form-group">
                  <label className="form-label">Destination Images (Upload Files) <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(minimum 3 pictures)</span></label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                    {[0,1,2].map(idx => (
                      <label key={idx} style={{
                        position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                        height: '100px', border: newSpot.images[idx] ? '2px solid var(--accent-color)' : '2px dashed var(--card-border)', borderRadius: '10px',
                        backgroundColor: 'var(--bg-secondary)', cursor: 'pointer', overflow: 'hidden'
                      }}>
                        <input type="file" accept="image/*" style={{ opacity: 0, position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', cursor: 'pointer', zIndex: 10 }}
                          onChange={(e) => handleImageFileChange(e, idx, false)} required={!newSpot.images[idx]} />
                        {newSpot.images[idx] ? (
                          <>
                            <img src={newSpot.images[idx]} style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', top: 0, left: 0, opacity: 0.4 }} alt="" />
                            <span style={{ position: 'relative', zIndex: 5, color: '#fff', fontSize: '12px', fontWeight: 'bold', textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>Change Image</span>
                          </>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '12px', textAlign: 'center', padding: '0 10px' }}>Drag and drop<br/>or click</span>
                        )}
                      </label>
                    ))}
                  </div>
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <div className="form-group">
                    <label className="form-label">Feature Type <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(select one)</span></label>
                    <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                      {Object.entries(PIN_TYPE_CONFIG).map(([type, cfg]) => {
                        const checked = newSpot.featureTypes?.includes(type);
                        return (
                          <button type="button" key={type}
                            onClick={() => toggleNewSpotType(type)}
                            style={{
                              flex: 1, padding: '10px 8px', borderRadius: '10px', border: `2px solid ${checked ? cfg.color : 'var(--card-border)'}`,
                              backgroundColor: checked ? cfg.color + '22' : 'transparent',
                              cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px',
                              transition: 'all 0.15s',
                            }}
                          >
                            {type === 'qr' && <QrCode size={20} color={checked ? cfg.color : 'var(--text-muted)'} />}
                            {type === 'ar' && <Eye size={20} color={checked ? cfg.color : 'var(--text-muted)'} />}
                            {type === 'catch' && <Crosshair size={20} color={checked ? cfg.color : 'var(--text-muted)'} />}
                            <span style={{ fontSize: '11px', fontWeight: 700, color: checked ? cfg.color : 'var(--text-muted)' }}>{cfg.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {newSpot.featureTypes?.includes('catch') && (
                    <>
                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                      <label className="form-label" style={{ color: PIN_TYPE_CONFIG.catch.color }}>Tagline <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(shown under the creature name)</span></label>
                      <input type="text" className="form-input" maxLength={300} placeholder="e.g. Zamboanga's legendary spanner crab spirit"
                        value={newSpot.hook} onChange={(e) => setNewSpot({ ...newSpot, hook: e.target.value })} />
                    </div>
                    <div className="form-group" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gridColumn: '1 / -1' }}>
                      <label className="form-label" style={{ color: PIN_TYPE_CONFIG.catch.color }}>3D Model <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(.glb only, max 15 MB)</span></label>
                      <label style={{
                        position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                        height: '260px', marginTop: '8px',
                        border: newSpot.model_3d ? `2px solid ${PIN_TYPE_CONFIG.catch.color}` : '2px dashed var(--card-border)',
                        borderRadius: '10px', backgroundColor: 'var(--bg-secondary)', cursor: 'pointer', overflow: 'hidden'
                      }}>
                        <input type="file" accept=".glb" style={{ opacity: 0, position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', cursor: 'pointer', zIndex: 10 }}
                          onChange={(e) => handleModelFileChange(e, false)} />
                        {newSpot.model_3d ? (
                          <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 5 }}>
                            <model-viewer
                              src={newSpot.model_3d_preview || (typeof newSpot.model_3d === 'string' && !newSpot.model_3d.startsWith('data:') ? qrService.getMediaUrl(newSpot.model_3d) : null)}
                              auto-rotate
                              camera-controls
                              bounds="tight"
                              exposure="1"
                              style={{ width: '100%', height: '100%', backgroundColor: 'transparent' }}
                            ></model-viewer>
                            <div style={{ position: 'absolute', bottom: '10px', left: 0, width: '100%', textAlign: 'center' }}>
                              <span style={{ backgroundColor: 'rgba(0,0,0,0.6)', padding: '4px 12px', borderRadius: '12px', color: '#fff', fontSize: '12px', fontWeight: 'bold' }}>Click to Change Model</span>
                            </div>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', pointerEvents: 'none' }}>
                            <Target size={32} color="var(--text-muted)" />
                            <span style={{ color: 'var(--text-muted)', fontSize: '14px', fontWeight: 600, textAlign: 'center' }}>Drag and drop .glb file (max 15 MB)<br/>or click to upload</span>
                          </div>
                        )}
                      </label>
                    </div>
                    </>
                  )}

                  {newSpot.featureTypes?.includes('qr') && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', gridColumn: '1 / -1' }}>
                      <div className="form-group">
                        <label className="form-label" style={{ color: PIN_TYPE_CONFIG.qr.color }}>Unlock Level Required <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(Explorer Level for QR Scan)</span></label>
                        <input type="number" min="1" max="50" className="form-input" placeholder="e.g. 1 (Unlocked immediately) or 6"
                          value={newSpot.required_level || 1} onChange={(e) => setNewSpot({...newSpot, required_level: parseInt(e.target.value) || 1})} required={newSpot.featureTypes?.includes('qr')} />
                        <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Users must reach this Explorer Level to unlock QR scanning and view full lore for this spot.
                        </p>
                      </div>
                      <div className="form-group">
                        <label className="form-label" style={{ color: PIN_TYPE_CONFIG.qr.color }}>XP Reward <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(Awarded on QR Scan)</span></label>
                        <input type="number" min="10" step="5" className="form-input" placeholder="e.g. 50 XP"
                          value={newSpot.xp_reward || 50} onChange={(e) => setNewSpot({...newSpot, xp_reward: parseInt(e.target.value) || 50})} required={newSpot.featureTypes?.includes('qr')} />
                        <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Experience points (XP) credited to explorer profile upon first successful QR scan.
                        </p>
                      </div>
                    </div>
                  )}

                  {newSpot.featureTypes?.includes('qr') && (
                    <SpotVideoField
                      accent={PIN_TYPE_CONFIG.qr.color}
                      value={newSpot.video_url || ''}
                      onChange={(url) => setNewSpot(prev => ({ ...prev, video_url: url }))}
                      onUploadingChange={setVideoUploading}
                    />
                  )}

                  {newSpot.featureTypes?.includes('catch') && (
                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                      <label className="form-label" style={{ color: '#D97706' }}>Catch XP Reward <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(Awarded when the model is caught)</span></label>
                      <input type="number" min="10" max="500" step="5" className="form-input" placeholder="e.g. 150 XP"
                        value={newSpot.catch_xp_reward ?? 150} onChange={(e) => setNewSpot({...newSpot, catch_xp_reward: e.target.value === '' ? '' : parseInt(e.target.value)})} required />
                      <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                        Experience points (XP) credited the first time an explorer catches this place's model (10–500 XP). Catching it again gives no extra XP.
                      </p>
                    </div>
                  )}

                  <div className="form-group" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gridColumn: '1 / -1' }}>
                    <label className="form-label">Visibility Options</label>
                    <div style={{ marginTop: '8px', padding: '16px', border: '1px solid var(--card-border)', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <input type="checkbox" id="isFeatured" style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: 'var(--accent-primary)' }}
                        checked={newSpot.is_featured} onChange={(e) => setNewSpot({...newSpot, is_featured: e.target.checked})} />
                      <label htmlFor="isFeatured" style={{ cursor: 'pointer', margin: 0, fontWeight: 600, fontSize: '13px', color: 'var(--text-title)' }}>
                        Add to Featured Places
                      </label>
                    </div>
                    <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '8px' }}>
                      If checked, this spot will appear in the "Places to Experience" section on Mobile and the Featured Places sidebar.
                    </p>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddSpotModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={videoUploading}>{videoUploading ? 'Uploading video…' : 'Save Spot'}</button>
              </div>
            </form>
          </div>
        </div>
      )}



      {/* EDIT SPOT MODAL */}
      {isEditSpotModalOpen && editingSpot && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ width: '90vw', maxWidth: '1200px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header">
              <h3 className="modal-title">Edit Feature Place</h3>
              <button className="close-btn" onClick={() => {
                setIsEditSpotModalOpen(false);
                setEditingSpot(null);
              }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleEditSpotSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
              <div className="modal-body" style={{ overflowY: 'auto', flex: 1, padding: '24px' }}>
                <div style={{ marginBottom: '20px' }}>
                  <label className="form-label">Update Location on Map</label>
                  <div style={{ width: '100%', height: '380px', borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--card-border)', position: 'relative', zIndex: 1 }}>
                    <LakbayMap
                      spots={spots.filter(s => s.id !== editingSpot?.id)}
                      catchIcons={catchIcons}
                      appTheme={theme}
                      pickedLocation={toPickedLocation(editingSpot)}
                      onPickLocation={handlePickEditSpot}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <div className="form-group">
                    <label className="form-label">Spot Name</label>
                    <input type="text" className="form-input" value={editingSpot.name}
                      onChange={(e) => setEditingSpot({...editingSpot, name: e.target.value})} required />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Location</label>
                    <input type="text" className="form-input" value={editingSpot.location || editingSpot.location_name || ''}
                      onChange={(e) => setEditingSpot({...editingSpot, location_name: e.target.value, location: e.target.value})} required />
                  </div>
                </div>

                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px'}}>
                  <div className="form-group">
                    <label className="form-label">Latitude</label>
                    <input type="number" step="any" className="form-input" value={editingSpot.latitude || ''}
                      onChange={(e) => setEditingSpot({...editingSpot, latitude: e.target.value})} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Longitude</label>
                    <input type="number" step="any" className="form-input" value={editingSpot.longitude || ''}
                      onChange={(e) => setEditingSpot({...editingSpot, longitude: e.target.value})} />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea className="form-textarea" value={editingSpot.description || editingSpot.aboutPlace || ''}
                    onChange={(e) => setEditingSpot({...editingSpot, description: e.target.value, aboutPlace: e.target.value})} required />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <div className="form-group">
                    <label className="form-label">Historical Background</label>
                    <textarea className="form-textarea" value={editingSpot.historical_background || ''}
                      onChange={(e) => setEditingSpot({...editingSpot, historical_background: e.target.value})} />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Cultural Significance</label>
                    <textarea className="form-textarea" value={editingSpot.cultural_significance || ''}
                      onChange={(e) => setEditingSpot({...editingSpot, cultural_significance: e.target.value})} />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Fun Fact</label>
                  <textarea className="form-textarea" value={editingSpot.fun_fact || ''}
                    onChange={(e) => setEditingSpot({...editingSpot, fun_fact: e.target.value})} />
                </div>
                
                <div className="form-group">
                  <label className="form-label">Destination Images (Upload Files) <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(Upload new to replace)</span></label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                    {[0,1,2].map(idx => {
                      const hasImage = !!editingSpot.images?.[idx];
                      const imgSrc = hasImage ? editingSpot.images[idx] : null;
                      return (
                        <label key={idx} style={{
                          position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                          height: '100px', border: hasImage ? '2px solid var(--accent-color)' : '2px dashed var(--card-border)', borderRadius: '10px',
                          backgroundColor: 'var(--bg-secondary)', cursor: 'pointer', overflow: 'hidden'
                        }}>
                          <input type="file" accept="image/*" style={{ opacity: 0, position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', cursor: 'pointer', zIndex: 10 }}
                            onChange={(e) => handleImageFileChange(e, idx, true)} />
                          {hasImage ? (
                            <>
                              <img src={imgSrc} style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', top: 0, left: 0, opacity: 0.4 }} alt="" />
                              <span style={{ position: 'relative', zIndex: 5, color: '#fff', fontSize: '12px', fontWeight: 'bold', textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>Change</span>
                            </>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '12px', textAlign: 'center', padding: '0 10px' }}>Drag and drop<br/>or click</span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <div className="form-group">
                    <label className="form-label">Feature Type(s) <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(select at least one)</span></label>
                    <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                      {Object.entries(PIN_TYPE_CONFIG).map(([type, cfg]) => {
                        const checked = editingSpot.feature_types?.includes(type);
                        return (
                          <button type="button" key={type}
                            onClick={() => toggleEditingSpotType(type)}
                            style={{
                              flex: 1, padding: '10px 8px', borderRadius: '10px', border: `2px solid ${checked ? cfg.color : 'var(--card-border)'}`,
                              backgroundColor: checked ? cfg.color + '22' : 'transparent',
                              cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px',
                              transition: 'all 0.15s',
                            }}
                          >
                            {type === 'qr' && <QrCode size={20} color={checked ? cfg.color : 'var(--text-muted)'} />}
                            {type === 'ar' && <Eye size={20} color={checked ? cfg.color : 'var(--text-muted)'} />}
                            {type === 'catch' && <Crosshair size={20} color={checked ? cfg.color : 'var(--text-muted)'} />}
                            <span style={{ fontSize: '11px', fontWeight: 700, color: checked ? cfg.color : 'var(--text-muted)' }}>{cfg.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {editingSpot.feature_types?.includes('catch') && (
                    <>
                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                      <label className="form-label" style={{ color: PIN_TYPE_CONFIG.catch.color }}>Tagline <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(shown under the creature name)</span></label>
                      <input type="text" className="form-input" maxLength={300} placeholder="e.g. Zamboanga's legendary spanner crab spirit"
                        value={editingSpot.hook || ''} onChange={(e) => setEditingSpot({ ...editingSpot, hook: e.target.value })} />
                    </div>
                    <div className="form-group" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gridColumn: '1 / -1' }}>
                      <label className="form-label" style={{ color: PIN_TYPE_CONFIG.catch.color }}>3D Model <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(.glb only, max 15 MB)</span></label>
                      <label style={{
                        position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                        height: '260px', marginTop: '8px',
                        border: editingSpot.model_3d ? `2px solid ${PIN_TYPE_CONFIG.catch.color}` : '2px dashed var(--card-border)',
                        borderRadius: '10px', backgroundColor: 'var(--bg-secondary)', cursor: 'pointer', overflow: 'hidden'
                      }}>
                        <input type="file" accept=".glb" style={{ opacity: 0, position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', cursor: 'pointer', zIndex: 10 }}
                          onChange={(e) => handleModelFileChange(e, true)} />
                        {editingSpot.model_3d ? (
                          <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 5 }}>
                            <model-viewer
                              src={editingSpot.model_3d_preview || (typeof editingSpot.model_3d === 'string' && !editingSpot.model_3d.startsWith('data:') ? qrService.getMediaUrl(editingSpot.model_3d) : null)}
                              auto-rotate
                              camera-controls
                              bounds="tight"
                              exposure="1"
                              style={{ width: '100%', height: '100%', backgroundColor: 'transparent' }}
                            ></model-viewer>
                            <div style={{ position: 'absolute', bottom: '10px', left: 0, width: '100%', textAlign: 'center' }}>
                              <span style={{ backgroundColor: 'rgba(0,0,0,0.6)', padding: '4px 12px', borderRadius: '12px', color: '#fff', fontSize: '12px', fontWeight: 'bold' }}>Click to Change Model</span>
                            </div>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', pointerEvents: 'none' }}>
                            <Target size={32} color="var(--text-muted)" />
                            <span style={{ color: 'var(--text-muted)', fontSize: '14px', fontWeight: 600, textAlign: 'center' }}>Drag and drop .glb file (max 15 MB)<br/>or click to change</span>
                          </div>
                        )}
                      </label>
                    </div>
                    </>
                  )}

                  {editingSpot.feature_types?.includes('qr') && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', gridColumn: '1 / -1' }}>
                      <div className="form-group">
                        <label className="form-label" style={{ color: PIN_TYPE_CONFIG.qr.color }}>Unlock Level Required <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(Explorer Level for QR Scan)</span></label>
                        <input type="number" min="1" max="50" className="form-input" placeholder="e.g. 1 or 6"
                          value={editingSpot.required_level || 1} onChange={(e) => setEditingSpot({...editingSpot, required_level: parseInt(e.target.value) || 1})} required={editingSpot.feature_types?.includes('qr')} />
                        <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Users must reach this Explorer Level to unlock QR scanning and view full lore for this spot.
                        </p>
                      </div>
                      <div className="form-group">
                        <label className="form-label" style={{ color: PIN_TYPE_CONFIG.qr.color }}>XP Reward <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(Awarded on QR Scan)</span></label>
                        <input type="number" min="10" step="5" className="form-input" placeholder="e.g. 50 XP"
                          value={editingSpot.xp_reward || 50} onChange={(e) => setEditingSpot({...editingSpot, xp_reward: parseInt(e.target.value) || 50})} required={editingSpot.feature_types?.includes('qr')} />
                        <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Experience points (XP) credited to explorer profile upon first successful QR scan.
                        </p>
                      </div>
                    </div>
                  )}

                  {editingSpot.feature_types?.includes('qr') && (
                    <SpotVideoField
                      accent={PIN_TYPE_CONFIG.qr.color}
                      value={editingSpot.video_url || ''}
                      onChange={(url) => setEditingSpot(prev => ({ ...prev, video_url: url }))}
                      onUploadingChange={setVideoUploading}
                    />
                  )}

                  {editingSpot.feature_types?.includes('catch') && (
                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                      <label className="form-label" style={{ color: '#D97706' }}>Catch XP Reward <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(Awarded when the model is caught)</span></label>
                      <input type="number" min="10" max="500" step="5" className="form-input" placeholder="e.g. 150 XP"
                        value={editingSpot.catch_xp_reward ?? 150} onChange={(e) => setEditingSpot({...editingSpot, catch_xp_reward: e.target.value === '' ? '' : parseInt(e.target.value)})} required />
                      <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                        Experience points (XP) credited the first time an explorer catches this place's model (10–500 XP). Catching it again gives no extra XP.
                      </p>
                    </div>
                  )}

                  <div className="form-group" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gridColumn: '1 / -1' }}>
                    <label className="form-label">Visibility Options</label>
                    <div style={{ marginTop: '8px', padding: '16px', border: '1px solid var(--card-border)', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <input type="checkbox" id="editIsFeatured" style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: 'var(--accent-primary)' }}
                        checked={editingSpot.is_featured} onChange={(e) => setEditingSpot({...editingSpot, is_featured: e.target.checked})} />
                      <label htmlFor="editIsFeatured" style={{ cursor: 'pointer', margin: 0, fontWeight: 600, fontSize: '13px', color: 'var(--text-title)' }}>
                        Add to Featured Places
                      </label>
                    </div>
                    <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '8px' }}>
                      If checked, this spot will appear in the "Places to Experience" section on Mobile and the Featured Places sidebar.
                    </p>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary"
                  onClick={() => { setIsEditSpotModalOpen(false); setEditingSpot(null); }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={videoUploading}>{videoUploading ? 'Uploading video…' : 'Save Changes'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD QR MODAL --- */}
      {isAddQrModalOpen && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title"><Plus size={18} style={{marginRight: '8px'}} /> Add New QR Marker</h3>
              <button className="icon-action-btn" onClick={() => setIsAddQrModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddQr}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Cultural Spot</label>
                  <select className="form-select" value={newQr.spot_id}
                    onChange={(e) => setNewQr({...newQr, spot_id: e.target.value})} required>
                    <option value="">— Select a spot —</option>
                    {spots.filter(s => !s.saving && (s.feature_types?.includes('qr') || !s.feature_types?.includes('ar'))).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">QR Code String</label>
                  <input type="text" className="form-input" placeholder="e.g. LAKBAY-FORTPILAR-001"
                    value={newQr.qr_code_string} onChange={(e) => setNewQr({...newQr, qr_code_string: e.target.value})} required />
                </div>

                <div className="form-group">
                  <label className="form-label">Unlock Type</label>
                  <select className="form-select" value={newQr.unlock_type}
                    onChange={(e) => setNewQr({...newQr, unlock_type: e.target.value})}>
                    <option value="cultural_story">Cultural Story</option>
                    <option value="ar_creature">AR Creature</option>
                    <option value="hidden_game">Hidden Game Content</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Bonus Creature (optional)</label>
                  <input type="text" className="form-input" placeholder="e.g. Curacha Spirit"
                    value={newQr.bonus_creature} onChange={(e) => setNewQr({...newQr, bonus_creature: e.target.value})} />
                </div>

                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select className="form-select" value={newQr.is_active ? 'true' : 'false'}
                    onChange={(e) => setNewQr({...newQr, is_active: e.target.value === 'true'})}>
                    <option value="true">Active</option>
                    <option value="false">Disabled</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddQrModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save QR</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- EDIT QR MODAL --- */}
      {isEditQrModalOpen && editingQr && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title"><Edit size={18} style={{marginRight: '8px'}} /> Edit QR Marker</h3>
              <button className="icon-action-btn" onClick={() => { setIsEditQrModalOpen(false); setEditingQr(null); }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleEditQrSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Cultural Spot</label>
                  <select className="form-select" value={editingQr.spot_id || ''}
                    onChange={(e) => setEditingQr({...editingQr, spot_id: parseInt(e.target.value)})} required>
                    <option value="">— Select a spot —</option>
                    {spots.filter(s => !s.saving && (s.feature_types?.includes('qr') || !s.feature_types?.includes('ar'))).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">QR Code String</label>
                  <input type="text" className="form-input" value={editingQr.qr_code_string || ''}
                    onChange={(e) => setEditingQr({...editingQr, qr_code_string: e.target.value})} required />
                </div>

                <div className="form-group">
                  <label className="form-label">Unlock Type</label>
                  <select className="form-select" value={editingQr.unlock_type || 'cultural_story'}
                    onChange={(e) => setEditingQr({...editingQr, unlock_type: e.target.value})}>
                    <option value="cultural_story">Cultural Story</option>
                    <option value="ar_creature">AR Creature</option>
                    <option value="hidden_game">Hidden Game Content</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Bonus Creature (optional)</label>
                  <input type="text" className="form-input" value={editingQr.bonus_creature || ''}
                    onChange={(e) => setEditingQr({...editingQr, bonus_creature: e.target.value})} />
                </div>

                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select className="form-select" value={editingQr.status === 'Active' ? 'true' : 'false'}
                    onChange={(e) => setEditingQr({...editingQr, status: e.target.value === 'true' ? 'Active' : 'Disabled'})}>
                    <option value="true">Active</option>
                    <option value="false">Disabled</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary"
                  onClick={() => { setIsEditQrModalOpen(false); setEditingQr(null); }}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT MILESTONE BADGE MODAL */}
      {isAddBadgeModalOpen && (
        <div className="modal-overlay">
          <div className="modal-card" style={{maxWidth: '540px'}}>
            <div className="modal-header">
              <h3 className="modal-title">
                <Award size={18} style={{ marginRight: '8px', color: 'var(--accent-gold)' }} />
                {editingBadge ? 'Edit XP Milestone Badge' : 'Create New XP Milestone Badge'}
              </h3>
              <button className="close-btn" onClick={() => { setIsAddBadgeModalOpen(false); setEditingBadge(null); }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveBadge}>
              <div className="modal-body" style={{gap: '16px'}}>
                <div className="form-group">
                  <label className="form-label">Badge Name <span style={{color: 'var(--accent-red)'}}>*</span></label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="e.g. Coastal Scout, Vinta Helmsman"
                    value={badgeFormData.name}
                    onChange={(e) => setBadgeFormData({...badgeFormData, name: e.target.value})}
                    required 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Milestone Tagline <span style={{color: 'var(--accent-red)'}}>*</span></label>
                  <textarea 
                    className="form-input" 
                    placeholder="e.g. Testing the tides along R.T. Lim Boulevard."
                    value={badgeFormData.tagline}
                    onChange={(e) => setBadgeFormData({...badgeFormData, tagline: e.target.value})}
                    rows={2}
                    required
                  />
                </div>

                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px'}}>
                  <div className="form-group">
                    <label className="form-label">Tier Level</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      min="1"
                      value={badgeFormData.tier}
                      onChange={(e) => setBadgeFormData({...badgeFormData, tier: e.target.value})}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Min XP</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      min="0"
                      value={badgeFormData.min_xp}
                      onChange={(e) => setBadgeFormData({...badgeFormData, min_xp: e.target.value})}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Max XP (Optional)</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      min="0"
                      placeholder="Blank for Max"
                      value={badgeFormData.max_xp}
                      onChange={(e) => setBadgeFormData({...badgeFormData, max_xp: e.target.value})}
                    />
                  </div>
                </div>

                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px'}}>
                  <div className="form-group">
                    <label className="form-label">Badge Icon Type</label>
                    <select 
                      className="form-input" 
                      value={badgeFormData.icon}
                      onChange={(e) => setBadgeFormData({...badgeFormData, icon: e.target.value})}
                    >
                      <option value="compass">🧭 Compass (Scout)</option>
                      <option value="navigation">⛵ Navigation / Vinta</option>
                      <option value="map">🗺️ Map / Navigator</option>
                      <option value="shield">🛡️ Shield / Sentinel</option>
                      <option value="anchor">⚓ Anchor / Voyager</option>
                      <option value="crown">👑 Crown / Admiral</option>
                      <option value="award">🏅 Award / Medal</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Badge Accent Color</label>
                    <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                      <input 
                        type="color" 
                        value={badgeFormData.color || '#1A56DB'}
                        onChange={(e) => setBadgeFormData({...badgeFormData, color: e.target.value})}
                        style={{width: '40px', height: '38px', borderRadius: '8px', border: '1px solid var(--card-border)', cursor: 'pointer', padding: '2px'}}
                      />
                      <input 
                        type="text" 
                        className="form-input" 
                        value={badgeFormData.color}
                        onChange={(e) => setBadgeFormData({...badgeFormData, color: e.target.value})}
                        placeholder="#1A56DB"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => { setIsAddBadgeModalOpen(false); setEditingBadge(null); }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingBadge ? 'Save Changes' : 'Create Milestone Badge'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT TRIVIA MODAL */}
      {isEditTriviaModalOpen && editingTrivia && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title"><Edit size={18} style={{ marginRight: '8px' }} /> Edit Trivia Question</h3>
              <button className="close-btn" onClick={() => { setIsEditTriviaModalOpen(false); setEditingTrivia(null); }}><X size={20} /></button>
            </div>
            <form onSubmit={handleEditTriviaSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Cultural Spot</label>
                  <select className="form-select" value={editingTrivia.spot_id}
                    onChange={(e) => setEditingTrivia({ ...editingTrivia, spot_id: e.target.value })} required>
                    <option value="">— Select a spot —</option>
                    {spots.filter(s => !s.saving).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Question</label>
                  <textarea className="form-textarea" value={editingTrivia.question}
                    onChange={(e) => setEditingTrivia({ ...editingTrivia, question: e.target.value })} required />
                </div>
                {['a', 'b', 'c', 'd'].map((letter, idx) => (
                  <div className="form-group" key={letter}>
                    <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ width: '20px', height: '20px', borderRadius: '50%', backgroundColor: parseInt(editingTrivia.correct_index) === idx ? 'var(--accent-blue)' : '#E2E8F0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700, flexShrink: 0 }}>
                        {letter.toUpperCase()}
                      </span>
                      Choice {letter.toUpperCase()}
                      {parseInt(editingTrivia.correct_index) === idx && <span style={{ fontSize: '10px', color: 'var(--accent-pink)', fontWeight: 700 }}>✓ CORRECT</span>}
                    </label>
                    <input type="text" className="form-input" value={editingTrivia[`choice_${letter}`]}
                      onChange={(e) => setEditingTrivia({ ...editingTrivia, [`choice_${letter}`]: e.target.value })} required />
                  </div>
                ))}
                <div className="form-group">
                  <label className="form-label">Correct Answer</label>
                  <select className="form-select" value={editingTrivia.correct_index}
                    onChange={(e) => setEditingTrivia({ ...editingTrivia, correct_index: e.target.value })}>
                    <option value="0">A — {editingTrivia.choice_a || '(empty)'}</option>
                    <option value="1">B — {editingTrivia.choice_b || '(empty)'}</option>
                    <option value="2">C — {editingTrivia.choice_c || '(empty)'}</option>
                    <option value="3">D — {editingTrivia.choice_d || '(empty)'}</option>
                  </select>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* GENERATE AI QUIZ MODAL (3-STEP) */}
      {isGenerateQuizModalOpen && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title">
                <Target size={18} style={{ marginRight: '8px' }} />
                Generate AI Quiz
              </h3>
              <button className="close-btn" onClick={() => { setIsGenerateQuizModalOpen(false); setGenerateQuizStep(1); }}><X size={20} /></button>
            </div>
            <div className="modal-body" style={{ minHeight: '200px' }}>
              
              {/* STEP 1: Choose Type */}
              {generateQuizStep === 1 && (
                <div style={{ textAlign: 'center', padding: '20px' }}>
                  <h4 style={{ marginBottom: '20px', color: 'var(--text-title)' }}>Step 1: Choose Content Type</h4>
                  <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
                    <button 
                      className="btn" 
                      style={{ padding: '20px', background: generateQuizType === 'qr' ? 'var(--accent-blue)' : 'var(--card-bg)', color: generateQuizType === 'qr' ? '#fff' : 'var(--text-primary)', border: '2px solid var(--accent-blue)', minWidth: '120px' }}
                      onClick={() => setGenerateQuizType('qr')}
                    >
                      <MapPin size={32} style={{ margin: '0 auto 8px' }} />
                      <br/>QR Spot
                    </button>
                    <button 
                      className="btn" 
                      style={{ padding: '20px', background: generateQuizType === 'icon' ? 'var(--accent-pink)' : 'var(--card-bg)', color: generateQuizType === 'icon' ? '#fff' : 'var(--text-primary)', border: '2px solid var(--accent-pink)', minWidth: '120px' }}
                      onClick={() => setGenerateQuizType('icon')}
                    >
                      <Target size={32} style={{ margin: '0 auto 8px' }} />
                      <br/>Catch Zone
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: Choose Content */}
              {generateQuizStep === 2 && (
                <div style={{ padding: '10px' }}>
                  <h4 style={{ marginBottom: '16px', color: 'var(--text-title)' }}>Step 2: Select Content</h4>
                  <select 
                    className="form-select" 
                    value={generateQuizContentId} 
                    onChange={(e) => setGenerateQuizContentId(e.target.value)}
                  >
                    <option value="">— Select {generateQuizType === 'icon' ? 'a Catch Zone' : 'a Spot'} —</option>
                    {generateQuizType === 'qr' && spots.filter(s => !s.saving && !(s.feature_types || []).includes('catch')).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    {generateQuizType === 'icon' && catchQuizOptions.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* STEP 3: Generate */}
              {generateQuizStep === 3 && (
                <div style={{ textAlign: 'center', padding: '10px' }}>
                  <h4 style={{ marginBottom: '16px', color: 'var(--text-title)' }}>Step 3: Generate AI Quiz</h4>
                  
                  <div className="form-group" style={{ textAlign: 'left', marginBottom: '24px' }}>
                    <label className="form-label">Number of Questions to Generate</label>
                    <select 
                      className="form-select" 
                      value={generateQuizCount} 
                      onChange={(e) => setGenerateQuizCount(parseInt(e.target.value))}
                    >
                      <option value="1">1 Question</option>
                      <option value="3">3 Questions</option>
                      <option value="5">5 Questions</option>
                      <option value="10">10 Questions</option>
                    </select>
                  </div>
                  
                  <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', fontSize: '13px' }}>
                    Groq AI will read the information for the selected content and generate <strong>{generateQuizCount}</strong> factual multiple-choice questions. 
                    <br/><br/>
                    <strong>Note:</strong> The generated questions will be sent to the Tourist Guides for review. They will NOT appear in the mobile app until they are approved.
                  </p>
                </div>
              )}

            </div>
            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              {generateQuizStep > 1 ? (
                <button type="button" className="btn btn-secondary" onClick={() => setGenerateQuizStep(prev => prev - 1)}>Back</button>
              ) : (
                <button type="button" className="btn btn-secondary" onClick={() => setIsGenerateQuizModalOpen(false)}>Cancel</button>
              )}

              {generateQuizStep < 3 ? (
                <button type="button" className="btn btn-primary" onClick={() => {
                  if (generateQuizStep === 2 && !generateQuizContentId) return showError('Please select a target content first.', 'Missing Selection', 'error');
                  setGenerateQuizStep(prev => prev + 1);
                }}>Next</button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={handleGenerateAIQuiz} disabled={isGeneratingQuiz || !generateQuizContentId} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  {isGeneratingQuiz ? <div className="spinner" style={{ width: '16px', height: '16px', border: '2px solid #fff', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} /> : <Target size={16} />}
                  {isGeneratingQuiz ? 'Generating...' : 'Generate AI Quiz'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REVIEW QUIZ BATCH MODAL */}
      {isReviewQuizModalOpen && reviewingQuiz && (() => {
        const q = reviewingQuiz.questions[reviewingQuiz.step];
        if (!q) return null;
        const total = reviewingQuiz.questions.length;
        const correct = Number(q.correct_index);
        return (
        <div className="modal-overlay">
          <div className="modal-card" style={{ width: '90vw', maxWidth: '800px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header">
              <h3 className="modal-title">
                <Target size={18} style={{ marginRight: '8px' }} />
                Review AI Quiz Batch
              </h3>
              <button className="close-btn" onClick={closeReviewBatch}><X size={20} /></button>
            </div>
            <div className="modal-body" style={{ overflowY: 'auto', flex: 1, padding: '20px' }}>
              <div style={{ marginBottom: '20px', padding: '12px', background: 'var(--card-bg)', borderRadius: '8px', border: '1px solid var(--card-border)' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Target Content</div>
                <div style={{ fontWeight: 600, color: 'var(--text-title)' }}>{reviewingQuiz.targetName}</div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '8px' }}>
                <h4 style={{ color: 'var(--text-title)', margin: 0, fontSize: '14px' }}>Question {q.number} of {total}</h4>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{total - reviewingQuiz.step - 1} left after this</span>
              </div>
              <div style={{ height: '4px', borderRadius: '2px', background: 'var(--border-color)', marginBottom: '16px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${(reviewingQuiz.step / total) * 100}%`, background: '#10B981', transition: 'width 0.25s ease' }} />
              </div>

              <div key={q.id}>
                <div className="form-group">
                  <textarea className="form-textarea" value={q.question}
                    onChange={(e) => updateReviewQuestion({ question: e.target.value })} required />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                  {['a', 'b', 'c', 'd'].map((letter, idx) => (
                    <div className="form-group" key={letter} style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ width: '20px', height: '20px', borderRadius: '50%', backgroundColor: correct === idx ? 'var(--accent-blue)' : '#E2E8F0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700, flexShrink: 0, color: correct === idx ? '#fff' : '#333' }}>
                          {letter.toUpperCase()}
                        </span>
                        Choice {letter.toUpperCase()}
                        {correct === idx && <span style={{ fontSize: '10px', color: 'var(--accent-pink)', fontWeight: 700 }}>✓ CORRECT</span>}
                      </label>
                      <input type="text" className="form-input" value={q.choices[idx] || ''}
                        onChange={(e) => updateReviewQuestion({ choices: q.choices.map((c, i) => (i === idx ? e.target.value : c)) })} required />
                    </div>
                  ))}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">Correct Answer</label>
                    <select className="form-select" value={correct}
                      onChange={(e) => updateReviewQuestion({ correct_index: Number(e.target.value) })}>
                      <option value="0">A — {q.choices[0] || '(empty)'}</option>
                      <option value="1">B — {q.choices[1] || '(empty)'}</option>
                      <option value="2">C — {q.choices[2] || '(empty)'}</option>
                      <option value="3">D — {q.choices[3] || '(empty)'}</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Explanation (shown to user)</label>
                    <textarea className="form-textarea" style={{ minHeight: '60px' }} value={q.explanation || ''}
                      onChange={(e) => updateReviewQuestion({ explanation: e.target.value })} />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '16px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => handleSingleReviewAction('reject')} style={{ background: '#FEE2E2', color: '#DC2626', borderColor: '#FCA5A5', padding: '6px 12px', fontSize: '13px' }}>
                    <X size={14} style={{ marginRight: '4px' }} /> Reject
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => handleSingleReviewAction('approve')} style={{ background: '#10B981', borderColor: '#10B981', padding: '6px 12px', fontSize: '13px' }}>
                    <Target size={14} style={{ marginRight: '4px' }} />
                    {reviewingQuiz.step + 1 < total ? 'Approve & Next' : 'Approve & Finish'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {showLogoutModal && (
        <div className="logout-modal-overlay" onClick={() => setShowLogoutModal(false)}>
          <div className="logout-modal-card" onClick={e => e.stopPropagation()}>
            <div className="logout-modal-icon">
              <LogOut size={28} />
            </div>
            <h3 className="logout-modal-title">Sign Out?</h3>
            <p className="logout-modal-body">
              You'll be returned to the login screen. Any unsaved changes will be lost.
            </p>
            <div className="logout-modal-actions">
              <button
                className="logout-modal-btn logout-modal-btn--cancel"
                onClick={() => setShowLogoutModal(false)}
              >
                Cancel
              </button>
              <button
                className="logout-modal-btn logout-modal-btn--confirm"
                onClick={handleLogout}
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Global Error Modal ─────────────────────────────────────────── */}
      <ErrorModal
        visible={errorModal.visible}
        type={errorModal.type}
        title={errorModal.title}
        message={errorModal.message}
        onClose={closeErrorModal}
      />

    </div>
  )
}

export default App
