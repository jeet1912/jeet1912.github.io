(() => {
  const frame = document.querySelector(".botanical-frame");
  if (!frame) return;

  const canvas = frame.querySelector(".botanical-background");
  const divider = frame.querySelector(".botanical-divider");
  const header = frame.querySelector(".site-header");
  const context = canvas.getContext("2d");
  if (!context) return;

  const styles = getComputedStyle(canvas);
  const colors = [styles.color, styles.getPropertyValue("--botanical-secondary").trim()];
  const braid = new Path2D("M0 9 Q14 2 28 9 T56 9 T84 9 T112 9");
  const braidShoots = [
    { start: [14, 5.5], bend: [9, 5], tip: [6, 2] },
    { start: [42, 12.5], bend: [50, 13], tip: [55, 17] },
    { start: [70, 5.5], bend: [76, 4], tip: [80, 1] },
    { start: [98, 12.5], bend: [104, 13], tip: [108, 16] },
  ];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const duration = 3200;
  let progress = reducedMotion.matches ? 1 : 0;
  let layout;

  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  const drawCurve = (start, bend, tip, progress) => {
    const control = mix(start, bend, progress);
    const end = mix(control, mix(bend, tip, progress), progress);
    context.moveTo(...start);
    context.quadraticCurveTo(...control, ...end);
  };

  const drawShoots = (shoots, progress, position) => {
    context.beginPath();
    for (const { start, bend, tip, offshoot } of shoots) {
      const anchor = position(start);
      if (progress < 1 && progress <= anchor) continue;
      const growth = progress >= 1 ? 1 : Math.min(1, (progress - anchor) / Math.min(0.14, (1 - anchor) / 2));
      drawCurve(start, bend, tip, growth);
      if (offshoot && growth > 0.5) {
        const split = mix(mix(start, bend, 0.5), mix(bend, tip, 0.5), 0.5);
        drawCurve(split, [(split[0] + offshoot[0]) / 2, bend[1]], offshoot, growth * 2 - 1);
      }
    }
    context.stroke();
  };

  // Continue a side stem into a horizontal band, toward the center or the outer edge.
  const bandRoot = (x, y, endX, depth, direction) => {
    const trunk = new Path2D();
    const shoots = [];
    const length = Math.abs(endX - x);
    const count = Math.max(2, Math.ceil(length / 24));
    const step = (endX - x) / count;
    const middleY = y + direction * depth / 2;
    let lastX = x;
    let lastY = y;
    trunk.moveTo(x, y);

    for (let index = 1; index <= count; index++) {
      const nextX = x + step * index;
      const nextY = index === count ? middleY : middleY + (index % 2 ? -1 : 1) * depth * 0.16;
      trunk.bezierCurveTo(lastX + step * 0.35, lastY, nextX - step * 0.35, nextY, nextX, nextY);
      const invertedTipY = y + direction * depth * (index % 2 ? 0.92 : 0.08);
      shoots.push({
        start: [(lastX + nextX) / 2, (lastY + nextY) / 2],
        bend: [lastX + step * 0.38, invertedTipY],
        tip: [lastX + step * 0.12, invertedTipY],
        offshoot: [lastX + step * 0.28, (invertedTipY + middleY) / 2],
      });
      if (index < count) {
        const tipY = y + direction * depth * (index % 2 ? 0.08 : 0.92);
        shoots.push({ start: [nextX, nextY], bend: [nextX + step * 0.25, tipY], tip: [nextX + step * 0.55, tipY] });
      }
      lastX = nextX;
      lastY = nextY;
    }

    return { trunk, shoots, x, length, rightward: step > 0 };
  };

  // Rotate the same branching pattern used in the horizontal bands around the frame.
  const sideRoot = (x, joint, edgeY, room, direction, color) => {
    const length = Math.abs(edgeY - joint);
    const depth = Math.min(28, room - 1);
    const { trunk, shoots } = bandRoot(0, 0, length, depth, direction);
    return {
      x, trunk, shoots, color, length, down: edgeY > joint,
      endX: x + direction * depth / 2, weight: Math.min(1.45, room / 5),
    };
  };

  const branchRows = (x, y, center, outer, depth, direction, color) => {
    const count = Math.max(1, Math.ceil(depth / 22));
    const spacing = depth / count;
    const bands = [];
    for (let index = 0; index < count; index++) {
      const startY = y + direction * spacing * index;
      bands.push(bandRoot(x, startY, center, spacing, direction));
      bands.push(bandRoot(x, startY, outer, spacing, direction));
    }
    return { x, y, distance: direction * spacing * (count - 1), color, bands };
  };

  const connector = (positions, y, bend, color) => {
    const path = new Path2D();
    const start = positions[0];
    const end = positions[positions.length - 1];
    path.moveTo(start, y);
    for (let index = 1; index < positions.length; index++) {
      path.quadraticCurveTo((positions[index - 1] + positions[index]) / 2, y + bend, positions[index], y);
    }
    return { path, start, end, color };
  };

  const drawConnector = ({ path, start, end, color }, growth, height) => {
    if (growth <= 0 || start === end) return;
    const visible = Math.abs(end - start) * growth;
    context.save();
    context.beginPath();
    context.rect(end > start ? start : start - visible, 0, visible, height);
    context.clip();
    context.lineWidth = 1.2;
    context.strokeStyle = color;
    context.stroke(path);
    context.restore();
  };

  const draw = () => {
    const { width, height, left, span, top, joint, roots, rows, feeders, joins } = layout;
    context.clearRect(0, 0, width, height);
    context.lineCap = "round";
    context.lineJoin = "round";

    const tiles = Math.max(1, Math.ceil(span / 112));
    const braidLength = tiles * 112;
    for (const direction of [1, -1]) {
      context.save();
      context.translate(direction > 0 ? left : left + span, top);
      context.scale(direction * span / braidLength, 1);
      context.strokeStyle = colors[direction > 0 ? 0 : 1];
      for (let index = 0; index < tiles; index++) {
        const offset = index * 112;
        const reveal = Math.min(112, braidLength * progress - offset);
        if (reveal > 0) {
          context.save();
          context.beginPath();
          context.rect(0, 0, reveal, 18);
          context.clip();
          context.lineWidth = 1.25;
          context.stroke(braid);
          context.restore();
          context.lineWidth = 0.85;
          drawShoots(braidShoots, progress, ([x]) => (offset + x) / braidLength);
        }
        context.translate(112, 0);
      }
      context.restore();
    }

    const feederProgress = Math.min(1, progress / 0.2);
    for (const feeder of feeders) drawConnector(feeder, feederProgress, height);

    for (const { x, trunk, shoots, color, length, down, weight, delay } of roots) {
      if (length <= 0 || progress <= delay) continue;
      const sideProgress = Math.min(1, (progress - delay) / (0.72 - delay));
      context.save();
      context.transform(0, down ? 1 : -1, 1, 0, x, joint);
      context.strokeStyle = color;
      context.save();
      context.beginPath();
      context.rect(0, -width, length * sideProgress, width * 2);
      context.clip();
      context.lineWidth = weight;
      context.stroke(trunk);
      context.restore();
      context.lineWidth = weight * 0.58;
      drawShoots(shoots, sideProgress, ([distance]) => distance / length);
      context.restore();
    }

    const bandProgress = Math.max(0, (progress - 0.72) / 0.28);
    const joinProgress = Math.min(1, bandProgress * 3);
    for (const join of joins) drawConnector(join, joinProgress, height);

    for (const row of rows) {
      context.strokeStyle = row.color;
      context.lineWidth = 1.2;
      context.beginPath();
      context.moveTo(row.x, row.y);
      context.lineTo(row.x, row.y + row.distance * joinProgress);
      context.stroke();

      for (const { trunk, shoots, x, length, rightward } of row.bands) {
        const growth = Math.max(0, (bandProgress - 1 / 3) * 1.5);
        const visible = length * growth;
        context.save();
        context.beginPath();
        context.rect(rightward ? x : x - visible, 0, visible, height);
        context.clip();
        context.lineWidth = 1.45;
        context.stroke(trunk);
        context.restore();
        context.lineWidth = 0.85;
        drawShoots(shoots, growth, ([anchorX]) => Math.abs(anchorX - x) / length);
      }
    }
  };

  const resize = () => {
    canvas.style.width = `${document.body.getBoundingClientRect().width}px`;
    const { left: canvasLeft, top: canvasTop, width, height } = canvas.getBoundingClientRect();
    const panels = header.getBoundingClientRect();
    const content = frame.querySelector(".wrapper").getBoundingClientRect();
    const gap = divider.getBoundingClientRect();
    if (!width || !height || !panels.width) return;

    // Bound the backing store on long pages while keeping the roots in document space.
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(6000000 / (width * height)));
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

    const left = panels.left - canvasLeft;
    const right = panels.right - canvasLeft;
    const top = gap.top - canvasTop;
    const joint = top + gap.height / 2;
    const upperEdge = panels.top - canvasTop;
    const lowerEdge = content.bottom - canvasTop;
    const center = (left + right) / 2;
    const roots = [];
    const rows = [];
    const feeders = [];
    const joins = [];

    for (const [x, room, direction, color] of [[left, left, -1, colors[0]], [right, width - right, 1, colors[1]]]) {
      if (room <= 1) continue;
      const outerEdge = direction < 0 ? 1 : width - 1;
      const count = Math.ceil(room / 29);
      const laneWidth = room / count;
      const positions = [];
      const upperEnds = [];
      const lowerEnds = [];
      for (let index = 0; index < count; index++) {
        const start = x + direction * laneWidth * index;
        const delay = Math.abs(start - x) / (room - 1) * 0.2;
        const upper = sideRoot(start, joint, upperEdge, laneWidth, direction, color);
        const lower = sideRoot(start, joint, lowerEdge, laneWidth, direction, color);
        roots.push({ ...upper, delay }, { ...lower, delay });
        positions.push(start);
        upperEnds.push(upper.endX);
        lowerEnds.push(lower.endX);
      }
      rows.push(branchRows(upperEnds[0], upperEdge, center, outerEdge, upperEdge, -1, color));
      rows.push(branchRows(lowerEnds[0], lowerEdge, center, outerEdge, height - lowerEdge, 1, color));
      if (count > 1) {
        feeders.push(connector([...positions, outerEdge], joint, -4, color));
        joins.push(connector(upperEnds, upperEdge, -4, color));
        joins.push(connector(lowerEnds, lowerEdge, 4, color));
      }
    }

    layout = { width, height, left, span: right - left, top, joint, roots, rows, feeders, joins };
    draw();
  };

  resize();
  window.addEventListener("resize", resize);
  new ResizeObserver(resize).observe(frame);
  if (reducedMotion.matches) return;

  const started = performance.now();
  const animate = (now) => {
    progress = reducedMotion.matches ? 1 : Math.min((now - started) / duration, 1);
    if (layout) draw();
    if (progress < 1) requestAnimationFrame(animate);
  };
  requestAnimationFrame(animate);
})();
