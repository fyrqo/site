/**
 * "How islands work": the server sends a complete page; only the islands receive code,
 * one after another, as they become visible. Loops every 6 s; static under reduced motion.
 */
export function IslandsDiagram() {
  return (
    <svg
      class="islands-diagram"
      viewBox="0 0 680 360"
      role="img"
      aria-labelledby="isl-title"
      aria-describedby="isl-desc"
    >
      <title id="isl-title">How islands work</title>
      <desc id="isl-desc">
        The server sends complete HTML. Only the two interactive islands download JavaScript, each
        when it scrolls into view. Headers, text and images stay static.
      </desc>

      {/* server */}
      <g class="isl-server">
        <rect x="16" y="112" width="132" height="136" rx="16" />
        <rect class="isl-rack" x="36" y="134" width="92" height="22" rx="6" />
        <rect class="isl-rack" x="36" y="166" width="92" height="22" rx="6" />
        <rect class="isl-rack" x="36" y="198" width="92" height="22" rx="6" />
        <circle class="isl-led" cx="116" cy="145" r="4" />
        <circle class="isl-led" cx="116" cy="177" r="4" style="--d:.4s" />
        <circle class="isl-led" cx="116" cy="209" r="4" style="--d:.8s" />
        <text x="82" y="276" class="isl-label">
          server / edge
        </text>
      </g>

      {/* HTML wave */}
      <path class="isl-html" d="M150 180 H 232" />
      <text x="191" y="168" class="isl-label isl-label-sm">
        HTML
      </text>

      {/* browser window */}
      <g class="isl-window">
        <rect x="236" y="24" width="428" height="312" rx="16" />
        <path d="M236 54 H664" class="isl-bar-line" />
        <circle cx="256" cy="39" r="5" class="isl-dot" />
        <circle cx="272" cy="39" r="5" class="isl-dot" />
        <circle cx="288" cy="39" r="5" class="isl-dot" />
        <rect x="320" y="32" width="200" height="14" rx="7" class="isl-url" />
      </g>

      {/* page blocks: static */}
      <g class="isl-static">
        <rect x="256" y="70" width="388" height="28" rx="8" />
        <rect x="256" y="112" width="220" height="14" rx="7" />
        <rect x="256" y="134" width="180" height="14" rx="7" />
        <rect x="256" y="156" width="200" height="14" rx="7" />
        <rect x="256" y="262" width="230" height="14" rx="7" />
        <rect x="256" y="284" width="190" height="14" rx="7" />
        <rect x="256" y="306" width="150" height="14" rx="7" />
      </g>

      {/* islands */}
      <g class="isl-island" style="--d:1.2s">
        <rect x="496" y="108" width="148" height="66" rx="12" />
        <text x="570" y="146" class="isl-island-t">
          Counter
        </text>
      </g>
      <g class="isl-island" style="--d:2.6s">
        <rect x="256" y="190" width="388" height="56" rx="12" />
        <text x="450" y="223" class="isl-island-t">
          Add to cart
        </text>
      </g>
      <g class="isl-island isl-island-static">
        <rect x="506" y="262" width="138" height="58" rx="12" />
        <text x="575" y="296" class="isl-island-t">
          Image (static)
        </text>
      </g>

      {/* JS packets */}
      <path
        class="isl-packet"
        d="M150 180 C 300 180 420 140 496 141"
        pathLength="100"
        style="--d:1.2s"
      />
      <path
        class="isl-packet"
        d="M150 180 C 200 186 228 218 256 218"
        pathLength="100"
        style="--d:2.6s"
      />
    </svg>
  )
}
