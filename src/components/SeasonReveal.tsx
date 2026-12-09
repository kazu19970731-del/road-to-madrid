import { RevealDialog } from './RevealDialog.tsx'
import { SpinCard } from './SpinCard.tsx'
import { SpinRatings } from './SpinRatings.tsx'
import { StageArt } from './EventVisual.tsx'
import { STAGE_BACKGROUNDS } from '../presentation/art.ts'
import { motionTime, type MotionMode } from '../presentation/motion.ts'
import { REVEAL_TIMINGS, revealStyle } from '../presentation/spin.ts'
import type { Season, SpinCard as Card } from '../types/game.ts'

export function SeasonReveal({ card, season, mode, newUnlocks, onFinish }: {
  card: Card; season: Season; mode: MotionMode; newUnlocks: readonly string[]; onFinish: () => void
}) {
  const duration = motionTime(REVEAL_TIMINGS[card.rarity], mode)
  const tone = revealStyle(card, season).tone
  return <RevealDialog duration={duration} label="シーズン結果" kind="season" onFinish={onFinish}>
    <div className="walkout-scene" aria-hidden="true">
      {(tone === 'standard' && card.rarity === 'UR') &&
        <StageArt path={STAGE_BACKGROUNDS.stadium} className="art-image walkout-background" />}
    </div>
    <div className="rare-season-result" data-rarity={card.rarity} data-tone={tone}>
      <SpinCard card={card} season={season} newUnlocks={newUnlocks} cinematic />
      {season.spin && <SpinRatings now={season.spin.after} spin={season.spin} animate={false} />}
    </div>
  </RevealDialog>
}
