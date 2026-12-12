(function (root) {
  'use strict';

  function estimate(monthly, days, worked) {
    if (!Number.isFinite(monthly) || monthly <= 0 || monthly > 1e9 || Number(monthly.toFixed(2)) !== monthly) throw new Error('Captura un sueldo mensual positivo de hasta 1,000,000,000, con hasta dos decimales.');
    if (!Number.isFinite(days) || days < 15 || days > 365 || !Number.isInteger(days * 2)) throw new Error('Captura de 15 a 365 días de prestación anual, en incrementos de medio día.');
    if (!Number.isInteger(worked) || worked < 1 || worked > 365) throw new Error('Captura entre 1 y 365 días computables enteros de 2026.');
    var daily = monthly / 30, annual = daily * days;
    // The comparison is between amounts payable in cents, each rounded once.
    const monthlyCents = BigInt(Math.round(monthly * 100));
    const divisor = 30n * 2n * 365n;
    function proportionalCents(benefitDays) {
      return Number((monthlyCents * BigInt(benefitDays * 2) * BigInt(worked) + divisor / 2n) / divisor);
    }
    const paidCents = proportionalCents(days), referenceCents = proportionalCents(15);
    return {daily: daily, annual: annual, proportional: annual * worked / 365, minimum: daily * 15 * worked / 365,
      roundedProportional: paidCents / 100, roundedMinimum: referenceCents / 100, difference: (paidCents - referenceCents) / 100};
  }
  if (typeof module === 'object' && module.exports) module.exports = {estimate: estimate};
  root.CMAguinaldoAntiguedad = {estimate: estimate};
  if (typeof document === 'undefined') return;

  function money(value) {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  }

  function init() {
    if (!document.body || document.body.dataset.article !== 'aguinaldo-antiguedad') return;
    var salary = document.getElementById('antiguedadSueldo');
    var benefitDays = document.getElementById('antiguedadDiasAguinaldo');
    var workedDays = document.getElementById('antiguedadDiasTrabajados');
    var button = document.getElementById('calcularAguinaldoAntiguedad');
    var result = document.getElementById('resultadoAguinaldoAntiguedad');
    if (!salary || !benefitDays || !workedDays || !button || !result) return;

    function showError(message) {
      result.classList.remove('has-result');
      result.innerHTML = '<span role="alert"><strong>Revisa los datos.</strong> ' + message + '</span>';
      result.focus({ preventScroll: true });
    }

    function calculate() {
      var monthly = Number(salary.value);
      var days = Number(benefitDays.value);
      var worked = Number(workedDays.value);
      var value;
      try {value = estimate(monthly, days, worked);} catch (error) {return showError(error.message);}
      var daily = value.daily, annual = value.annual, proportional = value.roundedProportional;
      const fragment = scenarioFragment({
        tipoSalario: 'fijo', periodoSalario: 'mensual', salario: monthly,
        diasAguinaldo: days, modoAguinaldo: 'dias', diasTrabajados: worked
      }, 'calculadora');
      result.classList.add('has-result');
      result.innerHTML =
        '<div class="aguinaldo-result-main"><div><span>Aguinaldo bruto estimado</span><strong>' + money(proportional) + '</strong></div><small>' + (worked === 365 ? 'Año completo' : worked + ' días trabajados') + '</small></div>' +
        '<div class="aguinaldo-result-details"><div><span>Salario diario</span><strong>' + money(daily) + '</strong></div><div><span>Aguinaldo anual</span><strong>' + money(annual) + '</strong></div><div><span>Proporción trabajada</span><strong>' + (worked / 365 * 100).toLocaleString('es-MX', { maximumFractionDigits: 2 }) + '%</strong></div></div>' +
        '<p>Referencia con 15 días anuales: ' + money(value.roundedMinimum) + '. Diferencia de tu prestación: ' + money(value.difference) + ' brutos.</p>' +
        '<p><a href="/calculadoras/aguinaldo.html' + fragment.replaceAll('&', '&amp;') + '">Continuar con este escenario en la calculadora de aguinaldo</a></p>';
      result.focus({ preventScroll: true });
    }

    button.addEventListener('click', calculate);
    [salary, benefitDays, workedDays].forEach(function (input) {
      input.addEventListener('input', function () {result.classList.remove('has-result'); result.textContent = 'Datos actualizados. Vuelve a calcular para ver el aguinaldo.';});
      input.addEventListener('keydown', function (event) { if (event.key === 'Enter') {event.preventDefault(); calculate();} });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof globalThis === 'object' ? globalThis : this);
