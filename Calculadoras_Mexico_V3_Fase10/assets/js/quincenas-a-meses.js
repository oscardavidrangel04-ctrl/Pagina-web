(() => {
  'use strict';
  const form = document.getElementById('duration-form');
  if (!form) return;
  const input = document.getElementById('quincenas');
  const error = document.getElementById('duration-error');
  const result = document.getElementById('duration-result');
  const number = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 6 });
  function calculate() {
    const value = input.valueAsNumber;
    if (input.value.trim() === '' || !Number.isFinite(value) || value < 0 || value > 1000000000) {
      error.textContent = 'Introduce un número de quincenas entre 0 y 1,000,000,000.';
      input.setAttribute('aria-invalid', 'true');
      result.replaceChildren();
      input.focus();
      return;
    }
    error.textContent = '';
    input.removeAttribute('aria-invalid');
    const q = number.format(value), m = number.format(value / 2), y = number.format(value / 24);
    const monthLabel = value / 2 === 1 ? 'mes' : 'meses';
    const yearLabel = value / 24 === 1 ? 'año' : 'años';
    const heading = document.createElement('h3');
    heading.textContent = `Equivalencia de ${q} ${value === 1 ? 'quincena' : 'quincenas'}`;
    const total = document.createElement('p');
    total.className = 'duration-total';
    const months = document.createElement('strong');
    months.textContent = `${m} ${monthLabel}`;
    total.append(months, ` · ${y} ${yearLabel}`);
    const explanation = document.createElement('p');
    explanation.textContent = `${q} ÷ 2 = ${m} ${monthLabel}. ${q} ÷ 24 = ${y} ${yearLabel}. Valores mostrados con hasta seis decimales.`;
    result.replaceChildren(heading, total, explanation);
    // Express whole payment counts without rounding a fraction of a year.
    if (Number.isInteger(value) && value > 0 && value % 24 !== 0) {
      const years = Math.floor(value / 24);
      const monthsLeft = Math.floor((value % 24) / 2);
      const parts = [];
      if (years) parts.push(`${years} ${years === 1 ? 'año' : 'años'}`);
      if (monthsLeft) parts.push(`${monthsLeft} ${monthsLeft === 1 ? 'mes' : 'meses'}`);
      if (value % 2) parts.push('1 quincena');
      if (parts.length > 1) {
        const exact = document.createElement('p');
        exact.textContent = new Intl.ListFormat('es-MX').format(parts) + ' con dos pagos al mes.';
        total.after(exact);
      }
    }
  }
  form.addEventListener('submit', event => { event.preventDefault(); calculate(); });
  form.addEventListener('reset', () => {
    // Wait until the browser restores the HTML default.
    setTimeout(calculate, 0);
  });
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    error.textContent = '';
    result.textContent = 'Pulsa Convertir plazo para actualizar el resultado.';
  });
  form.querySelectorAll('[data-quincenas]').forEach(button => {
    button.addEventListener('click', () => {
      input.value = button.dataset.quincenas;
      calculate();
    });
  });
  // Activate only after all controls are ready.
  form.removeAttribute('inert');
  const requested = new URLSearchParams(location.search).get('quincenas');
  if (requested !== null) {
    input.value = requested;
    calculate();
  } else if (input.value !== input.defaultValue) {
    calculate();
  }
})();
