// De tekeningen van het kerstthema (SVG, geen afbeeldingen om te laden).
const RED = '#E5483A';
const SNOW = '#EEF5F2';
const GOLD = '#E8C547';
const GREEN = '#2F9E68';

export function SantaHat() {
  return (
    <svg className="xmas-hat" viewBox="0 0 34 26" aria-hidden="true">
      <path d="M4 20C4 9 12 2 20 3c7 1 10 6 10 11-3-3-6-3-8-1l1 7Z" fill={RED} />
      <rect x="1.5" y="17.5" width="24" height="7" rx="3.5" fill={SNOW} />
      <circle cx="29.5" cy="15.5" r="3.6" fill={SNOW} />
    </svg>
  );
}

export function Sleigh() {
  return (
    <svg viewBox="0 0 200 86" aria-hidden="true">
      {/* Teugels en rendier (Rudolf, met de rode neus) */}
      <path d="M82 42Q112 52 160 45" fill="none" stroke={GOLD} strokeWidth="1.3" />
      <g fill="none" stroke="#8F5C30" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M158 55l12 6 6-5M153 57l9 11M134 54l-10 9-8-2M139 57l-9 12" />
      </g>
      <path d="M130 45q-6-5-7 1 3 3 7 2Z" fill="#B87E48" />
      <ellipse cx="146" cy="50" rx="18" ry="9" fill="#B87E48" />
      <path d="M153 47l12-20 9 5-10 24Z" fill="#B87E48" />
      <g fill="none" stroke="#E2C39A" strokeWidth="2" strokeLinecap="round">
        <path d="M168 23c-1-6-4-9-8-11M165 17l3-7M173 22c0-6 3-9 7-11M174 16l-2-6" />
      </g>
      <path d="M165 25l-8-2 4 6Z" fill="#8F5C30" />
      <ellipse cx="173" cy="28" rx="8.5" ry="5.4" fill="#B87E48" transform="rotate(14 173 28)" />
      <circle cx="174.500" cy="26.500" r="1.1" fill="#061B1C" />
      <circle cx="181.500" cy="30" r="3.2" fill="#FF5A47" />
      <path d="M156 43l11 7" stroke={RED} strokeWidth="3" />
      {/* Zak met pakjes */}
      <rect x="24" y="18" width="12" height="12" fill="#33EDD5" transform="rotate(-14 30 24)" />
      <rect x="36" y="15" width="11" height="14" fill={GOLD} transform="rotate(8 41 22)" />
      <path d="M22 50c-3-16 4-24 14-24s18 8 15 24Z" fill="#9A6A3F" />
      {/* Kerstman */}
      <path d="M46 56c-2-16 4-27 15-27s16 11 14 27Z" fill={RED} />
      <path d="M46 48h30v4H46Z" fill="#061B1C" />
      <circle cx="63" cy="22" r="7.500" fill="#F2C9A5" />
      <path d="M55 22c-1 13 15 16 17 2-4 3-7 1-9 1s-5 0-8-3Z" fill={SNOW} />
      <circle cx="66.500" cy="20.800" r="1" fill="#061B1C" />
      <path d="M55 17C54 10 49 9 44 12 49 2 66 1 71 17Z" fill={RED} />
      <circle cx="43.500" cy="12.500" r="3" fill={SNOW} />
      <rect x="53.500" y="14.500" width="19" height="4.500" rx="2.250" fill={SNOW} />
      <path d="M64 37l14 5" stroke="#C93A2D" strokeWidth="6.500" strokeLinecap="round" />
      <circle cx="81" cy="42.500" r="3.400" fill={SNOW} />
      {/* Slee */}
      <path d="M12 42c-2-8 10-10 13-2 3 7 6 10 14 10h34c8 0 13-1 15-7h9c0 14-6 23-19 23H33c-13 0-19-9-21-24Z" fill={GREEN} />
      <path d="M36 66v9M74 66v9M18 76h70c10 0 13-7 9-13" fill="none" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const BULBS = [[40, 27], [31, 40], [48, 43], [25, 60], [40, 57], [55, 62], [18, 80], [33, 77], [48, 80], [62, 79]];

export function Tree() {
  return (
    <svg viewBox="0 0 80 104" aria-hidden="true">
      <rect x="35" y="86" width="10" height="16" fill="#8F5C30" />
      <path d="M40 48l33 40H7Z" fill="#25855A" />
      <path d="M40 30l26 36H14Z" fill={GREEN} />
      <path d="M40 13l19 30H21Z" fill="#3BB078" />
      <path d="M21 43l5-8 6 5 8-4 8 4 6-5 5 8ZM14 66l5-7 8 4 13-3 13 3 8-4 5 7Z" fill={SNOW} opacity="0.92" />
      {BULBS.map(([x, y], i) => <circle key={`${x}-${y}`} className={`xmas-bulb xmas-bulb--${i % 4}`} cx={x} cy={y} r="2.700" />)}
      <path d="M40 2l3 7 7.500.600-5.700 5 1.800 7.400L40 18l-6.600 4 1.800-7.400-5.700-5L37 9Z" fill={GOLD} />
    </svg>
  );
}

export function Snowman() {
  return (
    <svg viewBox="0 0 56 84" aria-hidden="true">
      <path d="M12 44L2 34M44 44l10-9M5 37l-4 1M51 38l4 2" stroke="#9A6A3F" strokeWidth="2" strokeLinecap="round" />
      <circle cx="28" cy="64" r="19" fill="#DCEAE6" />
      <circle cx="28" cy="43" r="14" fill="#E6F1EE" />
      <circle cx="28" cy="24" r="10.500" fill={SNOW} />
      <path d="M18 32c6 4 14 4 20 0l1 5c-7 4-15 4-22 0Z" fill="#33EDD5" />
      <path d="M33 36l6 13-6 1-4-13Z" fill="#20C9B3" />
      <path d="M18 13h20v3H18ZM21 1h14v12H21Z" fill="#163B3A" />
      <path d="M21 9h14v4H21Z" fill={RED} />
      <g fill="#061B1C"><circle cx="24.500" cy="22" r="1.400" /><circle cx="32" cy="22" r="1.400" /><circle cx="26" cy="48" r="1.400" /><circle cx="26" cy="54" r="1.400" /></g>
      <path d="M28 25l10 2-10 1.600Z" fill="#E08A3E" />
    </svg>
  );
}

export function CandyCane() {
  const d = 'M8 62V17a9 9 0 0 1 18 0v4';
  return (
    <svg viewBox="0 0 34 64" aria-hidden="true">
      <path d={d} fill="none" stroke={SNOW} strokeWidth="7" strokeLinecap="round" />
      <path d={d} fill="none" stroke={RED} strokeWidth="7" strokeDasharray="6 7" />
    </svg>
  );
}

export function Gift({ color, ribbon }) {
  return (
    <svg viewBox="0 0 40 44" aria-hidden="true">
      <rect x="5" y="20" width="30" height="24" fill={color} />
      <rect x="17" y="20" width="6" height="24" fill={ribbon} />
      <g className="xmas-gift__lid">
        <path d="M20 12c-3-9-14-9-11-2 1 3 7 3 11 2Zm0 0c3-9 14-9 11-2-1 3-7 3-11 2Z" fill="none" stroke={ribbon} strokeWidth="3" />
        <rect x="3" y="12" width="34" height="9" fill={color} />
        <rect x="3" y="19" width="34" height="2" fill="#000" opacity="0.18" />
        <rect x="17" y="12" width="6" height="9" fill={ribbon} />
      </g>
    </svg>
  );
}

export function Ball() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#FFFFFF" stroke="#061B1C" strokeWidth="1.200" />
      <path d="M12 7.500l4.300 3.100-1.600 5H9.300l-1.600-5Z" fill="#061B1C" />
      <path d="M12 7.500V2M16.300 10.600l5.200-1.700M14.700 15.600l3.200 4.500M9.300 15.600l-3.200 4.500M7.700 10.600L2.500 8.900" stroke="#061B1C" strokeWidth="1.300" />
    </svg>
  );
}
