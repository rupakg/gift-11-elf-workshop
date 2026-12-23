// The one precomputed scenario, as plain data. Minutes are made up for teaching.
// Start and end times are NOT stored here: lib/engine.mjs computes them from the dependencies.

export const ROLES = [
  {
    id: "planner",
    name: "Planner",
    lanes: ["planner"],
    elf: "The planner reads the order and splits it into small jobs.",
    ai: "In an AI workflow this is the orchestrator. It turns one goal into smaller tasks, decides which can run side by side, and says what each worker needs to know.",
  },
  {
    id: "workers",
    name: "Workers",
    lanes: ["picker", "writer", "wrapper"],
    elf: "Three workers each take one job: choose the items, write the card, wrap the box.",
    ai: "In an AI workflow these are specialist agents or prompts. Each gets one narrow job and only the context it needs, which keeps its work focused.",
  },
  {
    id: "checker",
    name: "Checker",
    lanes: ["checker"],
    elf: "The checker holds the finished work up against the original order.",
    ai: "In an AI workflow this is a reviewer. It compares the output with the brief using clear criteria, and sends a problem back instead of letting it through.",
  },
  {
    id: "delivery",
    name: "Delivery",
    lanes: ["delivery"],
    elf: "Delivery packs the approved box and sends it off.",
    ai: "In an AI workflow this is the final assembly step. It formats the approved pieces into one result and hands it over.",
  },
];

export const LANES = [
  { id: "planner", label: "Planner", role: "planner" },
  { id: "picker", label: "Picker", role: "workers" },
  { id: "writer", label: "Writer", role: "workers" },
  { id: "wrapper", label: "Wrapper", role: "workers" },
  { id: "checker", label: "Checker", role: "checker" },
  { id: "delivery", label: "Delivery", role: "delivery" },
];

export const ORDER = "Send a cozy reading box to Sasha today: a book, a little something warm, a short card, wrapped and labeled.";

// duration is in minutes. after lists the tasks that must finish first.
export const TASKS = [
  { id: "plan", lane: "planner", label: "Plan the order", duration: 2, after: [] },
  { id: "pick", lane: "picker", label: "Choose the items", duration: 4, after: ["plan"] },
  { id: "write", lane: "writer", label: "Write the card", duration: 3, after: ["plan"] },
  { id: "wrap", lane: "wrapper", label: "Wrap and label the box", duration: 5, after: ["pick"] },
  { id: "check", lane: "checker", label: "Check against the order", duration: 2, after: ["write", "wrap"] },
  { id: "fix", lane: "writer", label: "Fix the card", duration: 1, after: ["check"], rework: true },
  { id: "recheck", lane: "checker", label: "Check the fix", duration: 1, after: ["fix"] },
  { id: "deliver", lane: "delivery", label: "Pack and send", duration: 2, after: ["recheck"] },
];

// Each message is a handoff. step is the index in STEPS where the handoff is shown.
export const MESSAGES = [
  { from: "planner", to: "picker", step: 1, text: "Order for Sasha: cozy reading box, neutral holiday style, small budget. Choose the items." },
  { from: "planner", to: "writer", step: 1, text: "Order for Sasha: write a short, warm card for the box." },
  { from: "picker", to: "wrapper", step: 3, text: "Items chosen: a paperback, a tin of tea and a pair of wool socks. Wrap them for Sasha." },
  { from: "writer", to: "checker", step: 4, text: "Card text: \"Dear Sam, wishing you a cozy, quiet holiday.\"" },
  { from: "wrapper", to: "checker", step: 4, text: "Box wrapped. Label reads: For Sasha." },
  { from: "checker", to: "writer", step: 6, text: "Mismatch. The card says Sam but the order says Sasha. Please fix the card." },
  { from: "writer", to: "checker", step: 7, text: "Fixed: \"Dear Sasha, wishing you a cozy, quiet holiday.\"" },
  { from: "checker", to: "delivery", step: 8, text: "Approved. Card and label both match the order." },
];

// at: the moment of the step on the clock, taken from the schedule (a task's start or end).
// active: tasks running during the step. token: the handoff shown moving between stations.
export const STEPS = [
  {
    id: "order", title: "The order arrives", at: { task: "plan", edge: "start" }, active: [], token: null,
    elf: "A request comes in at the workshop door. Nothing has started yet.",
    ai: "Every workflow starts with a goal, a prompt or a request. The quality of the plan depends on how clearly the goal is written.",
    lesson: "Start with a clear goal.",
  },
  {
    id: "plan", title: "The planner splits the order", at: { task: "plan", edge: "end" }, active: ["plan"], token: { from: "planner", to: "workers" },
    elf: "The planner breaks the order into jobs and notices which can start now: choosing items and writing the card do not depend on each other. Wrapping has to wait for the item list.",
    ai: "Orchestration is mostly planning. The planner lists the tasks, marks what depends on what, and fans out the ones that are independent.",
    lesson: "Split the work where tasks do not depend on each other.",
  },
  {
    id: "parallel", title: "Two workers start at the same time", at: { task: "pick", edge: "start" }, active: ["pick", "write"], token: null,
    elf: "The picker chooses items while the writer drafts the card. Neither waits for the other, and neither sees the other's work.",
    ai: "Independent tasks can run in parallel. Each agent gets a small, focused slice of context, which also keeps one agent's mistakes from spreading to the others.",
    lesson: "Independent jobs can run side by side.",
  },
  {
    id: "handoff", title: "The picker hands off the item list", at: { task: "pick", edge: "end" }, active: ["wrap"], token: { from: "picker", to: "wrapper" },
    elf: "The picker finishes and passes the item list to the wrapper. The writer is already done and waits. The wrapper could not start earlier, because it needed that list.",
    ai: "A dependency is a handoff. One agent's output becomes the next agent's input, so the chain of dependent tasks sets how fast the whole job can go.",
    lesson: "Dependent jobs wait for a handoff.",
  },
  {
    id: "collect", title: "Finished work goes to the checker", at: { task: "wrap", edge: "end" }, active: ["check"], token: { from: "workers", to: "checker" },
    elf: "The box is wrapped and labeled. The card and the box go to the checker together.",
    ai: "The checker only runs once all the pieces it needs have arrived. Waiting for everything is a normal point in a workflow where parallel branches join.",
    lesson: "Parallel branches join before review.",
  },
  {
    id: "catch", title: "The checker finds a problem", at: { task: "check", edge: "end" }, active: ["check"], token: null, issue: true,
    elf: "The checker reads the card against the order. The card says Sam, but the order says Sasha. The box label is right.",
    ai: "A reviewer compares the result with the original brief. It caught a mistake that each worker, looking only at its own slice, could not see.",
    lesson: "A checker catches what workers miss.",
  },
  {
    id: "rework", title: "The card goes back for a fix", at: { task: "fix", edge: "end" }, active: ["fix"], token: { from: "checker", to: "writer" },
    elf: "The checker sends the card back to the writer with one clear note about what is wrong. The writer fixes only that.",
    ai: "A good review message is specific: what is wrong and what the brief says. Vague feedback leads to another round of guessing.",
    lesson: "Send specific feedback back to the worker.",
  },
  {
    id: "recheck", title: "The checker looks again", at: { task: "recheck", edge: "end" }, active: ["recheck"], token: { from: "writer", to: "checker" },
    elf: "The corrected card matches the order. Card and label now agree.",
    ai: "Review loops need a stopping rule, such as one retry and then a person looks. Without one, a loop can repeat without end.",
    lesson: "Give review loops a stopping rule.",
  },
  {
    id: "deliver", title: "Delivery sends the box", at: { task: "deliver", edge: "end" }, active: ["deliver"], token: { from: "checker", to: "delivery" },
    elf: "With the all clear, delivery packs the box and sends it off.",
    ai: "Only approved work reaches the last step. Delivery assembles and formats the final result, and does not change the content.",
    lesson: "Only approved work goes out.",
  },
  {
    id: "done", title: "Done", at: { task: "deliver", edge: "end" }, active: [], token: null, done: true,
    elf: "The box is on its way. Here is what the team gained and what it cost.",
    ai: "More roles are not always better. Parallel work saves time only when jobs are independent, and every check and handoff adds a little time of its own.",
    lesson: "Add roles only where they earn their keep.",
  },
];

export const CAVEAT = "A made-up scenario to show the pattern. Real AI workflows differ, and the minutes here are invented. Not advice on any product.";
