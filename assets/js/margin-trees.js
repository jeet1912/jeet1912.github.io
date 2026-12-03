(() => {
  const background = document.querySelector(".botanical-background");
  const divider = document.querySelector(".botanical-divider");
  const header = document.querySelector(".site-header");
  const backgroundContext = background?.getContext("2d");
  const dividerContext = divider?.getContext("2d");

  if (!backgroundContext || !dividerContext) return;

  const palette = getComputedStyle(background);
  const trees = [palette.color, palette.getPropertyValue("--botanical-secondary").trim()].map((color) => {
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 1080;
    return { canvas, context: canvas.getContext("2d"), color };
  });

  // Each stroke starts at its parent branch or at the base of the trunk.
  const strokes = [
    [0, 4.2, "M93 348 C110 314 105 278 113 245 S147 171 136 124 S108 66 114 26"],
    [190, 2.6, "M110 268 C79 248 66 224 56 191 S35 149 12 134"],
    [270, 2.5, "M125 215 C156 208 177 183 183 151 S190 108 199 94"],
    [380, 2.2, "M139 150 C118 137 89 130 76 105 S67 66 47 54"],
    [450, 1.8, "M130 101 C145 83 156 62 153 31"],
    [500, 1.7, "M70 221 C46 220 25 206 9 186"],
    [560, 1.4, "M55 188 C69 169 73 154 68 135"],
    [620, 1.5, "M37 155 C30 137 30 114 23 100"],
    [650, 1.5, "M169 183 C180 180 190 175 200 163"],
    [710, 1.4, "M182 154 C163 145 163 126 165 116"],
    [750, 1.5, "M85 119 C66 121 52 115 42 104"],
    [810, 1.3, "M74 98 C82 83 82 65 76 52"],
    [850, 1.3, "M146 68 C157 61 169 53 173 40"],
    [0, 3.0, "M93 348 C80 368 49 364 38 397 S30 443 7 467"],
    [80, 3.0, "M93 348 C106 364 129 368 145 391 S177 420 198 421"],
    [120, 2.5, "M93 348 C89 386 111 397 99 434 S80 480 89 520"],
    [210, 1.9, "M144 390 C145 424 148 446 176 470"],
    [260, 1.8, "M53 377 C38 382 18 379 3 392"],
    [320, 1.7, "M99 433 C115 449 123 473 123 500"],
    [390, 1.5, "M35 411 C50 434 45 456 38 481"],
    [460, 1.3, "M155 437 C173 441 188 454 197 468"],
    [520, 1.3, "M83 479 C65 491 52 496 48 520"],
    [580, 1.2, "M32 439 C24 447 13 450 2 453"],
    [610, 1.15, "M104 450 C101 466 106 477 113 489"],
    [650, 1.15, "M171 409 C181 406 191 409 199 414"],
  ].map(([delay, width, commands]) => ({ delay, width, path: new Path2D(commands) }));

  const drawTrees = (elapsed) => {
    for (const { canvas, context, color } of trees) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.save();
      context.scale(2, 2);
      context.strokeStyle = color;
      context.lineCap = "round";
      context.lineJoin = "round";

      for (const { delay, width, path } of strokes) {
        const progress = Math.min(1, (elapsed - delay) / 950);
        if (progress <= 0) continue;

        context.lineWidth = width;
        // Use a dash longer than the longest stroke so it never repeats.
        context.setLineDash(progress < 1 ? [440, 440] : []);
        context.lineDashOffset = 440 * (1 - progress);
        context.stroke(path);
      }
      context.restore();
    }
  };

  const root = new Path2D("M0 9 Q14 2 28 9 T56 9 T84 9 T112 9 M15 6 Q9 5 6 2 M43 12 Q50 13 55 17 M71 6 Q76 4 80 1 M97 12 Q104 13 108 16");
  const duration = 1800;

  const fitCanvas = (canvas, context) => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { width, height };
  };

  let viewport;
  let gap;
  let elapsed = 0;

  const connectRoots = (x, y, dx, dy) => {
    const middleY = y + dy / 2;
    const length = Math.hypot(dx, dy) * 1.3;
    const progress = Math.min(1, (elapsed - 350) / 1150);
    if (progress <= 0) return;

    backgroundContext.setLineDash(progress < 1 ? [length, length] : []);
    backgroundContext.lineDashOffset = length * (1 - progress);
    backgroundContext.beginPath();
    backgroundContext.moveTo(x, y);
    backgroundContext.bezierCurveTo(x, middleY, x + dx, middleY, x + dx, y + dy);
    backgroundContext.stroke();
  };

  const tileBranches = (inverted) => {
    const targetPitch = viewport.width < 600 ? 64 : 105;
    const columns = Math.max(1, Math.ceil(viewport.width / targetPitch));
    const pitchX = viewport.width / columns;
    const width = pitchX * 1.25;
    const height = width * 2.5;
    const pitchY = height * 0.65;
    const rows = Math.ceil(viewport.height / pitchY);
    const offset = inverted ? 0.5 : 0;
    // Both orientations share the trunk joint at (93, 348) in the source drawing.
    const jointX = width * 93 / 200;
    const jointY = height * 348 / 540;
    const bridgeX = pitchX / 2 + width - 2 * jointX;
    const bridgeY = pitchY / 2 + height - 2 * jointY;

    backgroundContext.save();
    backgroundContext.globalAlpha = inverted ? 0.7 : 1;
    backgroundContext.lineCap = "round";
    backgroundContext.lineWidth = 0.95;
    for (let row = -1; row <= rows; row++) {
      const y = (row + offset) * pitchY - height / 2;
      for (let column = -1; column <= columns; column++) {
        const x = (column + offset) * pitchX - width / 2;
        const tree = trees[(row + column + Number(inverted) + 2) % trees.length];
        if (inverted) {
          backgroundContext.save();
          backgroundContext.translate(x + width, y + height);
          backgroundContext.scale(-1, -1);
          backgroundContext.drawImage(tree.canvas, 0, 0, width, height);
          backgroundContext.restore();
        } else {
          backgroundContext.strokeStyle = tree.color;
          const rootX = x + jointX;
          const rootY = y + jointY;
          connectRoots(rootX, rootY, bridgeX, bridgeY);
          connectRoots(rootX, rootY, bridgeX - pitchX, bridgeY);
          connectRoots(rootX, rootY, bridgeX, bridgeY - pitchY);
          backgroundContext.drawImage(tree.canvas, x, y, width, height);
        }
      }
    }
    backgroundContext.restore();
  };

  const threadRoot = (fromRight) => {
    const length = gap.width * Math.min(1, elapsed / duration);
    const tiles = Math.max(1, Math.ceil(gap.width / 112));
    dividerContext.save();
    dividerContext.beginPath();
    dividerContext.rect(fromRight ? gap.width - length : 0, 0, length, gap.height);
    dividerContext.clip();
    dividerContext.translate(fromRight ? gap.width : 0, 0);
    dividerContext.scale((fromRight ? -1 : 1) * gap.width / (tiles * 112), 1);
    dividerContext.globalAlpha = 0.53;
    dividerContext.strokeStyle = trees[fromRight ? 1 : 0].color;
    dividerContext.lineWidth = 1.25;
    dividerContext.lineCap = "round";
    for (let index = 0; index < tiles; index++) {
      dividerContext.stroke(root);
      dividerContext.translate(112, 0);
    }
    dividerContext.restore();
  };

  const draw = () => {
    drawTrees(elapsed);
    backgroundContext.clearRect(0, 0, viewport.width, viewport.height);
    tileBranches(false);
    tileBranches(true);
    dividerContext.clearRect(0, 0, gap.width, gap.height);
    if (gap.width > 0) {
      threadRoot(false);
      threadRoot(true);
    }
  };

  const resize = () => {
    // Include the space reserved by classic scrollbars in the decorative layer.
    background.style.width = `${window.innerWidth}px`;
    divider.style.width = background.style.width;
    if (header) divider.style.backgroundSize = `${header.getBoundingClientRect().width}px 100%`;
    viewport = fitCanvas(background, backgroundContext);
    gap = fitCanvas(divider, dividerContext);
    draw();
  };

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const playbackRate = 0.55;
  elapsed = reducedMotion.matches ? duration : 0;
  resize();
  window.addEventListener("resize", resize);
  if (reducedMotion.matches) return;

  const started = performance.now();
  const animate = (now) => {
    elapsed = reducedMotion.matches ? duration : Math.min((now - started) * playbackRate, duration);
    draw();
    if (elapsed < duration) requestAnimationFrame(animate);
  };
  requestAnimationFrame(animate);
})();
