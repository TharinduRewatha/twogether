import type { LevelDefinition } from "../core/types";
import type { QuizConfig, QuizQuestion } from "./engine";

let counter = 0;
const c = (category: string, ask: string, guess: string, options: string[]): QuizQuestion => ({
  id: `q${++counter}`,
  category,
  ask,
  guess,
  type: "choice",
  options,
});
const t = (category: string, ask: string, guess: string): QuizQuestion => ({ id: `q${++counter}`, category, ask, guess, type: "text" });

const levels: Array<{ title: string; d: LevelDefinition["difficulty"]; questions: QuizQuestion[] }> = [
  {
    title: "Warm-Up",
    d: "easy",
    questions: [
      c("Favorite things", "Which season do you love most?", "Which season does {name} love most?", ["Spring", "Summer", "Autumn", "Winter"]),
      c("Food preferences", "Coffee or tea?", "Coffee or tea — what does {name} reach for?", ["Coffee", "Tea", "Neither", "Both!"]),
      c("Personality", "Are you a morning person or a night owl?", "Is {name} a morning person or a night owl?", ["Morning person", "Night owl", "Depends on the day"]),
      t("Favorite things", "What's your favourite colour?", "What's {name}'s favourite colour?"),
      c("Food preferences", "Sweet or savoury snacks?", "Sweet or savoury — what does {name} crave?", ["Sweet", "Savoury", "Spicy", "All of them"]),
    ],
  },
  {
    title: "Little Things",
    d: "easy",
    questions: [
      t("Favorite things", "What's your favourite movie of all time?", "What's {name}'s favourite movie of all time?"),
      c("Favorite things", "Cats or dogs?", "Is {name} a cat or a dog person?", ["Cats", "Dogs", "Both", "Neither"]),
      t("Food preferences", "What's your go-to comfort food?", "What's {name}'s go-to comfort food?"),
      c("Personality", "How do you recharge after a long week?", "How does {name} recharge after a long week?", ["Quiet time alone", "Going out with friends", "Sleeping in", "Being outdoors"]),
      c("Favorite things", "Beach holiday or mountain cabin?", "Beach holiday or mountain cabin for {name}?", ["Beach", "Mountains", "City break", "Countryside"]),
    ],
  },
  {
    title: "Growing Up",
    d: "easy",
    questions: [
      t("Childhood memories", "What did you want to be when you grew up?", "What did {name} want to be when they grew up?"),
      t("Childhood memories", "What was your favourite cartoon as a kid?", "What was {name}'s favourite childhood cartoon?"),
      c("Childhood memories", "Which subject did you enjoy most at school?", "Which school subject did {name} enjoy most?", ["Maths / Science", "Languages / Literature", "Art / Music", "Sports"]),
      t("Childhood memories", "What was the name of your first pet (or the pet you wanted)?", "What was {name}'s first pet — or the one they wished for?"),
      c("Personality", "As a kid, were you more of a rule-follower or a troublemaker?", "As a kid, was {name} a rule-follower or a troublemaker?", ["Rule-follower", "Troublemaker", "A bit of both"]),
    ],
  },
  {
    title: "Wanderlust",
    d: "medium",
    questions: [
      t("Travel dreams", "Which country is top of your travel bucket list?", "Which country is top of {name}'s travel bucket list?"),
      c("Travel dreams", "Ideal trip style?", "What's {name}'s ideal trip style?", ["Packed itinerary", "Slow and spontaneous", "Luxury and relaxing", "Adventure and hiking"]),
      c("Travel dreams", "Window or aisle seat?", "Window or aisle — where does {name} sit?", ["Window", "Aisle", "Whatever's cheapest"]),
      t("Travel dreams", "What's the most beautiful place you've ever been?", "What's the most beautiful place {name} has ever been?"),
      c("Food preferences", "On holiday, what do you look forward to most?", "On holiday, what does {name} look forward to most?", ["The food", "The sights", "The rest", "The photos"]),
      t("Travel dreams", "If we could teleport anywhere tonight, where would you pick?", "Where would {name} teleport us tonight?"),
    ],
  },
  {
    title: "Taste Test",
    d: "medium",
    questions: [
      t("Food preferences", "What dish could you eat every day?", "What dish could {name} eat every day?"),
      t("Food preferences", "What food do you secretly dislike?", "What food does {name} secretly dislike?"),
      c("Food preferences", "Pineapple on pizza?", "Where does {name} stand on pineapple pizza?", ["Absolutely yes", "Absolutely not", "Only when hungry"]),
      c("Food preferences", "Perfect date dinner?", "What's {name}'s perfect date dinner?", ["Fancy restaurant", "Street food adventure", "Home-cooked together", "Takeaway on the sofa"]),
      t("Food preferences", "What's your favourite dessert?", "What's {name}'s favourite dessert?"),
      c("Personality", "How spicy do you like it?", "How spicy does {name} like it?", ["Mild please", "Medium", "Hot", "Set my mouth on fire"]),
    ],
  },
  {
    title: "Deep Down",
    d: "medium",
    questions: [
      c("Personality", "When you're upset, what helps most?", "When {name} is upset, what helps most?", ["Talking it through", "Space and time", "A hug", "A distraction"]),
      t("Personality", "Which three words would your best friend use to describe you?", "Which word would {name}'s best friend use to describe them?"),
      c("Personality", "Introvert or extrovert?", "Is {name} an introvert or an extrovert?", ["Introvert", "Extrovert", "Ambivert"]),
      t("Personality", "What's a small thing that always makes your day better?", "What small thing always makes {name}'s day better?"),
      c("Personality", "How do you handle surprises?", "How does {name} handle surprises?", ["Love them", "Prefer to plan", "Depends on the surprise"]),
      t("Personality", "What's something you're quietly proud of?", "What is {name} quietly proud of?"),
    ],
  },
  {
    title: "Love Language",
    d: "hard",
    questions: [
      c("Romantic preferences", "What's your main love language?", "What's {name}'s main love language?", ["Words of affirmation", "Quality time", "Physical touch", "Acts of service", "Receiving gifts"]),
      c("Romantic preferences", "Ideal way to spend an anniversary?", "How would {name} love to spend an anniversary?", ["A trip away", "A fancy dinner", "A cosy night in", "An adventure"]),
      t("Romantic preferences", "What's the most romantic song in the world?", "What's the most romantic song in the world, according to {name}?"),
      c("Romantic preferences", "Flowers, chocolate or a handwritten note?", "Flowers, chocolate or a handwritten note for {name}?", ["Flowers", "Chocolate", "Handwritten note", "All three, obviously"]),
      t("Romantic preferences", "What's a tiny gesture that makes you feel loved?", "What tiny gesture makes {name} feel loved?"),
      c("Romantic preferences", "Public displays of affection?", "How does {name} feel about PDA?", ["Love it", "A little is fine", "Keep it private"]),
    ],
  },
  {
    title: "Our Story",
    d: "hard",
    questions: [
      t("Relationship memories", "Where did we first meet (or first talk)?", "Where does {name} say we first met?"),
      t("Relationship memories", "What was your first impression of me?", "What was {name}'s first impression of you?"),
      t("Relationship memories", "What's your favourite memory of us?", "What's {name}'s favourite memory of the two of you?"),
      c("Relationship memories", "Who said 'I love you' first?", "Who does {name} say said 'I love you' first?", ["Me", "You", "We said it together", "Still debating"]),
      t("Relationship memories", "What was our first date (or first video call) about?", "What does {name} remember about our first date?"),
      t("Relationship memories", "What's an inside joke only we understand?", "Which inside joke would {name} pick?"),
    ],
  },
  {
    title: "Someday",
    d: "expert",
    questions: [
      t("Future goals", "Where would you love us to live one day?", "Where would {name} love to live together one day?"),
      c("Future goals", "Dream home?", "What's {name}'s dream home?", ["City apartment", "House with a garden", "Cottage in the countryside", "Somewhere by the sea"]),
      t("Future goals", "What's one thing you want us to do together in the next year?", "What does {name} want us to do together in the next year?"),
      c("Future goals", "How many pets in our future home?", "How many pets does {name} imagine?", ["None", "One", "Two", "A small zoo"]),
      t("Future goals", "What's a personal goal you're working towards right now?", "What personal goal is {name} working towards?"),
      t("Future goals", "What would your perfect ordinary Sunday together look like?", "What's {name}'s perfect ordinary Sunday together?"),
    ],
  },
  {
    title: "Soulmate Exam",
    d: "expert",
    questions: [
      t("Favorite things", "What's your all-time favourite song?", "What's {name}'s all-time favourite song?"),
      t("Childhood memories", "What's a childhood memory you think about often?", "Which childhood memory does {name} think about often?"),
      t("Personality", "What's your biggest fear?", "What's {name}'s biggest fear?"),
      c("Romantic preferences", "What matters most in a relationship?", "What does {name} say matters most in a relationship?", ["Trust", "Communication", "Laughter", "Loyalty", "Passion"]),
      t("Relationship memories", "When did you realise you loved me?", "When did {name} realise they loved you?"),
      t("Future goals", "What's something you hope we never stop doing?", "What does {name} hope we never stop doing?"),
      t("Travel dreams", "Which once-in-a-lifetime experience do you want us to share?", "Which once-in-a-lifetime experience does {name} want to share?"),
      c("Personality", "How do you show you're sorry?", "How does {name} show they're sorry?", ["Saying it clearly", "A thoughtful gesture", "Giving space then talking", "Cooking something nice"]),
    ],
  },
];

export const quizLevels: LevelDefinition<QuizConfig>[] = levels.map((l, i) => ({
  levelNumber: i + 1,
  title: l.title,
  difficulty: l.d,
  config: { questions: l.questions },
  rewards: { xp: 50 + i * 20, perfectBonus: 25 + i * 5 },
}));
