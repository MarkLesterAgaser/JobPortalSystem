"""
Sign up pages.

Job seekers sign up and are logged in at once. They only ever see their own records.
Employers sign up too, but their login stays off until an admin approves it,
because employer pages show every applicant.
"""
from django import forms
from django.contrib import messages
from django.contrib.auth import login
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from django.shortcuts import redirect, render

from . import views as core
from .forms import ApplicantForm, EmployerForm
from .models import Applicant, Role, UserProfile


def role_named(name):
    return Role.objects.filter(name__iexact=name).first() or Role.objects.create(name=name)


def username_is_free(raw):
    username = (raw or '').strip()
    if User.objects.filter(username__iexact=username).exists():
        raise forms.ValidationError('This username is already taken.')
    return username


def check_passwords(form, cleaned):
    password1 = cleaned.get('password1')
    password2 = cleaned.get('password2')
    if password1 and password2 and password1 != password2:
        form.add_error('password2', 'The passwords do not match.')
    elif password1:
        try:
            validate_password(password1)
        except forms.ValidationError as error:
            form.add_error('password1', error)


class ApplicantSignupForm(ApplicantForm):
    username = forms.CharField(max_length=150)
    password1 = forms.CharField(
        label='Password', strip=False,
        widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}),
        help_text='Use at least 8 characters.',
    )
    password2 = forms.CharField(
        label='Confirm password', strip=False,
        widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}),
    )
    # Spam trap. People never see this box. Bots fill it in.
    fax_number = forms.CharField(
        required=False,
        widget=forms.TextInput(attrs={'tabindex': '-1', 'autocomplete': 'off'}),
    )

    field_order = ['first_name', 'last_name', 'email', 'contact_number',
                   'username', 'password1', 'password2']

    class Meta(ApplicantForm.Meta):
        fields = ['first_name', 'last_name', 'email', 'contact_number']

    def clean_email(self):
        email = (self.cleaned_data['email'] or '').strip().lower()
        if Applicant.objects.filter(email__iexact=email).exists() \
                or User.objects.filter(email__iexact=email).exists():
            raise forms.ValidationError(
                'This email is already registered. Log in, or ask the admin to create your login.')
        return email

    def clean_username(self):
        return username_is_free(self.cleaned_data['username'])

    def clean_fax_number(self):
        if self.cleaned_data.get('fax_number'):
            raise forms.ValidationError('Spam check failed.')
        return ''

    def clean(self):
        cleaned = super().clean()
        check_passwords(self, cleaned)
        return cleaned


class EmployerSignupForm(EmployerForm):
    username = forms.CharField(max_length=150)
    password1 = forms.CharField(
        label='Password', strip=False,
        widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}),
        help_text='Use at least 8 characters.',
    )
    password2 = forms.CharField(
        label='Confirm password', strip=False,
        widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}),
    )
    fax_number = forms.CharField(
        required=False,
        widget=forms.TextInput(attrs={'tabindex': '-1', 'autocomplete': 'off'}),
    )

    field_order = ['company_name', 'company_type', 'contact_person', 'contact_number',
                   'email', 'address', 'username', 'password1', 'password2']

    class Meta(EmployerForm.Meta):
        fields = ['company_name', 'company_type', 'contact_person',
                  'contact_number', 'email', 'address']

    def clean_username(self):
        return username_is_free(self.cleaned_data['username'])

    def clean_fax_number(self):
        if self.cleaned_data.get('fax_number'):
            raise forms.ValidationError('Spam check failed.')
        return ''

    def clean(self):
        cleaned = super().clean()
        check_passwords(self, cleaned)
        return cleaned


WIDE_FIELDS = ('email', 'address', 'company_name', 'company_type')


def signup(request):
    if request.user.is_authenticated:
        return redirect('landing')
    if request.method == 'POST':
        form = ApplicantSignupForm(request.POST)
        if form.is_valid():
            data = form.cleaned_data
            with transaction.atomic():
                applicant = form.save(commit=False)
                applicant.applicant_number = core.next_applicant_number()
                applicant.save()
                core.get_profile(applicant)
                user = User.objects.create_user(
                    username=data['username'],
                    email=applicant.email,
                    password=data['password1'],
                )
                UserProfile.objects.create(user=user, role=role_named('Applicant'))
            login(request, user)
            messages.success(request, f'Welcome, {applicant.first_name}. Your account is ready.')
            return redirect('landing')
    else:
        form = ApplicantSignupForm()
    return render(request, 'jobportal/signup.html', {
        'form': form, 'kind': 'applicant', 'wide_fields': WIDE_FIELDS,
    })


def signup_employer(request):
    if request.user.is_authenticated:
        return redirect('landing')
    if request.method == 'POST':
        form = EmployerSignupForm(request.POST)
        if form.is_valid():
            data = form.cleaned_data
            with transaction.atomic():
                employer = form.save()
                user = User.objects.create_user(
                    username=data['username'],
                    email=employer.email,
                    password=data['password1'],
                    is_active=False,
                )
                UserProfile.objects.create(user=user, role=role_named('Employer'))
            messages.success(
                request,
                'Thanks. Your company is registered. An admin must approve your account before you can log in.',
            )
            return redirect('login')
    else:
        form = EmployerSignupForm()
    return render(request, 'jobportal/signup.html', {
        'form': form, 'kind': 'employer', 'wide_fields': WIDE_FIELDS,
    })
