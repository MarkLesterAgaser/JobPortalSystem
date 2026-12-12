"""
Friendly hints and pop ups.

1. Pop ups. Every message the system shows becomes a pop up. Known messages get a
   short tip and a button, for example "You can now schedule an interview."
2. Page hints. Some pages show a note before you make a mistake, for example
   what a job post still needs before it can be published.

Nothing here changes how the system works. If a hint cannot be built, the page
loads without it.

Use it in a template like this.
    {% load hints %}
    {% toast message as t %}
    {% page_hints %}
"""
import logging
import re
from datetime import date

from django import template
from django.urls import NoReverseMatch, reverse

register = template.Library()
log = logging.getLogger(__name__)

PASSING_SCORE = 60          # same value as PASSING_SCORE in views.py
ACTIVE_INTERVIEW = ('scheduled', 'confirmed', 'rescheduled')

LEVELS = {
    'success': ('All set', 'check'),
    'error': ('Hold on', 'alert'),
    'warning': ('Heads up', 'alert'),
    'info': ('Good to know', 'info'),
    'debug': ('Note', 'info'),
}


def make_link(name, *args, query=''):
    try:
        url = reverse(name, args=args)
    except NoReverseMatch:
        return ''
    return url + ('?' + query if query else '')


# ---------------------------------------------------------------------------
# 1. Pop up tips. A tip is added to a known message, with an optional button.
#    action = (url name, button label, where the id comes from, query text)
#    The id comes from the page address ('pk'), from the logged in applicant
#    ('applicant'), or is not needed (None).
# ---------------------------------------------------------------------------
TIPS = [
    # Done
    ('success', r' was registered\.$', ('employer_detail',),
     'Next, add a job post for this company.', ('jobpost_add', 'Add a job post', None, 'employer={pk}')),
    ('success', r' was added\.$', ('jobpost_list',),
     'Next, open it to add requirements and publish it.', None),
    ('success', r'^Requirement was added\.$', ('jobpost_requirements',),
     'Add more, or go back to the job post and publish it.', ('jobpost_detail', 'Back to the job post', 'pk', '')),
    ('success', r' is now published\.$', None,
     'Applicants can now find it in Browse jobs.', ('job_search', 'See it in Browse jobs', None, '')),
    ('success', r' is now closed\.$', None,
     'It no longer takes applications. You can reopen it at any time.', None),
    ('success', r' is now filled\.$', None,
     'Applicants can no longer apply to it.', None),
    ('success', r'^Resume was saved\.$', ('applicant_profile',),
     'Your resume is ready. You can now apply for jobs.', ('job_search', 'Browse jobs', None, '')),
    ('success', r'^(Education was saved|Skills and experience were saved|Training and references were saved)\.$', ('applicant_profile',),
     'Keep going until your profile reaches 100 percent.', None),
    ('success', r' is now under review\.$', ('application_detail',),
     'Next, screen it and enter the scores.', ('screening_score', 'Enter scores', 'pk', '')),
    ('success', r'^Screening remarks were saved\.$', ('application_detail',),
     'Next, enter the scores.', ('screening_score', 'Enter scores', 'pk', '')),
    ('success', r'^Scores were saved\.', ('application_detail',),
     'You can now shortlist or reject this application.', None),
    ('success', r' is now shortlisted\.$', ('application_detail',),
     'You can now schedule an interview.', ('interview_schedule', 'Schedule interview', 'pk', '')),
    ('success', r' is now rejected\.$', None,
     'The applicant was notified.', None),
    ('success', r'^The interview was scheduled\.$', ('application_detail',),
     'The applicant was notified. Confirm it from the Interviews page.', ('interview_list', 'Open interviews', None, '')),
    ('success', r'^The interview was rescheduled\.$', None,
     'The applicant was told about the new time.', None),
    ('success', r'^The interview is now confirmed\.$', None,
     'The applicant was notified.', None),
    ('success', r'^The interview is now completed\.$', None,
     'Next, evaluate it so you can compare candidates.', None),
    ('success', r'^The evaluation was saved\.', None,
     'You can now compare candidates and select who to hire from the job post page.', None),
    ('success', r' was hired as ', None,
     'The applicant was notified. The salary and start date are saved.', None),
    ('success', r'^Welcome, ', None,
     'Complete your profile so employers can review you.', ('applicant_profile', 'Complete your profile', 'applicant', '')),

    # Something needs attention
    ('error', r'^Add at least one requirement', None,
     'Applicants need to know what the job asks for.', ('jobpost_requirements', 'Add requirements', 'pk', '')),
    ('error', r'^The deadline is in the past', None,
     'Change the application deadline to a future date.', ('jobpost_edit', 'Edit the job post', 'pk', '')),
    ('error', r'^The employer is inactive', None,
     'Turn the employer on first, then publish again.', ('employer_list', 'Open employers', None, '')),
    ('error', r'^Enter the screening scores first', None,
     'Scores are needed before you can shortlist.', ('screening_score', 'Enter scores', 'pk', '')),
    ('error', r'^The total score is below the passing score', None,
     'Edit the scores if they are wrong, or reject the application.', ('screening_score', 'Edit scores', 'pk', '')),
    ('error', r'^Only an application under review can be shortlisted', None,
     'Start the review first.', None),
    ('error', r'^Only a submitted application can start review', None,
     'It may already be under review.', None),
    ('error', r'^Only a shortlisted application can be scheduled', None,
     'Shortlist the application first.', None),
    ('error', r'^This application already has an active interview', None,
     'Reschedule or cancel it from the Interviews page.', ('interview_list', 'Open interviews', None, '')),
    ('error', r'^This interview is in the future', None,
     'Come back on the interview day.', None),
    ('error', r'^Complete and evaluate an interview first', None,
     'Mark the interview completed, then evaluate it.', ('interview_list', 'Open interviews', None, '')),
    ('error', r'^Only an applicant in the interview stage can be hired', None,
     'Schedule and finish an interview first.', None),
    ('error', r'^This job post is not open', None,
     'Publish or reopen the job post first.', None),
    ('error', r'^Close the published jobs of this employer first', None,
     'Close them from the Job posts page.', ('jobpost_list', 'Open job posts', None, '')),
    ('error', r'^This job post has applications', None,
     'Closing keeps the applications and stops new ones.', None),
    ('error', r'^Your account cannot open that page', None,
     'Ask an admin if you need access.', None),
]


def find_tip(text, level, page, link, can, pk, applicant_pk):
    """Return (tip, button url, button label) for a message, or empty text."""
    for tip_level, pattern, pages, tip, action in TIPS:
        if tip_level != level or (pages and page not in pages) or not re.search(pattern, text):
            continue
        url = label = ''
        if action:
            name, button, source, query = action
            if source == 'pk':
                args = (pk,) if pk else None
            elif source == 'applicant':
                args = (applicant_pk,) if applicant_pk else None
            else:
                args = ()
            if args is not None and can(name):
                url = link(name, *args, query=query.format(pk=pk) if query else '')
                label = button if url else ''
        return tip, url, label
    return '', '', ''


def allow_all(can_open):
    if can_open is None:
        return lambda name: True
    return lambda name: name in can_open


@register.simple_tag(takes_context=True)
def toast(context, message):
    level = message.level_tag or 'info'
    title, icon = LEVELS.get(level, LEVELS['info'])
    text = str(message.message)
    tip = url = label = ''
    try:
        request = context.get('request')
        match = getattr(request, 'resolver_match', None)
        page = match.url_name if match else ''
        pk = match.kwargs.get('pk') if match else None
        tip, url, label = find_tip(
            text, level, page, make_link, allow_all(context.get('can_open')),
            pk, context.get('my_applicant_id'))
    except Exception:
        log.exception('Could not build the pop up tip')
    return {
        'level': level, 'title': title, 'icon': icon,
        'text': (text + ' ' + tip).strip(), 'url': url, 'label': label,
    }


# ---------------------------------------------------------------------------
# 2. Page hints. A note at the top of a page that says what to do next.
# ---------------------------------------------------------------------------
def hint(kind, title, text='', items=None, url='', label=''):
    icon = {'success': 'check', 'warning': 'alert', 'info': 'info'}[kind]
    return {'kind': kind, 'icon': icon, 'title': title, 'text': text,
            'items': items or [], 'url': url, 'label': label}


def publish_problems(job, requirement_total, today, link):
    """What a job post still needs before it can be published."""
    problems = []
    if not requirement_total:
        problems.append({'text': 'Add at least one requirement so applicants know what you need.',
                         'url': link('jobpost_requirements', job.pk), 'label': 'Add requirements'})
    if job.employer.status != 'active':
        problems.append({'text': 'The employer is inactive.',
                         'url': link('employer_detail', job.employer.pk), 'label': 'Open the employer'})
    if job.application_deadline < today:
        problems.append({'text': 'The application deadline has passed.',
                         'url': link('jobpost_edit', job.pk), 'label': 'Pick a new date'})
    return problems


def apply_problems(applicant, profile, link):
    """What an applicant still needs before applying."""
    problems = []
    if applicant.status != 'active':
        problems.append({'text': 'Your profile is inactive. Ask an admin to turn it on.', 'url': '', 'label': ''})
    if not profile or not profile.resume:
        problems.append({'text': 'Upload your resume. Every application needs one.',
                         'url': link('applicant_resume', applicant.pk), 'label': 'Upload resume'})
    if not profile or not (profile.education or '').strip():
        problems.append({'text': 'Add your education so employers can screen you.',
                         'url': link('applicant_education', applicant.pk), 'label': 'Add education'})
    if not profile or not (profile.skills or '').strip():
        problems.append({'text': 'Add your skills so employers can screen you.',
                         'url': link('applicant_skills', applicant.pk), 'label': 'Add skills'})
    return problems


def when_text(interview):
    day = interview.interview_date.strftime('%b %d, %Y').replace(' 0', ' ')
    clock = interview.interview_time.strftime('%I:%M %p').lstrip('0')
    return '%s at %s' % (day, clock)


def application_next_step(application, screening, interviews, hiring, link):
    """The one thing to do next on an application."""
    status, pk = application.status, application.pk
    if hiring or status == 'hired':
        return hint('success', 'Hired', 'The hiring record is saved and the applicant was notified.',
                    url=link('hiring_list'), label='Open hiring records')
    if status == 'submitted':
        return hint('info', 'Next step', 'Start the review to begin screening this application.')
    if status == 'under_review':
        total = float(screening.total_score) if screening else 0
        if total <= 0:
            return hint('info', 'Next step',
                        'Screen the application and enter the scores. After that you can shortlist or reject it.',
                        url=link('screening_score', pk), label='Enter scores')
        if total >= PASSING_SCORE:
            return hint('success', 'Ready to decide',
                        'Scores saved, %g of 100. That is a passing score. You can now shortlist this application.' % total,
                        url=link('screening_score', pk), label='Edit scores')
        return hint('warning', 'Ready to decide',
                    'Scores saved, %g of 100. That is below the passing score of %d. Edit the scores or reject it.' % (total, PASSING_SCORE),
                    url=link('screening_score', pk), label='Edit scores')
    interviews = list(interviews)
    active = [i for i in interviews if i.status in ACTIVE_INTERVIEW]
    done = [i for i in interviews if i.status == 'completed']
    if status == 'shortlisted' and not active:
        return hint('success', 'Shortlisted', 'You can now schedule an interview.',
                    url=link('interview_schedule', pk), label='Schedule interview')
    if status == 'interview':
        if active:
            return hint('info', 'Interview scheduled',
                        'It is set for %s. Confirm it, then mark it completed on the Interviews page after it happens.' % when_text(active[0]),
                        url=link('interview_list'), label='Open interviews')
        if done:
            unevaluated = [i for i in done if not getattr(i, 'evaluation', None)]
            if unevaluated:
                return hint('info', 'Interview finished',
                            'Evaluate it so you can compare candidates.',
                            url=link('interview_evaluate', unevaluated[0].pk), label='Evaluate interview')
            return hint('success', 'Evaluation saved', 'You can now select this candidate for hire.',
                        url=link('candidate_selection', application.job_post_id), label='Select a candidate')
        return hint('info', 'Next step', 'Schedule an interview to continue.',
                    url=link('interview_schedule', pk), label='Schedule interview')
    if status in ('rejected', 'not_selected'):
        return hint('info', 'Closed', 'This application is closed and the applicant was notified.')
    return None


def build_page_hints(request, can_open, my_applicant_id):
    from ..models import Applicant, ApplicantProfile, Application, Hiring, JobPost, Screening

    match = getattr(request, 'resolver_match', None)
    if not match:
        return []
    name, pk = match.url_name, match.kwargs.get('pk')
    can = allow_all(can_open)
    link = make_link
    hints = []

    def applicant_checks(applicant_id):
        applicant = Applicant.objects.filter(pk=applicant_id).first()
        if not applicant:
            return []
        profile = ApplicantProfile.objects.filter(applicant=applicant).first()
        return apply_problems(applicant, profile, link)

    if name == 'jobpost_detail' and pk:
        job = JobPost.objects.select_related('employer').filter(pk=pk).first()
        if not job:
            return []
        if can('jobpost_publish'):
            requirement_total = job.requirements.count()
            if job.status in ('draft', 'closed'):
                verb = 'publish' if job.status == 'draft' else 'reopen'
                problems = publish_problems(job, requirement_total, date.today(), link)
                if problems:
                    hints.append(hint('warning', 'Before you can %s this job post' % verb, items=problems))
                else:
                    hints.append(hint('success', 'Ready to %s' % verb,
                                      'Everything is in place. Click %s to open applications until %s.'
                                      % (verb.capitalize(), job.application_deadline.strftime('%b %d, %Y').replace(' 0', ' '))))
            elif job.status == 'published':
                total = job.applications.count()
                text = 'Open for applications until %s. ' % job.application_deadline.strftime('%b %d, %Y').replace(' 0', ' ')
                text += ('%d applicant%s so far.' % (total, '' if total == 1 else 's')) if total else 'No one has applied yet.'
                hints.append(hint('info', 'Live on Browse jobs', text,
                                  url=link('application_list', query='job=%s' % job.pk) if total and can('application_list') else '',
                                  label='See applicants' if total and can('application_list') else ''))
        elif my_applicant_id and job.status == 'published':
            problems = applicant_checks(my_applicant_id)
            if problems:
                hints.append(hint('warning', 'Before you apply', items=problems))
    elif name == 'job_apply' and my_applicant_id:
        problems = applicant_checks(my_applicant_id)
        if problems:
            hints.append(hint('warning', 'Before you apply', 'Your application will be refused until these are done.', items=problems))
    elif name == 'application_detail' and pk:
        application = Application.objects.select_related('applicant', 'job_post').filter(pk=pk).first()
        if application:
            screening = Screening.objects.filter(application=application).first()
            interviews = application.interviews.select_related('evaluation').order_by('-interview_date', '-interview_time')
            hiring = Hiring.objects.filter(application=application).first()
            step = application_next_step(application, screening, interviews, hiring, link)
            if step:
                hints.append(step)
    elif name == 'hiring_add' and pk:
        application = Application.objects.select_related('job_post').filter(pk=pk).first()
        if application:
            job = application.job_post
            hired = Hiring.objects.filter(application__job_post=job, status='hired').count()
            hints.append(hint('info', 'What saving does',
                              'This marks the applicant as hired and tells them. %d of %d vacancies are filled now. '
                              'When every vacancy is filled, the job post closes as filled and the other applicants are told.'
                              % (hired, job.vacancies)))
    elif name == 'interview_schedule':
        hints.append(hint('info', 'Good to know', 'The applicant is notified as soon as you save the interview.'))
    elif name == 'applicant_profile' and my_applicant_id and pk == my_applicant_id:
        profile = ApplicantProfile.objects.filter(applicant_id=pk).first()
        if not profile or not profile.resume:
            hints.append(hint('warning', 'Add your resume',
                              'You cannot apply for jobs until a resume is uploaded.',
                              url=link('applicant_resume', pk), label='Upload resume'))
    return hints


@register.inclusion_tag('jobportal/_hints.html', takes_context=True)
def page_hints(context):
    hints = []
    try:
        request = context.get('request')
        if request is not None:
            hints = build_page_hints(request, context.get('can_open'), context.get('my_applicant_id'))
    except Exception:
        log.exception('Could not build page hints')
    return {'hints': hints}
