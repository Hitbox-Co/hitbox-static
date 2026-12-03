import { RewardDetail, RewardItem } from './reward'

/** What every item viewer (video, music, GIF, poster) gets from the item screen. */
export interface ItemViewProps {
    reward: RewardDetail
    item: RewardItem
    /** 0-based, in display order. */
    index: number
    total: number
    prev: RewardItem | null
    next: RewardItem | null
    /** Open another item of this reward IN PLACE of this screen, so Back returns to the list. */
    goTo: (item: RewardItem) => void
}
