export type InterviewPrepClipboardItem = {
  question: string;
  answer_bullets?: string[];
};

// Current runs pair an original bullet with a follow-up. Older snapshots can
// contain ordinary coaching notes instead. Keep the saved payload untouched.
function practiceOutline(topic: string, index: number) {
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

export function formatInterviewPrepForClipboard(items: InterviewPrepClipboardItem[], source = "") {
  return items
    .map((item, index) => {
      const { question, evidence, notes, outline, followUps } = interviewNotes(item, index, source);
      if (!question && !notes.length && !evidence && !followUps.length) return "";
      const heading = question || `Interview question ${index + 1}`;
      return [
        `${index + 1}. ${heading}`,
        evidence && `From your resume — ${evidence}`,
        ...notes.map((bullet) => `- ${bullet}`),
        outline && `Practice answer (fill in your details) — ${outline}`,
        ...followUps.map((line) => `Follow-up — ${line}`),
      ].filter(Boolean).join("\n");
    })
    .filter(Boolean)
    .join("\n\n");
}
