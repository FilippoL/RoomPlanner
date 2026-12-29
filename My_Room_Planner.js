'use strict';

// ---------------------------------------------------------------- catalogue

const CATALOGUE = [
  { name: 'KITCHEN', x: 1000, y: 200, page: 0, items: [
    ['cooker', 300, 'Ikea'], ['cooker2', 200, 'Whatever'], ['desk', 400, 'JustABrand'],
    ['dishwasher', 150, 'Whatever1'], ['dishwasher_black', 275, 'Blabla']] },
  { name: 'LIVINGROOM', x: 1250, y: 200, page: 0, items: [
    ['table', 175, 'Brand10'], ['table2', 275, 'Brand11'], ['table3', 375, 'Brand12'],
    ['tiny_table', 475, 'Brand13'], ['tiny_table1', 575, 'Brand14'],
    ['armchair', 100, 'Brand1'], ['armchair2', 200, 'Brand2'], ['armchair3', 300, 'Brand3'],
    ['armchair4', 400, 'Brand4'], ['sofa', 500, 'Brand5']] },
  { name: 'BEDROOM', x: 1000, y: 250, page: 0, items: [
    ['panca', 150, 'Brand6'], ['single_bed', 250, 'Brand7'], ['double_bed', 550, 'Brand9'],
    ['desk1', 350, 'Brand8'], ['desk2', 450, 'Brand8.5']] },
  { name: 'BATHROOM', x: 1250, y: 250, page: 0, items: [
    ['bath', 500, 'Brand5']] }
];

const FLOORS = ['#8b5a2b', '#ffa54f', '#a0522d', '#cd8500', '#a1a1a1', 'parquet'];
const SLOTS = [315, 505];                       // where the two visible items start
const PX_TO_CM = 0.02645833;
const AREA = { w: 1000, h: 700 };               // drawing side of the canvas
const MIN_ROOM = 100;

const $ = (id) => document.getElementById(id);
const canvas = $('room_edit');
const ctx = canvas.getContext('2d');

function picture(src) {
  const image = new Image();
  image.src = src;
  return image;
}

const parquet = picture('pic/parquet.jpg');
const arrowUp = picture('pic/arrowup.png');
const arrowDown = picture('pic/arrowdown.png');
const doorClosed = picture('pic/door_close.png');
const doorOpen = picture('pic/door_open.png');
for (const category of CATALOGUE) {
  category.items = category.items.map(([file, price, brand]) =>
    ({ image: picture(`forniture/${file}.png`), price, brand, scale: 1 }));
}

// ---------------------------------------------------------------- state

let phase;                                      // 'sizing' | 'confirm' | 'editing'
let room;                                       // {x, y, w, h} in canvas pixels
let zoom;                                       // 2 = 1:50, 4 = 1:25
let floor;
let door;                                       // {side, y} with y relative to the room
let placingDoor;
let placed;                                     // furniture in the room, relative to it
let held;                                       // furniture following the pointer
let category;
let history;
const pointer = { x: 0, y: 0 };

function reset() {
  phase = 'sizing';
  room = { x: 0, y: 0, w: 0, h: 0 };
  zoom = 2;
  floor = 'white';
  door = null;
  placingDoor = false;
  placed = [];
  held = null;
  category = null;
  history = [];
  refresh();
}

function snapshot() {
  history.push({ placed: placed.map((item) => ({ ...item })), door, floor });
}

function undo() {
  const last = history.pop();
  if (last) ({ placed, door, floor } = last);
  held = null;
  placingDoor = false;
  refresh();
}

const metres = (px) => px * PX_TO_CM / zoom;
const inside = (p, x, y, w, h) => p.x > x && p.x < x + w && p.y > y && p.y < y + h;
const inRoom = (p) => inside(p, room.x, room.y, room.w, room.h);
const sizeOf = (item) => ({
  w: item.product.image.naturalWidth * item.scale,
  h: item.product.image.naturalHeight * item.scale
});

function visibleItems() {
  const { items, page } = category;
  return items.length === 1 ? [items[0]] : [items[page], items[(page + 1) % items.length]];
}

// ---------------------------------------------------------------- messages and buttons

function hintText() {
  if (phase === 'sizing') return 'To choose the size of your room, click or tap where the width and height suit your plan.';
  if (phase === 'confirm') return `Your room size is going to be ${metres(room.w).toFixed(1)}m x ${metres(room.h).toFixed(1)}m.`;
  if (placingDoor) return 'Move inside your room and click to place the door on the nearest side wall.';
  if (held) return 'Click inside the room to place it. Resize with the arrow-up and arrow-down keys or the buttons. Escape puts it back.';
  return 'Pick a category, then click a piece of furniture. Click a placed piece to move it. Click the door to add one, and the two arrows to change the scale.';
}

function refresh() {
  $('hint').textContent = hintText();
  $('accept').hidden = $('resize').hidden = phase !== 'confirm';
  $('bigger').disabled = $('smaller').disabled = $('remove').disabled = !held;
  $('undo').disabled = !history.length;
}

function resizeHeld(step) {
  if (!held) return;
  held.scale = Math.min(3, Math.max(0.3, held.scale + step));
  if (!held.moved) held.product.scale = held.scale;       // the catalogue remembers the size
}

function dropHeld(keep) {
  if (!held) return;
  if (held.moved && keep) undo();
  held = null;
  refresh();
}

// ---------------------------------------------------------------- input

function track(event) {
  const box = canvas.getBoundingClientRect();
  const border = canvas.clientLeft;
  pointer.x = (event.clientX - box.left - border) * canvas.width / canvas.clientWidth;
  pointer.y = (event.clientY - box.top - border) * canvas.height / canvas.clientHeight;
}

function sizeRoom() {
  room.x = room.y = 0;
  room.w = Math.min(AREA.w, Math.max(0, pointer.x));
  room.h = Math.min(AREA.h, Math.max(0, pointer.y));
}

function clickRoom() {
  if (placingDoor) {
    if (!inRoom(pointer)) return;
    snapshot();
    door = doorAt(pointer);
    placingDoor = false;
  } else if (held) {
    if (!inRoom(pointer)) return;
    if (!held.moved) snapshot();
    placed.push({ product: held.product, scale: held.scale, x: pointer.x - room.x, y: pointer.y - room.y });
    held = null;
  } else {
    for (let i = placed.length - 1; i >= 0; i--) {
      const { w, h } = sizeOf(placed[i]);
      if (inside(pointer, room.x + placed[i].x, room.y + placed[i].y, w, h)) {
        snapshot();
        const [item] = placed.splice(i, 1);
        held = { product: item.product, scale: item.scale, moved: true };
        break;
      }
    }
  }
}

function clickMenu() {
  if (inside(pointer, 1140, 0, 35, 22) || inside(pointer, 1140, 22, 35, 25)) {
    zoom = zoom === 2 ? 4 : 2;
    return;
  }
  FLOORS.forEach((colour, i) => {
    if (inside(pointer, 1150 + i * 30, 130, 25, 25)) { snapshot(); floor = colour; }
  });
  if (!door && inside(pointer, 1445, 120, 50, 75)) {
    dropHeld(true);
    placingDoor = true;
    return;
  }
  const chosen = CATALOGUE.find((c) => inside(pointer, c.x, c.y, 250, 50));
  if (chosen) { category = chosen; return; }
  if (!category) return;

  const count = category.items.length;
  if (inside(pointer, 1450, 430, 50, 50)) category.page = (category.page + count - 1) % count;
  else if (inside(pointer, 1450, 500, 50, 50)) category.page = (category.page + 1) % count;
  else visibleItems().forEach((product, i) => {
    if (inside(pointer, 1010, SLOTS[i], product.image.naturalWidth, product.image.naturalHeight)) {
      dropHeld(true);
      placingDoor = false;
      held = { product, scale: product.scale, moved: false };
    }
  });
}

canvas.addEventListener('pointermove', track);
canvas.addEventListener('click', (event) => {
  track(event);
  if (phase === 'sizing') {
    if (pointer.x >= AREA.w || pointer.x < MIN_ROOM || pointer.y < MIN_ROOM) return;
    sizeRoom();
    phase = 'confirm';
  } else if (phase === 'editing') {
    if (pointer.x < AREA.w) clickRoom(); else clickMenu();
  }
  refresh();
});

addEventListener('keydown', (event) => {
  if (event.key === 'Escape') { placingDoor = false; dropHeld(true); refresh(); }
  if (!held) return;
  if (event.key === 'ArrowUp') resizeHeld(0.02);
  else if (event.key === 'ArrowDown') resizeHeld(-0.02);
  else if (event.key === 'Delete') dropHeld(false);
  else return;
  event.preventDefault();
});

$('accept').addEventListener('click', () => { phase = 'editing'; refresh(); });
$('resize').addEventListener('click', () => { phase = 'sizing'; refresh(); });
$('bigger').addEventListener('click', () => resizeHeld(0.1));
$('smaller').addEventListener('click', () => resizeHeld(-0.1));
$('remove').addEventListener('click', () => dropHeld(false));
$('undo').addEventListener('click', undo);
$('restart').addEventListener('click', reset);
$('download').addEventListener('click', (event) => {
  draw(true);                                   // without the piece being carried
  event.currentTarget.href = canvas.toDataURL();
  event.currentTarget.download = 'YOURPLAN.png';
});

// ---------------------------------------------------------------- drawing

function doorAt(p) {
  return {
    side: p.x < room.x + room.w / 2 ? 'left' : 'right',
    y: Math.min(room.h, Math.max(50, p.y - room.y))
  };
}

function line(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function text(value, x, y, font = '20px Arial', colour = 'black') {
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y);
}

function drawDoor({ side, y }) {
  const left = side === 'left';
  const x = left ? room.x : room.x + room.w;
  ctx.beginPath();
  ctx.arc(x, room.y + y, 50, left ? 1.5 * Math.PI : Math.PI, left ? 0 : 1.5 * Math.PI);
  ctx.stroke();
  line(x, room.y + y, x + (left ? 50 : -50), room.y + y);
}

function drawRoom() {
  if (floor === 'parquet') ctx.drawImage(parquet, room.x, room.y, room.w, room.h);
  else {
    ctx.fillStyle = floor;
    ctx.fillRect(room.x, room.y, room.w, room.h);
  }
  ctx.strokeRect(room.x, room.y, room.w, room.h);
  if (door) drawDoor(door);
  else if (placingDoor && inRoom(pointer)) drawDoor(doorAt(pointer));
  for (const item of placed) {
    const { w, h } = sizeOf(item);
    ctx.drawImage(item.product.image, room.x + item.x, room.y + item.y, w, h);
  }
}

function drawMenu() {
  const total = placed.reduce((sum, item) => sum + item.product.price, 0);
  text(zoom === 2 ? 'Scaled 1:50' : 'Scaled 1:25', 1010, 30);
  ctx.drawImage(arrowUp, 1150, 5, 15, 15);
  ctx.drawImage(arrowDown, 1150, 25, 15, 15);
  text(`Room width:    ${metres(room.w).toFixed(2)}m.`, 1010, 60);
  text(`Room height:   ${metres(room.h).toFixed(2)}m.`, 1010, 90);
  text(`Squaremeters: ${(metres(room.w) * metres(room.h)).toFixed(1)}m²`, 1010, 120);
  text('Floor Color: ', 1010, 150);
  text(`The overall price is: £${total}`, 1010, 180);

  ctx.lineWidth = 2.5;
  FLOORS.forEach((colour, i) => {
    const x = 1150 + i * 30;
    if (colour === 'parquet') ctx.drawImage(parquet, x, 130, 25, 25);
    else { ctx.fillStyle = colour; ctx.fillRect(x, 130, 25, 25); }
    ctx.strokeRect(x, 130, 25, 25);
  });
  ctx.lineWidth = 3;

  if (phase !== 'editing') {
    ['TO CHOOSE THE', 'SIZE OF YOUR ROOM', 'LEFT-CLICK ONCE', 'WIDTH AND HEIGHT', 'SUIT YOUR PLAN']
      .forEach((words, i) => text(words, 1010, 290 + i * 42, '40px verdana'));
    return;
  }

  if (!door) {
    const open = placingDoor || inside(pointer, 1445, 120, 50, 75);
    ctx.drawImage(open ? doorOpen : doorClosed, 1445, 120, 50, 75);
  }
  for (const c of CATALOGUE) {
    ctx.fillStyle = inside(pointer, c.x, c.y, 250, 50) ? '#d9d9d9' : 'white';
    ctx.fillRect(c.x, c.y, 250, 50);
    ctx.strokeRect(c.x, c.y, 250, 50);
    text(c.name, c.x + 20, c.y + 38, '30px verdana', c === category ? '#6b6b6b' : 'black');
  }
  if (!category) return;

  visibleItems().forEach((product, i) => {
    ctx.drawImage(product.image, 1010, SLOTS[i]);
    text(`PRICE: ${product.price}£`, 1260, SLOTS[i] + 55, '20px verdana');
    text(`BRAND: ${product.brand}`, 1260, SLOTS[i] + 80, '20px verdana');
  });
  line(1000, 490, 1500, 490);
  if (category.items.length > 2) {
    ctx.drawImage(arrowUp, 1450, 430, 50, 50);
    ctx.drawImage(arrowDown, 1450, 500, 50, 50);
  }
}

function draw(forDownload) {
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'black';
  ctx.lineWidth = 3;
  drawRoom();
  line(AREA.w, 0, AREA.w, AREA.h);
  drawMenu();
  if (held && forDownload !== true) {
    const { w, h } = sizeOf(held);
    ctx.drawImage(held.product.image, pointer.x, pointer.y, w, h);
  }
}

function loop() {
  if (phase === 'sizing') sizeRoom();
  else if (phase === 'editing') {             // the room slides to the centre
    room.x += Math.min(2, (AREA.w - room.w) / 2 - room.x);
    room.y += Math.min(2, (AREA.h - room.h) / 2 - room.y);
  }
  draw();
  requestAnimationFrame(loop);
}

reset();
loop();
