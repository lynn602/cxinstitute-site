(function () {
  const form = document.getElementById('keynote-booking-form');
  if (!form) return;

  const selected = new URLSearchParams(location.search).get('keynote');
  if ([...form.elements.keynote.options].some(option => option.value === selected)) {
    form.elements.keynote.value = selected;
  }
  const started = Date.now();
  const status = form.querySelector('.ke-status');
  const button = form.querySelector('button[type=submit]');
  const fallback = document.getElementById('email-booking-details');
  const labels = {
    keynote: 'booking type',
    keynote_format: 'event format',
    delegate_types: 'type of delegates',
    message: 'event details (at least 10 characters)',
    presentation_from: 'presentation or panel discussion start time',
    presentation_to: 'presentation or panel discussion end time',
    time_ranges: 'set-up and presentation or panel discussion times'
  };
  const show = (kind, message) => {
    status.className = 'ke-status ' + kind;
    status.textContent = message;
  };

  fallback?.addEventListener('click', () => {
    const fields = new FormData(form);
    fields.delete('website');
    const lines = [...fields].filter(([, value]) => value).map(([key, value]) =>
      (key.startsWith('presentation_') ? labels[key] : key.replace(/_/g, ' ')) + ': ' + value);
    const body = 'Speaker booking details\n\n' + lines.join('\n');
    location.href = 'mailto:lynn@cx-company.com?subject=' +
      encodeURIComponent('Speaker booking confirmation') + '&body=' + encodeURIComponent(body);
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled || !form.reportValidity()) return;
    const fields = new FormData(form);
    const data = Object.fromEntries(fields);
    data.delegate_types = fields.getAll('delegate_types');
    data.technical = fields.getAll('technical');
    if (!data.delegate_types.length) {
      show('err', 'Please select at least one delegate type.');
      form.querySelector('[name=delegate_types]').focus();
      return;
    }
    if (data.setup_from >= data.setup_to || data.presentation_from >= data.presentation_to ||
        data.setup_to > data.presentation_from) {
      show('err', 'Enter each end time after its start time. The dry run must finish by the start of the presentation or panel discussion.');
      return;
    }

    data.elapsed = Date.now() - started;
    button.disabled = true;
    button.textContent = 'Sending…';
    show('', '');
    try {
      const response = await fetch('/api/keynote-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const result = await response.json();
      if (response.ok && result.ok) {
        show('ok', 'Thank you. Your booking confirmation has been sent to Lynn, and a copy has been emailed to you.');
        form.reset();
      } else if (result.error === 'invalid' && Array.isArray(result.fields)) {
        const names = result.fields.map(key => labels[key] || key.replace(/_/g, ' '));
        show('err', 'Please check the following fields: ' + names.join(', ') + '. Your entries have been retained.');
        form.elements.namedItem(result.fields[0])?.focus?.();
      } else if (response.status === 413) {
        show('err', 'Your entries have been retained. Please shorten the event details or technical notes, then try again.');
      } else {
        show('err', 'We could not send your booking confirmation. Your entries have been retained. Please try again or select “Email booking details instead”.');
      }
    } catch {
      show('err', 'There was a connection problem. Your entries have been retained. Please try again or select “Email booking details instead”.');
    } finally {
      button.disabled = false;
      button.textContent = 'Confirm Booking';
    }
  });
})();
