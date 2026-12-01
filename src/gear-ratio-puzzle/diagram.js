(function attachGearTrainRenderer(root) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const VIEW_WIDTH = 620;
  const VIEW_HEIGHT = 292;
  const COLORS = {
    input: { body: '#75452f', edge: '#ff9b64', detail: '#ffc19e' },
    idler: { body: '#46545b', edge: '#d0dde1', detail: '#f0f5f5' },
    output: { body: '#205750', edge: '#65d5c3', detail: '#a2f0df' },
  };
  const ROLE_LABELS = { input: '入力', idler: '中間', output: '出力' };

  function element(name, attributes, parent) {
    const node = document.createElementNS(SVG_NS, name);
    for (const [key, value] of Object.entries(attributes)) {
      node.setAttribute(key, String(value));
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function fmt(value) {
    return value.toFixed(2);
  }

  function polar(cx, cy, radius, angle) {
    return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
  }

  function gearPath(cx, cy, teeth, pitchRadius, phase) {
    const step = (Math.PI * 2) / teeth;
    const rootRadius = pitchRadius - 3.25;
    const tipRadius = pitchRadius + 3.25;
    const profile = [
      [-0.5, rootRadius],
      [-0.34, rootRadius],
      [-0.25, tipRadius],
      [0.25, tipRadius],
      [0.34, rootRadius],
      [0.5, rootRadius],
    ];
    const points = [];

    for (let index = 0; index < teeth; index += 1) {
      const toothCenter = phase + index * step;
      for (const [fraction, radius] of profile) {
        points.push(polar(cx, cy, radius, toothCenter + fraction * step));
      }
    }

    return `M ${fmt(points[0].x)} ${fmt(points[0].y)} ${points
      .slice(1)
      .map((point) => `L ${fmt(point.x)} ${fmt(point.y)}`)
      .join(' ')} Z`;
  }

  function drawRotationArrow(group, cx, cy, pitchRadius, direction, color) {
    const radius = pitchRadius * 0.73;
    const isClockwise = direction === 'cw';
    const startAngle = isClockwise ? (Math.PI * 5) / 4 : (Math.PI * 7) / 4;
    const endAngle = isClockwise ? (Math.PI * 7) / 4 : (Math.PI * 5) / 4;
    const start = polar(cx, cy, radius, startAngle);
    const end = polar(cx, cy, radius, endAngle);
    const sweep = isClockwise ? 1 : 0;

    element('path', {
      d: `M ${fmt(start.x)} ${fmt(start.y)} A ${fmt(radius)} ${fmt(radius)} 0 0 ${sweep} ${fmt(end.x)} ${fmt(end.y)}`,
      fill: 'none',
      stroke: color,
      'stroke-width': 2.8,
      'stroke-linecap': 'round',
    }, group);

    const tangentAngle = endAngle + (isClockwise ? Math.PI / 2 : -Math.PI / 2);
    const arrowLength = Math.max(8, Math.min(11, pitchRadius * 0.18));
    const arrowWidth = arrowLength * 0.72;
    const base = {
      x: end.x - arrowLength * Math.cos(tangentAngle),
      y: end.y - arrowLength * Math.sin(tangentAngle),
    };
    const side = { x: -Math.sin(tangentAngle) * arrowWidth / 2, y: Math.cos(tangentAngle) * arrowWidth / 2 };
    const left = { x: base.x + side.x, y: base.y + side.y };
    const right = { x: base.x - side.x, y: base.y - side.y };

    element('path', {
      d: `M ${fmt(end.x)} ${fmt(end.y)} L ${fmt(left.x)} ${fmt(left.y)} L ${fmt(right.x)} ${fmt(right.y)} Z`,
      fill: color,
      stroke: color,
      'stroke-linejoin': 'round',
    }, group);
  }

  function drawGear(svg, node, index, position, scale, centerY, labelY) {
    const palette = COLORS[node.role];
    const pitchRadius = (node.teeth * scale) / 2;
    const outsideRadius = pitchRadius + 3.25;
    const group = element('g', {
      class: 'gear',
      'data-role': node.role,
      'data-teeth': node.teeth,
      'data-direction': node.direction,
    }, svg);
    const phase = index === 0
      ? 0
      : index % 2 === 1
        ? Math.PI - (Math.PI / node.teeth)
        : Math.PI;

    element('path', {
      class: 'gear-teeth',
      d: gearPath(position, centerY, node.teeth, pitchRadius, phase),
      fill: palette.body,
      stroke: palette.edge,
      'stroke-width': 2.2,
      'stroke-linejoin': 'round',
    }, group);

    const webRadius = pitchRadius * 0.52;
    const hubRadius = Math.max(11, pitchRadius * 0.24);
    element('circle', {
      cx: position,
      cy: centerY,
      r: fmt(webRadius),
      fill: 'none',
      stroke: palette.edge,
      'stroke-width': 1.5,
      opacity: 0.72,
    }, group);

    for (let holeIndex = 0; holeIndex < 4; holeIndex += 1) {
      const point = polar(position, centerY, pitchRadius * 0.39, (holeIndex * Math.PI) / 2 + Math.PI / 4);
      element('circle', {
        cx: fmt(point.x),
        cy: fmt(point.y),
        r: fmt(Math.max(2.2, Math.min(4, pitchRadius * 0.055))),
        fill: '#172128',
        stroke: palette.detail,
        'stroke-width': 1.15,
      }, group);
    }

    element('circle', {
      cx: position,
      cy: centerY,
      r: fmt(hubRadius),
      fill: palette.body,
      stroke: palette.detail,
      'stroke-width': 2,
    }, group);
    element('circle', {
      cx: position,
      cy: centerY,
      r: fmt(Math.max(4.3, hubRadius * 0.34)),
      fill: '#172128',
      stroke: palette.edge,
      'stroke-width': 1.5,
    }, group);

    drawRotationArrow(group, position, centerY, pitchRadius, node.direction, palette.detail);

    const leaderStart = centerY + outsideRadius + 5;
    const leaderEnd = labelY - 27;
    if (leaderEnd > leaderStart) {
      element('path', {
        d: `M ${fmt(position)} ${fmt(leaderStart)} L ${fmt(position)} ${fmt(leaderEnd)}`,
        fill: 'none',
        stroke: palette.edge,
        'stroke-width': 1.25,
        opacity: 0.8,
      }, svg);
      element('circle', {
        cx: position,
        cy: fmt(leaderEnd),
        r: 2,
        fill: palette.edge,
      }, svg);
    }

    const label = element('text', {
      class: 'gear-label',
      x: position,
      y: labelY,
      'text-anchor': 'middle',
      fill: palette.detail,
      'font-family': 'system-ui, sans-serif',
      'font-size': 20,
      'font-weight': 650,
      'letter-spacing': 0.2,
    }, svg);
    label.textContent = ROLE_LABELS[node.role];

    const teethLabel = element('text', {
      class: 'gear-teeth-label',
      x: position,
      y: labelY + 22,
      'text-anchor': 'middle',
      fill: '#d8e1e4',
      'font-family': 'system-ui, sans-serif',
      'font-size': 18,
      'font-weight': 550,
    }, svg);
    teethLabel.textContent = `${node.teeth} 歯`;
  }

  function drawGearTrain(svgElement, nodes) {
    if (!svgElement || typeof svgElement.replaceChildren !== 'function') {
      throw new TypeError('drawGearTrain requires an SVG element.');
    }
    if (!Array.isArray(nodes) || nodes.length < 2 || nodes.length > 3) {
      throw new TypeError('drawGearTrain expects two or three gears.');
    }
    for (const node of nodes) {
      if (!node || !Number.isInteger(node.teeth) || node.teeth < 16 || node.teeth > 40
        || !Object.hasOwn(COLORS, node.role)
        || (node.direction !== 'cw' && node.direction !== 'ccw')) {
        throw new TypeError('Each gear needs a supported role, tooth count, and direction.');
      }
    }

    svgElement.replaceChildren();
    svgElement.setAttribute('viewBox', `0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`);
    svgElement.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    const maxTeeth = Math.max(...nodes.map((node) => node.teeth));
    const scale = 202 / maxTeeth;
    const pitchRadii = nodes.map((node) => (node.teeth * scale) / 2);
    const centers = [0];
    for (let index = 1; index < nodes.length; index += 1) {
      centers.push(centers[index - 1] + pitchRadii[index - 1] + pitchRadii[index]);
    }

    const outerRadii = pitchRadii.map((radius) => radius + 3.25);
    const totalWidth = centers[centers.length - 1] + outerRadii[0] + outerRadii[outerRadii.length - 1];
    const firstCenter = (VIEW_WIDTH - totalWidth) / 2 + outerRadii[0];
    const positions = centers.map((center) => firstCenter + center);
    const maxOutsideRadius = Math.max(...outerRadii);
    const centerY = 112;
    const labelY = Math.min(VIEW_HEIGHT - 36, centerY + maxOutsideRadius + 40);

    element('line', {
      x1: fmt(positions[0] - pitchRadii[0] - 13),
      y1: centerY,
      x2: fmt(positions[positions.length - 1] + pitchRadii[pitchRadii.length - 1] + 13),
      y2: centerY,
      stroke: '#52616a',
      'stroke-width': 1,
      'stroke-dasharray': '5 8',
      opacity: 0.72,
    }, svgElement);

    nodes.forEach((node, index) => {
      drawGear(svgElement, node, index, positions[index], scale, centerY, labelY);
    });
  }

  root.drawGearTrain = drawGearTrain;
})(globalThis);
