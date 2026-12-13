import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutDashboard, FolderKanban, MessageSquare, Users, Calendar, Bot, ArrowRight, ArrowLeft, Sparkles, MapPin } from 'lucide-react';
import { useStore } from '../../store';
import { auth, unwrapData } from '../../services/api';

const STEPS = [
  { icon: Sparkles, color: '#1976D2', title: 'Welcome to RemoTeam! 👋', body: 'This quick tour shows you where everything lives. It takes about a minute - skip it any time.', path: null },
  { icon: LayoutDashboard, color: '#1976D2', title: 'Dashboard', body: 'Your home base: team activity, task stats, and at-a-glance insights across every workspace you belong to.', path: '/dashboard' },
  { icon: FolderKanban, color: '#2196F3', title: 'Projects & Tasks', body: 'Plan work in boards or lists, assign tasks, and track progress from kickoff to done.', path: '/projects' },
  { icon: MessageSquare, color: '#42A5F5', title: 'Chat', body: 'Channels and DMs for your team, with threads, reactions, and file sharing built in.', path: '/chat' },
  { icon: Users, color: '#1565C0', title: 'HR & People', body: 'Manage your team, payroll, time off, and job postings in one place.', path: '/hr' },
  { icon: Calendar, color: '#0D47A1', title: 'Calendar', body: 'Keep track of meetings, deadlines, and team events.', path: '/calendar' },
  { icon: Bot, color: '#1976D2', title: 'AI Assistant', body: "Ask it anything about your workspace - it has real context on your tasks, team, and projects. You can replay this tour any time from your profile menu.", path: '/ai' },
];

export default function WelcomeTour({ onFinish }) {
  const { user, setUser } = useStore();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const finish = async (goTo) => {
    setSaving(true);
    try {
      const res = await auth.updateProfile({ has_completed_onboarding: true });
      setUser({ ...user, ...unwrapData(res), has_completed_onboarding: true });
    } catch {
      // Still close locally even if the server update fails - we don't want
      // a flaky request trapping the user behind the tour forever.
      setUser({ ...user, has_completed_onboarding: true });
    }
    setSaving(false);
    onFinish?.();
    if (goTo) navigate(goTo);
  };

  const scene = STEPS[step];
  const Icon = scene.icon;
  const isLast = step === STEPS.length - 1;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }} onClick={() => finish(null)} />
      <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 420, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 16, boxShadow: '0 20px 60px rgba(0,0,0,0.35)', overflow: 'hidden' }}>
        <div style={{ padding: '28px 28px 20px', textAlign: 'center' }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: `${scene.color}1a`, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <Icon size={26} style={{ color: scene.color }} />
          </div>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', margin: '0 0 8px' }}>{scene.title}</h2>
          <p style={{ fontSize: 13, color: 'var(--text3)', lineHeight: 1.6, margin: 0 }}>{scene.body}</p>
          {scene.path && (
            <button
              onClick={() => navigate(scene.path)}
              title={`Navigate to ${scene.title} in the background while you read`}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 14,
                background: `${scene.color}14`, border: `1px solid ${scene.color}40`, borderRadius: 20,
                color: scene.color, fontSize: 11.5, fontWeight: 700, cursor: 'pointer', padding: '6px 12px',
              }}>
              <MapPin size={12} /> Show me where this is
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: 5, justifyContent: 'center', padding: '0 28px 20px' }}>
          {STEPS.map((_, i) => (
            <div key={i} style={{ width: i === step ? 18 : 6, height: 6, borderRadius: 3, background: i === step ? scene.color : 'var(--border)', transition: 'all 0.2s' }} />
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, padding: '16px 20px', borderTop: '1px solid var(--border)', background: 'var(--bg3)' }}>
          <button onClick={() => finish(null)} disabled={saving}
            style={{ background: 'none', border: 'none', color: 'var(--text3)', fontSize: 12, fontWeight: 600, cursor: 'pointer', padding: '8px 10px' }}>
            Skip
          </button>
          <div style={{ flex: 1 }} />
          {step > 0 && (
            <button onClick={() => setStep(s => s - 1)} disabled={saving}
              style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: '8px 12px' }}>
              <ArrowLeft size={13} /> Back
            </button>
          )}
          <button
            onClick={() => isLast ? finish(scene.path) : setStep(s => s + 1)}
            disabled={saving}
            style={{ display: 'flex', alignItems: 'center', gap: 4, background: scene.color, border: 'none', borderRadius: 8, color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: '8px 14px' }}>
            {isLast ? "Let's go" : 'Next'} <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
