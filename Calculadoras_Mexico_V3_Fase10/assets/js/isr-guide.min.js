(()=>{const incomeInput=document.getElementById('isrGuideIncome');const periodInput=document.getElementById('isrGuidePeriod');const button=document.getElementById('isrGuideCalculate');const result=document.getElementById('isrGuideResult');const context=document.getElementById('isrGuideContext');const personalExplain=document.getElementById('isrGuidePersonalExplain');const marginalBar=document.getElementById('isrGuideMarginalBar');const effectiveBar=document.getElementById('isrGuideEffectiveBar');const marginalValue=document.getElementById('isrGuideMarginalValue');const effectiveValue=document.getElementById('isrGuideEffectiveValue');const rateNote=document.getElementById('isrGuideRateNote');if(!incomeInput||!periodInput||!button||!result)return;const PERIOD_LABELS={mensual: 'mensual',quincenal: 'quincenal (15 días)',semanal: 'semanal (7 días)'};const money=value=>new Intl.NumberFormat('es-MX',{style: 'currency',currency: 'MXN',minimumFractionDigits:2}).format(value);function setBar(el,value){if(!el)return;const pct=Math.max(0,Math.min(100,value/35*100));el.style.width= `${pct}%`;}function calculate(){const income=Number(incomeInput.value);const period=periodInput.value;
  let calculation;
  try {
    calculation = globalThis.CMISRTarifa.calculate(income, period);
  } catch (error) {
    result.innerHTML = '<p><strong></strong></p>';
    result.querySelector('strong').textContent = error.message;
    if (context) context.hidden = true;
    return;
  }
  const {row, index: rowIndex, excess, marginalTax: taxOnExcess, tax: estimated, effective} = calculation;
  const {limiteInferior: lower, limiteSuperior: upper, cuotaFija: fixed, porcentaje: rate} = row;
  const upperText=Number.isFinite(upper)?money(upper): 'en adelante';const periodLabel=PERIOD_LABELS[period];result.innerHTML= `
      <div class="isr-mini-grid">
        <div><span>Periodo</span><strong>${periodLabel}</strong></div>
        <div><span>Tu rango 2026</span><strong>${money(lower)} – ${upperText}</strong></div>
        <div><span>Tasa marginal</span><strong>${rate.toFixed(2)}%</strong></div>
        <div><span>Límite inferior</span><strong>${money(lower)}</strong></div>
        <div><span>Excedente</span><strong>${money(excess)}</strong></div>
        <div><span>Cuota fija</span><strong>${money(fixed)}</strong></div>
        <div><span>ISR estimado por tarifa</span><strong>${money(estimated)}</strong></div>
        <div><span>Tasa efectiva aprox.</span><strong>${effective.toFixed(2)}%</strong></div>
      </div>
      <div class="isr-mini-explain">
        <strong>Así se forma:</strong>
        <code>${money(income)} − ${money(lower)} = ${money(excess)}</code>
        <code>${money(excess)} × ${rate.toFixed(2)}% = ${money(taxOnExcess)}</code>
        <code>${money(taxOnExcess)} + ${money(fixed)} = ${money(estimated)}</code>
      </div>`;if(context)context.hidden=false;if(marginalValue)marginalValue.textContent= `${rate.toFixed(2)}%`;if(effectiveValue)effectiveValue.textContent= `${effective.toFixed(2)}%`;setBar(marginalBar,rate);setBar(effectiveBar,effective);if(rateNote){rateNote.textContent= `La tasa marginal de ${rate.toFixed(2)}% se aplica al excedente de ${money(excess)}, no a los ${money(income)} completos.`;}if(personalExplain){const ordinal=rowIndex+1;const difference=Math.max(0,rate-effective);personalExplain.innerHTML= `
        <strong>Qué significa tu resultado</strong>
        <p>Con un ingreso ${periodLabel} de <strong>${money(income)}</strong>, caes en el <strong>rango ${ordinal} de 11</strong> de la tarifa utilizada por esta herramienta.</p>
        <p>Solo <strong>${money(excess)}</strong> rebasa el límite inferior de <strong>${money(lower)}</strong>. Por eso una tasa marginal de <strong>${rate.toFixed(2)}%</strong> no equivale a descontar ese porcentaje de todo tu ingreso.</p>
        <p>En este ejemplo, la tasa efectiva aproximada es <strong>${effective.toFixed(2)}%</strong>${difference > 0 ? `,unos<strong>${difference.toFixed(2)}puntos porcentuales</strong>por debajo de la tasa marginal.` : '.'}</p>
      `;}}button.addEventListener('click',calculate);incomeInput.addEventListener('keydown',e=>{if(e.key=== 'Enter')calculate();});periodInput.addEventListener('change',()=>{if(incomeInput.value)calculate();});document.querySelectorAll('[data-isr-guide-preset]').forEach(preset=>{preset.addEventListener('click',()=>{incomeInput.value=preset.dataset.isrGuidePreset;calculate();});});})();
