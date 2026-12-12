// A presenter is a keyboard as far as the browser is concerned. Keep these
// bindings scoped to presentation so editing shortcuts remain independent.
const shortcuts = new Map([
  ...['PageDown', 'ArrowRight', 'ArrowDown', ' ', 'Enter', 'n'].map(key => [key, 'next']),
  ...['PageUp', 'ArrowLeft', 'ArrowUp', 'Backspace', 'p'].map(key => [key, 'previous']),
  ['Home', 'first'], ['End', 'last'], ['F5', 'first'],
  ['b', 'blank'], ['.', 'blank'], ['Escape', 'exit'], ['f', 'fullscreen'],
]);

export function keyName(event) {
  const {key} = event;
  if (!key || event.isComposing || event.ctrlKey || event.metaKey || event.altKey ||
      ['Shift', 'Tab', 'Control', 'Alt', 'Meta', 'CapsLock', 'Dead', 'Unidentified', 'Process'].includes(key)) return null;
  return key.length === 1 ? key.toLowerCase() : key;
}

export function assignable(key) {
  if (!key) return false;
  const action = shortcuts.get(key);
  // Don't promise browser/OS function keys to the user.
  return action ? ['next', 'previous'].includes(action) : !/^F\d+$/.test(key);
}

export function command(key, bindings) {
  if (!key) return null;
  if (assignable(key)) {
    if (bindings?.next === key) return 'next';
    if (bindings?.previous === key) return 'previous';
  }
  return shortcuts.get(key) || null;
}
