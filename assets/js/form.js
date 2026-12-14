/* Web3Forms delivers real mail to nohlanb44@gmail.com.
   Paste the access key into assets/config.js and submissions go live.
   Until a key exists the form never claims success — it explains what is missing. */

const CONFIG = window.NOHLAN_CONFIG || {};
const ENDPOINT = 'https://api.web3forms.com/submit';
const RECIPIENT = 'nohlanb44@gmail.com';

const form = document.getElementById('contactForm');
if (form) {
  const status = document.getElementById('formStatus');
  const submitBtn = form.querySelector('button[type="submit"]');
  const openedAt = Date.now();

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

  function setState(kind, message) {
    status.className = `form-status is-${kind}`;
    status.textContent = message || '';
    status.hidden = !message;
  }

  function validate(data) {
    const errors = {};
    if (data.fullname.trim().length < 2) errors.fullname = 'Please enter your full name.';
    if (!data.email) errors.email = 'Please enter your email address.';
    else if (!EMAIL_RE.test(data.email)) errors.email = 'Please enter a valid email address.';
    if (data.message.trim().length < 10) errors.message = 'Please tell us a little more (10 characters minimum).';
    return errors;
  }

  function fieldError(el, msg) {
    const err = form.querySelector(`.field__error[data-for="${el.name}"]`);
    if (err) err.textContent = msg;
    el.closest('.field')?.classList.toggle('has-error', Boolean(msg));
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.honey.value) return; // silently drop bot submissions

    const data = {
      fullname: form.fullname.value,
      company: form.company.value,
      email: form.email.value,
      subject: form.subject.value,
      message: form.message.value,
    };

    const errors = validate(data);
    ['fullname', 'company', 'email', 'subject', 'message'].forEach((k) => {
      if (form[k]) fieldError(form[k], errors[k] || '');
    });
    if (Object.keys(errors).length) {
      setState('error', 'Please correct the highlighted fields.');
      form.querySelector('.has-error input, .has-error textarea')?.focus();
      return;
    }

    if (Date.now() - openedAt < 2500) {
      setState('error', 'That was quick — please take a moment and submit again.');
      return;
    }

    const key = CONFIG.web3formsAccessKey;
    if (!key || /^YOUR_/.test(key)) {
      setState('error',
        `Form delivery is not configured yet. Email your enquiry directly to ${RECIPIENT}.`);
      return;
    }

    submitBtn.disabled = true;
    submitBtn.classList.add('is-busy');
    setState('pending', 'Sending your message…');

    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: key,
          subject: data.subject ? `NOHLAN F4 — ${data.subject}` : 'NOHLAN F4 — new contact enquiry',
          from_name: data.fullname || 'NOHLAN F4 website',
          replyto: data.email,
          name: data.fullname,
          company: data.company,
          email: data.email,
          subject_field: data.subject,
          message: `${data.message}\n\n—\nName: ${data.fullname}\nCompany: ${data.company || '—'}\nEmail: ${data.email}`,
          botcheck: '',
        }),
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok && out.success) {
        setState('success',
          'Thank you for your message and for your interest in NOHLAN F4. Your enquiry has been successfully submitted. I will get back to you as soon as possible.');
        form.reset();
      } else {
        setState('error', out.message || 'Something went wrong while sending your message. Please try again.');
      }
    } catch {
      setState('error', `Something went wrong while sending your message. Please try again, or write to ${RECIPIENT}.`);
    } finally {
      submitBtn.disabled = false;
      submitBtn.classList.remove('is-busy');
    }
  });

  form.querySelectorAll('input, textarea').forEach((el) => {
    el.addEventListener('input', () => {
      const err = form.querySelector(`.field__error[data-for="${el.name}"]`);
      if (err) err.textContent = '';
      el.closest('.field')?.classList.remove('has-error');
    });
  });
}
