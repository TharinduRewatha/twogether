import type { LevelDefinition } from "../core/types";
import type { HangmanConfig, HangmanWord } from "./engine";

const w = (answer: string, category: string, hint: string): HangmanWord => ({ answer, category, hint });

const banks: Array<{ title: string; d: LevelDefinition["difficulty"]; rounds: number; maxWrong: number; hints: number; par: number; words: HangmanWord[] }> = [
  {
    title: "Easy Words", d: "easy", rounds: 3, maxWrong: 7, hints: 3, par: 90,
    words: [
      w("LOVE", "Valentine's Day", "The feeling this whole site runs on"),
      w("KISS", "Valentine's Day", "Sealed with one of these"),
      w("HUG", "Cute Nicknames", "A squeeze that says everything"),
      w("ROSE", "Valentine's Day", "Red flower with thorns"),
      w("DATE", "Relationship Questions", "Dinner, a movie… it's a ___"),
      w("HEART", "Valentine's Day", "It skips a beat"),
      w("CUPID", "Valentine's Day", "Winged archer"),
      w("SWEET", "Cute Nicknames", "Like candy, like you"),
    ],
  },
  {
    title: "Short & Sweet", d: "easy", rounds: 3, maxWrong: 7, hints: 3, par: 100,
    words: [
      w("HONEY", "Cute Nicknames", "Bees make it, partners say it"),
      w("BABE", "Cute Nicknames", "Four-letter pet name"),
      w("ADORE", "Valentine's Day", "To love deeply"),
      w("CRUSH", "Relationship Questions", "Where it often begins"),
      w("FLIRT", "Relationship Questions", "Playful teasing with intent"),
      w("CANDLE", "Valentine's Day", "Lit for a romantic dinner"),
      w("CHERISH", "Valentine's Day", "Hold dear"),
      w("SWEETIE", "Cute Nicknames", "Sugary term of endearment"),
    ],
  },
  {
    title: "At the Movies", d: "easy", rounds: 3, maxWrong: 7, hints: 2, par: 120,
    words: [
      w("TITANIC", "Romantic Movies", "An unsinkable ship… and love story"),
      w("THE NOTEBOOK", "Romantic Movies", "A love story read aloud, rain kiss included"),
      w("LA LA LAND", "Romantic Movies", "A jazz pianist and an actress in LA"),
      w("CASABLANCA", "Romantic Movies", "Here's looking at you, kid"),
      w("GHOST", "Romantic Movies", "A pottery wheel scene made it iconic"),
      w("AMELIE", "Romantic Movies", "A shy waitress in Montmartre"),
      w("NOTTING HILL", "Romantic Movies", "A bookshop owner meets a movie star"),
      w("ROMAN HOLIDAY", "Romantic Movies", "A princess escapes on a Vespa"),
    ],
  },
  {
    title: "Love Songs", d: "medium", rounds: 3, maxWrong: 6, hints: 2, par: 130,
    words: [
      w("PERFECT", "Love Songs", "Ed Sheeran's waltz-y wedding favourite"),
      w("ALL OF ME", "Love Songs", "John Legend loves your curves and edges"),
      w("THINKING OUT LOUD", "Love Songs", "Ed Sheeran, when legs don't work like they used to"),
      w("YOUR SONG", "Love Songs", "Elton John's gift to someone special"),
      w("AT LAST", "Love Songs", "Etta James — my love has come along"),
      w("CAN'T HELP FALLING IN LOVE", "Love Songs", "Wise men say only fools rush in"),
      w("LOVE STORY", "Love Songs", "Taylor Swift's Romeo and Juliet retelling"),
      w("CRAZY IN LOVE", "Love Songs", "Beyoncé and Jay-Z, 2003"),
    ],
  },
  {
    title: "Famous Couples", d: "medium", rounds: 3, maxWrong: 6, hints: 2, par: 150,
    words: [
      w("ROMEO AND JULIET", "Famous Couples", "Star-crossed lovers of Verona"),
      w("ANTONY AND CLEOPATRA", "Famous Couples", "A Roman general and an Egyptian queen"),
      w("MICKEY AND MINNIE", "Famous Couples", "Cartoon mice in love since 1928"),
      w("ELIZABETH AND DARCY", "Famous Couples", "Pride and Prejudice"),
      w("SHREK AND FIONA", "Famous Couples", "Ogres are like onions"),
      w("JACK AND ROSE", "Famous Couples", "I'm flying!"),
      w("LADY AND THE TRAMP", "Famous Couples", "Spaghetti shared between two dogs"),
      w("ALLIE AND NOAH", "Famous Couples", "The Notebook sweethearts"),
    ],
  },
  {
    title: "Longer Phrases", d: "medium", rounds: 3, maxWrong: 6, hints: 2, par: 170,
    words: [
      w("HAPPILY EVER AFTER", "Valentine's Day", "How fairy tales end"),
      w("LOVE AT FIRST SIGHT", "Relationship Questions", "Instant attraction"),
      w("YOU HAD ME AT HELLO", "Romantic Movies", "Jerry Maguire line"),
      w("BE MY VALENTINE", "Valentine's Day", "Card classic on February 14"),
      w("MEANT TO BE", "Relationship Questions", "Destiny's verdict"),
      w("MY BETTER HALF", "Cute Nicknames", "A modest compliment to a partner"),
      w("SWEPT OFF MY FEET", "Relationship Questions", "Charmed completely"),
      w("TILL DEATH DO US PART", "Relationship Questions", "Classic wedding vow"),
    ],
  },
  {
    title: "Relationship Talk", d: "hard", rounds: 3, maxWrong: 6, hints: 2, par: 180,
    words: [
      w("LOVE LANGUAGE", "Relationship Questions", "Words, touch, gifts, time or acts"),
      w("QUALITY TIME", "Relationship Questions", "Undivided attention as a love language"),
      w("ANNIVERSARY", "Relationship Questions", "A yearly celebration"),
      w("COMMITMENT", "Relationship Questions", "Choosing each other, every day"),
      w("HONEYMOON PHASE", "Relationship Questions", "The early glow"),
      w("DATE NIGHT", "Relationship Questions", "A scheduled evening for two"),
      w("PILLOW TALK", "Relationship Questions", "Late-night conversations"),
      w("SOULMATE", "Relationship Questions", "The one you were meant for"),
    ],
  },
  {
    title: "Romantic Trivia", d: "hard", rounds: 3, maxWrong: 5, hints: 2, par: 200,
    words: [
      w("AGRA", "Romantic Places", "City of the Taj Mahal, built out of love"),
      w("VERONA", "Romantic Places", "Juliet's balcony city"),
      w("SANTORINI", "Romantic Places", "Greek island famous for sunsets"),
      w("APHRODITE", "Valentine's Day", "Greek goddess of love"),
      w("ST VALENTINE", "Valentine's Day", "Patron saint of lovers"),
      w("KYOTO", "Romantic Places", "Cherry blossoms and old temples"),
      w("PONT DES ARTS", "Romantic Places", "Paris bridge once heavy with love locks"),
      w("VENICE", "Romantic Places", "Gondolas and canals"),
    ],
  },
  {
    title: "Expressions of Love", d: "expert", rounds: 3, maxWrong: 5, hints: 1, par: 220,
    words: [
      w("HEAD OVER HEELS", "Relationship Questions", "Completely in love"),
      w("APPLE OF MY EYE", "Cute Nicknames", "Someone cherished above all"),
      w("TIE THE KNOT", "Relationship Questions", "Get married"),
      w("WEAR YOUR HEART ON YOUR SLEEVE", "Relationship Questions", "Show feelings openly"),
      w("BUTTERFLIES IN MY STOMACH", "Relationship Questions", "Nervous excitement"),
      w("PUPPY LOVE", "Relationship Questions", "Young, innocent romance"),
      w("LOVE IS IN THE AIR", "Valentine's Day", "Romance everywhere you look"),
      w("LOVE BIRDS", "Cute Nicknames", "An inseparable couple"),
    ],
  },
  {
    title: "Expert Challenge", d: "expert", rounds: 4, maxWrong: 4, hints: 1, par: 300,
    words: [
      w("ETERNAL SUNSHINE OF THE SPOTLESS MIND", "Romantic Movies", "Erasing memories of a lover"),
      w("ORPHEUS AND EURYDICE", "Famous Couples", "Don't look back"),
      w("UNCHAINED MELODY", "Love Songs", "The Righteous Brothers, oh my love"),
      w("TRISTAN AND ISOLDE", "Famous Couples", "A love potion legend"),
      w("WHEN HARRY MET SALLY", "Romantic Movies", "Can men and women be just friends?"),
      w("CHATEAU DE CHENONCEAU", "Romantic Places", "The Loire castle shaped by women"),
      w("SERENDIPITY", "Relationship Questions", "Happy accidents of fate"),
      w("PYRAMUS AND THISBE", "Famous Couples", "Ovid's lovers through a wall"),
    ],
  },
];

export const hangmanLevels: LevelDefinition<HangmanConfig>[] = banks.map((b, i) => ({
  levelNumber: i + 1,
  title: b.title,
  difficulty: b.d,
  config: { rounds: b.rounds, maxWrong: b.maxWrong, hintsAllowed: b.hints, parTimeSec: b.par, words: b.words },
  rewards: { xp: 35 + i * 18, perfectBonus: 15 + i * 5 },
}));
