from django.db import models
from django.conf import settings
from apps.workspaces.models import Workspace

class EmployeeProfile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='employee_profile')
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    employee_id = models.CharField(max_length=50, unique=True)
    department = models.CharField(max_length=100, blank=True)
    position = models.CharField(max_length=100)
    salary = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    hire_date = models.DateField()
    phone = models.CharField(max_length=20, blank=True)
    address = models.TextField(blank=True)

class JobPosting(models.Model):
    JOB_TYPE_CHOICES = [
        ('Full-time', 'Full-time'),
        ('Part-time', 'Part-time'),
        ('Contract', 'Contract'),
        ('Internship', 'Internship'),
    ]
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='job_postings')
    title = models.CharField(max_length=200)
    department = models.CharField(max_length=100, blank=True, default='')
    job_type = models.CharField(max_length=20, choices=JOB_TYPE_CHOICES, default='Full-time')
    description = models.TextField(blank=True, default='')
    requirements = models.TextField(blank=True, default='')
    # Comma-separated, e.g. "React, Python, SQL" — kept simple rather than a
    # separate tag model since nothing else in the app needs to query by skill.
    skills = models.CharField(max_length=500, blank=True, default='')
    location = models.CharField(max_length=100)
    salary_min = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    salary_max = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    # External application form/page — applicants click through to apply there
    # rather than anywhere in this app, since there's no applicant-tracking flow.
    apply_url = models.URLField(blank=True, default='')
    posted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    posted_at = models.DateTimeField(auto_now_add=True)
    deadline = models.DateField()
    is_active = models.BooleanField(default=True)

class LeaveRequest(models.Model):
    """A request for time off. Members ask for themselves; workspace owners
    and admins approve or decline. Days are counted as calendar days,
    first and last day included (half a day when `half_day` is set)."""
    TYPE_CHOICES = [
        ('vacation', 'Vacation'),
        ('sick', 'Sick leave'),
        ('personal', 'Personal'),
        ('parental', 'Parental'),
        ('bereavement', 'Bereavement'),
        ('study', 'Study leave'),
        ('unpaid', 'Unpaid'),
        ('wfh', 'Working from home'),
    ]
    STATUS_CHOICES = [
        ('pending', 'Waiting for approval'),
        ('approved', 'Approved'),
        ('declined', 'Declined'),
        ('cancelled', 'Cancelled'),
    ]
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='leave_requests')
    requester = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='leave_requests')
    leave_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default='vacation')
    start_date = models.DateField()
    end_date = models.DateField()
    half_day = models.BooleanField(default=False)
    reason = models.TextField(blank=True, default='')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                                    related_name='reviewed_leave_requests')
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_note = models.CharField(max_length=300, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-start_date', '-created_at']

    @property
    def days(self):
        if self.half_day:
            return 0.5
        return (self.end_date - self.start_date).days + 1

    def __str__(self):
        return f'{self.requester} {self.leave_type} {self.start_date}–{self.end_date} ({self.status})'


class PayrollRecord(models.Model):
    employee = models.ForeignKey(EmployeeProfile, on_delete=models.CASCADE, related_name='payroll_records')
    month = models.DateField()  # first day of month
    gross_salary = models.DecimalField(max_digits=10, decimal_places=2)
    deductions = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    net_salary = models.DecimalField(max_digits=10, decimal_places=2)
    paid = models.BooleanField(default=False)
    paid_date = models.DateField(null=True, blank=True)
