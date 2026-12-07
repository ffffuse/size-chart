export const SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '0', '1', '2', '3', '4'];
export const MEASUREMENTS = ['เอว', 'สะโพก', 'ปลายขา', 'อก', 'ยาว'];

export const BUILT_INS = [
  { id: 'shirt', name: 'Shirt / เสื้อ', sizes: ['S', 'M', 'L', 'XL'], measurements: ['อก', 'ยาว'], doubled: [], rounding: 'decimal' },
  { id: 'pants', name: 'Pants / กางเกง', sizes: ['S', 'M', 'L', 'XL'], measurements: ['เอว', 'สะโพก', 'ปลายขา', 'ยาว'], doubled: [], rounding: 'decimal' },
];

export function configuration(state) {
  return {
    sizes: [...state.sizes],
    measurements: [...state.measurements],
    doubled: state.doubled.filter(label => state.measurements.includes(label)),
    rounding: state.rounding,
  };
}

export function defaults() {
  return {
    ...configuration(BUILT_INS[0]),
    customSizes: [],
    customMeasurements: [],
    values: {},
    presets: [],
    selectedPreset: 'shirt',
    manual: null,
    manualBaseline: null,
  };
}

export function parseCentimeters(raw) {
  const clean = raw.trim().replace(',', '.');
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean)) return null;
  const number = Number(clean);
  return Number.isFinite(number) ? number : null;
}

export function inches(raw, doubled, rounding) {
  const cm = parseCentimeters(raw);
  if (cm === null || cm === 0) return null;
  const value = cm / 2.54 * (doubled ? 2 : 1);
  let rounded;
  if (rounding === 'decimal') {
    rounded = Number(value.toFixed(1));
  } else if (rounding === 'half' && value < Number.MAX_SAFE_INTEGER) {
    rounded = Math.round(value * 2) / 2;
  } else {
    rounded = Math.round(value);
  }
  return Number.isFinite(rounded) && rounded > 0
    ? rounded.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 1 })
    : null;
}

export function cellKey(size, measurement) {
  return JSON.stringify([size, measurement]);
}

export function orderedSizes(state) {
  return [...SIZES, ...state.customSizes].filter(size => state.sizes.includes(size));
}

export function calculatedText(state) {
  const lines = ['Size Chart'];
  for (const size of orderedSizes(state)) {
    const parts = [];
    for (const measurement of state.measurements) {
      const value = inches(state.values[cellKey(size, measurement)] ?? '', state.doubled.includes(measurement), state.rounding);
      if (value !== null) parts.push(measurement + ' ' + value + '"');
    }
    if (parts.length) lines.push(size + ': ' + parts.join(' / '));
  }
  return lines.join('\n');
}

export function inputSignature(state) {
  const sizes = orderedSizes(state);
  const values = sizes.map(size => state.measurements.map(label =>
    parseCentimeters(state.values[cellKey(size, label)] ?? ''),
  ));
  return JSON.stringify([sizes, state.measurements, state.measurements.map(label => state.doubled.includes(label)), state.rounding, values]);
}

export function sameLabel(first, second) {
  return first.normalize('NFC').toLowerCase() === second.normalize('NFC').toLowerCase();
}

export function pastedGrid(text) {
  const rows = text.replace(/\r\n?/g, '\n').split('\n');
  if (rows[rows.length - 1] === '') rows.pop();
  return rows.map(row => row.split('\t'));
}
