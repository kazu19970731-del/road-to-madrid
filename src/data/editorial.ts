import type { Rarity } from '../types/game.ts'

export const TALENT_COPY: Record<Rarity, string> = {
  N: 'ここから、誰も予想しなかったキャリアへ。',
  R: '出場機会をつかみ、得意なプレーを磨こう。',
  SR: '伸びしろは十分。最初のクラブで何を磨く？',
  SSR: '期待を集める才能。ピッチで応える日が来る。',
  UR: '世代を代表する素材。その先は、あなたの選択で決まる。',
}

export const CHOICE_COPY = {
  elite: { promise: '名門の練習環境とスカウトへの露出。', risk: '争いが激しく、実戦を積むのに時間がかかる。' },
  local: { promise: '慣れた環境で、実戦を重ねやすい。', risk: '海外の目に留まるには、試合で評価を積み上げたい。' },
  abroad: { promise: '欧州の育成クラブとつながる進路。', risk: '環境が変わり、地元ほど出場機会を見込めない。' },
  stay: { promise: '築いた信頼を引き継ぎ、慣れた環境で出場を狙える。', risk: '評価を一段上げるには、ここで成績を残す必要がある。' },
  madrid: { promise: '最大の目標へ。タイトルとクラブの歴史に挑める。', risk: '定位置争いは厳しく、控えに回ることもある。' },
  salary: { promise: 'キャリアの収入を大きく伸ばす契約。', risk: '欧州大会への出場資格がなく、タイトルへの道は変わる。' },
  develop: { promise: '強みを磨きながら、次のステップを狙う。', risk: 'トップクラブほど名声が高くなく、広い評価を得るには実績が必要。' },
  minutes: { promise: 'より多くの実戦で貢献し、評価を積み上げる。', risk: '移籍直後の適応や成績次第で、出場機会は変わる。' },
  contender: { promise: '高いレベルの試合に加わり、クラブでの評価を高める。', risk: '加入直後の適応と、既存選手との競争が待っている。' },
} as const

export const EDITORIAL_LABELS = {
  flash: 'SNS速報',
  article: '特集記事',
}
