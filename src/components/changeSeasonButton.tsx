import { useShopStore } from "../store/shopStore"
import { SeasonKey } from "../types/shopStoreTypes"

const ChangeSeasonButton = () => {
  const { season, setSeason } = useShopStore()

  return (
    <select aria-label="賽季" value={season} className="h-fit p-1 pr-2 bg-reroll-bg text-white rounded" name="season" onChange={(event) => {
      const value = event.target.value
      if (value) setSeason(value as SeasonKey)
    }}>
      <option value="set19">Set 19 · PBE</option>
      <option value="set17">Set 17</option>
      <option value="set14">Set 14</option>
      <option value="set13">Set 13</option>
    </select>
  )
}

export default ChangeSeasonButton
