import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Pass, FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// ───────────────────────── Helpers
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
// Court feet (x lateral, y down-range, z up) -> three.js world (y up, down-range is -z).
const W = (x, y, z) => new THREE.Vector3(x, z, -y);
function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shade(hex, amt) { // lighten (amt > 0) or darken (amt < 0) a #rrggbb colour
  const n = parseInt(hex.slice(1), 16), f = c => Math.round(clamp(amt > 0 ? c + (255 - c) * amt : c * (1 + amt), 0, 255));
  return "#" + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, "0")).join("");
}

// ───────────────────────── Career content
// Twelve courts, each a new location. Higher courts: stronger steady wind, smaller sweet spot, slicker boards,
// better opponents (the aim arrow swings at the same speed on every court). Each court has its own star track: win stars there until it's full (max) to open the next court.
// A win pays the pot (both buy-ins). Tuned with simulated throws: a good player sinks about 40% at the Backyard and
// about 20% on the last courts with the starter bag.
const VENUES = [
  { id: "backyard", name: "Backyard BBQ", sub: "Where it all starts", max: 20, fee: 50, win: 3, loss: 2, swing: 0.55, zone: 0.06, wob: 0.012, cpu: [0.25, 0.16], mu: 0.35, wind: [0, 0], speed: "Normal boards" },
  { id: "tailgate", name: "Tailgate Lot", sub: "Game-day parking lot", max: 50, fee: 200, win: 6, loss: 4, swing: 0.55, zone: 0.052, wob: 0.018, cpu: [0.19, 0.12], mu: 0.33, wind: [0, 1], speed: "Normal boards" },
  { id: "beach", name: "Beach Shack", sub: "Sea breeze and sandy boards", max: 100, fee: 800, win: 9, loss: 6, swing: 0.55, zone: 0.047, wob: 0.024, cpu: [0.16, 0.10], mu: 0.40, wind: [1, 2], speed: "Grippy boards" },
  { id: "brewery", name: "Pizza Patio", sub: "Lunch league on the patio", max: 200, fee: 3000, win: 12, loss: 8, swing: 0.55, zone: 0.043, wob: 0.030, cpu: [0.13, 0.085], mu: 0.30, wind: [1, 3], speed: "Slick boards" },
  { id: "lodge", name: "Mountain Lodge", sub: "Snowfall and frozen fingers", max: 300, fee: 10000, win: 15, loss: 10, swing: 0.55, zone: 0.040, wob: 0.035, cpu: [0.115, 0.072], mu: 0.26, wind: [2, 3], speed: "Icy boards" },
  { id: "bonfire", name: "Golf Club", sub: "The 18th green at Oak Hollow", max: 500, fee: 30000, win: 18, loss: 13, swing: 0.55, zone: 0.038, wob: 0.039, cpu: [0.10, 0.063], mu: 0.36, wind: [2, 4], speed: "Manicured boards" },
  { id: "island", name: "Island Hop", sub: "Throw across the water to the next island", max: 600, fee: 100000, win: 20, loss: 16, swing: 0.55, zone: 0.036, wob: 0.042, cpu: [0.085, 0.052], mu: 0.31, wind: [3, 4], speed: "Sandy boards" },
  { id: "rooftop", name: "City Rooftop", sub: "Rooftop party under the city lights", max: 700, fee: 300000, win: 22, loss: 19, swing: 0.55, zone: 0.035, wob: 0.045, cpu: [0.08, 0.048], mu: 0.29, wind: [3, 5], speed: "Slick boards" },
  { id: "lakeside", soon: true, name: "Lakeside Dock", sub: "Out on the dock, out on the lake", max: 800, fee: 1000000, win: 25, loss: 25, swing: 0.55, zone: 0.034, wob: 0.047, cpu: [0.076, 0.045], mu: 0.33, wind: [4, 5], speed: "Dewy boards" },
  { id: "canyon", soon: true, name: "Block Party", sub: "The whole street is out", max: 900, fee: 3000000, win: 30, loss: 32, swing: 0.55, zone: 0.033, wob: 0.049, cpu: [0.072, 0.042], mu: 0.37, wind: [4, 6], speed: "Street boards" },
  { id: "carnival", soon: true, name: "County Fair", sub: "Ferris wheel and midway games", max: 1000, fee: 10000000, win: 38, loss: 42, swing: 0.55, zone: 0.032, wob: 0.051, cpu: [0.068, 0.039], mu: 0.28, wind: [5, 6], speed: "Fast boards" },
  { id: "stadium", soon: true, name: "Stadium Finals", sub: "The big show, a packed stadium", max: 1100, fee: 30000000, win: 48, loss: 54, swing: 0.55, zone: 0.031, wob: 0.053, cpu: [0.064, 0.036], mu: 0.27, wind: [5, 7], speed: "Fast pro boards" },
];
const pot = v => v.fee * 2;
// Points to win a match: 11 at the first court, 2 more at each court after, 21 at most (practice is always 21).
const winScore = (vi = S.venue) => (S.kind === "career" ? Math.min(21, 11 + 2 * vi) : 21);
const starsForWin = vi => VENUES[vi].win, starsForLoss = vi => VENUES[vi].loss;
// The house covers your Backyard buy-in if you're short, so you can never get stuck.
// Out of coins (less than the first court's buy-in): one Backyard BBQ match a day is on the house, so nobody is ever
// locked out of playing.
const houseCovers = vi => vi === 0 && career.coins < VENUES[0].fee && career.freeDay !== bbDay();
// Beginners play for free (no entry fee and no coin prize; a win still earns stars and a Picnic White can).
const freeEntry = vi => isBeginner() || houseCovers(vi);
const matchPot = () => S.kind === "career" && !S.freeMatch ? pot(venue()) : 0;
// Twenty coin bags. Prices about double each step (100 coins to 100 million), so each court's winnings buy the next tier
// or two; the Gold Standard takes a few wins at the last court. Stats rise gradually; a few mid-price bags are specialists.
const BAGS = [
  { id: "starter", name: "Duck Cloth", price: 0, acc: 1, ctrl: 1, spin: 1, feel: "neutral", c: "#ff4b3a", pattern: "plain" },
  { id: "backyard", name: "Backyard Pro", price: 100, acc: 2, ctrl: 1, spin: 1, feel: "neutral", c: "#ff8a1f", pattern: "stripe" },
  { id: "picnic", name: "Picnic Plaid", price: 220, acc: 1, ctrl: 2, spin: 2, feel: "sticky", c: "#d62828", pattern: "plaid" },
  { id: "lemonade", name: "Lemonade", price: 460, acc: 2, ctrl: 2, spin: 1, feel: "neutral", c: "#f2c230", pattern: "dots" },
  { id: "camo", surf: -1, bounce: -1, name: "Camo Crew", price: 1000, acc: 2, ctrl: 2, spin: 2, feel: "sticky", c: "#5b7a3a", pattern: "camo" },
  { id: "skychev", name: "Sky Chevron", price: 2200, acc: 2, ctrl: 3, spin: 2, feel: "neutral", c: "#2f86ff", pattern: "chevron" },
  { id: "zigzag", name: "Zigzag", price: 4600, acc: 3, ctrl: 2, spin: 2, feel: "fast", c: "#0fb5a5", pattern: "zigzag" },
  { id: "twotone", name: "Two-Tone", price: 10000, acc: 3, ctrl: 3, spin: 2, feel: "neutral", c: "#8a3ffc", pattern: "split" },
  { id: "bullseye", name: "Bullseye", price: 22000, acc: 3, ctrl: 2, spin: 3, feel: "neutral", c: "#e8392b", pattern: "target" },
  { id: "slick", name: "Slick Rick", price: 46000, acc: 3, ctrl: 3, spin: 3, feel: "fast", c: "#a24bff", pattern: "racing" },
  { id: "sticky", name: "Sticky Fingers", price: 100000, acc: 3, ctrl: 4, spin: 3, feel: "sticky", c: "#2fbf71", pattern: "honeycomb" },
  { id: "diamond", name: "Diamond Back", price: 220000, acc: 4, ctrl: 3, spin: 3, feel: "neutral", c: "#1f3a6e", pattern: "diamond" },
  { id: "twister", name: "Twister", price: 460000, acc: 3, ctrl: 3, spin: 5, feel: "neutral", c: "#00b8c8", pattern: "swirl" },
  { id: "thunder", name: "Thunder", price: 1000000, acc: 4, ctrl: 4, spin: 3, feel: "fast", c: "#f2b705", pattern: "bolt" },
  { id: "royal", name: "Royal", price: 2200000, acc: 4, ctrl: 4, spin: 4, feel: "neutral", c: "#6a2c91", pattern: "crown" },
  { id: "laser", name: "Laser", price: 4600000, acc: 5, ctrl: 4, spin: 3, feel: "fast", c: "#ff2e88", pattern: "beams" },
  { id: "midnight", name: "Midnight", price: 10000000, acc: 4, ctrl: 5, spin: 4, feel: "sticky", c: "#14214a", pattern: "starfield" },
  { id: "champion", name: "Champion", price: 22000000, acc: 5, ctrl: 4, spin: 5, feel: "neutral", c: "#c8102e", pattern: "laurel" },
  { id: "platinum", name: "Platinum", price: 46000000, acc: 5, ctrl: 5, spin: 4, feel: "neutral", c: "#9aa4b2", pattern: "pinstripe" },
  { id: "gold", name: "Gold Standard", price: 100000000, acc: 5, ctrl: 5, spin: 5, feel: "neutral", c: "#f2b705", pattern: "star" },
];
// Premium items come only from the Store (real money). Exclusive looks; stats are good but never better than the
// best coin bag, so nobody can buy wins.
const PID = s => "com.lawnchairgames.cornhole." + s;
BAGS.push(
  { id: "firecracker", name: "Firecracker", premium: PID("starterpack"), acc: 3, ctrl: 3, spin: 3, feel: "fast", c: "#e8392b", pattern: "fireworks" },
  { id: "galaxy", name: "Galaxy", premium: PID("set.galaxy"), acc: 4, ctrl: 4, spin: 4, feel: "neutral", c: "#5b3bd6", pattern: "galaxy" },
  { id: "holeinone", name: "Hole-in-One", premium: "bullseye", acc: 4, ctrl: 4, spin: 3, feel: "neutral", c: "#2fbf71", pattern: "flag" }, // won only on Hole-in-One Sunday (Bullseye Bags)
  { id: "inferno", name: "Inferno", premium: PID("set.inferno"), acc: 4, ctrl: 4, spin: 4, feel: "fast", c: "#ff5a00", pattern: "flame" },
  { id: "neonbag", name: "Neon Nights", premium: PID("starterpack"), acc: 3, ctrl: 3, spin: 3, feel: "fast", c: "#141433", pattern: "neon" }, // matches the Neon Nights board
);
// Store products (prices are placeholders until the App Store reports the real, local ones).
// A bought can's coins go by its price (not the court), so it's always worth what it costs: 4,000–8,000 coins a dollar.
const paidCanCoins = it => { const usd = parseFloat(String(it.price).replace(/[^0-9.]/g, "")) || 1; return [Math.round(usd * 4000 / 100) * 100, Math.round(usd * 8000 / 100) * 100]; };
const STORE = [
  { id: PID("coins.small"), kind: "coins", coins: 20000, price: "$0.99", title: "Handful of Coins", icon: "💵", art: "handful" },
  { id: PID("coins.pile"), kind: "coins", coins: 70000, price: "$2.99", title: "Pile of Coins", icon: "🪙", art: "pile" },
  { id: PID("coins.medium"), kind: "coins", coins: 150000, price: "$4.99", title: "Bag of Coins", icon: "💰", art: "bag", tag: "BEST VALUE" },
  { id: PID("coins.large"), kind: "coins", coins: 500000, price: "$9.99", title: "Cooler of Coins", icon: "🧊", art: "cooler" },
  { id: PID("coins.huge"), kind: "coins", coins: 2000000, price: "$19.99", title: "Truckload of Coins", icon: "🛻", art: "truck" },
  { id: PID("coins.vault"), kind: "coins", coins: 6000000, price: "$49.99", title: "Vault of Coins", icon: "🏦" },
  { id: PID("starterpack"), kind: "once", price: "$2.99", title: "Welcome Pack", coins: 25000, caps: 100, can: "gold", grants: ["bag:firecracker", "bag:neonbag", "board:neon"], tag: "WELCOME OFFER", value: "$9.46", off: 68, blurb: "25,000 coins + 100 bottle caps + a Golden Pop can + Firecracker bags + Neon Nights bags and board" },
  { id: PID("set.galaxy"), kind: "once", price: "$4.99", title: "Galaxy Set", grants: ["bag:galaxy", "board:galaxyb", "trail:galaxy"], blurb: "Exclusive Galaxy bags and board, plus the Galaxy trail" },
  { id: PID("set.inferno"), kind: "once", price: "$3.99", title: "Inferno Set", grants: ["bag:inferno", "board:infernob", "trail:fire"], blurb: "Exclusive Inferno bags and board, plus the Fire trail" },
  { id: PID("caps.80"), kind: "caps", caps: 80, price: "$0.99", title: "Handful of Caps" },
  { id: PID("caps.450"), kind: "caps", caps: 450, price: "$4.99", title: "Bucket of Caps", tag: "BEST VALUE" },
  { id: PID("caps.1000"), kind: "caps", caps: 1000, price: "$9.99", title: "Crate of Caps" },
  // Paid cans: each shows its odds and a guaranteed minimum before you buy (App Store rules for random items).
  { id: PID("can.bronze"), kind: "can", can: "bronze", price: "$0.99", title: "Bronze Fizz can", icon: "🥫" },
  { id: PID("can.silver"), kind: "can", can: "silver", price: "$2.99", title: "Silver Splash can", icon: "🥫" },
  { id: PID("can.gold"), kind: "can", can: "gold", price: "$4.99", title: "Golden Pop can", icon: "🥫", tag: "BEST VALUE" },
  { id: PID("can.purple"), kind: "can", can: "purple", price: "$6.99", title: "Royal Purple can", icon: "🥫" },
  { id: PID("can.platinum"), kind: "can", can: "platinum", price: "$8.99", title: "Platinum Sparkle can", icon: "🥫" },
  { id: PID("can.diamond"), kind: "can", can: "diamond", price: "$10.99", title: "Diamond Dazzle can", icon: "🥫" },
  { id: PID("wheel.1"), kind: "spins", spins: 1, price: "$0.99", title: "1 Daily Drop", hidden: true },
  { id: PID("wheel.3"), kind: "spins", spins: 3, price: "$1.99", title: "3 Daily Drops", hidden: true },
  { id: PID("wheel.5"), kind: "spins", spins: 5, price: "$2.99", title: "5 Daily Drops", hidden: true },
  { id: PID("bullseye.1"), kind: "throws", throws: 1, price: "$0.99", title: "1 Bullseye throw", hidden: true },
  { id: PID("bullseye.3"), kind: "throws", throws: 3, price: "$1.99", title: "3 Bullseye throws", hidden: true },
  { id: PID("bullseye.5"), kind: "throws", throws: 5, price: "$2.99", title: "5 Bullseye throws", hidden: true },
  // Tips: nothing to unlock, just a thank-you. Shown only in the Tip Jar popup.
  { id: PID("tip.1"), kind: "tip", price: "$0.99", title: "Lemonade", icon: "🍋", hidden: true },
  { id: PID("tip.3"), kind: "tip", price: "$2.99", title: "Hot Dog", icon: "🌭", hidden: true },
  { id: PID("tip.5"), kind: "tip", price: "$4.99", title: "Burger & Fries", icon: "🍔", hidden: true },
  { id: PID("tip.20"), kind: "tip", price: "$19.99", title: "Backyard BBQ", icon: "🍖", hidden: true },
  { id: PID("tip.50"), kind: "tip", price: "$49.99", title: "New Set of Boards", icon: "🪵", hidden: true },
  { id: PID("tip.100"), kind: "tip", price: "$99.99", title: "Championship Trophy", icon: "🏆", hidden: true },
  { id: PID("trails"), kind: "once", price: "$2.99", title: "Trail Pack", grants: ["trail:ice", "trail:stars", "trail:rainbow"], blurb: "Ice, Stars and Rainbow throw trails" },
];
// Throw effects: a trail behind your bag in flight (shop "Throw" tab).
const TRAILS = [
  { id: "none", name: "No Trail", price: 0, icon: "➖", blurb: "Just the bag" },
  { id: "smoke", name: "Smoke", price: 250, icon: "💨", blurb: "A puff of smoke behind the bag" },
  { id: "sparkle", name: "Sparkle", price: 800, icon: "✨", blurb: "Glittering sparks" },
  { id: "bubbles", name: "Bubbles", price: 2500, icon: "🫧", blurb: "A stream of bubbles" },
  { id: "confetti", name: "Confetti", price: 6000, icon: "🎊", blurb: "Party bits in your colours" },
  { id: "hearts", name: "Hearts", price: 15000, icon: "💖", blurb: "Love every throw" },
  { id: "fire", name: "Fire", price: 40000, icon: "🔥", blurb: "A flaming tail" },
  { id: "ice", name: "Ice", price: 100000, icon: "❄️", blurb: "Frosty crystals" },
  { id: "stars", name: "Stars", price: 250000, icon: "⭐", blurb: "Shooting stars" },
  { id: "lightning", name: "Lightning", price: 600000, icon: "⚡", blurb: "Crackling electricity" },
  { id: "neon", name: "Neon", price: 1500000, icon: "💡", blurb: "A glowing ribbon in your colour" },
  { id: "rainbow", name: "Rainbow", price: 4000000, icon: "🌈", blurb: "Every colour, all the way" },
  { id: "galaxy", name: "Galaxy", price: 10000000, icon: "🌌", blurb: "Stardust and nebula" },
  { id: "gold", name: "Gold Rush", price: 25000000, icon: "💰", blurb: "Spills gold coins" },
  { id: "comet", name: "Comet", price: 60000000, icon: "☄️", blurb: "A blazing comet tail" },
];
// Opponents and the second local player use these.
const RIVAL_BAGS = [
  { id: "rival", name: "Blue Duck", acc: 1, ctrl: 1, spin: 1, feel: "neutral", c: "#2f86ff", pattern: "plain" },
  { id: "rival2", name: "Navy Stripe", acc: 2, ctrl: 2, spin: 2, feel: "neutral", c: "#2456c9", pattern: "stripe" },
  { id: "rival3", name: "Teal Twist", acc: 3, ctrl: 3, spin: 3, feel: "fast", c: "#0f9fb5", pattern: "swirl" },
];
// Twenty coin boards (looks only), on a similar but gentler climb, plus the exclusive Store boards.
// Board traits (different, not better): surf -2 sticky .. +2 slick (how far bags slide), bounce -1 soft .. +1 lively.
const SURF_NAMES = { "-2": "Sticky", "-1": "Grippy", "0": "Normal", "1": "Fast", "2": "Slick" }, BOUNCE_NAMES = { "-1": "Soft", "0": "Normal", "1": "Lively" };
const BASE_R = 0.75;
function applyBoardTraits(d) { T.mu = venue().mu * (1 - 0.09 * (d.surf || 0)); T.rBase = BASE_R + 0.06 * (d.bounce || 0); }
// Boards: most are painted in their owner's two colours (see PALETTE: secondary is the main colour, primary the
// accents). "fixed" boards always look the same for everyone. In the shop, painted boards show random colours (or
// yours, with the "My colours" switch).
const BOARDS = [
  { id: "classic", fixed: true, surf: 0, bounce: 0, name: "Backyard Classic", price: 0, paint: "icon", a: "#d40d0d", b: "#f2e6cc" },
  { id: "redband", surf: 1, bounce: 0, name: "Band", price: 80, paint: "band", a: "#c8102e", b: "#ffffff" },
  { id: "lake", surf: -1, bounce: 1, name: "Fade", price: 180, paint: "fade", a: "#2f86ff", b: "#0fb5a5" },
  { id: "polka", surf: 0, bounce: -1, name: "Polka Party", price: 380, paint: "polka", a: "#ff2e88", b: "#ffffff" },
  { id: "sunburst", surf: 2, bounce: -1, name: "Sunburst", price: 800, paint: "sunburst", a: "#ff8a1f", b: "#ffd84a" },
  { id: "rough", surf: -1, bounce: 0, name: "Rough Checker", price: 1700, paint: "rough", a: "#1f3a6e", b: "#e8392b" },
  { id: "diag", surf: 1, bounce: 1, name: "Diagonal Rush", price: 3600, paint: "diag", a: "#2f86ff", b: "#ffffff" },
  { id: "plaid", surf: -2, bounce: 0, name: "Picnic Plaid", price: 8000, paint: "plaid", a: "#c8102e", b: "#1f3a6e" },
  { id: "sunset", surf: 0, bounce: 1, name: "Topo", price: 17000, paint: "topo", a: "#1f3a6e", b: "#ffd23a" }, // (was Sunset Fade)
  { id: "camo", name: "Camo", price: 36000, paint: "camo", a: "#5b7a3a", b: "#3d5229" },
  { id: "checker", surf: 2, bounce: 0, name: "Checkered Flag", price: 80000, paint: "checker", a: "#111111", b: "#ffffff" },
  { id: "chev", surf: 1, bounce: -1, name: "Chevron Charge", price: 170000, paint: "chev", a: "#ffc93a", b: "#1f3a6e" },
  { id: "waves", surf: -2, bounce: 1, name: "Ocean Waves", price: 360000, paint: "waves", a: "#0b74c9", b: "#7fd8ff" },
  { id: "target", surf: 0, bounce: -1, name: "Bullseye", price: 800000, paint: "target", a: "#e8392b", b: "#ffffff" },
  { id: "split", surf: 1, bounce: 1, name: "Split Decision", price: 1700000, paint: "split", a: "#8a3ffc", b: "#ffc93a" },
  { id: "retro", surf: -1, bounce: 1, name: "Bubbles", price: 3600000, paint: "bubbles", a: "#1f3a6e", b: "#e8392b" }, // (was Retro Rays)
  { id: "midband", name: "Splatter", price: 8000000, paint: "splatter", a: "#1f3a6e", b: "#e8392b" }, // (was Midnight Band)
  { id: "tropic", fixed: true, name: "Tropical", price: 17000000, paint: "waves", a: "#ff2e88", b: "#ffd84a" },
  { id: "stripes", fixed: true, surf: -1, bounce: 0, name: "Stars & Stripes", price: 36000000, paint: "stripes", a: "#c8102e", b: "#ffffff", c: "#1f3a6e" },
  { id: "goldpro", fixed: true, name: "Gold Pro", price: 80000000, paint: "goldstar", a: "#f2b705", b: "#ffffff" }, // matches the Gold Standard bags
  { id: "neon", fixed: true, name: "Neon Nights", premium: PID("starterpack"), paint: "neon", a: "#0d0d1a", b: "#2ef2ff" },
  { id: "galaxyb", fixed: true, name: "Galaxy", premium: PID("set.galaxy"), paint: "galaxy", a: "#140a3a", b: "#b48cff" },
  { id: "infernob", fixed: true, name: "Inferno", premium: PID("set.inferno"), paint: "flames", a: "#1a0a05", b: "#ff7a1a" },
];
// ── Player colours: a primary (your bags) and a secondary (the main colour of your painted boards).
const PALETTE = [["red", "Red", "#e8392b"], ["orange", "Orange", "#ff8a1f"], ["yellow", "Yellow", "#ffd23a"], ["gold", "Gold", "#d4a017"], ["lime", "Lime", "#9bd43c"],
  ["green", "Green", "#22a95a"], ["teal", "Teal", "#0fb5a5"], ["sky", "Sky", "#36a3ff"], ["navy", "Navy", "#1f3a6e"], ["lavender", "Lavender", "#b9a0ff"],
  ["purple", "Purple", "#8a4dff"], ["plum", "Plum", "#5a2a86"], ["pink", "Pink", "#ff3d97"], ["beige", "Beige", "#e8d6ad"], ["tan", "Tan", "#c49a68"],
  ["brown", "Brown", "#7a4a26"], ["black", "Black", "#1d1d24"], ["gray", "Gray", "#7d838e"], ["silver", "Silver", "#c4cad3"], ["white", "White", "#f4f4f6"]];
// Neighbours on the colour wheel look alike on the board, so a colour's neighbours can't be its partner.
const NEAR_COLORS = [["red", "orange"], ["red", "pink"], ["orange", "yellow"], ["orange", "gold"], ["yellow", "gold"], ["yellow", "lime"], ["lime", "green"], ["green", "teal"],
  ["teal", "sky"], ["sky", "navy"], ["navy", "black"], ["navy", "plum"], ["lavender", "purple"], ["lavender", "silver"], ["purple", "plum"], ["purple", "pink"], ["black", "gray"],
  ["gray", "silver"], ["silver", "white"], ["beige", "white"], ["beige", "tan"], ["tan", "gold"], ["tan", "brown"], ["brown", "black"]];
const METAL_COLORS = ["gold", "silver"];
const palHex = id => (PALETTE.find(p => p[0] === id) || PALETTE[0])[2];
const palName = id => (PALETTE.find(p => p[0] === id) || PALETTE[0])[1];
const tooClose = (a, b) => a === b || NEAR_COLORS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
const validColors = c => !!c && PALETTE.some(p => p[0] === c.p) && PALETTE.some(p => p[0] === c.s) && !tooClose(c.p, c.s);
function randomScheme(seed) { // a random valid pair (the same pair for the same seed)
  const r = rng(seed >>> 0), pick = () => PALETTE[Math.floor(r() * PALETTE.length)][0], p = pick();
  let s = pick(); for (let k = 0; k < 50 && tooClose(p, s); k++) s = pick();
  return { p, s: tooClose(p, s) ? (tooClose(p, "white") ? "black" : "white") : s };
}
const STORE_SEED = Math.floor(Math.random() * 1e9); // the shop's random colours stay put while the app is open
var boardMine = false; // the shop's "My colours" switch
// The colours a painted board is drawn in: the ones asked for, else (in the shop) random or yours.
const boardColors = (d, colors) => colors || (boardMine && career.colors) || randomScheme(STORE_SEED + hashStr(d.id));

// Computer opponents go by ordinary player handles (no cornhole puns), so they read like real players. About a third
// are "guest-" plus 10 digits instead (see cpuName), which is what new real players are called until they pick a handle.
const OPPONENTS = [
  "jake_m", "Sarah.K", "tyler88", "mbrooks", "Danny_R", "kaylee21", "JHernandez", "chris.t", "Nate_W", "emily_r7",
  "Marcus34", "jenn.c", "Bryce_L", "ashleyw", "Rob_D", "kmarie", "Devon12", "lauren.b", "Trey_H", "nicole_s",
  "Evan_P", "bri.anne", "CodyJ", "megan_04", "Luis_G", "rachel.m", "Drew_T", "taylor_k9", "Andre_W", "holly.d",
  "Mike_S", "jordan.p", "Ryan2009", "sam.ortiz", "Kevin_N", "abby_l", "Zach91", "Jasmine_R", "Tony.G", "kristen5",
  "Eli_B", "maddie.h", "DerekF", "olivia_c", "Grant_77", "becca.j", "Hector_M", "lily_t", "Owen.R", "paige22",
  "Wes_K", "danielle.s", "Caleb_J", "vanessa_a", "Ian_M", "katie.w", "Jose_R3", "morgan_e", "Blake_T", "erin.c",
  "Shawn_D", "gabby_m"
];
const GUEST_SHARE = 0.35;
const guestName = () => "guest-" + String(Math.floor(Math.random() * 1e10)).padStart(10, "0"); // (made the same way as a real new player's)
const cpuName = () => Math.random() < GUEST_SHARE ? guestName() : OPPONENTS[Math.floor(Math.random() * OPPONENTS.length)];
const FEEL = { sticky: { label: "Sticky", slide: 0.86 }, neutral: { label: "Neutral", slide: 1 }, fast: { label: "Fast", slide: 1.14 } };

// ───────────────────────── Saved career (this device only)
const SAVE_KEY = "backyard-cornhole.career.v1";
const fresh = () => ({ colors: null, colorsChosen: false, colorNag: 0, colorNagOff: false, graduated: false, coins: 500, stars: 0, courtStars: {}, unlocked: ["backyard"], bags: ["starter"], bag: "starter", boards: ["classic"], board: "classic", venue: 0, wins: 0, losses: 0, tutorialDone: false, lastDaily: "", purchases: [], trails: ["none"], trail: "none", effects: ["confetti"], effect: "confetti", caps: 0, cans: [], cards: {},  alerts: false, avatar: "a0" });
// Inside the iPhone app, the native side injects the saved career and stores updates; in a browser, localStorage does.
// The time used for every timer and daily reward. In the iPhone app this is the app's own trusted clock (network
// time, carried forward with the phone's uptime), so setting the phone's clock forward doesn't skip a wait.
const clockNow = () => Date.now() + (window.__clockOffset || 0);
// The calendar day for daily things (Bullseye Bags) runs on the time zone the game was first played in, so hopping
// time zones doesn't hand out an extra day. homeDate()'s getUTC* fields read as that home time.
const homeDate = () => { if (typeof career === "object" && career && career.tz == null) career.tz = new Date().getTimezoneOffset(); return new Date(clockNow() - ((career && career.tz) || 0) * 60000); };
const nativeBridge = (() => { try { return window.webkit && window.webkit.messageHandlers; } catch (e) { return null; } })();
function postNative(name, body) { try { if (nativeBridge && nativeBridge[name]) nativeBridge[name].postMessage(body); } catch (e) { /* not in the app */ } }
const haptic = kind => { if (career.haptics !== false) postNative("haptic", kind); };
// Beginner: every new player starts here. Win BEGINNER_WINS matches to become a Rookie. Until
// then Bags & Boards stays locked, every can you win is a Picnic White, and there's no season ladder yet.
const BEGINNER_WINS = 3;
const isBeginner = () => career.graduated === false;
let career = fresh();
function careerFrom(raw) {
  const old = typeof raw === "string" ? JSON.parse(raw) : raw, c = { ...fresh(), ...old };
  if (old.tutorialDone === undefined && (old.wins || old.losses)) c.tutorialDone = true; // veterans skip the coach
  if (!old.courtStars) { // older saves had one star count: pour it into the courts in order
    let left = old.stars || 0;
    for (const v of VENUES) { const n = Math.min(v.max, left); if (n > 0) c.courtStars[v.id] = n; left -= n; }
    c.venue = 0;
  }
  c.courtStars = { ...c.courtStars };
  if (old.graduated === undefined) c.graduated = (old.wins || 0) >= 5; // saves from before the Beginner stage
  return tidyCareer(c);
}
// A save from an old version (or a damaged one) can't break the game: every field is put back to the right type, counts
// are whole numbers from 0 up, and gear you're using has to be gear you own.
function tidyCareer(c) {
  const base = fresh(), num = v => { v = Math.floor(+v); return Number.isFinite(v) ? clamp(v, 0, 1e15) : 0; }; // (some are times, in ms)
  const strs = a => Array.isArray(a) ? a.filter(x => typeof x === "string") : [];
  for (const [k, d] of Object.entries(base)) {
    if (typeof d === "number") c[k] = num(c[k]);
    else if (typeof d === "boolean") c[k] = !!c[k];
    else if (typeof d === "string") c[k] = typeof c[k] === "string" ? c[k] : d;
    else if (Array.isArray(d) && k !== "cans") c[k] = strs(c[k]).length ? strs(c[k]) : d.slice();
    else if (d && typeof d === "object") c[k] = c[k] && typeof c[k] === "object" && !Array.isArray(c[k]) ? { ...c[k] } : {};
  }
  c.cans = (Array.isArray(c.cans) ? c.cans : []).filter(x => x && typeof x === "object" && typeof x.id === "string").slice(0, 4);
  if (c.canBacklog !== undefined) c.canBacklog = (Array.isArray(c.canBacklog) ? c.canBacklog : []).filter(x => x && typeof x === "object" && typeof x.id === "string");
  for (const k in c.courtStars) { if (!VENUES.some(v => v.id === k)) delete c.courtStars[k]; else c.courtStars[k] = num(c.courtStars[k]); }
  c.unlocked = c.unlocked.filter(id => VENUES.some(v => v.id === id)); if (!c.unlocked.includes("backyard")) c.unlocked.unshift("backyard");
  c.venue = c.venue < VENUES.length ? c.venue : 0;
  // the old Racing Checker board was retired: its owners get Stars & Stripes, which took its place in the line-up
  if (c.boards.includes("racing")) { if (!c.boards.includes("stripes")) c.boards.push("stripes"); if (c.board === "racing") c.board = "stripes"; }
  // colors count only once the player has picked them (until then: random each match, like before)
  c.colors = c.colorsChosen && validColors(c.colors) ? { p: c.colors.p, s: c.colors.s } : null;
  if (!c.colors) c.colorsChosen = false;
  const own = (list, all, key, dflt) => { c[list] = c[list].filter(id => all.some(x => x.id === id)); if (!c[list].includes(dflt)) c[list].unshift(dflt); if (!c[list].includes(c[key])) c[key] = dflt; };
  own("bags", BAGS, "bag", "starter"); own("boards", BOARDS, "board", "classic"); own("trails", TRAILS, "trail", "none");
  c.coins = Math.min(c.coins, 999999999); c.caps = Math.min(c.caps, 999999999);
  return c;
}
try {
  // In the app only the app's own sealed save counts (the web view's storage could be edited from a backup).
  const raw = nativeBridge ? window.__nativeCareer : localStorage.getItem(SAVE_KEY);
  if (raw) { career = careerFrom(raw); updateUnlocks(); }
} catch (e) { /* storage unavailable: play without saving */ }
// The app found a newer save in the player's Game Center / iCloud account (a new phone, or another device): use it,
// once they're back in the clubhouse.
window.__cloudCareer = raw => {
  try {
    const c = careerFrom(raw);
    if ((c.savedAt || 0) <= (career.savedAt || 0)) return;
    const apply = () => { if (typeof S === "object" && S.phase && S.phase !== "hub") { setTimeout(apply, 2000); return; }
      career = c; updateUnlocks(); save(); if (typeof renderHub === "function") renderHub(); };
    apply();
  } catch (e) { /* not a career */ }
};
// Game Center leaderboards (in the iPhone app): total stars, wins and 4-baggers.
const postScores = () => career.creator ? null : postNative("score", JSON.stringify({ stars: career.stars, wins: career.wins, fourBaggers: career.fourBaggers || 0 }));
// Your handle: your own choice, else your Game Center name, else "guest-" and ten digits.
function myHandle() {
  if (!career.handle) { career.handle = guestName(); save(); }
  return career.handle;
}
const HANDLE_RE = /^[A-Za-z0-9_.-]{3,16}$/;
// Names other players see can't be rude: checked with look-alike letters (sh1t, a$$) and separators (f.u.c.k) taken out.
// Words blocked anywhere in a name, and shorter ones blocked only as a whole word (so "Michelle" and "Essex" are fine).
const BAD_ANYWHERE = ["fuck", "fuk", "fck", "fcuk", "phuck", "shit", "cunt", "bitch", "biatch", "pussy", "asshole", "whore", "slut", "nigg", "porn", "dildo", "jizz", "penis", "vagina", "tranny", "nazi", "hitler", "retard", "kkk", "faggot", "cocaine", "suicide"];
const BAD_WORD = ["ass", "azz", "fag", "dick", "cock", "cum", "tits", "boob", "boobs", "sex", "sexy", "rape", "kill", "drug", "drugs", "weed", "twat", "wank", "piss", "damn", "hell", "crap", "butt", "spic", "chink", "kike", "homo", "dyke", "hoe", "milf", "naked", "nude", "horny", "booty", "anal", "beer", "vodka", "drunk", "booze", "wine", "whiskey"];
function rudeName(h) {
  const n = h.toLowerCase().replace(/[0@4]/g, m => ({ "0": "o", "@": "a", "4": "a" })[m]).replace(/1/g, "i").replace(/3/g, "e").replace(/[5$]/g, "s").replace(/7/g, "t");
  const joined = n.replace(/[^a-z]/g, ""), words = n.split(/[^a-z]+/).filter(Boolean);
  return BAD_ANYWHERE.some(w => joined.includes(w)) || words.some(w => BAD_WORD.includes(w)) || BAD_WORD.includes(joined);
}
function setHandle(h) { if (!HANDLE_RE.test(h) || rudeName(h)) return false; career.handle = h; career.handleSet = true; save(); return true; }
function save() {
  career.savedAt = clockNow(); // the iPhone app keeps whichever copy (device or iCloud) is newest
  const json = JSON.stringify(career);
  postNative("save", json);
  if (!nativeBridge) try { localStorage.setItem(SAVE_KEY, json); } catch (e) { /* ignore */ }
}
const bagById = id => BAGS.find(b => b.id === id) || RIVAL_BAGS.find(b => b.id === id) || BAGS[0];
// Beginners play on a plain board: bare wood with just the outline and hole rings (no stripe or pattern).
const PLAIN_BOARD = { id: "plain", surf: 0, bounce: 0, name: "Plain Pine", price: 0, paint: "plain", a: "#1f3a6e", b: "#ffc93a" };
const boardById = id => (id === "plain" ? PLAIN_BOARD : BOARDS.find(b => b.id === id) || BOARDS[0]);
// Courts marked soon: true are shown as "Coming soon" and can't be played yet (remove the flag to release one).
const venueUnlocked = i => !VENUES[i].soon && career.unlocked.includes(VENUES[i].id);
function courtStars(i) { return career.courtStars[VENUES[i].id] || 0; }
// Filling a court's star track opens the next one (and it stays open).
function updateUnlocks() {
  const newly = [];
  career.stars = VENUES.reduce((t, v) => t + (career.courtStars[v.id] || 0), 0);
  VENUES.forEach((v, i) => { if (i && !career.unlocked.includes(v.id) && courtStars(i - 1) >= VENUES[i - 1].max) { career.unlocked.push(v.id); newly.push(v); } });
  // a pack bought before something was added to it (the Neon Nights bags in the Welcome Pack): hand over the new part
  for (const id of career.purchases || []) for (const g of (STORE.find(x => x.id === id) || {}).grants || []) {
    const [type, key] = g.split(":"), list = type === "bag" ? career.bags : type === "board" ? career.boards : career.trails;
    if (list && !list.includes(key)) list.push(key);
  }
  return newly;
}
// Deliver a store purchase. Coin packs can be bought again; one-time items (and restores) never pay out twice.
function grantPurchase(id, restored) {
  const item = STORE.find(x => x.id === id);
  if (!item) return null;
  if (item.kind === "coins") { if (!restored) career.coins += item.coins; save(); return item; }
  if (item.kind === "caps") { if (!restored) career.caps += item.caps; save(); return item; }
  if (item.kind === "spins") { if (!restored) career.spins = (career.spins || 0) + item.spins; save(); return item; }
  if (item.kind === "throws") { if (!restored) bbState().extra += item.throws; save(); return item; }
  if (item.kind === "tip") { if (!restored) career.tips = (career.tips || 0) + 1; save(); return item; }
  if (item.kind === "can") { // a bought can waits outside the cooler if it's full
    if (!restored) stashCan({ id: item.can, court: VENUES.reduce((m, v, i) => (venueUnlocked(i) ? i : m), 0), paid: true, coins: paidCanCoins(item) });
    save(); return item;
  }
  if (career.purchases.includes(id)) return item;
  career.purchases.push(id);
  if (item.coins && !restored) career.coins += item.coins;
  if (item.caps && !restored) career.caps += item.caps;
  if (item.can && !restored) stashCan({ id: item.can, court: VENUES.reduce((m, v, i) => (venueUnlocked(i) ? i : m), 0) });
  for (const g of item.grants || []) {
    const [type, key] = g.split(":"), list = type === "bag" ? career.bags : type === "board" ? career.boards : career.trails;
    if (!list.includes(key)) list.push(key);
  }
  save();
  return item;
}

// ───────────────────────── Game state
const S = {
  kind: "career", venue: 0, opponent: null, names: ["You", "CPU"], gear: [BAGS[0], RIVAL_BAGS[0]], cpuSide: 1,
  world: new World(), scores: [0, 0], inning: 1, thrown: [0, 0], player: 0, leader: 0, phase: "hub",
  landing: null, end: null, landD: null, landPhi: 0, plan: null, ideal: null, prev: null,
  errors: { dir: 0, pow: 0, ht: 0 }, feedback: [], perfect: false, overdrive: false, lastId: null, cpuT: 0, cpuPlan: null,
  saved: {}, settleT: 0, acc: 0, push: null, time: 0, relT: 99, banner: null, bannerT: 0, lastInning: null, winner: null, history: [],
  pull: { active: false, startY: 0, fill: 0, raw: 0, phase: 0, swing: 0 }, planVersion: 0, wind: { mph: 0, dir: 0 }, fourBagger: [false, false],
  result: null, introT: 0, tut: { dragged: false, thrown: false },
};
globalThis.S = S; // the engine's what-if simulation reads the board from here
const isCPU = p => p === 1 && !S.online && (S.kind === "career" || !!(S.kind === "pass" && S.practice && S.practice.cpu)); // (practice against the computer too)
const isRemote = p => !!S.online && p === 1; // the live opponent's throws arrive over the network
const canEdit = () => S.phase === "aiming" && !isCPU(S.player) && !isRemote(S.player);
// Throw clock: career and online turns (not Pass & Play, not the tutorial match) must throw within this many seconds.
const THROW_TIME = 25;
const timedTurn = () => S.kind === "career" && career.tutorialDone || S.kind === "bullseye"; // (an opponent's turn shows the clock too)
const BB_THROW_TIME = 30; // Bullseye Bags: 30 seconds for the throw
const venue = () => VENUES[S.venue];
const POWER_TARGET = 0.75;
const COL = { p: ["#ff4b3a", "#2f86ff"], pd: [], pl: [], gold: "#ffc93a", go: "#3ee07a", bubble: "#2fd06a" };
// Player colours come from their bags, except green, which is kept for the points bubble: a green bag's player shows in
// purple (or orange, if the other player is already purple) instead.
function hueOf(hex) { const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 0.12) return -1; const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; }
const isGreen = hex => { const h = hueOf(hex); return h >= 75 && h <= 170; };
// Team colours: each match gives the two sides a random pair of contrasting colours (never green, which is the points
// bubble's). Bags keep their own pattern and stats, painted in their side's colour, so the sides never look alike.
const TEAM_PAIRS = [["#ff4b3a", "#2f86ff"], ["#ff8a1f", "#8a4dff"], ["#ffc93a", "#1f3a6e"], ["#ff2e88", "#0fb5a5"], ["#c8102e", "#0fb5a5"], ["#2f86ff", "#ff8a1f"], ["#8a4dff", "#ffc93a"]];
// Bag colours for a match: each side's primary. If they clash (the same or too close), the side whose board is in
// play keeps its primary and the other switches to its secondary (or, if that clashes too, a contrasting colour).
function matchColors(mine, theirs, myBoard) {
  let a = mine.p, b = theirs.p;
  const alt = (c, other) => !tooClose(c.s, other) ? c.s : ["sky", "orange", "purple", "yellow", "pink", "teal", "red", "white"].find(x => !tooClose(x, other));
  if (tooClose(a, b)) { if (myBoard) b = alt(theirs, a); else a = alt(mine, b); }
  return [palHex(a), palHex(b)];
}
// A bag in a player's colours: the primary, with the pattern and stitching in the secondary (exclusive bags keep their look).
const bagInColors = (bag, cols) => bag.premium || !cols ? bag : { ...bag, c: palHex(cols.p), c2: palHex(cols.s) };
function teamGear() {
  for (const p of [0, 1]) {
    const g = S.gear[p], baseId = g.baseId || g.id, c = S.teamC ? S.teamC[p] : g.c, cols = S.colors && S.colors[p];
    // the pattern takes the other of the player's two colours (their primary if a clash moved their bags to the secondary)
    const c2 = cols && !g.premium ? (c === palHex(cols.p) ? palHex(cols.s) : palHex(cols.p)) : undefined;
    S.gear[p] = { ...g, c, c2, id: baseId + "~" + c + (c2 ? "~" + c2 : ""), baseId };
  }
}
function setTeamColors() {
  teamGear();
  COL.p = [S.gear[0].c, S.gear[1].c];
  COL.pd = COL.p.map(c => shade(c, -0.35));
  COL.pl = COL.p.map(c => shade(c, 0.35));
  for (const p of [0, 1]) {
    const card = $("card" + p);
    card.style.background = `linear-gradient(${COL.pl[p]}, ${COL.p[p]} 55%, ${COL.pd[p]})`;
  }
}
// Difficulty for whoever is throwing: venue sets the base, their bag improves it. SWEET widens the sweet spot
// (the straight-arrow window and the gold power band) on every court.
const SWEET = 2;
function lv() {
  if (S.kind === "bullseye") return bbLevel();
  const v = venue(), g = S.gear[S.player];
  return {
    freq: v.swing * (1 - 0.06 * (g.acc - 1)),
    zone: SWEET * v.zone * (1 + 0.15 * (g.acc - 1)),
    powZone: SWEET * v.zone * (1 + 0.15 * (g.ctrl - 1)),
    wobble: v.wob * (1 - 0.15 * (g.ctrl - 1)),
    cpu: S.opponent ? S.opponent.skill : 0.25,
    preview: true,
    scatter: 1 + VENUES.indexOf(v) * 0.06, // the natural wander on every throw (see applyErrors)
  };
}
function setGear(pl) {
  const g = S.gear[pl];
  CUR.spinMul = 0.8 + 0.15 * (g.spin - 1);
  CUR.slideMul = FEEL[g.feel].slide;
}

// ───────────────────────── Board check: before the first throw, the board in play and its traits, and 10 seconds for
// each player to pick the bag that suits it (the throw clock doesn't start until this is done).
const BAG_PICK_SECS = 20;
function bagFit(bag, board) { // a warning when the bag and board pull the same way
  const f = bag.feel, s = board.surf || 0;
  if (f === "fast" && s > 0) return "⚠️ Fast bag on a fast board: it'll slide a long way.";
  if (f === "sticky" && s < 0) return "⚠️ Sticky bag on a grippy board: it'll stop short.";
  if (f === "fast" && s < 0 || f === "sticky" && s > 0) return "👍 Good match for this board.";
  return "";
}
// How far bags slide on this board with this bag: the board's surface plus the bag's feel.
const SLIDE_RESULT = { "-3": "Very short", "-2": "Very short", "-1": "Short", "0": "Normal", "1": "Long", "2": "Very long", "3": "Very long" };
const slideWith = (bag, board) => SLIDE_RESULT[(board.surf || 0) + (bag.feel === "fast" ? 1 : bag.feel === "sticky" ? -1 : 0)];
// The best of your bags for this board: a normal slide first, then the best accuracy, control and spin.
function rankBagsFor(board) {
  const net = b => Math.abs((board.surf || 0) + (b.feel === "fast" ? 1 : b.feel === "sticky" ? -1 : 0));
  return career.bags.map(bagById).sort((a, b) => net(a) - net(b) || (b.acc + b.ctrl + b.spin) - (a.acc + a.ctrl + a.spin));
}
const bestBagFor = board => rankBagsFor(board)[0];
function openBagPick() {
  S.phase = "bagpick"; S.pickT = BAG_PICK_SECS; ui();
  if (typeof potIntro === "function") potIntro();
  const best = bestBagFor(boardById(S.board)); S.bestBag = best.id; // picked for you; tap another to change it
  if (best.id !== (S.gear[0].baseId || S.gear[0].id)) { S.gear[0] = best; career.bag = best.id; save(); setTeamColors(); renderScore(); if (S.online) netSend({ t: "bag", bag: best.id }); }
  renderBagPick(); $("bagPick").hidden = false;
}
function renderBagPick() { // (the suggested bag is listed first)
  const d = boardById(S.board), cur = bagById(S.gear[0].baseId || S.gear[0].id);
  const tex = document.createElement("canvas"); tex.width = 96; tex.height = 192; paintBoard(tex.getContext("2d"), 96, 192, d, S.colors ? S.colors[S.boardMine ? 0 : 1] : null);
  $("bagPickBody").innerHTML = `<h2>Board check</h2>
    <div class="bpboard"><img src="${tex.toDataURL()}" alt=""><div><b>${esc(d.name)}</b><small>${S.boardMine ? "Your board" : S.online ? esc(S.names[1]) + "'s board" : "Your opponent's board"}</small>
      <div>Surface <i>${SURF_NAMES[d.surf || 0]}</i> <small style="display:inline">(how far bags slide)</small></div><div>Bounce <i>${BOUNCE_NAMES[d.bounce || 0]}</i> <small style="display:inline">(how they land)</small></div></div></div>
    <div class="label">${career.bags.length > 1 ? "Your best two bags for this board" : "Your bag for this board"}</div>
    <div class="bplist" style="grid-template-columns:repeat(${Math.min(2, career.bags.length)}, 1fr)">${rankBagsFor(d).slice(0, 2).map(b => b.id).map(id => { const b = bagById(id), dots = k => [1, 2, 3, 4, 5].map(n => `<i class="${n <= b[k] ? "on" : ""}"></i>`).join("");
      return `<button class="bpbag${b.id === cur.id ? " on" : ""}" data-bag="${b.id}">${b.id === S.bestBag && career.bags.length > 1 ? '<em class="bpbest">⭐ BEST</em>' : ""}<canvas width="72" height="72"></canvas><span>${esc(b.name)}</span><small>${FEEL[b.feel].label} slide</small>
        <div class="bpstats"><em>Accuracy</em>${dots("acc")}<em>Control</em>${dots("ctrl")}<em>Spin</em>${dots("spin")}</div><b class="bpres">→ ${slideWith(b, d)}</b></button>`; }).join("")}</div>
    <div class="bpfit">With ${esc(cur.name)}, bags slide <i>${slideWith(cur, d).toLowerCase()}</i> on this board. ${bagFit(cur, d)}</div>
    <div class="bptimer"><i style="width:${S.pickT / BAG_PICK_SECS * 100}%"></i></div>
    ${S.pickReady ? `<div class="waitopp">⏳ Waiting for opponent…</div>` : ""}
    <button class="btn green" id="bagPickGo" ${S.pickReady ? "disabled" : ""}>${S.pickReady ? "WAITING…" : S.online ? `READY · ${Math.ceil(S.pickT)}` : `PLAY · ${Math.ceil(S.pickT)}`}</button>`;
  for (const c of $("bagPickBody").querySelectorAll(".bpbag")) {
    paintBag(c.querySelector("canvas").getContext("2d"), 72, 72, { ...bagById(c.dataset.bag), c: S.teamC ? S.teamC[0] : bagById(c.dataset.bag).c, c2: S.gear && S.gear[0] && !bagById(c.dataset.bag).premium ? S.gear[0].c2 : undefined });
    c.onclick = () => { S.gear[0] = bagById(c.dataset.bag); career.bag = c.dataset.bag; save(); setTeamColors(); renderScore(); if (S.online) netSend({ t: "bag", bag: c.dataset.bag }); renderBagPick(); };
  }
  $("bagPickGo").onclick = () => { if (!S.online) closeBagPick(); else { S.pickReady = true; renderBagPick(); } };
}
function tickBagPick(dt) {
  if (S.phase !== "bagpick") return;
  const before = Math.ceil(S.pickT); S.pickT -= dt;
  const bar = document.querySelector("#bagPick .bptimer i"); if (bar) bar.style.width = Math.max(0, S.pickT / BAG_PICK_SECS * 100) + "%";
  if (Math.ceil(S.pickT) !== before && !S.pickReady) { const b = $("bagPickGo"); if (b) b.textContent = `${S.online ? "READY" : "PLAY"} · ${Math.max(0, Math.ceil(S.pickT))}`; }
  if (S.pickT <= 0) closeBagPick();
}
function closeBagPick() {
  if (S.phase !== "bagpick") return;
  $("bagPick").hidden = true; S.pickReady = false; beginTurn();
  $("potBubble").hidden = true;
  if (S.kind !== "bullseye" && S.inning <= 1 && typeof screenMsg === "function") setTimeout(() => screenMsg(`First to <b>${winScore()}</b> · win by 2<br><small>${MAX_INNINGS} innings max</small>`, 3000), 300);
}

// ───────────────────────── Match flow
function newWind() {
  const [lo, hi] = venue().wind;
  const r = S.online ? rng(S.online.seed + 7919) : Math.random; // online: both phones get the same wind
  S.wind = { mph: Math.round(lo + r() * (hi - lo)), dir: r() * Math.PI * 2 }; // set once per match and steady for all of it, any direction
  if (S.practice && S.practice.wind != null) S.wind.mph = S.practice.wind; // practice: the wind speed you picked
}
function venueAmbience(id = venue().id, mph = S.wind.mph) {
  setAmbience({ wind: mph, surf: ["beach", "island", "lakeside"].includes(id), crowd: ["stadium", "tailgate", "carnival"].includes(id), night: false, fire: id === "lodge" });
}
function windAccel() {
  const a = S.wind.mph * WIND_ACCEL_PER_MPH;
  return { x: Math.sin(S.wind.dir) * a, y: Math.cos(S.wind.dir) * a };
}
// online (optional): { seed, flip, lead, name, bag, trail, effect } agreed with the live opponent; flip and lead are
// already from this phone's point of view (you are always player 0 on your own phone).
// Practice: 1, 2 or 4 players on one phone. Solo practice has no opponent bags (the other side starts each inning
// "thrown out"). With 4 players, throws go Team 1 A, Team 2 A, Team 1 B, Team 2 B and repeat.
const soloThrown = () => (S.practice && S.practice.players === 1 ? [0, 4] : [0, 0]);
function throwerName(p) {
  const P = S.practice;
  if (!P || P.players !== 4) return S.names[p];
  const b = S.thrown[p] % 2; // bags 1 and 3 are A, 2 and 4 are B
  return P.names[p === 0 ? (b ? 2 : 0) : (b ? 3 : 1)];
}
// Practice against the computer: three skill levels (Beginner plays like the easiest Backyard opponents, Expert like the
// top courts).
const PRACTICE_CPU = [{ id: "beginner", label: "Beginner", skill: 0.25, rating: 3 }, { id: "intermediate", label: "Intermediate", skill: 0.13, rating: 2 }, { id: "expert", label: "Expert", skill: 0.06, rating: 1 }];
function startMatch(kind, vi, online = null, pick = null) {
  bbExit(); // (back to the regular court if Bullseye Bags was last)
  musicScene(null);
  const v = VENUES[vi];
  S.online = null;
  if (kind === "career") S.practice = null;
  if (kind === "career" && !online && !career.colors && !career.colorNagOff && (career.wins + career.losses) > 0) career.colorNag = (career.colorNag | 0) + 1; // (counts matches until the colors reminder)
  if (kind === "career") {
    if (career.coins < v.fee && !freeEntry(vi)) return;
    const fee = freeEntry(vi) ? 0 : v.fee;
    S.freeMatch = isBeginner() && !online; // a Beginner's match: free, so no prize to win either
    if (!fee && !S.freeMatch) career.freeDay = bbDay(); // today's free match is used
    career.coins -= fee;
    // Remember the match until it ends properly, so a crash or a quit app can be refunded (see refundMatch).
    career.activeMatch = { vi, fee, at: clockNow() };
    career.venue = vi; career.venueId = v.id; save();
    if (online) {
      S.online = { ...online, queue: [], waitT: 0, rematch: { me: false, them: false, setup: null } };
      S.opponent = { name: online.name, live: true, skill: 0, rating: 0, stars: online.stars || 0, avatar: online.avatar || "a0" };
      S.oppColors = validColors(online.colors) ? online.colors : randomScheme(online.seed + 31);
      S.gear = [bagById(career.bag), bagById(online.bag)];
    } else {
      // a rough patch (3 or more losses in a row): the next opponent comes from the easy end and is a bit weaker for
      // every extra loss, until you win again (never announced)
      // a hot streak (3 or more wins in a row): each opponent is sharper than the last, faster the longer it runs
      const [hi, lo] = v.cpu, ease = Math.min(5, Math.max(0, (career.loseStreak || 0) - 2)), heat = Math.max(0, (career.winStreak || 0) - 2);
      const skill = ease ? hi * (1 + 0.1 * ease) : heat ? lo * (1 - Math.min(0.5, 0.04 * heat ** 1.6)) : rand(lo, hi);
      S.opponent = { avatar: pick ? pick.avatar : AVATARS[Math.floor(Math.random() * AVATARS.length)].id, name: pick ? pick.name : cpuName(), skill, style: (pick && pick.style) || CPU_STYLES[Math.floor(Math.random() * CPU_STYLES.length)].id, rating: 1 + Math.round((hi - skill) / Math.max(1e-6, hi - lo) * 2) };
      // a CPU's career stars: everything before this court, plus part of this one (more for the tougher ones)
      const before = VENUES.slice(0, vi).reduce((t, x) => t + x.max, 0), k = (hi - skill) / Math.max(1e-6, hi - lo);
      S.opponent.stars = before + Math.round(v.max * (0.15 + 0.8 * k * Math.random()));
      S.gear = [bagById(career.bag), RIVAL_BAGS[Math.min(2, Math.floor(vi / 4))]];
    }
    S.names = [myHandle(), S.opponent.name];
    if (!online) S.oppColors = pick && validColors(pick.colors) ? pick.colors : randomScheme(Math.floor(Math.random() * 1e9));
  } else {
    S.opponent = null;
    const P = S.practice, n = P ? P.names : [];
    S.names = !P ? ["Player 1", "Player 2"] : P.players === 1 ? [n[0], "—"] : P.players === 2 ? [n[0], n[1]] : [`${n[0]} & ${n[2]}`, `${n[1]} & ${n[3]}`];
    if (P && P.cpu) { // practice against the computer, at the skill picked (lower = more accurate)
      const lvl = PRACTICE_CPU.find(x => x.id === P.cpu) || PRACTICE_CPU[0];
      S.opponent = { avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)].id, name: OPPONENTS[Math.floor(Math.random() * OPPONENTS.length)], skill: lvl.skill, style: CPU_STYLES[Math.floor(Math.random() * CPU_STYLES.length)].id, rating: lvl.rating, stars: 0 };
      S.names = [n[0], S.opponent.name];
    }
    S.gear = [bagById(career.bag), RIVAL_BAGS[0]];
  }
  S.kind = kind; S.venue = vi; S.botRematch = null;
  if (career.venue !== vi) { career.venue = vi; save(); } // the clubhouse opens on the last court played (practice too)
  // Coin flip for pitcher's boxes: who throws from the left and who from the right.
  const flip = online ? online.flip : Math.random() < 0.5 ? 1 : -1;
  SIDES[0] = -flip; SIDES[1] = flip;
  T.mu = v.mu;
  // whose board: yours or your opponent's, at random (live matches agree through the shared seed)
  const oppBoard = online ? (BOARDS.some(b => b.id === online.board) ? online.board : "classic")
    : kind === "career" ? BOARDS[Math.floor(Math.random() * Math.min(BOARDS.length, 3 + vi * 2))].id : career.board;
  const hostBoard = online && online.host ? career.board : oppBoard, guestBoard = online && online.host ? oppBoard : career.board;
  S.board = online ? (online.seed & 1 ? hostBoard : guestBoard) : Math.random() < 0.5 ? career.board : oppBoard;
  if (!online && isBeginner()) S.board = "plain"; // Beginners: the plain board in every match (career and practice)
  S.boardMine = online ? ((online.seed & 1) === 1) === !!online.host : S.board === career.board; // (live: decided by whose board the seed picked, so both phones agree even on the same board)
  S.world = new World(); S.scores = [0, 0]; S.inning = 1; S.thrown = soloThrown(); S.lost = [[], []]; S.pauses = 0; S.awayDebt = 0; S.awayAt = null; S.leader = online ? online.lead : Math.random() < 0.5 ? 0 : 1;
  if (S.practice && S.practice.players === 1) S.leader = S.player = 0; // solo practice: you always throw S.player = S.leader;
  S.saved = {}; S.lastInning = null; S.history = []; S.winner = null; S.capEnd = null; S.potPaid = false; S.feedback = []; S.lastId = null; S.relT = 99; S.result = null; S.fourBagger = [false, false];
  if (kind === "career") { // each side's own colours; if the two primaries clash, the side whose board is in play keeps its primary
    // no colors picked yet: a random pair this match (never one that clashes with the opponent's)
    let mine = career.colors;
    if (!mine) { mine = randomScheme(Math.floor(Math.random() * 1e9)); for (let n = 0; n < 30 && tooClose(mine.p, S.oppColors.p); n++) mine = randomScheme(Math.floor(Math.random() * 1e9)); }
    S.colors = [mine, S.oppColors];
    S.teamC = matchColors(S.colors[0], S.colors[1], S.boardMine);
  } else { // pass & play and practice: a random contrasting pair, as before
    const r = Math.random, pair = TEAM_PAIRS[Math.floor(r() * TEAM_PAIRS.length)], swap = r() < 0.5;
    S.teamC = swap ? [pair[1], pair[0]] : [pair[0], pair[1]];
    S.colors = null;
  }
  setTeamColors(); showTeamCoolers(S.teamC); clearBagMeshes(); setHoleHalo(0); setBoardDesign(S.board, S.colors ? S.colors[S.boardMine ? 0 : 1] : null); applyBoardTraits(boardById(S.board)); buildVenue(v.id); newWind(); venueAmbience();
  S.tut = { dragged: false, thrown: false };
  $("hub").hidden = true; document.body.classList.remove("inhub", "looking");
  showBanner(`${(S.kind === "career" || S.opponent) && S.leader === 0 ? "You throw" : esc(S.names[S.leader]) + " throws"} first`, S.leader);
  S.introT = 0;
  if (kind === "career") openBagPick(); else beginTurn();
  const side = SIDES[0] < 0 ? "LEFT" : "RIGHT";
  setTimeout(() => { if (S.phase !== "hub") showBanner(S.kind === "career" || S.opponent ? `You're in the ${side} box` : `Player 1: ${side} box`, 0); }, 1700);
}
const DEFAULT_SLIDE = 1.5;
function refreshPlan() {
  setGear(S.player);
  S.plan = S.end ? planThrow(S.player, S.end, S.landD ?? DEFAULT_SLIDE, S.landPhi || 0) : null;
  S.planVersion++;
  if (!S.plan) { S.landing = S.ideal = S.prev = null; S.push = null; return; }
  S.landD = S.plan.D; S.landPhi = S.plan.phi;
  S.landing = S.plan.landing; S.ideal = S.plan.ideal;
  S.prev = simulate(S.ideal, S.player);
  S.push = null;
  if (S.prev.hit && S.landD > 0.1 && !S.stick) { // a bag in the way (never on STICK IT: that's always the high, drop-and-stay throw): yours gets pushed onto the finish spot, anyone else's gets pushed through
    const base = S.ideal, t = S.prev.own ? solvePush(base, S.landing, S.end, S.player, S.prev.own, false) : solveThrough(base, S.landing, S.end, S.player);
    if (t) { S.push = { extra: t.speed / base.speed - 1 }; S.ideal = t; }
  }
  // the computer reads the wind for itself (cpuTurn); yours is allowed for, so the green wedge and line show the real path
  if (!isCPU(S.player) && S.wind) S.ideal = windFix(S.ideal, windAccel());
  S.prev = simulate(S.ideal, S.player);
}
let dragging = null, pendingDrag = null;
function moveMarker(kind, p) {
  if (!canEdit()) return;
  if (kind === "end") {
    S.end = { x: clamp(p.x, -HW - 0.8, HW + 0.8), y: clamp(p.y, FY + 0.2, BY + 0.25) };
  } else if (S.plan) {
    const v = { x: p.x - S.end.x, y: p.y - S.end.y };
    S.landD = Math.hypot(v.x, v.y); S.landPhi = wrap(heading(v) - heading(S.plan.z.back));
    S.tut.dragged = true; S.stick = false;
  }
  refreshPlan(); ui();
}
function grabsLanding(p) {
  if (!S.plan || !S.landing || dist(p, S.end) <= 0.3) return false;
  if (dist(p, S.landing) < 0.55) return true;
  const z = S.plan.z, v = { x: p.x - S.end.x, y: p.y - S.end.y }, D = Math.hypot(v.x, v.y);
  return D >= z.Dmin - 0.25 && D <= z.Dmax + 0.3 && Math.abs(wrap(heading(v) - heading(z.back))) <= maxPhi(D) + 0.12;
}
function beginTurn() {
  S.cpuPlan = null;
  setGear(S.player);
  S.clock = timedTurn() ? (S.kind === "bullseye" ? BB_THROW_TIME : THROW_TIME) : null;
  if (S.online) S.online.sentAim = S.online.sentPull = undefined; // (a live match: this turn's aim and pull get shared afresh)
  if (isCPU(S.player)) { S.landing = S.end = S.ideal = S.prev = S.plan = null; S.planVersion++; S.cpuT = 0; S.cpuErr = null; S.cpuAim = null; S.cpuPace = cpuPace(); S.pull = { active: false, startY: 0, fill: 0, raw: 0, phase: 0, swing: 0 }; S.phase = "cpu"; }
  else if (isRemote(S.player)) { S.landing = S.end = S.ideal = S.prev = S.plan = null; S.planVersion++; S.online.waitT = 0; S.pull = { active: false, startY: 0, fill: 0, raw: 0, phase: 0, swing: 0 }; S.phase = "remote"; }
  else {
    const s = S.saved[S.player]; S.end = s ? s[0] : null; S.landD = s ? s[1] : null; S.landPhi = s ? s[2] : 0; S.stick = !!(s && s[3]);
    S.phase = "aiming"; refreshPlan();
    if (S.kind === "career" && !career.tutorialDone && !S.tut.shown) { S.tut.shown = true; setTimeout(showThrowTutorial, 900); } // the first turn of the coached match
  }
  ui();
}
function beginThrow() {
  if (!canEdit() || !S.ideal) return;
  S.saved[S.player] = [S.end, S.landD, S.landPhi, S.stick];
  S.errors = { dir: 0, pow: 0, ht: 0 };
  S.pull = { active: false, startY: 0, fill: 0, raw: 0, phase: 0, swing: 0 };
  S.phase = "throw"; sfx.tick(); haptic("tap"); ui();
}
// One move: the pull sets the power, the swinging arrow sets the direction; overdrive makes both wild.
function updatePull(dt) {
  const p = S.pull, L = lv();
  if (!p.active) return;
  p.fill = clamp(p.raw + Math.sin(S.time * 11) * L.wobble * Math.min(1, p.raw * 4), 0, 1.25);
  const over = p.fill > 1;
  const speed = (0.35 + 0.65 * Math.min(p.fill / POWER_TARGET, 1.6)) * (over ? 1.9 : 1);
  const hard = S.push && S.phase === "throw" ? 1 + clamp(S.push.extra * 3, 0, 0.4) : 1; // a push shot is harder: the arrow swings faster
  p.phase += dt * L.freq * speed * hard; // cycles
  const ph = p.phase % 1; // triangle wave: steady sweep left and right
  p.swing = ph < 0.25 ? ph * 4 : ph < 0.75 ? 2 - ph * 4 : ph * 4 - 4;
  if (over) p.swing *= 1.3;
}
function releasePull() {
  const p = S.pull, L = lv();
  p.active = false;
  if (p.fill < 0.1) { updateHUD(); return; } // a tap, not a pull
  career.throws = (career.throws || 0) + 1;
  const over = p.fill > 1;
  const pow = clamp((p.fill - POWER_TARGET) / 0.5, -1, 1);
  S.errors = {
    dir: clamp(p.swing, -1.3, 1.3),
    pow: Math.abs(pow) <= L.powZone ? 0 : pow,
    rawPow: pow, // (how close to the centre of the power band, for PERFECT)
    ht: over ? rand(-0.9, 0.9) : 0,
  };
  S.overdrive = over;
  fireAim();
  releaseBag(S.errors);
}
function releaseBag(e) {
  if (!S.ideal) return;
  setGear(S.player);
  // PERFECT means dead centre: aim and power both in the middle of the sweet spot. Those throws go exactly where they
  // were set up (no natural wander), so PERFECT never shows on a shot that drifts off. The rest of the sweet spot is GREAT.
  const L = lv(), CORE = 0.35, rawPow = e.rawPow ?? e.pow;
  const dirExact = Math.abs(e.dir) <= L.zone * CORE, powExact = Math.abs(rawPow) <= L.powZone * CORE;
  const exact = !S.overdrive && dirExact && powExact;
  const actual = applyErrors(e, S.ideal, exact ? { ...L, scatter: 0 } : L);
  if (S.overdrive) actual.az += (e.dir - clamp(e.dir, -1, 1)) * MAX_DIR; // overdrive can swing past the normal limit
  actual.wind = windAccel();
  const label = (x, m, inner) => { const t = grade(x, m, L); return t === "Perfect" && !inner ? "Great" : t; };
  S.feedback = [
    { title: "Direction", text: label(e.dir, METERS[0], dirExact) },
    { title: "Strength", text: label(e.pow, METERS[1], powExact) },
  ];
  if (S.overdrive) S.feedback.push({ title: "Overdrive", text: "Wild!" });
  S.perfect = exact;
  if (S.online) { // send the throw; both phones play it with the same luck
    const seed = Math.floor(Math.random() * 2 ** 31);
    S.world.seed(seed);
    netSend({ t: "throw", actual, seed, feedback: S.feedback, overdrive: !!S.overdrive, perfect: S.perfect });
  }
  launchBag(actual);
}
// The live opponent's throw, exactly as their phone threw it.
function remoteThrow(m) {
  setGear(1); S.player = 1; S.online.waitT = 0; S.pull.active = false; fireAim();
  S.world.seed(m.seed);
  S.feedback = m.feedback || []; S.overdrive = !!m.overdrive; S.perfect = !!m.perfect;
  launchBag(m.actual);
}
// A throw worth watching in slow motion: going for a 4-bagger, or the inning's last bag when it can still win the
// inning for the thrower, or end the match.
function dramaticThrow() {
  if (S.kind === "bullseye" || !S.world) return false;
  const p = S.player, o = 1 - p;
  if (S.thrown[p] === 3 && S.world.bags.filter(b => b.owner === p && bagPoints(b) === 3).length === 3) return true;
  if (S.thrown[p] !== 3 || S.thrown[o] < 4) return false;
  const r = inningResult(), w = winScore(), diff = r.raw[p] - r.raw[o];
  const ends = d => { const a = diff + d, sc = [...S.scores]; if (a > 0) sc[p] += a; else if (a < 0) sc[o] -= a; const best = sc[0] >= sc[1] ? 0 : 1; return sc[best] >= w && sc[best] - sc[1 - best] >= 2; };
  return (diff <= 0 && diff + 3 > 0) || [0, 1, 3].some(d => ends(d) !== ends(0));
}
function launchBag(actual) {
  S.clock = null;
  S.slow = dramaticThrow() ? { after: 0 } : null;
  S.lastId = S.world.launch(actual, S.player);
  S.thrown[S.player]++; S.settleT = 0; S.acc = 0; S.relT = 0; S.phase = "flight"; sfx.whoosh(); haptic("release");
  if (S.player === 0) S.tut.thrown = true;
  if (S.overdrive) showBanner("OVERDRIVE!", S.player); else if (S.perfect) showBanner("PERFECT!", S.player);
  ui();
}
// Out of time: that bag is lost.
function timeUp() {
  S.clock = null; S.slow = null; S.pull.active = false; S.feedback = [];
  (S.lost ||= [[], []])[S.player].push(S.thrown[S.player]); // this bag shows as a red X in the player's tile
  S.thrown[S.player]++; S.settleT = -1.7; S.acc = 0; S.phase = "flight"; S.lastId = null; // hold 3 s before the next throw
  const m = $("timeupMsg"); m.hidden = false; clearTimeout(timeUp.t); timeUp.t = setTimeout(() => { m.hidden = true; }, 3000);
  sfx.thud(); haptic("thud");
  if (S.online && S.player === 0) netSend({ t: "timeout" });
  ui();
  // four of your bags lost to the clock in one inning loses the match
  if (S.kind === "career" && S.player === 0 && S.lost[0].length >= 4) setTimeout(() => clockForfeit(), 1200);
}
// Lost on the clock: the same as quitting from the pause menu (a loss), with a note saying why.
function clockForfeit() {
  if (S.kind !== "career" || !career.activeMatch) return;
  career.activeMatch = null; addCourtStars(S.venue, -starsForLoss(S.venue)); career.losses++; save();
  const stars = starsForLoss(S.venue); openHub();
  showInfo(`<div class="lifebig">⏱</div><h2>Match lost</h2><div class="muted">All four of your bags ran out of time in one inning, so the match goes to your opponent (−${stars} ⭐).</div>`);
}
function endTurn() {
  if (S.kind === "bullseye") { bbFinish(); return; }
  if (S.kind === "career" && !career.tutorialDone && S.tut.thrown) { career.tutorialDone = true; save(); }
  if (S.thrown[0] >= 4 && S.thrown[1] >= 4) { finishInning(); return; }
  const other = 1 - S.player; if (S.thrown[other] < 4) S.player = other;
  beginTurn();
}
function inningResult() {
  const hole = [0, 0], on = [0, 0];
  for (const b of S.world.bags) { const p = bagPoints(b); if (p === 3) hole[b.owner]++; else if (p === 1) on[b.owner]++; }
  const raw = [hole[0] * 3 + on[0], hole[1] * 3 + on[1]];
  const winner = raw[0] === raw[1] ? null : (raw[0] > raw[1] ? 0 : 1);
  return { hole, on, raw, winner, awarded: Math.abs(raw[0] - raw[1]) };
}
// Matches end after MAX_INNINGS innings at most. Then: more points wins; tied on points, more cornholes over the
// match; still tied, more bags on the board; still tied, it's a draw (buy-in back, no stars won or lost).
const MAX_INNINGS = 8;
function capWinner() {
  const tot = k => [0, 1].map(p => S.history.reduce((t, h) => t + h[k][p], 0));
  const hole = tot("hole"), on = tot("on");
  S.capEnd = S.scores[0] !== S.scores[1] ? { by: "points" } : hole[0] !== hole[1] ? { by: "cornholes", a: hole } : on[0] !== on[1] ? { by: "bags on the board", a: on } : { by: "draw" };
  return S.scores[0] !== S.scores[1] ? (S.scores[0] > S.scores[1] ? 0 : 1) : hole[0] !== hole[1] ? (hole[0] > hole[1] ? 0 : 1) : on[0] !== on[1] ? (on[0] > on[1] ? 0 : 1) : null;
}
function finishInning() {
  const r = inningResult(); S.lastInning = r;
  if (r.winner !== null) { S.scores[r.winner] += r.awarded; S.leader = r.winner; }
  S.history.push({ ...r, inning: S.inning, totals: [...S.scores] });
  const best = S.scores[0] >= S.scores[1] ? 0 : 1;
  // reach the target and win by 2
  if (S.scores[best] >= winScore() && S.scores[best] - S.scores[1 - best] >= 2) { S.winner = best; S.phase = "over"; finishMatch(); }
  else if (S.history.length >= MAX_INNINGS) { S.winner = capWinner(); S.phase = "over"; finishMatch(); } // out of innings
  else S.phase = "inning";
  ui();
  if (r.winner === null) showWash();
}
// Both sides scored the same this inning (a "wash"): nobody gets points. A big WASH with bubbles floating up.
function showWash() {
  const fx = $("washFx"), card = $("washCard");
  card.querySelectorAll("i").forEach(b => b.remove());
  for (let k = 0; k < 16; k++) {
    const b = document.createElement("i"), s = 10 + Math.random() * 26;
    Object.assign(b.style, { width: s + "px", height: s + "px", left: (-15 + Math.random() * 130) + "%", top: (20 + Math.random() * 90) + "%", animationDelay: (Math.random() * 0.9) + "s" });
    b.style.setProperty("--dx", ((Math.random() - 0.5) * 60) + "px");
    card.appendChild(b);
  }
  card.classList.remove("shrink"); card.style.transform = ""; card.style.opacity = "";
  fx.hidden = false; card.style.animation = "none"; void card.offsetWidth; card.style.animation = "";
  sfx.whoosh(); haptic("light");
  // after a moment it shrinks away where it is while the small WASH badge on the inning card fades in (one smooth step,
  // no flying across the screen)
  clearTimeout(showWash.t); clearTimeout(showWash.t2);
  showWash.t = setTimeout(() => {
    const pill = document.querySelector("#inningSheet:not([hidden]) .hero .vs.wash");
    card.style.animation = "washout .4s ease-in forwards";
    if (pill) pill.classList.add("shown");
    showWash.t2 = setTimeout(() => { fx.hidden = true; card.style.animation = ""; }, 420);
  }, 1700);
}
function finishMatch() {
  const paid = career.activeMatch ? career.activeMatch.fee || 0 : 0;
  career.activeMatch = null; // it ended properly: nothing to refund
  if (S.winner !== null && (S.kind !== "career" || S.winner === 0)) sfx.win(); else sfx.thud();
  if (S.kind !== "career") { S.result = null; return; }
  if (S.winner === null) { // a draw (tied on points, cornholes and bags after the last inning): as if it never happened
    career.coins += paid; save();
    if (typeof chMatch === "function") chMatch(false, S.venue, S.history);
    S.result = { won: false, draw: true, refund: paid, starDelta: 0, coins: 0, newly: [], can: null, coolerFull: false, holes: 0, season: 0 };
    return;
  }
  const v = venue(), won = S.winner === 0, before = courtStars(S.venue);
  const coins = won && !S.freeMatch ? pot(v) : 0;
  let can = null, coolerFull = false;
  const holes = S.history.reduce((t, h) => t + h.hole[0], 0); // your cornholes this match improve the can
  if (won) {
    can = isBeginner() ? "white" : rollCan(null, holes); // (Beginners only win the lowest can)
    if (!giveCan(can, S.venue)) { if (winQueueFull()) coolerFull = true; else (career.canBacklog ||= []).push({ id: can, court: S.venue, won: true }); }
  }
  addCourtStars(S.venue, won ? starsForWin(S.venue) : -starsForLoss(S.venue));
  career.coins += coins;
  if (won) career.wins++; else career.losses++;
  if (typeof chMatch === "function") chMatch(won, S.venue, S.history);
  career.loseStreak = won ? 0 : (career.loseStreak || 0) + 1;
  career.winStreak = won ? (career.winStreak || 0) + 1 : 0;
  // a rough patch (10 losses in a row, or 8 of the last 10, checked only after a loss, at most once a
  // week): the clubhouse offers to trade stars for coins
  (career.recent ||= []).push(won ? 1 : 0); if (career.recent.length > 10) career.recent.shift();
  career.roughLosses = won ? 0 : (career.roughLosses || 0) + 1;
  if (!won && clockNow() - (career.roughAt || 0) >= 7 * 86400000 && (career.roughLosses >= 10 || career.recent.length >= 10 && career.recent.filter(x => !x).length >= 8)) career.roughOffer = S.venue;
  const newly = updateUnlocks();
  save();
  if (isBeginner() && won && career.wins >= BEGINNER_WINS) { career.graduated = true; career.justGraduated = true; save(); joinSeason(); }
  if (!isBeginner()) addSeasonPoints(won ? coins : 0); // the season score: coins won from matches this month
  S.result = { won, starDelta: courtStars(S.venue) - before, coins, newly: newly.map(x => x.name), can, coolerFull, holes, season: won ? coins : 0 };
  postScores();
}
// A court's stars stay between 0 and its max.
function addCourtStars(vi, n) { const v = VENUES[vi]; career.courtStars[v.id] = clamp(courtStars(vi) + n, 0, v.max); updateUnlocks(); }
function nextInning() {
  S.world.clear(); clearBagMeshes(); setHoleHalo(0); S.inning++; S.thrown = soloThrown(); S.lost = [[], []]; S.player = S.leader; S.feedback = []; S.fourBagger = [false, false];
  venueAmbience(); beginTurn(); // same wind as the rest of the match
}
function showBanner(text, pl) { S.banner = { text, pl }; S.bannerT = 1.7; renderBanner(); }
function checkFourBagger() {
  for (const p of [0, 1]) {
    if (S.fourBagger[p]) continue;
    const inHole = S.world.bags.filter(b => b.owner === p && b.state === "inHole").length;
    if (inHole >= 4) {
      S.fourBagger[p] = true;
      fourBagger(p);
      if (S.kind === "career" && p === 0) { career.caps += 3; career.coins += Math.max(50, Math.round(venue().fee / 2)); career.fourBaggers = (career.fourBaggers || 0) + 1; save(); postScores(); }
    }
  }
}
function handleEvents(evts) {
  for (const e of evts) {
    if (e.type === "swish" || e.type === "drop") {
      const p = e.bag.owner, n = S.world.bags.filter(b => b.owner === p && b.state === "inHole").length;
      const name = n === 2 ? "2-BAGGER!" : n === 3 ? "3-BAGGER!" : e.type === "swish" ? "SWISH!" : e.bag.id === S.lastId ? "CORNHOLE!" : "KNOCKED IN!";
      if (n < 4) showBanner(name, p);
      sfx.hole(); haptic(n >= 3 ? "big" : "success"); celebrate(p); holeStreak(p, n);
    }
    else if (e.type === "land") { if (e.steep >= 48) sfx.hardThud(e.down); else sfx.softThud(); sfx.scrape(Math.hypot(e.bag.vx, e.bag.vy)); haptic("thud"); dust(e.bag, groundDust()); squash(e.bag.id); }
    else if (e.type === "hit") { sfx.softThud(0.5); haptic("light"); }
    else if (e.type === "ground") { sfx.grass(); dust(e.bag, groundDust()); if (e.bag.id === S.lastId) showBanner("Off the board", e.bag.owner); }
    else if (e.type === "off") showBanner(e.bag.id === S.lastId ? "Slid off" : "Knocked off!", e.bag.owner);
  }
  if (evts.some(e => e.type === "swish" || e.type === "drop")) checkFourBagger();
}
// Computer: plans like a decent player, partly allows for the wind (better players allow for more), then throws with skill-based error.
function cpuTurn() {
  S.cpuPlan = cpuPlan(S.player, S.world.bags, S.opponent && S.opponent.style);
  const sk = S.opponent ? S.opponent.skill : 0.25;
  S.cpuErr = { dir: gauss(sk), pow: gauss(sk) }; // decided now, so its power ring and arrow (shown as it winds up) end on them
  // no computer 4-baggers at the Backyard or against a Beginner: with 3 already in, it rushes the last one
  if ((S.venue === 0 || isBeginner()) && S.world.bags.filter(b => b.owner === S.player && b.state === "inHole").length >= 3) S.cpuErr.dir = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.4);
  S.end = { ...S.cpuPlan.end };
  S.landD = dist(S.cpuPlan.landing, S.cpuPlan.end); S.landPhi = 0; S.stick = false;
  refreshPlan();
  if (S.ideal && S.wind.mph > 0) {
    const c = contact(S.ideal), a = windAccel(), tt = c.time;
    const read = clamp(1 - S.opponent.skill * 2.2 + rand(-0.15, 0.15), 0.2, 1.05); // how well they read the wind
    S.end = { x: clamp(S.end.x - 0.5 * a.x * tt * tt * read, -1.8, 1.8), y: clamp(S.end.y - 0.5 * a.y * tt * tt * read, FY + 0.2, BY + 0.25) };
    refreshPlan();
  }
  // its markers start where it aimed last time (as yours do), or on its first throw a little off its plan; then it adjusts
  const to = { end: { ...S.end }, D: S.landD, phi: S.landPhi, landing: S.landing && { ...S.landing } }, last = S.saved[S.player];
  if (last && last[0]) { S.end = { ...last[0] }; S.landD = last[1]; S.landPhi = last[2]; }
  else {
    const off = rand(0.25, 0.7), oa = rand(0, Math.PI * 2);
    S.end = { x: clamp(to.end.x + Math.cos(oa) * off, -1.8, 1.8), y: clamp(to.end.y + Math.sin(oa) * off, FY + 0.2, BY + 0.25) };
    S.landD = Math.max(0, to.D + rand(-0.8, 0.8)); S.landPhi = rand(-0.25, 0.25);
  }
  S.saved[S.player] = [to.end, to.D, to.phi, false]; // (where its markers start next time)
  refreshPlan(); // (its full preview from the start, as yours shows: markers, gold zone, flight and slide)
  S.cpuAim = { from: { end: { ...S.end }, D: S.landD, phi: S.landPhi, landing: S.landing && { ...S.landing } }, to, t0: S.cpuT, dur: S.cpuPace.aim, last: -1 };
  ui();
}
// How long the computer takes over a throw: 1.2 to 5 seconds of aiming, then its wind-up,
// split into a look at the board, picking and adjusting its spot, then the wind-up.
function cpuPace() {
  // aiming (looking, then placing its markers) takes 1.2 to 5 seconds, so it's always done with 20 or more seconds left
  // on the clock; then its wind-up of about 2 seconds
  const aimTime = 1.2 + 3.8 * Math.random() ** 1.3, wind = Math.max(1.2, aimTime);
  const aim = Math.min(wind - 0.6, 0.7 + Math.random() * 1.1), think = Math.max(0.3, wind - aim - (0.1 + Math.random() * 0.3));
  return { think, aim: Math.max(0.4, wind - think - 0.2), wind };
}
function cpuAimStep() {
  const A = S.cpuAim, k = clamp((S.cpuT - A.t0) / A.dur, 0, 1);
  if (k < 1 && S.cpuT - A.last < 0.1) return; // (a drag updates about ten times a second, like a finger)
  A.last = S.cpuT;
  const ease = t => t * t * (3 - 2 * t), ke = ease(clamp(k / 0.45, 0, 1)), kr = ease(clamp((k - 0.3) / 0.7, 0, 1));
  if (k >= 1 || !A.from.landing || !A.to.landing) { S.end = { ...A.to.end }; S.landD = A.to.D; S.landPhi = A.to.phi; S.cpuAim = null; refreshPlan(); return; }
  // it drags its markers from where they started to its plan, and the preview follows each step, the same as when you drag
  S.end = { x: lerp(A.from.end.x, A.to.end.x, ke), y: lerp(A.from.end.y, A.to.end.y, ke) };
  S.landD = lerp(A.from.D, A.to.D, kr); S.landPhi = lerp(A.from.phi, A.to.phi, kr);
  refreshPlan();
}
