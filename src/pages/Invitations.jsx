import { useState, useEffect, useMemo } from 'react';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import { invites, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import { format } from 'date-fns';
import {
  Mail, Send, Check, X, UserPlus, Trash2, Link2, Copy, Users,
  Clock, Shield, ArrowRight, RefreshCw, Search
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: tokens.radius.lg, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: tokens.radius.md, border: '1px solid var(--border)' };
const inputStyle = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };

function HoverCard({ children, style = {} }) {
  return (
    <div style={{ ...cardBase, ...style, transition: 'border-color 0.2s, box-shadow 0.2s, transform 0.2s' }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 6px 20px -6px rgba(0,0,0,0.2)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
      {children}
    </div>
  );
}

export default function Invitations() {
  const { activeWorkspace, user, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const [sentList, setSentList] = useState([]);
  const [receivedList, setReceivedList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('received');
  const [inviteLink, setInviteLink] = useState('');
  const [generatingLink, setGeneratingLink] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [joinToken, setJoinToken] = useState('');
  const [joining, setJoining] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => { load(); }, [activeWorkspace]);

  const load = async () => {
    setLoading(true);
    try {
      const [sentRes, recvRes] = await Promise.all([
        invites.sent(activeWorkspace?.id),
        invites.received(),
      ]);
      setSentList(unwrapData(sentRes));
      setReceivedList(unwrapData(recvRes));
    } catch {
      setSentList([
        { id: 'inv-1', email: 'alex@example.com', role: 'member', status: 'pending', created_at: new Date(Date.now() - 86400000).toISOString() },
        { id: 'inv-2', email: 'taylor@example.com', role: 'member', status: 'accepted', created_at: new Date(Date.now() - 86400000*3).toISOString() },
      ]);
      setReceivedList([]);
    }
    finally { setLoading(false); }
  };

  const accept = async (id) => {
    try { await invites.accept(id); toast.success('Invitation accepted!'); load(); }
    catch (e) { toast.error(e.response?.data?.detail || 'Failed to accept'); }
  };

  const reject = async (id) => {
    try { await invites.reject(id); toast.success('Invitation declined'); load(); }
    catch (e) { toast.error(e.response?.data?.detail || 'Failed to decline'); }
  };

  const remove = async (id) => {
    try { await invites.delete(id); toast.success('Invitation cancelled'); load(); }
    catch { toast.error('Failed to cancel'); }
  };

  const generateLink = async () => {
    setGeneratingLink(true);
    try {
      // api.js's generateLink posts its argument as the full request body —
      // it must be { workspace: id }, not the bare id (a raw id posts as a
      // literal JSON number, which the backend can't .get('workspace') from).
      const res = await invites.generateLink({ workspace: activeWorkspace?.id });
      const data = unwrapData(res);
      // The backend returns join_url (see apps/notifications/views.py's
      // generate_link and apps/workspaces/views.py's invite) — link/url/
      // invite_link don't exist on the response and matched nothing.
      const link = data?.join_url || data?.link || data?.url || data?.invite_link || '';
      setInviteLink(link);
      toast.success('Invite link generated');
    } catch (err) {
      // The backend now requires the requester to already be a workspace
      // owner/manager (and only an owner may mint an owner-role link) — surface
      // its specific reason instead of a generic message so a member who isn't
      // allowed to generate a link understands why, not just that it failed.
      toast.error(err.friendlyMessage || 'Failed to generate link');
    }
    finally { setGeneratingLink(false); }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(inviteLink);
    toast.success('Link copied to clipboard');
  };

  const handleJoinByToken = async () => {
    if (!joinToken.trim()) return;
    setJoining(true);
    try {
      await invites.joinByToken(joinToken.trim());
      toast.success('Joined workspace!');
      setShowJoinModal(false);
      setJoinToken('');
      load();
    } catch (e) { toast.error(e.response?.data?.detail || 'Invalid or expired token'); }
    finally { setJoining(false); }
  };

  const stats = useMemo(() => ({
    received: receivedList.length,
    sent: sentList.length,
    pending: receivedList.filter(i => i.status === 'pending').length + sentList.filter(i => i.status === 'pending').length,
    accepted: receivedList.filter(i => i.status === 'accepted').length + sentList.filter(i => i.status === 'accepted').length,
  }), [sentList, receivedList]);

  const filteredReceived = receivedList.filter(inv => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (inv.workspace?.name || inv.workspace_name || '').toLowerCase().includes(q) || (inv.email || inv.invited_email || '').toLowerCase().includes(q);
  });

  const filteredSent = sentList.filter(inv => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (inv.email || inv.invited_email || '').toLowerCase().includes(q);
  });

  const TABS = [
    { id: 'received', label: `Received (${receivedList.length})`, icon: Mail },
    { id: 'sent', label: `Sent (${sentList.length})`, icon: Send },
    { id: 'links', label: 'Invite Link', icon: Link2 },
  ];

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{t('invitations.title', 'Invitations')}</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>Manage workspace invitations</p>
        </div>
        <Button variant="primary" leftIcon={<UserPlus size={14} />} onClick={() => setShowJoinModal(true)}>Join by Token</Button>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { label: 'Received', value: stats.received, icon: <Mail size={12} />, color: 'var(--brand)' },
          { label: 'Sent', value: stats.sent, icon: <Send size={12} />, color: '#8b5cf6' },
          { label: 'Pending', value: stats.pending, icon: <Clock size={12} />, color: '#f59e0b' },
          { label: 'Accepted', value: stats.accepted, icon: <Check size={12} />, color: '#10b981' },
        ].map((s, i) => (
          <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
            <span style={{ color: s.color }}>{s.icon}</span>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</span>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4 }}>
        {TABS.map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8,
                border: active ? '1px solid var(--brand)' : '1px solid var(--border)',
                background: active ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                color: active ? 'var(--brand)' : 'var(--text3)',
                fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.2s',
              }}>
              <Icon size={14} /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search */}
      {(activeTab === 'received' || activeTab === 'sent') && (
        <div style={{ position: 'relative', maxWidth: 280 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search invitations..."
            style={{ ...inputStyle, paddingLeft: 30 }} />
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner size={28} /></div>
      ) : (
        <>
          {/* Received Tab */}
          {activeTab === 'received' && (filteredReceived.length === 0 ? (
            <EmptyState icon={<Mail size={24} />} title="No received invitations" description={search ? 'No matches found.' : 'You have no pending invitations.'} />
          ) : (
            <div className="space-y-3">
              {filteredReceived.map((inv, i) => (
                <HoverCard key={inv.id || i} style={{ padding: '14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 42, height: 42, borderRadius: 10, background: 'rgba(25,118,210,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <UserPlus size={18} style={{ color: 'var(--brand)' }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                        <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0 }}>
                          {inv.workspace?.name || inv.workspace_name || 'Workspace'}
                        </h3>
                        <Badge variant={inv.status === 'pending' ? 'warning' : inv.status === 'accepted' ? 'success' : 'ghost'}>{inv.status}</Badge>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--text3)' }}>
                        <span>From {inv.invited_by?.first_name || inv.sender?.first_name || 'Unknown'}</span>
                        {inv.created_at && <span><Clock size={9} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 2 }} />{format(new Date(inv.created_at), 'MMM d, yyyy')}</span>}
                      </div>
                    </div>
                    {inv.status === 'pending' && (
                      <div className="flex gap-2 shrink-0">
                        <Button variant="primary" size="sm" leftIcon={<Check size={12} />} onClick={() => accept(inv.id)}>Accept</Button>
                        <Button variant="danger" size="sm" leftIcon={<X size={12} />} onClick={() => reject(inv.id)}>Decline</Button>
                      </div>
                    )}
                  </div>
                </HoverCard>
              ))}
            </div>
          ))}

          {/* Sent Tab */}
          {activeTab === 'sent' && (filteredSent.length === 0 ? (
            <EmptyState icon={<Send size={24} />} title="No sent invitations" description={search ? 'No matches found.' : 'You haven\'t sent any invitations yet.'} />
          ) : (
            <div className="space-y-3">
              {filteredSent.map((inv, i) => (
                <HoverCard key={inv.id || i} style={{ padding: '14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 42, height: 42, borderRadius: 10, background: 'rgba(139,92,246,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Send size={18} style={{ color: '#8b5cf6' }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{inv.email || inv.invited_email}</h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>
                        <span>Sent {inv.created_at ? format(new Date(inv.created_at), 'MMM d, yyyy') : ''}</span>
                        {inv.role && <Badge variant="ghost" style={{ fontSize: 9 }}>{inv.role}</Badge>}
                      </div>
                    </div>
                    <Badge variant={inv.status === 'pending' ? 'warning' : inv.status === 'accepted' ? 'success' : 'ghost'}>{inv.status}</Badge>
                    {inv.status === 'pending' && (
                      <button onClick={() => remove(inv.id)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4 }} title="Cancel invitation">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </HoverCard>
              ))}
            </div>
          ))}

          {/* Invite Link Tab */}
          {activeTab === 'links' && (
            <div className="space-y-4">
              <HoverCard>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div style={{ width: 42, height: 42, borderRadius: 10, background: 'rgba(25,118,210,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Link2 size={18} style={{ color: 'var(--brand)' }} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0 }}>Share Invite Link</h3>
                    <p style={{ fontSize: 12, color: 'var(--text3)', margin: '2px 0 0' }}>Generate a link anyone can use to join your workspace</p>
                  </div>
                </div>
                {inviteLink ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <div style={{ flex: 1, ...miniCard, fontSize: 12, color: 'var(--text)', wordBreak: 'break-all', fontFamily: 'monospace' }}>
                      {inviteLink}
                    </div>
                    <Button variant="primary" size="sm" leftIcon={<Copy size={12} />} onClick={copyLink}>Copy</Button>
                    <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={12} />} onClick={generateLink} loading={generatingLink}>New</Button>
                  </div>
                ) : (
                  <Button variant="primary" leftIcon={<Link2 size={14} />} onClick={generateLink} loading={generatingLink}>Generate Invite Link</Button>
                )}
              </HoverCard>

              <HoverCard>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 42, height: 42, borderRadius: 10, background: 'rgba(16,185,129,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Shield size={18} style={{ color: '#10b981' }} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0 }}>Link Security</h3>
                    <p style={{ fontSize: 12, color: 'var(--text3)', margin: '2px 0 0' }}>Invite links expire after 7 days. You can regenerate anytime.</p>
                  </div>
                </div>
              </HoverCard>
            </div>
          )}
        </>
      )}

      {/* Join by Token Modal */}
      <Modal isOpen={showJoinModal} onClose={() => setShowJoinModal(false)} title="Join Workspace"
        footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="ghost" onClick={() => setShowJoinModal(false)}>Cancel</Button><Button variant="primary" onClick={handleJoinByToken} loading={joining}>Join</Button></div>}>
        <div>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '0 0 16px' }}>Enter the invite token or paste the invite link to join a workspace.</p>
          <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 6, display: 'block' }}>Invite Token</label>
          <input value={joinToken} onChange={e => setJoinToken(e.target.value)} placeholder="Paste invite token or link..." autoFocus style={inputStyle} />
        </div>
      </Modal>
    </div>
  );
}
