import { useState, useEffect } from 'react';
import { useStore } from '../store';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { invites, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import {
  Briefcase, CheckCircle2, ArrowRight, Loader2, AlertCircle,
  Users, FolderKanban, Shield, Sparkles, ArrowLeft,
} from 'lucide-react';
import { Button } from '../components/common/Button';

export default function JoinWorkspace() {
  const { user, setActiveWorkspace, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [loading, setLoading] = useState(true);
  const [workspace, setWorkspace] = useState(null);
  const [error, setError] = useState(null);
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);

  useEffect(() => {
    if (!token) { setError('No invitation token found. Please check your invite link.'); setLoading(false); return; }
    verifyToken();
  }, [token]);

  const verifyToken = async () => {
    setLoading(true);
    try {
      const r = await invites.joinByToken(token);
      const data = unwrapData(r);
      setWorkspace(data.workspace || data);
    } catch (e) { setError(e.response?.data?.detail || 'This invitation link is invalid or has expired.'); } finally { setLoading(false); }
  };

  const handleJoin = async () => {
    setJoining(true);
    try {
      const r = await invites.joinByToken(token);
      const data = unwrapData(r);
      if (data.workspace) setActiveWorkspace(data.workspace);
      setJoined(true);
      toast.success('Welcome to the team!');
    } catch (e) { toast.error(e.response?.data?.detail || 'Failed to join workspace'); } finally { setJoining(false); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', padding: 16, position: 'relative' }}>
      {/* Background decoration */}
      <div style={{ position: 'absolute', top: '15%', left: '10%', width: 180, height: 180, borderRadius: '50%', background: 'rgba(25,118,210,0.03)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', bottom: '20%', right: '8%', width: 120, height: 120, borderRadius: '50%', background: 'rgba(25,118,210,0.04)', pointerEvents: 'none' }} />

      <div style={{ maxWidth: 440, width: '100%' }}>
        <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--text3)', textDecoration: 'none', fontSize: 12, fontWeight: 600, marginBottom: 20 }}>
          <ArrowLeft size={13} /> Back to login
        </Link>

        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 16, padding: 'clamp(24px,4vw,40px)', boxShadow: '0 8px 32px rgba(0,0,0,0.06)' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '32px 0' }}>
              <Loader2 size={28} className="animate-spin" style={{ color: 'var(--brand)', margin: '0 auto 12px', display: 'block' }} />
              <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', margin: '0 0 6px' }}>Verifying invitation...</h2>
              <p style={{ fontSize: 13, color: 'var(--text3)', margin: 0 }}>Please wait while we validate your invite link</p>
            </div>
          ) : error ? (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <div style={{ width: 56, height: 56, borderRadius: 16, background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <AlertCircle size={24} style={{ color: '#ef4444' }} />
              </div>
              <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', margin: '0 0 8px' }}>Invitation Error</h2>
              <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 24, lineHeight: 1.6 }}>{error}</p>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                <Button variant="secondary" onClick={() => navigate('/login')}>Go to Login</Button>
                <Button variant="ghost" onClick={verifyToken}>Try Again</Button>
              </div>
            </div>
          ) : joined ? (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <div style={{ width: 64, height: 64, borderRadius: 18, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <CheckCircle2 size={30} style={{ color: '#10b981' }} />
              </div>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', margin: '0 0 8px' }}>Welcome aboard!</h2>
              <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 8, lineHeight: 1.6 }}>
                You've successfully joined <strong style={{ color: 'var(--text)' }}>{workspace?.name || 'the workspace'}</strong>.
              </p>
              <p style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 24 }}>
                Start collaborating with your team right away.
              </p>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                <Button variant="primary" rightIcon={<ArrowRight size={14} />} onClick={() => navigate('/dashboard')}>Go to Dashboard</Button>
                <Button variant="secondary" onClick={() => navigate('/team')}>Meet the Team</Button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 20, fontSize: 11, color: 'var(--text3)' }}>
                {[
                  { icon: <Sparkles size={11} />, label: 'Projects' },
                  { icon: <Users size={11} />, label: 'Chat' },
                  { icon: <FolderKanban size={11} />, label: 'Tasks' },
                ].map((item, i) => (
                  <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>{item.icon} {item.label}</span>
                ))}
              </div>
            </div>
          ) : workspace ? (
            <div style={{ textAlign: 'center', padding: '16px 0' }}>
              <div style={{ width: 64, height: 64, borderRadius: 18, background: 'linear-gradient(135deg, var(--brand), #1565C0)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: '#fff', fontWeight: 800, fontSize: 24, boxShadow: '0 4px 16px rgba(25,118,210,0.25)' }}>
                {workspace.name?.charAt(0)?.toUpperCase() || 'W'}
              </div>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', margin: '0 0 4px' }}>You're Invited!</h2>
              <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 20 }}>You've been invited to join a workspace</p>

              <div style={{ padding: '16px 20px', background: 'var(--bg3)', borderRadius: 12, marginBottom: 20, textAlign: 'left', border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 16, flexShrink: 0 }}>
                    {workspace.name?.charAt(0)?.toUpperCase() || 'W'}
                  </div>
                  <div>
                    <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{workspace.name}</p>
                    {workspace.description && <p style={{ fontSize: 12, color: 'var(--text3)', margin: '3px 0 0', lineHeight: 1.4 }}>{workspace.description}</p>}
                  </div>
                </div>
                {(workspace.member_count || workspace.project_count) && (
                  <div style={{ display: 'flex', gap: 16, marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)', fontSize: 11, color: 'var(--text3)' }}>
                    {workspace.member_count != null && <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Users size={11} /> {workspace.member_count} members</span>}
                    {workspace.project_count != null && <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><FolderKanban size={11} /> {workspace.project_count} projects</span>}
                  </div>
                )}
              </div>

              {user && (
                <p style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                  <Shield size={11} /> Joining as <strong style={{ color: 'var(--text)' }}>{user.email || user.username}</strong>
                </p>
              )}

              <Button variant="primary" fullWidth loading={joining} rightIcon={<ArrowRight size={14} />} onClick={handleJoin}>
                Join Workspace
              </Button>
              <p style={{ fontSize: 11, color: 'var(--text3)', marginTop: 12 }}>
                By joining, you agree to collaborate with this team
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
