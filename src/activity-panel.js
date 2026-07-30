export function createActivityPanel({
  panel,
  titleElement,
  messageElement,
  detailsElement,
  impactList,
  actionsElement,
  cancelButton,
  acceptButton,
  initialMessage = 'Canvas ready.',
}) {
  let currentMessage = initialMessage;
  let currentType = 'info';

  function setMessage(message, type = 'info') {
    currentMessage = message;
    currentType = type;
    reset();
  }

  function reset() {
    panel.className = `activity-panel is-${currentType}`;
    titleElement.textContent = getActivityTitle(currentType);
    messageElement.textContent = currentMessage;
    detailsElement.hidden = true;
    detailsElement.open = false;
    impactList.innerHTML = '';
    actionsElement.hidden = true;
  }

  function showConfirm({ title, message, items }) {
    panel.className = 'activity-panel is-action';
    titleElement.textContent = title;
    messageElement.textContent = message;
    detailsElement.hidden = items.length === 0;
    detailsElement.open = false;
    detailsElement.querySelector('summary').textContent =
      `Show affected item${items.length === 1 ? '' : 's'} (${items.length})`;
    impactList.innerHTML = '';
    items.forEach((item) => impactList.appendChild(createImpactItem(item)));
    actionsElement.hidden = false;
    cancelButton.focus();

    return new Promise((resolve) => {
      let finished = false;
      const finish = (confirmed) => {
        if (finished) return;
        finished = true;
        cancelButton.removeEventListener('click', cancel);
        acceptButton.removeEventListener('click', accept);
        document.removeEventListener('keydown', keyCancel, true);
        document.removeEventListener('pointerdown', pointerCancel, true);
        reset();
        resolve(confirmed);
      };
      const cancel = () => finish(false);
      const accept = () => finish(true);
      const pointerCancel = (event) => {
        if (!panel.contains(event.target)) finish(false);
      };
      const keyCancel = (event) => {
        if (event.key === 'Escape' || !panel.contains(event.target)) finish(false);
      };

      cancelButton.addEventListener('click', cancel);
      acceptButton.addEventListener('click', accept);
      document.addEventListener('keydown', keyCancel, true);
      document.addEventListener('pointerdown', pointerCancel, true);
    });
  }

  reset();
  return { setMessage, showConfirm, reset };
}

function createImpactItem(item) {
  const listItem = document.createElement('li');
  if (typeof item === 'string') {
    listItem.textContent = item;
    return listItem;
  }
  const target = document.createElement('strong');
  target.textContent = item.target;
  const detail = document.createElement('span');
  detail.textContent = item.detail;
  listItem.append(target, detail);
  return listItem;
}

function getActivityTitle(type) {
  if (type === 'success') return 'Done';
  if (type === 'warning') return 'Warning';
  if (type === 'error') return 'Error';
  return 'Status';
}
