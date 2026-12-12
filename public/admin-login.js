'use strict';

const login = $('#admin-login');
const setup = $('#admin-setup');
const message = $('#login-message');

async function showSetup() {
  const {email,portable} = await request('admin/setup');
  if (portable) { setup.closest('details').hidden = true; return; }
  if (!email) return;
  $('#verify-owner').hidden = true;
  $('#setup-email').textContent = 'Admin email: ' + email;
  login.elements.email.value = email;
  setup.hidden = false;
  if (new URLSearchParams(location.search).has('setup')) {
    setup.closest('details').open = true;
    setup.elements.password.focus();
  }
}

function bindForm(form, action, onSuccess) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    message.textContent = '';
    try {
      const result = await request('admin/' + action, 'POST', Object.fromEntries(new FormData(form)));
      await onSuccess(result);
    } catch (error) {
      message.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}
bindForm(login, 'login', async ({session}) => {
  if (!session) throw new Error('The server did not return an admin session. Refresh the page and try again.');
  sessionStorage.setItem(adminSessionKey, session);
  try {
    await request('admin/state');
  } catch (error) {
    sessionStorage.removeItem(adminSessionKey);
    throw error;
  }
  location.replace('/admin');
});
bindForm(setup, 'setup', () => {
  sessionStorage.removeItem(adminSessionKey);
  setup.reset();
  setup.closest('details').open = false;
  message.textContent = 'Admin password saved. Log in with your email and new password.';
  login.elements.password.focus();
});
showSetup().catch(error => { message.textContent = error.message; });
