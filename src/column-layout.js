const columnDefaults = { elements: 320, rightSidebar: 380 };
const columnMinimums = { elements: 260, rightSidebar: 300 };
const columnMaximums = { elements: 480, rightSidebar: 560 };
const storageKey = 'automata-column-widths';

export function setupColumnLayout(workspace) {
  const columnWidths = loadColumnWidths();

  function applyColumnWidths(save = false) {
    const isDesktop = workspace.dataset.layoutMode === 'desktop';
    workspace.querySelectorAll('.column-resizer').forEach((resizer) => {
      resizer.tabIndex = isDesktop ? 0 : -1;
      resizer.setAttribute('aria-hidden', String(!isDesktop));
    });
    if (!isDesktop) {
      workspace.style.removeProperty('--elements-width');
      workspace.style.removeProperty('--right-sidebar-width');
      return;
    }
    fitColumnWidthsToWorkspace(workspace, columnWidths);
    workspace.style.setProperty('--elements-width', `${columnWidths.elements}px`);
    workspace.style.setProperty('--right-sidebar-width', `${columnWidths.rightSidebar}px`);
    if (save) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(columnWidths));
      } catch {
        // Persistent layout is optional.
      }
    }
  }

  function resizeColumns(kind, delta, initial) {
    if (kind === 'elements') {
      columnWidths.elements = clampColumnWidth('elements', initial.elements + delta);
    } else if (kind === 'rightSidebar') {
      columnWidths.rightSidebar = clampColumnWidth(
        'rightSidebar',
        initial.rightSidebar - delta,
      );
    }
    applyColumnWidths();
  }

  workspace.querySelectorAll('.column-resizer').forEach((resizer) => {
    resizer.addEventListener('pointerdown', (event) => {
      if (workspace.dataset.layoutMode !== 'desktop') return;
      if (event.button !== 0) return;
      const initial = { ...columnWidths };
      const startX = event.clientX;
      resizer.setPointerCapture(event.pointerId);
      resizer.classList.add('is-resizing');
      document.body.classList.add('is-column-resizing');
      const move = (moveEvent) =>
        resizeColumns(
          resizer.dataset.resizer,
          moveEvent.clientX - startX,
          initial,
        );
      const finish = () => {
        resizer.classList.remove('is-resizing');
        document.body.classList.remove('is-column-resizing');
        resizer.removeEventListener('pointermove', move);
        resizer.blur();
        applyColumnWidths(true);
      };
      resizer.addEventListener('pointermove', move);
      resizer.addEventListener('pointerup', finish, { once: true });
      resizer.addEventListener('pointercancel', finish, { once: true });
      event.preventDefault();
    });
    resizer.addEventListener('dblclick', () => {
      if (workspace.dataset.layoutMode !== 'desktop') return;
      const name = resizer.dataset.resizer;
      columnWidths[name] = columnDefaults[name];
      applyColumnWidths(true);
    });
    resizer.addEventListener('keydown', (event) => {
      if (workspace.dataset.layoutMode !== 'desktop') return;
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'].includes(event.key)) {
        return;
      }
      event.preventDefault();
      const name = resizer.dataset.resizer;
      if (event.key === 'Enter') {
        resizer.dispatchEvent(new MouseEvent('dblclick'));
        return;
      }
      const initial = { ...columnWidths };
      const step = event.shiftKey ? 50 : 10;
      const delta = event.key === 'ArrowLeft' ? -step
        : event.key === 'ArrowRight' ? step
          : event.key === 'Home' ? -10000 : 10000;
      resizeColumns(name, delta, initial);
      applyColumnWidths(true);
    });
  });

  window.addEventListener('resize', () => applyColumnWidths());
  applyColumnWidths();
}

function clampColumnWidth(name, value) {
  return Math.max(columnMinimums[name], Math.min(columnMaximums[name], value));
}

function loadColumnWidths() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    const savedRightSidebar = Number(saved.rightSidebar) ||
      ((Number(saved.animation) || 0) + (Number(saved.definition) || 0)) ||
      columnDefaults.rightSidebar;
    return Object.fromEntries(Object.keys(columnDefaults).map((name) => [
      name,
      clampColumnWidth(
        name,
        name === 'rightSidebar'
          ? savedRightSidebar
          : (Number(saved[name]) || columnDefaults[name]),
      ),
    ]));
  } catch {
    return { ...columnDefaults };
  }
}

function fitColumnWidthsToWorkspace(workspace, columnWidths) {
  const available = Math.max(0, workspace.clientWidth - 18 - 320);
  let overflow = columnWidths.elements + columnWidths.rightSidebar - available;
  ['rightSidebar', 'elements'].forEach((name) => {
    if (overflow <= 0) return;
    const reduction = Math.min(
      overflow,
      columnWidths[name] - columnMinimums[name],
    );
    columnWidths[name] -= reduction;
    overflow -= reduction;
  });
}
