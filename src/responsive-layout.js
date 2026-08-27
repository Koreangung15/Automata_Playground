export const responsiveBreakpoints = Object.freeze({
  phone: 700,
  desktop: 1100,
});

export const responsivePanels = Object.freeze([
  'build',
  'definition',
  'run',
  'activity',
]);

export function getResponsiveLayoutMode(width) {
  const viewportWidth = Number.isFinite(width) ? width : 0;
  if (viewportWidth < responsiveBreakpoints.phone) return 'phone';
  if (viewportWidth < responsiveBreakpoints.desktop) return 'tablet';
  return 'desktop';
}

export function createResponsiveLayoutState(width, activePanel = 'build') {
  return {
    mode: getResponsiveLayoutMode(width),
    activePanel: responsivePanels.includes(activePanel) ? activePanel : 'build',
  };
}

export function updateResponsiveLayoutState(state, { width, activePanel } = {}) {
  return {
    mode: width === undefined ? state.mode : getResponsiveLayoutMode(width),
    activePanel: responsivePanels.includes(activePanel)
      ? activePanel
      : state.activePanel,
  };
}

export function setupResponsiveLayout({
  workspace,
  navigation,
  activityActions,
  viewport = window,
  Observer = MutationObserver,
}) {
  let state = createResponsiveLayoutState(viewport.innerWidth);
  const buttons = Array.from(
    navigation.querySelectorAll('[data-mobile-panel]'),
  );

  function applyState(nextState) {
    state = nextState;
    workspace.dataset.layoutMode = state.mode;
    workspace.dataset.activePanel = state.activePanel;
    buttons.forEach((button) => {
      const selected = button.dataset.mobilePanel === state.activePanel;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
  }

  function setActivePanel(activePanel) {
    applyState(updateResponsiveLayoutState(state, { activePanel }));
  }

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      setActivePanel(button.dataset.mobilePanel);
    });
    button.addEventListener('keydown', (event) => {
      const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
      if (direction === 0) return;
      event.preventDefault();
      const index = buttons.indexOf(button);
      const nextButton = buttons[(index + direction + buttons.length) % buttons.length];
      setActivePanel(nextButton.dataset.mobilePanel);
      nextButton.focus();
    });
  });

  const handleResize = () => {
    applyState(updateResponsiveLayoutState(state, { width: viewport.innerWidth }));
  };
  viewport.addEventListener('resize', handleResize);

  const activityObserver = new Observer(() => {
    if (state.mode !== 'desktop' && !activityActions.hidden) {
      setActivePanel('activity');
    }
  });
  activityObserver.observe(activityActions, {
    attributes: true,
    attributeFilter: ['hidden'],
  });

  applyState(state);

  return {
    getState: () => ({ ...state }),
    setActivePanel,
    destroy() {
      viewport.removeEventListener('resize', handleResize);
      activityObserver.disconnect();
    },
  };
}
