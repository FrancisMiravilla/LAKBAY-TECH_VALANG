import React, { useState, useEffect, useMemo } from 'react';
import { promotionService } from './api/promotionService';
import '@google/model-viewer';
import { CheckCircle, XCircle, Clock, Image as ImageIcon, Box, Filter, ChevronLeft, ChevronRight, X, Bell, Archive, CalendarClock, Mail, MapPin, CalendarDays, Star, ExternalLink } from 'lucide-react';
import './PromotionModeration.css';
import { showAlert, showConfirm, showPrompt } from './ui/dialogService';

const formatDate = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
const daysSince = (iso) => (iso ? Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)) : null);

const STATUS_STYLE = {
  PENDING_REVIEW: { bg: 'rgba(245, 158, 11, 0.2)', fg: '#fbbf24' },
  APPROVED_PENDING_PAYMENT: { bg: 'rgba(16, 185, 129, 0.2)', fg: '#34d399' },
  PUBLISHED: { bg: 'rgba(59, 130, 246, 0.2)', fg: '#60a5fa' },
  EXPIRED: { bg: 'rgba(100, 116, 139, 0.18)', fg: '#64748b' },
  REJECTED: { bg: 'rgba(239, 68, 68, 0.2)', fg: '#f87171' },
};
const statusStyle = (status) => STATUS_STYLE[status] || STATUS_STYLE.REJECTED;

// One-line expiry summary for live promotions; red once inside the reminder window.
function ExpiryLine({ promo, compact = false }) {
  if (promo.status !== 'PUBLISHED' || !promo.expires_at) return null;
  const due = promo.renewal_due;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: compact ? '8px' : 0, fontSize: compact ? '11.5px' : '13px', color: due ? '#dc2626' : 'var(--text-secondary)', fontWeight: due ? 600 : 500 }}>
      <CalendarClock size={compact ? 13 : 15} />
      <span>Expires {formatDate(promo.expires_at)} · {promo.days_left} day{promo.days_left === 1 ? '' : 's'} left</span>
    </div>
  );
}

export default function PromotionModeration() {
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter and Pagination states
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8; // Increased items per page since cards are smaller

  // Modal State
  const [selectedPromo, setSelectedPromo] = useState(null);

  // Queue (everything still in play) vs Archive (expired, not renewed)
  const [view, setView] = useState('queue');
  const [remindingId, setRemindingId] = useState(null);

  useEffect(() => {
    fetchPromotions();
  }, []);

  const fetchPromotions = async () => {
    try {
      const data = await promotionService.getPromotions();
      const results = Array.isArray(data) ? data : (data.results || []);
      setPromotions(results);
    } catch (err) {
      setError('Failed to fetch promotions');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id) => {
    try {
      await promotionService.approvePromotion(id);
      fetchPromotions();
      setSelectedPromo(null);
    } catch (err) {
      showAlert('The promotion could not be approved. Please try again.', { title: 'Approve failed', tone: 'danger' });
    }
  };

  const handleRemind = async (promo) => {
    const what = promo.status === 'EXPIRED'
      ? `"${promo.spot_name}" expired on ${formatDate(promo.expires_at)}. Remind the owner that they can renew it?`
      : `Remind the owner that "${promo.spot_name}" expires on ${formatDate(promo.expires_at)}?`;
    if (!(await showConfirm(`${what}\n\nThey get an in-app notice and an email.`, { title: 'Send reminder?', confirmText: 'Send reminder' }))) return;
    setRemindingId(promo.id);
    try {
      const updated = await promotionService.remindPromotion(promo.id);
      setPromotions((list) => list.map((p) => (p.id === promo.id ? { ...p, ...updated } : p)));
      setSelectedPromo((sel) => (sel && sel.id === promo.id ? { ...sel, ...updated } : sel));
      showAlert(updated.emailed
        ? 'The owner will see it in the app and by email.'
        : 'The owner will see it in the app (the email could not be sent).', { title: updated.emailed ? 'Reminder sent' : 'Reminder saved', tone: updated.emailed ? 'success' : 'warning' });
    } catch (err) {
      showAlert(err?.response?.data?.detail || 'Failed to send the reminder.', { title: 'Reminder failed', tone: 'danger' });
    } finally {
      setRemindingId(null);
    }
  };

  const handleReject = async (id) => {
    const reason = await showPrompt('Tell the owner why it was rejected (optional).', { title: 'Reject promotion?', defaultValue: 'Inappropriate content', placeholder: 'Reason for rejection', confirmText: 'Reject', tone: 'danger' });
    if (reason !== null) {
      try {
        await promotionService.rejectPromotion(id, reason);
        fetchPromotions();
        setSelectedPromo(null);
      } catch (err) {
        showAlert('The promotion could not be rejected. Please try again.', { title: 'Reject failed', tone: 'danger' });
      }
    }
  };

  // ─── Filter & Paginate ────────────────────────────────────────────────
  const queuePromotions = useMemo(() => promotions.filter(p => p.status !== 'EXPIRED'), [promotions]);
  const archivedPromotions = useMemo(
    () => promotions.filter(p => p.status === 'EXPIRED')
      .sort((a, b) => new Date(b.expires_at || 0) - new Date(a.expires_at || 0)),
    [promotions]
  );
  const expiringSoonCount = useMemo(() => queuePromotions.filter(p => p.status === 'PUBLISHED' && p.renewal_due).length, [queuePromotions]);

  const filteredPromotions = useMemo(() => {
    if (filterStatus === 'ALL') return queuePromotions;
    if (filterStatus === 'EXPIRING') return queuePromotions.filter(p => p.status === 'PUBLISHED' && p.renewal_due);
    return queuePromotions.filter(p => p.status === filterStatus);
  }, [queuePromotions, filterStatus]);

  const totalPages = Math.ceil(filteredPromotions.length / itemsPerPage);
  const paginatedPromotions = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredPromotions.slice(start, start + itemsPerPage);
  }, [filteredPromotions, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterStatus]);


  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '400px', color: 'var(--text-secondary)' }}>
      <Clock className="animate-spin" size={32} style={{ marginRight: '10px' }} /> Loading Moderation Queue...
    </div>
  );
  if (error) return <div className="p-8 text-red-500">{error}</div>;

  return (
    <section className="content-card" style={{ gap: '30px', paddingBottom: '40px', position: 'relative' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '20px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-title)', display: 'flex', alignItems: 'center', gap: '10px', margin: 0 }}>
            <Box size={28} color="var(--accent-gold)" />
            Promotion Moderation Queue
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginTop: '8px', fontSize: '14px' }}>
            Review submissions, track monthly listings and remind owners before their promotion expires.
          </p>
          <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }} role="tablist" aria-label="Promotion lists">
            {[
              { id: 'queue', label: 'Queue', icon: Box, count: queuePromotions.length },
              { id: 'archive', label: 'Archive (not renewed)', icon: Archive, count: archivedPromotions.length },
            ].map(({ id, label, icon: Icon, count }) => (
              <button
                key={id}
                role="tab"
                aria-selected={view === id}
                className={`btn ${view === id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setView(id)}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Icon size={14} /> {label}
                <span style={{ fontSize: '11px', fontWeight: 700, opacity: 0.85 }}>({count})</span>
              </button>
            ))}
          </div>
        </div>

        {/* Filter Dropdown */}
        {view === 'queue' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Filter size={18} color="var(--text-secondary)" />
          <select 
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)',
              fontSize: '14px',
              outline: 'none',
              cursor: 'pointer'
            }}
          >
            <option value="ALL">All Promotions</option>
            <option value="PENDING_REVIEW">Pending Review</option>
            <option value="APPROVED_PENDING_PAYMENT">Approved (Awaiting Payment)</option>
            <option value="PUBLISHED">Published</option>
            <option value="EXPIRING">Expiring soon ({expiringSoonCount})</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
        )}
      </div>

      {view === 'archive' && (
        <ArchiveList
          promotions={archivedPromotions}
          remindingId={remindingId}
          onRemind={handleRemind}
          onOpen={setSelectedPromo}
        />
      )}

      {view === 'queue' && (<>
      
      {/* Smaller Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '20px' }}>
        {paginatedPromotions.length === 0 ? (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
            <CheckCircle size={48} style={{ opacity: 0.5, marginBottom: '16px', margin: '0 auto' }} />
            <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--text-secondary)' }}>All caught up!</h3>
            <p>No promotions found for the selected filter.</p>
          </div>
        ) : (
          paginatedPromotions.map((promo) => (
            <div 
              key={promo.id} 
              onClick={() => setSelectedPromo(promo)}
              style={{ 
                backgroundColor: '#ffffff', 
                borderRadius: '12px', 
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
                boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
                display: 'flex',
                flexDirection: 'column',
                cursor: 'pointer',
                transition: 'transform 0.2s, box-shadow 0.2s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 12px 25px rgba(0,0,0,0.2)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 15px rgba(0,0,0,0.1)';
              }}
            >
              
              {/* Media Thumbnail */}
              <div style={{ width: '100%', height: '160px', backgroundColor: 'var(--subtle-bg)', position: 'relative' }}>
                {promo.model_3d_file ? (
                  <model-viewer
                    src={promo.model_3d_file}
                    auto-rotate
                    camera-controls
                    style={{ width: '100%', height: '100%', outline: 'none' }}
                  />
                ) : promo.image_file ? (
                  <img src={promo.image_file} alt="Promotion" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
                    <ImageIcon size={32} opacity={0.5} />
                  </div>
                )}
              </div>

              {/* Minimal Content */}
              <div style={{ padding: '16px', flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: 'var(--card-bg)' }}>
                <h3 style={{ margin: '0 0 6px 0', color: 'var(--text-title)', fontSize: '16px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{promo.spot_name}</h3>
                <div className="pm-card-owner" title={promo.owner?.email || ''}>
                  <span className="pm-card-avatar">
                    {promo.owner?.profile_photo
                      ? <img src={promo.owner.profile_photo} alt="" />
                      : initialsOf(promo.owner?.full_name || promo.user_name)}
                  </span>
                  <span className="pm-card-owner-name">{promo.owner?.full_name || promo.user_name}</span>
                </div>

                {/* Status Badge */}
                <div style={{
                  display: 'inline-block',
                  padding: '4px 8px', borderRadius: '12px',
                  backgroundColor: statusStyle(promo.status).bg,
                  color: statusStyle(promo.status).fg,
                  fontSize: '11px', fontWeight: 'bold', alignSelf: 'flex-start',
                  border: `1px solid ${statusStyle(promo.status).fg}`
                }}>
                  {promo.status.replace(/_/g, ' ')}
                </div>
                <ExpiryLine promo={promo} compact />
                {promo.status === 'PUBLISHED' && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={(e) => { e.stopPropagation(); handleRemind(promo); }}
                    disabled={remindingId === promo.id}
                    style={{ marginTop: '10px', fontSize: '11.5px', padding: '6px 10px', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}
                  >
                    <Bell size={13} /> {remindingId === promo.id ? 'Sending…' : 'Send reminder'}
                  </button>
                )}
                {promo.reminder_sent_at && (
                  <span style={{ marginTop: '6px', fontSize: '11px', color: 'var(--text-muted)' }}>
                    Reminded {formatDate(promo.reminder_sent_at)}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', marginTop: '30px' }}>
          <button 
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            style={{
              padding: '8px 12px', borderRadius: '8px', border: 'none',
              backgroundColor: currentPage === 1 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)',
              color: currentPage === 1 ? 'var(--text-muted)' : 'white',
              cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', gap: '4px'
            }}
          >
            <ChevronLeft size={16} /> Prev
          </button>
          
          <span style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
            Page {currentPage} of {totalPages}
          </span>
          
          <button 
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            style={{
              padding: '8px 12px', borderRadius: '8px', border: 'none',
              backgroundColor: currentPage === totalPages ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)',
              color: currentPage === totalPages ? 'var(--text-muted)' : 'white',
              cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', gap: '4px'
            }}
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      )}
      </>)}

      {/* Details Modal */}
      {selectedPromo && (
        <PromotionDetails
          promo={selectedPromo}
          remindingId={remindingId}
          onClose={() => setSelectedPromo(null)}
          onApprove={handleApprove}
          onReject={handleReject}
          onRemind={handleRemind}
        />
      )}
    </section>
  );
}

// Promotions whose paid month ended without a renewal. They are hidden from the app.
function ArchiveList({ promotions, remindingId, onRemind, onOpen }) {
  if (promotions.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
        <Archive size={44} style={{ opacity: 0.5, margin: '0 auto 12px' }} />
        <h3 style={{ margin: 0, fontSize: '17px', color: 'var(--text-secondary)' }}>No expired promotions</h3>
        <p>Promotions that are not renewed after their month ends will be listed here.</p>
      </div>
    );
  }
  return (
    <div className="table-wrapper">
      <table className="custom-table">
        <thead>
          <tr>
            <th>Place / Business</th>
            <th>Owner</th>
            <th>Expired on</th>
            <th>Days since</th>
            <th>Last reminder</th>
            <th style={{ textAlign: 'right' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {promotions.map((p) => (
            <tr key={p.id}>
              <td>
                <button type="button" onClick={() => onOpen(p)}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text-title)', fontWeight: 600, textAlign: 'left' }}>
                  {p.spot_name}
                </button>
              </td>
              <td>{p.user_name}</td>
              <td>{formatDate(p.expires_at)}</td>
              <td>{daysSince(p.expires_at) ?? '—'}</td>
              <td>{formatDate(p.reminder_sent_at)}</td>
              <td style={{ textAlign: 'right' }}>
                <button type="button" className="btn btn-secondary" onClick={() => onRemind(p)} disabled={remindingId === p.id}
                  style={{ fontSize: '12px', padding: '6px 10px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Bell size={13} /> {remindingId === p.id ? 'Sending…' : 'Remind to renew'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const STATUS_LABEL = {
  PENDING_REVIEW: 'Pending review',
  APPROVED_PENDING_PAYMENT: 'Approved · awaiting payment',
  PUBLISHED: 'Published',
  EXPIRED: 'Expired',
  REJECTED: 'Rejected',
  DRAFT: 'Draft',
};

const initialsOf = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

// Share of the paid month already used, for the listing progress bar.
const listingProgress = (promo) => {
  if (!promo.published_at || !promo.expires_at) return null;
  const start = new Date(promo.published_at).getTime();
  const end = new Date(promo.expires_at).getTime();
  if (!(end > start)) return null;
  return Math.min(1, Math.max(0, (Date.now() - start) / (end - start)));
};

function OwnerCard({ promo }) {
  const owner = promo.owner;
  const name = owner?.full_name || promo.user_name || 'Unknown user';
  return (
    <div className="pm-owner">
      <div className="pm-owner-avatar">
        {owner?.profile_photo ? <img src={owner.profile_photo} alt="" /> : <span>{initialsOf(name)}</span>}
      </div>
      <div className="pm-owner-body">
        <span className="pm-eyebrow">Posted by</span>
        <strong className="pm-owner-name">{name}</strong>
        {owner?.in_game_name && <span className="pm-owner-handle">@{owner.in_game_name}</span>}
        {owner && (
          <div className="pm-owner-meta">
            <a href={`mailto:${owner.email}`}><Mail size={13} /> {owner.email}</a>
            {owner.location && <span><MapPin size={13} /> {owner.location}</span>}
            <span><CalendarDays size={13} /> Member since {formatDate(owner.date_joined)}</span>
          </div>
        )}
      </div>
      {owner && (
        <span className={`pm-chip ${owner.visitor_type === 'local' ? 'pm-chip--local' : 'pm-chip--tourist'}`}>
          {owner.visitor_type === 'local' ? 'Local' : 'Tourist'}
        </span>
      )}
    </div>
  );
}

function PromotionDetails({ promo, remindingId, onClose, onApprove, onReject, onRemind }) {
  const photos = [promo.image_file, promo.image_file2, promo.image_file3].filter(Boolean);
  const media = [
    ...(promo.model_3d_file ? [{ kind: '3d', src: promo.model_3d_file }] : []),
    ...photos.map((src) => ({ kind: 'photo', src })),
  ];
  const [activeIdx, setActiveIdx] = useState(0);
  const active = media[activeIdx] || null;

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const style = statusStyle(promo.status);
  const hasListing = promo.status === 'PUBLISHED' || promo.status === 'EXPIRED';
  const progress = hasListing ? listingProgress(promo) : null;
  const hasCoords = promo.latitude != null && promo.longitude != null;
  const reminding = remindingId === promo.id;

  return (
    <div className="pm-overlay" onClick={onClose}>
      <div className="pm-dialog" role="dialog" aria-modal="true" aria-labelledby="pm-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="pm-close" onClick={onClose} aria-label="Close details">
          <X size={18} />
        </button>

        {/* Media side */}
        <div className="pm-media">
          <div className="pm-stage">
            {active?.kind === '3d' ? (
              <model-viewer src={active.src} auto-rotate camera-controls shadow-intensity="1" style={{ width: '100%', height: '100%', outline: 'none', background: 'transparent' }} />
            ) : active?.kind === 'photo' ? (
              <img src={active.src} alt={promo.spot_name} />
            ) : (
              <div className="pm-empty-media"><ImageIcon size={36} /><span>No media attached</span></div>
            )}
            {active && (
              <span className="pm-media-tag">
                {active.kind === '3d' ? <><Box size={12} /> 3D model · drag to rotate</> : <><ImageIcon size={12} /> Photo {photos.indexOf(active.src) + 1} of {photos.length}</>}
              </span>
            )}
          </div>
          {media.length > 1 && (
            <div className="pm-thumbs">
              {media.map((m, i) => (
                <button
                  key={m.src}
                  type="button"
                  className={`pm-thumb${i === activeIdx ? ' is-active' : ''}`}
                  onClick={() => setActiveIdx(i)}
                  aria-label={m.kind === '3d' ? 'Show 3D model' : `Show photo ${photos.indexOf(m.src) + 1}`}
                >
                  {m.kind === '3d' ? <Box size={20} /> : <img src={m.src} alt="" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details side */}
        <div className="pm-details">
          <div className="pm-scroll">
            <div className="pm-head">
              <span className="pm-status" style={{ background: style.bg, color: style.fg }}>
                <i style={{ background: style.fg }} /> {STATUS_LABEL[promo.status] || promo.status.replace(/_/g, ' ')}
              </span>
              <h3 id="pm-title" className="pm-title">{promo.spot_name}</h3>
              <p className="pm-sub">
                {promo.is_place ? 'Place' : 'Business'} · Submitted {formatDate(promo.created_at)}
              </p>
            </div>

            <OwnerCard promo={promo} />

            {promo.rejection_reason && (
              <div className="pm-callout pm-callout--danger">
                <XCircle size={16} />
                <div><strong>Rejection reason</strong><p>{promo.rejection_reason}</p></div>
              </div>
            )}

            <section className="pm-section">
              <h4 className="pm-eyebrow">About this {promo.is_place ? 'place' : 'business'}</h4>
              <p className="pm-desc">{promo.description || 'No description provided.'}</p>
            </section>

            <div className="pm-facts">
              <div className="pm-fact">
                <span className="pm-fact-icon"><MapPin size={15} /></span>
                <div>
                  <span className="pm-fact-label">Location</span>
                  {hasCoords ? (
                    <a className="pm-fact-value" href={`https://www.google.com/maps?q=${promo.latitude},${promo.longitude}`} target="_blank" rel="noreferrer">
                      {Number(promo.latitude).toFixed(4)}, {Number(promo.longitude).toFixed(4)} <ExternalLink size={12} />
                    </a>
                  ) : <span className="pm-fact-value">Not pinned</span>}
                </div>
              </div>
              <div className="pm-fact">
                <span className="pm-fact-icon"><Star size={15} /></span>
                <div>
                  <span className="pm-fact-label">Rating</span>
                  <span className="pm-fact-value">
                    {promo.rating_count ? `${promo.rating_avg} / 5 · ${promo.rating_count} review${promo.rating_count === 1 ? '' : 's'}` : 'No reviews yet'}
                  </span>
                </div>
              </div>
            </div>

            {hasListing && (
              <section className="pm-listing">
                <div className="pm-listing-row">
                  <div><span className="pm-fact-label">Published</span><strong>{formatDate(promo.published_at)}</strong></div>
                  <div>
                    <span className="pm-fact-label">{promo.status === 'EXPIRED' ? 'Expired' : 'Expires'}</span>
                    <strong className={promo.renewal_due ? 'is-due' : ''}>{formatDate(promo.expires_at)}</strong>
                  </div>
                  <div><span className="pm-fact-label">Last reminder</span><strong>{formatDate(promo.reminder_sent_at)}</strong></div>
                </div>
                {progress != null && (
                  <div className="pm-progress" aria-hidden="true">
                    <i style={{ width: `${progress * 100}%` }} className={promo.renewal_due ? 'is-due' : ''} />
                  </div>
                )}
                {promo.status === 'PUBLISHED' && promo.days_left != null && (
                  <span className={`pm-listing-note${promo.renewal_due ? ' is-due' : ''}`}>
                    <CalendarClock size={13} /> {promo.days_left} day{promo.days_left === 1 ? '' : 's'} left in this listing
                  </span>
                )}
              </section>
            )}
          </div>

          {/* Actions */}
          <div className="pm-actions">
            {promo.status === 'PENDING_REVIEW' ? (
              <>
                <button type="button" className="pm-btn pm-btn--reject" onClick={() => onReject(promo.id)}>
                  <XCircle size={17} /> Reject
                </button>
                <button type="button" className="pm-btn pm-btn--approve" onClick={() => onApprove(promo.id)}>
                  <CheckCircle size={17} /> Approve
                </button>
              </>
            ) : hasListing ? (
              <button type="button" className="pm-btn pm-btn--primary" onClick={() => onRemind(promo)} disabled={reminding}>
                <Bell size={16} />
                {reminding ? 'Sending…' : promo.status === 'EXPIRED' ? 'Remind owner to renew' : 'Send expiry reminder'}
              </button>
            ) : (
              <button type="button" className="pm-btn pm-btn--ghost" onClick={onClose}>Close</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
