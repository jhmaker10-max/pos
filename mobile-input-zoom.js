/* Evita el zoom automático de Safari móvil al enfocar campos pequeños.
   Se prepara el tamaño antes del foco y se restaura al salir del campo.
   No bloquea el zoom manual ni modifica el comportamiento de escritorio. */
(() => {
  'use strict';

  const MOBILE_QUERY = '(max-width: 760px)';
  const CONTROL_SELECTOR = [
    'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="hidden"])',
    'textarea',
    'select'
  ].join(',');
  const previousFontSize = new WeakMap();

  function isMobileViewport() {
    return window.matchMedia
      ? window.matchMedia(MOBILE_QUERY).matches
      : window.innerWidth <= 760;
  }

  function findControl(target) {
    if (!(target instanceof Element) || !isMobileViewport()) return null;

    let control = target.closest(CONTROL_SELECTOR);
    if (!control) {
      const label = target.closest('label');
      if (label && label.control && label.control.matches(CONTROL_SELECTOR)) {
        control = label.control;
      }
    }

    if (!control || control.disabled || control.readOnly) return null;
    return control;
  }

  function prepareControl(event) {
    const control = findControl(event.target);
    if (!control) return;

    if (!previousFontSize.has(control)) {
      previousFontSize.set(control, {
        value: control.style.getPropertyValue('font-size'),
        priority: control.style.getPropertyPriority('font-size')
      });
    }

    // Safari evita ampliar la página cuando el campo enfocado tiene 16 px o más.
    control.style.setProperty('font-size', '16px', 'important');
  }

  function restoreControl(control) {
    const previous = previousFontSize.get(control);
    if (!previous) return;

    if (previous.value) {
      control.style.setProperty('font-size', previous.value, previous.priority);
    } else {
      control.style.removeProperty('font-size');
    }
    previousFontSize.delete(control);
  }

  // pointerdown/touchstart ocurren antes del foco y evitan que Safari amplíe la vista.
  document.addEventListener('pointerdown', prepareControl, true);
  document.addEventListener('touchstart', prepareControl, { capture: true, passive: true });
  document.addEventListener('focusin', prepareControl, true);
  document.addEventListener('focusout', event => {
    if (event.target instanceof Element && event.target.matches(CONTROL_SELECTOR)) {
      restoreControl(event.target);
    }
  }, true);
})();
