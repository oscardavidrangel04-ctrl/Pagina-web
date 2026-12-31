/* Page-specific arithmetic. Ordinary pay conversion is not SDI, SBC or tax calculation. */
(function (root) {
  'use strict';
  const days = Object.freeze({mensual: 30, quincenal: 15, semanal: 7, diario: 1});
  const annualPeriods = {
    mensual: [12, '12 pagos mensuales iguales'],
    quincenal: [24, '24 pagos quincenales iguales'],
    semanal: [52, '52 pagos semanales iguales'],
    diario: [365, '365 días al importe diario capturado']
  };
  // Redondear cada importe final, nunca la cuota diaria intermedia.
  function pesos(cents, numerator, denominator = 1) {
    const divisor = BigInt(denominator);
    const rounded = (cents * BigInt(numerator) + divisor / 2n) / divisor;
    return `${rounded / 100n}.${String(rounded % 100n).padStart(2, '0')}`;
  }
  function calculate(amount, period) {
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 1e12) {
      throw new RangeError('Ingresa un sueldo mayor que cero y de hasta 1,000,000,000,000 MXN.');
    }
    if (!Object.hasOwn(days, period)) throw new RangeError('Selecciona un periodo válido.');
    if (Number(amount.toFixed(2)) !== amount) throw new RangeError('Escribe el sueldo con un máximo de dos decimales.');
    const divisor = days[period], daily = amount / divisor;
    const [periodsPerYear, annualBasis] = annualPeriods[period];
    const cents = BigInt(Math.round(amount * 100));
    const annualAmount = pesos(cents, periodsPerYear);
    const amounts = {
      daily: pesos(cents, 1, divisor), weekly: pesos(cents, 7, divisor),
      quincenal: pesos(cents, 15, divisor), monthly30: pesos(cents, 30, divisor),
      monthly365: pesos(cents, 365, divisor * 12), monthly52: pesos(cents, 7 * 52, divisor * 12),
      fourWeeklyPayments: pesos(cents, 28, divisor), fiveWeeklyPayments: pesos(cents, 35, divisor)
    };
    return {divisor, daily, weekly: daily * 7, quincenal: daily * 15,
      annualAmount, annualBasis, amounts,
      monthly30: daily * 30, monthly365: daily * 365 / 12, monthly52: daily * 7 * 52 / 12,
      fourWeeklyPayments: daily * 7 * 4, fiveWeeklyPayments: daily * 7 * 5};
  }
  if (typeof module === 'object' && module.exports) module.exports = {calculate};
  if (typeof document === 'undefined') return;
  root.CMSalaryDaily = Object.freeze({calculate});
  document.addEventListener('DOMContentLoaded', () => {
    if (document.body.dataset.calc !== 'salario-diario') return;
    const form = document.getElementById('salary-form');
    const salary = document.getElementById('salario');
    const period = document.getElementById('periodo');
    const result = document.getElementById('resultado');
    const periodHint = document.getElementById('salary-divisor');
    const syncPeriod = () => {
      const divisor = days[period.value];
      const hint = divisor === 1 ? 'Diario' : `${period.options[period.selectedIndex]?.text || 'Periodo'} · divide entre ${divisor || '—'} días`;
      const preview = divisor && salary.validity.valid
        ? ` = ${CM_MONEY_FORMAT.format(calculate(salary.valueAsNumber, period.value).amounts.daily)} al día` : '';
      periodHint.textContent = preview && divisor !== 1
        ? `${money(salary.valueAsNumber)} ÷ ${divisor} días${preview}`
        : hint + preview;
    };
    period.addEventListener('change', syncPeriod);
    syncPeriod();
    document.querySelector('[data-form-reset]')?.addEventListener('click', () => setTimeout(() => {
      syncPeriod();
      document.getElementById('salario-error')?.remove();
      salary.setAttribute('aria-describedby', 'salary-period-help');
    }, 0));

    function weeklyCalendar(exact, pay) {
      const panel = document.getElementById('weekly-dates').content.firstElementChild.cloneNode(true);
      const month = panel.querySelector('[data-month]');
      const weekday = panel.querySelector('[data-weekday]');
      const now = new Date();
      const format = new Intl.DateTimeFormat('es-MX', {month: 'long', year: 'numeric', timeZone: 'UTC'});
      for (let offset = -12; offset <= 24; offset++) {
        const date = new Date(Date.UTC(now.getFullYear(), now.getMonth() + offset, 1));
        month.add(new Option(format.format(date), date.toISOString().slice(0, 7), offset === 0, offset === 0));
      }
      function update() {
        const [year, m] = month.value.split('-').map(Number);
        const daysInMonth = new Date(Date.UTC(year, m, 0)).getUTCDate();
        const firstDay = new Date(Date.UTC(year, m - 1, 1)).getUTCDay();
        const dates = [];
        for (let day = 1 + (Number(weekday.value) - firstDay + 7) % 7; day <= daysInMonth; day += 7) {
          dates.push(day);
        }
        const total = dates.length === 5 ? exact.fiveWeeklyPayments : exact.fourWeeklyPayments;
        panel.querySelector('[data-sum]').textContent = `${dates.length} pagos × ${pay} = ${CM_MONEY_FORMAT.format(total)}`;
        panel.querySelector('[data-dates]').textContent = `Fechas de cobro en ${month.selectedOptions[0].text} — ${dates.join(', ')}.`;
      }
      // These controls only explore the current result, never edit the saved salary.
      panel.addEventListener('input', event => event.stopPropagation());
      panel.addEventListener('change', event => { event.stopPropagation(); update(); });
      update();
      return panel;
    }
    // Examples work as standalone fragment links or in-place calculations.
    // Keep private inputs in this document, not in history.state.
    const scenario = '#escenario?';
    const snapshots = new Map();
    function readExample(hash) {
      const params = new URLSearchParams(hash.slice(scenario.length));
      const amount = params.get('salario'), basis = params.get('periodo');
      if (!amount || amount.length > 80 || !Object.hasOwn(days, basis)) return null;
      return {amount, basis};
    }
    function applyExample(example) {
      clearTimeout(root.saveCalculatorForm?.timer);
      salary.value = example.amount;
      period.value = example.basis;
      syncPeriod();
      form.querySelector('.calc-button').click();
    }
    for (const link of document.querySelectorAll('main a[href*="#escenario?"]')) {
      if (link.origin !== location.origin || link.pathname !== location.pathname) continue;
      link.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
            event.shiftKey || event.altKey || !root.saveCalculatorForm) return;
        const example = readExample(link.hash);
        if (!example) return;
        event.preventDefault();
        if (link.href !== location.href) {
          const ready = result.dataset.ready === 'true';
          const id = snapshots.has(history.state?.salarioOrigin)
            ? history.state.salarioOrigin : snapshots.size + 1;
          snapshots.set(id, {url: location.href, amount: salary.value, basis: period.value,
            invalid: [salary, period].filter(field => field.getAttribute('aria-invalid') === 'true'),
            ready, preview: ready ? null : [...result.childNodes]});
          history.replaceState({...history.state, salarioExample: true, salarioOrigin: id}, '');
          history.pushState({salarioExample: true}, '', link.href);
        }
        document.getElementById('calculadora')?.scrollIntoView();
        applyExample(example);
      });
    }
    root.addEventListener('popstate', event => {
      if (!event.state?.salarioExample) return;
      clearTimeout(root.saveCalculatorForm?.timer);
      const destination = location.href;
      // Browser history can restore controls after dispatching popstate.
      setTimeout(() => {
        if (location.href !== destination) return;
        const previous = snapshots.get(event.state.salarioOrigin);
        if (previous?.url === destination) {
          if (previous.ready) return applyExample(previous);
          salary.value = previous.amount;
          period.value = previous.basis;
          syncPeriod();
          for (const field of [salary, period]) {
            if (previous.invalid.includes(field)) field.setAttribute('aria-invalid', 'true');
            else field.removeAttribute('aria-invalid');
          }
          result.removeAttribute('data-ready');
          result.replaceChildren(...previous.preview);
          if (previous.invalid.length) form.querySelector('.calc-button').click();
          return;
        }
        const example = location.hash.startsWith(scenario) && readExample(location.hash);
        if (example) applyExample(example);
        else location.reload();
      }, 0);
    });
    const invalidate = (message, field) => {
      result.replaceChildren();
      const notice = document.createElement('p');
      notice.textContent = message;
      result.append(notice);
      result.removeAttribute('data-ready');
      field.setAttribute('aria-invalid', 'true');
      field.focus();
    };
    form.addEventListener('submit', event => {
      event.preventDefault();
      salary.removeAttribute('aria-invalid'); period.removeAttribute('aria-invalid');
      if (!salary.value.trim() || !salary.validity.valid) {
        invalidate('Escribe un sueldo válido en MXN, mayor que cero, con hasta dos decimales.', salary); return;
      }
      let r;
      try { r = calculate(Number(salary.value), period.value); }
      catch (error) { invalidate(error.message, Object.hasOwn(days, period.value) ? salary : period); return; }
      const exact = r.amounts;
      const weeklyMonths = period.value === 'semanal' ? [
        {label: 'Mes de 30 días (sueldo semanal ÷ 7 × 30)', value: CM_MONEY_FORMAT.format(exact.monthly30)},
        {label: 'Promedio mensual del año (sueldo semanal × 52 ÷ 12)', value: CM_MONEY_FORMAT.format(exact.monthly52)}
      ] : [];
      showRows([
        ...weeklyMonths,
        {label: 'Ingreso del periodo', value: money(Number(salary.value))},
        {label: 'Divisor', value: `${r.divisor} ${r.divisor === 1 ? 'día' : 'días'}`},
        {label: 'Equivalente de 7 días', value: CM_MONEY_FORMAT.format(exact.weekly)},
        {label: 'Equivalente de 15 días', value: CM_MONEY_FORMAT.format(exact.quincenal)},
        ...(!weeklyMonths.length ? [{label: 'Equivalente de 30 días', value: CM_MONEY_FORMAT.format(exact.monthly30)}] : []),
        {label: 'Salario diario', value: CM_MONEY_FORMAT.format(exact.daily), total: true}
      ], `${money(Number(salary.value))} ÷ ${r.divisor} = ${CM_MONEY_FORMAT.format(exact.daily)} por día (redondeado a centavos). Las equivalencias conservan los decimales intermedios. No se calculan descuentos ni prestaciones; bruto o neto depende del importe capturado.`,
      [[`Equivalente anual de referencia (${r.annualBasis})`, CM_MONEY_FORMAT.format(r.annualAmount)]]);
      const details = document.createElement('details');
      details.className = 'result-steps salary-monthly-methods';
      const summary = document.createElement('summary');
      summary.textContent = period.value === 'semanal'
        ? `4 pagos suman ${CM_MONEY_FORMAT.format(exact.fourWeeklyPayments)} y 5 suman ${CM_MONEY_FORMAT.format(exact.fiveWeeklyPayments)}. Comparar con el promedio mensual`
        : 'Comparar 30 días y promedios mensuales anuales';
      details.append(summary);
      for (const [label, value, formula] of [
        ['Mes de referencia de 30 días', exact.monthly30, 'sueldo del periodo ÷ divisor × 30'],
        ['Promedio mensual de 365 días / 12', exact.monthly365, 'sueldo del periodo ÷ divisor × 365 ÷ 12'],
        ['Promedio mensual de 52 semanas / 12', exact.monthly52, 'sueldo del periodo ÷ divisor × 7 × 52 ÷ 12']
      ]) {
        const row = document.createElement('div'); row.className = 'result-row';
        const name = document.createElement('strong'); name.textContent = label;
        const amount = document.createElement('span'); amount.textContent = CM_MONEY_FORMAT.format(value);
        row.append(name, amount); details.append(row);
        const operation = document.createElement('p'); operation.textContent = formula; details.append(operation);
      }
      const note = document.createElement('p');
      note.textContent = (period.value === 'mensual' ? 'Si capturaste un sueldo mensual, ese importe sigue siendo tu pago mensual de entrada; los promedios anuales mostrados se derivan de dividirlo entre 30. ' : '') + 'Son modelos distintos: 52 semanas suman 364 días. Los promedios sirven para comparar ingresos; no determinan lo que cobrarás en un mes concreto ni sustituyen las reglas de prestaciones, SDI o SBC.';
      const guide = document.createElement('a'); guide.href = '#metodos-mensuales'; guide.textContent = 'Cuándo usar cada equivalencia';
      details.append(note, guide);
      if (period.value === 'semanal') {
        const heading = document.createElement('h3'); heading.textContent = 'Si recibes cuatro o cinco pagos semanales iguales'; details.append(heading);
        for (const [count, value] of [[4, exact.fourWeeklyPayments], [5, exact.fiveWeeklyPayments]]) {
          const row = document.createElement('div'); row.className = 'result-row'; row.dataset.weeklyPayments = String(count);
          const label = document.createElement('strong'); label.textContent = `${count} pagos de ${money(Number(salary.value))}`;
          const total = document.createElement('span'); total.textContent = CM_MONEY_FORMAT.format(value); row.append(label, total); details.append(row);
        }
        const cashNote = document.createElement('p'); cashNote.textContent = 'Cuenta las fechas de pago del mes. Estas sumas suponen depósitos constantes del importe capturado: no son un mes de 30 días ni un promedio anual. Si capturaste bruto, tampoco representan el dinero neto que llegará a tu cuenta.'; details.append(cashNote);
      }
      result.querySelector('.result-actions').before(details);
      if (weeklyMonths.length) details.before(weeklyCalendar(exact, money(salary.valueAsNumber)));
      // Preserve common result row semantics for history, CSV, comparison and sharing.
      const grid = result.querySelector('.result-grid');
      if (weeklyMonths.length) grid.classList.add('salary-weekly-grid');
      const rows = grid.querySelectorAll(':scope > .result-row');
      rows[weeklyMonths.length]?.classList.add('salary-base-row');
      rows[weeklyMonths.length + 1]?.classList.add('salary-base-row');
      const actions = result.querySelector('.result-actions');
      const extra = document.createElement('details'); extra.className = 'salary-extra-actions';
      const extraTitle = document.createElement('summary'); extraTitle.textContent = 'Enlace, escenarios y exportación';
      const extraButtons = document.createElement('div'); extraButtons.className = 'result-actions';
      for (const selector of ['[data-result-link]', '[data-result-save]', '[data-result-export]', '[data-result-print]']) {
        const button = actions.querySelector(selector); if (button) extraButtons.append(button);
      }
      extra.append(extraTitle, extraButtons); actions.after(extra);
      const again = document.createElement('button'); again.type = 'button'; again.textContent = 'Editar sueldo';
      again.addEventListener('click', () => { salary.focus(); salary.select(); }); actions.append(again);
      const notice = document.createElement('p'); notice.className = 'salary-share-note';
      notice.textContent = 'Al compartir se incluyen los importes del escenario. Revisa los datos antes de enviarlos.';
      actions.before(notice);
      result.focus({preventScroll: true});
      if (matchMedia('(max-width: 800px)').matches) result.scrollIntoView({block: 'start', behavior: 'auto'});
    });
    // A changed input must not leave an old monetary result looking current.
    form.addEventListener('input', () => {
      syncPeriod();
      if (result.dataset.ready === 'true') {
        result.removeAttribute('data-ready');
        result.textContent = 'Los datos cambiaron. Pulsa Calcular para actualizar el resultado.';
      }
    });
  });
})(globalThis);
