export type InterviewPrepClipboardItem = {
  question: string;
  answer_bullets?: string[];
};

// Current runs pair an original bullet with a follow-up. Older snapshots can
// contain ordinary coaching notes instead. Keep the saved payload untouched.
function practiceOutline(topic: string, index: number) {
  if (/\b(onboarding|signups?|conversion)\b/i.test(topic)) {
    return "People were getting stuck at [step]. I changed [part of the experience] because [reason]. I checked [measure] to see whether it helped.";
  }
  if (/\b(usability|user research|prototypes?)\b/i.test(topic)) {
    return "I noticed [pattern] while watching [task]. I tested [change] in a prototype and learned [finding].";
  }
  if (/\b(library|design system|shared components?)\b/i.test(topic)) {
    return "Several people needed [common feature]. I decided what to standardize by [criterion]. One example was [component], which helped [user] by [effect].";
  }
  if (/\b(product selection|purchasing decisions|recommend(?:ed|ing)? products)\b/i.test(topic)) {
    return "A customer was deciding between [two options]. I asked what mattered most to them. Once I understood [their priority], I recommended [choice] because [specific benefit].";
  }
  if (/\b(complaints?|customer concerns?|returns?|refunds?)\b/i.test(topic)) {
    return "A customer raised a concern about [issue]. I checked [relevant detail] and explained [available options]. We agreed on [next step].";
  }
  if (/\b(sales opportunities|leads|prospects?|upsell\w*)\b/i.test(topic)) {
    return "When the customer mentioned [a need], I asked [a clarifying question]. Their answer helped me decide whether to suggest [an option] because [reason].";
  }
  if (/\b(test(?:ed|ing|s)?|experiment\w*|research|analy[sz]\w*|metrics?|data)\b/i.test(topic)) {
    return "I wanted to understand [problem]. I compared [data sources] and noticed [pattern]. That changed how I approached [decision].";
  }
  if (/\b(collaborat\w*|coordinat\w*|partnered|team\w*|stakeholders?)\b/i.test(topic)) {
    return "Our team needed [goal]. I took responsibility for [my part] and worked with [teammate] to [specific action]. Together we [outcome].";
  }
  if (/\b(design\w*|built|implemented|created|developed)\b/i.test(topic)) {
    return "I was building [project] for [audience]. The main constraint was [limitation], so I chose [approach] over [alternative]. I checked that it worked by [test].";
  }
  return [
    "One example was [situation]. I was responsible for [task]. I chose to [specific action] because [reason]. That led to [outcome].",
    "The hardest part was [challenge]. I considered [alternative] and decided to [action]. I checked the outcome by [how I verified it].",
    "The goal was [objective]. I personally handled [task]. I learned [lesson] and would apply it to [similar situation].",
  ][index % 3];
}

export function interviewNotes(item: InterviewPrepClipboardItem, index: number, source = "") {
  const question = item.question.trim();
  const points = (item.answer_bullets ?? []).map((line) => line.trim()).filter(Boolean);
  const normalize = (text: string) => text.replace(/\s+/g, " ").toLowerCase();
  const distinct = [...new Set(points)].filter((line) => normalize(line) !== normalize(question));
  const followUps = distinct.filter((line) => /[?？]$/.test(line));
  const notes = distinct.filter((line) => !/[?？]$/.test(line));
  const evidence = notes[0] && normalize(source).includes(normalize(notes[0])) ? notes.shift() : undefined;
  const outline = evidence || followUps.length
    ? practiceOutline([question, evidence || notes[0]].join(" "), index)
    : undefined;
  return { question, evidence, notes, outline, followUps };
}

// Keep coaching specific to the question, even when the same skill occurs twice.
export function practicePrompt(question: string, evidence: string | undefined, index: number) {
  const figure = evidence?.match(/\b\d+(?:[.,]\d+)?%/)?.[0];
  if (figure) return `How did you measure the ${figure} change, and what part was yours?`;
  const subject = [question, evidence].join(" ");
  if (/\b(complaints?|concerns?|refunds?)\b/i.test(subject)) return "What was the customer worried about, and how did you know it was resolved?";
  if (/\b(sales opportunities|leads|upsell\w*)\b/i.test(subject)) return "What signal told you the customer might benefit from another option?";
  if (/\b(interviewed|mapped|journey map)\b/i.test(subject)) return "How did you turn what you heard into a change someone could use?";
  if (/\b(customer|sales|purchasing)\b/i.test(subject)) return "Which detail from the conversation changed your recommendation?";
  if (/\b(usability|research|test\w*|data)\b/i.test(subject)) return "What did you observe that changed your next decision?";
  if (/\b(library|built|created|design\w*)\b/i.test(subject)) return "Which alternative did you rule out, and why?";
  return [
    "What was at stake, and what did you do personally?",
    "What made this difficult, and how did you choose a way forward?",
    "What changed for the people involved? How did you know?",
  ][index % 3];
}

export function wordCount(answer: string) {
  return answer.trim().split(/\s+/).filter(Boolean).length;
}

export function practiceQuestions(items: InterviewPrepClipboardItem[], source = "") {
  const outlines = new Set<string>();
  const prompts = new Set<string>();
  return items.map((item, index) => {
    const notes = interviewNotes(item, index, source);
    let prompt = practicePrompt(notes.question, notes.evidence, index);
    if (prompts.has(prompt)) prompt = practicePrompt("", undefined, index);
    if (prompts.has(prompt)) prompt = "What detail best illustrates your role in this example?";
    prompts.add(prompt);
    if (notes.outline && outlines.has(notes.outline)) {
      notes.outline = [0, 1, 2].map(offset => practiceOutline("", index + offset)).find(option => !outlines.has(option));
    }
    if (notes.outline) outlines.add(notes.outline);
    return { ...notes, prompt };
  });
}

export function formatInterviewPrepForClipboard(items: InterviewPrepClipboardItem[], source = "", answers: readonly string[] = []) {
  return practiceQuestions(items, source)
    .map(({ question, evidence, notes, outline, followUps }, index) => {
      const answer = answers[index]?.trim();
      if (!answer && !question && !notes.length && !evidence && !followUps.length) return "";
      const heading = question || `Interview question ${index + 1}`;
      return [
        `${index + 1}. ${heading}`,
        evidence && `From your resume — ${evidence}`,
        ...notes.map((bullet) => `- ${bullet}`),
        answer ? `My answer — ${answer}` : outline && `Practice answer (fill in your details) — ${outline}`,
        ...followUps.map((line) => `Follow-up — ${line}`),
      ].filter(Boolean).join("\n");
    })
    .filter(Boolean)
    .join("\n\n");
}
