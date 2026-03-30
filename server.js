import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { GameManager, Player, GameState, JollyMode } from './Engine.js';

const app = express();
app.use(cors());

const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const rooms = new Map();

function generateCode() {
    return Math.random().toString(36).substring(2, 6).toUpperCase();
}

function broadcastState(code) {
    const room = rooms.get(code);
    if (!room) return;

    for (const [socketId] of Object.entries(room.sockets)) {
        const stateForPlayer = {
            state: room.game.state,
            roundIdx: room.game.roundIdx,
            dealAmount: room.game.getDealAmount(),
            currentPlayerTurnIdx: room.game.currentPlayerTurnIdx,
            trickStarterIdx: room.game.trickStarterIdx,
            bidsPlaced: room.game.bidsPlaced,
            currentTrickCards: room.game.currentTrickCards,
            isBlindRound: room.game.isBlindRound(),
            players: room.game.players.map(p => {
                const isMe = p.id === socketId;
                let hand = p.hand;

                const isBlindRound = room.game.isBlindRound();
                if (room.game.state === GameState.PLAYING || room.game.state === GameState.BIDDING) {
                    if (isBlindRound && isMe) hand = p.hand.map(c => ({ hidden: true }));
                    if (!isBlindRound && !isMe) hand = p.hand.map(c => ({ hidden: true }));
                } else if (room.game.state === GameState.DEALING) {
                    hand = p.hand.map(c => ({ hidden: true }));
                }

                return {
                    id: p.id,
                    name: p.name,
                    isBot: p.isBot,
                    lives: p.lives,
                    currentBid: p.currentBid,
                    tricksWon: p.tricksWon,
                    hand: hand
                };
            })
        };

        io.to(socketId).emit('sync_state', stateForPlayer);
    }
}

function checkBotTurn(code) {
    const room = rooms.get(code);
    if (!room) return;
    const game = room.game;

    if (room.botTimeout) clearTimeout(room.botTimeout);

    const active = game.getActivePlayers();
    if (active.length === 0) return;

    const currentPlayer = active[game.currentPlayerTurnIdx];
    if (!currentPlayer || !currentPlayer.isBot) return;

    if (game.state === GameState.BIDDING) {
        room.botTimeout = setTimeout(() => {
            let attempt = Math.floor(Math.random() * (game.getDealAmount() + 1));
            while (!game.validateBid(currentPlayer.id, attempt).valid) {
                attempt = Math.floor(Math.random() * (game.getDealAmount() + 1));
            }
            currentPlayer.currentBid = attempt;
            game.bidsPlaced++;

            if (game.bidsPlaced >= active.length) {
                game.state = GameState.PLAYING;
                game.currentPlayerTurnIdx = game.trickStarterIdx;
            } else {
                game.currentPlayerTurnIdx = (game.currentPlayerTurnIdx + 1) % active.length;
            }

            broadcastState(code);
            checkBotTurn(code);
        }, 1500);
    } else if (game.state === GameState.PLAYING) {
        room.botTimeout = setTimeout(() => {
            if (currentPlayer.hand.length > 0) {
                const c_idx = Math.floor(Math.random() * currentPlayer.hand.length);
                const playedCard = currentPlayer.playCard(c_idx);
                game.currentTrickCards[currentPlayer.id] = playedCard;

                if (playedCard.isJolly) {
                    io.to(code).emit('audio_event', 'eagle');
                }

                const cardsPlayed = Object.keys(game.currentTrickCards).length;
                if (cardsPlayed >= active.length) {
                    game.currentPlayerTurnIdx = -1;
                    broadcastState(code);

                    room.botTimeout = setTimeout(() => {
                        const winner = game.resolveTrick();
                        if (active[0].hand.length === 0) {
                            game.applyScoring();
                            game.currentPlayerTurnIdx = 0;
                        } else {
                            const wIdx = active.findIndex(p => p.id === winner.id);
                            game.currentPlayerTurnIdx = wIdx !== -1 ? wIdx : 0;
                        }
                        broadcastState(code);
                        checkBotTurn(code);
                    }, 2500);
                } else {
                    game.currentPlayerTurnIdx = (game.currentPlayerTurnIdx + 1) % active.length;
                    broadcastState(code);
                    checkBotTurn(code);
                }
            }
        }, 2000);
    }
}

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('create_room', ({ playerName }, callback) => {
        const code = generateCode();
        const p1 = new Player(socket.id, playerName, false, 3);
        const game = new GameManager([p1]);

        rooms.set(code, {
            code,
            game,
            sockets: { [socket.id]: p1 }
        });

        socket.join(code);
        callback({ success: true, code });
        broadcastState(code);
    });

    socket.on('join_room', ({ code, playerName }, callback) => {
        code = code.toUpperCase();
        const room = rooms.get(code);
        if (!room) return callback({ success: false, message: 'Stanza inesistente.' });
        if (room.game.state !== GameState.INIT) return callback({ success: false, message: 'Partita già in corso.' });
        if (room.game.players.length >= 4) return callback({ success: false, message: 'Stanza piena.' });

        const p = new Player(socket.id, playerName, false, 3);
        room.game.players.push(p);
        room.sockets[socket.id] = p;
        socket.join(code);

        callback({ success: true, code });
        broadcastState(code);
    });

    socket.on('start_game', ({ code }) => {
        const room = rooms.get(code);
        if (room && room.game.players[0].id === socket.id) {
            const botNames = ["Gennaro (Bot)", "Carmela (Bot)", "Ciro (Bot)", "Don Alfonso (Bot)"];
            let b = 0;
            while (room.game.players.length < 4) {
                const bId = 'bot_' + Math.random().toString(36).substring(2);
                room.game.players.push(new Player(bId, botNames[b], true, 3));
                b++;
            }

            room.game.startRound();
            broadcastState(code);
            checkBotTurn(code);
        }
    });

    socket.on('human_bid', ({ code, amount }, callback) => {
        const room = rooms.get(code);
        if (!room) return;
        const game = room.game;

        const active = game.getActivePlayers();
        const p = active[game.currentPlayerTurnIdx];
        if (p && p.id === socket.id) {
            const res = game.validateBid(socket.id, amount);
            if (res.valid) {
                p.currentBid = amount;
                game.bidsPlaced++;
                if (game.bidsPlaced >= active.length) {
                    game.state = GameState.PLAYING;
                    game.currentPlayerTurnIdx = game.trickStarterIdx;
                } else {
                    game.currentPlayerTurnIdx = (game.currentPlayerTurnIdx + 1) % active.length;
                }
                broadcastState(code);
                checkBotTurn(code);
            }
            if (callback) callback(res);
        }
    });

    socket.on('human_play_card', ({ code, idx, jollyMode }) => {
        const room = rooms.get(code);
        if (!room) return;
        const game = room.game;

        const active = game.getActivePlayers();
        const p = active[game.currentPlayerTurnIdx];
        if (p && p.id === socket.id) {
            const played = p.playCard(idx, jollyMode || JollyMode.NONE);
            game.currentTrickCards[p.id] = played;

            if (played.isJolly) {
                io.to(code).emit('audio_event', 'eagle');
            }

            const cardsPlayed = Object.keys(game.currentTrickCards).length;
            if (cardsPlayed >= active.length) {
                game.currentPlayerTurnIdx = -1;
                broadcastState(code);

                room.botTimeout = setTimeout(() => {
                    const winner = game.resolveTrick();
                    if (p.hand.length === 0) {
                        game.applyScoring();
                        game.currentPlayerTurnIdx = 0;
                    } else {
                        const wIdx = active.findIndex(x => x.id === winner.id);
                        game.currentPlayerTurnIdx = wIdx !== -1 ? wIdx : 0;
                    }
                    broadcastState(code);
                    checkBotTurn(code);
                }, 2500);
            } else {
                game.currentPlayerTurnIdx = (game.currentPlayerTurnIdx + 1) % active.length;
                broadcastState(code);
                checkBotTurn(code);
            }
        }
    });

    socket.on('next_round', ({ code }) => {
        const room = rooms.get(code);
        if (room && room.game.players[0].id === socket.id) {
            room.game.startRound();
            broadcastState(code);
            checkBotTurn(code);
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
    });
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
    console.log(`Backend server listening on *:${PORT}`);
});
