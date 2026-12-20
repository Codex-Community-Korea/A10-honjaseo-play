export function step(cell, key, size, flipped = false) {
  let x = cell % size, y = Math.floor(cell / size);
  if (key === 'A') x += flipped ? 1 : -1;
  if (key === 'D') x += flipped ? -1 : 1;
  if (key === 'W') y--;
  if (key === 'S') y++;
  return x < 0 || y < 0 || x >= size || y >= size ? cell : x + y * size;
}

export function grid(size, cursor, label, contents) {
  const cells = Array.from({length: size ** 2}, (_, i) => {
    const x = i % size, y = Math.floor(i / size);
    const marker = i === cursor ? '<path d="M4 14V4H14 M36 4H46V14 M46 36V46H36 M14 46H4V36" fill="none" stroke="var(--ice)" stroke-width="4"/>' : '';
    return `<g transform="translate(${x * 50} ${y * 50})">
      <rect x="1" y="1" width="48" height="48" rx="3" fill="${i === cursor ? '#205054' : '#14262c'}" stroke="#30474e"/>
      ${contents(i)}${marker}
    </g>`;
  });
  const pos = (Math.floor(cursor / size) + 1) + '행 ' + (cursor % size + 1) + '열';
  return `<svg role="img" aria-label="${label}. 현재 ${pos}" width="100%" height="100%" viewBox="0 0 ${size * 50} ${size * 50}">${cells.join('')}</svg>`;
}
