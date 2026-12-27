const forecastCore = typeof ForecastCore !== 'undefined' ? ForecastCore : require('./forecast-core.js');
const body = document.body;
const cards = [...document.querySelectorAll('.mood-card')];
let selected = 'serene';
const units = document.querySelector('#metric');
const pin = document.querySelector('#pin');
const baseline = document.querySelector('#baseline');
const changes = document.querySelector('#changes');
let pinned = null;
units.addEventListener('change', renderForecast);

function signed(value) {
  return value > 0 ? '+' + value : String(value);
}

function renderComparison() {
  pin.setAttribute('aria-pressed', String(pinned !== null));
  pin.textContent = pinned ? `Unpin ${pinned}` : 'Pin for comparison';
  if (!pinned) {
    baseline.textContent = '';
    changes.textContent = '';
    return;
  }
  const delta = forecastCore.compareForecasts(pinned, selected, units.checked);
  const { temperature, wind, temperatureUnit, windUnit } = delta.from;
  const chance = forecastCore.getForecast(pinned).chance;
  baseline.textContent = `Pinned ${pinned} · ${temperature}°${temperatureUnit} · ${wind} ${windUnit} · ${chance}% drama`;
  changes.textContent = pinned === selected
    ? 'Choose another mood to compare it with this one.'
    : `${selected} vs ${pinned} · ${signed(delta.temperature)}°${temperatureUnit} · ${signed(delta.wind)} ${windUnit} · drama ${signed(delta.chance)} percentage points`;
}

pin.addEventListener('click', () => {
  pinned = pinned ? null : selected;
  renderComparison();
});

function refreshDay() {
  document.querySelector('#day').textContent =
    new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date()).toLocaleUpperCase();
}

window.addEventListener?.('pageshow', renderForecast);
document.addEventListener?.('visibilitychange', () => {
  if (!document.hidden) refreshDay();
});
function renderForecast() {
  const data = forecastCore.getForecast(selected);
  const values = forecastCore.measurements(data, units.checked);
  body.className = data.cls;
  const el = {
    temp: document.querySelector('#temperature'),
    cond: document.querySelector('#condition'),
    summ: document.querySelector('#summary'),
    wind: document.querySelector('#wind'),
    windUnit: document.querySelector('#wind-unit'),
    tempUnit: document.querySelector('#temp-unit'),
    chance: document.querySelector('#chance'),
    vis: document.querySelector('#visibility')
  };
  if (Object.values(el).some(v => !v)) return;
  el.temp.textContent = `${values.temperature}°`;
  el.tempUnit.textContent = values.temperatureUnit;
  el.windUnit.textContent = values.windUnit;
  el.cond.textContent = data.condition;
  el.summ.textContent = data.summary;
  el.wind.textContent = values.wind;
  el.chance.textContent = data.chance;
  el.vis.textContent = data.visibility;
  refreshDay();
  renderComparison();
}
function selectMood(card) {
  if (!forecastCore.getForecast(card.dataset.mood)) return;
  selected = card.dataset.mood;
  cards.forEach((item) => {
    const on = item === card;
    item.classList.toggle('selected', on);
    item.setAttribute('aria-checked', String(on));
    item.setAttribute('tabindex', on ? '0' : '-1');
  });
  renderForecast();
}
cards.forEach((card) => {
  card.setAttribute('tabindex', card.classList.contains('selected') ? '0' : '-1');
  card.addEventListener('click', () => selectMood(card));
});
document.querySelector('.mood-grid').addEventListener('keydown', (event) => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key] || 0;
  if (!step && event.key !== 'Home' && event.key !== 'End') return;
  event.preventDefault();
  const at = Math.max(0, cards.indexOf(document.activeElement));
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? cards.length - 1 : (at + step + cards.length) % cards.length;
  cards[next].focus();
  selectMood(cards[next]);
});
document.querySelector('#forecast').addEventListener('click', () => {
  renderForecast();
  const panel = document.querySelector('.forecast');
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if (window.matchMedia?.('(max-width: 780px)')?.matches) {
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'nearest' });
  }
  if (reduced) return;
  panel.animate?.(
    [{ transform: 'scale(.985)' }, { transform: 'scale(1)' }],
    { duration: 360, easing: 'ease-out' }
  );
});
renderForecast();
