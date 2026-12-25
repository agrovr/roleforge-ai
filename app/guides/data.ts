export const guides = [
  {
    "slug": "ats-resume-checklist",
    "label": "ATS checklist",
    "title": "How to check a resume before you upload it",
    "description": "Test the text an employer receives, spot formatting problems, and separate keyword coverage from readability.",
    "intro": "An exported PDF can look polished while a copied line loses its job title or date. Start with the actual file you plan to send. This check takes a few minutes and needs only a plain text editor.",
    "context": "A posting asks for reporting in Excel. You built a weekly sales report from a register export.",
    "before": "Helped with reporting and used Excel.",
    "after": "Built a weekly sales report in Excel from register exports.",
    "why": "The revised line connects the tool to a task and a deliverable. It keeps the same scope and makes no claim about sales growth.",
    "steps": [
      [
        "Read the text in order",
        "Select all the text in the exported file, copy it into a blank text editor and read it from the top. Check that your name and email survived, then look at each job. Its title, employer, dates and bullets should stay together. If two columns interleave, try a single column and repeat the check."
      ],
      [
        "Search for evidence",
        "Pick three tasks from the posting. Search the pasted text for each tool or task you actually used. If a posting says “customer relationship management” and you used a CRM, describe what you did with it. Skip tools you have only seen in the posting."
      ],
      [
        "Interpret the two scores",
        "RoleForge checks document readability separately from the overlap between your resume and the job description. A readable file can still have little relevant experience. Read the missing terms before editing. A high score does not predict an interview."
      ],
      [
        "Check the upload preview",
        "Follow the file format requested in the posting. If the application fills in your work history, compare each field with your resume and correct any misplaced dates before submitting."
      ]
    ]
  },
  {
    "slug": "retail-sales-resume",
    "label": "Retail sales",
    "title": "Retail resume examples for a first sales job",
    "description": "Turn register, returns and customer service experience into specific retail resume bullets, even without sales figures.",
    "intro": "Read the posting for the moments a customer will need you. Product questions, exchanges and checkout each call for a different example. Choose the task you can describe most clearly from a real shift.",
    "context": "The role includes returns. On weekend shifts you checked receipts and explained which items could be exchanged.",
    "before": "Responsible for customer service on weekends.",
    "after": "Checked receipts and explained exchange options to customers on weekend shifts.",
    "why": "A manager can picture the interaction. Nothing in the rewrite implies you approved exceptions or managed the returns desk.",
    "steps": [
      [
        "Match one duty at a time",
        "For a fitting room role, lead with a product question you answered. For a cashier position, describe the transactions you handled. If you only observed a closing count, leave it out or explain the part you actually performed."
      ],
      [
        "Show scale without a guess",
        "Look for a detail you could confirm from your schedule, such as weekend shifts or a weekly restock. A specific task is enough if you do not have a verified customer count or sales target."
      ],
      [
        "Use experience outside a store",
        "A school fundraiser can show relevant skills. For example, “Answered questions about ticket prices and recorded cash payments at the spring fundraiser.” List the event under volunteer experience and keep your actual title."
      ],
      [
        "Check language claims",
        "If you answered sizing questions in Spanish, describe that task. Listing a language alone does not establish fluency. Be ready to explain the conversation in an interview."
      ]
    ]
  },
  {
    "slug": "software-engineer-resume",
    "label": "Engineering",
    "title": "Software engineer resume bullets with evidence",
    "description": "Explain your contribution to a software project, document performance results and distinguish team work from individual ownership.",
    "intro": "Start with a pull request, issue or test you remember. Write down what was wrong, what you changed and how you checked it. Those notes help you decide which technology names belong in a bullet.",
    "context": "A backend posting mentions caching. Your local test measured the same endpoint before and after you added a Redis cache.",
    "before": "Improved API performance with Redis.",
    "after": "Added Redis caching to the product endpoint and reduced median latency from 400 ms to 180 ms in a local load test.",
    "why": "The test environment and metric limit the claim. A local result does not imply production traffic saw the same change.",
    "steps": [
      [
        "Choose the right project",
        "If the role emphasizes reliability, feature the failure you diagnosed or the regression test you wrote. A small fix with a clear verification step can be more relevant than a large project described only by its stack."
      ],
      [
        "Identify your part",
        "A team might have built a dashboard while you wrote its SQL queries. Say “Wrote SQL queries for the team’s inventory dashboard.” Name a framework only if you worked with it yourself."
      ],
      [
        "Check the comparison",
        "Use the same dataset, load and metric for both measurements. Do not compare the slowest request in one test with the median in another. Without a reliable baseline, state what you implemented and how you verified it."
      ],
      [
        "Keep examples shareable",
        "Review links in a signed-out window. For private work, explain the behavior in general terms and leave out customer names, internal URLs and confidential measurements."
      ]
    ]
  },
  {
    "slug": "student-resume",
    "label": "Students",
    "title": "Build a student resume from coursework and projects",
    "description": "Use a class assignment or volunteer role to show job skills and write accurate education and project entries for internships.",
    "intro": "An internship posting might ask for data cleaning and reporting. Start with the spreadsheet, presentation or lab report you actually produced. Give the reader enough context to understand who used it and what you contributed.",
    "context": "A class project involved merging survey responses, removing duplicate rows and building a chart in Excel.",
    "before": "Completed a group project about survey results.",
    "after": "Removed duplicate survey responses in Excel and charted the cleaned results for a class presentation.",
    "why": "This identifies the student’s work, the tool and the audience. Only use the example if you did both steps.",
    "steps": [
      [
        "Name the project plainly",
        "Use a title such as “Campus commuting survey” and label it as a course project. Add the semester, your contribution and the final deliverable. Keep it separate from paid employment."
      ],
      [
        "Decide what belongs first",
        "For a first internship, your degree and a closely related project may give the reader the quickest explanation of your fit. If a part-time job covers the main duties, move that experience higher."
      ],
      [
        "Show transferable skills",
        "For a scheduling role, “Coordinated volunteer shifts for a campus event” is more useful than “Good communicator.” Include the scheduling tool only if you used it."
      ],
      [
        "Review dates and credentials",
        "Mark a future graduation date as expected. Keep in-progress coursework distinct from completed certifications. Remove private links to shared class files before exporting."
      ]
    ]
  }
];
