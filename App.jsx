import { useState } from 'react';
import { useGame } from './hooks/useGame';
import { GameState, Suit, JollyMode } from './game/Engine'; /* Importiamo solo costanti statiche */
import './App.css';

const SuitIcon = ({ suit, color, width = "1em" }) => {
  switch (suit) {
    case Suit.DENARI:
      return (
        <svg viewBox="0 0 100 100" width={width} height={width} fill={color} style={{ verticalAlign: 'middle' }}>
          <circle cx="50" cy="50" r="45" stroke="#d35400" strokeWidth="3" fill="#f1c40f" />
          <circle cx="50" cy="50" r="30" stroke="#d35400" strokeWidth="2" fill="none" />
          <polygon points="50,25 55,45 75,50 55,55 50,75 45,55 25,50 45,45" fill="#e67e22" />
        </svg>
      );
    case Suit.COPPE:
      return (
        <svg viewBox="0 0 100 100" width={width} height={width} fill={color} style={{ verticalAlign: 'middle' }}>
          <path d="M25,20 Q50,0 75,20 L65,50 Q50,75 35,50 Z" fill="#e74c3c" stroke="#c0392b" strokeWidth="4" />
          <rect x="42" y="60" width="16" height="25" fill="#c0392b" />
          <path d="M25,85 L75,85 L75,95 L25,95 Z" fill="#e74c3c" stroke="#c0392b" strokeWidth="4" />
          <path d="M35,22 Q50,40 65,22 Z" fill="#c0392b" />
        </svg>
      );
    case Suit.SPADE:
      return (
        <svg viewBox="0 0 100 100" width={width} height={width} fill={color} style={{ verticalAlign: 'middle', transform: 'translate(10px, -10px) rotate(45deg)' }}>
          <path d="M45,10 Q50,0 55,10 L55,70 L45,70 Z" fill="#2980b9" />
          <rect x="30" y="70" width="40" height="8" fill="#f39c12" />
          <circle cx="50" cy="85" r="7" fill="#f39c12" />
        </svg>
      );
    case Suit.BASTONI:
      return (
        <svg viewBox="0 0 100 100" width={width} height={width} fill={color} style={{ verticalAlign: 'middle', transform: 'translate(10px, -10px) rotate(45deg)' }}>
          <rect x="42" y="10" width="16" height="80" rx="8" fill="#27ae60" stroke="#1e8449" strokeWidth="4" />
          <circle cx="50" cy="30" r="10" fill="#2ecc71" />
          <circle cx="50" cy="50" r="12" fill="#2ecc71" />
          <circle cx="50" cy="70" r="10" fill="#2ecc71" />
        </svg>
      );
    default: return null;
  }
};

function getSuitColor(suitInfo) {
  switch (suitInfo) {
    case Suit.DENARI: return '#f39c12';
    case Suit.COPPE: return '#c0392b';
    case Suit.SPADE: return '#2980b9';
    case Suit.BASTONI: return '#27ae60';
    default: return '#333';
  }
}

const renderPips = (value, suit, color, isJolly, jollyMode) => {
  if (isJolly) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '-10px' }}>
        <span style={{ fontSize: '3.5rem' }}>🦅</span>
        {jollyMode !== JollyMode.NONE && (
          <span className="jolly-badge">
            {jollyMode === JollyMode.MAX ? 'MAX' : 'MIN'}
          </span>
        )}
      </div>
    );
  }

  if (value === 1) {
    return <SuitIcon suit={suit} color={color} width="4.5rem" />;
  }
  if (value === 8) {
    return <div className="figure-display"><span className="fig-emoji">👩</span><SuitIcon suit={suit} color={color} width="1.8rem" /></div>;
  }
  if (value === 9) {
    return <div className="figure-display"><span className="fig-emoji">🏇</span><SuitIcon suit={suit} color={color} width="1.8rem" /></div>;
  }
  if (value === 10) {
    return <div className="figure-display"><span className="fig-emoji">🤴</span><SuitIcon suit={suit} color={color} width="1.8rem" /></div>;
  }

  return (
    <div className={`pips-grid pips-${value}`}>
      {Array.from({ length: value }).map((_, i) => (
        <SuitIcon key={i} suit={suit} color={color} width={value > 5 ? "1.2rem" : "1.6rem"} />
      ))}
    </div>
  );
};

function CardView({ card, hidden, onClick, interactive }) {
  if (hidden) {
    return (
      <div className={`card back playing-card-style ${interactive ? 'interactive' : ''}`} onClick={onClick}>
        <div className="back-inner"></div>
      </div>
    );
  }

  const { value, suit, isJolly, jollyMode } = card;
  const color = getSuitColor(suit);

  return (
    <div
      className={`card front playing-card-style ${interactive ? 'interactive' : ''} ${isJolly ? 'jolly' : ''}`}
      style={{ '--suit-color': color }}
      onClick={onClick}
    >
      <div className="card-inner-border">
        <div className="card-top">
          <span className="val">{value}</span>
          <span className="icon"><SuitIcon suit={suit} color={color} width="1.2rem" /></span>
        </div>
        <div className="card-center">
          {renderPips(value, suit, color, isJolly, jollyMode)}
        </div>
        <div className="card-bottom">
          <span className="val">{value}</span>
          <span className="icon"><SuitIcon suit={suit} color={color} width="1.2rem" /></span>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const { game, roomCode, lobbyError, socketId, createRoom, joinRoom, startGame, startNextRound, humanBid, humanPlayCard } = useGame();
  const [jollyPendingIdx, setJollyPendingIdx] = useState(null);

  const [nameInput, setNameInput] = useState("");
  const [codeInput, setCodeInput] = useState("");

  if (!roomCode || !game) {
    return (
      <div className="app-container start-screen">
        <div className="glass-panel text-center">
          <h1>ZANZO</h1>
          <h2>Lobby Multiplayer</h2>
          <div style={{ margin: '20px 0' }}>
            <input
              type="text"
              placeholder="Il tuo nome (es. Mago)"
              value={nameInput}
              onChange={e => setNameInput(e.target.value)}
              style={{ padding: '12px', fontSize: '1.1rem', borderRadius: '6px', border: '2px solid #8b5a2b', width: '80%', background: '#fdfbf7', textAlign: 'center' }}
            />
          </div>
          <div style={{ display: 'flex', gap: '20px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <div style={{ border: '2px dashed #8b5a2b', padding: '20px', borderRadius: '8px', background: 'rgba(0,0,0,0.1)' }}>
              <h3>Ospita una Partita</h3>
              <button className="primary-btn" onClick={() => createRoom(nameInput || "Giocatore")}>Crea Nuova Stanza</button>
            </div>
            <div style={{ border: '2px dashed #8b5a2b', padding: '20px', borderRadius: '8px', background: 'rgba(0,0,0,0.1)' }}>
              <h3>Unisciti a Partita</h3>
              <input
                type="text"
                placeholder="Codice Stanza"
                maxLength={4}
                value={codeInput}
                onChange={e => setCodeInput(e.target.value.toUpperCase())}
                style={{ padding: '10px', fontSize: '1.2rem', fontWeight: 'bold', borderRadius: '6px', border: '2px solid #8b5a2b', width: '150px', display: 'block', margin: '0 auto 10px', textAlign: 'center', letterSpacing: '3px' }}
              />
              <button className="primary-btn" style={{ marginTop: 0 }} onClick={() => joinRoom(codeInput, nameInput || "Ospite")}>Entra</button>
              {lobbyError && <p style={{ color: '#e74c3c', marginTop: '10px', fontSize: '0.9rem', fontWeight: 'bold' }}>{lobbyError}</p>}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Pre-partita della stanza
  if (game.state === GameState.INIT) {
    return (
      <div className="app-container start-screen">
        <div className="glass-panel text-center">
          <h2>Stanza Creata!</h2>
          <h1 style={{ letterSpacing: '5px' }}>{roomCode}</h1>
          <p>Condividi il codice con i tuoi amici. Giocatori connessi: {game.players.length}/4</p>
          <ul style={{ textAlign: 'left', margin: '20px auto', display: 'table', fontSize: '1.2rem', color: '#f4d03f', listStyle: 'none' }}>
            {game.players.map(p => <li key={p.id}>👤 {p.name} {p.id === game.players[0].id && <span style={{ color: 'green' }}>(Taverniere)</span>}</li>)}
          </ul>
          {game.players[0].id === socketId ? (
            <button className="primary-btn" onClick={startGame}>Inizia Ora (Aggiunge Bot per i posti liberi)</button>
          ) : (
            <p>In attesa che l'Host avvii la partita...</p>
          )}
        </div>
      </div>
    );
  }

  const activePlayers = game.players.filter(p => p.lives > 0);
  const myPlayer = game.players.find(p => p.id === socketId);
  const isHumanTurn = game.currentPlayerTurnIdx !== -1 && activePlayers[game.currentPlayerTurnIdx]?.id === socketId;
  const isBlindRound = game.isBlindRound;

  if (game.state === GameState.GAME_OVER) {
    const winner = activePlayers[0];
    return (
      <div className="app-container start-screen">
        <div className="glass-panel text-center">
          <h1>🏆 VITTORIA!</h1>
          <h2>{winner ? `${winner.name} ha dominato la taverna!` : 'Tutti eliminati! Nessun superstite.'}</h2>
        </div>
      </div>
    );
  }

  // Bidding Component
  const renderBidding = () => {
    if (game.state !== GameState.BIDDING) return null;
    if (!isHumanTurn) {
      return (
        <div className="bidding-overlay">
          <div className="glass-panel text-center">
            <h2>Fase Dichiarazione</h2>
            <p>E' il turno di <strong>{activePlayers[game.currentPlayerTurnIdx]?.name}</strong>...</p>
          </div>
        </div>
      );
    }

    const maxCards = game.dealAmount;
    const buttons = [];
    const sumExistingBids = activePlayers.filter(p => p.id !== socketId && p.currentBid !== null).reduce((s, p) => s + p.currentBid, 0);
    const isLastToBid = game.bidsPlaced === activePlayers.length - 1;

    for (let i = 0; i <= maxCards; i++) {
      // Validation logica inline per UI
      const isInvalid = isLastToBid && ((sumExistingBids + i) === maxCards);
      buttons.push(
        <button
          key={i}
          className="bid-btn"
          disabled={isInvalid}
          style={{ opacity: isInvalid ? 0.3 : 1, cursor: isInvalid ? 'not-allowed' : 'pointer' }}
          onClick={() => {
            humanBid(i);
          }}
        >
          {i}
        </button>
      );
    }

    return (
      <div className="bidding-overlay">
        <div className="glass-panel text-center">
          <h2>Fase Dichiarazione</h2>
          <p>Quante prese vinci su {maxCards}?</p>
          {isLastToBid && (
            <p style={{ color: '#c0392b', fontSize: '0.9rem', fontWeight: 'bold', marginTop: '-10px' }}>
              ⚠️ Sei l'ultimo: la somma totale con gli avversari ({sumExistingBids}) non può fare {maxCards}!
            </p>
          )}
          <div className="bid-actions">
            {buttons}
          </div>
        </div>
      </div>
    );
  };

  const renderTable = () => {
    return (
      <div className="board">
        {activePlayers.map(p => {
          const playedCard = game.currentTrickCards[p.id];
          // Distribute active players locally to mock positions 1, 2, 3, 4 based on their sequence index relative to 'me'
          let cssPos = 'p';
          // Trova indice relativo a Me per mettermi in basso (p1).
          const myIdx = activePlayers.findIndex(x => x.id === socketId);
          const pIdx = activePlayers.findIndex(x => x.id === p.id);

          let relativeIdx = (pIdx - myIdx + activePlayers.length) % activePlayers.length;
          // relativeIdx: 0 = me (bottom), 1 = left, 2 = top, 3 = right
          if (relativeIdx === 0) cssPos = 'p1';
          if (relativeIdx === 1) cssPos = 'p2';
          if (relativeIdx === 2) cssPos = 'p3';
          if (relativeIdx === 3) cssPos = 'p4';

          return (
            <div key={p.id} className={`player-board-slot p-${cssPos}`}>
              <div className="player-info">
                <span className="p-name">{p.name} {game.currentPlayerTurnIdx !== -1 && activePlayers[game.currentPlayerTurnIdx]?.id === p.id && "⏳"}</span>
                <span className="p-lives">{"❤️".repeat(p.lives)}</span>
                {game.state === GameState.BIDDING ? (
                  <span className="p-bid">Dichiarato: {p.currentBid !== null ? p.currentBid : '?'}</span>
                ) : (
                  <span className="p-bid">Prese: {p.tricksWon}/{p.currentBid}</span>
                )}
              </div>

              {playedCard && (
                <div className="played-card-slot">
                  <CardView card={playedCard} hidden={false} />
                </div>
              )}

              {/* Blind Round Reveal per gli OPPONENTI */}
              {isBlindRound && p.id !== socketId && !playedCard && (game.state === GameState.PLAYING || game.state === GameState.BIDDING) && p.hand.length > 0 && (
                <div className="blind-reveal-slot">
                  <span className="reveal-label">Svelata:</span>
                  <CardView card={p.hand[0]} hidden={false} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="app-container">
      {jollyPendingIdx !== null && (
        <div className="bidding-overlay" style={{ zIndex: 500 }}>
          <div className="glass-panel text-center">
            <h2 style={{ marginBottom: '10px' }}>Scegli il potere dell'Asso! 🦅</h2>
            <p>L'Asso di Denari è un Jolly.</p>
            <div className="bid-actions">
              <button className="primary-btn" style={{ background: '#f39c12' }} onClick={() => { humanPlayCard(jollyPendingIdx, JollyMode.MAX); setJollyPendingIdx(null); }}>MAX (Vince Sempre)</button>
              <button className="primary-btn" style={{ background: '#c0392b' }} onClick={() => { humanPlayCard(jollyPendingIdx, JollyMode.MIN); setJollyPendingIdx(null); }}>MIN (Perde Sempre)</button>
            </div>
          </div>
        </div>
      )}

      {renderBidding()}

      {game.state === GameState.SCORING && (
        <div className="bidding-overlay">
          <div className="glass-panel text-center">
            <h2>Fine Round {game.roundIdx + 1}</h2>
            <button className="primary-btn" onClick={startNextRound}>Prossimo Round</button>
            {!isHumanTurn && game.players[0].id !== socketId && <p>L'Host sta avviando il nuovo round...</p>}
          </div>
        </div>
      )}

      <div className="game-area">
        {renderTable()}
      </div>

      <div className="player-hand-container">
        <div className="player-hand">
          {myPlayer && myPlayer.hand.map((card, idx) => {
            return (
              <CardView
                key={idx}
                card={card}
                hidden={card.hidden}
                interactive={isHumanTurn && game.state === GameState.PLAYING && jollyPendingIdx === null}
                onClick={() => {
                  if (jollyPendingIdx !== null) return;
                  if (isHumanTurn && game.state === GameState.PLAYING) {
                    if (card.isJolly) {
                      setJollyPendingIdx(idx);
                    } else if (card.hidden) {
                      humanPlayCard(idx);
                    } else {
                      humanPlayCard(idx);
                    }
                  }
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
