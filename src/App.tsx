import "normalize.css"
import './App.css'
import Shop from "./components/cardShop"
import SessionControls from "./components/sessionControls"
import Seat from "./components/seat"
import Space from "./components/space"
import TraitSummonSync from "./components/traitSummonSync"
import TraitPanel from "./components/traitPanel"
import S19Controls from "./components/s19Controls"
import ChangeSeasonButton from "./components/changeSeasonButton"

function App() {

  return (
    <>
      <div className="flex flex-col items-center justify-center w-full min-h-screen pt-4 bg-neutral-300/55 text-black">
        <div className="w-[92vw] max-w-360 mb-3"><ChangeSeasonButton /></div>
        <S19Controls />
        <div className="w-full">
          <TraitSummonSync />
          <div className="battle-layout">
            <div className="battle-traits">
              <TraitPanel />
            </div>
            <div className="battle-board">
              <p className="text-xs mb-2 lg:hidden">棋盤可左右滑動</p>
              <div className="game-scroll"><div className="w-fit mx-auto"><Space /></div></div>
            </div>
            <div className="battle-session"><SessionControls /></div>
          </div>
          <p className="text-xs mb-2 lg:hidden">備戰席與商店可左右滑動</p>
          <div className="game-scroll"><div className="w-fit mx-auto"><Seat /><Shop /></div></div>
        </div>
      </div>
    </>
  )
}

export default App
