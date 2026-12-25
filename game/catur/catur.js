/* JavaScript Catur — aturan dan interaksi papan. */
"use strict";

// ============================================================
// CATUR MOBILE
// - Semua HTML + CSS + JS sudah digabung jadi satu file.
// - Papan TIDAK ikut berputar.
// - Hanya bidak yang berputar 180° setiap pergantian giliran.
//
// ATURAN YANG SUDAH ADA:
// - Gerakan semua bidak (raja, ratu, benteng, gajah, kuda, pion)
// - Tanpa skak paksa: raja boleh dibiarkan terancam, dan raja bisa
//   dimakan. Raja dimakan = permainan selesai.
// - Pat (tidak ada langkah sama sekali) = remis
// - Rokade (kecil dan besar)
// - En passant
// - Promosi pion (ratu, benteng, gajah, kuda)
// - Remis: bahan tidak cukup, posisi sama 3x, 50 langkah
// ============================================================

const boardElement = document.getElementById("board");
const turnLabel = document.getElementById("turnLabel");

const promoOverlay = document.getElementById("promoOverlay");
const promoDialog = document.getElementById("promoDialog");
const promoOptions = document.getElementById("promoOptions");

const gameOverOverlay = document.getElementById("gameOverOverlay");
const rulesOverlay = document.getElementById("rulesOverlay");

const pieceSymbols = {
    white: {
        king: "♔",
        queen: "♕",
        rook: "♖",
        bishop: "♗",
        knight: "♘",
        pawn: "♙"
    },
    black: {
        king: "♚",
        queen: "♛",
        rook: "♜",
        bishop: "♝",
        knight: "♞",
        pawn: "♟"
    }
};

const promotionChoices = [
    { type: "queen", name: "Ratu" },
    { type: "rook", name: "Benteng" },
    { type: "bishop", name: "Gajah" },
    { type: "knight", name: "Kuda" }
];

let board = [];
let turn = "white";
let selected = null;
let history = [];

// 0 = posisi awal, 180 = setelah hitam jalan, 360 = putih, dst.
let pieceRotation = 0;

let showCoordinates = true;
let animating = false;

// ---- State aturan catur ----

// Hak rokade: k = sisi raja (kecil), q = sisi ratu (besar)
let castling = null;

// Kotak yang dilewati pion setelah maju dua (target en passant)
let enPassant = null;

// Jumlah setengah-langkah sejak pion bergerak / ada bidak termakan
let halfmoveClock = 0;

// Hitungan kemunculan setiap posisi (untuk remis 3x)
let positionCounts = {};

// Langkah terakhir (untuk sorotan)
let lastMove = null;

// Pion yang menunggu dipilih hasil promosinya
let pendingPromotion = null;

// Status akhir permainan
let gameOver = false;
let gameResult = null;

let gameOverTimer = null;


// ============================================================
// HELPER
// ============================================================

function opposite(color) {
    return color === "white" ? "black" : "white";
}

function colorOf(piece) {
    return piece ? piece.split("-")[0] : null;
}

function typeOf(piece) {
    return piece ? piece.split("-")[1] : null;
}

function inBounds(row, col) {
    return row >= 0 && row < 8 && col >= 0 && col < 8;
}

function copyBoard(b) {
    return b.map(row => [...row]);
}


// ============================================================
// RESET GAME
// ============================================================

function resetGame() {
    board = [
        [
            "black-rook",
            "black-knight",
            "black-bishop",
            "black-queen",
            "black-king",
            "black-bishop",
            "black-knight",
            "black-rook"
        ],
        [
            "black-pawn", "black-pawn", "black-pawn", "black-pawn",
            "black-pawn", "black-pawn", "black-pawn", "black-pawn"
        ],
        [null, null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null, null],
        [
            "white-pawn", "white-pawn", "white-pawn", "white-pawn",
            "white-pawn", "white-pawn", "white-pawn", "white-pawn"
        ],
        [
            "white-rook",
            "white-knight",
            "white-bishop",
            "white-queen",
            "white-king",
            "white-bishop",
            "white-knight",
            "white-rook"
        ]
    ];

    turn = "white";
    selected = null;
    history = [];
    pieceRotation = 0;
    animating = false;

    castling = {
        white: { k: true, q: true },
        black: { k: true, q: true }
    };
    enPassant = null;
    halfmoveClock = 0;
    lastMove = null;
    pendingPromotion = null;
    gameOver = false;
    gameResult = null;

    clearTimeout(gameOverTimer);

    positionCounts = {};
    positionCounts[positionKey()] = 1;

    hideOverlay(promoOverlay);
    hideOverlay(gameOverOverlay);
    hideOverlay(rulesOverlay);

    drawBoard();
    updateTurn();
}


// ============================================================
// DRAW BOARD
// ============================================================

function drawBoard() {
    boardElement.innerHTML = "";

    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {

            const square = document.createElement("div");

            square.className =
                "square " +
                ((row + col) % 2 === 0 ? "light" : "dark");

            square.dataset.row = row;
            square.dataset.col = col;

            // Koordinat file
            if (showCoordinates && row === 7) {
                const file = document.createElement("span");
                file.className = "coord-file";
                file.textContent = String.fromCharCode(97 + col);

                // Koordinat tetap tegak.
                file.style.transform = `rotateZ(${-pieceRotation}deg)`;

                square.appendChild(file);
            }

            // Koordinat rank
            if (showCoordinates && col === 0) {
                const rank = document.createElement("span");
                rank.className = "coord-rank";
                rank.textContent = 8 - row;

                // Koordinat tetap tegak.
                rank.style.transform = `rotateZ(${-pieceRotation}deg)`;

                square.appendChild(rank);
            }

            // Langkah terakhir
            if (
                lastMove &&
                (
                    (lastMove.from.row === row && lastMove.from.col === col) ||
                    (lastMove.to.row === row && lastMove.to.col === col)
                )
            ) {
                square.classList.add("last");
            }

            // Kotak dipilih
            if (
                selected &&
                selected.row === row &&
                selected.col === col
            ) {
                square.classList.add("selected");
            }

            // Bidak
            const currentPiece = board[row][col];

            if (currentPiece) {
                const [color, type] = currentPiece.split("-");

                const pieceElement = document.createElement("span");
                pieceElement.className = `piece ${color}`;
                pieceElement.textContent = pieceSymbols[color][type];
                pieceElement.dataset.type = type;

                // Hanya bidak yang diputar.
                pieceElement.style.transform =
                    `rotateZ(${pieceRotation}deg)`;

                square.appendChild(pieceElement);
            }

            square.addEventListener("click", () => clickSquare(row, col));

            boardElement.appendChild(square);
        }
    }
}


// ============================================================
// UPDATE TURN
// ============================================================

function updateTurn() {
    if (gameOver && gameResult) {
        turnLabel.textContent = gameResult.label;
        return;
    }

    const name = turn === "white" ? "PUTIH" : "HITAM";

    turnLabel.textContent = `GILIRAN: ${name}`;
}


// ============================================================
// CLICK SQUARE
// ============================================================

function clickSquare(row, col) {
    if (animating || gameOver || pendingPromotion) return;

    const targetPiece = board[row][col];

    // Belum ada bidak yang dipilih.
    if (!selected) {
        if (!targetPiece) return;

        const [color] = targetPiece.split("-");

        if (color !== turn) return;

        selected = { row, col };
        drawBoard();
        return;
    }

    // Klik bidak sendiri untuk pindah pilihan.
    if (targetPiece) {
        const [color] = targetPiece.split("-");

        if (color === turn) {
            selected = { row, col };
            drawBoard();
            return;
        }
    }

    // Coba gerakkan bidak.
    const kind = getLegalMoveKind(selected.row, selected.col, row, col);

    if (kind) {
        executeMove(selected.row, selected.col, row, col, kind);
        return;
    }

    // Klik kosong/tidak valid -> batalkan pilihan.
    selected = null;
    drawBoard();
}


// ============================================================
// JALANKAN LANGKAH
// ============================================================

function executeMove(r1, c1, r2, c2, kind) {
    saveHistory();

    const piece = board[r1][c1];
    const [color, type] = piece.split("-");

    const isCapture = !!board[r2][c2] || kind === "enpassant";

    board = applyMove(board, r1, c1, r2, c2, kind);

    updateCastlingRights(piece, r1, c1, r2, c2);

    // Target en passant hanya ada tepat setelah pion maju dua kotak.
    if (type === "pawn" && Math.abs(r2 - r1) === 2) {
        enPassant = { row: (r1 + r2) / 2, col: c1 };
    } else {
        enPassant = null;
    }

    // Aturan 50 langkah.
    if (type === "pawn" || isCapture) {
        halfmoveClock = 0;
    } else {
        halfmoveClock++;
    }

    lastMove = {
        from: { row: r1, col: c1 },
        to: { row: r2, col: c2 }
    };

    selected = null;

    // Promosi pion: tunggu pemain memilih bidak.
    const promotionRow = color === "white" ? 0 : 7;

    if (type === "pawn" && r2 === promotionRow) {
        pendingPromotion = { row: r2, col: c2, color };
        drawBoard();
        showPromotionDialog(color);
        return;
    }

    finishMove();
}

function updateCastlingRights(piece, r1, c1, r2, c2) {
    const [color, type] = piece.split("-");

    // Raja bergerak -> kehilangan dua hak rokade.
    if (type === "king") {
        castling[color].k = false;
        castling[color].q = false;
    }

    // Benteng bergerak dari sudut, atau sudut dimakan -> hak hilang.
    [[r1, c1], [r2, c2]].forEach(([r, c]) => {
        if (r === 7 && c === 0) castling.white.q = false;
        if (r === 7 && c === 7) castling.white.k = false;
        if (r === 0 && c === 0) castling.black.q = false;
        if (r === 0 && c === 7) castling.black.k = false;
    });
}


// ============================================================
// PROMOSI PION
// ============================================================

function showPromotionDialog(color) {
    promoOptions.innerHTML = "";

    promotionChoices.forEach(choice => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = `promo-btn for-${color}`;
        button.setAttribute("aria-label", choice.name);

        const symbol = document.createElement("span");
        symbol.className = "promo-symbol";
        symbol.textContent = pieceSymbols[color][choice.type];

        const name = document.createElement("span");
        name.className = "promo-name";
        name.textContent = choice.name;

        button.appendChild(symbol);
        button.appendChild(name);

        button.addEventListener("click", () => choosePromotion(choice.type));

        promoOptions.appendChild(button);
    });

    // Dialog menghadap pemain yang sedang jalan.
    promoDialog.classList.toggle("flip", color === "black");

    showOverlay(promoOverlay);
}

function choosePromotion(type) {
    if (!pendingPromotion) return;

    const { row, col, color } = pendingPromotion;

    board[row][col] = `${color}-${type}`;
    pendingPromotion = null;

    hideOverlay(promoOverlay);

    finishMove();
}


// ============================================================
// SELESAIKAN LANGKAH -> GANTI GILIRAN + CEK HASIL
// ============================================================

function finishMove() {
    turn = opposite(turn);

    const key = positionKey();
    positionCounts[key] = (positionCounts[key] || 0) + 1;

    const result = evaluateGame(key);

    if (result) {
        gameOver = true;
        gameResult = result;
    }

    drawBoard();
    updateTurn();
    rotatePieces();

    if (gameOver) {
        // Beri waktu sebentar untuk melihat posisi akhir.
        gameOverTimer = setTimeout(showGameOver, 700);
    }
}

function evaluateGame(key) {
    // Raja pemain yang akan jalan sudah dimakan -> lawannya menang.
    if (!findKing(board, turn)) {
        const winner = opposite(turn);
        const winnerName = winner === "white" ? "Putih" : "Hitam";

        return {
            label: `${winnerName.toUpperCase()} MENANG`,
            title: "RAJA DIMAKAN!",
            text: `${winnerName} menang.`
        };
    }

    // Tidak ada langkah sama sekali: remis (pat).
    if (!hasAnyLegalMove(turn)) {
        return {
            label: "REMIS",
            title: "REMIS",
            text: "Pat (stalemate): pemain yang jalan tidak punya " +
                  "langkah sama sekali."
        };
    }

    if (hasInsufficientMaterial(board)) {
        return {
            label: "REMIS",
            title: "REMIS",
            text: "Bidak yang tersisa tidak cukup untuk memakan raja lawan."
        };
    }

    if (positionCounts[key] >= 3) {
        return {
            label: "REMIS",
            title: "REMIS",
            text: "Posisi yang sama muncul tiga kali."
        };
    }

    if (halfmoveClock >= 100) {
        return {
            label: "REMIS",
            title: "REMIS",
            text: "50 langkah tanpa pion bergerak atau bidak termakan."
        };
    }

    return null;
}


// ============================================================
// PUTAR BIDAK SAJA 180°
// ============================================================

function rotatePieces() {
    animating = true;

    pieceRotation += 180;

    const pieces = boardElement.querySelectorAll(".piece");

    pieces.forEach(piece => {
        piece.style.transform = `rotateZ(${pieceRotation}deg)`;
    });

    const coords = boardElement.querySelectorAll(
        ".coord-file, .coord-rank"
    );

    coords.forEach(coord => {
        coord.style.transform = `rotateZ(${-pieceRotation}deg)`;
    });

    setTimeout(() => {
        animating = false;
    }, 500);
}


// ============================================================
// CHESS RULES - GERAKAN BIDAK
// ============================================================

// Apakah bidak di (r1,c1) MENYERANG kotak (r2,c2)?
// Hanya geometri gerakan, tanpa peduli isi kotak tujuan.
// (Pion menyerang diagonal, bukan lurus.)
function attacks(b, r1, c1, r2, c2) {
    const piece = b[r1][c1];

    if (!piece) return false;
    if (r1 === r2 && c1 === c2) return false;

    const [color, type] = piece.split("-");

    const dr = r2 - r1;
    const dc = c2 - c1;

    const adr = Math.abs(dr);
    const adc = Math.abs(dc);

    switch (type) {
        case "pawn":
            return dr === (color === "white" ? -1 : 1) && adc === 1;

        case "king":
            return adr <= 1 && adc <= 1;

        case "knight":
            return (
                (adr === 2 && adc === 1) ||
                (adr === 1 && adc === 2)
            );

        case "rook":
            return (dr === 0 || dc === 0) && clearPath(b, r1, c1, r2, c2);

        case "bishop":
            return adr === adc && clearPath(b, r1, c1, r2, c2);

        case "queen":
            return (
                (dr === 0 || dc === 0 || adr === adc) &&
                clearPath(b, r1, c1, r2, c2)
            );
    }

    return false;
}

function findKing(b, color) {
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (b[r][c] === `${color}-king`) {
                return { row: r, col: c };
            }
        }
    }

    return null;
}

// Jenis langkah menurut gerakan bidak SAJA (belum cek keamanan raja):
// null | "normal" | "enpassant" | "castle"
function getMoveKind(b, r1, c1, r2, c2) {
    if (!inBounds(r1, c1) || !inBounds(r2, c2)) return null;
    if (r1 === r2 && c1 === c2) return null;

    const movingPiece = b[r1][c1];

    if (!movingPiece) return null;

    const [color, type] = movingPiece.split("-");

    const target = b[r2][c2];

    // Tidak boleh makan bidak sendiri.
    if (target && colorOf(target) === color) {
        return null;
    }

    const dr = r2 - r1;
    const dc = c2 - c1;

    const adc = Math.abs(dc);

    // PAWN
    if (type === "pawn") {
        const direction = color === "white" ? -1 : 1;
        const startRow = color === "white" ? 6 : 1;

        // Maju satu.
        if (dc === 0 && dr === direction && !target) {
            return "normal";
        }

        // Maju dua dari posisi awal.
        if (
            dc === 0 &&
            r1 === startRow &&
            dr === direction * 2 &&
            !target &&
            !b[r1 + direction][c1]
        ) {
            return "normal";
        }

        // Makan diagonal.
        if (adc === 1 && dr === direction && target) {
            return "normal";
        }

        // En passant.
        if (
            adc === 1 &&
            dr === direction &&
            !target &&
            enPassant &&
            enPassant.row === r2 &&
            enPassant.col === c2 &&
            b[r1][c2] === `${opposite(color)}-pawn`
        ) {
            return "enpassant";
        }

        return null;
    }

    // KING
    if (type === "king") {
        // Langkah biasa satu kotak.
        if (attacks(b, r1, c1, r2, c2)) {
            return "normal";
        }

        // Rokade.
        const homeRow = color === "white" ? 7 : 0;

        if (dr === 0 && adc === 2 && r1 === homeRow && c1 === 4) {
            return canCastle(b, color, dc > 0 ? "k" : "q") ? "castle" : null;
        }

        return null;
    }

    // KNIGHT / ROOK / BISHOP / QUEEN
    return attacks(b, r1, c1, r2, c2) ? "normal" : null;
}

// Syarat rokade:
// 1. Raja dan benteng belum pernah bergerak
// 2. Tidak ada bidak di antara raja dan benteng
// (Skak tidak dipaksakan, jadi kotak yang diserang tidak dicek.)
function canCastle(b, color, side) {
    if (!castling[color][side]) return false;

    const row = color === "white" ? 7 : 0;
    const rookCol = side === "k" ? 7 : 0;
    const step = side === "k" ? 1 : -1;

    if (b[row][4] !== `${color}-king`) return false;
    if (b[row][rookCol] !== `${color}-rook`) return false;

    for (let c = 4 + step; c !== rookCol; c += step) {
        if (b[row][c]) return false;
    }

    return true;
}

// Terapkan langkah ke SALINAN papan (promosi diurus terpisah).
function applyMove(b, r1, c1, r2, c2, kind) {
    const nb = copyBoard(b);

    nb[r2][c2] = nb[r1][c1];
    nb[r1][c1] = null;

    // En passant: pion lawan yang dimakan ada di samping, bukan di tujuan.
    if (kind === "enpassant") {
        nb[r1][c2] = null;
    }

    // Rokade: pindahkan benteng juga.
    if (kind === "castle") {
        if (c2 > c1) {
            nb[r1][5] = nb[r1][7];
            nb[r1][7] = null;
        } else {
            nb[r1][3] = nb[r1][0];
            nb[r1][0] = null;
        }
    }

    return nb;
}

// Jenis langkah yang boleh dilakukan. Skak TIDAK dipaksakan:
// pemain boleh membiarkan rajanya terancam (dan rajanya bisa dimakan).
function getLegalMoveKind(r1, c1, r2, c2) {
    return getMoveKind(board, r1, c1, r2, c2);
}

function isValidMove(r1, c1, r2, c2) {
    return getLegalMoveKind(r1, c1, r2, c2) !== null;
}

function hasAnyLegalMove(color) {
    for (let r1 = 0; r1 < 8; r1++) {
        for (let c1 = 0; c1 < 8; c1++) {
            if (colorOf(board[r1][c1]) !== color) continue;

            for (let r2 = 0; r2 < 8; r2++) {
                for (let c2 = 0; c2 < 8; c2++) {
                    if (isValidMove(r1, c1, r2, c2)) return true;
                }
            }
        }
    }

    return false;
}


// ============================================================
// CHECK PATH
// ============================================================

function clearPath(b, r1, c1, r2, c2) {
    const dr = Math.sign(r2 - r1);
    const dc = Math.sign(c2 - c1);

    let r = r1 + dr;
    let c = c1 + dc;

    while (r !== r2 || c !== c2) {
        if (b[r][c]) {
            return false;
        }

        r += dr;
        c += dc;
    }

    return true;
}


// ============================================================
// REMIS: BAHAN TIDAK CUKUP
// ============================================================

// Remis otomatis jika tidak ada yang bisa lagi memakan raja lawan:
// - Raja lawan raja
// - Raja + gajah (atau kuda) lawan raja
// - Hanya raja + gajah, semua gajah di warna kotak yang sama
function hasInsufficientMaterial(b) {
    const pieces = [];

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = b[r][c];

            if (piece && typeOf(piece) !== "king") {
                pieces.push({
                    type: typeOf(piece),
                    squareColor: (r + c) % 2
                });
            }
        }
    }

    if (pieces.length === 0) return true;

    if (
        pieces.length === 1 &&
        (pieces[0].type === "bishop" || pieces[0].type === "knight")
    ) {
        return true;
    }

    return (
        pieces.every(p => p.type === "bishop") &&
        pieces.every(p => p.squareColor === pieces[0].squareColor)
    );
}


// ============================================================
// REMIS: POSISI BERULANG
// ============================================================

// Apakah pemain yang jalan benar-benar bisa makan en passant?
// (Hanya dihitung sebagai bagian "posisi" jika memang bisa.)
function enPassantIsCapturable() {
    if (!enPassant) return false;

    const direction = turn === "white" ? -1 : 1;
    const pawnRow = enPassant.row - direction;

    for (const dc of [-1, 1]) {
        const pawnCol = enPassant.col + dc;

        if (!inBounds(pawnRow, pawnCol)) continue;

        if (
            board[pawnRow][pawnCol] === `${turn}-pawn` &&
            getLegalMoveKind(
                pawnRow, pawnCol, enPassant.row, enPassant.col
            ) === "enpassant"
        ) {
            return true;
        }
    }

    return false;
}

// Posisi dianggap sama jika isi papan, giliran, hak rokade,
// dan kemungkinan en passant sama.
function positionKey() {
    const boardText = board
        .map(row => row.map(piece => piece || "-").join(","))
        .join("/");

    const castlingText =
        (castling.white.k ? "K" : "") +
        (castling.white.q ? "Q" : "") +
        (castling.black.k ? "k" : "") +
        (castling.black.q ? "q" : "");

    const epText = enPassantIsCapturable()
        ? `${enPassant.row}${enPassant.col}`
        : "-";

    return `${boardText} ${turn} ${castlingText} ${epText}`;
}


// ============================================================
// HISTORY
// ============================================================

function saveHistory() {
    history.push({
        board: copyBoard(board),
        turn,
        pieceRotation,
        castling: {
            white: { ...castling.white },
            black: { ...castling.black }
        },
        enPassant: enPassant ? { ...enPassant } : null,
        halfmoveClock,
        positionCounts: { ...positionCounts },
        lastMove
    });

    if (history.length > 50) {
        history.shift();
    }
}


// ============================================================
// OVERLAY (promosi, hasil akhir, aturan)
// ============================================================

function showOverlay(element) {
    element.hidden = false;
}

function hideOverlay(element) {
    element.hidden = true;
}

function showGameOver() {
    if (!gameResult) return;

    document.querySelectorAll(".go-title").forEach(el => {
        el.textContent = gameResult.title;
    });

    document.querySelectorAll(".go-text").forEach(el => {
        el.textContent = gameResult.text;
    });

    showOverlay(gameOverOverlay);
}

function newGameRequested() {
    // Minta konfirmasi hanya jika game masih berjalan.
    if (!gameOver && history.length > 0) {
        if (!confirm("Mulai game baru? Permainan saat ini akan hilang.")) {
            return;
        }
    }

    resetGame();
}

document.getElementById("btnNew").addEventListener("click", newGameRequested);

document.getElementById("btnRules").addEventListener("click", () => {
    showOverlay(rulesOverlay);
});

document.getElementById("btnRulesClose").addEventListener("click", () => {
    hideOverlay(rulesOverlay);
});

document.getElementById("btnPlayAgain").addEventListener("click", resetGame);

document.getElementById("btnViewBoard").addEventListener("click", () => {
    hideOverlay(gameOverOverlay);
});

document.addEventListener("keydown", e => {
    if (e.key === "Escape") hideOverlay(rulesOverlay);
});


// ============================================================
// KEYBOARD / TOUCH SAFETY
// ============================================================

document.addEventListener("gesturestart", e => e.preventDefault());
document.addEventListener("gesturechange", e => e.preventDefault());
document.addEventListener("gestureend", e => e.preventDefault());


// ============================================================
// START
// ============================================================

resetGame();
