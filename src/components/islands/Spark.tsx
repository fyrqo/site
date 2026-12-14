import { arrowUpRight, flame, rotateCw, zap } from '@prismora/icons'
import { useStore } from 'fyrqo/store'
import { sparkStore } from '../../stores/spark.ts'
import { Icon } from '../Icon.tsx'

/*
 * The two islands of the home demo share one shape, two rows of the demo's grid (`.spark-rows`): the control, then a
 * line under it. The page puts a badge above each and the store between them, so the three columns line up.
 */

/** Island 1 of the home demo: writes to the shared store. */
export function SparkButton() {
  const spark = useStore(sparkStore)
  return (
    <div class="spark-rows">
      <div class="pm-cluster pm-justify-center pm-gap-3">
        <button
          type="button"
          class="pm-button"
          data-variant="solid"
          data-size="lg"
          onClick={spark.ignite}
        >
          <Icon data={zap} /> Ignite
        </button>
        <button type="button" class="pm-button" data-variant="ghost" onClick={spark.reset}>
          <Icon data={rotateCw} /> Reset
        </button>
      </div>
      <a
        class="pm-button"
        data-variant="link"
        data-size="sm"
        href="/#demo"
        target="_blank"
        rel="noopener"
      >
        Open a second tab <Icon data={arrowUpRight} />
      </a>
    </div>
  )
}

/** Island 2: a different chunk, loaded separately, reading the same store. */
export function SparkMeter() {
  const spark = useStore(sparkStore)
  return (
    <div class="spark-rows">
      <div class="pm-cluster pm-justify-center pm-gap-3">
        <span class="isl-flame" aria-hidden="true" style={`--level:${spark.level.value}`}>
          <Icon data={flame} />
        </span>
        <span class="pm-stack pm-gap-1">
          {/* data-beat flips with every change: the demo's wire pulses on it (art.css), with no script of its own. */}
          <output
            class="pm-heading pm-text-5xl pm-tabular"
            aria-live="polite"
            data-beat={spark.count.value % 2}
          >
            {spark.count.value}
          </output>
          <span class="pm-caption">{spark.count.value === 1 ? 'spark' : 'sparks'}</span>
        </span>
      </div>
      <div class="pm-meter" data-fill="gradient" aria-hidden="true">
        <div class="pm-meter-track">
          <div class="pm-meter-fill" style={`--pm-value:${spark.level.value * 100}`} />
        </div>
      </div>
    </div>
  )
}
