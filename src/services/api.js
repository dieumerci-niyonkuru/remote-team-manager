import axios from 'axios';

// VITE_API_BASE_URL can be set at Vite build-time for separate-domain setups.
// Default (/api) works for:
//   • Combined Railway deployment  — Django serves the React build, same origin
//   • Netlify deployment           — netlify.toml proxies /api/* to Railway
//   • Local dev                    — Vite proxies /api/* to :8000
// Use || (not ??) so that an empty-string env var also falls back to '/api'.
const BASE = import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({ baseURL: BASE, headers: { 'Content-Type': 'application/json' } });

// Attach JWT token to every request
api.interceptors.request.use(cfg => {
  const t = localStorage.getItem('rtm_access');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

// Unified response interceptor: unwrap data envelope + handle 401 token refresh
api.interceptors.response.use(
  r => {
    // Unwrap { data: ... } envelope returned by the backend
    if (r.data && typeof r.data === 'object' && 'data' in r.data) {
      // Keep the server's sentence (e.g. "Test message sent to Slack.") for toasts,
      // and any other top-level keys (e.g. email_ready) on r.meta.
      const { data, message, ...rest } = r.data;
      if (typeof message === 'string') r.message = message;
      r.meta = rest;
      r.data = data;
    }
    return r;
  },
  async err => {
    if (err.response?.status === 401 && !err.config._retry) {
      err.config._retry = true;
      const refresh = localStorage.getItem('rtm_refresh');
      if (refresh) {
        try {
          const { data } = await axios.post(`${BASE}/auth/token/refresh/`, { refresh });
          localStorage.setItem('rtm_access', data.access);
          // Refresh tokens rotate server-side (SIMPLE_JWT.ROTATE_REFRESH_TOKENS) —
          // the old one is blacklisted the moment this response comes back, so
          // the new one must replace it or the next refresh attempt 401s.
          if (data.refresh) localStorage.setItem('rtm_refresh', data.refresh);
          err.config.headers.Authorization = `Bearer ${data.access}`;
          return api(err.config);
        } catch {
          localStorage.removeItem('rtm_access');
          localStorage.removeItem('rtm_refresh');
          // An invitation page handles signing in itself; sending it to
          // /login would lose the invitation.
          if (!/^\/(join|apply)\//.test(window.location.pathname)) window.location.href = '/login';
        }
      }
    }

    // Attach a user-friendly message for UI consumption
    const status = err.response?.status;
    const serverMsg = err.response?.data?.message || err.response?.data?.detail || err.response?.data?.error;
    if (!err.friendlyMessage) {
      if (!err.response) {
        err.friendlyMessage = 'Unable to connect to the server. Please check your internet connection.';
      } else if (status === 400) {
        err.friendlyMessage = serverMsg || 'Please check your input and try again.';
      } else if (status === 403) {
        err.friendlyMessage = 'You don\'t have permission to do this.';
      } else if (status === 404) {
        err.friendlyMessage = 'The requested item was not found.';
      } else if (status === 409) {
        err.friendlyMessage = serverMsg || 'This conflicts with existing data. Please refresh and try again.';
      } else if (status === 429) {
        err.friendlyMessage = 'Too many requests. Please wait a moment and try again.';
      } else if (status >= 500) {
        err.friendlyMessage = 'Server error. Our team has been notified. Please try again later.';
      } else {
        err.friendlyMessage = serverMsg || 'Something went wrong. Please try again.';
      }
    }

    return Promise.reject(err);
  }
);

export const auth = {
  register: d => (d instanceof FormData
    ? api.post('/auth/register/', d, { headers: { 'Content-Type': 'multipart/form-data' } })
    : api.post('/auth/register/', d)),
  login: d => api.post('/auth/login/', d),
  me: () => api.get('/auth/me/'),
  updateProfile: d => (d instanceof FormData
    ? api.patch('/auth/me/', d, { headers: { 'Content-Type': 'multipart/form-data' } })
    : api.patch('/auth/me/', d)),
  logout: r => api.post('/auth/logout/', { refresh: r }),
  changePassword: d => api.patch('/auth/change-password/', d),
};

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };
export const ws = {
  list: () => api.get('/workspaces/'),
  // FormData when a picture is included (the logo).
  create: d => (d instanceof FormData ? api.post('/workspaces/', d, multipart) : api.post('/workspaces/', d)),
  get: id => api.get(`/workspaces/${id}/`),
  update: (id, d) => (d instanceof FormData ? api.patch(`/workspaces/${id}/`, d, multipart) : api.patch(`/workspaces/${id}/`, d)),
  templates: (params = {}) => api.get('/workspaces/templates/', { params }),
  suggest: d => api.post('/workspaces/suggest/', d),
  delete: id => api.delete(`/workspaces/${id}/`),
  members: id => api.get(`/workspaces/${id}/members/`),
  invite: (id, d) => api.post(`/workspaces/${id}/invite/`, d),
  removeMember: (id, uid) => api.delete(`/workspaces/${id}/members/${uid}/`),
  updateMember: (id, uid, d) => api.patch(`/workspaces/${id}/members/${uid}/`, d),
  activity: id => api.get(`/workspaces/${id}/activity/`),
};

export const proj = {
  list: wid => api.get('/projects/', { params: { workspace: wid } }),
  create: (wid, d) => api.post('/projects/', { ...d, workspace: wid }),
  update: (wid, id, d) => api.patch(`/projects/${id}/`, d),
  delete: (wid, id) => api.delete(`/projects/${id}/`),
};

export const task = {
  list: (wid, pid, p) => api.get('/tasks/', { params: { ...p, workspace: wid, project: pid } }),
  create: (wid, pid, d) => api.post('/tasks/', { ...d, project: pid }),
  update: (wid, pid, id, d) => api.patch(`/tasks/${id}/`, d),
  delete: (wid, pid, id) => api.delete(`/tasks/${id}/`),
  subtasks: (wid, pid, id) => api.get(`/tasks/${id}/subtasks/`),
  addSubtask: (wid, pid, id, d) => api.post(`/tasks/${id}/add_subtask/`, d),
  updateSubtask: (wid, pid, tid, id, d) => api.patch(`/tasks/${tid}/subtasks/${id}/`, d),
  logTime: (wid, pid, id, d) => api.post(`/tasks/${id}/timelogs/`, d),
};

// Chat: channels and direct messages in a workspace. Messages come a page at
// a time (newest page first, each page oldest first); live changes arrive over
// /ws/chat/<room id>/.
export const chat = {
  channels: wid => api.get('/channels/', { params: { workspace: wid } }),
  browse: wid => api.get('/channels/', { params: { workspace: wid, all: true } }),
  createChannel: d => api.post('/channels/', d),
  starterChannels: wid => api.post('/channels/starter/', { workspace: wid }),
  updateChannel: (id, d) => api.patch(`/channels/${id}/`, d),
  archiveChannel: id => api.post(`/channels/${id}/archive/`),
  unarchiveChannel: id => api.post(`/channels/${id}/unarchive/`),
  files: (id, type) => api.get(`/channels/${id}/files/`, { params: type ? { type } : {} }),
  links: id => api.get(`/channels/${id}/links/`),
  // Files, links or pins from every conversation you're in: kind is files, links or pins.
  shared: (wid, kind, params = {}) => api.get('/messages/shared/', { params: { workspace: wid, kind, ...params } }),
  forward: (msgId, roomId, comment) => api.post(`/messages/${msgId}/forward/`, { room: roomId, comment }),
  // The preview card of a link in a message: {url, title, description, image, site_name} or null.
  preview: (msgId, url) => api.get(`/messages/${msgId}/preview/`, { params: { url } }),
  markUnread: (channelId, messageId) => api.post(`/channels/${channelId}/unread/`, { message_id: messageId }),
  deleteChannel: id => api.delete(`/channels/${id}/`),
  joinChannel: id => api.post(`/channels/${id}/join/`),
  leaveChannel: id => api.post(`/channels/${id}/leave/`),
  addPeople: (id, userIds) => api.post(`/channels/${id}/add/`, { user_ids: userIds }),
  messages: params => api.get('/messages/', { params }),
  sendMessage: d => api.post('/messages/', d),
  dms: wid => api.get('/direct-messages/', { params: wid ? { workspace: wid } : {} }),
  createDm: d => api.post('/direct-messages/', d),
  addReaction: (id, emoji) => api.post(`/messages/${id}/react/`, { emoji }),
  editMessage: (id, content) => api.patch(`/messages/${id}/`, { content }),
  deleteMessage: id => api.delete(`/messages/${id}/`),
  pinMessage: id => api.post(`/messages/${id}/pin/`),
  saveMessage: id => api.post(`/messages/${id}/save/`),
  saved: wid => api.get('/messages/saved/', { params: wid ? { workspace: wid } : {} }),
  markRead: (channelId, messageId) => api.post(`/channels/${channelId}/read/`, messageId ? { message_id: messageId } : {}),
  pinnedMessages: channelId => api.get(`/channels/${channelId}/pinned/`),
  searchMessages: (channelId, q) => api.get(`/channels/${channelId}/search/`, { params: { q } }),
  thread: msgId => api.get(`/messages/${msgId}/thread/`),
  uploadFile: d => api.post('/file-attachments/', d, { headers: { 'Content-Type': 'multipart/form-data' } }),
};

// Time tracker: your own timer and entries per workspace (admins can also
// read the team's). Changes arrive live over /ws/time/<workspace id>/.
export const timeTracker = {
  list: (wid, params = {}) => api.get('/time-entries/', { params: { workspace: wid, ...params } }),
  add: d => api.post('/time-entries/', d),
  update: (id, d) => api.patch(`/time-entries/${id}/`, d),
  remove: id => api.delete(`/time-entries/${id}/`),
  current: () => api.get('/time-entries/current/'),
  start: d => api.post('/time-entries/start/', d),
  stop: () => api.post('/time-entries/stop/'),
  summary: wid => api.get('/time-entries/summary/', { params: { workspace: wid } }),
  team: wid => api.get('/time-entries/team/', { params: { workspace: wid } }),
  settings: wid => api.get('/time-entries/settings/', { params: { workspace: wid } }),
  saveSettings: (wid, d) => api.patch('/time-entries/settings/', { ...d, workspace: wid }),
  reminders: wid => api.post('/time-entries/reminders/', { workspace: wid }),
};

export const hr = {
  // Pass the workspace: without it you'd get every workspace you're in.
  employees: (wid) => api.get('/employee-profiles/', { params: wid ? { workspace: wid } : {} }),
  createEmployee: d => api.post('/employee-profiles/', d),
  jobs: (wid) => api.get('/job-postings/', { params: wid ? { workspace: wid } : {} }),
  createJob: d => api.post('/job-postings/', d),
  updateJob: (id, d) => api.patch(`/job-postings/${id}/`, d),
  deleteJob: id => api.delete(`/job-postings/${id}/`),
  payroll: () => api.get('/payroll/'),
};

// Time off is shared with the workspace; changes also arrive live over
// /ws/time-off/<workspace id>/.
export const timeOff = {
  list: (wid) => api.get('/leave-requests/', { params: { workspace: wid } }),
  create: (d) => api.post('/leave-requests/', d),
  update: (id, d) => api.patch(`/leave-requests/${id}/`, d),
  approve: (id) => api.post(`/leave-requests/${id}/approve/`),
  decline: (id, note) => api.post(`/leave-requests/${id}/decline/`, { note }),
  cancel: (id) => api.post(`/leave-requests/${id}/cancel/`),
  remove: (id) => api.delete(`/leave-requests/${id}/`),
};

export const files = {
  list: params => api.get('/file-attachments/', { params }),
  upload: d => api.post('/file-attachments/', d, { headers: { 'Content-Type': 'multipart/form-data' } }),
  delete: id => api.delete(`/file-attachments/${id}/`),
};

export const contact = {
  send: d => api.post('/contact-messages/', d),
};

// Work plans are shared with the whole workspace; changes also arrive live
// over /ws/work-plans/<workspace id>/.
export const workPlans = {
  list: (wid) => api.get('/work-plans/', { params: { workspace: wid } }),
  create: (d) => api.post('/work-plans/', d),
  update: (id, d) => api.patch(`/work-plans/${id}/`, d),
  remove: (id) => api.delete(`/work-plans/${id}/`),
  addItem: (d) => api.post('/work-plan-items/', d),
  updateItem: (id, d) => api.patch(`/work-plan-items/${id}/`, d),
  removeItem: (id) => api.delete(`/work-plan-items/${id}/`),
};

export const ai = {
  suggestTasks: (prompt, projectId) => api.post('/ai-suggestions/', { prompt, project_id: projectId || undefined }),
  // Pass the workspace id: without it the backend totals every workspace
  // the user belongs to, so the dashboard mixed teams together.
  summary: (wid) => api.get('/ai-suggestions/summary/', { params: wid ? { workspace: wid } : {} }),
  write: d => api.post('/ai-suggestions/write/', d),
  insights: (wid) => api.get('/ai-suggestions/insights/', { params: wid ? { workspace: wid } : {} }),
  chat: d => api.post('/ai-suggestions/chat/', d),
  guideChat: d => api.post('/ai-suggestions/guide-chat/', d),
};

export const automation = {
  list: () => api.get('/automation-rules/'),
  create: d => api.post('/automation-rules/', d),
  update: (id, d) => api.patch(`/automation-rules/${id}/`, d),
  delete: id => api.delete(`/automation-rules/${id}/`),
};

// Trash: deleted projects, tasks and wiki pages wait here for 30 days, then
// they're deleted for good. kind is 'project', 'task' or 'wiki'. (Deleted
// notes are private, so they stay in the notes trash below.)
export const trash = {
  list: wid => api.get('/trash/', { params: { workspace: wid } }),
  restore: (wid, kind, id) => api.post('/trash/restore/', { workspace: wid, kind, id }),
  remove: (wid, kind, id) => api.post('/trash/delete/', { workspace: wid, kind, id }),
  empty: wid => api.post('/trash/empty/', { workspace: wid }),
};

// Notepad: your own notes, optionally shared with the workspace to read.
export const notes = {
  list: (wid, params = {}) => api.get('/notes/', { params: { workspace: wid, ...params } }),
  get: id => api.get(`/notes/${id}/`),
  create: d => api.post('/notes/', d),
  update: (id, d) => api.patch(`/notes/${id}/`, d),
  remove: id => api.delete(`/notes/${id}/`),
  trash: id => api.post(`/notes/${id}/trash/`),
  restore: id => api.post(`/notes/${id}/restore/`),
  duplicate: id => api.post(`/notes/${id}/duplicate/`),
  emptyTrash: wid => api.post('/notes/empty_trash/', { workspace: wid }),
};

// Polls: quick team votes, shared with everyone in the workspace.
export const polls = {
  list: wid => api.get('/polls/', { params: { workspace: wid } }),
  get: id => api.get(`/polls/${id}/`),
  create: d => api.post('/polls/', d),
  update: (id, d) => api.patch(`/polls/${id}/`, d),
  remove: id => api.delete(`/polls/${id}/`),
  vote: (id, options) => api.post(`/polls/${id}/vote/`, { options }),
  close: id => api.post(`/polls/${id}/close/`),
};

// Surveys: several questions, answered once per person; results for the asker and managers.
export const surveys = {
  list: wid => api.get('/surveys/', { params: { workspace: wid } }),
  get: id => api.get(`/surveys/${id}/`),
  create: d => api.post('/surveys/', d),
  update: (id, d) => api.patch(`/surveys/${id}/`, d),
  remove: id => api.delete(`/surveys/${id}/`),
  respond: (id, answers) => api.post(`/surveys/${id}/respond/`, { answers }),
  close: id => api.post(`/surveys/${id}/close/`),
  reopen: id => api.post(`/surveys/${id}/reopen/`),
};

// Game Room: five quick games and a workspace leaderboard.
export const games = {
  summary: wid => api.get('/games/summary/', { params: { workspace: wid } }),
  leaderboard: (wid, game, period = 'week') => api.get('/games/leaderboard/', { params: { workspace: wid, game, period } }),
  submit: (wid, game, detail) => api.post('/games/scores/', { workspace: wid, game, detail }),
  setEnabled: (wid, enabled) => api.patch('/games/settings/', { workspace: wid, enabled }),
  setPrefs: (wid, prefs) => api.patch('/games/prefs/', { workspace: wid, ...prefs }),
};

// AI Candidate Screening: vacancies, approved criteria, application channels and candidates.
const R = '/recruitment';
export const recruitment = {
  team: wid => api.get(`${R}/team/`, { params: { workspace: wid } }),
  addMember: (wid, user, role) => api.post(`${R}/team/`, { workspace: wid, user, role }),
  removeMember: id => api.delete(`${R}/team/${id}/`),
  vacancies: wid => api.get(`${R}/vacancies/`, { params: { workspace: wid } }),
  createVacancy: d => api.post(`${R}/vacancies/`, d),
  vacancy: id => api.get(`${R}/vacancies/${id}/`),
  updateVacancy: (id, d) => api.patch(`${R}/vacancies/${id}/`, d),
  deleteVacancy: id => api.delete(`${R}/vacancies/${id}/`),
  saveRequirements: (id, requirements) => api.put(`${R}/vacancies/${id}/requirements/`, { requirements }),
  suggestRequirements: id => api.post(`${R}/vacancies/${id}/suggest-requirements/`),
  approveCriteria: (id, note) => api.post(`${R}/vacancies/${id}/criteria/approve/`, { note }),
  criteriaVersions: id => api.get(`${R}/vacancies/${id}/criteria/versions/`),
  discardDraft: id => api.post(`${R}/vacancies/${id}/criteria/discard/`),
  saveForm: (id, fields) => api.put(`${R}/vacancies/${id}/form/`, { fields }),
  upload: (id, form, onUploadProgress) => api.post(`${R}/vacancies/${id}/upload/`, form, {
    headers: { 'Content-Type': 'multipart/form-data' }, onUploadProgress, timeout: 0 }),
  importJob: id => api.get(`${R}/imports/${id}/`),
  confirmImport: (id, groups) => api.post(`${R}/imports/${id}/confirm/`, { groups }),
  processImport: id => api.post(`${R}/imports/${id}/process/`, { limit: 6 }, { timeout: 0 }),
  readPending: id => api.post(`${R}/vacancies/${id}/read-pending/`, { limit: 4 }, { timeout: 0 }),
  responses: id => api.get(`${R}/vacancies/${id}/responses/`),
  showOnJobPostings: (id, applyUrl) => api.post(`${R}/vacancies/${id}/job-posting/`, { apply_url: applyUrl }),
  removeFromJobPostings: id => api.delete(`${R}/vacancies/${id}/job-posting/`),
  sheet: (id, body) => api.post(`${R}/vacancies/${id}/sheet/`, body,
    body instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined),
  syncSheet: id => api.post(`${R}/vacancies/${id}/sheet-sync/`),
  candidates: (id, params) => api.get(`${R}/vacancies/${id}/candidates/`, { params }),
  bulkMove: (id, d) => api.post(`${R}/vacancies/${id}/move/`, d),
  vacancyVerifications: id => api.get(`${R}/vacancies/${id}/verifications/`),
  events: id => api.get(`${R}/vacancies/${id}/events/`),
  exportCsv: id => api.get(`${R}/vacancies/${id}/export/`, { responseType: 'blob' }),
  candidate: id => api.get(`${R}/candidates/${id}/`),
  updateCandidate: (id, d) => api.patch(`${R}/candidates/${id}/`, d),
  setStage: (id, stage, reason) => api.post(`${R}/candidates/${id}/stage/`, { stage, reason }),
  addNote: (id, text) => api.post(`${R}/candidates/${id}/notes/`, { text }),
  explain: id => api.post(`${R}/candidates/${id}/explain/`, null, { timeout: 0 }),
  review: (id, d) => api.post(`${R}/candidates/${id}/reviews/`, d),
  interviewQuestions: id => api.post(`${R}/candidates/${id}/interview-questions/`, null, { timeout: 0 }),
  interviews: wid => api.get(`${R}/interviews/`, { params: { workspace: wid } }),
  bookInterview: (id, d) => api.post(`${R}/candidates/${id}/interviews/`, d),
  updateInterview: (id, d) => api.patch(`${R}/interviews/${id}/`, d),
  requestVerification: (id, d) => api.post(`${R}/candidates/${id}/verifications/`, d),
  recordVerification: (id, d) => api.patch(`${R}/verifications/${id}/`, d),
  downloadDocument: id => api.get(`${R}/documents/${id}/download/`, { responseType: 'blob' }),
  moveDocument: (id, candidate) => api.post(`${R}/documents/${id}/move/`, { candidate }),
  rereadDocument: id => api.post(`${R}/documents/${id}/reread/`, null, { timeout: 0 }),
  // The public application page: no sign-in.
  publicJob: token => axios.get(`${BASE}${R}/apply/${token}/`),
  apply: (token, form) => axios.post(`${BASE}${R}/apply/${token}/`, form),
};

export const integrations = {
  list: wid => api.get('/integrations/', { params: { workspace: wid } }),
  connect: d => api.post('/integrations/', d),
  update: (id, d) => api.patch(`/integrations/${id}/`, d),
  delete: id => api.delete(`/integrations/${id}/`),
  test: id => api.post(`/integrations/${id}/test/`),
};

export const wiki = {
  // wid keeps the list to one workspace (without it, every workspace you're in).
  list: (q, wid) => api.get('/wiki-articles/', { params: { ...(q ? { q } : {}), ...(wid ? { workspace: wid } : {}) } }),
  get: id => api.get(`/wiki-articles/${id}/`),
  create: d => api.post('/wiki-articles/', d),
  update: (id, d) => api.patch(`/wiki-articles/${id}/`, d),
  delete: id => api.delete(`/wiki-articles/${id}/`),
  revisions: articleId => api.get(`/wiki-articles/${articleId}/revisions/`),
  restore: (articleId, revisionId) => api.post(`/wiki-articles/${articleId}/revisions/${revisionId}/restore/`),
};

export const calls = {
  initiate: (room_id, user_ids = []) => api.post('/calls/initiate/', { room_id, user_ids }),
  // Whether you may join a call, and its title, before joining.
  check: room_id => api.get('/calls/check/', { params: { room: room_id } }),
};

// Who's online in your workspaces, and your own status: away, a status
// line that can clear itself, paused notifications and working hours.
export const presence = {
  onlineUsers: () => api.get('/presence/online_users/'),
  heartbeat: () => api.post('/presence/heartbeat/'),
  me: () => api.get('/presence/me/'),
  // Any of: away, status_text, status_icon, status_expires_at,
  // notifications_paused_until, work {start, end, days, timezone, pause_outside_hours}.
  updateMe: d => api.patch('/presence/me/', d),
};

// Invitations: links to share, email invitations, and joining with either.
export const invites = {
  received: () => api.get('/invites/received/'),
  sent: (wid) => api.get('/invites/sent/', { params: wid ? { workspace: wid } : {} }),
  generateLink: (d) => api.post('/invites/generate_link/', d),
  send: (d) => api.post('/invites/send/', d),
  preview: (token) => api.get('/invites/preview/', { params: { token } }),
  joinByToken: (token) => api.post('/invites/join_by_token/', { token }),
  accept: (id) => api.post(`/invites/${id}/accept/`),
  reject: (id) => api.post(`/invites/${id}/reject/`),
  delete: (id) => api.delete(`/invites/${id}/`),
};

export const notifications = {
  list: () => api.get('/notifications/'),
  markRead: id => api.post(`/notifications/${id}/mark_read/`),
  markAllRead: () => api.post('/notifications/mark_all_read/'),
  delete: id => api.delete(`/notifications/${id}/`),
};

// Search everything you can open. `workspace` limits it to one workspace;
// ask() is the AI helper ({ q, workspace, pages }).
export const search = {
  global: (q, params = {}) => api.get('/search/', { params: { q, ...params } }),
  ask: body => api.post('/search/ask/', body),
};

export const okr = {
  objectives: () => api.get('/objectives/'),
  createObjective: d => api.post('/objectives/', d),
  updateObjective: (id, d) => api.patch(`/objectives/${id}/`, d),
  deleteObjective: id => api.delete(`/objectives/${id}/`),
  keyResults: objectiveId => api.get('/key-results/', { params: { objective: objectiveId } }),
  createKeyResult: (objectiveId, d) => api.post('/key-results/', { ...d, objective: objectiveId }),
  updateKeyResult: (id, d) => api.patch(`/key-results/${id}/`, d),
  deleteKeyResult: id => api.delete(`/key-results/${id}/`),
};

export const taskComments = {
  list: taskId => api.get('/comments/', { params: { task: taskId } }),
  create: (taskId, content) => api.post('/comments/', { task: taskId, content }),
  delete: id => api.delete(`/comments/${id}/`),
};

export const taskReactions = {
  list: taskId => api.get('/reactions/', { params: { task: taskId } }),
  create: (taskId, emoji) => api.post('/reactions/', { task: taskId, emoji }),
  delete: id => api.delete(`/reactions/${id}/`),
};

export const calendarEvents = {
  list: wid => api.get('/calendar-events/', { params: { workspace: wid } }),
  create: (wid, d) => api.post('/calendar-events/', { ...d, workspace: wid }),
  update: (id, d) => api.patch(`/calendar-events/${id}/`, d),
  delete: id => api.delete(`/calendar-events/${id}/`),
};

export const meetingNotes = {
  list: wid => api.get('/meeting-notes/', { params: { workspace: wid } }),
  create: (wid, d) => api.post('/meeting-notes/', { ...d, workspace: wid }),
  update: (id, d) => api.patch(`/meeting-notes/${id}/`, d),
  delete: id => api.delete(`/meeting-notes/${id}/`),
};

export const unwrapData = res => {
  if (!res) return [];
  const d = res.data;
  if (d && typeof d === 'object') {
    if ('results' in d) return d.results;
    if (Array.isArray(d)) return d;
    return d;
  }
  return [];
};

export default api;
