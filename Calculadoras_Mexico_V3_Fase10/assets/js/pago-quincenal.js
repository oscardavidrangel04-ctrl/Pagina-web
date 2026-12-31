/* Ordinary gross pay by period. No tax, subsidy, social-security or payroll engine. */
(function (root) {
  'use strict';
  const divisors = Object.freeze({mensual: 30, semanal: 7, diario: 1});
  function pesos(cents) {
    return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
  }
  function calculate(amount, period = 'mensual') {
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 1e12) {
      throw new RangeError('Ingresa un salario bruto mayor que cero y de hasta 1,000,000,000,000 MXN.');
    }
    if (!Object.hasOwn(divisors, period)) throw new RangeError('Selecciona Mensual, Semanal o Diario.');
    if (Number(amount.toFixed(2)) !== amount) throw new RangeError('Escribe el salario con un máximo de dos decimales.');
    const daily = amount / divisors[period];
    const monthly = period === 'mensual' ? amount : daily * 30;
    const quincenal = period === 'mensual' ? amount / 2 : daily * 15, catorcenal = daily * 14;
    // Round each final amount once. Never multiply a daily rate rounded to cents.
    const cents = BigInt(Math.round(amount * 100));
    const divisor = BigInt(divisors[period]);
    const forDays = n => (cents * BigInt(n) + divisor / 2n) / divisor;
    const halfMonth = forDays(15), fortnight = forDays(14);
    const dayAmounts = Array.from({length: 16}, (_, i) => pesos(forDays(i + 1)));
    const monthlyAmount = pesos(forDays(30));
    const payments = [[24, halfMonth], [26, fortnight], [27, fortnight]].map(([count, installment]) => ({
      count, amount: pesos(installment), total: pesos(BigInt(count) * installment)
    }));
    const dailyAmount = dayAmounts[0];
    // For an odd number of cents, also show a split that preserves the monthly total.
    const remainderPayment = period === 'mensual' && cents % 2n ? pesos(cents - halfMonth) : null;
    return {monthly, daily, quincenal, catorcenal, payments, dailyAmount, monthlyAmount, dayAmounts, remainderPayment,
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
    const preview = document.getElementById('qn-preview-pay');
    const formulas = {mensual: 'Mensual ÷ 2', semanal: 'Semanal ÷ 7 × 15', diario: 'Diario × 15'};
    function syncPeriod() {
      const valid = Object.hasOwn(divisors, period.value);
      const amount = valid && salary.validity.valid
        ? ` = ${CM_MONEY_FORMAT.format(calculate(salary.valueAsNumber, period.value).payments[0].amount)} brutos` : '';
      preview.textContent = valid ? formulas[period.value] + amount : 'Elige el periodo del salario.';
    }
    syncPeriod();
    period.addEventListener('change', syncPeriod);
    document.querySelector('[data-form-reset]')?.addEventListener('click', () => setTimeout(() => {
      syncPeriod();
      document.getElementById('salario-error')?.remove();
      salary.setAttribute('aria-describedby', 'quincenal-input-help');
    }, 0));

    function partialPay(r) {
      const panel = document.getElementById('days-to-pay').content.firstElementChild.cloneNode(true);
      const days = panel.querySelector('[data-days]');
      for (let n = 1; n <= r.dayAmounts.length; n++) {
        days.add(new Option(n === 1 ? '1 día' : `${n} días`, String(n), n === 15, n === 15));
      }
      function update() {
        const count = Number(days.value);
        const amount = r.dayAmounts[count - 1];
        const difference = BigInt(amount.replace('.', '')) - BigInt(r.dayAmounts[14].replace('.', ''));
        const absolute = pesos(difference < 0n ? -difference : difference);
        panel.querySelector('[data-sum]').textContent = `${CM_MONEY_FORMAT.format(amount)} brutos por ${days.selectedOptions[0].text}`;
        panel.querySelector('[data-dates]').textContent = difference === 0n
          ? 'Mismo importe que la referencia de 15 días.'
          : `${CM_MONEY_FORMAT.format(absolute)} ${difference < 0n ? 'menos' : 'más'} que la referencia de 15 días.`;
      }
      panel.addEventListener('input', event => event.stopPropagation());
      panel.addEventListener('change', event => { event.stopPropagation(); update(); });
      update();
      return panel;
    }
    // Keep the user's original calculation in this document only. No earnings
    // are added to history.state or the URL when returning from a table example.
    // An in-page jump (for example to ISR) can start a second set of examples.
    // Each history entry gets a separate snapshot, kept in memory only.
    const originals = new Map();
    function applyExample(example) {
      clearTimeout(root.saveCalculatorForm?.timer);
      salary.value = example.get('salario');
      period.value = example.get('periodo') ?? 'mensual';
      form.querySelector('.calc-button').click();
    }
    root.addEventListener('popstate', event => {
      if (!event.state?.quincenalExample) return;
      clearTimeout(root.saveCalculatorForm?.timer);
      const destination = location.href;
      // Wait for the browser to finish restoring its own form controls.
      setTimeout(() => {
        if (location.href !== destination) return;
        const previous = originals.get(event.state.quincenalOrigin);
        if (previous?.url === destination) {
          salary.value = previous.amount;
          period.value = previous.period;
          syncPeriod();
          if (previous.ready) form.querySelector('.calc-button').click();
          else {
            for (const field of [salary, period]) {
              if (previous.invalid.includes(field.id)) field.setAttribute('aria-invalid', 'true');
              else field.removeAttribute('aria-invalid');
            }
            result.removeAttribute('data-ready');
            result.replaceChildren(...previous.preview);
            if (previous.invalid.length) form.querySelector('.calc-button').click();
          }
        } else if (location.hash.startsWith(scenario)) {
          const example = new URLSearchParams(location.hash.slice(scenario.length));
          if (!example.get('salario')) return location.reload();
          applyExample(example);
        } else {
          // A full reload or a restored tab no longer has the in-memory snapshot.
          location.reload();
        }
      }, 0);
    });
    // Use the same shareable links for table examples and the $275 exercise.
    // A normal click can calculate locally without reloading the page.
    for (const link of document.querySelectorAll('main a[href*="#escenario?"]')) {
      if (link.origin !== location.origin || link.pathname !== location.pathname) continue;
      link.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
            event.shiftKey || event.altKey) return;
        const example = new URLSearchParams(link.hash.slice(scenario.length));
        const basis = example.get('periodo');
        if (!root.saveCalculatorForm || !example.get('salario') || !Object.hasOwn(divisors, basis)) return;
        event.preventDefault();
        if (link.href !== location.href) {
          const ready = result.dataset.ready === 'true';
          const id = originals.has(history.state?.quincenalOrigin)
            ? history.state.quincenalOrigin : originals.size + 1;
          originals.set(id, {url: location.href, amount: salary.value, period: period.value,
            invalid: [salary, period].filter(field => field.getAttribute('aria-invalid') === 'true').map(field => field.id),
            ready, preview: ready ? null : [...result.childNodes]});
          history.replaceState({...history.state, quincenalExample: true, quincenalOrigin: id}, '');
          history.pushState({quincenalExample: true}, '', link.href);
        }
        document.getElementById('calculadora').scrollIntoView();
        applyExample(example);
      });
    }
    const fail = (message, field) => {
      result.removeAttribute('data-ready'); result.textContent = message;
      field.setAttribute('aria-invalid', 'true'); field.focus();
    };
    form.addEventListener('submit', event => {
      event.preventDefault();
      syncPeriod();
      salary.removeAttribute('aria-invalid'); period.removeAttribute('aria-invalid');
      if (!salary.value.trim() || !salary.validity.valid) {
        fail('Escribe un salario bruto mayor que cero y de hasta 1,000,000,000,000 MXN, con hasta dos decimales.', salary); return;
      }
      let r;
      try { r = calculate(Number(salary.value), period.value); }
      catch (error) { fail(error.message, Object.hasOwn(divisors, period.value) ? salary : period); return; }
      const quincena = CM_MONEY_FORMAT.format(r.payments[0].amount);
      const catorcena = CM_MONEY_FORMAT.format(r.payments[1].amount);
      const operation = period.value === 'mensual'
        ? `${money(Number(salary.value))} mensuales ÷ 2 = ${quincena} por quincena. La referencia diaria usa mensual ÷ 30.`
        : period.value === 'semanal'
        ? `${money(salary.valueAsNumber)} semanales ÷ 7 × 15 = ${quincena} por quincena. El mes de referencia tiene 30 días.`
        : `${money(Number(salary.value))} diarios × 15 = ${quincena} por quincena. La referencia mensual usa diario × 30.`;
      showRows([
        {label: period.value === 'semanal' ? 'Referencia de 30 días' : 'Salario mensual', value: CM_MONEY_FORMAT.format(r.monthlyAmount)},
        {label: 'Salario diario', value: CM_MONEY_FORMAT.format(r.dailyAmount)},
        {label: 'Pago quincenal', value: quincena, total: true}
      ], `${operation} Todos los importes son brutos de referencia: no se descuentan ISR, IMSS ni otros conceptos. Los decimales intermedios se conservan; se muestran centavos al final.`);
      if (r.remainderPayment !== null) {
        const split = document.createElement('p');
        split.className = 'quincenal-split';
        split.textContent = `Para que los dos pagos sumen ${money(r.monthly)}, una opción es repartir ${quincena} y ${CM_MONEY_FORMAT.format(r.remainderPayment)}. Si redondeas ambos hacia arriba, sumas un centavo de más.`;
        result.querySelector('.result-grid').after(split);
      }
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
      actions.before(partialPay(r), more, details, tax);
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.textContent = 'Editar sueldo';
      edit.addEventListener('click', () => { salary.focus(); salary.select(); });
      actions.prepend(edit);
      result.focus({preventScroll: true});
      if (matchMedia('(max-width: 800px)').matches) result.scrollIntoView({block: 'start'});
    });
    form.addEventListener('input', () => {
      syncPeriod();
      if (result.dataset.ready === 'true') {
        result.removeAttribute('data-ready');
        result.textContent = 'Los datos cambiaron. Pulsa Calcular para actualizar tu quincena.';
      }
    });
  });
})(globalThis);
