"use client";

import { PaperSwift } from "./PaperSwift";
import "./studio-sky.css";

export function StudioSky() {
  return (
    <span className="studio-sky" aria-hidden="true">
      <svg viewBox="0 0 540 292" preserveAspectRatio="xMidYMax slice" fill="none">
        <circle cx="335" cy="130" r="92" className="sky-sun" />
        <g fill="#fff" opacity=".55">
          <path d="M47 118l62-9 35-18 80 27zM356 98l73-27 88 27zM180 147l35-13 66 13z"/>
        </g>
        <g className="sky-far">
          <path fill="#a5baff" d="M-20 255 135 133l55 46 106-62 92 68 92-82 84 61v150H-20Z"/>
          <path fill="#758ee0" d="M135 133l-32 99 87-53zm161-16-22 97 114-29zm184-14-37 137 121-76z"/>
          <path fill="#e8eeff" d="M98 162l37-29 27 23-21-7-13 10 1-10zm145-14 53-31 43 32-34-13-16 17-4-15zm185 1 52-46 34 25-34-10-10 16-8-5z"/>
        </g>
        <g className="sky-near">
          <path fill="#4b62c7" d="M-30 162 152 237l83-42 104 44 138-60 94 34v96H-30Z"/>
          <path fill="#3549a6" d="M-30 191 152 237 40 284zm265 4-38 86 142-42zm242-16-39 95 133-61z"/>
          <path fill="#203278" d="M-20 230 153 264l101-6 90 24 220-77v110H-20Z"/>
          <path fill="#152451" d="M-20 255 161 277l114 21 289-41v55H-20Z"/>
        </g>
      </svg>
      <PaperSwift />
    </span>
  );
}
