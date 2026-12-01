export function shopPinUrl(active: boolean) {
    const fill   = active ? "#111827" : "#e2542d";
    const shadow = active ? "rgba(17,24,39,0.22)" : "rgba(226,84,45,0.20)";

    const svg = encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" width="38" height="52" viewBox="0 0 38 52">
        <ellipse cx="19" cy="50" rx="8" ry="2.5" fill="${shadow}" />
        <path d="M19 1C9.06 1 1 9.06 1 19c0 14.5 18 31 18 31S37 33.5 37 19C37 9.06 28.94 1 19 1z"
              fill="${fill}" stroke="white" stroke-width="1.5"/>
        <circle cx="19" cy="19" r="8.5" fill="white" opacity="0.95"/>
        <g transform="translate(12,12) scale(0.875)" fill="${fill}" stroke="none">
          <circle cx="6.5" cy="3.5" r="1.4"/>
          <circle cx="4"   cy="5.5" r="1.2"/>
          <rect x="3" y="7" width="4.5" height="4" rx="1.2"/>
          <circle cx="11.5" cy="2"   r="1.4"/>
          <circle cx="13.5" cy="4.2" r="1.2"/>
          <rect x="10" y="6" width="4.5" height="4" rx="1.2"/>
        </g>
      </svg>`);

    return `data:image/svg+xml,${svg}`;
}
