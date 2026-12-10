"""
Static file links that change when the file changes.

Browsers keep a saved copy of style.css and app.js. After an update they can keep
using the old copy, which breaks the page. This tag adds the file's change time to
the link, so a new file always means a new link and the browser loads it at once.

Use it in a template like this.
    {% load assets %}
    <link rel="stylesheet" href="{% asset 'jobportal/style.css' %}">
"""
import os

from django import template
from django.conf import settings
from django.contrib.staticfiles import finders
from django.templatetags.static import static

register = template.Library()


def _file_on_disk(path):
    served = os.path.join(str(settings.STATIC_ROOT), path) if getattr(settings, 'STATIC_ROOT', None) else None
    source = finders.find(path)
    if isinstance(source, (list, tuple)):
        source = source[0] if source else None
    # On a live site the collected copy is the one that gets served. On your PC the source file is.
    candidates = [source, served] if settings.DEBUG else [served, source]
    for candidate in candidates:
        if candidate and os.path.exists(candidate):
            return candidate
    return None


@register.simple_tag
def asset(path):
    url = static(path)
    location = _file_on_disk(path)
    if not location:
        return url
    return '%s?v=%d' % (url, os.path.getmtime(location))
