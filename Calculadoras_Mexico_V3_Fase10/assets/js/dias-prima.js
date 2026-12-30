// Mínimo anual por años cumplidos (LFT, art. 76). Solo se aplica a petición.
(() => {
  const help = document.getElementById('ayuda-dias');
  const years = document.getElementById('anios-cumplidos');
  const days = document.getElementById('dias');
  const notice = document.getElementById('aviso-dias');
  const clear = () => { notice.textContent = ''; };
  for (let i = 1; i <= 100; i++) {
    years.add(new Option(i === 1 ? '1 año' : i + ' años', String(i)));
  }
  years.addEventListener('input', clear);
  days.addEventListener('input', clear);
  document.querySelector('.reset-button').addEventListener('click', () => {
    years.value = '';
    help.open = false;
    clear();
  });
  document.getElementById('usar-minimo').addEventListener('click', () => {
    const n = Number(years.value);
    if (!n) {
      notice.textContent = 'Elige los años completos. Para menos de un año, consulta el cálculo proporcional.';
      years.focus();
      return;
    }
    days.value = n <= 5 ? 10 + 2 * n : 22 + 2 * Math.floor((n - 6) / 5);
    days.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('.calc-button').click();
    notice.textContent = 'Días de vacaciones actualizados a ' + days.value + '. Puedes ajustarlos si corresponde.';
  });
  help.hidden = false;
})();
