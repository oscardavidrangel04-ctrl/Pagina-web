/* Uses the published 2026 tariff tables in tablas.js. No subsidy or net-pay estimate. */
(function (root) {
  'use strict';
  if (typeof module !== 'undefined' && module.exports) module.exports = require('./tablas.js');
  if (typeof document === 'undefined') return;
  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('isrConsulta');
    if (!form) return;
    const input = document.getElementById('isrBase'), period = document.getElementById('isrPeriodo');
    const result = document.getElementById('isrConsultaResultado'), error = document.getElementById('isrConsultaError');
    const money = n => new Intl.NumberFormat('es-MX', {style:'currency', currency:'MXN'}).format(n);
    const tableIds = {semanal:'tabla-isr-semanal', quincenal:'tabla-isr-quincenal', mensual:'tabla-isr-mensual'};
    form.addEventListener('submit', event => {
      event.preventDefault(); error.textContent = ''; input.removeAttribute('aria-invalid');
      document.querySelectorAll('.isr-tariff-scroll tr[aria-current]').forEach(row => row.removeAttribute('aria-current'));
      try {
        if (!input.value.trim() || !input.checkValidity()) throw new Error('Escribe una base mayor que cero, con hasta dos decimales.');
        const value = root.CMISRTarifa.calculate(Number(input.value), period.value);
        const row = document.getElementById(tableIds[period.value]).nextElementSibling.querySelectorAll('tbody tr')[value.index];
        row.setAttribute('aria-current', 'true');
        result.innerHTML = '<p><strong>ISR de tarifa: ' + money(value.tax) + '</strong> antes de subsidio y ajustes.</p>' +
          '<p>' + money(value.income) + ' − ' + money(value.row.limiteInferior) + ' = ' + money(value.excess) + ' de excedente. ' +
          money(value.row.cuotaFija) + ' + (' + money(value.excess) + ' × ' + value.row.porcentaje + '%) = ' + money(value.tax) + '.</p>' +
          '<p>Tasa marginal: ' + value.row.porcentaje + '%. Tasa efectiva de esta tarifa: ' + value.effective.toFixed(2) + '%.</p>' +
          '<p><a href="#' + tableIds[period.value] + '">Ver el renglón en la tabla ' + period.value + '</a> · ' +
          '<a href="/calculadoras/isr.html">Abrir este caso en la calculadora de ISR</a></p>';
        result.querySelector('a[href="/calculadoras/isr.html"]').hash = scenarioFragment({salario: input.value, periodo: period.value});
      } catch (e) {input.setAttribute('aria-invalid', 'true'); error.textContent = e.message; result.textContent = 'Revisa los datos para consultar la tarifa.'; input.focus();}
    });
    form.addEventListener('input', () => {
      error.textContent = ''; input.removeAttribute('aria-invalid');
      result.textContent = 'Presiona Consultar tarifa para actualizar el resultado.';
      document.querySelectorAll('.isr-tariff-scroll tr[aria-current]').forEach(row => row.removeAttribute('aria-current'));
    });
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
