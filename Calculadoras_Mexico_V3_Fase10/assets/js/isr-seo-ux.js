document.addEventListener('DOMContentLoaded', () => {
  const income = document.getElementById('salario');
  const period = document.getElementById('periodo');
  const calc = document.querySelector('.calc-button');
  const guide = document.getElementById('isr-period-guide');
  const result = document.getElementById('resultado');
  const initialResult = result?.firstElementChild?.cloneNode(true);
  const copy = {
    mensual: '<strong>Mensual:</strong> captura el ingreso bruto que corresponde al mes completo.',
    quincenal: '<strong>Quincenal:</strong> captura el ingreso bruto correspondiente a 15 días.',
    semanal: '<strong>Semanal:</strong> captura el ingreso bruto correspondiente a siete días.'
  };
  function sync() {
    if (guide && period) guide.innerHTML = copy[period.value] || copy.mensual;
  }
  // Cambiar la tarifa sin reutilizar un resultado previo ni calcular el importe de ejemplo.
  function selectPeriod(value) {
    if (!period || period.value === value || !Object.hasOwn(copy, value)) return;
    period.value = value;
    period.dispatchEvent(new Event('change', {bubbles: true}));
  }
  function applyLink() {
    if (location.hash === '#calcular-isr-quincenal') selectPeriod('quincenal');
  }
  document.querySelectorAll('[data-isr-periodo]').forEach(link => {
    link.addEventListener('click', event => {
      if (!event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        selectPeriod(link.dataset.isrPeriodo);
      }
    });
  });
  document.querySelectorAll('[data-isr-amount]').forEach(btn => btn.addEventListener('click', () => {
    if (!income) return;
    income.value = btn.dataset.isrAmount;
    income.dispatchEvent(new Event('input', {bubbles: true}));
    calc?.click();
    income.focus();
  }));
  period?.addEventListener('change', () => {
    sync();
    if (result?.dataset.ready === 'true' && initialResult) {
      result.removeAttribute('data-ready');
      result.replaceChildren(initialResult.cloneNode(true));
    }
  });
  document.querySelector('[data-form-reset]')?.addEventListener('click', () => setTimeout(sync, 0));
  window.addEventListener('hashchange', applyLink);
  applyLink();
  sync();
});
