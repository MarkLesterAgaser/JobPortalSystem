/*
  Job Portal behavior. Small helpers, no libraries.
  Save as jobportal/static/jobportal/app.js
*/
(function () {
  'use strict';

  var root = document.documentElement;

  /* 1. Light and dark theme. The choice is remembered in this browser. */
  var themeButton = document.querySelector('.theme-toggle');
  if (themeButton) {
    themeButton.setAttribute('aria-pressed', root.dataset.theme === 'dark' ? 'true' : 'false');
    themeButton.addEventListener('click', function () {
      var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      themeButton.setAttribute('aria-pressed', next === 'dark' ? 'true' : 'false');
      try { localStorage.setItem('theme', next); } catch (error) { /* storage blocked, ignore */ }
    });
  }

  /* 2. Pop ups. Good news closes by itself. Tips stay a little longer.
        Problems stay until you close them. Hover pauses the timer. */
  var messageBox = document.querySelector('.msgs');
  document.querySelectorAll('.msg').forEach(function (msg) {
    var timer = null;

    function dismiss() {
      clearTimeout(timer);
      msg.classList.add('is-leaving');
      setTimeout(function () {
        msg.remove();
        if (messageBox && !messageBox.querySelector('.msg')) { messageBox.remove(); }
      }, 220);
    }

    function start() {
      var wait = 0;
      if (msg.classList.contains('success')) { wait = 8000; }
      else if (msg.classList.contains('info') || msg.classList.contains('warning')) { wait = 12000; }
      if (wait) { timer = setTimeout(dismiss, wait); }
    }

    var close = msg.querySelector('.msg-close');
    if (close) { close.addEventListener('click', dismiss); }
    msg.addEventListener('mouseenter', function () { clearTimeout(timer); });
    msg.addEventListener('mouseleave', start);
    start();
  });

  /* 3. Stop double clicks. A saving form cannot be sent twice. */
  function resetForms() {
    document.querySelectorAll('form[method="post" i]').forEach(function (form) {
      form.querySelectorAll('button[type="submit"]').forEach(function (button) {
        button.disabled = false;
        button.classList.remove('is-busy');
      });
    });
  }

  document.querySelectorAll('form[method="post" i]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      if (event.defaultPrevented) { return; }
      var sender = event.submitter;
      setTimeout(function () {
        form.querySelectorAll('button[type="submit"]').forEach(function (button) { button.disabled = true; });
        if (sender && sender.classList.contains('btn')) { sender.classList.add('is-busy'); }
      }, 0);
    });
  });

  window.addEventListener('pageshow', function (event) {
    if (event.persisted) { resetForms(); }
  });

  /* 4. Press the slash key to jump to the search box. */
  document.addEventListener('keydown', function (event) {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) { return; }
    var tag = (event.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || event.target.isContentEditable) { return; }
    var box = document.querySelector('.bar input[type="text"], .bar input[type="search"]');
    if (box) {
      event.preventDefault();
      box.focus();
      box.select();
    }
  });

  /* 5. Show and hide the password on the login page. */
  document.querySelectorAll('.pw-toggle').forEach(function (button) {
    var input = document.getElementById(button.getAttribute('aria-controls'));
    if (!input) { return; }
    button.addEventListener('click', function () {
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.setAttribute('aria-pressed', show ? 'true' : 'false');
      button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
  });

  /* 6. Demo accounts on the login page fill the form when clicked. */
  document.querySelectorAll('.demo-row').forEach(function (row) {
    row.addEventListener('click', function () {
      var username = document.getElementById('id_username');
      var password = document.getElementById('id_password');
      if (!username || !password) { return; }
      username.value = row.dataset.user;
      password.value = row.dataset.pass;
      password.focus();
    });
  });

  /* 7. Page hints sit right under the page title, not above it. */
  var hints = document.querySelector('.hints');
  var heading = document.querySelector('main .page-head, main .hero');
  if (hints && heading) { heading.after(hints); }

  /* 8. When a form has a problem, say so at the top and jump to it. */
  var errorField = document.querySelector('.field.has-error input, .field.has-error select, .field.has-error textarea');
  var errorList = document.querySelector('form .errorlist');
  var target = errorField || errorList;
  if (target) {
    var form = target.closest('form');
    if (form && !form.querySelector('.form-alert')) {
      var note = document.createElement('div');
      note.className = 'form-alert';
      note.setAttribute('role', 'alert');
      note.textContent = errorField ? 'Please fix the highlighted fields below.' : 'Please read the message below.';
      form.insertBefore(note, form.firstChild);
    }
    if (target.scrollIntoView) { target.scrollIntoView({ block: 'center' }); }
    if (errorField && errorField.focus) { errorField.focus({ preventScroll: true }); }
  }
})();
