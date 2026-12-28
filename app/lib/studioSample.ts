// One fictional project connects the landing proof, walkthrough and Studio intake.
export const maya = {
    terms: "Onboarding · Trial signups · Figma", missing: "A/B testing",
    letter: "At Forma, I partnered with the growth team to redesign onboarding. Trial signups rose by almost a quarter. I’d bring that same focus on the first user experience to your growth team.",
    question: "How did you know the onboarding redesign worked?",
    hint: "Describe the original barrier, your part in the redesign, and how the team measured signups.",
    name: "Maya Chen", role: "Product Designer", location: "Portland, OR",
    company: "Forma", start: 2022, target: "Growth Designer",
    skills: "Prototyping · User research · Figma",
    original: "Worked with the growth team on an onboarding redesign that increased trial signups by 24%.",
    lead: "Increased trial signups by 24%", rest: " by redesigning onboarding with the growth team.",
    before: "The result gets buried", after: "Lead with the impact",
  } as const;

export const exampleResume = `${maya.name}
${maya.role}
${maya.location} | maya@example.com
SUMMARY
Product designer who helps small teams improve signups and make new products easier to use.
EXPERIENCE
Product Designer | Forma | 2022 - Present
- ${maya.original}
- Ran usability tests with 12 customers and turned the findings into Figma prototypes.
- Worked with engineers to ship keyboard navigation for account settings.
Interaction Designer | Northline Studio | 2020 - 2022
- Interviewed new customers about account setup and mapped where they left the flow.
- Built a shared library of form controls for two product teams.
SKILLS
Prototyping, usability testing, interaction design, user research, Figma
EDUCATION
Bachelor of Arts in Design`;

export const exampleTarget = `Growth Designer at Juniper Studio
Design onboarding flows that help new users start a trial. Show how your work improved trial signups.
Run usability tests with customers and turn findings into prototypes in Figma.
Partner with the growth team on A/B testing and work with engineers to ship accessible interfaces.
We are looking for experience in interaction design, user research and prototyping.`;
