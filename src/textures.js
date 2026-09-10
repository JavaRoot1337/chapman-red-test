import * as THREE from 'three';

function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  paint(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function random(seed = 12) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function grain(ctx, width, height, count, opacity = .1) {
  const next = random();
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = next() > .5 ? `rgba(255,248,219,${next() * opacity})` : `rgba(35,22,12,${next() * opacity})`;
    ctx.fillRect(next() * width, next() * height, 1 + next() * 2, 1 + next() * 3);
  }
}

function ornament(ctx, x, y, width) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#c8ac63';
  ctx.lineWidth = 2;
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.scale(sign, 1);
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.bezierCurveTo(17, -36, 54, -21, 48, -3);
    ctx.bezierCurveTo(40, 14, 15, 3, 30, -5);
    ctx.bezierCurveTo(44, -12, 46, 19, 77, 7);
    ctx.bezierCurveTo(98, -3, 98, -15, 81, -15);
    ctx.bezierCurveTo(68, -14, 73, -4, 82, -6);
    ctx.moveTo(104, -2);
    ctx.lineTo(width / 2, -2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function wordmark(ctx, x, y, size, maxWidth) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `500 ${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = '#341714';
  ctx.fillText('CHAPMAN', x + 4, y + 6, maxWidth);
  ctx.fillStyle = '#f3ebc9';
  ctx.fillText('CHAPMAN', x, y, maxWidth);
  ctx.restore();
}

function stamp(ctx, x, y, width, height) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#d4cca6';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#85805b';
  ctx.lineWidth = 2;
  ctx.strokeRect(5, 5, width - 10, height - 10);
  ctx.strokeRect(13, 13, width - 26, height - 26);
  const next = random(45);
  ctx.save();
  ctx.beginPath();
  ctx.rect(16, 16, width - 32, height - 32);
  ctx.clip();
  ctx.lineWidth = .7;
  for (let i = 0; i < 120; i++) {
    ctx.beginPath();
    const px = next() * width;
    const py = next() * height;
    ctx.ellipse(px, py, 10 + next() * 45, 8 + next() * 26, next() * Math.PI, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#d6cfaacc';
  ctx.fillRect(20, height * .32, width - 40, height * .46);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#625e45';
  ctx.font = `italic ${height * .1}px Georgia, serif`;
  ctx.fillText('Fine quality', width / 2, height * .43);
  ctx.font = `${height * .18}px Georgia, serif`;
  ctx.fillText('CHAPMAN', width / 2, height * .64);
  ctx.font = `${height * .075}px Georgia, serif`;
  ctx.fillText('JOH. WILH. VON EICKEN', width / 2, height * .82);
  ctx.restore();
}

function warning(ctx, width, height, reverse = false) {
  ctx.fillStyle = '#c0b28d';
  ctx.fillRect(0, 0, width, height);
  const next = random(8);
  for (let i = 0; i < 8500; i++) {
    const x = next() * width;
    const y = next() * height * .74;
    const shade = Math.floor(35 + next() * 105);
    ctx.fillStyle = `rgba(${shade + 25},${shade * .65},${shade * .4},${.25 + next() * .6})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 1 + next() * 11, 1 + next() * 7, next() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#1c1b17';
  ctx.fillRect(0, height * .73, width, height * .27);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e7e1c8';
  ctx.font = `bold ${width * .043}px Arial, sans-serif`;
  ctx.fillText(reverse ? 'КУРЕНИЕ ВРЕДИТ ВАШЕМУ ЗДОРОВЬЮ' : 'КУРЕНИЕ УБИВАЕТ', width / 2, height * .89, width * .94);
}

export function createPrintTextures() {
  const front = canvasTexture(1024, 1160, (ctx, w, h) => {
    ctx.fillStyle = '#eee9d4';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(25, 0);
    warning(ctx, w - 50, 372);
    ctx.restore();
    const red = ctx.createLinearGradient(0, 400, w, h);
    red.addColorStop(0, '#a0092c');
    red.addColorStop(.5, '#b41034');
    red.addColorStop(1, '#8e0929');
    ctx.fillStyle = red;
    ctx.fillRect(37, 410, w - 74, h - 450);
    ctx.strokeStyle = '#ccb16c';
    ctx.lineWidth = 2;
    ctx.strokeRect(51, 424, w - 102, 318);
    ornament(ctx, w / 2, 465, 850);
    wordmark(ctx, w / 2, 649, 147, 875);
    ornament(ctx, w / 2, 715, 825);
    stamp(ctx, 29, 770, 577, 267);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f1dfb3';
    ctx.font = 'bold 39px Arial, sans-serif';
    ctx.fillText('РЭД', 654, 818);
    ctx.font = '18px Arial, sans-serif';
    const lines = ['СОЧЕТАНИЕ ОТБОРНЫХ', 'СОРТОВ ТАБАКА', 'И ТОНКОГО АРОМАТА', 'В СИГАРЕТАХ CHAPMAN'];
    lines.forEach((line, i) => ctx.fillText(line, 654, 866 + i * 28));
    ctx.font = 'italic 37px Georgia, serif';
    ctx.fillStyle = '#c6a34d';
    ctx.fillText('Chapman', 650, 1020, 270);
    ctx.textAlign = 'center';
    ctx.font = '21px Arial, sans-serif';
    ctx.fillStyle = '#efdebb';
    ctx.letterSpacing = '5px';
    ctx.fillText('СИГАРЕТЫ С ФИЛЬТРОМ', w / 2, 1101);
    grain(ctx, w, h, 90000, .10);
  });

  const back = canvasTexture(1024, 1268, (ctx, w, h) => {
    ctx.fillStyle = '#e9e3ce';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(25, 0);
    warning(ctx, w - 50, 445, true);
    ctx.restore();
    ctx.fillStyle = '#9c0c2d';
    ctx.fillRect(35, 480, w - 70, h - 520);
    ornament(ctx, w / 2, 550, 830);
    wordmark(ctx, w / 2, 734, 150, 866);
    ornament(ctx, w / 2, 790, 830);
    ctx.fillStyle = '#e6d5a5';
    ctx.textAlign = 'center';
    ctx.font = '35px Arial, sans-serif';
    ctx.fillText('РЭД', w / 2, 910);
    ctx.font = '24px Georgia, serif';
    ctx.fillText('JOH. WILH. VON EICKEN', w / 2, 998);
    ctx.font = '22px Arial, sans-serif';
    ctx.fillText('20 СИГАРЕТ С ФИЛЬТРОМ', w / 2, 1157);
    grain(ctx, w, h, 90000, .12);
  });

  const side = canvasTexture(384, 1200, (ctx, w, h) => {
    ctx.fillStyle = '#e7e1cc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#930b29';
    ctx.fillRect(24, 30, w - 48, h - 60);
    ctx.strokeStyle = '#c6a366';
    ctx.strokeRect(36, 43, w - 72, h - 86);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 2);
    wordmark(ctx, 0, 34, 100, 780);
    ctx.restore();
    grain(ctx, w, h, 36000, .12);
  });

  const lid = canvasTexture(1024, 425, (ctx, w, h) => {
    ctx.fillStyle = '#eae4d0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9d0c2c';
    ctx.fillRect(30, 24, w - 60, h - 48);
    ornament(ctx, w / 2, 85, 840);
    wordmark(ctx, w / 2, 271, 153, 875);
    ornament(ctx, w / 2, 334, 840);
    grain(ctx, w, h, 42000, .10);
  });

  const inner = canvasTexture(1024, 425, (ctx, w, h) => {
    ctx.fillStyle = '#c7bda3';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#746c54';
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 28, w - 68, h - 56);
    ctx.fillStyle = '#8a8065';
    ctx.textAlign = 'center';
    ctx.font = '32px Georgia, serif';
    ctx.fillText('CHAPMAN', w / 2, h / 2 + 10);
    grain(ctx, w, h, 42000, .18);
  });
  return { front, back, side, lid, inner };
}

export function createSurfaceTextures() {
  const paper = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c9c4b4';
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 32000, .5);
  });
  paper.colorSpace = THREE.NoColorSpace;
  paper.wrapS = paper.wrapT = THREE.RepeatWrapping;
  paper.repeat.set(3, 4);

  const foil = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#a4a4a4';
    ctx.fillRect(0, 0, w, h);
    const next = random(23);
    for (let i = 0; i < 160; i++) {
      ctx.strokeStyle = `rgba(${next() > .5 ? '255,255,255' : '0,0,0'},.25)`;
      ctx.lineWidth = .4 + next() * 2;
      ctx.beginPath();
      const x = next() * w;
      const y = next() * h;
      ctx.moveTo(x, y);
      ctx.lineTo(x + next() * 40 - 20, y + next() * 80);
      ctx.stroke();
    }
    grain(ctx, w, h, 10000, .35);
  });
  foil.colorSpace = THREE.NoColorSpace;
  foil.wrapS = foil.wrapT = THREE.RepeatWrapping;
  foil.repeat.set(2, 2);

  const tobacco = canvasTexture(128, 512, (ctx, w, h) => {
    ctx.fillStyle = '#907144';
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 27000, .045);
  });
  const filter = canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e9dfbb';
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 26000, .045);
    ctx.save();
    ctx.translate(w * .75, h * .66);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#ad9461';
    ctx.textAlign = 'center';
    ctx.font = '28px Georgia, serif';
    ctx.fillText('CHAPMAN', 0, 0);
    ctx.restore();
  });
  const gold = canvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#b9983f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#4e3b19';
    ctx.fillRect(0, 10, w, 3);
    ctx.fillRect(0, h - 13, w, 3);
    ctx.font = '29px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHAPMAN', w * .25, 75);
    ctx.fillText('CHAPMAN', w * .75, 75);
    grain(ctx, w, h, 13000, .28);
  });
  const tip = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#e6d9b4';
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 18000, .65);
  });
  return { paper, foil, tobacco, filter, gold, tip };
}
