"""Starting points for a new workspace.

Each template sets up real starter work: projects with a few tasks (some
with due dates) and chat channels. `kinds` and `purposes` say who it suits,
so the "new workspace" questions can recommend the right ones. Icons are
lucide-react icon names.
"""
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

PURPOSES = ('projects', 'chat', 'meetings', 'docs', 'hr', 'support', 'sales', 'time', 'school', 'personal')

CATEGORIES = ('Business', 'Engineering', 'Design & content', 'Marketing & sales', 'Support & operations',
              'People', 'School', 'Personal & community')


def T(id, name, desc, icon, category, kinds, purposes, projects=(), channels=('general',)):
    return {'id': id, 'name': name, 'description': desc, 'icon': icon, 'category': category,
            'kinds': list(kinds), 'purposes': list(purposes), 'projects': list(projects), 'channels': list(channels)}


def P(name, desc, tasks):
    """tasks: titles, or (title, due in N days)."""
    return {'name': name, 'description': desc,
            'tasks': [t if isinstance(t, tuple) else (t, None) for t in tasks]}


ALL_KINDS = ('company', 'startup', 'school', 'nonprofit', 'freelance', 'personal', 'other')
TEAMS = ('company', 'startup', 'nonprofit', 'other')

TEMPLATES = [
    T('blank', 'Blank workspace', 'Start empty and set it up your way.', 'Square', 'Business',
      ALL_KINDS, (), (), ('general',)),
    T('team-hub', 'Remote team hub', 'Daily check-ins, team meetings and one place for decisions.', 'Globe', 'Business',
      TEAMS, ('chat', 'meetings', 'docs'), [
          P('Team rhythm', 'How the team works together week to week', [
              ('Agree on the hours everyone is online', 3), 'Set up a weekly team meeting', 'Write down how we make decisions',
              'Share everyone’s time zones']),
          P('Team wiki', 'Things everyone should know', ['Write a welcome page for new people', 'List the tools we use and who owns them']),
      ], ('general', 'announcements', 'random')),
    T('software', 'Software team', 'Plan releases, fix bugs and review code together.', 'Code', 'Engineering',
      ('company', 'startup', 'freelance', 'other'), ('projects', 'chat', 'docs', 'time'), [
          P('Product roadmap', 'What we are building next', [
              ('Write the plan for the next release', 5), 'Break the top feature into tasks', 'Agree on the code review checklist',
              ('Set up the next two-week work plan', 2)]),
          P('Bugs and fixes', 'Problems people found', ['Sort the open bugs by how bad they are', 'Fix the worst bug first', 'Add tests for fixed bugs']),
      ], ('general', 'dev', 'releases')),
    T('startup', 'Startup launch', 'Build the first version, talk to customers and get ready to launch.', 'Rocket', 'Business',
      ('startup', 'company'), ('projects', 'chat', 'meetings', 'sales'), [
          P('First version', 'The smallest product people will pay for', [
              ('List the 3 problems we solve', 3), 'Pick the must-have features', ('Ship a version to 5 test users', 14)]),
          P('Customers', 'Learn from the people we build for', ['Book 10 customer interviews', 'Write up what we learned', 'Set the first price']),
          P('Launch', 'Tell the world', ['Write the launch announcement', 'Make a simple landing page', ('Pick the launch day', 7)]),
      ], ('general', 'customers', 'launch')),
    T('product', 'Product management', 'Roadmap, ideas from users and what ships when.', 'Map', 'Engineering',
      ('company', 'startup'), ('projects', 'docs', 'meetings'), [
          P('Roadmap', 'Now, next and later', [('Review the roadmap with the team', 5), 'Score the top ideas', 'Write the brief for the next feature']),
          P('User feedback', 'What users ask for', ['Collect this month’s feedback', 'Group feedback into themes', 'Share the top themes with the team']),
      ], ('general', 'product', 'feedback')),
    T('design', 'Design studio', 'Briefs, reviews and handing designs to the builders.', 'PenTool', 'Design & content',
      ('company', 'startup', 'freelance'), ('projects', 'docs', 'chat'), [
          P('Design work', 'What is on the drawing board', [('Write the brief for the current project', 2), 'Share first sketches for feedback',
                                                             'Run a design review', 'Hand final files to the builders']),
          P('Brand kit', 'Colors, fonts and logos in one place', ['Collect the logo files', 'Write the color and font rules']),
      ], ('general', 'design-review')),
    T('marketing', 'Marketing team', 'Campaigns, a content calendar and what worked.', 'Megaphone', 'Marketing & sales',
      ('company', 'startup', 'nonprofit'), ('projects', 'chat', 'docs'), [
          P('Campaigns', 'What we are promoting this quarter', [('Pick this quarter’s main campaign', 3), 'Write the campaign brief',
                                                                  'Plan the email and social posts', 'Agree how we measure success']),
          P('Content calendar', 'What goes out and when', ['Plan next month’s posts', ('Write the next blog post', 7), 'Review last month’s numbers']),
      ], ('general', 'campaigns', 'ideas')),
    T('content', 'Content and social media', 'Ideas, writing, filming and posting on a schedule.', 'Clapperboard', 'Design & content',
      ('company', 'freelance', 'startup', 'personal'), ('projects', 'time', 'docs'), [
          P('Content pipeline', 'From idea to posted', ['Collect 10 content ideas', ('Write the next script', 3), 'Film or design the next post',
                                                       ('Schedule this week’s posts', 5)]),
          P('Growth', 'What brings people in', ['Check which posts did best', 'Reply to comments and messages']),
      ], ('general', 'ideas')),
    T('sales', 'Sales pipeline', 'Leads, follow-ups and deals in one place.', 'TrendingUp', 'Marketing & sales',
      ('company', 'startup', 'freelance'), ('sales', 'chat', 'meetings'), [
          P('Pipeline', 'Every deal and its next step', [('Add this week’s new leads', 2), 'Follow up with everyone from last week',
                                                         'Prepare the next demo', 'Send the open proposals']),
          P('Sales playbook', 'What works', ['Write the first-call script', 'List common questions and answers']),
      ], ('general', 'deals')),
    T('support', 'Customer support', 'Questions, problems and answers customers can find themselves.', 'LifeBuoy', 'Support & operations',
      ('company', 'startup', 'nonprofit'), ('support', 'chat', 'docs'), [
          P('Support queue', 'Questions from customers', ['Answer today’s questions', 'Pass bugs to the product team', ('Check every question got a reply', 1)]),
          P('Help articles', 'Answers customers can find', ['List the 10 most asked questions', 'Write the first 3 help articles']),
      ], ('general', 'support', 'escalations')),
    T('operations', 'Operations and IT', 'Equipment, accounts, security and the things that keep work running.', 'Server', 'Support & operations',
      ('company', 'startup', 'nonprofit'), ('support', 'docs', 'projects'), [
          P('IT setup', 'Laptops, accounts and access', ['List everyone’s equipment', 'Check who has access to what', ('Review passwords and two-step sign-in', 7)]),
          P('Processes', 'How things get done', ['Write the new-starter checklist', 'Write the leaver checklist']),
      ], ('general', 'it-help')),
    T('people', 'People and HR', 'Hiring, welcoming new people, time off and reviews.', 'Users', 'People',
      ('company', 'startup', 'nonprofit'), ('hr', 'docs', 'chat'), [
          P('Onboarding', 'A great first week for new people', ['Write the first-week plan', 'Prepare accounts and equipment', 'Pick a buddy for each new person']),
          P('Team care', 'Reviews and wellbeing', [('Plan this quarter’s check-ins', 7), 'Publish the time-off policy', 'Run a short team survey']),
      ], ('general', 'announcements')),
    T('hiring', 'Hiring', 'Job posts, interviews and offers without the email chaos.', 'UserPlus', 'People',
      ('company', 'startup', 'nonprofit'), ('hr', 'meetings'), [
          P('Open roles', 'Who we are hiring', [('Write the job description', 3), 'Post the job', 'Agree on interview questions',
                                                'Schedule first interviews', 'Send the offer']),
      ], ('general', 'hiring')),
    T('finance', 'Finance and admin', 'Budgets, invoices, expenses and month-end.', 'Wallet', 'Business',
      ('company', 'startup', 'nonprofit', 'freelance'), ('docs', 'projects'), [
          P('Month-end', 'Close the books every month', [('Send this month’s invoices', 5), 'Approve open expenses', 'Check the budget against spending']),
          P('Budget', 'Where the money goes', ['Write next quarter’s budget', 'Review subscriptions we pay for']),
      ], ('general', 'finance')),
    T('agency', 'Client agency', 'Several clients, each with their own projects and deadlines.', 'Briefcase', 'Business',
      ('freelance', 'company', 'startup'), ('projects', 'time', 'sales', 'meetings'), [
          P('Client A', 'Replace with your first client', [('Kick-off call', 2), 'Agree on the scope and price', 'Deliver the first draft', 'Collect feedback']),
          P('New business', 'Clients we want to win', ['List 10 dream clients', 'Send 3 proposals']),
      ], ('general', 'clients')),
    T('freelancer', 'Freelancer', 'Your clients, your hours and getting paid on time.', 'Sparkles', 'Business',
      ('freelance', 'personal'), ('projects', 'time', 'sales'), [
          P('Client work', 'Everything you are working on', [('Finish the current job', 5), 'Send the invoice', 'Ask for a testimonial']),
          P('Find work', 'Your next clients', ['Update your portfolio', 'Reach out to 5 past clients']),
      ], ('general',)),
    T('consulting', 'Consulting', 'Engagements, workshops, reports and billable hours.', 'Presentation', 'Business',
      ('company', 'freelance'), ('projects', 'time', 'meetings', 'docs'), [
          P('Current engagement', 'The work for this client', [('Run the discovery workshop', 4), 'Write up the findings', 'Present the recommendations']),
      ], ('general', 'engagements')),
    T('events', 'Event planning', 'Venues, speakers, suppliers and the big day.', 'CalendarDays', 'Support & operations',
      ('company', 'nonprofit', 'school', 'other'), ('projects', 'meetings', 'chat'), [
          P('The event', 'Everything for the big day', [('Fix the date and budget', 3), 'Book the venue', 'Invite the speakers',
                                                         'Send the invitations', 'Write the day-of schedule']),
      ], ('general', 'event-day')),
    T('nonprofit', 'Nonprofit and volunteers', 'Programs, volunteers, donors and the difference you make.', 'HeartHandshake', 'Personal & community',
      ('nonprofit', 'other'), ('projects', 'chat', 'hr'), [
          P('Programs', 'The work we do', ['Plan this quarter’s activities', 'Write down how we measure impact']),
          P('Volunteers', 'The people who help', [('Plan the next volunteer day', 10), 'Thank this month’s volunteers', 'Write the volunteer guide']),
          P('Funding', 'Grants and donors', ['List grants we can apply for', 'Write the next grant application']),
      ], ('general', 'volunteers')),
    T('group-project', 'School group project', 'Split the work, meet deadlines and hand in on time.', 'GraduationCap', 'School',
      ('school',), ('school', 'projects', 'chat', 'docs'), [
          P('Group project', 'Our project from start to hand-in', [('Agree who does what', 1), 'Find sources and notes', ('First draft', 7),
                                                                    'Review each other’s parts', ('Hand it in', 14)]),
      ], ('general',)),
    T('study', 'Study planner', 'Classes, assignments and exam revision.', 'BookOpen', 'School',
      ('school', 'personal'), ('school', 'personal', 'docs'), [
          P('This term', 'Classes and assignments', [('Next assignment', 5), 'Read this week’s chapters', 'Write up lecture notes']),
          P('Exams', 'Revision plan', ['List the exam dates', 'Make a revision timetable', 'Do one practice paper a week']),
      ], ('general',)),
    T('classroom', 'Classroom', 'For teachers: lessons, homework and class announcements.', 'School', 'School',
      ('school',), ('school', 'chat', 'docs'), [
          P('Lessons', 'What we cover each week', ['Plan next week’s lessons', 'Share the reading list']),
          P('Homework', 'Set, collect and mark', [('Set the first homework', 3), 'Collect and mark homework', 'Share feedback with students']),
      ], ('general', 'announcements', 'questions')),
    T('research', 'Research lab', 'Experiments, papers and the reading list.', 'FlaskConical', 'School',
      ('school', 'company', 'nonprofit'), ('projects', 'docs', 'meetings'), [
          P('Experiments', 'What we are testing', ['Write the plan for the next experiment', 'Record results as you go', 'Discuss results at lab meeting']),
          P('Writing', 'Papers in progress', ['Outline the next paper', ('Send the draft to co-authors', 21)]),
      ], ('general', 'papers')),
    T('shop', 'Online shop', 'Products, orders, suppliers and promotions.', 'ShoppingBag', 'Marketing & sales',
      ('startup', 'company', 'freelance'), ('sales', 'support', 'projects'), [
          P('Shop', 'Keep the shop running', ['Add new products', 'Check stock levels', ('Answer customer messages', 1)]),
          P('Promotions', 'Bring people in', ['Plan the next sale', 'Write the newsletter']),
      ], ('general', 'orders')),
    T('personal', 'Personal planner', 'Your goals, habits and to-dos in one calm place.', 'Sun', 'Personal & community',
      ('personal',), ('personal', 'time'), [
          P('My goals', 'What matters this year', ['Write down 3 goals for this year', 'Pick one habit to start', ('Weekly review', 7)]),
          P('To-do', 'Everything else', ['Add the things on your mind']),
      ], ()),
]

BY_ID = {t['id']: t for t in TEMPLATES}


def summary(t):
    """What the catalog endpoint sends: no task lists, just counts and names."""
    return {
        'id': t['id'], 'name': t['name'], 'description': t['description'], 'icon': t['icon'],
        'category': t['category'], 'kinds': t['kinds'], 'purposes': t['purposes'],
        'projects': [{'name': p['name'], 'tasks': len(p['tasks'])} for p in t['projects']],
        'task_count': sum(len(p['tasks']) for p in t['projects']),
        'channels': t['channels'],
    }


def recommend(kind='', purposes=(), limit=3):
    """Template ids that best fit the answers, best first. A template's
    first kind is who it's mainly made for, so it wins ties for that kind."""
    purposes = set(purposes or ())
    scored = []
    for t in TEMPLATES:
        if t['id'] == 'blank':
            continue
        fits = kind and kind in t['kinds']
        score = (4 if fits else 0) + (2 if fits and t['kinds'][0] == kind else 0) + 2 * len(purposes & set(t['purposes']))
        if score:
            scored.append((score, TEMPLATES.index(t), t['id']))
    scored.sort(key=lambda s: (-s[0], s[1]))
    return [s[2] for s in scored[:limit]]


def seed(workspace, user, template_id):
    """Create the template's projects, tasks and channels in a new workspace.
    Returns what was made, for the "your workspace is ready" screen."""
    from apps.chat.models import ChatRoom
    from apps.projects.models import Project, Task

    t = BY_ID.get(template_id) or BY_ID['blank']
    made = {'projects': 0, 'tasks': 0, 'channels': []}
    now = timezone.now()
    with transaction.atomic():
        for p in t['projects']:
            project = Project.objects.create(workspace=workspace, name=p['name'], description=p['description'],
                                             created_by=user, project_type=t['name'][:100])
            made['projects'] += 1
            for title, days in p['tasks']:
                Task.objects.create(project=project, title=title, created_by=user,
                                    due_date=(now + timedelta(days=days)).replace(hour=17, minute=0, second=0, microsecond=0) if days else None)
                made['tasks'] += 1
        for i, name in enumerate(t['channels']):
            # The first channel is for everyone: people who join later are added to it.
            room = ChatRoom.objects.create(name=name, workspace=workspace, room_type='workspace' if i == 0 else 'group')
            room.participants.add(user)
            made['channels'].append(name)
    return made
