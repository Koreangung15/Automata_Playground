import { edgeNodeGap, nodeRadius } from './config.js';

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function getNodeAnchorPoint(automataState, reference) {
  const dx = reference.x - automataState.x;
  const dy = reference.y - automataState.y;
  const distance = Math.hypot(dx, dy) || 1;
  const radius = nodeRadius + edgeNodeGap;

  return {
    x: automataState.x + (dx / distance) * radius,
    y: automataState.y + (dy / distance) * radius,
  };
}

export function rotateVector(vector, angle) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return {
    x: vector.x * cosine - vector.y * sine,
    y: vector.x * sine + vector.y * cosine,
  };
}

export function getQuadraticPoint(start, control, end, t) {
  return (1 - t) ** 2 * start + 2 * (1 - t) * t * control + t ** 2 * end;
}

export function getCubicPoint(start, control1, control2, end, t) {
  const inverse = 1 - t;
  return {
    x:
      inverse ** 3 * start.x +
      3 * inverse ** 2 * t * control1.x +
      3 * inverse * t ** 2 * control2.x +
      t ** 3 * end.x,
    y:
      inverse ** 3 * start.y +
      3 * inverse ** 2 * t * control1.y +
      3 * inverse * t ** 2 * control2.y +
      t ** 3 * end.y,
  };
}

export function getStartArrowGeometry(automataState) {
  const angle = Number.isFinite(automataState.startAngle)
    ? automataState.startAngle
    : Math.PI;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const px = -uy;
  const py = ux;
  const arrowGap = 8;
  const arrowLength = 64;
  const labelGap = 34;
  const endDistance = nodeRadius + arrowGap;
  const startDistance = endDistance + arrowLength;

  return {
    x1: automataState.x + ux * startDistance,
    y1: automataState.y + uy * startDistance,
    x2: automataState.x + ux * endDistance,
    y2: automataState.y + uy * endDistance,
    labelX: automataState.x + ux * (startDistance + labelGap) + px * 0,
    labelY: automataState.y + uy * (startDistance + labelGap) + py * 0,
  };
}

