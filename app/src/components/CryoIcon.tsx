// A Cryo, small: a flame kept in a block of ice (the big one is Cryo.tsx). The phone's lock screen
// draws the same shapes from .github/android/res/drawable/ic_cryo.xml.
export const CryoIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6.6 3h12.2a2.2 2.2 0 0 1 1.7 3.6L18 9H3z" fill="#E3F6FF" />
    <path d="M18 9l2.7-2.8c.2.4.3.8.3 1.3v9.300c0 .6-.2 1.200-.7 1.700L17 21.500z" fill="#2E9FE6" />
    <path d="M5.200 7h10.600a2.200 2.200 0 0 1 2.200 2.200v10.600a2.200 2.200 0 0 1-2.200 2.200H5.200A2.200 2.200 0 0 1 3 19.800V9.200A2.200 2.200 0 0 1 5.200 7z" fill="#8AD8FD" />
    <path d="M10.700 9.200c.5 2 3.500 3.300 3.500 6.500a3.700 3.700 0 0 1-7.400 0c0-1.700.9-2.600 1.600-3.700.4.700.8 1 1.200 1.200.5-1.300.4-2.700 1.100-4z" fill="#FF8C42" />
    <path d="M10.600 14.300c.2 1 1.500 1.500 1.500 2.900a1.600 1.600 0 0 1-3.200 0c0-1.300 1.400-1.700 1.700-2.900z" fill="#FFD54A" />
    <path d="M5.300 12.200V10.200c0-.5.400-.9.900-.9h1.500" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);
