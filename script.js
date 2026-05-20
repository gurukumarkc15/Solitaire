
// ---------------- CONFIG ----------------
const suits = ["spades", "hearts", "diamonds", "clubs"];
const values = ["ace", "2", "3", "4", "5", "6", "7", "8", "9", "10", "jack", "queen", "king"];

let deck = [];
let tableau = [[], [], [], [], [], [], []];
let stock = [];
let waste = [];
let foundations = { spades: [], hearts: [], diamonds: [], clubs: [] };
let history = [];
let moves = 0;
let time = 0;
let timerInterval;

// ---------------- SOUND ----------------
const SOUNDS = {
    flip: 'sounds/card-flip.mp3',
    move: 'sounds/card-move.mp3',
    win: 'sounds/card-win.mp3',
    shuffle: 'sounds/card-shuffle.mp3'
};

function playSound(type) {
    const audio = new Audio(SOUNDS[type]);
    audio.volume = 0.5;
    audio.play().catch(e => console.log("Sound blocked"));
}

//----------------- TIMER ----------------
function startTimer() {
    clearInterval(timerInterval);
    time = 0;
    updateHUD();
    timerInterval = setInterval(() => {
        time++;
        updateHUD();
    }, 1000);
}

function updateHUD() {
    let min = String(Math.floor(time / 60)).padStart(2, '0');
    let sec = String(time % 60).padStart(2, '0');
    document.getElementById("timer").innerText = `${min}:${sec}`;
    document.getElementById("moves").innerText = moves;
}

// ---------------- INIT ----------------
function newGame() {
    document.getElementById("winOverlay").classList.remove("active");

    deck = [];
    tableau = [[], [], [], [], [], [], []];
    stock = [];
    waste = [];
    foundations = { spades: [], hearts: [], diamonds: [], clubs: [] };
    history = [];
    moves = 0;

    for (let s of suits) {
        for (let v of values) {
            deck.push({
                suit: s,
                value: v,
                faceUp: false,
                image: `images/cards/${v}_of_${s}.png`
            });
        }
    }

    shuffle(deck);
    playSound('shuffle');
    deal();  //animated deal
    startTimer();
}

// ---------------- SHUFFLE ----------------
function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        let j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
}

// ---------------- DEAL WITH ANIMATION ----------------
function deal() {
    let i = 0;

    function dealStep(col, row) {
        if (col >= 7) {
            stock = deck.slice(i);
            renderAll();
            return;
        }

        if (row <= col) {
            let card = deck[i++];
            if (row === col) card.faceUp = true;

            tableau[col].push(card);

            renderAll();
            playSound('flip');

            setTimeout(() => {
                dealStep(col, row + 1);
            }, 70); // speed (adjust if needed)

        } else {
            dealStep(col + 1, 0);
        }
    }

    dealStep(0, 0);
}

//---------------- RENDER ----------------
function renderAll() {
    renderTableau();
    renderStock();
    renderWaste();
    renderFoundations();
    checkWinCondition();
}

function renderTableau() {
    const el = document.getElementById("tableau");
    el.innerHTML = "";

    tableau.forEach((col, cIndex) => {
        let colDiv = document.createElement("div");
        colDiv.className = "column";

        colDiv.addEventListener("dragover", e => e.preventDefault());
        colDiv.addEventListener("drop", e => {
            e.preventDefault();
            const data = JSON.parse(e.dataTransfer.getData("text"));
            moveCard(data, cIndex);
        });

        col.forEach((card, i) => {
            let c = document.createElement("div");
            c.className = "card";

            c.style.backgroundImage = `url(${card.faceUp ? card.image : 'images/cards/card_back.png'})`;

            if (card.faceUp) {
                c.draggable = true;

                c.addEventListener("dragstart", e => {
                    e.dataTransfer.setData("text", JSON.stringify({ from: "tableau", col: cIndex, index: i }));
                });

                c.ondblclick = () => autoMove(card, { from: "tableau", col: cIndex, index: i });
            }

            colDiv.appendChild(c);
        });

        el.appendChild(colDiv);
    });
}

function renderStock() {
    const el = document.getElementById("stock");

    el.style.backgroundImage = stock.length > 0
        ? "url(images/cards/card_back.png)"
        : "none";

    el.innerHTML = stock.length === 0 ? "↻" : "";

    el.onclick = () => {
        saveState();

        if (stock.length > 0) {
            let c = stock.pop();
            c.faceUp = true;
            waste.push(c);
        } else {
            stock = waste.reverse();
            stock.forEach(c => c.faceUp = false);
            waste = [];
        }

        moves++;
        playSound('flip');
        renderAll();
    };
}

function renderWaste() {
    const el = document.getElementById("waste");
    el.innerHTML = "";

    if (waste.length === 0) return;

    let c = waste[waste.length - 1];
    let div = document.createElement("div");

    div.className = "card";
    div.style.backgroundImage = `url(${c.image})`;
    div.draggable = true;

    div.addEventListener("dragstart", e => {
        e.dataTransfer.setData("text", JSON.stringify({ from: "waste" }));
    });

    div.ondblclick = () => autoMove(c, { from: "waste" });

    el.appendChild(div);
}

function renderFoundations() {
    suits.forEach(suit => {
        let el = document.getElementById(suit);
        let pile = foundations[suit];

        if (pile.length > 0) {
            el.style.backgroundImage = `url(${pile[pile.length - 1].image})`;
            el.innerHTML = "";
        } else {
            el.style.backgroundImage = "none";
            el.innerHTML = suit[0].toUpperCase();
        }

        el.addEventListener("dragover", e => e.preventDefault());
        el.addEventListener("drop", e => {
            e.preventDefault();
            const data = JSON.parse(e.dataTransfer.getData("text"));
            moveToFoundation(data, suit);
        });
    });
}

// ---------------- RULES ----------------
function getColor(c) {
    return (c.suit === "hearts" || c.suit === "diamonds") ? "red" : "black";
}

function canStack(a, b) {
    if (!b) return a.value === "king";
    return getColor(a) !== getColor(b) &&
           values.indexOf(a.value) === values.indexOf(b.value) - 1;
}

function canFoundation(c, pile) {
    if (pile.length === 0) return c.value === "ace";
    const top = pile[pile.length - 1];
    return c.suit === top.suit &&
           values.indexOf(c.value) === values.indexOf(top.value) + 1;
}

// ---------------- MOVES ----------------
function moveCard(data, toCol) {
    let sourcePile = data.from === "waste" ? waste : tableau[data.col];
    let card = data.from === "waste" ? sourcePile[sourcePile.length - 1] : sourcePile[data.index];
    let target = tableau[toCol][tableau[toCol].length - 1];

    if (!canStack(card, target)) return;

    saveState();

    if (data.from === "waste") {
        waste.pop();
        tableau[toCol].push(card);
    } else {
        let moving = sourcePile.splice(data.index);
        tableau[toCol] = tableau[toCol].concat(moving);
        if (sourcePile.length) sourcePile[sourcePile.length - 1].faceUp = true;
    }

    moves++;
    playSound('move');
    renderAll();
}

function moveToFoundation(data, suit) {
    let sourcePile = data.from === "waste" ? waste : tableau[data.col];
    let card = sourcePile[sourcePile.length - 1];

    if (!canFoundation(card, foundations[suit])) return;

    saveState();
    sourcePile.pop();

    if (data.from === "tableau" && sourcePile.length) {
        sourcePile[sourcePile.length - 1].faceUp = true;
    }

    foundations[suit].push(card);

    moves++;
    playSound('move');
    renderAll();
}

function autoMove(card, data) {
    for (let s of suits) {
        if (canFoundation(card, foundations[s])) {
            moveToFoundation(data, s);
            return;
        }
    }
}

// ---------------- UNDO ----------------
function saveState() {
    history.push(JSON.stringify({ tableau, stock, waste, foundations, moves, time }));
}

function undoMove() {
    if (!history.length) return;

    let prev = JSON.parse(history.pop());
    tableau = prev.tableau;
    stock = prev.stock;
    waste = prev.waste;
    foundations = prev.foundations;
    moves = prev.moves;
    time = prev.time;

    renderAll();
}

// ---------------- WIN ----------------
function checkWinCondition() {
    const total = Object.values(foundations).reduce((a, p) => a + p.length, 0);

    if (total === 52) {
        clearInterval(timerInterval);
        document.getElementById("winOverlay").classList.add("active");
        playSound('win');
    }
}

// ---------------- START ----------------
newGame();