/** A folded page in flight. The flight path and wings animate only on entry or interaction. */
export function PaperSwift() {
  return (
    <svg className="paper-swift" aria-hidden="true" focusable="false" viewBox="0 0 300 150" fill="none">
      <path className="swift-trail" stroke="currentColor" strokeWidth="1.6" strokeDasharray="5 7" strokeLinecap="round"
        d="M5 119C49 63 119 72 107 108C99 134 53 120 73 90C96 55 152 106 198 75" />
      <g className="swift-flight">
        <g className="swift-far">
          <path d="M222 76 184 9 244 60Z" fill="#f48a4a" />
          <path d="M222 76 184 9 232 65Z" fill="#b43e1c" />
          <path d="M185 10 244 60 237 61Z" fill="#ffbd85" />
        </g>
        <path d="M173 72 227 67 211 82Z" fill="#ef7d38" />
        <path d="M175 103 222 70 232 77Z" fill="#ac3718" />
        <path d="M203 84 221 64 269 45 246 77Z" fill="#ffac64" />
        <path d="M203 84 269 45 242 81Z" fill="#d65721" />
        <path d="M242 81 269 45 259 68Z" fill="#922f18" />
        <path d="M252 57 269 45 296 48 266 54Z" fill="#f98b41" />
        <path d="M266 54 296 48 267 50Z" fill="#9b351a" />
        <g className="swift-near">
          <path d="M207 82 252 69 155 145Z" fill="#f36b2c" />
          <path d="M207 82 252 69 184 111Z" fill="#ffa15b" />
          <path d="M155 145 184 111 252 69Z" fill="#dc5020" />
          <path d="M184 111 252 69 211 97Z" fill="#ffbd85" />
        </g>
      </g>
    </svg>
  );
}
