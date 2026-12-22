"""AI Candidate Screening (TalentVerify AI): recruitment inside a RemoTeam workspace.

A workspace's owners and admins, plus the people they add to its hiring team,
can see candidates; nobody else in the workspace can. Everything the system
reads from a document is a claim, not a fact: only a recorded verification
result says a qualification is genuine, and people make the hiring decisions.
"""
import secrets

from django.conf import settings
from django.db import models

from apps.workspaces.models import Workspace

User = settings.AUTH_USER_MODEL


class HiringTeamMember(models.Model):
    ROLES = (
        ('hr_manager', 'HR manager'),
        ('recruiter', 'Recruiter'),
        ('verifier', 'Verification officer'),
        ('panel', 'Interview panel'),
    )
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='hiring_team')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='hiring_roles')
    role = models.CharField(max_length=20, choices=ROLES)
    added_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('workspace', 'user')


def new_token():
    return secrets.token_urlsafe(18)


def default_channels():
    return ['upload']


def default_form():
    """The application form a new vacancy starts with. Name, email and phone
    are always asked; these come after them and HR can change them all."""
    return [
        {'key': 'cv', 'label': 'Your CV or résumé', 'type': 'file', 'required': True, 'doc_type': 'cv',
         'help': 'PDF or Word, up to 10 MB.', 'options': [], 'show_if': None},
        {'key': 'motivation', 'label': 'Why do you want this job?', 'type': 'long_text', 'required': False,
         'help': '', 'options': [], 'show_if': None},
    ]


def default_ai_settings():
    return {'read_scans': True, 'summaries': True, 'guidance': ''}


class Vacancy(models.Model):
    STATUS = (('draft', 'Draft'), ('open', 'Open'), ('closed', 'Closed'))
    CHANNELS = (
        ('portal', 'Apply on RemoTeam'),
        ('google_form', 'Google Forms'),
        ('sheet', 'Google Sheets or a spreadsheet file'),
        ('upload', 'ZIP and folder upload'),
        ('external', 'External application link'),
        ('api', 'API import'),
    )
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='vacancies')
    title = models.CharField(max_length=200)
    department = models.CharField(max_length=120, blank=True, default='')
    location = models.CharField(max_length=120, blank=True, default='')
    employment_type = models.CharField(max_length=40, blank=True, default='Full-time')
    description = models.TextField(blank=True, default='')
    status = models.CharField(max_length=10, choices=STATUS, default='open')
    deadline = models.DateField(null=True, blank=True)
    # Score bands: at or above `shortlist_at` is a strong match, at or above
    # `review_at` a possible one. Must-haves are never hidden in the score.
    shortlist_at = models.PositiveSmallIntegerField(default=80)
    review_at = models.PositiveSmallIntegerField(default=60)
    # A Google Sheet "published to the web as CSV" (Google Forms responses).
    sheet_url = models.URLField(max_length=500, blank=True, default='')
    sheet_mapping = models.JSONField(default=dict, blank=True)
    sheet_synced_at = models.DateTimeField(null=True, blank=True)
    # How candidates can apply: each organisation chooses per vacancy.
    channels = models.JSONField(default=default_channels, blank=True)
    apply_token = models.CharField(max_length=32, unique=True, default=new_token)  # the public application page
    external_url = models.URLField(max_length=500, blank=True, default='')
    google_form_url = models.URLField(max_length=500, blank=True, default='')
    form = models.JSONField(default=default_form, blank=True)  # the application form's own questions
    # What the AI may do for this vacancy. Like the thresholds, this is part
    # of the criteria and only takes effect once an HR manager approves it.
    ai_settings = models.JSONField(default=default_ai_settings, blank=True)
    approved_version = models.PositiveIntegerField(default=0)  # 0 = no criteria approved yet
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def approved(self):
        """The criteria an HR manager approved last, or None."""
        if not self.approved_version:
            return None
        if getattr(self, '_approved', None) is None or self._approved.number != self.approved_version:
            self._approved = self.criteria_versions.filter(number=self.approved_version).first()
        return self._approved


class Requirement(models.Model):
    """One line of a vacancy's draft criteria. Candidates are checked against
    an approved CriteriaVersion, never against this draft directly."""
    CATEGORIES = (
        ('education', 'Academic qualification'),
        ('experience', 'Professional experience'),
        ('skill', 'Technical skill'),
        ('soft_skill', 'Non-technical skill'),
        ('certification', 'Professional certification'),
        ('language', 'Language'),
        ('document', 'Document'),
        ('assessment', 'Assessment or exam'),
        ('interview', 'Interview'),
        ('other', 'Other'),
    )
    # Checked by people, not by reading documents: the hiring team records the result.
    RECORDED = {'assessment', 'interview'}
    KINDS = (('mandatory', 'Must have'), ('preferred', 'Nice to have'))
    LEVELS = (
        ('certificate', 'Certificate'),
        ('diploma', 'Diploma'),
        ('advanced_diploma', 'Advanced diploma'),
        ('bachelor', "Bachelor's degree"),
        ('master', "Master's degree"),
        ('phd', 'Doctorate'),
    )
    DOCUMENTS = (
        ('cv', 'CV'),
        ('degree', 'Degree or diploma'),
        ('transcript', 'Transcript'),
        ('certificate', 'Certificate'),
        ('experience_letter', 'Experience letter'),
        ('id', 'Identity document'),
        ('other', 'Other document'),
    )
    vacancy = models.ForeignKey(Vacancy, on_delete=models.CASCADE, related_name='requirements')
    key = models.CharField(max_length=12, blank=True, default='')  # stays the same across versions
    name = models.CharField(max_length=120)
    category = models.CharField(max_length=20, choices=CATEGORIES, default='skill')
    kind = models.CharField(max_length=10, choices=KINDS, default='preferred')
    weight = models.PositiveSmallIntegerField(default=10)
    keywords = models.JSONField(default=list, blank=True)     # words to look for (a field of study, spellings)
    equivalents = models.JSONField(default=list, blank=True)  # other qualifications the employer accepts
    min_years = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    min_level = models.CharField(max_length=20, choices=LEVELS, blank=True, default='')
    document_type = models.CharField(max_length=20, choices=DOCUMENTS, blank=True, default='')
    pass_mark = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)  # assessments and exams
    details = models.CharField(max_length=300, blank=True, default='')
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ['order', 'id']


class CriteriaVersion(models.Model):
    """An approved set of criteria, frozen. Candidates record the version they
    were assessed against, so every assessment can be traced to its rules."""
    vacancy = models.ForeignKey(Vacancy, on_delete=models.CASCADE, related_name='criteria_versions')
    number = models.PositiveIntegerField()
    requirements = models.JSONField(default=list)
    settings = models.JSONField(default=dict)  # thresholds and AI settings
    changes = models.JSONField(default=list, blank=True)  # what changed since the previous version
    note = models.CharField(max_length=300, blank=True, default='')
    approved_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='+')
    approved_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-number']
        unique_together = ('vacancy', 'number')


class ImportJob(models.Model):
    STATUS = (('preview', 'Preview'), ('processing', 'Processing'), ('done', 'Done'), ('cancelled', 'Cancelled'))
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='recruitment_imports')
    vacancy = models.ForeignKey(Vacancy, on_delete=models.CASCADE, related_name='imports')
    source = models.CharField(max_length=10, default='files')  # files, zip, sheet
    status = models.CharField(max_length=12, choices=STATUS, default='preview')
    files = models.JSONField(default=list, blank=True)    # [{id, path, name, size, ext, sha256, stored}]
    groups = models.JSONField(default=list, blank=True)   # [{key, name, files: [ids]}]
    problems = models.JSONField(default=list, blank=True)  # files refused, with the reason
    summary = models.JSONField(default=dict, blank=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']


class Candidate(models.Model):
    STAGES = (
        ('received', 'Application received'),
        ('processing', 'Documents processing'),
        ('assessed', 'AI assessment done'),
        ('verification', 'Verification pending'),
        ('review', 'HR review'),
        ('shortlisted', 'Shortlisted'),
        ('interview', 'Interview scheduled'),
        ('selected', 'Selected'),
        ('rejected', 'Rejected'),
        ('hired', 'Hired'),
    )
    BANDS = (
        ('strong', 'Strong match'),
        ('possible', 'Possible match'),
        ('weak', 'Weak match'),
        ('missing_mandatory', 'Missing a must-have'),
        ('not_assessed', 'Not assessed'),
    )
    SOURCES = (
        ('upload', 'Uploaded files'),
        ('portal', 'Applied on RemoTeam'),
        ('google_form', 'Google Forms'),
        ('sheet', 'Spreadsheet'),
        ('api', 'API import'),
    )
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='candidates')
    vacancy = models.ForeignKey(Vacancy, on_delete=models.CASCADE, related_name='candidates')
    import_job = models.ForeignKey(ImportJob, on_delete=models.SET_NULL, null=True, blank=True, related_name='candidates')
    name = models.CharField(max_length=200)
    email = models.EmailField(blank=True, default='')
    phone = models.CharField(max_length=40, blank=True, default='')
    folder_name = models.CharField(max_length=255, blank=True, default='')
    source = models.CharField(max_length=12, choices=SOURCES, default='upload')
    source_key = models.CharField(max_length=128, blank=True, default='')  # e.g. a sheet row, to avoid re-importing
    answers = models.JSONField(default=list, blank=True)  # [{label, value}] from a form or sheet
    stage = models.CharField(max_length=20, choices=STAGES, default='received')
    stage_changed_at = models.DateTimeField(null=True, blank=True)
    claims = models.JSONField(default=dict, blank=True)       # what the documents say (not verified)
    corrections = models.JSONField(default=dict, blank=True)  # what HR corrected
    assessment = models.JSONField(default=list, blank=True)   # one result per requirement, with evidence
    criteria_version = models.PositiveIntegerField(null=True, blank=True)  # the approved version used
    assessment_history = models.JSONField(default=list, blank=True)
    reviews = models.JSONField(default=dict, blank=True)  # requirement key -> the hiring team's result and comment
    ai_explanations = models.JSONField(default=dict, blank=True)  # requirement key -> AI explanation
    score = models.PositiveSmallIntegerField(null=True, blank=True)
    band = models.CharField(max_length=20, choices=BANDS, default='not_assessed')
    meets_mandatory = models.BooleanField(null=True, blank=True)
    risk_flags = models.JSONField(default=list, blank=True)
    ai_summary = models.TextField(blank=True, default='')
    assessed_at = models.DateTimeField(null=True, blank=True)
    decision_reason = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-score', 'name']
        indexes = [models.Index(fields=['vacancy', 'stage'], name='cand_vacancy_stage_idx')]


class CandidateDocument(models.Model):
    STATUS = (
        ('pending', 'Waiting to be read'),
        ('read', 'Read'),
        ('unreadable', 'Could not be read'),
        ('unsupported', 'File type not supported'),
    )
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='candidate_documents')
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name='documents')
    original_name = models.CharField(max_length=255)
    rel_path = models.CharField(max_length=500, blank=True, default='')
    stored_path = models.CharField(max_length=500, blank=True, default='')  # under PRIVATE_MEDIA_ROOT
    size = models.PositiveIntegerField(default=0)
    sha256 = models.CharField(max_length=64, blank=True, default='')
    ext = models.CharField(max_length=10, blank=True, default='')
    doc_type = models.CharField(max_length=20, blank=True, default='other')
    status = models.CharField(max_length=12, choices=STATUS, default='pending')
    text = models.TextField(blank=True, default='')
    text_source = models.CharField(max_length=12, blank=True, default='')  # pdf, docx, text, sheet, ai_scan
    note = models.CharField(max_length=300, blank=True, default='')
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['id']


class VerificationRequest(models.Model):
    METHODS = (
        ('institution', 'University or school'),
        ('employer', 'Previous employer'),
        ('certification_body', 'Certification body'),
        ('identity_provider', 'Identity verification provider'),
        ('other', 'Other'),
    )
    STATUS = (
        ('pending', 'Waiting for an answer'),
        ('verified', 'Confirmed genuine'),
        ('not_verified', 'Not confirmed: the source says it is wrong'),
        ('could_not_verify', 'Could not be checked'),
    )
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='verification_requests')
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name='verifications')
    document = models.ForeignKey(CandidateDocument, on_delete=models.SET_NULL, null=True, blank=True, related_name='verifications')
    requirement_key = models.CharField(max_length=12, blank=True, default='')
    claim = models.CharField(max_length=300)
    method = models.CharField(max_length=20, choices=METHODS, default='institution')
    contact = models.CharField(max_length=200, blank=True, default='')
    status = models.CharField(max_length=20, choices=STATUS, default='pending')
    result_note = models.TextField(blank=True, default='')
    requested_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='+')
    resolved_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']


class CandidateNote(models.Model):
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name='notes')
    author = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='+')
    text = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class Interview(models.Model):
    """A booked interview and, once it has taken place, what the interviewers
    found. Their rating informs the hiring decision; it never makes it."""
    STATUS = (
        ('scheduled', 'Scheduled'),
        ('done', 'Held'),
        ('no_show', 'Candidate did not come'),
        ('cancelled', 'Cancelled'),
    )
    MODES = (('video', 'Video call'), ('phone', 'Phone call'), ('in_person', 'In person'))
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='interviews')
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name='interviews')
    title = models.CharField(max_length=120, default='Interview')  # "Phone screen", "Technical interview"
    starts_at = models.DateTimeField()
    duration = models.PositiveSmallIntegerField(default=45)  # minutes
    mode = models.CharField(max_length=12, choices=MODES, default='video')
    place = models.CharField(max_length=300, blank=True, default='')  # a meeting link, a phone number or an address
    interviewers = models.ManyToManyField(User, blank=True, related_name='recruitment_interviews')
    status = models.CharField(max_length=12, choices=STATUS, default='scheduled')
    rating = models.PositiveSmallIntegerField(null=True, blank=True)  # 1 to 5, the interviewers' overall view
    feedback = models.TextField(blank=True, default='')
    feedback_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='+')
    feedback_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['starts_at', 'id']
        indexes = [models.Index(fields=['workspace', 'status', 'starts_at'], name='interview_ws_idx')]


class RecruitmentEvent(models.Model):
    """Who did what, when: imports, assessments, stage changes, decisions,
    verification results, corrections and downloads."""
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='recruitment_events')
    vacancy = models.ForeignKey(Vacancy, on_delete=models.CASCADE, null=True, blank=True, related_name='events')
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, null=True, blank=True, related_name='events')
    actor = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='+')
    action = models.CharField(max_length=40)
    detail = models.CharField(max_length=500, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['workspace', 'created_at'], name='recr_event_ws_idx')]
