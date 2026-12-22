import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, User, ChevronDown, Sparkles } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ai } from '../../services/api';

const GUIDE_SYSTEM_PROMPT = `You are RemoTeam's AI Guide, a friendly product assistant embedded on the RemoTeam website. You can answer questions about anything in RemoTeam, a full remote-team management platform with these real in-app pages:
- Dashboard (/dashboard), Workspaces (/workspaces), Projects (/projects), Tasks (/tasks), Team Members (/team), Team Directory (/directory), Team Structure (/org-chart), Invitations (/invitations)
- Chat (/chat), Calendar (/calendar), Deadlines (/schedule), Video Calls (/call), Meeting Notes (/meetings)
- AI Assistant (/ai), Automations (/automations), Workflow Builder (/workflow-builder)
- Wiki (/wiki), Knowledge Base (/knowledge), Knowledge Graph (/knowledge-graph), Code Snippets (/snippets), SOPs (/sops), Runbooks (/runbooks), Doc Templates (/doc-templates), Templates (/templates)
- Employees (/hr), Job Postings (/jobs), Payroll (/payroll), Benefits (/benefits), Time Off (/leaves), AI Candidate Screening (/recruitment: vacancies, applicants checked against your criteria, interviews and hiring decisions), 360° Feedback (/feedback-360), Onboarding (/onboarding)
- Goals & Key Results (/okr), Personal Goals (/goals), Work Plans (/sprints), Roadmap (/roadmap), Daily Planner (/planner), Time Tracker (/time-tracker), Capacity Planner (/capacity)
- Analytics (/analytics), Team Health (/team-health), Competitive Analysis (/competitors), Changelog (/changelog)
- Files (/files), Whiteboard (/whiteboard), Mood Board (/mood-board), Brand Kit (/brand-kit), Equipment (/assets)
- Invoices (/invoices), Expenses (/expenses), Contracts (/contracts), Proposals (/proposals), Clients (/clients), Vendors (/vendors)
- Help Desk (/service-desk), Incidents (/incidents), Response Times (/sla), Status Page (/status), Room Booking (/room-booking)
- Polls (/polls), Surveys (/surveys), Decision Log (/decisions), Risk Register (/risks), Bookmarks (/bookmarks), Learning Paths (/learning), Travel Planner (/travel)
- Form Builder (/form-builder), API Playground (/api-playground), Data Export (/data-export), Connected Apps (/integrations), Settings (/settings), Notifications (/notifications)
- Public pages: Pricing (/pricing), About (/about), Help Center (/help), Docs (/docs), Register (/register), Login (/login)

Answer clearly and concisely (2-4 sentences). Always try to give a concrete, actionable suggestion for what the person should do next, specific to what they asked. When a specific page would help, link to it using markdown syntax, e.g. "Head to [Projects](/projects) to create one." Only ever link to a path from the list above — never invent one. If asked something unrelated to RemoTeam or team collaboration, politely steer the conversation back to how RemoTeam can help. Use **bold** sparingly for key terms.`;

export const KNOWLEDGE = {
  greeting: "Hi! I'm RemoTeam's AI Guide. I can help you navigate the platform, answer questions about features, and get you started. What would you like to know?",
  suggestions: [
    "How do I create a project?",
    "What features does RemoTeam offer?",
    "How do I invite team members?",
    "Tell me about pricing plans",
  ],
  answers: {
    project: "To create a project, go to **Dashboard → Projects** and click the **+ New Project** button. You can set a name, description, add team members, and choose a template. Projects help you organize tasks, files, and conversations in one place.",
    task: "Tasks can be created inside any project. Go to your project, click **+ Add Task**, set a title, assignee, due date, and priority. You can use Kanban boards, lists, or calendar views to manage tasks. Tasks support subtasks, attachments, and comments.",
    team: "To invite team members, go to **Dashboard → Team** and click **Invite Members**. Enter their email addresses and assign roles (Admin, Manager, or Member). They'll receive an invitation email to join your workspace.",
    chat: "RemoTeam has built-in real-time messaging. Go to **Chat** from the sidebar to start conversations. You can create channels for teams/topics, send direct messages, share files, and use threads for organized discussions.",
    calendar: "The **Calendar** view shows all your tasks, meetings, and deadlines in one place. You can create events, set reminders, sync with external calendars, and view team availability for scheduling.",
    files: "The **Files** section is your team's shared drive. Upload documents, images, and files. Organize them in folders, share with specific team members, and access version history. Files attached to tasks and chats are also accessible here.",
    ai: "RemoTeam includes an **AI Assistant** that helps with task summaries, writing assistance, meeting notes, and smart suggestions. Access it from the sidebar or use it within any project for context-aware help.",
    wiki: "The **Wiki** is your team's knowledge base. Create documentation, guides, SOPs, and reference materials. It supports rich text editing, nested pages, and full-text search so your team's knowledge is always accessible.",
    hr: "The **HR module** helps manage employee records, time-off requests, onboarding checklists, and team directories. Track attendance, manage leave balances, and maintain a complete employee lifecycle.",
    automation: "**Automations** let you create rules that trigger actions automatically. For example: auto-assign tasks when created, send notifications on status changes, or move tasks between columns. Set them up in **Dashboard → Automations**.",
    security: "RemoTeam uses enterprise-grade security: end-to-end encryption, SSO/SAML support, two-factor authentication, role-based access control, and SOC 2 compliance. Your data is encrypted at rest and in transit.",
    pricing: "RemoTeam offers three plans:\n• **Free** — Up to 5 members, basic features\n• **Pro** ($12/user/mo) — Unlimited members, advanced features, priority support\n• **Enterprise** — Custom pricing, SSO, dedicated support, SLA\n\nVisit the Pricing page for full details.",
    workspace: "A **Workspace** is your team's home on RemoTeam. It contains all your projects, channels, files, and members. You can create multiple workspaces for different teams or organizations, and switch between them easily.",
    analytics: "The **Analytics** dashboard gives you insights into team productivity, project progress, task completion rates, and time tracking. View charts, export reports, and identify bottlenecks.",
    integrations: "RemoTeam integrates with popular tools: Slack, GitHub, Google Workspace, Jira, Figma, Zoom, and more. Set up integrations in **Settings → Integrations** to sync your workflow.",
    getting_started: "Here's how to get started:\n1. **Create a workspace** for your team\n2. **Invite members** via email\n3. **Create your first project** and add tasks\n4. **Set up channels** for team communication\n5. **Explore features** like Calendar, Wiki, and AI Assistant\n\nNeed help with any of these steps?",
    features: "RemoTeam is an all-in-one platform with:\n• **Projects & Tasks** — Kanban, lists, timelines\n• **Chat & Messaging** — Channels, DMs, threads\n• **Calendar** — Scheduling & availability\n• **Files** — Shared drive & documents\n• **Wiki** — Knowledge base\n• **AI Assistant** — Smart automation\n• **HR** — People management\n• **Analytics** — Productivity insights\n• **Automations** — Workflow rules",
  }
};

export function matchAnswer(input) {
  const q = input.toLowerCase();
  const map = [
    [['project', 'create project', 'new project', 'start project'], 'project'],
    [['task', 'create task', 'add task', 'todo', 'kanban'], 'task'],
    [['team', 'invite', 'member', 'add people', 'add member', 'colleague'], 'team'],
    [['chat', 'message', 'messaging', 'channel', 'dm', 'direct message'], 'chat'],
    [['calendar', 'schedule', 'meeting', 'event', 'availability'], 'calendar'],
    [['file', 'upload', 'document', 'drive', 'storage', 'attachment'], 'files'],
    [['ai', 'assistant', 'artificial intelligence', 'smart', 'copilot'], 'ai'],
    [['wiki', 'knowledge', 'documentation', 'docs', 'guide', 'sop'], 'wiki'],
    [['hr', 'human resource', 'employee', 'leave', 'time off', 'onboard', 'attendance'], 'hr'],
    [['automat', 'rule', 'trigger', 'workflow', 'auto-assign'], 'automation'],
    [['security', 'encrypt', 'sso', 'saml', '2fa', 'two-factor', 'compliance', 'soc'], 'security'],
    [['pricing', 'price', 'plan', 'cost', 'free', 'pro', 'enterprise', 'subscription', 'pay'], 'pricing'],
    [['workspace', 'organization', 'company'], 'workspace'],
    [['analytics', 'report', 'insight', 'productivity', 'metric', 'chart', 'dashboard'], 'analytics'],
    [['integration', 'connect', 'slack', 'github', 'google', 'jira', 'figma', 'zoom', 'sync'], 'integrations'],
    [['start', 'begin', 'getting started', 'how to start', 'setup', 'set up', 'onboard', 'first step'], 'getting_started'],
    [['feature', 'what can', 'what does', 'offer', 'capability', 'overview', 'about remoteteam'], 'features'],
  ];
  for (const [keywords, key] of map) {
    if (keywords.some(k => q.includes(k))) return KNOWLEDGE.answers[key];
  }
  return "I can help with projects, tasks, team management, chat, calendar, files, wiki, AI assistant, HR, automations, analytics, integrations, pricing, and security. What would you like to know about?";
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderBubbleHtml(text) {
  return escapeHtml(String(text ?? ''))
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((\/[a-zA-Z0-9\-_/]*)\)/g, '<a href="$2" class="aig-link">$1</a>')
    .replace(/\n/g, '<br/>');
}

export default function AIGuide() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'bot', text: KNOWLEDGE.greeting }
  ]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const hideOnThisPage = ['/login', '/register', '/forgot-password'].includes(location.pathname);

  useEffect(() => {
    if (endRef.current) endRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing]);

  useEffect(() => {
    if (open && inputRef.current) inputRef.current.focus();
  }, [open]);

  useEffect(() => {
    const handler = (e) => {
      setOpen(true);
      if (e.detail?.question) send(e.detail.question);
    };
    window.addEventListener('rtm:ask-ai', handler);
    return () => window.removeEventListener('rtm:ask-ai', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleBubbleClick = (e) => {
    const a = e.target.closest('a.aig-link');
    if (!a) return;
    e.preventDefault();
    setOpen(false);
    navigate(a.getAttribute('href'));
  };

  const send = async (text) => {
    if (!text.trim()) return;
    const userMsg = text.trim();
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setInput('');
    setTyping(true);
    try {
      const res = await ai.guideChat({ message: userMsg, context: GUIDE_SYSTEM_PROMPT });
      const reply = res.data?.message;
      setMessages(prev => [...prev, { role: 'bot', text: reply || matchAnswer(userMsg) }]);
    } catch {
      setMessages(prev => [...prev, { role: 'bot', text: matchAnswer(userMsg) }]);
    } finally {
      setTyping(false);
    }
  };

  if (hideOnThisPage) return null;

  return (
    <>
      <style>{`
        .aig-fab {
          position: fixed; bottom: 24px; right: 24px; z-index: 9999;
          width: 56px; height: 56px; border-radius: 50%;
          background: linear-gradient(135deg, #1565C0, #1976D2);
          color: #fff; border: none; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          box-shadow: 0 4px 20px rgba(25,118,210,0.4);
          transition: transform 0.2s, box-shadow 0.2s;
        }
        .aig-fab:hover { transform: scale(1.08); box-shadow: 0 6px 28px rgba(25,118,210,0.5); }
        .aig-fab-pulse {
          position: absolute; inset: -4px; border-radius: 50%;
          border: 2px solid rgba(25,118,210,0.4);
          animation: aigPulse 2s infinite;
        }
        @keyframes aigPulse {
          0% { transform: scale(1); opacity: 1; }
          100% { transform: scale(1.4); opacity: 0; }
        }
        .aig-logo-mark {
          position: relative; width: 100%; height: 100%;
          display: flex; align-items: center; justify-content: center;
        }
        .aig-logo-mark img {
          width: 72%; height: 72%; border-radius: 50%; object-fit: cover;
          background: #fff; box-shadow: 0 0 0 2px rgba(255,255,255,0.9);
        }
        .aig-ai-badge {
          position: absolute; bottom: -2px; right: -2px;
          width: 20px; height: 20px; border-radius: 50%;
          background: #0d47a1; border: 2px solid #fff;
          display: flex; align-items: center; justify-content: center;
          color: #fff;
        }
        .aig-header-icon .aig-ai-badge { width: 16px; height: 16px; bottom: -3px; right: -3px; border-width: 2px; }
        .aig-avatar .aig-ai-badge { width: 12px; height: 12px; bottom: -2px; right: -2px; border-width: 1.5px; }

        .aig-panel {
          position: fixed; bottom: 92px; right: 24px; z-index: 9999;
          width: 380px; max-height: min(520px, calc(100vh - 116px));
          background: var(--bg); border: 1px solid var(--border);
          border-radius: 16px; display: flex; flex-direction: column;
          box-shadow: 0 20px 60px rgba(0,0,0,0.15);
          animation: aigSlideUp 0.25s ease-out;
          overflow: hidden;
        }
        @keyframes aigSlideUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .aig-header {
          padding: 16px 20px; display: flex; align-items: center; justify-content: space-between;
          background: linear-gradient(135deg, #1565C0, #1976D2);
          color: #fff; flex-shrink: 0;
        }
        .aig-header-left { display: flex; align-items: center; gap: 10px; min-width: 0; overflow: hidden; }
        .aig-header-icon {
          width: 36px; height: 36px; border-radius: 50%; flex-shrink: 0;
          background: rgba(255,255,255,0.2); display: flex;
          align-items: center; justify-content: center;
        }
        .aig-header-left > div:last-child { min-width: 0; }
        .aig-header h3 { margin: 0; font-size: 15px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .aig-header p { margin: 0; font-size: 11px; opacity: 0.85; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .aig-close {
          background: rgba(255,255,255,0.25); border: 1px solid rgba(255,255,255,0.35); color: #fff;
          width: 32px; height: 32px; border-radius: 50%; cursor: pointer; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          transition: background 0.15s;
        }
        .aig-close:hover { background: rgba(255,255,255,0.4); }

        .aig-body {
          flex: 1; overflow-y: auto; padding: 16px;
          display: flex; flex-direction: column; gap: 12px;
          min-height: 0;
        }
        .aig-body::-webkit-scrollbar { width: 4px; }
        .aig-body::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.12); border-radius: 4px; }

        .aig-msg { display: flex; gap: 8px; max-width: 92%; }
        .aig-msg.bot { align-self: flex-start; }
        .aig-msg.user { align-self: flex-end; flex-direction: row-reverse; }

        .aig-avatar {
          width: 28px; height: 28px; border-radius: 50%; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          font-size: 13px;
        }
        .aig-msg.bot .aig-avatar { background: rgba(25,118,210,0.1); color: #1976D2; }
        .aig-msg.user .aig-avatar { background: var(--bg3); color: var(--text2); }

        .aig-bubble {
          padding: 10px 14px; border-radius: 14px;
          font-size: 13px; line-height: 1.6; color: var(--text);
          white-space: pre-wrap;
        }
        .aig-msg.bot .aig-bubble {
          background: var(--bg2); border: 1px solid var(--border);
          border-bottom-left-radius: 4px;
        }
        .aig-msg.user .aig-bubble {
          background: #1976D2; color: #fff; border: none;
          border-bottom-right-radius: 4px;
        }
        .aig-bubble strong { font-weight: 700; }
        .aig-bubble a.aig-link { color: #1565C0; font-weight: 700; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
        .aig-msg.user .aig-bubble a.aig-link { color: #fff; }

        .aig-typing { display: flex; gap: 4px; padding: 10px 14px; }
        .aig-typing span {
          width: 6px; height: 6px; border-radius: 50%; background: var(--text3);
          animation: aigBounce 1.2s infinite;
        }
        .aig-typing span:nth-child(2) { animation-delay: 0.15s; }
        .aig-typing span:nth-child(3) { animation-delay: 0.3s; }
        @keyframes aigBounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-6px); }
        }

        .aig-suggestions {
          display: flex; flex-wrap: wrap; gap: 6px; padding: 0 16px 8px;
          flex-shrink: 0;
        }
        .aig-sug {
          padding: 6px 12px; border-radius: 20px; font-size: 12px;
          background: var(--bg2); border: 1px solid var(--border);
          color: var(--text2); cursor: pointer; transition: all 0.15s;
          font-family: inherit;
        }
        .aig-sug:hover { border-color: #1976D2; color: #1976D2; background: rgba(25,118,210,0.05); }

        .aig-input-row {
          display: flex; gap: 8px; padding: 12px 16px;
          border-top: 1px solid var(--border); flex-shrink: 0;
          align-items: center;
        }
        .aig-input {
          flex: 1; padding: 10px 14px; border-radius: 24px;
          border: 1px solid var(--border); background: var(--bg2);
          color: var(--text); font-size: 13px; outline: none;
          font-family: inherit; transition: border-color 0.15s;
        }
        .aig-input:focus { border-color: #1976D2; }
        .aig-input::placeholder { color: var(--text3); }

        .aig-send {
          width: 36px; height: 36px; border-radius: 50%;
          background: #1976D2; color: #fff; border: none;
          cursor: pointer; display: flex; align-items: center;
          justify-content: center; flex-shrink: 0; transition: background 0.15s;
        }
        .aig-send:hover { background: #1565C0; }
        .aig-send:disabled { background: var(--bg3); color: var(--text3); cursor: default; }

        @media (max-width: 480px) {
          .aig-panel { right: 8px; left: 8px; width: auto; bottom: 80px; max-height: 70vh; }
          .aig-fab { bottom: 16px; right: 16px; width: 50px; height: 50px; }
        }
      `}</style>

      {!open && (
        <button className="aig-fab" onClick={() => setOpen(true)} aria-label="Open AI Guide">
          <div className="aig-fab-pulse" />
          <div className="aig-logo-mark">
            <img src="/remoteteam-logo.png" alt="" />
            <span className="aig-ai-badge"><Sparkles size={11} /></span>
          </div>
        </button>
      )}

      {open && (
        <div className="aig-panel">
          <div className="aig-header">
            <div className="aig-header-left">
              <div className="aig-header-icon">
                <div className="aig-logo-mark">
                  <img src="/remoteteam-logo.png" alt="" />
                  <span className="aig-ai-badge"><Sparkles size={8} /></span>
                </div>
              </div>
              <div>
                <h3>AI Guide</h3>
                <p>Ask me anything about RemoTeam</p>
              </div>
            </div>
            <button className="aig-close" onClick={() => setOpen(false)} aria-label="Close">
              <X size={18} />
            </button>
          </div>

          <div className="aig-body" onClick={handleBubbleClick}>
            {messages.map((m, i) => (
              <div key={i} className={`aig-msg ${m.role === 'bot' ? 'bot' : 'user'}`}>
                <div className="aig-avatar">
                  {m.role === 'bot' ? (
                    <div className="aig-logo-mark">
                      <img src="/remoteteam-logo.png" alt="" />
                      <span className="aig-ai-badge"><Sparkles size={6} /></span>
                    </div>
                  ) : <User size={15} />}
                </div>
                <div className="aig-bubble" dangerouslySetInnerHTML={{ __html: renderBubbleHtml(m.text) }} />
              </div>
            ))}
            {typing && (
              <div className="aig-msg bot">
                <div className="aig-avatar">
                  <div className="aig-logo-mark">
                    <img src="/remoteteam-logo.png" alt="" />
                    <span className="aig-ai-badge"><Sparkles size={6} /></span>
                  </div>
                </div>
                <div className="aig-bubble">
                  <div className="aig-typing"><span /><span /><span /></div>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {messages.length <= 2 && (
            <div className="aig-suggestions">
              {KNOWLEDGE.suggestions.map((s, i) => (
                <button key={i} className="aig-sug" onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          )}

          <form className="aig-input-row" onSubmit={e => { e.preventDefault(); send(input); }}>
            <input
              ref={inputRef}
              className="aig-input"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Ask RemoTeam AI..."
              disabled={typing}
            />
            <button className="aig-send" type="submit" disabled={!input.trim() || typing}>
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
