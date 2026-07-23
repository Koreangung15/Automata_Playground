const svgNamespace = 'http://www.w3.org/2000/svg';

export function createSvgElement(tagName, attributes = {}) {
  const element = document.createElementNS(svgNamespace, tagName);
  Object.entries(attributes).forEach(([key, value]) => {
    element.setAttribute(key, value);
  });
  return element;
}

export function renderMathLabel(textElement, value) {
  textElement.textContent = '';

  parseSubscriptLabel(value).forEach((part, index) => {
    const tspan = createSvgElement('tspan', {
      'data-kind': part.kind,
      dy: part.kind === 'subscript' ? '0.38em' : index === 0 ? '0' : '-0.38em',
      'font-size': part.kind === 'subscript' ? '70%' : '100%',
    });
    tspan.textContent = part.text;
    textElement.appendChild(tspan);
  });
}

function parseSubscriptLabel(value) {
  const label = String(value || '');
  const underscoreIndex = label.indexOf('_');

  if (underscoreIndex === -1 || underscoreIndex === label.length - 1) {
    return [{ kind: 'base', text: label }];
  }

  return [
    { kind: 'base', text: label.slice(0, underscoreIndex) },
    { kind: 'subscript', text: label.slice(underscoreIndex + 1) },
  ].filter((part) => part.text.length > 0);
}

