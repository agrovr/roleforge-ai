import { PaperSwift } from "./PaperSwift";

type Scene = "help" | "status" | "terms" | "privacy" | "updates";

export function PaperScene({ scene }: { scene: Scene }) {
  return (
    <div aria-hidden="true" className={`paper-scene scene-${scene}`}>
      <svg viewBox="0 0 420 245" fill="none">
        <circle cx="220" cy="119" r="100" fill="var(--halo)" />
        <path d="M53 106h60l-23-13-11 6-8-2zm240-30h91l-36-14-13 5-12-3z" fill="#fff" opacity=".65"/>
        <ellipse cx="210" cy="214" rx="156" ry="10" fill="#132359" opacity=".11"/>
        {scene === "help" ? (
          <g className="book-fold">
            <path fill="#293a84" d="m35 107 175 20 175-20-26 101-132 3-17 7-19-7-128-3z"/>
            <path fill="#637dda" d="m35 107 175 20 175-20-30 92-145 12-145-12z"/>
            <path fill="#abbcfb" d="m50 109 160 12 160-12-19 84-141 18-140-18z"/>
            <path fill="#fffaf0" d="M210 124Q163 88 57 95l22 91q100-8 131 23z"/>
            <path fill="#fff" d="M210 124q47-36 153-29l-22 91q-100-8-131 23z"/>
            <path fill="#e0e5fa" d="M210 124l-18-11 18 96 15-95z"/>
            <path stroke="#a9b7dc" strokeWidth="4" strokeLinecap="round" d="M89 119q46-2 79 9m-75 5q47 0 78 10m-74 4q43 0 76 10m76-23q28-12 81-14m-83 29q31-12 80-14m-83 30q27-10 58-13"/>
            <path fill="#dd612d" d="M280 99q14-4 26-4l-16 116-11-14-13 9z"/>
          </g>
        ) : scene === "updates" ? (
          <g transform="rotate(-8 200 128)">
            <path fill="#293e88" d="M64 108h105l24 21h116v74H64z"/>
            <path fill="#97adeb" d="m99 90 181-14 8 112-181 14z"/>
            <path fill="#fffbef" d="M104 71h155l27 26v98H104z"/>
            <path fill="#c6d3fd" d="M259 71v26h27z"/>
            <path stroke="#9eaed8" strokeWidth="5" d="M125 95h70m-70 17h130"/>
            <path fill="#4966c5" d="m64 203 24-78h237l-16 78z"/>
            <path fill="#6986e4" d="m64 203 24-78h237z"/>
          </g>
        ) : scene === "status" ? (
          <g>
            <path fill="#839ced" d="m24 206 91-70 76 49 112-65 92 86z"/>
            <path fill="#4b63bc" d="m115 136-14 70h126zm188-16-20 86h112z"/>
            <path fill="#edf1ff" d="m84 160 31-24 31 20-27-7-8 10-5-6zm178-16 41-24 31 29-35-13-9 9-4-7z"/>
            <path fill="#192d79" d="m38 212 133-47 64 24 84-17 65 40z"/>
            <path fill="#e1e8ff" d="M166 199l36-87 43 87z"/>
            <path fill="#5064ba" d="m205 120 40 79h-28z"/>
            <g className="signal-dish">
              <path fill="#6882e1" d="M130 65q-7 112 131 59z"/>
              <ellipse cx="195" cy="94" rx="73" ry="20" transform="rotate(24 195 94)" fill="#fff"/>
              <path d="m162 84 59-46 13 74" stroke="#6e7dc6" strokeWidth="4"/>
              <circle cx="221" cy="38" r="9" fill="#d95a29"/>
              <path className="broadcast" d="M239 30q12 6 13 17m-9-30q20 7 24 28" stroke="#ef8854" strokeWidth="5" strokeLinecap="round"/>
            </g>
          </g>
        ) : (
          <g transform="rotate(-9 210 119)">
            <rect x="103" y="52" width="189" height="152" rx="6" fill="#344c9b"/>
            <rect x="121" y="43" width="184" height="162" rx="5" fill="#879ce0"/>
            <path fill="#fffaf3" d="M143 30h141l34 35v139H143z"/>
            <path fill="#cad4f7" d="M284 30v35h34z"/>
            <path d="M167 70h71m-71 22h120m-120 16h97m-97 16h115m-115 16h80" stroke="#98acd9" strokeWidth="5"/>
            {scene === "privacy" ? (
              <g>
                <rect x="246" y="146" width="78" height="65" rx="10" fill="#3751b7"/>
                <path d="M264 148v-18a21 21 0 0 1 42 0v18" stroke="#243779" strokeWidth="10"/>
                <circle cx="285" cy="174" r="8" fill="#fff0d4"/>
                <path stroke="#fff0d4" strokeWidth="6" d="M285 174v17"/>
              </g>
            ) : (
              <g>
                <path stroke="#425398" strokeWidth="3" d="M167 179q56-38 24-8t20-3q-14 14 44 4"/>
                <path fill="#dc632f" d="m258 177 87-89 15 14-89 86-20 6z"/>
                <path fill="#ffc188" d="m258 177 87-89 7 7-87 88z"/>
                <path fill="#212e61" d="m251 194 4-11 7 7z"/>
              </g>
            )}
          </g>
        )}
      </svg>
      {(scene === "help" || scene === "updates") && <PaperSwift />}
    </div>
  );
}
