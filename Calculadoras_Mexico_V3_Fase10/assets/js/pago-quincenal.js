/* Ordinary gross pay by period. No tax, subsidy, social-security or payroll engine. */
(function (root) {
  'use strict';
  function pesos(cents) {
    return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
  }
  function calculate(amount, period = 'mensual') {
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 1e12) {
      throw new RangeError('Ingresa un salario bruto mayor que cero y de hasta 1,000,000,000,000 MXN.');
    }
    if (!['mensual', 'diario'].includes(period)) throw new RangeError('Selecciona Mensual o Diario.');
    if (Number(amount.toFixed(2)) !== amount) throw new RangeError('Escribe el salario con un máximo de dos decimales.');
    const daily = period === 'mensual' ? amount / 30 : amount;
    const monthly = period === 'mensual' ? amount : amount * 30;
    const quincenal = period === 'mensual' ? amount / 2 : amount * 15, catorcenal = daily * 14;
    // A series of identical deposits repeats the payable cent amount at each payment.
    const cents = BigInt(Math.round(amount * 100));
    const halfMonth = period === 'mensual' ? (cents + 1n) / 2n : cents * 15n;
    const fortnight = period === 'mensual' ? (cents * 14n + 15n) / 30n : cents * 14n;
    const payments = [[24, halfMonth], [26, fortnight], [27, fortnight]].map(([count, installment]) => ({
      count, amount: pesos(installment), total: pesos(BigInt(count) * installment)
    }));
    const dailyAmount = pesos(period === 'mensual' ? (cents + 15n) / 30n : cents);
    return {monthly, daily, quincenal, catorcenal, payments, dailyAmount,
      payments24: Number(payments[0].total), payments26: Number(payments[1].total), payments27: Number(payments[2].total)};
  }
  if (typeof module === 'object' && module.exports) module.exports = {calculate};
  if (typeof document === 'undefined') return;
  root.CMPagoQuincenal = Object.freeze({calculate});
  document.addEventListener('DOMContentLoaded', () => {
    if (document.body.dataset.calc !== 'pago-quincenal') return;
    const form = document.getElementById('quincenal-form');
    const salary = document.getElementById('salario');
    const period = document.getElementById('periodo');
    const result = document.getElementById('resultado');
    const scenario = '#escenario?';
    const params = new URLSearchParams(location.hash.startsWith(scenario)
      ? location.hash.slice(scenario.length) : location.search);
    // Old shared links predate this selector and always mean monthly gross pay.
    // common.js restores controls first, then schedules the automatic calculation.
    if (params.has('salario') && !params.has('periodo')) period.value = 'mensual';
    // Use the same shareable links for table examples and the $275 exercise.
    // A normal click can calculate locally without reloading the page.
    for (const link of document.querySelectorAll('main a[href*="#escenario?"]')) {
      if (link.origin !== location.origin || link.pathname !== location.pathname) continue;
      link.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
            event.shiftKey || event.altKey) return;
        const example = new URLSearchParams(link.hash.slice(scenario.length));
        const basis = example.get('periodo');
        if (!example.has('salario') || !['mensual', 'diario'].includes(basis)) return;
        event.preventDefault();
        if (link.href !== location.href) history.pushState(null, '', link.href);
        salary.value = example.get('salario');
        period.value = basis;
        document.getElementById('calculadora').scrollIntoView();
        form.requestSubmit();
      });
    }
    const fail = (message, field) => {
      result.removeAttribute('data-ready'); result.textContent = message;
      field.setAttribute('aria-invalid', 'true'); field.focus();
    };
    form.addEventListener('submit', event => {
      event.preventDefault();
      salary.removeAttribute('aria-invalid'); period.removeAttribute('aria-invalid');
      if (!salary.value.trim() || !salary.validity.valid) {
        fail('Escribe un salario bruto mayor que cero y de hasta 1,000,000,000,000 MXN, con hasta dos decimales.', salary); return;
      }
      let r;
      try { r = calculate(Number(salary.value), period.value); }
      catch (error) { fail(error.message, ['mensual', 'diario'].includes(period.value) ? salary : period); return; }
      const quincena = CM_MONEY_FORMAT.format(r.payments[0].amount);
      const catorcena = CM_MONEY_FORMAT.format(r.payments[1].amount);
      const operation = period.value === 'mensual'
        ? `${money(Number(salary.value))} mensuales ÷ 2 = ${quincena} por quincena. La referencia diaria usa mensual ÷ 30.`
        : `${money(Number(salary.value))} diarios × 15 = ${quincena} por quincena. La referencia mensual usa diario × 30.`;
      showRows([
        {label: 'Salario mensual', value: money(r.monthly)},
        {label: 'Salario diario', value: CM_MONEY_FORMAT.format(r.dailyAmount)},
        {label: 'Pago quincenal', value: quincena, total: true}
      ], `${operation} Todos los importes son brutos de referencia: no se descuentan ISR, IMSS ni otros conceptos. Los decimales intermedios se conservan; se muestran centavos al final.`);
      const details = document.createElement('details'); details.className = 'result-steps quincenal-comparison';
      const summary = document.createElement('summary'); summary.textContent = 'Comparar la misma cuota diaria en 14 y 15 días'; details.append(summary);
      for (const [label, value] of [['Referencia bruta de 14 días', catorcena], ['Referencia bruta de 15 días', quincena]]) {
        const row = document.createElement('div'); row.className = 'result-row';
        const strong = document.createElement('strong'); strong.textContent = label;
        const span = document.createElement('span'); span.textContent = value;
        row.append(strong, span); details.append(row);
      }
      const note = document.createElement('p');
      note.textContent = 'Se multiplica la misma cuota diaria, sin cambiar sus decimales. Esto compara días de referencia, no ofertas de sueldo ni depósitos garantizados. Dos pagos por mes y pagos cada 14 días siguen calendarios distintos.';
      const calendar = document.createElement('a'); calendar.href = '#quincena-catorcena'; calendar.textContent = 'Revisar quincena, catorcena y calendario de pagos';
      details.append(note, calendar);
      const annualHeading = document.createElement('h3'); annualHeading.textContent = 'Suma de pagos con el mismo importe por periodo'; details.append(annualHeading);
      for (const {count, amount: payment, total} of r.payments) {
        const row = document.createElement('div'); row.className = 'result-row'; row.dataset.paymentCount = String(count);
        const label = document.createElement('strong'); label.textContent = `${count} pagos de ${CM_MONEY_FORMAT.format(payment)} (${count === 24 ? '15' : '14'} días de referencia)`;
        const amount = document.createElement('span'); amount.textContent = CM_MONEY_FORMAT.format(total); row.append(label, amount); details.append(row);
      }
      const annualNote = document.createElement('p'); annualNote.textContent = 'Son sumas hipotéticas de pagos brutos constantes: 24 × 15 representa 360 días de referencia; 26 × 14, 364; y 27 × 14, 378. Tener 27 fechas de cobro dentro de un año no significa trabajar 378 días de ese año: los periodos pueden cruzar sus límites. No son tres sueldos anuales equivalentes; revisa el calendario, los importes pactados y los conceptos del recibo.'; details.append(annualNote);
      const tax = document.createElement('p');
      const taxLink = document.createElement('a'); taxLink.href = '#isr-quincenal-pasos'; taxLink.textContent = 'Cómo revisar ISR y deducciones de esta quincena'; tax.append(taxLink);
      const actions = result.querySelector('.result-actions');
      result.querySelector('.result-heading > span').textContent = 'Antes de descuentos · MXN';
      const more = document.createElement('details');
      more.className = 'qn-more';
      const moreLabel = document.createElement('summary');
      moreLabel.textContent = 'Ver el desglose y las comparaciones';
      more.append(moreLabel);
      for (const block of result.querySelectorAll('.result-insight, .result-chart, .result-steps, .result-comparison, .result-simulation')) {
        more.append(block);
      }
      actions.before(more, details, tax);
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.textContent = 'Editar sueldo';
      edit.addEventListener('click', () => { salary.focus(); salary.select(); });
      actions.prepend(edit);
      result.focus({preventScroll: true});
      if (matchMedia('(max-width: 800px)').matches) result.scrollIntoView({block: 'start'});
    });
    form.addEventListener('input', () => {
      if (result.dataset.ready === 'true') {
        result.removeAttribute('data-ready');
        result.textContent = 'Los datos cambiaron. Pulsa Calcular para actualizar tu quincena.';
      }
    });
  });
})(globalThis);
