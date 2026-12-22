from django.urls import path, include

urlpatterns = [
    # Chat: channels, direct-messages, messages (also legacy /rooms/)
    path('', include('apps.chat.urls')),
    # Workspaces, Projects, Subtasks
    path('', include('apps.workspaces.urls')),
    path('', include('apps.projects.urls')),
    # Notifications & Invites
    path('', include('apps.notifications.urls')),
    # HR (employee profiles, jobs, payroll)
    path('', include('apps.hr.urls')),
    # Time tracker — /api/time-entries/ (timer, entries, settings, team)
    path('', include('apps.timetracking.urls')),
    # Wiki articles + revisions — /api/wiki-articles/
    path('wiki-', include('apps.wiki.urls')),
    # Automation rules — /api/automation-rules/
    path('automation-', include('apps.automation.urls')),
    # OKR (objectives, key results)
    path('', include('apps.okr.urls')),
    # Calendar events — /api/calendar-events/
    path('', include('apps.events.urls')),
    path('', include('apps.meetings.urls')),
    # Work plans (shared with the workspace) — /api/work-plans/, /api/work-plan-items/
    path('', include('apps.workplans.urls')),
    # Notepad — /api/notes/
    path('', include('apps.notes.urls')),
    # Trash: deleted projects, tasks and wiki pages, kept 30 days — /api/trash/
    path('', include('apps.trash.urls')),
    # Game Room — /api/games/summary|leaderboard|scores|settings|prefs/
    path('', include('apps.games.urls')),
    # Polls: quick team votes — /api/polls/
    path('', include('apps.polls.urls')),
    # Surveys: several questions, answered once per person — /api/surveys/
    path('', include('apps.surveys.urls')),
    # TalentVerify AI: recruitment, bulk candidate upload, assessments, verification
    path('', include('apps.recruitment.urls')),
    # Presence
    path('', include('apps.presence.urls')),
    # Integrations
    path('', include('apps.integrations.urls')),
    # Feedback
    path('', include('apps.feedback.urls')),
    # File attachments & friend requests
    path('', include('apps.communications.urls')),
    # Public contact form — /api/contact-messages/
    path('contact-', include('apps.contact.urls')),
]
