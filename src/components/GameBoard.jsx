import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, CircleHelp, LibraryBig, RotateCcw, Sparkles } from 'lucide-react';
import CardFace from './CardFace';
import { getCategoryLabel } from '../utils/cardCategory';
import { parseCardsPayload } from '../types/card';

const INITIAL_HAND_SIZE = 5;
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

const takeRotating = (cards, amount, offset) => {
  if (!cards.length) return [];
  return Array.from({ length: amount }, (_, index) => cards[(index + offset) % cards.length]);
};

const createPracticeDecks = (cards) => {
  const byCategory = (category) => cards.filter((card) => card.categoria === category);
  const eggs = byCategory('huevo_de_combate');
  const spells = byCategory('hechizo');
  const traps = byCategory('trampa');
  const weakEnchantments = byCategory('encantamiento_debil');
  const strongEnchantments = byCategory('encantamiento_fuerte');
  const createCards = (offset) => [
    ...takeRotating(eggs, 20, offset),
    ...takeRotating(spells, 8, offset * 2),
    ...takeRotating(traps, 7, offset * 3),
    ...takeRotating(weakEnchantments, 3, offset),
    ...takeRotating(strongEnchantments, 2, offset),
  ];

  return [
    { id: 'practice-balanced', name: 'Mazo de práctica equilibrado', cards: createCards(0), source: 'Práctica' },
    { id: 'practice-attack', name: 'Mazo de práctica ofensivo', cards: createCards(7), source: 'Práctica' },
    { id: 'practice-control', name: 'Mazo de práctica estratégico', cards: createCards(15), source: 'Práctica' },
  ];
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
        if (deckCards.length) {
          savedDecks.push({
            id: `saved-${key}-${deck.id}`,
            name: deck.name || 'Mazo sin nombre',
            cards: deckCards,
            source: 'Constructor de mazos',
          });
        }
      });
    }
  } catch {
    // Si el navegador bloquea el almacenamiento, los mazos de práctica siguen disponibles.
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

function CardSlot({ card, label, color, onCardClick }) {
  return (
    <div className={`relative aspect-[816/1287] overflow-hidden rounded-md border-2 ${color} bg-slate-950/50 shadow-inner`} title={label}>
      {card ? (
        <button
          type="button"
          onClick={() => onCardClick(card)}
          className="h-full w-full transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-yellow-300"
          aria-label={`Ver ${card.nombre}`}
        >
          <CardFace card={card} className="h-full w-full" />
        </button>
      ) : (
        <span className="absolute inset-0 flex items-center justify-center px-1 text-center text-[9px] font-bold leading-tight text-slate-300 sm:text-[10px]">{label}</span>
      )}
    </div>
  );
}

function PlayerField({ player, playerIndex, isActive, onDraw, onCardClick }) {
  const slots = [
    { card: player.field.fuerte, area: 'fuerte', label: 'Enc. fuerte', color: 'border-violet-400/70' },
    ...player.field.combate.map((card, index) => ({ card, area: 'combate', label: `Huevo ${index + 1}`, color: 'border-amber-400/70' })),
    { card: player.discard.at(-1) || null, area: 'discard', label: `Basura (${player.discard.length})`, color: 'border-slate-400/70' },
    { card: player.field.debil, area: 'debil', label: 'Enc. débil', color: 'border-indigo-400/70' },
    ...player.field.trampa.map((card, index) => ({ card, area: 'trampa', label: `Trampa ${index + 1}`, color: 'border-rose-400/70' })),
    ...player.field.hechizo.map((card, index) => ({ card, area: 'hechizo', label: `Hechizo ${index + 1}`, color: 'border-sky-400/70' })),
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
      <div className="grid grid-cols-8 gap-1.5 sm:gap-2">
        {slots.map((slot, index) => (
          <CardSlot key={`${slot.area}-${index}`} card={slot.card} label={slot.label} color={slot.color} onCardClick={onCardClick} />
        ))}
        <button
          type="button"
          onClick={() => onDraw(playerIndex)}
          disabled={!player.library.length || !isActive}
          className="aspect-[816/1287] rounded-md border-2 border-emerald-300/70 bg-gradient-to-br from-emerald-800 to-emerald-950 p-1 text-center text-[9px] font-black text-white shadow-inner transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 sm:text-[10px]"
          title={isActive ? 'Robar una carta de la biblioteca' : 'Espera tu turno para robar'}
        >
          <LibraryBig className="mx-auto mb-1 h-4 w-4 sm:h-5 sm:w-5" /> Biblioteca
        </button>
      </div>
    </section>
  );
}

function PlayerHand({ player, playerIndex, isActive, onPlayCard, onCardClick }) {
  return (
    <section className="rounded-xl border border-white/15 bg-slate-950/35 p-3">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-bold text-white">Mano de {player.name}</h3>
        <span className="text-xs text-slate-300">{player.hand.length} cartas</span>
      </div>
      <div className="flex min-h-36 gap-2 overflow-x-auto pb-1">
        {player.hand.length ? player.hand.map((card) => (
          <button
            type="button"
            key={card.gameId}
            onClick={() => onPlayCard(playerIndex, card)}
            onContextMenu={(event) => { event.preventDefault(); onCardClick(card); }}
            disabled={!isActive}
            className="w-24 shrink-0 overflow-hidden rounded-md border-2 border-transparent transition hover:-translate-y-1 hover:border-yellow-300 focus:outline-none focus:ring-2 focus:ring-yellow-300 disabled:cursor-not-allowed disabled:opacity-50 sm:w-28"
            title={isActive ? `Jugar ${card.nombre}` : 'Espera tu turno para jugar'}
            aria-label={`Jugar ${card.nombre}`}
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
  return (
    <article className={`rounded-2xl border p-5 ${ready ? 'border-emerald-400 bg-emerald-950/35' : 'border-white/15 bg-slate-950/55'}`}>
      <div className="mb-5 flex items-center justify-between">
        <div><p className="text-sm font-bold text-yellow-300">Jugador {playerNumber}</p><h2 className="text-2xl font-black text-white">Elige tu mazo</h2></div>
        {ready && <Check className="h-8 w-8 text-emerald-400" aria-label="Jugador listo" />}
      </div>
      <label className="mb-2 block text-sm font-semibold text-slate-200" htmlFor={`deck-player-${playerNumber}`}>Mazo para la partida</label>
      <select id={`deck-player-${playerNumber}`} value={deckId} onChange={(event) => onDeckChange(event.target.value)} className="w-full rounded-lg border border-slate-500 bg-slate-900 px-3 py-3 text-sm text-white outline-none focus:border-yellow-300">
        <option value="">Selecciona un mazo</option>
        {decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name} ({deck.cards.length} cartas)</option>)}
      </select>
      <div className="mt-4 min-h-14 rounded-lg bg-black/25 p-3 text-sm">
        {selectedDeck ? <><p className="font-bold text-white">{selectedDeck.name}</p><p className="text-slate-300">{selectedDeck.cards.length} cartas · {selectedDeck.source}</p></> : <p className="text-slate-400">Selecciona uno para continuar.</p>}
      </div>
      <button type="button" onClick={onReady} disabled={!selectedDeck} className={`mt-5 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 font-black transition disabled:cursor-not-allowed disabled:opacity-45 ${ready ? 'bg-emerald-600 text-white hover:bg-emerald-500' : 'bg-yellow-400 text-slate-950 hover:bg-yellow-300'}`}>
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

  const decks = useMemo(() => cards.length ? [...getSavedDecks(cards), ...createPracticeDecks(cards)] : [], [cards]);
  const selectedDecks = useMemo(() => ({
    playerOne: decks.find((deck) => deck.id === deckIds.playerOne),
    playerTwo: decks.find((deck) => deck.id === deckIds.playerTwo),
  }), [deckIds, decks]);
  const canStart = Boolean(selectedDecks.playerOne && selectedDecks.playerTwo && ready.playerOne && ready.playerTwo);

  const changeDeck = (playerKey, deckId) => {
    setDeckIds((current) => ({ ...current, [playerKey]: deckId }));
    setReady((current) => ({ ...current, [playerKey]: false }));
  };
  const toggleReady = (playerKey) => {
    if (!selectedDecks[playerKey]) return;
    setReady((current) => ({ ...current, [playerKey]: !current[playerKey] }));
  };
  const startGame = () => {
    if (!canStart) return;
    setPlayers([createPlayer(selectedDecks.playerOne, 1), createPlayer(selectedDecks.playerTwo, 2)]);
    setActivePlayer(0);
    setFocusedCard(null);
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
    setMessage(`Jugador ${playerIndex + 1} robó una carta.`);
  };
  const playCard = (playerIndex, card) => {
    if (playerIndex !== activePlayer) { setMessage(`Es el turno del Jugador ${activePlayer + 1}.`); return; }
    const placement = getPlacement(card);
    if (!placement) return;
    const player = players[playerIndex];
    const targetArea = player?.field[placement.area];
    const hasSpace = Array.isArray(targetArea) ? targetArea.some((fieldCard) => !fieldCard) : !targetArea;
    if (!hasSpace) {
      setFocusedCard(card);
      setMessage(`No hay espacio disponible en ${placement.label}.`);
      return;
    }
    setPlayers((currentPlayers) => currentPlayers.map((player, index) => {
      if (index !== playerIndex) return player;
      const nextField = { ...player.field };
      if (Array.isArray(nextField[placement.area])) {
        const availableIndex = nextField[placement.area].findIndex((fieldCard) => !fieldCard);
        nextField[placement.area] = [...nextField[placement.area]];
        nextField[placement.area][availableIndex] = card;
      } else {
        nextField[placement.area] = card;
      }
      return { ...player, hand: player.hand.filter((handCard) => handCard.gameId !== card.gameId), field: nextField };
    }));
    setFocusedCard(card);
    setMessage(`${card.nombre} fue colocado en ${placement.label}.`);
  };
  const endTurn = () => {
    const nextPlayer = activePlayer === 0 ? 1 : 0;
    setActivePlayer(nextPlayer);
    setMessage(`Turno del Jugador ${nextPlayer + 1}.`);
  };
  const returnToLobby = () => {
    setScreen('lobby');
    setPlayers([]);
    setFocusedCard(null);
    setReady({ playerOne: false, playerTwo: false });
    setMessage('Cada jugador roba cinco cartas al iniciar la partida.');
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

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_#475569,_#0f172a_58%)] p-3 text-white sm:p-5">
      <div className="mx-auto max-w-[1600px]">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-slate-950/55 px-4 py-3"><div><h1 className="text-xl font-black text-yellow-300 sm:text-2xl">Duelo de Huevos</h1><p className="text-xs text-slate-300">{message}</p></div><div className="flex items-center gap-2"><button type="button" onClick={endTurn} className="rounded-lg bg-yellow-400 px-3 py-2 text-sm font-black text-slate-950 hover:bg-yellow-300">Terminar turno</button><button type="button" onClick={returnToLobby} className="flex items-center gap-1 rounded-lg border border-slate-400 px-3 py-2 text-sm font-bold text-white hover:bg-white/10"><ArrowLeft size={16} /> Cambiar mazos</button><button type="button" onClick={() => window.close()} className="rounded-lg border border-rose-400/70 px-3 py-2 text-sm font-bold text-rose-100 hover:bg-rose-500/15">Cerrar</button></div></header>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_260px]">
          <div className="space-y-4">{players.map((player, index) => <div key={player.name} className="space-y-3"><PlayerField player={player} playerIndex={index} isActive={activePlayer === index} onDraw={drawCard} onCardClick={setFocusedCard} /><PlayerHand player={player} playerIndex={index} isActive={activePlayer === index} onPlayCard={playCard} onCardClick={setFocusedCard} /></div>)}</div>
          <aside className="rounded-2xl border border-white/15 bg-slate-950/55 p-4 xl:sticky xl:top-4 xl:h-fit"><h2 className="mb-3 flex items-center gap-2 font-black text-yellow-300"><CircleHelp size={18} /> Carta enfocada</h2>{focusedCard ? <><CardFace card={focusedCard} className="mx-auto w-44 overflow-hidden rounded-lg shadow-xl" /><h3 className="mt-3 text-center font-bold text-white">{focusedCard.nombre}</h3><p className="text-center text-xs text-yellow-200">{getCategoryLabel(focusedCard.categoria)}</p><p className="mt-3 text-sm leading-relaxed text-slate-200">{focusedCard.efecto || focusedCard.ambientacion || 'Sin descripción adicional.'}</p></> : <p className="text-sm leading-relaxed text-slate-300">Selecciona una carta del campo para consultar sus detalles. Haz clic en una carta de la mano durante tu turno para ponerla automáticamente en su zona.</p>}<div className="mt-5 border-t border-white/10 pt-4 text-xs text-slate-300"><p className="mb-1 font-bold text-white">Zonas</p><p>Los huevos, hechizos, trampas y encantamientos se colocan en su zona correspondiente si hay espacio.</p></div></aside>
        </div>
        <button type="button" onClick={returnToLobby} className="mt-5 flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white"><RotateCcw size={16} /> Reiniciar la partida</button>
      </div>
    </main>
  );
}
