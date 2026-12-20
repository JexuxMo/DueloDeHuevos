import { useEffect, useMemo, useState } from 'react';
import { Check, CircleHelp, LibraryBig, Sparkles } from 'lucide-react';
import CardFace from './CardFace';
import { getCategoryLabel } from '../utils/cardCategory';
import { parseCardsPayload } from '../types/card';

const INITIAL_HAND_SIZE = 5;
const MINIMUM_DECK_SIZE = 30;
const DECK_STORAGE_PREFIX = 'dueloDeHuevos:decks:';

const createEmptyField = () => ({
  fuerte: null,
  debil: null,
  combate: Array(6).fill(null),
  trampa: Array(3).fill(null),
  hechizo: Array(3).fill(null),
});

const shuffle = (cards) => {
  const shuffled = [...cards];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }
  return shuffled;
};

const getSavedDecks = (cards) => {
  const bySerial = new Map(cards.map((card) => [card.serial, card]));
  const savedDecks = [];

  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key?.startsWith(DECK_STORAGE_PREFIX)) continue;
      const stored = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(stored)) continue;

      stored.forEach((deck) => {
        const deckCards = Array.isArray(deck.mainCards)
          ? deck.mainCards.map((card) => bySerial.get(card.serial)).filter(Boolean)
          : [];
        savedDecks.push({
          id: `saved-${key}-${deck.id}`,
          name: deck.name || 'Mazo sin nombre',
          cards: deckCards,
          source: 'Constructor de mazos',
          isValid: deckCards.length >= MINIMUM_DECK_SIZE,
        });
      });
    }
  } catch {
    // La pantalla de selección mostrará que no hay mazos disponibles.
  }
  return savedDecks;
};

const getPlacement = (card) => {
  const areas = {
    huevo_de_combate: { area: 'combate', label: 'Huevos de combate' },
    trampa: { area: 'trampa', label: 'Trampas' },
    hechizo: { area: 'hechizo', label: 'Hechizos' },
    encantamiento_fuerte: { area: 'fuerte', label: 'Encantamiento fuerte' },
    encantamiento_debil: { area: 'debil', label: 'Encantamiento débil' },
  };
  return areas[card.categoria] || null;
};

const isCombatEgg = (card) => card?.categoria === 'huevo_de_combate';

const addGameIds = (cards, playerNumber) =>
  cards.map((card, index) => ({ ...card, gameId: `${playerNumber}-${card.serial}-${index}-${Date.now()}` }));

const createPlayer = (deck, playerNumber) => {
  const library = shuffle(addGameIds(deck.cards, playerNumber));
  return {
    name: `Jugador ${playerNumber}`,
    deckName: deck.name,
    library: library.slice(INITIAL_HAND_SIZE),
    hand: library.slice(0, INITIAL_HAND_SIZE),
    discard: [],
    field: createEmptyField(),
  };
};

function CardSlot({ card, label, color, onCardClick, onEmptyClick, isValidTarget }) {
  return (
    <div className={`relative size-[clamp(48px,8vmin,104px)] overflow-hidden rounded-md border-2 ${color} ${isValidTarget ? 'ring-2 ring-yellow-300 ring-offset-1 ring-offset-slate-900' : ''} bg-slate-950/50 shadow-inner`} title={label}>
      {card ? (
        <button
          type="button"
          onClick={() => onCardClick(card)}
          className="h-full w-full transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-yellow-300"
          aria-label={`Ver ${card.nombre}`}
        >
          <span className={`absolute left-1/2 top-1/2 w-[63%] -translate-x-1/2 -translate-y-1/2 transition-transform duration-200 ${card.rotated ? '-rotate-90' : ''}`}>
            {card.faceDown ? (
              <span className="flex aspect-[816/1287] w-full flex-col items-center justify-center rounded bg-gradient-to-br from-amber-700 to-amber-950 px-1 text-center text-[9px] font-black text-amber-100 sm:text-[10px]">🥚<span className="mt-1">Boca abajo</span></span>
            ) : <CardFace card={card} className="w-full" />}
          </span>
        </button>
      ) : onEmptyClick ? (
        <button type="button" onClick={onEmptyClick} className="absolute inset-0 flex items-center justify-center px-1 text-center text-[9px] font-bold leading-tight text-slate-300 transition hover:bg-yellow-200/15 sm:text-[10px]">
          {label}
        </button>
      ) : (
        <span className="absolute inset-0 flex items-center justify-center px-1 text-center text-[9px] font-bold leading-tight text-slate-300 sm:text-[10px]">{label}</span>
      )}
    </div>
  );
}

function PlayerField({ player, playerIndex, isActive, onDraw, onCardClick, selectedPlay, onChooseSlot }) {
  const slots = [
    { card: player.field.fuerte, area: 'fuerte', slotIndex: null, label: 'Enc. fuerte', color: 'border-violet-400/70' },
    ...player.field.combate.map((card, index) => ({ card, area: 'combate', slotIndex: index, label: `Huevo ${index + 1}`, color: 'border-amber-400/70' })),
    { card: player.discard.at(-1) || null, area: 'discard', label: `Basura (${player.discard.length})`, color: 'border-slate-400/70' },
    { card: player.field.debil, area: 'debil', slotIndex: null, label: 'Enc. débil', color: 'border-indigo-400/70' },
    ...player.field.trampa.map((card, index) => ({ card, area: 'trampa', slotIndex: index, label: `Trampa ${index + 1}`, color: 'border-rose-400/70' })),
    ...player.field.hechizo.map((card, index) => ({ card, area: 'hechizo', slotIndex: index, label: `Hechizo ${index + 1}`, color: 'border-sky-400/70' })),
  ];

  return (
    <section className={`rounded-2xl border p-3 ${isActive ? 'border-yellow-300 bg-yellow-100/10' : 'border-white/15 bg-slate-950/25'}`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-black text-white">{player.name}</h2>
            {isActive && <span className="rounded-full bg-yellow-400 px-2 py-0.5 text-[10px] font-black text-slate-950">TURNO</span>}
          </div>
          <p className="text-xs text-slate-300">{player.deckName}</p>
        </div>
        <button
          type="button"
          onClick={() => onDraw(playerIndex)}
          disabled={!player.library.length || !isActive}
          className="flex items-center gap-1.5 rounded-lg border border-emerald-300/60 bg-emerald-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-45"
          title={isActive ? 'Robar una carta' : 'Espera tu turno para robar'}
        >
          <LibraryBig size={15} /> Robar ({player.library.length})
        </button>
      </div>
      <div className="grid grid-cols-4 justify-items-center gap-2 sm:grid-cols-8 sm:gap-3">
        {slots.map((slot, index) => (
          <CardSlot
            key={`${slot.area}-${index}`}
            card={slot.card}
            label={slot.label}
            color={slot.color}
            onCardClick={(card) => onCardClick(card, { playerIndex, area: slot.area, slotIndex: slot.slotIndex })}
            onEmptyClick={selectedPlay && !slot.card && slot.area !== 'discard' ? () => onChooseSlot(playerIndex, slot.area, slot.slotIndex) : null}
            isValidTarget={Boolean(selectedPlay && !slot.card && selectedPlay.playerIndex === playerIndex && getPlacement(selectedPlay.card)?.area === slot.area)}
          />
        ))}
        <button
          type="button"
          onClick={() => onDraw(playerIndex)}
          disabled={!player.library.length || !isActive}
          className="size-[clamp(48px,8vmin,104px)] rounded-md border-2 border-emerald-300/70 bg-gradient-to-br from-emerald-800 to-emerald-950 p-1 text-center text-[9px] font-black text-white shadow-inner transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 sm:text-[10px]"
          title={isActive ? 'Robar una carta de la biblioteca' : 'Espera tu turno para robar'}
        >
          <LibraryBig className="mx-auto mb-1 h-4 w-4 sm:h-5 sm:w-5" /> Biblioteca
        </button>
      </div>
    </section>
  );
}

function PlayerHand({ player, playerIndex, isActive, selectedPlay, onSelectCard, onCardClick }) {
  return (
    <section className="rounded-xl border border-white/15 bg-slate-950/35 p-3">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-bold text-white">Mano de {player.name}</h3>
        <span className="text-xs text-slate-300">{player.hand.length} cartas</span>
      </div>
      <div className="flex min-h-[clamp(98px,13vmin,145px)] gap-2 overflow-x-auto pb-1">
        {player.hand.length ? player.hand.map((card) => (
          <button
            type="button"
            key={card.gameId}
            onClick={() => onSelectCard(playerIndex, card)}
            onContextMenu={(event) => { event.preventDefault(); onCardClick(card); }}
            disabled={!isActive}
            className={`w-[clamp(60px,8vmin,104px)] shrink-0 overflow-hidden rounded-md border-2 transition hover:border-yellow-300 focus:outline-none focus:ring-2 focus:ring-yellow-300 disabled:cursor-not-allowed disabled:opacity-50 ${selectedPlay?.card.gameId === card.gameId ? 'border-yellow-300 ring-2 ring-yellow-300' : 'border-transparent'}`}
            title={isActive ? `Seleccionar ${card.nombre}` : 'Espera tu turno para jugar'}
            aria-label={`Seleccionar ${card.nombre}`}
          >
            <CardFace card={card} className="w-full" />
          </button>
        )) : <p className="self-center text-sm text-slate-400">No quedan cartas en la mano.</p>}
      </div>
    </section>
  );
}

function DeckSelector({ playerNumber, deckId, decks, ready, onDeckChange, onReady }) {
  const selectedDeck = decks.find((deck) => deck.id === deckId);
  const invalidDecks = decks.filter((deck) => !deck.isValid);
  return (
    <article className={`rounded-2xl border p-5 ${ready ? 'border-emerald-400 bg-emerald-950/35' : 'border-white/15 bg-slate-950/55'}`}>
      <div className="mb-5 flex items-center justify-between">
        <div><p className="text-sm font-bold text-yellow-300">Jugador {playerNumber}</p><h2 className="text-2xl font-black text-white">Elige tu mazo</h2></div>
        {ready && <Check className="h-8 w-8 text-emerald-400" aria-label="Jugador listo" />}
      </div>
      <label className="mb-2 block text-sm font-semibold text-slate-200" htmlFor={`deck-player-${playerNumber}`}>Mazo para la partida</label>
      <select id={`deck-player-${playerNumber}`} value={deckId} onChange={(event) => onDeckChange(event.target.value)} className="w-full rounded-lg border border-slate-500 bg-slate-900 px-3 py-3 text-sm text-white outline-none focus:border-yellow-300">
        <option value="">Selecciona un mazo</option>
        {decks.map((deck) => <option key={deck.id} value={deck.id} disabled={!deck.isValid}>{deck.name} ({deck.cards.length} cartas){!deck.isValid ? ' — mínimo 30' : ''}</option>)}
      </select>
      <div className="mt-4 min-h-14 rounded-lg bg-black/25 p-3 text-sm">
        {selectedDeck ? <><p className="font-bold text-white">{selectedDeck.name}</p><p className="text-slate-300">{selectedDeck.cards.length} cartas · {selectedDeck.source}</p></> : <p className="text-slate-400">Selecciona un mazo válido para continuar.</p>}
      </div>
      {invalidDecks.length > 0 && <p className="mt-3 text-xs font-medium text-amber-200">{invalidDecks.map((deck) => `${deck.name} (${deck.cards.length})`).join(', ')} necesita al menos 30 cartas para jugar.</p>}
      {!decks.length && <p className="mt-3 text-xs font-medium text-amber-200">Aún no hay mazos guardados desde el Constructor de mazos.</p>}
      <button type="button" onClick={onReady} disabled={!selectedDeck?.isValid} className={`mt-5 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 font-black transition disabled:cursor-not-allowed disabled:opacity-45 ${ready ? 'bg-emerald-600 text-white hover:bg-emerald-500' : 'bg-yellow-400 text-slate-950 hover:bg-yellow-300'}`}>
        <Check size={18} /> {ready ? 'Listo para iniciar' : 'Estoy listo'}
      </button>
    </article>
  );
}

export default function GameBoard() {
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [screen, setScreen] = useState('lobby');
  const [deckIds, setDeckIds] = useState({ playerOne: '', playerTwo: '' });
  const [ready, setReady] = useState({ playerOne: false, playerTwo: false });
  const [players, setPlayers] = useState([]);
  const [activePlayer, setActivePlayer] = useState(0);
  const [focusedCard, setFocusedCard] = useState(null);
  const [focusedField, setFocusedField] = useState(null);
  const [selectedPlay, setSelectedPlay] = useState(null);
  const [showGameHelp, setShowGameHelp] = useState(false);
  const [message, setMessage] = useState('Cada jugador roba cinco cartas al iniciar la partida.');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/data/cardsS1.json', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('No se pudieron cargar las cartas.');
        return response.json();
      })
      .then((data) => setCards(parseCardsPayload(Array.isArray(data) ? data : []).cards))
      .catch((error) => { if (error.name !== 'AbortError') setLoadError('No se pudo cargar la colección de cartas.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const decks = useMemo(() => cards.length ? getSavedDecks(cards) : [], [cards]);
  const selectedDecks = useMemo(() => ({
    playerOne: decks.find((deck) => deck.id === deckIds.playerOne),
    playerTwo: decks.find((deck) => deck.id === deckIds.playerTwo),
  }), [deckIds, decks]);
  const canStart = Boolean(
    selectedDecks.playerOne?.isValid
      && selectedDecks.playerTwo?.isValid
      && ready.playerOne
      && ready.playerTwo,
  );

  const changeDeck = (playerKey, deckId) => {
    setDeckIds((current) => ({ ...current, [playerKey]: deckId }));
    setReady((current) => ({ ...current, [playerKey]: false }));
  };
  const toggleReady = (playerKey) => {
    if (!selectedDecks[playerKey]?.isValid) return;
    setReady((current) => ({ ...current, [playerKey]: !current[playerKey] }));
  };
  const startGame = () => {
    if (!canStart || !selectedDecks.playerOne?.isValid || !selectedDecks.playerTwo?.isValid) {
      setMessage(`Cada jugador necesita un mazo del Constructor con al menos ${MINIMUM_DECK_SIZE} cartas.`);
      return;
    }
    setPlayers([createPlayer(selectedDecks.playerOne, 1), createPlayer(selectedDecks.playerTwo, 2)]);
    setActivePlayer(0);
    setFocusedCard(null);
    setFocusedField(null);
    setSelectedPlay(null);
    setMessage('Turno del Jugador 1. Roba una carta o juega una carta de tu mano.');
    setScreen('board');
  };
  const drawCard = (playerIndex) => {
    if (playerIndex !== activePlayer) { setMessage(`Es el turno del Jugador ${activePlayer + 1}.`); return; }
    const player = players[playerIndex];
    if (!player?.library.length) { setMessage('No quedan cartas en la biblioteca.'); return; }
    const [card] = player.library;
    setPlayers((currentPlayers) => currentPlayers.map((player, index) => {
      if (index !== playerIndex) return player;
      const [, ...library] = player.library;
      return { ...player, library, hand: [...player.hand, card] };
    }));
    setFocusedCard(card);
    setFocusedField(null);
    setMessage(`Jugador ${playerIndex + 1} robó una carta.`);
  };
  const selectCardToPlay = (playerIndex, card) => {
    if (playerIndex !== activePlayer) { setMessage(`Es el turno del Jugador ${activePlayer + 1}.`); return; }
    const placement = getPlacement(card);
    if (!placement) return;
    setFocusedCard(card);
    setFocusedField(null);
    setSelectedPlay({ playerIndex, card, faceDown: false, rotated: false });
    setMessage(`${card.nombre} seleccionada. Elige una zona de ${placement.label} resaltada.`);
  };
  const chooseSlot = (playerIndex, area, slotIndex) => {
    if (!selectedPlay) return;
    if (selectedPlay.playerIndex !== activePlayer || playerIndex !== activePlayer) {
      setMessage(`Es el turno del Jugador ${activePlayer + 1}.`);
      return;
    }
    const { card } = selectedPlay;
    const placement = getPlacement(card);
    if (!placement || placement.area !== area) {
      setMessage(`${card.nombre} solo puede colocarse en ${placement?.label || 'su zona correspondiente'}.`);
      return;
    }
    const player = players[playerIndex];
    const targetArea = player?.field[area];
    const targetCard = Array.isArray(targetArea) ? targetArea[slotIndex] : targetArea;
    if (targetCard) {
      setMessage('Esa zona ya está ocupada. Elige otra zona disponible.');
      return;
    }
    const cardOnField = {
      ...card,
      faceDown: selectedPlay.faceDown,
      rotated: isCombatEgg(card) && selectedPlay.rotated,
    };
    setPlayers((currentPlayers) => currentPlayers.map((currentPlayer, index) => {
      if (index !== playerIndex) return currentPlayer;
      const nextField = { ...currentPlayer.field };
      if (Array.isArray(nextField[area])) {
        nextField[area] = [...nextField[area]];
        nextField[area][slotIndex] = cardOnField;
      } else {
        nextField[area] = cardOnField;
      }
      return {
        ...currentPlayer,
        hand: currentPlayer.hand.filter((handCard) => handCard.gameId !== card.gameId),
        field: nextField,
      };
    }));
    setFocusedCard(cardOnField);
    setFocusedField({ playerIndex, area, slotIndex });
    setSelectedPlay(null);
    setMessage(`${card.nombre} fue colocada ${cardOnField.faceDown ? 'boca abajo' : 'boca arriba'} en ${placement.label}.`);
  };
  const setPlayOrientation = (faceDown) => {
    if (!selectedPlay) return;
    setSelectedPlay((current) => ({ ...current, faceDown }));
    setMessage(`La carta se colocará ${faceDown ? 'boca abajo' : 'boca arriba'}. Elige una zona resaltada.`);
  };
  const setPlayRotation = (rotated) => {
    if (!selectedPlay || !isCombatEgg(selectedPlay.card)) return;
    setSelectedPlay((current) => ({ ...current, rotated }));
    setMessage(`El Huevo de combate se colocará ${rotated ? 'horizontalmente' : 'verticalmente'}. Elige una zona resaltada.`);
  };
  const cancelSelectedPlay = () => {
    setSelectedPlay(null);
    setMessage(`Turno del Jugador ${activePlayer + 1}.`);
  };
  const focusFieldCard = (card, location) => {
    setFocusedCard(card);
    setFocusedField(location.area === 'discard' ? null : location);
  };
  const updateFocusedFieldCard = (updateCard) => {
    if (!focusedCard || !focusedField) return;
    const { playerIndex, area, slotIndex } = focusedField;
    const updatedCard = updateCard(focusedCard);

    setPlayers((currentPlayers) => currentPlayers.map((player, index) => {
      if (index !== playerIndex) return player;
      const nextField = { ...player.field };
      if (Array.isArray(nextField[area])) {
        nextField[area] = [...nextField[area]];
        nextField[area][slotIndex] = updatedCard;
      } else {
        nextField[area] = updatedCard;
      }
      return { ...player, field: nextField };
    }));
    setFocusedCard(updatedCard);
  };
  const toggleFocusedCardFaceDown = () => {
    updateFocusedFieldCard((card) => ({ ...card, faceDown: !card.faceDown }));
  };
  const toggleFocusedCombatRotation = () => {
    if (!isCombatEgg(focusedCard)) return;
    updateFocusedFieldCard((card) => ({ ...card, rotated: !card.rotated }));
  };
  const endTurn = () => {
    const nextPlayer = activePlayer === 0 ? 1 : 0;
    setActivePlayer(nextPlayer);
    setSelectedPlay(null);
    setFocusedField(null);
    setMessage(`Turno del Jugador ${nextPlayer + 1}.`);
  };

  if (screen === 'lobby') {
    return (
      <main className="min-h-screen bg-[radial-gradient(circle_at_top,_#475569,_#0f172a_56%)] px-4 py-8 text-white sm:px-6">
        <div className="mx-auto max-w-4xl">
          <div className="mb-8 text-center"><div className="mb-3 inline-flex rounded-2xl bg-yellow-400/15 p-3 text-yellow-300"><Sparkles size={30} /></div><h1 className="text-3xl font-black sm:text-4xl">Prepara el duelo</h1><p className="mx-auto mt-2 max-w-2xl text-slate-300">Cada jugador elige un mazo y confirma que está listo. La partida comienza cuando ambos lo estén.</p></div>
          {loading ? <div className="rounded-2xl border border-white/15 bg-slate-950/55 p-10 text-center text-slate-200">Cargando mazos y cartas…</div> : loadError ? <div className="rounded-2xl border border-rose-400/50 bg-rose-950/35 p-6 text-center text-rose-100">{loadError}</div> : <>
            <div className="grid gap-5 md:grid-cols-2">
              <DeckSelector playerNumber={1} deckId={deckIds.playerOne} decks={decks} ready={ready.playerOne} onDeckChange={(deckId) => changeDeck('playerOne', deckId)} onReady={() => toggleReady('playerOne')} />
              <DeckSelector playerNumber={2} deckId={deckIds.playerTwo} decks={decks} ready={ready.playerTwo} onDeckChange={(deckId) => changeDeck('playerTwo', deckId)} onReady={() => toggleReady('playerTwo')} />
            </div>
            <div className="mt-6 flex flex-col items-center gap-3"><button type="button" onClick={startGame} disabled={!canStart} className="rounded-xl bg-gradient-to-r from-yellow-300 to-amber-500 px-8 py-4 text-lg font-black text-slate-950 shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:grayscale disabled:opacity-50">Iniciar partida</button><p className="text-center text-sm text-slate-300">{canStart ? 'Los dos jugadores están listos.' : 'Falta que ambos jugadores elijan un mazo y confirmen que están listos.'}</p></div>
          </>}
        </div>
      </main>
    );
  }

  const playerOne = players[0];
  const playerTwo = players[1];

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_#475569,_#0f172a_58%)] p-3 text-white sm:p-5">
      <div className="mx-auto max-w-[1800px]">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-slate-950/55 px-4 py-3">
          <div><h1 className="text-xl font-black text-yellow-300 sm:text-2xl">Duelo de Huevos</h1><p className="text-xs text-slate-300">{message}</p></div>
          <div className="flex gap-2"><button type="button" onClick={() => setShowGameHelp(true)} className="flex items-center gap-1 rounded-lg border border-sky-300/70 px-3 py-2 text-sm font-bold text-sky-100 hover:bg-sky-400/15"><CircleHelp size={16} /> Ayuda</button><button type="button" onClick={() => window.close()} className="rounded-lg border border-rose-400/70 px-3 py-2 text-sm font-bold text-rose-100 hover:bg-rose-500/15">Cerrar</button></div>
        </header>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_clamp(240px,23vw,320px)]">
          <div className="space-y-3">
            {playerTwo && <>
              <PlayerHand player={playerTwo} playerIndex={1} isActive={activePlayer === 1} selectedPlay={selectedPlay} onSelectCard={selectCardToPlay} onCardClick={setFocusedCard} />
              <PlayerField player={playerTwo} playerIndex={1} isActive={activePlayer === 1} onDraw={drawCard} onCardClick={focusFieldCard} selectedPlay={selectedPlay} onChooseSlot={chooseSlot} />
            </>}

            <section className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-yellow-300/45 bg-slate-950/60 px-4 py-4 text-center sm:flex-row sm:text-left">
              <div className="sm:mr-auto"><p className="font-black text-yellow-300">Zona de control</p><p className="text-xs text-slate-300">{selectedPlay ? `Coloca ${selectedPlay.card.nombre} en una zona resaltada.` : `Turno del Jugador ${activePlayer + 1}.`}</p></div>
              {selectedPlay && <div className="flex flex-wrap justify-center gap-2"><button type="button" onClick={() => setPlayOrientation(false)} className={`rounded-lg px-3 py-2 text-xs font-bold ${!selectedPlay.faceDown ? 'bg-sky-400 text-slate-950' : 'bg-slate-700 text-white'}`}>Boca arriba</button><button type="button" onClick={() => setPlayOrientation(true)} className={`rounded-lg px-3 py-2 text-xs font-bold ${selectedPlay.faceDown ? 'bg-sky-400 text-slate-950' : 'bg-slate-700 text-white'}`}>Boca abajo</button>{isCombatEgg(selectedPlay.card) && <><button type="button" onClick={() => setPlayRotation(false)} className={`rounded-lg px-3 py-2 text-xs font-bold ${!selectedPlay.rotated ? 'bg-emerald-400 text-slate-950' : 'bg-slate-700 text-white'}`}>Vertical</button><button type="button" onClick={() => setPlayRotation(true)} className={`rounded-lg px-3 py-2 text-xs font-bold ${selectedPlay.rotated ? 'bg-emerald-400 text-slate-950' : 'bg-slate-700 text-white'}`}>Horizontal</button></>}<button type="button" onClick={cancelSelectedPlay} className="rounded-lg border border-slate-400 px-3 py-2 text-xs font-bold text-white hover:bg-white/10">Cancelar</button></div>}
              <button type="button" onClick={endTurn} className="rounded-lg bg-yellow-400 px-4 py-2 text-sm font-black text-slate-950 hover:bg-yellow-300">Terminar turno</button>
            </section>

            {playerOne && <>
              <PlayerField player={playerOne} playerIndex={0} isActive={activePlayer === 0} onDraw={drawCard} onCardClick={focusFieldCard} selectedPlay={selectedPlay} onChooseSlot={chooseSlot} />
              <PlayerHand player={playerOne} playerIndex={0} isActive={activePlayer === 0} selectedPlay={selectedPlay} onSelectCard={selectCardToPlay} onCardClick={setFocusedCard} />
            </>}
          </div>
          <aside className="rounded-2xl border border-white/15 bg-slate-950/55 p-4 lg:sticky lg:top-3 lg:h-[calc(100vh-7.5rem)] lg:overflow-y-auto">
            <h2 className="mb-3 flex items-center gap-2 font-black text-yellow-300"><CircleHelp size={18} /> {selectedPlay ? 'Carta seleccionada' : 'Carta enfocada'}</h2>
            {focusedCard ? <>
              {focusedCard.faceDown ? <div className={`mx-auto flex aspect-[816/1287] w-44 items-center justify-center rounded-lg bg-gradient-to-br from-amber-700 to-amber-950 text-4xl shadow-xl ${focusedCard.rotated ? '-rotate-90' : ''}`}>🥚</div> : <CardFace card={focusedCard} className={`mx-auto w-44 overflow-hidden rounded-lg shadow-xl transition-transform ${focusedCard.rotated ? '-rotate-90' : ''}`} />}
              <h3 className="mt-3 text-center font-bold text-white">{focusedCard.faceDown ? 'Carta boca abajo' : focusedCard.nombre}</h3>
              {!focusedCard.faceDown && <><p className="text-center text-xs text-yellow-200">{getCategoryLabel(focusedCard.categoria)}</p><p className="mt-3 text-sm leading-relaxed text-slate-200">{focusedCard.efecto || focusedCard.ambientacion || 'Sin descripción adicional.'}</p></>}
              {focusedField && <div className="mt-4 grid gap-2 border-t border-white/10 pt-4">
                <button type="button" onClick={toggleFocusedCardFaceDown} className="rounded-lg bg-slate-700 px-3 py-2 text-sm font-bold text-white hover:bg-slate-600">{focusedCard.faceDown ? 'Voltear boca arriba' : 'Voltear boca abajo'}</button>
                {isCombatEgg(focusedCard) && <button type="button" onClick={toggleFocusedCombatRotation} className="rounded-lg bg-sky-400 px-3 py-2 text-sm font-black text-slate-950 hover:bg-sky-300">{focusedCard.rotated ? 'Posición vertical' : 'Girar a la izquierda'}</button>}
              </div>}
            </> : <p className="text-sm leading-relaxed text-slate-300">Selecciona una carta del campo para consultar sus detalles o una carta de tu mano para elegir su zona y orientación.</p>}
          </aside>
        </div>
        {showGameHelp && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4" role="dialog" aria-modal="true" aria-labelledby="game-help-title"><section className="w-full max-w-md rounded-2xl border border-yellow-300/50 bg-slate-900 p-6 shadow-2xl"><div className="flex items-start justify-between gap-4"><div><h2 id="game-help-title" className="text-xl font-black text-yellow-300">Cómo jugar una carta</h2><p className="mt-3 text-sm leading-relaxed text-slate-200">Selecciona una carta de tu mano y elige una zona compatible resaltada. Puedes colocarla boca arriba o boca abajo.</p><p className="mt-3 text-sm leading-relaxed text-slate-200">Los Huevos de combate también pueden colocarse verticales u horizontales. Las demás cartas siempre se colocan verticalmente.</p></div><button type="button" onClick={() => setShowGameHelp(false)} className="rounded-lg border border-slate-400 px-3 py-1.5 text-sm font-bold text-white hover:bg-white/10">Cerrar</button></div></section></div>}
      </div>
    </main>
  );
}
