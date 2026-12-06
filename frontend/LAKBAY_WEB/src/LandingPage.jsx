import { useState, useEffect, useRef, useCallback, forwardRef } from 'react';
import 'mapbox-gl/dist/mapbox-gl.css';
import '@google/model-viewer';
import qrService from './api/qrService';
import { authService } from './api/authService';
import LakbayMap from './map/LakbayMap';
import {
  Compass,
  Smartphone,
  MapPin,
  Sparkles,
  ShieldCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  ArrowUpRight,
  RotateCw,
  Layers,
  Award,
  Globe,
  Radio,
  CheckCircle2,
  Search,
  Star,
  X,
} from 'lucide-react';
import './LandingPage.css';
import lakbayLogo from './assets/lakbay_icon_glyph.png';
import cityHallPhoto from './assets/zc2.webp';
import fortPilarPhoto from './assets/zc.jpg';
import vintaArt from './assets/vinta_illustration.jpg';
import guideLila from './assets/characters/lila.jpg';
import guideDante from './assets/characters/dante.jpg';
import guideSonya from './assets/characters/sonya.jpg';

const VINTA_PHOTO = '/zamboanga.jpg';
const APP_PHOTO = '/mobilepicture.jpg';

// ── Models Data ─────────────────────────────────────────────────────────────
const MODELS = [
  {
    id: 'vinta',
    title: 'Zamboanga Vinta Boat',
    short: 'Vinta',
    subtitle: 'Iconic Multi-Colored Sail Vessel',
    category: 'Maritime Heritage',
    badge: 'Legendary Exhibit',
    src: '/models/vinta_boat_final.glb',
    desc: 'The signature traditional outrigger boat with vibrant vertical sails that symbolizes the seafaring soul and maritime heritage of Western Mindanao.',
    details: 'Hand-carved wooden hull with vibrant asymmetric sail textiles woven in traditional geometric patterns.',
  },
  {
    id: 'curacha',
    title: 'Alavar Curacha',
    short: 'Curacha',
    subtitle: 'Zamboanga Spanner Crab',
    category: 'Cultural Gastronomy',
    badge: 'Iconic Delicacy',
    src: '/models/alavar_curacha.glb',
    desc: 'The revered deep-sea spanner crab unique to Sulu and Zamboanga waters, crowned in authentic secret-recipe Alavar coconut sauce.',
    details: 'Digital 3D capture of Zamboanga City’s premier culinary masterpiece, featured in cultural food festivals.',
  },
  {
    id: 'cloth',
    title: 'Traditional Yakan Weave',
    short: 'Yakan Weave',
    subtitle: 'Sacred Indigenous Textile',
    category: 'Indigenous Artifact',
    badge: 'Living Tradition',
    src: '/models/cloth_final.glb',
    desc: 'Authentic Seputangan and Tennun fabric handwoven on backstrap looms by master indigenous weavers at the Yakan Village of Upper Calarian.',
    details: 'Complex geometric motifs reflecting nature, Islamic geometry, and ancestral storytelling traditions.',
  },
  {
    id: 'lantaka',
    title: 'Lantaka',
    short: 'Lantaka',
    subtitle: 'Bronze Swivel Cannon',
    category: 'Moro Heritage Artifact',
    badge: 'Historic Artifact',
    src: '/models/resort_building_final.glb',
    desc: 'The bronze swivel cannon cast by Moro metalsmiths, once mounted on sea vessels and coastal defenses to guard the waters of Zamboanga and Mindanao.',
    details: 'Cast-bronze barrel with ornamental motifs, prized as a symbol of wealth, status, and defense in Moro communities.',
  },
];

const AUTO_ADVANCE_MS = 7000;

// ── FAQs Data ───────────────────────────────────────────────────────────────
const FAQS = [
  {
    q: 'Do I need a high-end smartphone to run the LAKBAY app?',
    a: 'Not at all. The 3D artifacts and geofencing engine are highly optimized to run smoothly on mainstream Android and iOS smartphones without requiring expensive LiDAR sensors.',
  },
  {
    q: 'Can I use LAKBAY without an active internet connection?',
    a: 'No. LAKBAY does not cater to an offline platform. You need an active internet connection (cellular data or Wi-Fi) to explore spots, validate QR codes, load 3D models, and track your explorer progress in real time.',
  },
  {
    q: 'How does the AR Exhibit and 3D Scanning feature work?',
    a: 'When you arrive at registered spots like Fort Pilar or City Hall, open the AR Scanner to align the camera with target sculptures or QR markers. A full-scale 3D model immediately springs to life in steady augmented reality.',
  },
  {
    q: 'Who has access to the Staff and Tour Guide Portal?',
    a: 'The portal features role-based access. System Administrators manage landmarks, 3D targets, and merchant promotions, while Certified Tour Guides review, validate, and moderate cultural trivia questions.',
  },
];

// Shown only if the server can't be reached.
const SHOWCASE_SPOTS = [
  { id: 'fort-pilar', name: 'Fort Pilar National Museum', description: 'AR exhibits inside the 1635 Spanish fort.', location_name: 'Zone IV', latitude: 6.9038, longitude: 122.0825, feature_types: ['ar'], required_level: 1 },
  { id: 'city-hall', name: 'Zamboanga City Hall', description: 'Scan the marker to unlock its story.', location_name: 'Zone IV', latitude: 6.9062, longitude: 122.0758, feature_types: ['qr'], required_level: 1 },
  { id: 'paseo', name: 'Paseo del Mar & Vintas', description: 'Waterfront park famous for colourful vinta sails.', location_name: 'Zone IV', latitude: 6.9015, longitude: 122.081, feature_types: ['qr'], required_level: 1 },
];

const FEATURE_LABELS = { qr: 'QR Story', ar: 'AR Exhibit', catch: 'Catch' };
const PLACES_PREVIEW = 8;
const FALLBACK_PHOTOS = [fortPilarPhoto, VINTA_PHOTO, cityHallPhoto, vintaArt];

const photoForSpot = (spot, index) => {
  if (spot.image) return spot.image;
  const name = (spot.name || '').toLowerCase();
  if (name.includes('pilar')) return fortPilarPhoto;
  if (name.includes('city hall')) return cityHallPhoto;
  if (name.includes('paseo') || name.includes('vinta')) return VINTA_PHOTO;
  return FALLBACK_PHOTOS[index % FALLBACK_PHOTOS.length];
};

// Circles in the dark "Visit" card: x/y = centre (%), s = diameter (% of width).
const BUBBLES = [
  { kind: 'photo', src: fortPilarPhoto, x: 6, y: 52, s: 17 },
  { kind: 'photo', src: VINTA_PHOTO, x: 21, y: 16, s: 7 },
  { kind: 'model', model: 0, x: 33, y: 60, s: 22 },
  { kind: 'photo', src: cityHallPhoto, x: 46, y: 22, s: 7 },
  { kind: 'model', model: 1, x: 51, y: 74, s: 12 },
  { kind: 'photo', src: vintaArt, x: 60, y: 36, s: 9 },
  { kind: 'model', model: 2, x: 73, y: 56, s: 17 },
  { kind: 'photo', src: APP_PHOTO, x: 87, y: 20, s: 7 },
  { kind: 'model', model: 3, x: 93, y: 74, s: 14 },
  { kind: 'photo', src: VINTA_PHOTO, x: 42, y: 96, s: 6 },
  { kind: 'photo', src: fortPilarPhoto, x: 64, y: 95, s: 6 },
];

const prefersReducedMotion = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

// The flowing white line drawn over photos, as in the hero of the reference.
function Swoosh({ className = '' }) {
  return (
    <svg className={`lp-swoosh ${className}`} viewBox="0 0 1200 400" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M-40 330 C 160 300, 260 150, 380 170 C 500 190, 470 330, 380 320 C 290 310, 330 160, 560 130 C 790 100, 980 170, 1240 40"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

// model-viewer reports download progress (0..1) and fires `load` when the
// model is drawn; until then a ring loader sits over the empty canvas.
function ModelView({ src, alt, interactive = false, rotate = true, ...rest }) {
  const viewerRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const el = viewerRef.current;
    if (!el) return undefined;
    setProgress(0);
    setIsLoaded(false);
    const onProgress = (e) => setProgress(e.detail?.totalProgress ?? 0);
    const onDone = () => setIsLoaded(true);
    el.addEventListener('progress', onProgress);
    el.addEventListener('load', onDone);
    el.addEventListener('error', onDone);
    if (el.loaded) setIsLoaded(true);
    return () => {
      el.removeEventListener('progress', onProgress);
      el.removeEventListener('load', onDone);
      el.removeEventListener('error', onDone);
    };
  }, [src]);

  const pct = Math.round(progress * 100);
  return (
    <div className={`lp-mv${isLoaded ? ' is-loaded' : ''}`}>
      {!isLoaded && (
        <div className="lp-mv-loader" role="status" aria-label={`Loading 3D model, ${pct}%`}>
          <svg viewBox="0 0 44 44" aria-hidden="true">
            <circle className="lp-mv-track" cx="22" cy="22" r="18" />
            <circle
              className="lp-mv-arc"
              cx="22"
              cy="22"
              r="18"
              style={{ strokeDashoffset: 113.1 * (1 - Math.max(progress, 0.08)) }}
            />
          </svg>
          {interactive && <span>{pct}%</span>}
        </div>
      )}
      <ModelViewerElement ref={viewerRef} src={src} alt={alt} interactive={interactive} rotate={rotate} {...rest} />
    </div>
  );
}

const ModelViewerElement = forwardRef(function ModelViewerElement(
  { src, alt, interactive, rotate, ...rest },
  ref,
) {
  return (
    <model-viewer
      ref={ref}
      src={src}
      alt={alt}
      auto-rotate={rotate ? 'true' : undefined}
      camera-controls={interactive ? 'true' : undefined}
      disable-zoom={interactive ? undefined : true}
      interaction-prompt="none"
      shadow-intensity="1"
      exposure="1.05"
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: 'transparent',
        pointerEvents: interactive ? 'auto' : 'none',
      }}
      {...rest}
    />
  );
});

// Place photo that fades in once the image has downloaded.
function PlacePhoto({ src, alt }) {
  const [isLoaded, setIsLoaded] = useState(false);
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={isLoaded ? 'is-loaded' : ''}
      onLoad={() => setIsLoaded(true)}
      onError={() => setIsLoaded(true)}
    />
  );
}

// ══════════════════════════════════════════════════════════════════════════
export default function LandingPage({
  onLogin,
  loginCredentials,
  setLoginCredentials,
  isLoggingIn,
  loginError,
  initialLoginOpen = false,
  onGoToAdmin,
}) {
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(initialLoginOpen);
  const [selectedRole, setSelectedRole] = useState('admin'); // 'admin' | 'tourist_guide'
  const [activeModelIndex, setActiveModelIndex] = useState(0);
  const [isModelPaused, setIsModelPaused] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSlowLogin, setIsSlowLogin] = useState(false);

  const [spots, setSpots] = useState([]);
  const [catchIcons, setCatchIcons] = useState([]);
  const [spotsState, setSpotsState] = useState('loading'); // loading | ready | offline
  const [showAllPlaces, setShowAllPlaces] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const handleMapReady = useCallback(() => setIsMapReady(true), []);
  const pageRef = useRef(null);

  // Sections rise into view as the visitor scrolls to them.
  useEffect(() => {
    const sections = pageRef.current?.querySelectorAll('.lp-reveal') ?? [];
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      sections.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );
    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const activeModel = MODELS[activeModelIndex];
  const isGuide = selectedRole === 'tourist_guide';

  useEffect(() => {
    authService.warmUp();
  }, []);

  useEffect(() => {
    let cancelled = false;
    qrService.getPublicMap()
      .then(({ data }) => {
        if (cancelled) return;
        setSpots(Array.isArray(data?.spots) ? data.spots : []);
        setCatchIcons(Array.isArray(data?.catch_icons) ? data.catch_icons : []);
        setSpotsState('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setSpots(SHOWCASE_SPOTS);
        setSpotsState('offline');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isLoggingIn) return;
    const timer = setTimeout(() => setIsSlowLogin(true), 4000);
    return () => {
      clearTimeout(timer);
      setIsSlowLogin(false);
    };
  }, [isLoggingIn]);

  // Slowly cycle the featured 3D model unless the visitor is using it.
  useEffect(() => {
    if (prefersReducedMotion() || isModelPaused || isLoginModalOpen) return undefined;
    const timer = setInterval(() => {
      if (!document.hidden) setActiveModelIndex((i) => (i + 1) % MODELS.length);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [isModelPaused, isLoginModalOpen]);

  useEffect(() => {
    if (!isLoginModalOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setIsLoginModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [isLoginModalOpen]);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isMenuOpen]);

  const handleOpenAdminModal = (role = 'admin') => {
    setIsMenuOpen(false);
    setSelectedRole(role);
    setIsLoginModalOpen(true);
    if (onGoToAdmin) onGoToAdmin();
  };

  const stepModel = (delta) => {
    setActiveModelIndex((i) => (i + delta + MODELS.length) % MODELS.length);
  };

  const openModel = (idx) => {
    setActiveModelIndex(idx);
    document.getElementById('models')?.scrollIntoView({ behavior: 'smooth' });
  };

  const visiblePlaces = showAllPlaces ? spots : spots.slice(0, PLACES_PREVIEW);
  const placeCount = spotsState === 'ready' ? spots.length : null;
  const mapPins = spots.slice(0, 3);

  const navLinks = [
    { href: '#places', label: 'Places' },
    { href: '#models', label: '3D Artifacts' },
    { href: '#map', label: 'Map' },
    { href: '#how-it-works', label: 'How It Works' },
    { href: '#faq', label: 'FAQ' },
  ];

  return (
    <div className="lp-page" ref={pageRef}>
      <div className="lp-shell">
        {/* ── Hero ── */}
        <section className="lp-hero" aria-label="LAKBAY Zamboanga">
          <img className="lp-hero-photo" src={cityHallPhoto} alt="" />
          <div className="lp-hero-shade" />
          <Swoosh className="lp-swoosh--hero" />

          <header className="lp-nav">
            <div className="lp-nav-left">
              <button
                type="button"
                className="lp-nav-menu"
                aria-expanded={isMenuOpen}
                aria-controls="lp-menu"
                onClick={() => setIsMenuOpen((o) => !o)}
              >
                {isMenuOpen ? <X size={16} /> : <span className="lp-burger" aria-hidden="true"><i /><i /></span>}
                <span>Menu</span>
              </button>
              <a href="#" className="lp-nav-brand" aria-label="LAKBAY home">
                <img src={lakbayLogo} alt="" />
                <span>lakbay</span>
              </a>
            </div>

            <nav className="lp-nav-links" aria-label="Sections">
              {navLinks.slice(0, 4).map((l) => (
                <a key={l.href} href={l.href}>{l.label}</a>
              ))}
            </nav>

            <div className="lp-nav-right">
              <a href="#map" className="lp-nav-search">
                <Search size={14} />
                <span>Search</span>
              </a>
              <button type="button" className="lp-btn-dark lp-btn-sm" onClick={() => handleOpenAdminModal('admin')}>
                Staff Portal
              </button>
            </div>

            {isMenuOpen && (
              <div id="lp-menu" className="lp-menu">
                {navLinks.map((l) => (
                  <a key={l.href} href={l.href} onClick={() => setIsMenuOpen(false)}>
                    {l.label}
                    <ArrowUpRight size={15} />
                  </a>
                ))}
                <div className="lp-menu-actions">
                  <button type="button" className="lp-btn-dark" onClick={() => handleOpenAdminModal('admin')}>
                    <ShieldCheck size={15} /> Admin Portal
                  </button>
                  <button type="button" className="lp-btn-light" onClick={() => handleOpenAdminModal('tourist_guide')}>
                    Tour Guide Login
                  </button>
                </div>
              </div>
            )}
          </header>

          <div className="lp-hero-body">
            <h1 className="lp-hero-title">
              Zamboanga
              <span className="lp-hero-sub">Your Heritage, Fully Unlocked.</span>
            </h1>
            <div className="lp-hero-side">
              <p>
                Step into the digital layer of Zamboanga City. LAKBAY merges Mapbox GPS,
                3D AR visualization, and interactive cultural quests into one seamless
                exploration app.
              </p>
              <a href="#places" className="lp-btn-dark">Let&apos;s Go</a>
            </div>
          </div>
        </section>

        {/* ── Intro + highlight cards ── */}
        <section className="lp-card lp-intro lp-reveal">
          <div className="lp-intro-head">
            <span className="lp-label">LAKBAY Zamboanga</span>
            <h2 className="lp-serif lp-h2">The Living Heritage of Zamboanga City</h2>
            <p className="lp-muted">
              We are bridging the gap between physical historical heritage and digital
              innovation. LAKBAY transforms the historic architecture, cultural arts,
              and sacred landmarks of Zamboanga City into a highly interactive, accessible,
              and connected spatial experience.
            </p>
          </div>

          <div className="lp-intro-grid">
            <a href="#map" className="lp-tile lp-tile--map">
              <span className="lp-tile-corner"><ArrowUpRight size={14} /></span>
              <svg className="lp-tile-land" viewBox="0 0 200 260" aria-hidden="true">
                <path d="M30 40 C70 10 120 30 150 60 C180 92 170 130 140 150 C110 170 120 210 90 230 C60 250 20 220 25 180 C30 140 0 120 10 90 C18 64 10 52 30 40 Z" />
                <path d="M150 190 C165 180 185 188 186 204 C187 220 168 230 156 222 C144 214 140 198 150 190 Z" />
              </svg>
              {mapPins.map((spot, i) => (
                <span key={spot.id} className={`lp-tile-pin lp-tile-pin--${i}`}>
                  <MapPin size={14} />
                  {spot.name.split(' ').slice(0, 2).join(' ')}
                </span>
              ))}
              <span className="lp-tile-foot">See a true location</span>
            </a>

            <a href="#places" className="lp-tile lp-tile--photo">
              <img src={fortPilarPhoto} alt="Fort Pilar from above" />
              <span className="lp-tile-corner"><ArrowUpRight size={14} /></span>
              <span className="lp-tile-stat">
                <strong className="lp-serif">360°</strong>
                <span>AR Walkthroughs</span>
              </span>
            </a>

            <div className="lp-tile lp-tile--stat">
              <div className="lp-avatars" aria-hidden="true">
                {[guideLila, guideDante, guideSonya].map((src) => (
                  <img key={src} src={src} alt="" />
                ))}
              </div>
              <div className="lp-tile-rating">
                <Star size={18} fill="currentColor" />
                <strong>{placeCount ?? '30+'}</strong>
              </div>
              <p className="lp-serif">Landmarks &amp; cultural spots to explore in Zamboanga</p>
            </div>

            <div
              className="lp-tile lp-tile--model"
              onMouseEnter={() => setIsModelPaused(true)}
              onMouseLeave={() => setIsModelPaused(false)}
            >
              <div className="lp-tile-bars" aria-hidden="true">
                {MODELS.map((m, i) => (
                  <i key={m.id} className={i === activeModelIndex ? 'is-on' : ''} />
                ))}
              </div>
              <div className="lp-tile-model-view" key={activeModel.id}>
                <ModelView src={activeModel.src} alt={activeModel.title} interactive />
              </div>
              <div className="lp-tile-caption">
                <span className="lp-serif">{activeModel.title}</span>
                <small>{activeModel.subtitle}</small>
              </div>
              <div className="lp-tile-arrows">
                <button type="button" onClick={() => stepModel(-1)} aria-label="Previous 3D artifact">
                  <ChevronLeft size={16} />
                </button>
                <button type="button" onClick={() => stepModel(1)} aria-label="Next 3D artifact">
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ── Places ── */}
        <section id="places" className="lp-card lp-places lp-reveal">
          <div className="lp-row-head">
            <div>
              <h2 className="lp-serif lp-h2">Places to discover</h2>
              <p className="lp-muted">
                Cultural spots registered in LAKBAY. Scan their markers, open AR exhibits, or catch their models in the app.
              </p>
            </div>
            {spots.length > PLACES_PREVIEW && (
              <button type="button" className="lp-btn-light" onClick={() => setShowAllPlaces((v) => !v)}>
                {showAllPlaces ? 'Show fewer' : `View all ${spots.length}`}
              </button>
            )}
          </div>

          <div className="lp-places-grid">
            {spotsState === 'loading'
              ? [0, 1, 2, 3].map((i) => <div key={i} className="lp-place lp-place--skeleton" aria-hidden="true"><div /><b /><i /></div>)
              : visiblePlaces.map((spot, i) => (
                <article
                  key={spot.id}
                  className="lp-place lp-place--in"
                  style={{ animationDelay: `${(i % PLACES_PREVIEW) * 70}ms` }}
                >
                  <div className="lp-place-photo">
                    <PlacePhoto src={photoForSpot(spot, i)} alt={spot.name} />
                    {(spot.feature_types || []).length > 0 && (
                      <div className="lp-place-tags">
                        {spot.feature_types.map((f) => (
                          <span key={f}>{FEATURE_LABELS[f] || f}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <h3 className="lp-serif">{spot.name}</h3>
                  <p>{spot.description || spot.location_name}</p>
                </article>
              ))}
          </div>
          {spotsState === 'ready' && spots.length === 0 && (
            <p className="lp-muted lp-empty">New places are being added. Check back soon.</p>
          )}
        </section>

        {/* ── Visit (dark, model bubbles) ── */}
        <section className="lp-visit lp-reveal" aria-label="3D artifacts and places">
          <div className="lp-visit-head">
            <h2 className="lp-serif lp-h2">Visit Zamboanga with us</h2>
            <p>
              Let LAKBAY guide you through the city. Unlock the stories of its landmarks and
              bring its heritage to life in 3D, right in your hand.
            </p>
            <div className="lp-visit-pills">
              <a href="#map" className="lp-btn-light lp-btn-sm">Let&apos;s Go</a>
              <span className="lp-pill-glass">{MODELS.length} 3D Artifacts</span>
            </div>
          </div>

          <div className="lp-bubbles">
            {BUBBLES.map((b, i) => {
              const style = { left: `${b.x}%`, top: `${b.y}%`, width: `${b.s}%`, animationDelay: `${(i % 5) * -1.3}s` };
              if (b.kind === 'model') {
                const m = MODELS[b.model];
                return (
                  <button
                    key={i}
                    type="button"
                    className="lp-bubble lp-bubble--model"
                    style={style}
                    onClick={() => openModel(b.model)}
                    aria-label={`Explore ${m.title} in 3D`}
                  >
                    <ModelView src={m.src} alt="" />
                  </button>
                );
              }
              return (
                <span key={i} className="lp-bubble" style={style} aria-hidden="true">
                  <img src={b.src} alt="" loading="lazy" />
                </span>
              );
            })}
          </div>
        </section>

        {/* ── 3D Artifacts explorer ── */}
        <section id="models" className="lp-card lp-models lp-reveal">
          <div className="lp-row-head">
            <div>
              <h2 className="lp-serif lp-h2">Discover the 3D artifacts</h2>
              <p className="lp-muted">Rotate, zoom, and inspect Zamboanga&apos;s heritage in 360°.</p>
            </div>
            <div className="lp-tabs" role="tablist" aria-label="3D artifacts">
              {MODELS.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={activeModelIndex === idx}
                  className={activeModelIndex === idx ? 'is-active' : ''}
                  onClick={() => setActiveModelIndex(idx)}
                >
                  {m.short}
                </button>
              ))}
            </div>
          </div>

          <div
            className="lp-models-body"
            onMouseEnter={() => setIsModelPaused(true)}
            onMouseLeave={() => setIsModelPaused(false)}
          >
            <div className="lp-models-stage">
              <div className="lp-models-pills">
                <span>{activeModel.category}</span>
                <span className="is-dark">{activeModel.badge}</span>
              </div>
              <div className="lp-models-view" key={activeModel.id}>
                <ModelView src={activeModel.src} alt={activeModel.title} interactive />
              </div>
              <div className="lp-spin-prompt">
                <RotateCw size={13} />
                <span>Drag to rotate 360° · Pinch or scroll to zoom</span>
              </div>
            </div>

            <div className="lp-models-info">
              <span className="lp-label">Catalog Artifact #{activeModelIndex + 1}</span>
              <h3 className="lp-serif">{activeModel.title}</h3>
              <p className="lp-models-subtitle">{activeModel.subtitle}</p>
              <p className="lp-muted">{activeModel.desc}</p>
              <dl className="lp-models-meta">
                <div>
                  <dt>Artifact Class</dt>
                  <dd>{activeModel.category}</dd>
                </div>
                <div>
                  <dt>Curator Notes</dt>
                  <dd>{activeModel.details}</dd>
                </div>
                <div>
                  <dt>Interactive Mode</dt>
                  <dd>WebGL 3D &amp; Native Mobile AR</dd>
                </div>
              </dl>
              <div className="lp-models-nav">
                <button type="button" className="lp-round" onClick={() => stepModel(-1)} aria-label="Previous 3D artifact">
                  <ChevronLeft size={17} />
                </button>
                <button type="button" className="lp-round" onClick={() => stepModel(1)} aria-label="Next 3D artifact">
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ── Map ── */}
        <section id="map" className="lp-card lp-map lp-reveal">
          <div className="lp-row-head">
            <div>
              <h2 className="lp-serif lp-h2">The Digital Twin</h2>
              <p className="lp-muted">
                Navigate a living 3D replica of Zamboanga City. Search places, follow cultural
                spot highlights, and see where every 3D model waits, powered by Mapbox.
              </p>
            </div>
            <span className="lp-label lp-label--pill"><MapPin size={13} /> Live places map</span>
          </div>
          <div className="lp-map-frame">
            <LakbayMap spots={spots} catchIcons={catchIcons} onReady={handleMapReady} />
            <div className={`lp-map-loader${isMapReady ? ' is-done' : ''}`} role="status" aria-hidden={isMapReady}>
              <span className="lp-map-loader-pin"><MapPin size={22} /></span>
              <span>Loading the map of Zamboanga…</span>
            </div>
          </div>
        </section>

        {/* ── How it works ── */}
        <section id="how-it-works" className="lp-card lp-steps lp-reveal">
          <div className="lp-row-head">
            <div>
              <h2 className="lp-serif lp-h2">How it works</h2>
              <p className="lp-muted">Your physical journey, perfectly synced with your digital expedition log.</p>
            </div>
          </div>
          <div className="lp-steps-grid">
            {[
              { icon: Smartphone, title: 'Open the Scanner', text: 'Launch the LAKBAY mobile app and activate your camera to scan real-world target exhibits, museum markers, and QR plaques.' },
              { icon: Radio, title: 'Walk inside a landmark', text: 'No manual check-ins needed. Cross the perimeter of Fort Pilar or City Hall and your device unlocks its stories, trivia, and 3D artifacts.' },
              { icon: Sparkles, title: 'Unlock 3D discoveries', text: 'Gain EXP, collect rare artifacts, answer historical quizzes, and inspect 3D sculptures from any angle directly in AR.' },
              { icon: Award, title: 'Climb the leaderboard', text: 'Complete cultural quests, keep daily streaks, and earn EXP to advance from Novice Scout to Grand Curator.' },
            ].map(({ icon: Icon, title, text }, i) => (
              <article key={title} className="lp-step">
                <div className="lp-step-top">
                  <span className="lp-serif lp-step-num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="lp-step-icon"><Icon size={18} /></span>
                </div>
                <h3 className="lp-serif">{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* ── Ecosystem (collage) ── */}
        <section id="ecosystem" className="lp-card lp-eco lp-reveal">
          <Swoosh className="lp-swoosh--eco" />
          <div className="lp-eco-copy">
            <h2 className="lp-serif lp-h2">Two interfaces, one connected ecosystem</h2>
            <p className="lp-muted">
              Built for on-the-ground exploration and for the people who curate it.
            </p>

            <div className="lp-eco-lists">
              <div>
                <span className="lp-label"><Smartphone size={13} /> The mobile app</span>
                <ul>
                  <li><Compass size={15} /> Live Mapbox routing to historical sites and museum wings</li>
                  <li><Sparkles size={15} /> Steady AR exhibit scanner with 360° inspection</li>
                  <li><Award size={15} /> Badges, daily streaks, and community rankings</li>
                </ul>
              </div>
              <div>
                <span className="lp-label"><ShieldCheck size={13} /> The staff web portal</span>
                <ul>
                  <li><Layers size={15} /> Manage cultural spots, 3D targets, and QR markers</li>
                  <li><CheckCircle2 size={15} /> Tour guides review and approve AI trivia</li>
                  <li><Globe size={15} /> Live analytics, reports, and promotions</li>
                </ul>
              </div>
            </div>

            <button type="button" className="lp-btn-dark" onClick={() => handleOpenAdminModal('admin')}>
              Staff Portal <ArrowRight size={15} />
            </button>
          </div>

          <div className="lp-collage" aria-hidden="true">
            <img className="lp-collage-main" src={VINTA_PHOTO} alt="" />
            <img className="lp-collage-top" src={APP_PHOTO} alt="" />
            <img className="lp-collage-bottom" src={fortPilarPhoto} alt="" />
          </div>
        </section>

        {/* ── FAQ ── */}
        <section id="faq" className="lp-card lp-faq lp-reveal">
          <div className="lp-faq-head">
            <h2 className="lp-serif lp-h2">Frequently asked questions</h2>
            <p className="lp-muted">Everything you need to know about experiencing and managing LAKBAY.</p>
          </div>
          <div className="lp-faq-list">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className={`lp-faq-item ${isOpen ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="lp-faq-question"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                  >
                    <span>{faq.q}</span>
                    <ChevronDown size={18} className="lp-faq-chevron" />
                  </button>
                  {isOpen && <div className="lp-faq-answer">{faq.a}</div>}
                </div>
              );
            })}
          </div>
        </section>

        {/* ── CTA ── */}
        <section className="lp-cta lp-reveal">
          <img src={VINTA_PHOTO} alt="" className="lp-cta-photo" />
          <div className="lp-cta-inner">
            <h2 className="lp-serif lp-h2">Ready to explore the digital heritage of Zamboanga?</h2>
            <p>The cultural mapping, 3D visualization, and quest system is live.</p>
            <div className="lp-visit-pills">
              <button type="button" className="lp-btn-light" onClick={() => handleOpenAdminModal('admin')}>
                <ShieldCheck size={15} /> Launch Admin Portal
              </button>
              <button type="button" className="lp-pill-glass" onClick={() => handleOpenAdminModal('tourist_guide')}>
                Tour Guide Login <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </section>

        {/* ── Footer ── */}
        <footer className="lp-footer">
          <div className="lp-footer-left">
            <img src={lakbayLogo} alt="LAKBAY Logo" />
            <div>
              <strong className="lp-serif">LAKBAY Zamboanga</strong>
              <p>Official Augmented Reality Cultural Tourism Platform</p>
            </div>
          </div>
          <div className="lp-footer-right">
            <span>© {new Date().getFullYear()} LAKBAY. Western Mindanao State University.</span>
            <span>National Museum of the Philippines – Zamboanga</span>
          </div>
        </footer>
      </div>

      {/* ── Staff sign-in (Administrators & Tour Guides) ── */}
      {isLoginModalOpen && (
        <div
          className={`lp-auth ${isGuide ? 'lp-auth--guide' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="lp-auth-title"
        >
          <div className="lp-auth-form-side">
            <button
              type="button"
              className="lp-auth-back"
              onClick={() => setIsLoginModalOpen(false)}
            >
              <ArrowRight size={15} className="lp-auth-back-icon" />
              Back to home
            </button>

            <div className="lp-auth-box">
              <img src={lakbayLogo} alt="LAKBAY" className="lp-auth-logo" />
              <h2 id="lp-auth-title" className="lp-auth-title">Log In</h2>
              <p className="lp-auth-sub">
                {isGuide ? 'Cultural Validation & Tour Guide Portal' : 'Zamboanga Cultural System Administration'}
              </p>

              {loginError && <div className="lp-auth-error" role="alert">{loginError}</div>}

              <form onSubmit={onLogin} className="lp-auth-form">
                <label className="lp-auth-field">
                  <span>{isGuide ? 'Tour Guide Email' : 'Administrator Email'}</span>
                  <input
                    type="email"
                    placeholder={isGuide ? 'guide@lakbay.ph' : 'admin@lakbay.ph'}
                    value={loginCredentials?.email || ''}
                    onChange={(e) =>
                      setLoginCredentials &&
                      setLoginCredentials({ ...loginCredentials, email: e.target.value })
                    }
                    autoComplete="email"
                    required
                    autoFocus
                  />
                </label>

                <label className="lp-auth-field">
                  <span>Password</span>
                  <input
                    type="password"
                    placeholder="Enter your password"
                    value={loginCredentials?.password || ''}
                    onChange={(e) =>
                      setLoginCredentials &&
                      setLoginCredentials({ ...loginCredentials, password: e.target.value })
                    }
                    autoComplete="current-password"
                    required
                  />
                </label>

                <button type="submit" className="lp-auth-submit" disabled={isLoggingIn}>
                  {isLoggingIn
                    ? isSlowLogin
                      ? 'Waking up server, this can take up to a minute...'
                      : 'Authenticating...'
                    : 'Log In'}
                </button>
              </form>

              <p className="lp-auth-switch">
                {isGuide ? 'Are you an administrator of LAKBAY? ' : 'Are you the tour guide of LAKBAY? '}
                <button
                  type="button"
                  onClick={() => setSelectedRole(isGuide ? 'admin' : 'tourist_guide')}
                >
                  Click sign in
                </button>
              </p>
            </div>

            <p className="lp-auth-foot">
              LAKBAY Staff Portal — Dedicated access for Administrators &amp; Certified Tour Guides
            </p>
          </div>

          <div className="lp-auth-showcase" aria-hidden="true">
            <div className="lp-auth-shot lp-auth-shot--back2" />
            <div className="lp-auth-shot lp-auth-shot--back1" />
            <div className="lp-auth-shot">
              <div className="lp-shot-sidebar">
                <div className="lp-shot-brand">
                  <img src={lakbayLogo} alt="" />
                  LAKBAY
                </div>
                {['Dashboard', 'Feature Places', 'QR Codes', 'Interactive Map', 'AR', 'CATCH', 'Trivia Generator'].map((item, i) => (
                  <span key={item} className={i === 0 ? 'is-active' : ''}>{item}</span>
                ))}
                <em>Operations</em>
                {['Users', 'Badges', 'Reports', 'Promotions Queue'].map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </div>
              <div className="lp-shot-main">
                <div className="lp-shot-search" />
                <strong>LAKBAY Dashboard</strong>
                <div className="lp-shot-stats">
                  {['Total Users', 'Total QR Scans', 'Total Catches', 'Total AR Visits'].map((label, i) => (
                    <div key={label} className="lp-shot-stat">
                      <i className={`t${i}`} />
                      <small>{label}</small>
                      <b />
                    </div>
                  ))}
                </div>
                <div className="lp-shot-chart">
                  {[46, 78, 52, 30, 70, 58, 92, 64, 40].map((h, i) => (
                    <span key={i} className={i === 6 ? 'is-top' : ''} style={{ height: `${h}%` }} />
                  ))}
                </div>
                <div className="lp-shot-rows">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i}><b /><b /><i /></div>
                  ))}
                </div>
              </div>
            </div>
            <p className="lp-auth-showcase-caption">
              {isGuide
                ? 'Educational & cultural validation hub: review, edit, approve, or reject AI-generated quizzes and verify local lore.'
                : 'Manage cultural spots, 3D AR targets, QR markers, users, merchant promotions, and live platform analytics.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
