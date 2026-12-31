import type { SVGProps } from "react";

export function CatMascotLogo({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Warm rounded badge */}
      <rect width="48" height="48" rx="14" fill="#FFE4D3" />
      {/* Left orange ear & right calico-brown ear */}
      <path
        d="M10.2 21.5L12.8 10.6C13.1 9.2 14.8 8.8 15.8 9.8L21.2 15.4H26.8L32.2 9.8C33.2 8.8 34.9 9.2 35.2 10.6L37.8 21.5"
        fill="#F4A261"
      />
      <path d="M32.9 10.2L35.2 10.6L37.8 21.5L31.4 17.6Z" fill="#C68B64" />
      <path d="M14 18.4L15.5 12.7L19.6 16.9Z" fill="#F8D7DA" />
      <path d="M32.5 16.9L28.4 16.9L32.2 12.7Z" fill="#F8D7DA" />
      {/* Orange head with white calico blaze and muzzle */}
      <ellipse
        cx="24"
        cy="27.6"
        rx="14"
        ry="11.6"
        fill="#F4A261"
        stroke="#EED8C6"
        strokeWidth="1"
      />
      {/* Calico brown temple patch */}
      <path
        d="M27.6 17.1C31 16 34.4 18 35.8 21.4C34.4 23.7 31.6 24.7 29.2 23.7C28.3 21.6 27.7 19.4 27.6 17.1Z"
        fill="#C68B64"
      />
      {/* White blaze */}
      <path
        d="M22.1 15.5C23.6 14.9 24.9 15.1 25.8 16.2C24.8 18.5 24.7 20.5 25.4 22.8C24.3 23.5 23 23.5 22 22.8C22.5 20.5 22.2 18.2 22.1 15.5Z"
        fill="#FFFDF9"
      />
      {/* Cozy white muzzle */}
      <ellipse cx="24" cy="31" rx="8.4" ry="6" fill="#FFFDF9" />
      {/* Rosy cheeks */}
      <ellipse cx="15.4" cy="30.6" rx="2.2" ry="1.3" fill="#F8D7DA" opacity="0.8" />
      <ellipse cx="32.6" cy="30.6" rx="2.2" ry="1.3" fill="#F8D7DA" opacity="0.8" />
      {/* Eyes */}
      <circle cx="18.4" cy="25.4" r="2" fill="#39312D" />
      <circle cx="29.6" cy="25.4" r="2" fill="#39312D" />
      <circle cx="19" cy="24.8" r="0.65" fill="#FFFDF9" />
      <circle cx="30.2" cy="24.8" r="0.65" fill="#FFFDF9" />
      {/* Tiny nose & smile */}
      <path d="M22.7 28.8H25.3L24 30.3L22.7 28.8Z" fill="#C97A6A" />
      <path
        d="M21.5 31.3C22.2 32.3 23.3 32.3 24 31.2C24.7 32.3 25.8 32.3 26.5 31.3"
        stroke="#39312D"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Subtle whiskers */}
      <path
        d="M10.8 27.5H14.4M11.3 30.5H14.7M33.6 27.5H37M33.3 30.5H36.5"
        stroke="#8D6E63"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PawPrintIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <ellipse cx="6.5" cy="9.5" rx="1.8" ry="2.4" transform="rotate(-15 6.5 9.5)" />
      <ellipse cx="10.3" cy="6.6" rx="1.7" ry="2.3" transform="rotate(-5 10.3 6.6)" />
      <ellipse cx="14.4" cy="6.8" rx="1.7" ry="2.3" transform="rotate(8 14.4 6.8)" />
      <ellipse cx="17.8" cy="10" rx="1.8" ry="2.4" transform="rotate(18 17.8 10)" />
      <path d="M12 11.2C8.9 11.2 6.8 13.7 6.8 16.2C6.8 18.2 8.3 19.3 10 19.1C10.8 19 11.4 18.7 12 18.7C12.6 18.7 13.2 19 14 19.1C15.7 19.3 17.2 18.2 17.2 16.2C17.2 13.7 15.1 11.2 12 11.2Z" />
    </svg>
  );
}

export function SleepingCatAccent({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 80 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Soft cushion */}
      <ellipse cx="41" cy="42.5" rx="30" ry="3.5" fill="#FFDCC8" />
      {/* Curled white body with calico patches */}
      <ellipse
        cx="42"
        cy="31"
        rx="22"
        ry="12"
        fill="#FFFDF9"
        stroke="#E8D2C1"
        strokeWidth="1.2"
      />
      <path
        d="M39 19.3C47.5 18.8 55.2 22.5 58.5 29C53.8 26.7 48.7 26.4 43.7 28.2C41.4 25.8 40 22.8 39 19.3Z"
        fill="#F4A261"
      />
      <path
        d="M27 22.8C29.2 20.5 32 19.3 35 19.3C35.2 21.6 34.5 23.6 33.2 25.2C31 24.2 28.9 23.4 27 22.8Z"
        fill="#C68B64"
      />
      {/* Orange tail with a white tip */}
      <path
        d="M61 33C69 33 73 27 69 22C66 19 62 21 63 25"
        stroke="#F4A261"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M69 22C67.7 20.6 65.8 20.1 64.1 20.7"
        stroke="#FFFDF9"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Head */}
      <circle
        cx="24"
        cy="27"
        r="10.5"
        fill="#FFFDF9"
        stroke="#E8D2C1"
        strokeWidth="1.2"
      />
      {/* Ears */}
      <path d="M16 20L17 12.5L22.5 17.5Z" fill="#F4A261" />
      <path d="M25.5 17.5L31 12.5L32 20Z" fill="#C68B64" />
      <path d="M17.2 18.8L17.9 14.5L21 17.5Z" fill="#F8D7DA" />
      <path d="M27 17.5L30.1 14.5L30.8 18.8Z" fill="#F8D7DA" />
      {/* Orange patch on forehead */}
      <path
        d="M20 18.5C22 17.2 24.4 17 26.2 17.8C24.8 19.5 24.2 21.5 24.3 23.5C22.4 22.9 20.8 21.8 19.5 20.4C19.4 19.7 19.6 19.1 20 18.5Z"
        fill="#F4A261"
      />
      {/* Closed peaceful eyes */}
      <path
        d="M19.5 27.5C20.3 28.5 21.7 28.5 22.5 27.5M25.5 27.5C26.3 28.5 27.7 28.5 28.5 27.5"
        stroke="#39312D"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Tiny nose */}
      <circle cx="24" cy="30" r="1.1" fill="#C97A6A" />
    </svg>
  );
}
