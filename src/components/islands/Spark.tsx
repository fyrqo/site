import { flame, rotateCw, zap } from '@prismora/icons'
import { useStore } from 'fyrqo/store'
import { sparkStore } from '../../stores/spark.ts'
import { Icon } from '../Icon.tsx'

/** Island 1 of the home demo: writes to the shared store. */
export function SparkButton() {
  const spark = useStore(sparkStore)
  return (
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
  )
}

/** Island 2: a different chunk, loaded separately, reading the same store. */
export function SparkMeter() {
  const spark = useStore(sparkStore)
  return (
    <div class="spark-meter" style={`--level:${spark.level.value}`}>
      <div class="spark-flame" aria-hidden="true">
        <Icon data={flame} />
      </div>
      <output class="spark-count" aria-live="polite">
        {spark.count.value}
      </output>
      <span class="pm-caption">
        {spark.count.value === 1 ? 'spark' : 'sparks'} · saved to localStorage
      </span>
      <div class="pm-meter" data-fill="gradient" aria-hidden="true">
        <div class="pm-meter-track">
          <div class="pm-meter-fill" style={`--pm-value:${spark.level.value * 100}`} />
        </div>
      </div>
    </div>
  )
}
