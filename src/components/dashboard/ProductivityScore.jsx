import { useMemo } from 'react';
import { TrendingUp, CheckCircle2, Clock, Zap, Target, ArrowUp, ArrowDown, Minus } from 'lucide-react';

export default function ProductivityScore({ tasks = [], projects = [] }) {
  const metrics = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter(t => t.status === 'done' || t.status === 'completed').length;
    const inProgress = tasks.filter(t => t.status === 'in_progress').length;
    const overdue = tasks.filter(t => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done' && t.status !== 'completed').length;
    const highPriority = tasks.filter(t => t.priority === 'high' || t.priority === 'urgent').length;
    const highDone = tasks.filter(t => (t.priority === 'high' || t.priority === 'urgent') && (t.status === 'done' || t.status === 'completed')).length;

    const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;
    const focusRate = total > 0 ? Math.round(((done + inProgress) / total) * 100) : 0;
    const overdueRate = total > 0 ? Math.round((overdue / total) * 100) : 0;
    const priorityRate = highPriority > 0 ? Math.round((highDone / highPriority) * 100) : 100;

    let score = 50;
    score += completionRate * 0.3;
    score += focusRate * 0.1;
    score -= overdueRate * 0.4;
    score += priorityRate * 0.1;
    if (projects.length > 0) score += Math.min(projects.length * 2, 10);
    score = Math.max(0, Math.min(100, Math.round(score)));

    const trend = completionRate > 50 ? 'up' : completionRate > 25 ? 'stable' : 'down';

    const tips = [];
    if (overdue > 0) tips.push(`${overdue} overdue task${overdue > 1 ? 's' : ''} need attention`);
    if (completionRate < 30 && total > 0) tips.push('Try breaking large tasks into smaller pieces');
    if (highPriority > highDone && highPriority > 0) tips.push(`${highPriority - highDone} high-priority tasks still open`);
    if (completionRate > 70) tips.push('Great momentum! Keep it up');
    if (tips.length === 0) tips.push('Looking good! Stay consistent');

    return { score, completionRate, focusRate, overdueRate, priorityRate, overdue, trend, tips, total, done };
  }, [tasks, projects]);

  const scoreColor = metrics.score >= 70 ? '#10b981' : metrics.score >= 40 ? '#f59e0b' : '#ef4444';
  const circumference = 2 * Math.PI * 42;
  const dashoffset = circumference - (metrics.score / 100) * circumference;

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <TrendingUp size={16} style={{ color: scoreColor }} />
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Productivity Score</span>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 700, color: metrics.trend === 'up' ? '#10b981' : metrics.trend === 'down' ? '#ef4444' : '#f59e0b' }}>
          {metrics.trend === 'up' ? <ArrowUp size={11} /> : metrics.trend === 'down' ? <ArrowDown size={11} /> : <Minus size={11} />}
          {metrics.trend === 'up' ? 'Trending up' : metrics.trend === 'down' ? 'Needs focus' : 'Stable'}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        {/* Score ring */}
        <div style={{ position: 'relative', width: 96, height: 96, flexShrink: 0 }}>
          <svg width={96} height={96} style={{ transform: 'rotate(-90deg)' }}>
            <circle cx={48} cy={48} r={42} fill="none" stroke="var(--bg3)" strokeWidth={6} />
            <circle cx={48} cy={48} r={42} fill="none" stroke={scoreColor} strokeWidth={6}
              strokeDasharray={circumference} strokeDashoffset={dashoffset} strokeLinecap="round"
              style={{ transition: 'stroke-dashoffset 0.8s ease' }} />
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ fontSize: 26, fontWeight: 800, color: scoreColor, lineHeight: 1 }}>{metrics.score}</span>
            <span style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 600 }}>/ 100</span>
          </div>
        </div>

        {/* Breakdown */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, flex: 1 }}>
          {[
            { label: 'Completion', value: `${metrics.completionRate}%`, icon: <CheckCircle2 size={10} />, color: '#10b981' },
            { label: 'Focus', value: `${metrics.focusRate}%`, icon: <Zap size={10} />, color: '#1976D2' },
            { label: 'On-Time', value: `${100 - metrics.overdueRate}%`, icon: <Clock size={10} />, color: metrics.overdueRate > 20 ? '#ef4444' : '#10b981' },
            { label: 'Priority', value: `${metrics.priorityRate}%`, icon: <Target size={10} />, color: '#8b5cf6' },
          ].map((m, i) => (
            <div key={i} style={{ padding: '6px 8px', background: 'var(--bg3)', borderRadius: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                <span style={{ color: m.color }}>{m.icon}</span>
                <span style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 600 }}>{m.label}</span>
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, color: m.color }}>{m.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Tips */}
      <div style={{ marginTop: 12, padding: '8px 10px', background: `${scoreColor}08`, borderRadius: 8, border: `1px solid ${scoreColor}20` }}>
        {metrics.tips.map((tip, i) => (
          <p key={i} style={{ fontSize: 11, color: 'var(--text2)', margin: i < metrics.tips.length - 1 ? '0 0 4px' : 0, display: 'flex', alignItems: 'center', gap: 6, lineHeight: 1.4 }}>
            <span style={{ color: scoreColor, fontSize: 8 }}>●</span> {tip}
          </p>
        ))}
      </div>
    </div>
  );
}
