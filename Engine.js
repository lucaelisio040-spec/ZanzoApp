// src/game/Engine.js

export const Suit = {
    BASTONI: 1,
    SPADE: 2,
    COPPE: 3,
    DENARI: 4,
};

export const JollyMode = {
    MAX: 'max',
    MIN: 'min',
    NONE: 'none'
};

export class Card {
    constructor(value, suit) {
        this.value = value;
        this.suit = suit;
        // 1 di Denari è il Jolly
        this.isJolly = (value === 1 && suit === Suit.DENARI);
        this.jollyMode = JollyMode.NONE;
    }

    setJollyMode(mode) {
        if (this.isJolly) {
            this.jollyMode = mode;
        }
    }

    getPower() {
        if (this.isJolly) {
            if (this.jollyMode === JollyMode.MAX) return Infinity;
            if (this.jollyMode === JollyMode.MIN) return -Infinity;
        }
        return (this.suit * 100) + this.value;
    }

    toString() {
        const suitNames = { 1: 'Bastoni', 2: 'Spade', 3: 'Coppe', 4: 'Denari' };
        let jollyStr = (this.isJolly && this.jollyMode !== JollyMode.NONE) ? ` [Jolly: ${this.jollyMode}]` : '';
        return `${this.value} di ${suitNames[this.suit]}${jollyStr}`;
    }
}

export class Deck {
    constructor() {
        this.reset();
    }

    reset() {
        this.cards = [];
        for (const suit of Object.values(Suit)) {
            for (let v = 1; v <= 10; v++) {
                this.cards.push(new Card(v, suit));
            }
        }
        this.shuffle();
    }

    shuffle() {
        for (let i = this.cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
        }
    }

    draw(amount) {
        if (amount > this.cards.length) throw new Error("Not enough cards in the deck.");
        return this.cards.splice(0, amount);
    }
}

export const GameState = {
    INIT: 0,
    DEALING: 1,
    BIDDING: 2,
    PLAYING: 3,
    SCORING: 4,
    GAME_OVER: 5
};

export class Player {
    constructor(id, name, isBot = false, startingLives = 3) {
        this.id = id;
        this.name = name;
        this.isBot = isBot;
        this.lives = startingLives;
        this.hand = [];
        this.currentBid = 0;
        this.tricksWon = 0;
    }

    playCard(cardIndex, jollyMode = JollyMode.NONE) {
        const card = this.hand.splice(cardIndex, 1)[0];
        if (card.isJolly) {
            card.setJollyMode(jollyMode);
        }
        return card;
    }
}

export class GameManager {
    constructor(players) {
        this.players = players;
        this.deck = new Deck();
        this.state = GameState.INIT;
        this.roundSequence = [5, 4, 3, 2, 1];
        this.roundIdx = 0;

        // Track the current turn within bidding or playing
        this.currentPlayerTurnIdx = 0;
        this.currentTrickCards = {}; // { playerId: Card }
        this.trickStarterIdx = 0; // Chi inizia la presa
    }

    getDealAmount() {
        return this.roundSequence[this.roundIdx % this.roundSequence.length];
    }

    isBlindRound() {
        return this.getDealAmount() === 1;
    }

    getActivePlayers() {
        return this.players.filter(p => p.lives > 0);
    }

    startRound() {
        this.state = GameState.DEALING;
        this.deck.reset();
        const cardsAmount = this.getDealAmount();

        this.getActivePlayers().forEach(p => {
            p.tricksWon = 0;
            p.currentBid = null;
            p.hand = this.deck.draw(cardsAmount);
        });

        this.state = GameState.BIDDING;
        this.bidsPlaced = 0;
        const activeLen = this.getActivePlayers().length;
        this.trickStarterIdx = activeLen > 0 ? this.roundIdx % activeLen : 0;
        this.currentPlayerTurnIdx = this.trickStarterIdx;
    }

    validateBid(playerId, attemptedBid) {
        const totalCards = this.getDealAmount();
        if (attemptedBid < 0 || attemptedBid > totalCards) {
            return { valid: false, message: "Dichiarazione fuori range." };
        }

        const active = this.getActivePlayers();
        // L'ultimo a dichiarare è quello al momento in cui bidsPlaced è length - 1
        const isLastPlayer = (this.bidsPlaced === active.length - 1);

        if (!isLastPlayer) return { valid: true };

        const sumExistingBids = active.filter(p => p.id !== playerId && p.currentBid !== null).reduce((sum, p) => sum + p.currentBid, 0);

        if (sumExistingBids + attemptedBid === totalCards) {
            return { valid: false, message: `Vincolo matematico! La somma totale non può essere pari a ${totalCards}. Scegli un altro valore.` };
        }

        return { valid: true };
    }

    resolveTrick() {
        let winnerId = null;
        let maxPower = -Infinity;

        for (const [playerId, card] of Object.entries(this.currentTrickCards)) {
            const power = card.getPower();
            if (power > maxPower) {
                maxPower = power;
                winnerId = playerId;
            }
        }

        const winner = this.players.find(p => p.id === winnerId);
        if (winner) {
            winner.tricksWon += 1;
        }

        // Reset per la prossima presa
        this.currentTrickCards = {};

        return winner;
    }

    applyScoring() {
        this.state = GameState.SCORING;

        this.getActivePlayers().forEach(p => {
            const livesLost = Math.abs(p.currentBid - p.tricksWon);
            p.lives = Math.max(0, p.lives - livesLost);
        });

        if (this.getActivePlayers().length <= 1) {
            this.state = GameState.GAME_OVER;
        } else {
            this.roundIdx += 1;
        }
    }
}
