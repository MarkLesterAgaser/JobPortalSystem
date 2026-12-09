"""
Search pages.

Browse jobs is for job seekers. The job post list is for the people who post jobs.
Every dropdown and suggestion on these pages comes from what posters already saved,
so the choices stay current without anyone maintaining a list.
"""
import re
from datetime import date
from urllib.parse import urlencode

from django.db.models import Count, Q
from django.shortcuts import render

from .models import Employer, JobCategory, JobPost
from .views import report_dates


# Icon for a category tile, picked from the words in the category name.
ICON_RULES = [
    ('users', ('human', 'recruit', 'staff', 'people')),
    ('bank', ('bank', 'financ', 'account', 'audit', 'insur')),
    ('headset', ('call', 'support', 'customer', 'bpo')),
    ('presentation', ('market', 'advert', 'media', 'brand')),
    ('globe', ('web', 'design', 'graphic')),
    ('code', ('java', 'software', 'develop', 'program', 'tech', 'data', 'angular',
              'python', 'oracle', 'sql', 'network', 'engineer')),
    ('heart', ('health', 'nurs', 'medic', 'care')),
    ('book', ('teach', 'educat', 'school', 'tutor')),
    ('briefcase', ('sales', 'retail', 'business', 'admin', 'office', 'manage')),
]
EXACT_WORDS = {'hr': 'users', 'it': 'code', 'qa': 'code', 'ui': 'globe', 'ux': 'globe'}


def category_icon(name):
    words = re.findall(r'[a-z]+', (name or '').lower())
    for word in words:
        if word in EXACT_WORDS:
            return EXACT_WORDS[word]
    for icon, stems in ICON_RULES:
        if any(word.startswith(stem) for word in words for stem in stems):
            return icon
    return 'tag'


def unique_text(values, limit):
    """Clean values, drop repeats that differ only by capital letters, keep the first limit."""
    seen = set()
    result = []
    for value in values:
        text = (value or '').strip()
        key = text.lower()
        if text and key not in seen:
            seen.add(key)
            result.append(text)
            if len(result) >= limit:
                break
    return result


def query_string(pairs):
    return urlencode([(key, value) for key, value in pairs if value])


def with_query(base, extra=None):
    parts = [base] if base else []
    if extra:
        parts.append(extra)
    return '?' + '&'.join(parts) if parts else '?'


def job_search(request):
    today = date.today()
    open_jobs = JobPost.objects.filter(status='published', application_deadline__gte=today)
    jobs = open_jobs.select_related('employer', 'category').order_by('-created_at')

    get = request.GET
    query = get.get('q', '').strip()
    category = get.get('category', '')
    employer = get.get('employer', '')
    employment_type = get.get('employment_type', '')
    location = get.get('location', '').strip()
    experience = get.get('experience', '').strip()
    skill = get.get('skill', '').strip()
    min_salary = get.get('min_salary', '').strip()
    max_salary = get.get('max_salary', '').strip()
    date_from, date_to, start, end = report_dates(request)

    if query:
        jobs = jobs.filter(
            Q(title__icontains=query)
            | Q(description__icontains=query)
            | Q(employer__company_name__icontains=query)
            | Q(category__name__icontains=query)
            | Q(requirements__skills__icontains=query)
        ).distinct()
    if category.isdigit():
        jobs = jobs.filter(category_id=category)
    else:
        category = ''
    if employer.isdigit():
        jobs = jobs.filter(employer_id=employer)
    else:
        employer = ''
    if employment_type in dict(JobPost.EMPLOYMENT_TYPE_CHOICES):
        jobs = jobs.filter(employment_type=employment_type)
    else:
        employment_type = ''
    if location:
        jobs = jobs.filter(location__icontains=location)
    if experience:
        jobs = jobs.filter(required_experience__iexact=experience)
    if skill:
        jobs = jobs.filter(requirements__skills__icontains=skill).distinct()
    if min_salary.isdigit() or max_salary.isdigit():
        jobs = jobs.exclude(salary_min__isnull=True, salary_max__isnull=True)
    if min_salary.isdigit():
        jobs = jobs.filter(Q(salary_max__gte=min_salary) | Q(salary_max__isnull=True))
    else:
        min_salary = ''
    if max_salary.isdigit():
        jobs = jobs.filter(Q(salary_min__lte=max_salary) | Q(salary_min__isnull=True))
    else:
        max_salary = ''
    if start:
        jobs = jobs.filter(created_at__date__gte=start)
    if end:
        jobs = jobs.filter(created_at__date__lte=end)

    results = list(jobs)

    # Category tiles. Only categories that have open jobs right now.
    popular = (
        JobCategory.objects.filter(is_active=True)
        .annotate(open_total=Count(
            'jobpost',
            filter=Q(jobpost__status='published', jobpost__application_deadline__gte=today),
        ))
        .filter(open_total__gt=0)
        .order_by('-open_total', 'name')[:12]
    )
    other_filters = query_string([(k, v) for k, v in get.items() if k != 'category'])
    category_tiles = [
        {
            'id': c.pk,
            'name': c.name,
            'icon': category_icon(c.name),
            'count': c.open_total,
            'url': with_query(other_filters, 'category=%s' % c.pk),
            'active': category == str(c.pk),
        }
        for c in popular
    ]

    experience_options = unique_text(
        open_jobs.exclude(required_experience='')
        .order_by('required_experience')
        .values_list('required_experience', flat=True), 30)
    location_options = unique_text(
        open_jobs.order_by('location').values_list('location', flat=True), 40)
    suggestions = unique_text(
        list(open_jobs.values_list('title', flat=True)[:60])
        + list(open_jobs.values_list('employer__company_name', flat=True)[:60])
        + [tile['name'] for tile in category_tiles], 80)

    return render(request, 'jobportal/job_search.html', {
        'jobs': results,
        'open_total': open_jobs.count(),
        'result_total': len(results),
        'query': query,
        'category': category,
        'employer': employer,
        'employment_type': employment_type,
        'location': location,
        'experience': experience,
        'skill': skill,
        'min_salary': min_salary,
        'max_salary': max_salary,
        'date_from': date_from,
        'date_to': date_to,
        'has_filters': bool(query_string(get.items())),
        'advanced_open': any([employer, employment_type, skill, min_salary, max_salary, date_from, date_to]),
        'category_tiles': category_tiles,
        'all_url': with_query(other_filters),
        'experience_options': experience_options,
        'location_options': location_options,
        'suggestions': suggestions,
        'employers': Employer.objects.filter(job_posts__status='published').distinct().order_by('company_name'),
        'type_choices': JobPost.EMPLOYMENT_TYPE_CHOICES,
    })


def jobpost_list(request):
    jobs = JobPost.objects.select_related('employer', 'category').annotate(
        requirement_total=Count('requirements', distinct=True),
        applicant_total=Count('applications', distinct=True),
    ).order_by('-created_at')

    query = request.GET.get('q', '').strip()
    status = request.GET.get('status', '')
    category = request.GET.get('category', '')

    if query:
        jobs = jobs.filter(
            Q(title__icontains=query)
            | Q(employer__company_name__icontains=query)
            | Q(category__name__icontains=query)
            | Q(location__icontains=query)
        )
    if status in dict(JobPost.STATUS_CHOICES):
        jobs = jobs.filter(status=status)
    else:
        status = ''
    if category == 'none':
        jobs = jobs.filter(category__isnull=True)
    elif category.isdigit():
        jobs = jobs.filter(category_id=category)
    else:
        category = ''

    counts = dict(JobPost.objects.order_by().values_list('status').annotate(total=Count('id')))
    other_filters = [('q', query), ('category', category)]
    tabs = [{
        'label': 'All',
        'count': sum(counts.values()),
        'url': with_query(query_string(other_filters)),
        'active': status == '',
    }]
    for value, label in JobPost.STATUS_CHOICES:
        tabs.append({
            'label': label,
            'count': counts.get(value, 0),
            'url': with_query(query_string(other_filters + [('status', value)])),
            'active': status == value,
        })

    return render(request, 'jobportal/jobpost_list.html', {
        'jobs': jobs,
        'query': query,
        'status': status,
        'category': category,
        'status_tabs': tabs,
        'status_choices': JobPost.STATUS_CHOICES,
        'categories': JobCategory.objects.order_by('name'),
        'suggestions': unique_text(JobPost.objects.values_list('title', flat=True)[:80], 60),
        'has_filters': bool(query or status or category),
    })
