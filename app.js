import {
  BUILT_INS, SIZES, MEASUREMENTS, defaults, configuration, parseCentimeters,
  cellKey, orderedSizes, calculatedText, inputSignature, sameLabel, pastedGrid,
} from './model.js';

const STORAGE_KEY = 'size-chart.session.v1';
const $ = id => document.getElementById(id);
const output = $('output');
let state = defaults();
let copyTimer;

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (saved && Array.isArray(saved.sizes) && Array.isArray(saved.measurements)) {
    state = { ...defaults(), ...saved };
  }
} catch {
  $('storage-status').textContent = 'Saved data could not be read.';
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    $('storage-status').textContent = 'Changes are saved on this device.';
  } catch {
    $('storage-status').textContent = 'Changes could not be saved on this device.';
  }
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, action, label, pressed) {
  const node = element('button', text);
  node.type = 'button';
  if (label) node.setAttribute('aria-label', label);
  if (pressed !== undefined) node.setAttribute('aria-pressed', String(pressed));
  node.addEventListener('click', action);
  return node;
}

const catalogs = [
  { type: 'size', area: 'sizes', custom: 'customSizes', standard: SIZES },
  { type: 'measurement', area: 'measurements', custom: 'customMeasurements', standard: MEASUREMENTS },
];

function renderChoices() {
  for (const { type, area, custom, standard } of catalogs) {
    const container = $(area);
    container.replaceChildren();
    for (const label of [...standard, ...state[custom]]) {
      const toggle = button(label, () => {
        state[area] = state[area].includes(label)
          ? state[area].filter(item => item !== label)
          : [...state[area], label];
        render();
        [...container.querySelectorAll('[aria-pressed]')].find(node => node.textContent === label)?.focus();
        save();
      }, type + ' ' + label, state[area].includes(label));

      if (standard.includes(label)) {
        container.append(toggle);
      } else {
        const pair = element('span');
        pair.className = 'chip-pair';
        pair.append(toggle, button('×', () => {
          state[custom] = state[custom].filter(item => item !== label);
          state[area] = state[area].filter(item => item !== label);
          render();
          $('add-' + type).querySelector('input').focus();
          save();
        }, 'Remove custom ' + type + ' ' + label));
        container.append(pair);
      }
    }
  }
}

for (const { type, area, custom, standard } of catalogs) {
  const form = $('add-' + type);
  const input = form.querySelector('input');
  const feedback = $(type + '-message');
  input.addEventListener('input', () => { feedback.textContent = ''; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const label = input.value.trim().replace(/\s+/g, ' ').normalize('NFC');
    if (!label || [...standard, ...state[custom]].some(item => sameLabel(item, label))) {
      feedback.textContent = label ? 'This ' + type + ' already exists.' : 'Enter a name first.';
      input.focus();
      return;
    }
    state[custom].push(label);
    state[area].push(label);
    form.reset();
    render();
    save();
    input.focus();
  });
}

function renderOrder(focusIndex, focusStep) {
  const list = $('order');
  list.replaceChildren();
  if (!state.measurements.length) {
    list.append(element('li', 'Select a measurement to set its order.'));
    return;
  }
  state.measurements.forEach((label, index) => {
    const item = element('li');
    const row = element('div');
    row.className = 'order-item';
    const controls = element('div');
    controls.className = 'actions';
    for (const step of [-1, 1]) {
      const next = index + step;
      const move = button(step < 0 ? '↑' : '↓', () => {
        [state.measurements[index], state.measurements[next]] = [state.measurements[next], state.measurements[index]];
        renderOrder(next, step);
        renderTable();
        refreshOutput();
        save();
      }, 'Move ' + label + (step < 0 ? ' up' : ' down'));
      move.disabled = next < 0 || next >= state.measurements.length;
      controls.append(move);
    }
    row.append(element('span', label), controls);
    item.append(row);
    list.append(item);
  });
  if (focusIndex !== undefined) {
    const controls = list.children[focusIndex].querySelector('.actions');
    const preferred = controls.children[focusStep < 0 ? 0 : 1];
    (preferred.disabled ? controls.querySelector('button:enabled') : preferred)?.focus();
  }
}

function refreshOutput() {
  const manual = state.manual !== null;
  const mode = $('mode');
  mode.textContent = manual ? 'Manual Edit' : 'Live Preview';
  mode.dataset.manual = String(manual);
  const text = manual ? state.manual : calculatedText(state);
  if (output.value !== text) output.value = text;
  $('output-status').textContent = manual && state.manualBaseline !== inputSignature(state)
    ? 'Inputs changed. Your manual text is preserved.'
    : manual ? 'Manual changes are saved.' : 'Updates automatically as you enter measurements.';
}

function validateCell(input) {
  const invalid = input.value.trim() !== '' && parseCentimeters(input.value) === null;
  input.setAttribute('aria-invalid', String(invalid));
  return !invalid;
}

function commitCell(input, key) {
  const valid = validateCell(input);
  if (valid && input.value.trim()) state.values[key] = input.value.trim();
  else delete state.values[key];
  return valid;
}

function renderTable() {
  const wrap = $('table-wrap');
  const sizes = orderedSizes(state);
  const labels = state.measurements;
  wrap.replaceChildren();
  wrap.removeAttribute('tabindex');
  $('table-message').textContent = '';
  if (!sizes.length || !labels.length) {
    const prompt = element('p', 'Select at least one size and one measurement.');
    prompt.className = 'help';
    wrap.append(prompt);
    return;
  }
  wrap.tabIndex = 0;
  const table = element('table');
  const header = table.createTHead().insertRow();
  const sizeHeader = element('th', 'Size');
  sizeHeader.scope = 'col';
  header.append(sizeHeader);
  for (const label of labels) {
    const heading = element('th');
    heading.scope = 'col';
    const content = element('div');
    content.className = 'column-title';
    const multiplier = button('×2', () => {
      state.doubled = state.doubled.includes(label)
        ? state.doubled.filter(item => item !== label)
        : [...state.doubled, label];
      multiplier.setAttribute('aria-pressed', String(state.doubled.includes(label)));
      refreshOutput();
      save();
    }, 'Double ' + label, state.doubled.includes(label));
    content.append(element('span', label), multiplier);
    heading.append(content);
    header.append(heading);
  }

  const body = table.createTBody();
  const cells = sizes.map(size => {
    const row = body.insertRow();
    const heading = element('th', size);
    heading.scope = 'row';
    row.append(heading);
    return labels.map(label => {
      const cell = row.insertCell();
      const input = element('input');
      input.type = 'text';
      input.inputMode = 'decimal';
      input.autocomplete = 'off';
      input.setAttribute('aria-label', size + ' ' + label + ' in centimeters');
      input.setAttribute('aria-describedby', 'table-message');
      const key = cellKey(size, label);
      input.value = state.values[key] ?? '';
      input.addEventListener('input', () => {
        const valid = commitCell(input, key);
        $('table-message').textContent = valid ? '' : 'Enter a non-negative number in centimeters.';
        refreshOutput();
        save();
      });
      cell.append(input);
      return { input, key };
    });
  });

  cells.forEach((row, rowIndex) => row.forEach(({ input }, columnIndex) => {
    input.addEventListener('paste', event => {
      const raw = event.clipboardData?.getData('text/plain');
      if (!raw || !/[\t\r\n]/.test(raw)) return;
      event.preventDefault();
      let skipped = 0;
      let overflow = 0;
      pastedGrid(raw).forEach((pastedRow, r) => pastedRow.forEach((rawValue, c) => {
        const cell = cells[rowIndex + r]?.[columnIndex + c];
        if (!cell) {
          if (rawValue.trim()) overflow++;
          return;
        }
        const value = rawValue.trim();
        if (value && parseCentimeters(value) === null) {
          skipped++;
          return;
        }
        cell.input.value = value;
        commitCell(cell.input, cell.key);
      }));
      $('table-message').textContent = [
        skipped ? 'Skipped invalid cells: ' + skipped + '.' : '',
        overflow ? 'Cells outside the table: ' + overflow + '.' : '',
      ].filter(Boolean).join(' ');
      refreshOutput();
      save();
    });
  }));
  wrap.append(table);
}

function presetList() {
  return [...BUILT_INS, ...state.presets];
}

function renderPresets() {
  const picker = $('preset');
  picker.replaceChildren(...presetList().map(preset => {
    const option = element('option', preset.name);
    option.value = preset.id;
    return option;
  }));
  picker.value = state.selectedPreset;
  if (!picker.value) picker.value = 'shirt';
  const editable = state.presets.some(preset => preset.id === picker.value);
  $('update-preset').disabled = !editable;
  $('delete-preset').disabled = !editable;
}

$('preset').addEventListener('change', event => {
  state.selectedPreset = event.target.value;
  $('preset-message').textContent = '';
  renderPresets();
  save();
});

$('load-preset').addEventListener('click', () => {
  const preset = presetList().find(item => item.id === $('preset').value);
  if (!preset) return;
  for (const [labels, standard, custom] of [
    [preset.sizes, SIZES, state.customSizes],
    [preset.measurements, MEASUREMENTS, state.customMeasurements],
  ]) {
    for (const label of labels) {
      const existing = [...standard, ...custom].find(item => sameLabel(item, label));
      if (!existing) custom.push(label);
    }
  }
  const resolve = (label, catalog) => catalog.find(item => sameLabel(item, label)) ?? label;
  state.sizes = preset.sizes.map(label => resolve(label, [...SIZES, ...state.customSizes]));
  state.measurements = preset.measurements.map(label => resolve(label, [...MEASUREMENTS, ...state.customMeasurements]));
  const active = preset.doubled.map(label => resolve(label, state.measurements));
  state.doubled = [...state.doubled.filter(label => !state.measurements.includes(label)), ...active];
  state.rounding = preset.rounding;
  render();
  save();
  $('preset-message').textContent = 'Preset loaded.';
});

$('save-preset').addEventListener('submit', event => {
  event.preventDefault();
  const input = $('preset-name');
  const name = input.value.trim().replace(/\s+/g, ' ');
  if (!name || presetList().some(preset => sameLabel(preset.name, name))) {
    $('preset-message').textContent = name ? 'This preset name already exists.' : 'Enter a preset name.';
    input.focus();
    return;
  }
  const id = 'custom-' + crypto.randomUUID();
  state.presets.push({ id, name, ...configuration(state) });
  state.selectedPreset = id;
  input.value = '';
  renderPresets();
  save();
  $('preset-message').textContent = 'Preset saved.';
});

$('update-preset').addEventListener('click', () => {
  const preset = state.presets.find(item => item.id === $('preset').value);
  if (!preset) return;
  Object.assign(preset, configuration(state));
  save();
  $('preset-message').textContent = 'Preset updated.';
});

$('delete-preset').addEventListener('click', () => {
  const preset = state.presets.find(item => item.id === $('preset').value);
  if (!preset || !window.confirm('Delete the preset “' + preset.name + '”?')) return;
  state.presets = state.presets.filter(item => item !== preset);
  state.selectedPreset = 'shirt';
  renderPresets();
  save();
  $('preset-message').textContent = 'Preset deleted.';
});

const roundingOptions = [...document.querySelectorAll('input[name="rounding"]')];
for (const option of roundingOptions) {
  option.addEventListener('change', () => {
    state.rounding = option.value;
    refreshOutput();
    save();
  });
}

output.addEventListener('input', () => {
  if (state.manual === null) state.manualBaseline = inputSignature(state);
  state.manual = output.value;
  refreshOutput();
  save();
});

function clearManual() {
  state.manual = null;
  state.manualBaseline = null;
}

$('regenerate').addEventListener('click', () => {
  if (state.manual !== null && !window.confirm('Discard manual edits and regenerate from the current inputs?')) return;
  clearManual();
  refreshOutput();
  save();
});

$('copy').addEventListener('click', async () => {
  clearTimeout(copyTimer);
  $('copy').textContent = 'Copy Size Chart';
  $('copy-message').textContent = '';
  const text = output.value;
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(text);
  } catch {
    output.focus();
    output.select();
    $('copy-message').textContent = 'Clipboard unavailable. The text is selected so you can copy it manually.';
    return;
  }
  $('copy').textContent = 'Copied!';
  $('copy-message').textContent = 'Size chart copied.';
  copyTimer = setTimeout(() => {
    $('copy').textContent = 'Copy Size Chart';
    $('copy-message').textContent = '';
  }, 1800);
});

$('clear').addEventListener('click', () => {
  if ((state.manual !== null || Object.keys(state.values).length)
      && !window.confirm('Clear all measurement values and manual output?')) return;
  state.values = {};
  clearManual();
  renderTable();
  refreshOutput();
  save();
});

$('reset').addEventListener('click', () => {
  if (!window.confirm('Reset all settings and delete all measurement data, manual text, and custom presets?')) return;
  state = defaults();
  for (const id of ['size-message', 'measurement-message', 'preset-message', 'copy-message']) $(id).textContent = '';
  for (const id of ['add-size', 'add-measurement', 'save-preset']) $(id).reset();
  render();
  try {
    localStorage.removeItem(STORAGE_KEY);
    $('storage-status').textContent = 'Changes are saved on this device.';
  } catch {
    $('storage-status').textContent = 'Saved data could not be cleared on this device.';
  }
});

function render() {
  renderPresets();
  renderChoices();
  renderOrder();
  renderTable();
  for (const option of roundingOptions) option.checked = option.value === state.rounding;
  refreshOutput();
}

render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Offline setup failed:', error));
}
